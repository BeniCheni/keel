import {
  chmodSync,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Connection, type ConnectionOptions, openConnection } from "./sqlite.ts";
import { closeStore, connectionOf, openStore } from "./store.ts";
import { imported, importText, openIn, rows, scratch, snapshot } from "./test-support/store.test.ts";

const POSIX = process.platform === "darwin" || process.platform === "linux";
const DB = "keel.sqlite";
const WAL = "keel.sqlite-wal";
const SHM = "keel.sqlite-shm";
/** A synthetic close that the snapshots below keep in the `-wal` file only. */
const WAL_CLOSE = "123.456789";

/**
 * Every connection opened, with its options, every statement sent to one, and every close,
 * in order. A recorder, not a stand-in: each call goes on to the real connection.
 */
const sent = vi.hoisted((): string[] => []);
vi.mock("./sqlite.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./sqlite.ts")>();
  return {
    ...actual,
    openConnection: (file: string, options?: ConnectionOptions): Connection => {
      sent.push(`open ${JSON.stringify(options ?? {})}`);
      const connection = actual.openConnection(file, options);
      return {
        exec: (sql) => {
          sent.push(sql);
          connection.exec(sql);
        },
        all: (sql, ...params) => {
          sent.push(sql);
          return connection.all(sql, ...params);
        },
        get: (sql, ...params) => {
          sent.push(sql);
          return connection.get(sql, ...params);
        },
        run: (sql, ...params) => {
          sent.push(sql);
          return connection.run(sql, ...params);
        },
        close: () => {
          sent.push("close");
          connection.close();
        },
      };
    },
  };
});

let umask = 0;
beforeEach(() => {
  umask = process.umask(0o022);
});
afterEach(() => {
  process.umask(umask);
});

function mode(path: string): number {
  return statSync(path).mode & 0o777;
}

function holds(path: string, text: string): boolean {
  return new TextDecoder("latin1").decode(readFileSync(path)).includes(text);
}

function refused(file: string): unknown {
  const result = openStore(file);
  if (result.kind === "open") closeStore(result.store);
  return result;
}

/**
 * Copies a live store's database file and `-wal` (and `-shm` when asked) into a new
 * directory while the store is still open, so the copied `-wal` holds a synthetic
 * close that the copied database file does not.
 */
function walCopy(files: readonly string[]): string {
  const source = scratch();
  const store = openIn(source);
  imported(importText(store, "ALFA", `Date,Close\n2026-03-02,${WAL_CLOSE}\n`));
  const target = scratch();
  for (const name of files) {
    copyFileSync(join(source, name), join(target, name));
    chmodSync(join(target, name), 0o600);
  }
  closeStore(store);
  return target;
}

/** A closed store: a `0o600` database file and nothing beside it. */
function closedStore(): string {
  const directory = scratch();
  const store = openIn(directory);
  imported(importText(store, "ALFA", "Date,Close\n2026-03-02,100\n"));
  closeStore(store);
  expect(readdirSync(directory)).toEqual([DB]);
  return directory;
}

test("a new file gets schema 1, and a second open changes nothing", () => {
  const directory = scratch();
  const store = openIn(directory);
  const schema = rows(store, "SELECT type, name, tbl_name, sql FROM sqlite_schema ORDER BY name");
  expect(rows(store, "PRAGMA user_version")).toEqual([{ user_version: 1 }]);
  expect(rows(store, "SELECT name, strict, wr FROM pragma_table_list WHERE schema = 'main' AND name NOT LIKE 'sqlite_%' ORDER BY name")).toEqual([
    { name: "documents", strict: 1, wr: 0 },
    { name: "observation_flags", strict: 1, wr: 1 },
    { name: "observations", strict: 1, wr: 0 },
    { name: "sources", strict: 1, wr: 1 },
  ]);
  const triggers = rows(store, "SELECT name FROM sqlite_schema WHERE type = 'trigger' ORDER BY name").map((row) => row["name"]);
  expect(triggers).toEqual(
    ["documents", "observation_flags", "observations", "sources"].flatMap((table) =>
      ["delete", "insert", "update"].map((kind) => `${table}_append_only_${kind}`),
    ),
  );
  closeStore(store);
  const again = openIn(directory);
  expect(rows(again, "PRAGMA user_version")).toEqual([{ user_version: 1 }]);
  expect(rows(again, "SELECT type, name, tbl_name, sql FROM sqlite_schema ORDER BY name")).toEqual(schema);
});

