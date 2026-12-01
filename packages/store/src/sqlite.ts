/**
 * Every use of `node:sqlite` (S04, Decision 3). Its documentation for Node 24 and
 * Node 26 gives "Stability: 1.2 - Release candidate", so the API may still change;
 * no other file loads it, and boundary.test.ts holds that.
 */
import { DatabaseSync, type StatementSync } from "node:sqlite";

export type SqlValue = null | number | bigint | string | Uint8Array;
export type SqlRow = Record<string, SqlValue>;

export interface Connection {
  exec(sql: string): void;
  all(sql: string, ...params: SqlValue[]): SqlRow[];
  get(sql: string, ...params: SqlValue[]): SqlRow | undefined;
  run(sql: string, ...params: SqlValue[]): { changes: number; lastInsertRowid: number };
  close(): void;
}

export interface ConnectionOptions {
  /** Opens the database read-only: no write, and a close that never checkpoints a `-wal`. */
  readOnly?: boolean;
  /** The busy timeout in milliseconds, set as the connection opens, so it covers the first statement too. */
  timeout?: number;
}

/** Opens a connection. Without options, SQLite's defaults: no busy timeout, `recursive_triggers` off. */
export function openConnection(file: string, options: ConnectionOptions = {}): Connection {
  const database = new DatabaseSync(file, options);
  const statements = new Map<string, StatementSync>();
  const prepared = (sql: string): StatementSync => {
    let statement = statements.get(sql);
    if (statement === undefined) {
      statement = database.prepare(sql);
      statements.set(sql, statement);
    }
    return statement;
  };
  return {
    exec: (sql) => database.exec(sql),
    all: (sql, ...params) => prepared(sql).all(...params),
    get: (sql, ...params) => prepared(sql).get(...params),
    run: (sql, ...params) => {
      const result = prepared(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
    },
    close: () => {
      statements.clear();
      database.close();
    },
  };
}

const SQLITE_BUSY = 5;

/** SQLite's busy result, or one of its extended codes, from any statement. */
export function isBusy(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("errcode" in error)) return false;
  const code = (error as { errcode: unknown }).errcode;
  return typeof code === "number" && (code & 0xff) === SQLITE_BUSY;
}
