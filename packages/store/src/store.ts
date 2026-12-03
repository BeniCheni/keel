/**
 * The observation store (S04): one SQLite file outside the repository, append-only,
 * opened only after checks that run before anything is created. Every use of
 * `node:sqlite` goes through `./sqlite.ts`.
 */
import { createHash } from "node:crypto";
import { chmodSync, closeSync, fchmodSync, lstatSync, mkdirSync, openSync, realpathSync, statSync, type Stats } from "node:fs";
import { platform } from "node:os";
import { dirname, join, resolve } from "node:path";
import { type CsvReason, type CsvRow, type CsvSkip, isCivilDate, parseClosesCsv } from "./csv.ts";
import { sameValue, type SplitFlag, splitFlags } from "./split.ts";
import { type Connection, isBusy, openConnection } from "./sqlite.ts";

/** S03's `Close` shape, which the engine takes. */
export interface Close {
  ticker: string;
  date: string;
  value: string;
  source: string;
}

/** An open store. Its connection is held privately; callers pass the handle back in. */
export interface Store {
  readonly file: string;
}

export interface OpenOptions {
  /**
   * The busy timeout of every connection the store opens, a whole number of milliseconds up to
   * 2147483647: how long openStore and an import wait for a lock. Default 5000.
   */
  busyTimeoutMs?: number;
  /** Test seam: importCloses calls it once, after its begin statement and before its first read or write. */
  afterBegin?: () => void;
}

export type OpenError =
  | "store-in-repository"
  | "store-file-unsafe"
  | "store-file-mode"
  | "store-file-orphan"
  | "store-newer"
  | "store-version-invalid";

export type OpenResult = { kind: "open"; store: Store } | { kind: "error"; code: OpenError };

export interface ImportInput {
  ticker: string;
  fileName: string;
  bytes: Uint8Array;
  now: string;
}

export type ImportError =
  | "ticker-invalid"
  | "file-name-invalid"
  | "file-too-large"
  | "encoding-invalid"
  | "now-invalid"
  | "document-other-series"
  | "source-id-collision"
  | "store-busy";

export type Previous = { date: string; value: string } | { reason: "no-earlier-close" | "earlier-close-conflict" };

export interface Imported {
  kind: "imported";
  sourceId: string;
  sha256: string;
  rows: number;
  added: number;
  duplicates: number;
  skipped: CsvSkip[];
  conflicts: { date: string; values: string[] }[];
  flags: SplitFlag[];
  previous: Previous;
}

export type ImportResult = Imported | { kind: "rejected"; reasons: CsvReason[] } | { kind: "error"; code: ImportError };

export type ReadError = { kind: "error"; code: "as-of-invalid" };

interface Held {
  connection: Connection;
  afterBegin: (() => void) | undefined;
}

const held = new WeakMap<Store, Held>();

const DEFAULT_BUSY_TIMEOUT_MS = 5000;
/** The largest busy timeout `DatabaseSync` accepts. */
const MAX_BUSY_TIMEOUT_MS = 2_147_483_647;
const MAX_BYTES = 5_000_000;
const TICKER = /^[A-Z][A-Z0-9.]{0,9}$/;
const UNSAFE_NAME = /[/\\\u0000-\u001f\u007f-\u009f]/;
const INSTANT = /^([0-9]{4}-[0-9]{2}-[0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})\.[0-9]{3}Z$/;
const GROUP_OR_OTHER = 0o077;