test("the store runs in WAL mode with recursive_triggers, foreign keys and the busy timeout", () => {
  const store = openIn();
  expect(rows(store, "PRAGMA journal_mode")).toEqual([{ journal_mode: "wal" }]);
  expect(rows(store, "PRAGMA recursive_triggers")).toEqual([{ recursive_triggers: 1 }]);
  expect(rows(store, "PRAGMA foreign_keys")).toEqual([{ foreign_keys: 1 }]);
  expect(rows(store, "PRAGMA busy_timeout")).toEqual([{ timeout: 5000 }]);
  expect(rows(openIn(scratch(), { busyTimeoutMs: 50 }), "PRAGMA busy_timeout")).toEqual([{ timeout: 50 }]);
});

test("a store at user_version 2 is store-newer and one below 0 is store-version-invalid: the database keeps its bytes, and only an empty -wal and a -shm may appear", () => {
  for (const [version, code] of [
    [2, "store-newer"],
    [2147483647, "store-newer"],
    [-1, "store-version-invalid"],
    [-2147483648, "store-version-invalid"],
  ] as const) {
    const label = `user_version ${version}`;
    const directory = scratch();
    closeStore(openIn(directory));
    const raw = openConnection(join(directory, DB));
    raw.exec(`PRAGMA user_version = ${version}`);
    expect(raw.get("PRAGMA user_version"), label).toEqual({ user_version: version });
    raw.close();
    const before = snapshot(directory);
    expect(readdirSync(directory), label).toEqual([DB]);
    expect(openStore(join(directory, DB)), label).toEqual({ kind: "error", code });
    // A read-only connection to a WAL-mode database creates a -wal and a -shm when there are
    // none, and its close removes neither. By ruling 7 and Beni's answer in round 3, the
    // database keeps its bytes and mode, a -shm may remain, and a new -wal is empty.
    expect(snapshot(directory).filter((entry) => entry.startsWith(`${DB} `)), label).toEqual(before);
    expect(readdirSync(directory).filter((name) => name !== DB && name !== WAL && name !== SHM), label).toEqual([]);
    if (existsSync(join(directory, WAL))) expect(readFileSync(join(directory, WAL)).length, label).toBe(0);
  }
});

test("a 0o600 database in DELETE journal mode at user_version -1 or 2 is refused before any pragma: same bytes, still delete, no side file", () => {
  for (const [version, code] of [
    [-1, "store-version-invalid"],
    [2, "store-newer"],
  ] as const) {
    const label = `user_version ${version}`;
    const directory = scratch();
    const file = join(directory, DB);
    const raw = openConnection(file);
    expect(raw.get("PRAGMA journal_mode = DELETE"), label).toEqual({ journal_mode: "delete" });
    raw.exec("CREATE TABLE synthetic (close TEXT NOT NULL)");
    raw.run("INSERT INTO synthetic (close) VALUES (?)", WAL_CLOSE);
    raw.exec(`PRAGMA user_version = ${version}`);
    raw.close();
    chmodSync(file, 0o600);
    const before = snapshot(directory);
    expect(readdirSync(directory), label).toEqual([DB]);
    expect(openStore(file), label).toEqual({ kind: "error", code });
    // `journal_mode = WAL` before the refusal would rewrite the header and leave the bytes changed.
    expect(snapshot(directory), label).toEqual(before);
    expect(readdirSync(directory), label).toEqual([DB]);
    const check = openConnection(file);
    try {
      expect(check.get("PRAGMA journal_mode"), label).toEqual({ journal_mode: "delete" });
      expect(check.get("PRAGMA user_version"), label).toEqual({ user_version: version });
      expect(check.all("SELECT close FROM synthetic"), label).toEqual([{ close: WAL_CLOSE }]);
    } finally {
      check.close();
    }
  }
});

