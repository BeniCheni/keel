import { spawn } from "node:child_process";
import { chmodSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { type Connection, isBusy, openConnection } from "./sqlite.ts";
import { closeStore, importCloses, openStore } from "./store.ts";
import { bytes, counts, NOW, openIn, scratch } from "./test-support/store.test.ts";

const INPUT = { ticker: "ALFA", fileName: "lock.csv", bytes: bytes("Date,Close\n2026-03-02,100\n2026-03-03,101\n"), now: NOW };
const DB = "keel.sqlite";
const STORE = new URL("./store.ts", import.meta.url).href;

/**
 * openStore in a child Node, as node.test.ts runs one: a synchronous wait in this process
 * would block the timer that releases the lock. It prints `ready` just before the call,
 * then the outcome and how long the call took.
 */
const CHILD = [
  "const [store, file, timeout] = process.argv.slice(1);",
  "const { closeStore, openStore } = await import(store);",
  'process.stdout.write("ready\\n");',
  "const start = Date.now();",
  "let outcome;",
  "try {",
  "  const result = openStore(file, { busyTimeoutMs: Number(timeout) });",
  '  outcome = result.kind === "open" ? "open" : result.code;',
  '  if (result.kind === "open") closeStore(result.store);',
  "} catch (error) {",
  "  outcome = `errcode ${error.errcode}`;",
  "}",
  'process.stdout.write(`${JSON.stringify({ outcome, waited: Date.now() - start })}\\n`);',
].join("\n");

interface Waited {
  outcome: string;
  waited: number;
}

/**
 * Runs the child on `file` while `peer` holds a lock, and rolls `peer` back `releaseAfter`
 * milliseconds after the child is ready, or only after the child exits when it is null.
 */
function openWhileLocked(file: string, peer: Connection, busyTimeoutMs: number, releaseAfter: number | null): Promise<Waited> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", CHILD, STORE, file, String(busyTimeoutMs)], {
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    let timer: ReturnType<typeof setTimeout> | undefined;
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      err += chunk;
    });
    child.stdout.on("data", (chunk) => {
      out += chunk;
      if (timer === undefined && releaseAfter !== null && out.startsWith("ready\n")) {
        timer = setTimeout(() => peer.exec("ROLLBACK"), releaseAfter);
      }
    });
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      const last = out.trim().split("\n").pop() ?? "";
      if (code !== 0 || !out.startsWith("ready\n") || !last.startsWith("{")) {
        reject(new Error(`child exit ${String(code)}: ${out}${err}`));
        return;
      }
      resolve(JSON.parse(last) as Waited);
    });
  });
}

/** Rolls `peer` back if it still holds its transaction, then closes it. */
function release(peer: Connection): void {
  try {
    peer.exec("ROLLBACK");
  } catch {
    // The timer already rolled it back.
  }
  peer.close();
}

/** A closed schema 1 store, put in DELETE journal mode, with nothing beside it. */
function deleteModeStore(): string {
  const directory = scratch();
  closeStore(openIn(directory));
  const file = join(directory, DB);
  const raw = openConnection(file);
  expect(raw.get("PRAGMA journal_mode = DELETE")).toEqual({ journal_mode: "delete" });
  raw.close();
  expect(readdirSync(directory)).toEqual([DB]);
  return file;
}

test("openStore waits for an exclusive lock that a second connection releases inside the busy timeout, and opens", { timeout: 30_000 }, async () => {
  const file = deleteModeStore();
  const peer = openConnection(file);
  peer.exec("BEGIN EXCLUSIVE");
  let result: Waited;
  try {
    result = await openWhileLocked(file, peer, 5000, 300);
  } finally {
    release(peer);
  }
  expect(result.outcome).toBe("open");
  // The lock was held for 300 ms after the child was ready, so the version read waited for it.
  expect(result.waited).toBeGreaterThanOrEqual(200);
});

test("openStore waits for the write lock a second connection holds on a new WAL-mode file, then gives it schema 1", { timeout: 30_000 }, async () => {
  const directory = scratch();
  const file = join(directory, DB);
  writeFileSync(file, "", { mode: 0o600 });
  chmodSync(file, 0o600);
  const peer = openConnection(file);
  expect(peer.get("PRAGMA journal_mode = WAL")).toEqual({ journal_mode: "wal" });
  // As a second openStore would hold it while it creates the schema; readers still pass in WAL mode.
  peer.exec("BEGIN IMMEDIATE");
  let result: Waited;
  try {
    result = await openWhileLocked(file, peer, 5000, 300);
  } finally {
    release(peer);
  }
  expect(result.outcome).toBe("open");
  expect(result.waited).toBeGreaterThanOrEqual(200);
  const check = openConnection(file);
  try {
    expect(check.get("PRAGMA user_version")).toEqual({ user_version: 1 });
  } finally {
    check.close();
  }
});

