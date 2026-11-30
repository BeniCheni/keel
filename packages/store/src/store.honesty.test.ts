import { chmodSync, linkSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { CLOSE_GRAMMAR, isCivilDate } from "./csv.ts";
import { storePath } from "./location.ts";
import { type Connection, openConnection, type SqlValue } from "./sqlite.ts";
import { closesFor, closeStore, connectionOf, importCloses, latestCloseDates, openStore, type Store } from "./store.ts";
import { fixtureNames, payloadText } from "./test-support/fixtures.test.ts";
import {
  bytes,
  counts,
  dump,
  imported,
  importFixture,
  importText,
  NOW,
  openIn,
  rows,
  scratch,
  snapshot,
  TABLES,
} from "./test-support/store.test.ts";

/**
 * The honesty tests of S04. `shared` takes the suite's imports in order; the last tests
 * read everything this file stored.
 */

const WALKS: [string, string][] = [
  ["walk-alfa.csv", "ALFA"],
  ["walk-brvo.csv", "BRVO"],
  ["walk-chrl.csv", "CHRL"],
  ["walk-dlta.csv", "DLTA"],
];
const TICKERS = WALKS.map(([, ticker]) => ticker);
const OLD = "2000-01-01T00:00:00.000Z";

const sharedDirectory = scratch();
const shared = openIn(sharedDirectory);
const skips = openIn();
const everyStore: Store[] = [shared, skips];

function dataLines(text: string): string[] {
  return text.split("\n").filter((line) => line !== "").slice(1);
}

test("the Close column is the only one read: every stored value is its line's Close, never its Adj Close", () => {
  for (const [name, ticker] of WALKS) {
    imported(importFixture(shared, ticker, name));
    const cells = new Map(dataLines(payloadText(name)).map((line) => [line.split(",")[0], line.split(",")]));
    const stored = rows(shared, "SELECT as_of_date, value FROM observations WHERE series_key = ?", `close:${ticker}`);
    expect(stored.length, name).toBe(cells.size);
    for (const row of stored) {
      const line = cells.get(String(row["as_of_date"])) ?? [];
      expect(row["value"], `${name} ${String(row["as_of_date"])}`).toBe(line[4]);
      expect(row["value"], `${name} ${String(row["as_of_date"])}`).not.toBe(line[5]);
    }
  }
});

test("a file with any rejected line stores nothing, even when its defect follows valid lines", () => {
  const rejects = fixtureNames().filter((name) => name.startsWith("reject-"));
  expect(rejects).toHaveLength(9);
  for (const name of rejects) {
    const before = dump(shared);
    const countsBefore = counts(shared);
    expect(importFixture(shared, "ALFA", name).kind, name).toBe("rejected");
    expect(counts(shared), name).toEqual(countsBefore);
    expect(dump(shared), name).toBe(before);
  }
});

test("a missing close is never stored: skip-null.csv stores no row for a skipped date, and no value is 0, empty or null", () => {
  const result = imported(importFixture(skips, "ALFA", "skip-null.csv"));
  expect(result.skipped.map((skip) => skip.code)).toEqual(["close-empty", "line-blank", "close-null"]);
  expect(rows(skips, "SELECT as_of_date, value FROM observations ORDER BY as_of_date")).toEqual([
    { as_of_date: "2026-03-02", value: "100.00" },
    { as_of_date: "2026-03-05", value: "101.50" },
  ]);
  for (const date of ["2026-03-03", "2026-03-04"]) {
    expect(rows(skips, "SELECT id FROM observations WHERE as_of_date = ?", date), date).toEqual([]);
  }
});

test("a conflict is kept side by side: both values come back in the stated order, and the result names the date", () => {
  const [date, , , , close] = (dataLines(payloadText("walk-brvo.csv"))[40] ?? "").split(",");
  const before = rows(shared, "SELECT id, as_of_date, value, source_id FROM observations WHERE series_key = 'close:BRVO' ORDER BY id");
  const walkSource = String(before[0]?.["source_id"]);
  const result = imported(importText(shared, "BRVO", `Date,Close\n${date},777.77\n`, "brvo-conflict.csv"));
  expect(result.conflicts).toEqual([{ date, values: [close, "777.77"] }]);
  const both = [
    { ticker: "BRVO", date, value: close, source: walkSource },
    { ticker: "BRVO", date, value: "777.77", source: result.sourceId },
  ].sort((left, right) => (left.source < right.source ? -1 : 1));
  const read = closesFor(shared, ["BRVO"], date ?? "");
  expect(Array.isArray(read) ? read.filter((row) => row.date === date) : read).toEqual(both);
  // The earlier rows are byte-equal to before.
  const after = rows(shared, "SELECT id, as_of_date, value, source_id FROM observations WHERE series_key = 'close:BRVO' ORDER BY id");
  expect(after.slice(0, before.length)).toEqual(before);
});

test("a split flag changes no value: the flagged row is stored with the file's text", () => {
  const result = imported(importFixture(shared, "ALFA", "split-boundary.csv"));
  expect(result.flags.map((flag) => flag.date)).toEqual(["2028-01-03"]);
  expect(rows(shared, "SELECT as_of_date, value FROM observations WHERE source_id = ? ORDER BY as_of_date", result.sourceId)).toEqual([
    { as_of_date: "2028-01-03", value: "143.565" },
    { as_of_date: "2028-01-04", value: "143.565" },
  ]);
});

interface Attempt {
  table: string;
  sql: string;
  params: SqlValue[];
  error: RegExp;
}

/** Every raw write that must fail, built from the rows `shared` holds. */
function attempts(): Attempt[] {
  const document = rows(shared, "SELECT * FROM documents ORDER BY id LIMIT 1")[0] ?? {};
  const source = rows(shared, "SELECT * FROM sources ORDER BY id LIMIT 1")[0] ?? {};
  const observation = rows(shared, "SELECT * FROM observations ORDER BY id LIMIT 1")[0] ?? {};
  const flag = rows(shared, "SELECT * FROM observation_flags ORDER BY observation_id LIMIT 1")[0] ?? {};
  const unusedSha = "f".repeat(64);
  const unusedId = 1_000_000;
  const detail = JSON.stringify({ from: "2000-01-03", fromValue: "1", ratio: "1/1" });
  const v = (row: Record<string, SqlValue>, column: string): SqlValue => row[column] ?? null;

  const meets: { table: string; columns: string; key: string; values: SqlValue[] }[] = [
    { table: "documents", columns: "id, kind, file_name, sha256, redacted", key: "id", values: [v(document, "id"), "csv-closes", "replaced.csv", unusedSha, 0] },
    { table: "documents", columns: "id, kind, file_name, sha256, redacted", key: "sha256", values: [unusedId, "csv-closes", "replaced.csv", v(document, "sha256"), 0] },
    {
      table: "sources",
      columns: "id, kind, document_id, series_key, page, url, retrieved_at",
      key: "id",
      values: [v(source, "id"), "csv-closes", v(source, "document_id"), v(source, "series_key"), null, null, OLD],
    },
    {
      table: "observations",
      columns: "id, series_key, as_of_date, value, source_id, provenance, imported_at",
      key: "id",
      values: [v(observation, "id"), v(observation, "series_key"), v(observation, "as_of_date"), "999.99", v(observation, "source_id"), "imported-csv", OLD],
    },
    {
      table: "observations",
      columns: "id, series_key, as_of_date, value, source_id, provenance, imported_at",
      key: "unique",
      values: [unusedId, v(observation, "series_key"), v(observation, "as_of_date"), v(observation, "value"), v(observation, "source_id"), "imported-csv", OLD],
    },
    { table: "observation_flags", columns: "observation_id, code, detail", key: "primary key", values: [v(flag, "observation_id"), "possible-split", detail] },
  ];
  const forms = [
    (table: string, columns: string, marks: string) => `INSERT OR REPLACE INTO ${table} (${columns}) VALUES (${marks})`,
    (table: string, columns: string, marks: string) => `REPLACE INTO ${table} (${columns}) VALUES (${marks})`,
    (table: string, columns: string, marks: string) => `INSERT OR IGNORE INTO ${table} (${columns}) VALUES (${marks})`,
    (table: string, columns: string, marks: string) => `INSERT INTO ${table} (${columns}) VALUES (${marks}) ON CONFLICT DO NOTHING`,
    (table: string, columns: string, marks: string) => `WITH x AS (SELECT 1) INSERT OR REPLACE INTO ${table} (${columns}) VALUES (${marks})`,
  ];
  const list: Attempt[] = [];
  for (const meet of meets) {
    const marks = meet.values.map(() => "?").join(", ");
    for (const form of forms) list.push({ table: `${meet.table} ${meet.key}`, sql: form(meet.table, meet.columns, marks), params: meet.values, error: /append-only/ });
  }
  list.push(
    { table: "documents", sql: "UPDATE documents SET file_name = 'changed.csv' WHERE id = ?", params: [v(document, "id")], error: /append-only/ },
    { table: "documents", sql: "DELETE FROM documents WHERE id = ?", params: [v(document, "id")], error: /append-only/ },
    { table: "sources", sql: "UPDATE sources SET retrieved_at = ? WHERE id = ?", params: [OLD, v(source, "id")], error: /append-only/ },
    { table: "sources", sql: "DELETE FROM sources WHERE id = ?", params: [v(source, "id")], error: /append-only/ },
    { table: "observations", sql: "UPDATE observations SET value = '999.99' WHERE id = ?", params: [v(observation, "id")], error: /append-only/ },
    { table: "observations", sql: "DELETE FROM observations WHERE id = ?", params: [v(observation, "id")], error: /append-only/ },
    {
      table: "observation_flags",
      sql: "UPDATE observation_flags SET detail = '{}' WHERE observation_id = ?",
      params: [v(flag, "observation_id")],
      error: /append-only/,
    },
    { table: "observation_flags", sql: "DELETE FROM observation_flags WHERE observation_id = ?", params: [v(flag, "observation_id")], error: /append-only/ },
    {
      table: "documents rowid",
      sql: "INSERT OR REPLACE INTO documents (rowid, kind, file_name, sha256, redacted) VALUES (?, 'csv-closes', 'replaced.csv', ?, 0)",
      params: [v(document, "id"), unusedSha],
      error: /append-only/,
    },
    {
      table: "observations rowid",
      sql: "INSERT OR REPLACE INTO observations (rowid, series_key, as_of_date, value, source_id, provenance, imported_at) VALUES (?, ?, ?, '999.99', ?, 'imported-csv', ?)",
      params: [v(observation, "id"), v(observation, "series_key"), v(observation, "as_of_date"), v(observation, "source_id"), OLD],
      error: /append-only/,
    },
    {
      table: "sources rowid",
      sql: "INSERT OR REPLACE INTO sources (rowid, id, kind, document_id, series_key, page, url, retrieved_at) VALUES (1, 'csv-unused', 'csv-closes', ?, ?, NULL, NULL, ?)",
      params: [v(source, "document_id"), v(source, "series_key"), OLD],
      error: /has no column named rowid/,
    },
    {
      table: "observation_flags rowid",
      sql: "INSERT OR REPLACE INTO observation_flags (rowid, observation_id, code, detail) VALUES (1, ?, 'possible-split', ?)",
      params: [unusedId, detail],
      error: /has no column named rowid/,
    },
  );
  return list;
}

test("a stored close is never changed or removed: every raw update, delete and replace fails, on either connection", () => {
  expect(rows(shared, "SELECT name, wr FROM pragma_table_list WHERE schema = 'main' AND name NOT LIKE 'sqlite_%' ORDER BY name")).toEqual([
    { name: "documents", wr: 0 },
    { name: "observation_flags", wr: 1 },
    { name: "observations", wr: 0 },
    { name: "sources", wr: 1 },
  ]);
  for (const table of TABLES) expect(counts(shared)[table], table).toBeGreaterThan(0);
  const before = dump(shared);
  const second = openConnection(join(sharedDirectory, "keel.sqlite"));
  try {
    expect(second.get("PRAGMA recursive_triggers")).toEqual({ recursive_triggers: 0 });
    const connections: [string, Connection][] = [
      ["store", connectionOf(shared)],
      ["second", second],
    ];
    const list = attempts();
    expect(list).toHaveLength(6 * 5 + 8 + 4);
    for (const [label, connection] of connections) {
      for (const attempt of list) {
        expect(() => connection.run(attempt.sql, ...attempt.params), `${label}: ${attempt.sql}`).toThrow(attempt.error);
      }
    }
  } finally {
    second.close();
  }
  expect(dump(shared)).toBe(before);
});

test("no directory is stored, and every flag's detail is exactly from, fromValue and ratio", () => {
  for (const fileName of ["imports/walk.csv", "imports\\walk.csv", "/walk.csv"]) {
    expect(importCloses(shared, { ticker: "ALFA", fileName, bytes: bytes("Date,Close\n2030-01-02,1\n"), now: NOW }), fileName).toEqual({
      kind: "error",
      code: "file-name-invalid",
    });
  }
  let details = 0;
  for (const store of everyStore) {
    for (const table of TABLES) {
      for (const row of rows(store, `SELECT * FROM ${table}`)) {
        for (const [column, value] of Object.entries(row)) {
          if (table === "observation_flags" && column === "detail") continue;
          if (typeof value === "string") expect(/[/\\]/.test(value), `${table}.${column} ${value}`).toBe(false);
        }
      }
    }
    for (const row of rows(store, "SELECT detail FROM observation_flags")) {
      details += 1;
      const detail = JSON.parse(String(row["detail"])) as Record<string, unknown>;
      expect(Object.keys(detail).sort()).toEqual(["from", "fromValue", "ratio"]);
      expect(isCivilDate(String(detail["from"]))).toBe(true);
      expect(CLOSE_GRAMMAR.test(String(detail["fromValue"]))).toBe(true);
      expect(String(detail["ratio"])).toMatch(/^[1-9][0-9]*\/[1-9][0-9]*$/);
    }
  }
  expect(details).toBeGreaterThan(0);
});

test("closesFor never returns a close after asOf or one the store does not hold; latestCloseDates never a date after asOf", () => {
  const held = new Set(
    rows(shared, "SELECT series_key, as_of_date, value, source_id FROM observations").map(
      (row) => `${String(row["series_key"])} ${String(row["as_of_date"])} ${String(row["value"])} ${String(row["source_id"])}`,
    ),
  );
  for (const asOf of ["2025-12-31", "2026-01-02", "2026-03-03", "2026-06-30", "2027-12-31", "2028-01-03", "2028-01-04", "2099-12-31"]) {
    const read = closesFor(shared, TICKERS, asOf);
    if (!Array.isArray(read)) throw new Error(`closesFor gave ${read.code}`);
    const expected = Number(rows(shared, "SELECT count(*) AS n FROM observations WHERE as_of_date <= ?", asOf)[0]?.["n"]);
    expect(read, asOf).toHaveLength(expected);
    for (const close of read) {
      expect(close.date <= asOf, `${asOf} ${close.date}`).toBe(true);
      expect(held.has(`close:${close.ticker} ${close.date} ${close.value} ${close.source}`)).toBe(true);
    }
    const latest = latestCloseDates(shared, TICKERS, asOf);
    if (!Array.isArray(latest)) throw new Error(`latestCloseDates gave ${latest.code}`);
    for (const entry of latest) {
      const max = rows(shared, "SELECT max(as_of_date) AS d FROM observations WHERE series_key = ? AND as_of_date <= ?", `close:${entry.ticker}`, asOf)[0]?.["d"];
      expect(entry.date, `${asOf} ${entry.ticker}`).toBe(max ?? null);
      if (entry.date !== null) expect(entry.date <= asOf).toBe(true);
    }
  }
});

test("storePath reads only its argument, never process.env", () => {
  const saved = process.env["KEEL_DATA_DIR"];
  process.env["KEEL_DATA_DIR"] = "/sentinel/keel-data";
  try {
    expect(storePath({ env: {}, platform: "darwin", home: "/Users/u" })).toEqual({
      kind: "path",
      dir: "/Users/u/Library/Application Support/keel",
      file: "/Users/u/Library/Application Support/keel/keel.sqlite",
    });
  } finally {
    if (saved === undefined) delete process.env["KEEL_DATA_DIR"];
    else process.env["KEEL_DATA_DIR"] = saved;
  }
});

test("an empty KEEL_DATA_DIR is never the default location, on any platform", () => {
  for (const platform of ["darwin", "linux", "win32", "freebsd", "aix", "openbsd", "sunos", "android", ""]) {
    for (const home of ["/Users/u", ""]) {
      const env = { KEEL_DATA_DIR: "", XDG_DATA_HOME: "/x", APPDATA: "C:\\Users\\u\\AppData\\Roaming" };
      expect(storePath({ env, platform, home }), `${platform} ${home}`).toEqual({ kind: "error", code: "data-dir-empty" });
    }
  }
});

test("a store is never opened inside a repository, through a linked directory, or through a linked database file", () => {
  const repository = scratch();
  mkdirSync(join(repository, ".git"));
  mkdirSync(join(repository, "sub"));
  expect(openStore(join(repository, "keel.sqlite"))).toEqual({ kind: "error", code: "store-in-repository" });
  const link = join(scratch(), "link");
  symlinkSync(join(repository, "sub"), link);
  expect(openStore(join(link, "keel.sqlite"))).toEqual({ kind: "error", code: "store-in-repository" });
  expect(readdirSync(repository).sort()).toEqual([".git", "sub"]);
  expect(readdirSync(join(repository, "sub"))).toEqual([]);

  const target = join(repository, "sub", "target.sqlite");
  writeFileSync(target, "synthetic target inside a repository\n", { mode: 0o600 });
  chmodSync(target, 0o600);
  const targets = snapshot(join(repository, "sub"));
  for (const kind of ["symbolic", "hard"]) {
    const directory = scratch();
    if (kind === "symbolic") symlinkSync(target, join(directory, "keel.sqlite"));
    else linkSync(target, join(directory, "keel.sqlite"));
    const result = openStore(join(directory, "keel.sqlite"));
    if (result.kind === "open") closeStore(result.store);
    expect(result, kind).toEqual({ kind: "error", code: "store-file-unsafe" });
    expect(readdirSync(directory), kind).toEqual(["keel.sqlite"]);
    if (kind === "symbolic") expect(snapshot(join(repository, "sub")), kind).toEqual(targets);
  }
});