/**
 * A WAL-mode database whose last commits, one synthetic row and `user_version` set to
 * `version`, are only in its `-wal`. The writer checkpoints its empty table, stops
 * checkpointing, commits both, and the files in `names` are copied while it still holds
 * them, so nothing has moved them into the database file.
 */
function pendingWal(version: number, names: readonly string[]): string {
  const source = scratch();
  const writer = openConnection(join(source, DB));
  try {
    expect(writer.get("PRAGMA journal_mode = WAL")).toEqual({ journal_mode: "wal" });
    writer.exec("PRAGMA wal_autocheckpoint = 0");
    writer.exec("CREATE TABLE synthetic (close TEXT NOT NULL)");
    writer.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    writer.run("INSERT INTO synthetic (close) VALUES (?)", WAL_CLOSE);
    writer.exec(`PRAGMA user_version = ${version}`);
    const target = scratch();
    for (const name of names) {
      copyFileSync(join(source, name), join(target, name));
      chmodSync(join(target, name), 0o600);
    }
    return target;
  } finally {
    writer.close();
  }
}

test("a WAL-mode database at user_version -1 or 2 held only in a pending -wal is refused on a read-only connection: database and -wal keep their bytes", () => {
  for (const names of [
    [DB, WAL],
    [DB, WAL, SHM],
  ]) {
    for (const [version, code] of [
      [-1, "store-version-invalid"],
      [2, "store-newer"],
    ] as const) {
      const label = `user_version ${version}, ${names.join(" ")}`;
      const directory = pendingWal(version, names);
      expect(holds(join(directory, WAL), WAL_CLOSE), label).toBe(true);
      expect(holds(join(directory, DB), WAL_CLOSE), label).toBe(false);
      const database = readFileSync(join(directory, DB));
      const wal = readFileSync(join(directory, WAL));
      sent.length = 0;
      expect(openStore(join(directory, DB)), label).toEqual({ kind: "error", code });
      // A read-write connection's close would checkpoint the -wal into the database file and delete it.
      expect(readdirSync(directory).filter((name) => name !== SHM).sort(), label).toEqual([DB, WAL]);
      expect(readFileSync(join(directory, DB)), label).toEqual(database);
      expect(readFileSync(join(directory, WAL)), label).toEqual(wal);
      // Ruling 7: a -shm that SQLite creates may remain.
      expect(sent, label).toEqual(['open {"readOnly":true,"timeout":5000}', "PRAGMA user_version", "close"]);
      const check = openConnection(join(directory, DB), { readOnly: true });
      try {
        expect(check.get("PRAGMA user_version"), label).toEqual({ user_version: version });
        expect(check.all("SELECT close FROM synthetic"), label).toEqual([{ close: WAL_CLOSE }]);
      } finally {
        check.close();
      }
    }
  }
});

test("openStore reads user_version before any pragma, and for a refused version it is the only statement sent", () => {
  const directory = scratch();
  const file = join(directory, DB);
  sent.length = 0;
  closeStore(openIn(directory));
  // The version is read on its own read-only connection, closed before the read-write one opens.
  // The busy timeout comes with each connection, before its first statement, never as a pragma.
  expect(sent.slice(0, 4)).toEqual(['open {"readOnly":true,"timeout":5000}', "PRAGMA user_version", "close", 'open {"timeout":5000}']);
  expect(sent.filter((entry) => entry.includes("busy_timeout"))).toEqual([]);
  for (const pragma of ["PRAGMA journal_mode = WAL", "PRAGMA foreign_keys = ON", "PRAGMA recursive_triggers = ON"]) {
    expect(sent.indexOf(pragma), pragma).toBeGreaterThan(3);
  }
  for (const [version, code] of [
    [-1, "store-version-invalid"],
    [2, "store-newer"],
  ] as const) {
    const label = `user_version ${version}`;
    const raw = openConnection(file);
    raw.exec(`PRAGMA user_version = ${version}`);
    raw.close();
    sent.length = 0;
    expect(openStore(file, { busyTimeoutMs: 50 }), label).toEqual({ kind: "error", code });
    // The read-write connection never opens.
    expect(sent, label).toEqual(['open {"readOnly":true,"timeout":50}', "PRAGMA user_version", "close"]);
  }
});