test("a lock held past the busy timeout is thrown as SQLite's busy error once the timeout has passed", { timeout: 30_000 }, async () => {
  const file = deleteModeStore();
  const peer = openConnection(file);
  peer.exec("BEGIN EXCLUSIVE");
  let result: Waited;
  try {
    result = await openWhileLocked(file, peer, 150, null);
  } finally {
    release(peer);
  }
  expect(result.outcome).toBe("errcode 5");
  expect(result.waited).toBeGreaterThanOrEqual(150);
});

/**
 * A writer in a child Node whose one-page cache spills a big transaction into the database
 * file, the original pages going to the `-journal` first. It prints `ready` and waits to be
 * killed, so the `-journal` is left hot.
 */
const CRASHING_WRITER = [
  'const { DatabaseSync } = await import("node:sqlite");',
  "const db = new DatabaseSync(process.argv[1]);",
  'db.exec("PRAGMA cache_size = 1");',
  'db.exec("BEGIN IMMEDIATE");',
  'db.exec("CREATE TABLE synthetic_spill (b BLOB NOT NULL)");',
  'const insert = db.prepare("INSERT INTO synthetic_spill (b) VALUES (zeroblob(1000))");',
  "for (let i = 0; i < 200; i += 1) insert.run();",
  'process.stdout.write("ready\\n");',
  "setInterval(() => {}, 60_000);",
].join("\n");

/** Runs CRASHING_WRITER on `file` and kills it once it is ready. */
function crashMidWrite(file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", CRASHING_WRITER, file], {
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      err += chunk;
    });
    child.stdout.on("data", (chunk) => {
      out += chunk;
      if (out.startsWith("ready\n")) child.kill("SIGKILL");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (out.startsWith("ready\n")) resolve();
      else reject(new Error(`child exit ${String(code)}: ${out}${err}`));
    });
  });
}

test("a DELETE-mode store left with a hot rollback journal by a crashed writer makes openStore throw errcode 776 on two calls in a row, and the database and -journal keep their bytes", { timeout: 30_000 }, async () => {
  const file = deleteModeStore();
  await crashMidWrite(file);
  const journal = `${file}-journal`;
  expect(readdirSync(dirname(file)).sort()).toEqual([DB, `${DB}-journal`]);
  const database = readFileSync(file);
  const pending = readFileSync(journal);
  expect(pending.length).toBeGreaterThan(0);
  for (const attempt of ["first", "second"]) {
    let thrown: unknown;
    try {
      const result = openStore(file);
      if (result.kind === "open") closeStore(result.store);
    } catch (error) {
      thrown = error;
    }
    // SQLITE_READONLY_ROLLBACK: the read-only version read cannot roll the journal back.
    expect((thrown as { errcode?: unknown } | undefined)?.errcode, attempt).toBe(776);
    expect(readdirSync(dirname(file)).sort(), attempt).toEqual([DB, `${DB}-journal`]);
    expect(readFileSync(file), attempt).toEqual(database);
    expect(readFileSync(journal), attempt).toEqual(pending);
  }
});

test("a second writer that cannot take the lock within the timeout gets store-busy and stores nothing", () => {
  const directory = scratch();
  const store = openIn(directory, { busyTimeoutMs: 50 });
  const before = counts(store);
  const writer = openConnection(join(directory, "keel.sqlite"));
  writer.exec("BEGIN IMMEDIATE");
  try {
    expect(importCloses(store, INPUT)).toEqual({ kind: "error", code: "store-busy" });
    expect(counts(store)).toEqual(before);
  } finally {
    writer.exec("COMMIT");
    writer.close();
  }
  expect(importCloses(store, INPUT)).toMatchObject({ kind: "imported", added: 2 });
});

test("the import takes the write lock before it reads, and calls afterBegin exactly once", () => {
  const directory = scratch();
  const file = join(directory, "keel.sqlite");
  const seen: string[] = [];
  const store = openIn(directory, {
    afterBegin: () => {
      const third = openConnection(file);
      try {
        third.exec("PRAGMA busy_timeout = 0");
        third.exec("BEGIN IMMEDIATE");
        third.exec("ROLLBACK");
        seen.push("began");
      } catch (error) {
        seen.push(isBusy(error) ? "busy" : String(error));
      } finally {
        third.close();
      }
    },
  });
  expect(importCloses(store, INPUT)).toMatchObject({ kind: "imported", added: 2 });
  expect(seen).toEqual(["busy"]);
});

test("control: a deferred BEGIN holds no write lock, so it would not give the third connection a busy error", () => {
  const directory = scratch();
  const file = join(directory, "keel.sqlite");
  openIn(directory);
  const deferred = openConnection(file);
  const third = openConnection(file);
  try {
    deferred.exec("BEGIN");
    deferred.get("SELECT count(*) AS n FROM observations");
    third.exec("PRAGMA busy_timeout = 0");
    third.exec("BEGIN IMMEDIATE");
    third.exec("ROLLBACK");
    deferred.exec("ROLLBACK");
  } finally {
    third.close();
    deferred.close();
  }
});
