import { expect, test } from "vitest";
import { type Close, closesFor, latestCloseDates, type ReadError } from "./store.ts";
import { imported, importText, openIn } from "./test-support/store.test.ts";

function listed(result: Close[] | ReadError): Close[] {
  if (!Array.isArray(result)) throw new Error(`closesFor gave ${result.code}`);
  return result;
}

/** A store with ALFA on three dates (one of them held by three sources) and BRVO on two. */
function readStore() {
  const store = openIn();
  const alfa = imported(importText(store, "ALFA", "Date,Close\n2026-03-02,100\n2026-03-04,104\n2026-03-06,106\n"));
  const others = ["101", "102"].map((value) => imported(importText(store, "ALFA", `Date,Close\n2026-03-04,${value}\n`)));
  const brvo = imported(importText(store, "BRVO", "Date,Close\n2026-03-03,50\n2026-03-05,55\n"));
  return { store, alfa: alfa.sourceId, others: others.map((result) => result.sourceId), brvo: brvo.sourceId };
}

test("closesFor returns closes in the tickers' order, then date, then source ID, and stops at asOf", () => {
  const { store, alfa, others, brvo } = readStore();
  const onMarch4 = [
    { value: "104", source: alfa },
    { value: "101", source: others[0] ?? "" },
    { value: "102", source: others[1] ?? "" },
  ].sort((left, right) => (left.source < right.source ? -1 : left.source > right.source ? 1 : 0));
  // The source order is not the order the closes were stored in, so an order by id would differ.
  expect(onMarch4.map((close) => close.value)).not.toEqual(["104", "101", "102"]);
  expect(closesFor(store, ["BRVO", "ALFA"], "2026-03-05")).toEqual([
    { ticker: "BRVO", date: "2026-03-03", value: "50", source: brvo },
    { ticker: "BRVO", date: "2026-03-05", value: "55", source: brvo },
    { ticker: "ALFA", date: "2026-03-02", value: "100", source: alfa },
    ...onMarch4.map((close) => ({ ticker: "ALFA", date: "2026-03-04", ...close })),
  ]);
  expect(listed(closesFor(store, ["ALFA", "BRVO"], "2026-03-04")).map((close) => `${close.ticker} ${close.date}`)).toEqual([
    "ALFA 2026-03-02",
    "ALFA 2026-03-04",
    "ALFA 2026-03-04",
    "ALFA 2026-03-04",
    "BRVO 2026-03-03",
  ]);
  expect(closesFor(store, ["ALFA"], "2026-03-01")).toEqual([]);
});

test("closesFor returns conflicting values as they are, fills no missing date, and knows no other ticker", () => {
  const { store } = readStore();
  const closes = listed(closesFor(store, ["ALFA", "CHRL"], "2026-12-31"));
  expect(closes.map((close) => close.date)).toEqual(["2026-03-02", "2026-03-04", "2026-03-04", "2026-03-04", "2026-03-06"]);
  expect(closes.filter((close) => close.date === "2026-03-04").map((close) => close.value).sort()).toEqual(["101", "102", "104"]);
  expect(closes.some((close) => close.ticker === "CHRL")).toBe(false);
});

test("closesFor and latestCloseDates give as-of-invalid on an invalid asOf", () => {
  const { store } = readStore();
  for (const asOf of ["", "2026-02-30", "2026-3-04", "20260304", "2026-03-04T00:00:00.000Z", "2026-03-04 "]) {
    expect(closesFor(store, ["ALFA"], asOf), asOf).toEqual({ kind: "error", code: "as-of-invalid" });
    expect(latestCloseDates(store, ["ALFA"], asOf), asOf).toEqual({ kind: "error", code: "as-of-invalid" });
  }
});

test("latestCloseDates gives the latest stored date on or before asOf, or null, and never a later close", () => {
  const { store } = readStore();
  expect(latestCloseDates(store, ["BRVO", "ALFA", "CHRL"], "2026-12-31")).toEqual([
    { ticker: "BRVO", date: "2026-03-05" },
    { ticker: "ALFA", date: "2026-03-06" },
    { ticker: "CHRL", date: null },
  ]);
  expect(latestCloseDates(store, ["ALFA", "BRVO"], "2026-03-05")).toEqual([
    { ticker: "ALFA", date: "2026-03-04" },
    { ticker: "BRVO", date: "2026-03-05" },
  ]);
  expect(latestCloseDates(store, ["ALFA", "BRVO"], "2026-03-02")).toEqual([
    { ticker: "ALFA", date: "2026-03-02" },
    { ticker: "BRVO", date: null },
  ]);
  expect(latestCloseDates(store, ["ALFA"], "2026-03-01")).toEqual([{ ticker: "ALFA", date: null }]);
});