test("busyTimeoutMs outside 0 to 2147483647, or not whole, is a RangeError before anything is created", () => {
  const directory = scratch();
  for (const busyTimeoutMs of [-1, 1.5, 2147483648, Number.NaN]) {
    expect(() => openStore(join(directory, "a", DB), { busyTimeoutMs }), String(busyTimeoutMs)).toThrow(RangeError);
  }
  expect(readdirSync(directory)).toEqual([]);
  for (const busyTimeoutMs of [0, 2147483647]) {
    const store = openIn(join(directory, String(busyTimeoutMs)), { busyTimeoutMs });
    expect(rows(store, "PRAGMA busy_timeout"), String(busyTimeoutMs)).toEqual([{ timeout: busyTimeoutMs }]);
    closeStore(store);
  }
});

test("store-file-orphan for a 0o600 -wal, a 0o600 -shm, or both, with no database file; nothing is created and neither changes", () => {
  for (const names of [[WAL], [SHM], [WAL, SHM]]) {
    const label = names.join(" and ");
    const directory = walCopy(names);
    if (names.includes(WAL)) expect(holds(join(directory, WAL), WAL_CLOSE), label).toBe(true);
    const before = snapshot(directory);
    if (POSIX) expect(before.map((entry) => entry.split(" ")[1]), label).toEqual(names.map(() => "600"));
    expect(refused(join(directory, DB)), label).toEqual({ kind: "error", code: "store-file-orphan" });
    expect(snapshot(directory), label).toEqual(before);
    expect(readdirSync(directory).sort(), label).toEqual([...names].sort());
  }
});

/** The system code of what `run` throws. */
function thrownCode(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return typeof error === "object" && error !== null && "code" in error ? error.code : `no code: ${String(error)}`;
  }
  return "nothing thrown";
}

test("a parent path that is a regular file throws EEXIST, and nothing is created", () => {
  const directory = scratch();
  writeFileSync(join(directory, "parent"), "synthetic parent, not a folder\n", { mode: 0o600 });
  const before = snapshot(directory);
  for (const file of [join(directory, "parent", DB), join(directory, "parent", "sub", DB)]) {
    expect(thrownCode(() => openStore(file)), file).toBe("EEXIST");
    expect(snapshot(directory), file).toEqual(before);
  }
});

const ROOT = process.getuid?.() === 0;

test.runIf(POSIX && !ROOT)("a parent folder at mode 0o000 throws EACCES, and nothing is created", () => {
  const directory = scratch();
  const locked = join(directory, "locked");
  mkdirSync(locked);
  chmodSync(locked, 0o000);
  try {
    const before = snapshot(directory);
    for (const file of [join(locked, DB), join(locked, "sub", DB)]) {
      expect(thrownCode(() => openStore(file)), file).toBe("EACCES");
      expect(snapshot(directory), file).toEqual(before);
    }
  } finally {
    chmodSync(locked, 0o700);
  }
  expect(readdirSync(locked)).toEqual([]);
});

test("store-in-repository for a path under a directory holding .git, and nothing is created", () => {
  for (const entry of ["directory", "file"]) {
    const repository = scratch();
    if (entry === "directory") mkdirSync(join(repository, ".git"));
    else writeFileSync(join(repository, ".git"), "gitdir: elsewhere\n");
    expect(openStore(join(repository, DB)), entry).toEqual({ kind: "error", code: "store-in-repository" });
    expect(openStore(join(repository, "a", "b", DB)), entry).toEqual({ kind: "error", code: "store-in-repository" });
    expect(readdirSync(repository), entry).toEqual([".git"]);
  }
});

