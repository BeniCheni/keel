import { join } from "node:path";
import { expect, test } from "vitest";
import { isBusy, openConnection } from "./sqlite.ts";
import { importCloses } from "./store.ts";
import { bytes, counts, NOW, openIn, scratch } from "./test-support/store.test.ts";

const INPUT = { ticker: "ALFA", fileName: "lock.csv", bytes: bytes("Date,Close\n2026-03-02,100\n2026-03-03,101\n"), now: NOW };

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