/** Schema 1. Every table is STRICT; a table without an INTEGER PRIMARY KEY is also WITHOUT ROWID. */
const SCHEMA_1 = `
CREATE TABLE documents (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind = 'csv-closes'),
  file_name TEXT NOT NULL,
  sha256 TEXT NOT NULL UNIQUE CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  redacted INTEGER NOT NULL CHECK (redacted = 0)
) STRICT;
CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind = 'csv-closes'),
  document_id INTEGER NOT NULL REFERENCES documents (id),
  series_key TEXT NOT NULL,
  page INTEGER,
  url TEXT,
  retrieved_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TABLE observations (
  id INTEGER PRIMARY KEY,
  series_key TEXT NOT NULL,
  as_of_date TEXT NOT NULL,
  value TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources (id),
  provenance TEXT NOT NULL CHECK (provenance = 'imported-csv'),
  imported_at TEXT NOT NULL,
  UNIQUE (series_key, as_of_date, value, source_id)
) STRICT;
CREATE TABLE observation_flags (
  observation_id INTEGER NOT NULL REFERENCES observations (id),
  code TEXT NOT NULL CHECK (code = 'possible-split'),
  detail TEXT NOT NULL,
  PRIMARY KEY (observation_id, code)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER documents_append_only_update BEFORE UPDATE ON documents BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER documents_append_only_delete BEFORE DELETE ON documents BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER documents_append_only_insert BEFORE INSERT ON documents
  WHEN EXISTS (SELECT 1 FROM documents WHERE id = NEW.id OR sha256 = NEW.sha256)
  BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER sources_append_only_update BEFORE UPDATE ON sources BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER sources_append_only_delete BEFORE DELETE ON sources BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER sources_append_only_insert BEFORE INSERT ON sources
  WHEN EXISTS (SELECT 1 FROM sources WHERE id = NEW.id)
  BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER observations_append_only_update BEFORE UPDATE ON observations BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER observations_append_only_delete BEFORE DELETE ON observations BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER observations_append_only_insert BEFORE INSERT ON observations
  WHEN EXISTS (
    SELECT 1 FROM observations
    WHERE id = NEW.id
      OR (series_key = NEW.series_key AND as_of_date = NEW.as_of_date AND value = NEW.value AND source_id = NEW.source_id)
  )
  BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER observation_flags_append_only_update BEFORE UPDATE ON observation_flags BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER observation_flags_append_only_delete BEFORE DELETE ON observation_flags BEGIN SELECT RAISE(ABORT, 'append-only'); END;
CREATE TRIGGER observation_flags_append_only_insert BEFORE INSERT ON observation_flags
  WHEN EXISTS (SELECT 1 FROM observation_flags WHERE observation_id = NEW.observation_id AND code = NEW.code)
  BEGIN SELECT RAISE(ABORT, 'append-only'); END;
`;

function errorCode(error: unknown): unknown {
  return typeof error === "object" && error !== null && "code" in error ? (error as { code: unknown }).code : undefined;
}

function missing(error: unknown): boolean {
  const code = errorCode(error);
  return code === "ENOENT" || code === "ENOTDIR";
}