test("store-in-repository for a directory inside a repository that links out of it", () => {
  const repository = scratch();
  mkdirSync(join(repository, ".git"));
  const outside = scratch();
  symlinkSync(outside, join(repository, "out"));
  // The real path leads out of the repository; only the walk up the path as given sees the .git.
  expect(existsSync(join(outside, ".git"))).toBe(false);
  expect(openStore(join(repository, "out", DB))).toEqual({ kind: "error", code: "store-in-repository" });
  expect(openStore(join(repository, "out", "new", DB))).toEqual({ kind: "error", code: "store-in-repository" });
  expect(readdirSync(outside)).toEqual([]);
});

test("store-in-repository for a linked directory that points to a subdirectory of one", () => {
  const repository = scratch();
  mkdirSync(join(repository, ".git"));
  mkdirSync(join(repository, "sub"));
  const link = join(scratch(), "link");
  symlinkSync(join(repository, "sub"), link);
  // The lexical walk from the link sees no .git; only the real path leads into the repository.
  expect(existsSync(join(link, ".git"))).toBe(false);
  expect(openStore(join(link, DB))).toEqual({ kind: "error", code: "store-in-repository" });
  expect(openStore(join(link, "new", DB))).toEqual({ kind: "error", code: "store-in-repository" });
  expect(readdirSync(join(repository, "sub"))).toEqual([]);
});

test("store-file-unsafe for a linked database file, and the target's bytes are unchanged", () => {
  for (const kind of ["symbolic", "hard"]) {
    const directory = scratch();
    const target = join(scratch(), "target.sqlite");
    writeFileSync(target, "synthetic target, not a database\n", { mode: 0o600 });
    chmodSync(target, 0o600);
    const before = snapshot(join(target, ".."));
    if (kind === "symbolic") symlinkSync(target, join(directory, DB));
    else linkSync(target, join(directory, DB));
    expect(refused(join(directory, DB)), kind).toEqual({ kind: "error", code: "store-file-unsafe" });
    expect(snapshot(join(target, "..")), kind).toEqual(before);
    expect(readdirSync(directory), kind).toEqual([DB]);
  }
});

test("store-file-unsafe for a -wal file that is a symbolic link and a -shm file that is a hard link", () => {
  for (const [name, kind] of [
    [WAL, "symbolic"],
    [SHM, "hard"],
  ] as const) {
    const directory = closedStore();
    const target = join(scratch(), "target");
    writeFileSync(target, "synthetic target\n", { mode: 0o600 });
    chmodSync(target, 0o600);
    const targets = snapshot(join(target, ".."));
    if (kind === "symbolic") symlinkSync(target, join(directory, name));
    else linkSync(target, join(directory, name));
    const before = snapshot(directory);
    expect(refused(join(directory, DB)), name).toEqual({ kind: "error", code: "store-file-unsafe" });
    expect(snapshot(directory), name).toEqual(before);
    expect(snapshot(join(target, "..")), name).toEqual(targets);
  }
});

test("store-file-unsafe for a directory where the database file or the -wal file would be", () => {
  const empty = scratch();
  mkdirSync(join(empty, DB));
  expect(refused(join(empty, DB))).toEqual({ kind: "error", code: "store-file-unsafe" });
  expect(readdirSync(empty)).toEqual([DB]);
  expect(readdirSync(join(empty, DB))).toEqual([]);

  const directory = closedStore();
  mkdirSync(join(directory, WAL));
  const before = snapshot(directory);
  expect(refused(join(directory, DB))).toEqual({ kind: "error", code: "store-file-unsafe" });
  expect(snapshot(directory)).toEqual(before);
});

test.runIf(POSIX)("under umask 0o022, a new directory is 0o700", () => {
  const parent = scratch();
  openIn(join(parent, "a", "b"));
  expect(mode(join(parent, "a"))).toBe(0o700);
  expect(mode(join(parent, "a", "b"))).toBe(0o700);
  expect(mode(join(parent, "a", "b", DB))).toBe(0o600);
});

