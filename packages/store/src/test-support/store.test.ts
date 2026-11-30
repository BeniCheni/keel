import { createHash } from "node:crypto";
import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import type { SqlRow } from "../sqlite.ts";
import {
  closeStore,
  connectionOf,
  importCloses,
  type Imported,
  type ImportResult,
  openStore,
  type OpenOptions,
  type Store,
} from "../store.ts";
import { payload } from "./fixtures.test.ts";

/**
 * Test support for the store. Every store a test opens lives in a new directory under
 * `os.tmpdir()`, never under the repository, never at the default location and never in
 * `KEEL_DATA_DIR`; every directory and store is removed or closed after the file's tests.
 */

export const NOW = "2026-11-30T17:00:00.000Z";
export const TABLES = ["documents", "sources", "observations", "observation_flags"] as const;

const ORDER: Record<(typeof TABLES)[number], string> = {
  documents: "id",
  sources: "id",
  observations: "id",
  observation_flags: "observation_id, code",
};

const directories: string[] = [];
const stores: Store[] = [];

afterAll(() => {
  for (const store of stores.splice(0)) closeStore(store);
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

/** A new, empty directory under `os.tmpdir()`, removed after this file's tests. */
export function scratch(): string {
  const directory = mkdtempSync(join(tmpdir(), "keel-store-test-"));
  directories.push(directory);
  const data = process.env["KEEL_DATA_DIR"];
  if (data !== undefined && data !== "" && (directory === data || directory.startsWith(`${data}/`))) {
    throw new Error("a test directory is inside KEEL_DATA_DIR");
  }
  return directory;
}

/** Keeps `store` to be closed after this file's tests. */
export function track(store: Store): Store {
  stores.push(store);
  return store;
}

/** Opens `keel.sqlite` in `directory`, a new scratch directory by default. */
export function openIn(directory: string = scratch(), options: OpenOptions = {}): Store {
  const result = openStore(join(directory, "keel.sqlite"), options);
  if (result.kind !== "open") throw new Error(`openStore gave ${result.code}`);
  return track(result.store);
}

export function bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function sha256(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function importText(store: Store, ticker: string, text: string, fileName = "closes.csv"): ImportResult {
  return importCloses(store, { ticker, fileName, bytes: bytes(text), now: NOW });
}

export function importFixture(store: Store, ticker: string, name: string): ImportResult {
  return importCloses(store, { ticker, fileName: name, bytes: payload(name), now: NOW });
}

export function imported(result: ImportResult): Imported {
  if (result.kind !== "imported") throw new Error(`not imported: ${JSON.stringify(result)}`);
  return result;
}

export function rows(store: Store, sql: string, ...params: (string | number)[]): SqlRow[] {
  return connectionOf(store).all(sql, ...params);
}

/** The row count of each of the four tables. */
export function counts(store: Store): Record<string, number> {
  const result: Record<string, number> = {};
  for (const table of TABLES) result[table] = Number(rows(store, `SELECT count(*) AS n FROM ${table}`)[0]?.["n"]);
  return result;
}

/** Every row of every table, each value with its type and its bytes in hex, in key order. */
export function dump(store: Store): string {
  const tables: Record<string, SqlRow[]> = {};
  for (const table of TABLES) {
    const columns = rows(store, `SELECT name FROM pragma_table_info('${table}') ORDER BY cid`).map((row) => String(row["name"]));
    const select = columns.map((column) => `typeof(${column}) || ':' || hex(${column}) AS ${column}`).join(", ");
    tables[table] = rows(store, `SELECT ${select} FROM ${table} ORDER BY ${ORDER[table]}`);
  }
  return JSON.stringify(tables);
}

/** Each entry of `directory`: its name, its mode and the SHA-256 of its bytes. */
export function snapshot(directory: string): string[] {
  return readdirSync(directory)
    .sort()
    .map((name) => {
      const path = join(directory, name);
      const stat = lstatSync(path);
      const digest = stat.isFile() ? sha256(readFileSync(path)) : "not-a-file";
      return `${name} ${(stat.mode & 0o7777).toString(8)} ${digest}`;
    });
}

test("a test store opens in a new directory under os.tmpdir() and starts empty", () => {
  const directory = scratch();
  expect(directory.startsWith(tmpdir())).toBe(true);
  expect(readdirSync(directory)).toEqual([]);
  const store = openIn(directory);
  expect(counts(store)).toEqual({ documents: 0, sources: 0, observations: 0, observation_flags: 0 });
  expect(readdirSync(directory)).toContain("keel.sqlite");
});