function lstatOrNull(path: string): Stats | null {
  try {
    return lstatSync(path);
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch (error) {
    if (missing(error)) return false;
    throw error;
  }
}

/** Whether `start`, or any directory above it, holds an entry named `.git`. */
function underRepository(start: string): boolean {
  let current = start;
  for (;;) {
    if (lstatOrNull(join(current, ".git")) !== null) return true;
    const parent = dirname(current);
    if (parent === current) return false;
    current = parent;
  }
}

function deepestDirectory(start: string): string {
  let current = start;
  while (!isDirectory(current)) {
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return current;
}

function createDirectories(dir: string, posix: boolean): void {
  const absent: string[] = [];
  for (let current = dir; !isDirectory(current); current = dirname(current)) {
    absent.push(current);
    if (dirname(current) === current) break;
  }
  for (const path of absent.reverse()) {
    mkdirSync(path, { mode: 0o700 });
    if (posix) chmodSync(path, 0o700);
  }
}

function createEmptyFile(file: string, posix: boolean): void {
  const descriptor = openSync(file, "wx", 0o600);
  try {
    if (posix) fchmodSync(descriptor, 0o600);
  } finally {
    closeSync(descriptor);
  }
}

function userVersion(connection: Connection): number {
  return Number(connection.get("PRAGMA user_version")?.["user_version"]);
}

/** The refusal for a schema version openStore does not open, or null for 0 and 1. */
function versionRefusal(version: number): OpenError | null {
  if (version === 0 || version === 1) return null;
  return version < 0 ? "store-version-invalid" : "store-newer";
}

function rollback(connection: Connection): void {
  try {
    connection.exec("ROLLBACK");
  } catch {
    // Nothing was begun, or SQLite already rolled back.
  }
}

function createSchema(connection: Connection): void {
  connection.exec("BEGIN IMMEDIATE");
  try {
    if (userVersion(connection) === 0) {
      connection.exec(SCHEMA_1);
      connection.exec("PRAGMA user_version = 1");
    }
    connection.exec("COMMIT");
  } catch (error) {
    rollback(connection);
    throw error;
  }
}

/**
 * Opens the store at `file`. In order, and each before anything is created: the
 * repository check, lexically and on the real path; the link check on the database,
 * `-wal` and `-shm` files; on darwin and linux, the mode check; then `store-file-orphan`
 * when the database file is missing and a `-wal` or `-shm` file is present. Only then
 * the folder and an empty database file at 0o700 and 0o600. Then the schema version, read
 * before any pragma on a read-only connection: `store-newer` above 1 and
 * `store-version-invalid` below 0 return before a read-write connection opens. Otherwise,
 * with the reader still open, the read-write connection opens and re-reads the version as
 * its first statement, and refuses the same way; it closes before the reader, so its close
 * is never the last and never checkpoints a pending `-wal`. On that refusal the reader
 * reads the version once more before the writer closes: a reader that read the file in
 * DELETE mode holds no lock after its read, so if another program switched the file to
 * WAL since, only that second read joins the reader to the WAL and keeps the writer's
 * close from being the last. If the second read throws, the writer still closes first.
 * Either way a refused database and its `-wal` keep their bytes; SQLite may leave a
 * `-shm` beside it, and an empty `-wal` where there was none (ruling 7). Then the reader closes, and the pragmas and, at version
 * 0, schema 1 follow on the version the read-write connection read. openStore promises
 * only that version, on the connection it returns: a change another program makes after
 * that re-read is the same as one made after open, and out of scope (ruling 9).
 * `createSchema` still re-reads it inside its own transaction. Every connection opens
 * with the busy timeout, so the timeout covers every statement openStore runs, the version
 * reads included. A lock held past it is thrown as SQLite's busy error (errcode 5), as
 * before, with no code of its own.
 * A DELETE-mode database beside a hot rollback journal, which a writer that crashed in the
 * middle of a transaction leaves, makes the read-only version read throw SQLite's errcode
 * 776 (`SQLITE_READONLY_ROLLBACK`). The database and its `-journal` keep their bytes, so
 * the next call throws it again. A store openStore creates is in WAL mode, so this needs
 * a DELETE-mode file and an earlier crash.
 * A failure of the operating system outside these refusals, such as a parent path that
 * is a regular file or a folder that cannot be searched, is thrown as the system error,
 * with its code (`EEXIST`, `EACCES` and the like).
 */
export function openStore(file: string, options: OpenOptions = {}): OpenResult {
  const busyTimeoutMs = options.busyTimeoutMs ?? DEFAULT_BUSY_TIMEOUT_MS;
  if (!Number.isInteger(busyTimeoutMs) || busyTimeoutMs < 0 || busyTimeoutMs > MAX_BUSY_TIMEOUT_MS) {
    throw new RangeError(`busyTimeoutMs is a whole number of milliseconds from 0 to ${MAX_BUSY_TIMEOUT_MS}`);
  }
  const path = resolve(file);
  const dir = dirname(path);

  if (underRepository(dir)) return { kind: "error", code: "store-in-repository" };
  if (underRepository(realpathSync(deepestDirectory(dir)))) return { kind: "error", code: "store-in-repository" };

  const stats = [path, `${path}-wal`, `${path}-shm`].map(lstatOrNull);
  for (const stat of stats) {
    if (stat !== null && !(stat.isFile() && stat.nlink === 1)) return { kind: "error", code: "store-file-unsafe" };
  }

  const host = platform();
  const posix = host === "darwin" || host === "linux";
  if (posix) {
    for (const stat of stats) {
      if (stat !== null && (stat.mode & GROUP_OR_OTHER) !== 0) return { kind: "error", code: "store-file-mode" };
    }
  }
  // A side file without its database may hold closes that a new database would discard.
  if (stats[0] === null && (stats[1] !== null || stats[2] !== null)) return { kind: "error", code: "store-file-orphan" };
  createDirectories(dir, posix);
  if (stats[0] === null) createEmptyFile(path, posix);

  // Before any pragma, since `journal_mode = WAL` rewrites the header of a file in another
  // mode. The busy timeout comes with each connection, so the version reads wait for a
  // lock too. A read-write connection's last close would checkpoint a pending `-wal` into
  // the database file and delete it; a read-only one never does, and while the reader is
  // open the writer's close is not the last.
  const reader = openConnection(path, { readOnly: true, timeout: busyTimeoutMs });
  let connection: Connection;
  let version: number;
  try {
    const refusal = versionRefusal(userVersion(reader));
    if (refusal !== null) return { kind: "error", code: refusal };
    connection = openConnection(path, { timeout: busyTimeoutMs });
    try {
      version = userVersion(connection);
    } catch (error) {
      connection.close();
      throw error;
    }
    const changed = versionRefusal(version);
    if (changed !== null) {
      // The reader holds a WAL only if it read the file in WAL mode. If another program
      // switched the file from DELETE to WAL after the reader's read, the writer's close would
      // be the last and checkpoint; reading again joins the reader to the current WAL first.
      try {
        userVersion(reader);
      } finally {
        connection.close();
      }
      return { kind: "error", code: changed };
    }
  } finally {
    reader.close();
  }
  try {
    const mode = connection.get("PRAGMA journal_mode = WAL")?.["journal_mode"];
    if (mode !== "wal") throw new Error(`journal_mode is ${String(mode)}, not wal`);
    connection.exec("PRAGMA foreign_keys = ON");
    connection.exec("PRAGMA recursive_triggers = ON");
    if (version === 0) createSchema(connection);
  } catch (error) {
    connection.close();
    throw error;
  }
  const store: Store = Object.freeze({ file: path });
  held.set(store, { connection, afterBegin: options.afterBegin });
  return { kind: "open", store };
}

function heldFor(store: Store): Held {
  const found = held.get(store);
  if (found === undefined) throw new Error("the store is closed");
  return found;
}

/** Test seam: the store's own connection, for raw statements in the tests. index.ts does not export it. */
export function connectionOf(store: Store): Connection {
  return heldFor(store).connection;
}

export function closeStore(store: Store): void {
  const found = held.get(store);
  if (found === undefined) return;
  held.delete(store);
  found.connection.close();
}

function validFileName(fileName: string): boolean {
  const length = [...fileName].length;
  return length >= 1 && length <= 255 && !UNSAFE_NAME.test(fileName);
}

function validInstant(now: string): boolean {
  const match = INSTANT.exec(now);
  if (match === null) return false;
  return isCivilDate(match[1] ?? "") && Number(match[2]) <= 23 && Number(match[3]) <= 59 && Number(match[4]) <= 59;
}

/** `csv-`, the first 48 hex digits of the document's hash, `-`, and the ticker in lower case with `.` written `-`. */
export function sourceIdFor(sha256: string, ticker: string): string {
  return `csv-${sha256.slice(0, 48)}-${ticker.toLowerCase().replaceAll(".", "-")}`;
}

function valuesOn(connection: Connection, seriesKey: string, date: string): string[] {
  return connection
    .all("SELECT value FROM observations WHERE series_key = ? AND as_of_date = ? ORDER BY id", seriesKey, date)
    .map((row) => String(row["value"]));
}

function differ(values: readonly string[]): boolean {
  const first = values[0];
  return first !== undefined && values.some((value) => !sameValue(value, first));
}

/** The stored close just before `firstDate`, when that date holds one value by exact fraction. */
function previousClose(connection: Connection, seriesKey: string, firstDate: string): Previous {
  const before = connection.get(
    "SELECT as_of_date FROM observations WHERE series_key = ? AND as_of_date < ? ORDER BY as_of_date DESC LIMIT 1",
    seriesKey,
    firstDate,
  );
  if (before === undefined) return { reason: "no-earlier-close" };
  const date = String(before["as_of_date"]);
  const values = valuesOn(connection, seriesKey, date);
  const value = values[0];
  if (value === undefined || differ(values)) return { reason: "earlier-close-conflict" };
  return { date, value };
}

interface Plan {
  ticker: string;
  fileName: string;
  now: string;
  sha256: string;
  sourceId: string;
  seriesKey: string;
  rows: CsvRow[];
  skipped: CsvSkip[];
}

function write(connection: Connection, plan: Plan): ImportResult {
  const { fileName, now, sha256, sourceId, seriesKey, rows } = plan;
  const first = rows[0];
  if (first === undefined) throw new Error("a parsed file has at least one row");

  const document = connection.get("SELECT id FROM documents WHERE sha256 = ?", sha256);
  const storedDocument = document === undefined ? null : Number(document["id"]);
  if (storedDocument !== null) {
    const other = connection.get("SELECT 1 AS other FROM sources WHERE document_id = ? AND series_key <> ? LIMIT 1", storedDocument, seriesKey);
    if (other !== undefined) return { kind: "error", code: "document-other-series" };
  }
  const source = connection.get("SELECT document_id FROM sources WHERE id = ?", sourceId);
  if (source !== undefined && Number(source["document_id"]) !== storedDocument) return { kind: "error", code: "source-id-collision" };

  const previous = previousClose(connection, seriesKey, first.date);

  const documentId =
    storedDocument ??
    connection.run("INSERT INTO documents (kind, file_name, sha256, redacted) VALUES ('csv-closes', ?, ?, 0)", fileName, sha256)
      .lastInsertRowid;
  if (source === undefined) {
    connection.run(
      "INSERT INTO sources (id, kind, document_id, series_key, page, url, retrieved_at) VALUES (?, 'csv-closes', ?, ?, NULL, NULL, ?)",
      sourceId,
      documentId,
      seriesKey,
      now,
    );
  }

  const added = new Map<string, number>();
  let duplicates = 0;
  for (const row of rows) {
    const stored = connection.get(
      "SELECT id FROM observations WHERE series_key = ? AND as_of_date = ? AND value = ? AND source_id = ?",
      seriesKey,
      row.date,
      row.value,
      sourceId,
    );
    if (stored !== undefined) {
      duplicates += 1;
      continue;
    }
    const { lastInsertRowid } = connection.run(
      "INSERT INTO observations (series_key, as_of_date, value, source_id, provenance, imported_at) VALUES (?, ?, ?, ?, 'imported-csv', ?)",
      seriesKey,
      row.date,
      row.value,
      sourceId,
      now,
    );
    added.set(row.date, lastInsertRowid);
  }

  const flags = splitFlags(rows, "date" in previous ? previous : null).filter((flag) => added.has(flag.date));
  for (const flag of flags) {
    connection.run(
      "INSERT INTO observation_flags (observation_id, code, detail) VALUES (?, 'possible-split', ?)",
      added.get(flag.date) ?? null,
      JSON.stringify({ from: flag.from, fromValue: flag.fromValue, ratio: flag.ratio }),
    );
  }

  const conflicts: { date: string; values: string[] }[] = [];
  for (const row of rows) {
    const values = valuesOn(connection, seriesKey, row.date);
    if (differ(values)) conflicts.push({ date: row.date, values });
  }

  return {
    kind: "imported",
    sourceId,
    sha256,
    rows: rows.length,
    added: added.size,
    duplicates,
    skipped: plan.skipped,
    conflicts,
    flags,
    previous,
  };
}

/**
 * Imports one CSV file of daily closes for one ticker, all or nothing, in one
 * `BEGIN IMMEDIATE` transaction. `now` is the only clock the store reads.
 */
export function importCloses(store: Store, input: ImportInput): ImportResult {
  const { ticker, fileName, bytes, now } = input;
  if (!TICKER.test(ticker)) return { kind: "error", code: "ticker-invalid" };
  if (!validFileName(fileName)) return { kind: "error", code: "file-name-invalid" };
  if (bytes.length > MAX_BYTES) return { kind: "error", code: "file-too-large" };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return { kind: "error", code: "encoding-invalid" };
  }
  if (!validInstant(now)) return { kind: "error", code: "now-invalid" };
  const parsed = parseClosesCsv(text);
  if (parsed.kind === "rejected") return parsed;

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const plan: Plan = {
    ticker,
    fileName,
    now,
    sha256,
    sourceId: sourceIdFor(sha256, ticker),
    seriesKey: `close:${ticker}`,
    rows: parsed.rows,
    skipped: parsed.skipped,
  };

  const { connection, afterBegin } = heldFor(store);
  try {
    connection.exec("BEGIN IMMEDIATE");
  } catch (error) {
    if (isBusy(error)) return { kind: "error", code: "store-busy" };
    throw error;
  }
  try {
    afterBegin?.();
    const result = write(connection, plan);
    connection.exec(result.kind === "imported" ? "COMMIT" : "ROLLBACK");
    return result;
  } catch (error) {
    rollback(connection);
    if (isBusy(error)) return { kind: "error", code: "store-busy" };
    throw error;
  }
}

function seriesOf(tickers: readonly string[]): string[] {
  return [...new Set(tickers)];
}

/** Every stored close for `tickers` dated on or before `asOf`, conflicts as they are, no date filled. */
export function closesFor(store: Store, tickers: readonly string[], asOf: string): Close[] | ReadError {
  if (!isCivilDate(asOf)) return { kind: "error", code: "as-of-invalid" };
  const { connection } = heldFor(store);
  const closes: Close[] = [];
  for (const ticker of seriesOf(tickers)) {
    const rows = connection.all(
      "SELECT as_of_date, source_id, value FROM observations WHERE series_key = ? AND as_of_date <= ? ORDER BY as_of_date, source_id, value",
      `close:${ticker}`,
      asOf,
    );
    for (const row of rows) {
      closes.push({ ticker, date: String(row["as_of_date"]), value: String(row["value"]), source: String(row["source_id"]) });
    }
  }
  return closes;
}

/** The latest stored date on or before `asOf` per ticker, or null. A close after `asOf` never shows. */
export function latestCloseDates(
  store: Store,
  tickers: readonly string[],
  asOf: string,
): { ticker: string; date: string | null }[] | ReadError {
  if (!isCivilDate(asOf)) return { kind: "error", code: "as-of-invalid" };
  const { connection } = heldFor(store);
  return seriesOf(tickers).map((ticker) => {
    const row = connection.get(
      "SELECT max(as_of_date) AS latest FROM observations WHERE series_key = ? AND as_of_date <= ?",
      `close:${ticker}`,
      asOf,
    );
    const latest = row?.["latest"];
    return { ticker, date: typeof latest === "string" ? latest : null };
  });
}