test.runIf(POSIX)("in an existing 0o755 directory, the database, -wal and -shm files are 0o600 after an import", () => {
  const directory = scratch();
  chmodSync(directory, 0o755);
  const store = openIn(directory);
  imported(importText(store, "ALFA", "Date,Close\n2026-03-02,100\n2026-03-03,101\n"));
  expect(readdirSync(directory).sort()).toEqual([DB, SHM, WAL]);
  for (const name of [DB, WAL, SHM]) expect(mode(join(directory, name)), name).toBe(0o600);
  expect(mode(directory)).toBe(0o755);
});

/** Runs openStore on a directory set up by `prepare` and requires store-file-mode with every file as it was. */
function refusedForMode(label: string, directory: string): void {
  const before = snapshot(directory);
  expect(refused(join(directory, DB)), label).toEqual({ kind: "error", code: "store-file-mode" });
  expect(snapshot(directory), label).toEqual(before);
}

test.runIf(POSIX)("store-file-mode for a 0o644 database file", () => {
  const directory = closedStore();
  chmodSync(join(directory, DB), 0o644);
  refusedForMode("database", directory);
  expect(readdirSync(directory)).toEqual([DB]);
});

test.runIf(POSIX)("store-file-mode for a 0o644 -wal or -shm file beside a 0o600 database", () => {
  const wal = walCopy([DB, WAL]);
  chmodSync(join(wal, WAL), 0o644);
  refusedForMode("-wal", wal);
  expect(existsSync(join(wal, SHM))).toBe(false);

  const shm = walCopy([DB, WAL, SHM]);
  chmodSync(join(shm, SHM), 0o644);
  refusedForMode("-shm", shm);
});

test.runIf(POSIX)("store-file-mode for 0o644 files held open by a second connection", () => {
  const directory = scratch();
  const store = openIn(directory);
  imported(importText(store, "ALFA", "Date,Close\n2026-03-02,100\n"));
  const second = openConnection(join(directory, DB));
  expect(second.get("SELECT count(*) AS n FROM observations")).toEqual({ n: 1 });
  closeStore(store);
  try {
    expect(readdirSync(directory).sort()).toEqual([DB, SHM, WAL]);
    for (const name of [DB, WAL, SHM]) chmodSync(join(directory, name), 0o644);
    refusedForMode("held open", directory);
  } finally {
    second.close();
  }
});

test.runIf(POSIX)("store-file-mode for a 0o644 database whose 0o600 -wal holds a close not yet in it", () => {
  const directory = walCopy([DB, WAL]);
  chmodSync(join(directory, DB), 0o644);
  expect(holds(join(directory, WAL), WAL_CLOSE)).toBe(true);
  expect(holds(join(directory, DB), WAL_CLOSE)).toBe(false);
  refusedForMode("wal snapshot", directory);
  expect(readdirSync(directory).sort()).toEqual([DB, WAL]);
  expect(holds(join(directory, DB), WAL_CLOSE)).toBe(false);
});

test.runIf(POSIX)("store-file-mode for a 0o644 -wal with no database file, and no database file is created", () => {
  const directory = walCopy([WAL]);
  chmodSync(join(directory, WAL), 0o644);
  refusedForMode("no database", directory);
  expect(readdirSync(directory)).toEqual([WAL]);
});

test.runIf(POSIX)("store-file-mode for each single bit of 0o077 on the database file and on the -wal", () => {
  for (const bit of [0o040, 0o020, 0o010, 0o004, 0o002, 0o001]) {
    const database = closedStore();
    chmodSync(join(database, DB), 0o600 | bit);
    refusedForMode(`database 0o${(0o600 | bit).toString(8)}`, database);

    const wal = walCopy([DB, WAL]);
    chmodSync(join(wal, WAL), 0o600 | bit);
    refusedForMode(`-wal 0o${(0o600 | bit).toString(8)}`, wal);
    expect(existsSync(join(wal, SHM))).toBe(false);
  }
});

test("connectionOf refuses a closed store", () => {
  const store = openIn();
  closeStore(store);
  closeStore(store);
  expect(() => connectionOf(store)).toThrow(/closed/);
});
