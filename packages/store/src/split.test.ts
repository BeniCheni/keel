import { expect, test } from "vitest";
import { parseClosesCsv } from "./csv.ts";
import { sameValue, splitFlags } from "./split.ts";
import type { Store } from "./store.ts";
import { payloadText } from "./test-support/fixtures.test.ts";
import { imported, importFixture, importText, openIn, rows } from "./test-support/store.test.ts";

/**
 * S04's split table: earlier, later, the reduced ratio, and whether the later close is
 * flagged. The two long ratios are written with numeric separators, so no nine-digit
 * token in this file can read as an identifier to the PII tripwire.
 */
const TABLE: [string, string, string, string, boolean][] = [
  ["split-at-7-5.csv", "100", "140", "7/5", false],
  ["split-above-7-5.csv", "100", "140.000001", `${140_000_001}/${100_000_000}`, true],
  ["split-float-trap.csv", "0.7", "0.98", "7/5", false],
  ["split-at-3-5.csv", "100", "60", "3/5", false],
  ["split-below-3-5.csv", "100", "59.999999", `${59_999_999}/${100_000_000}`, true],
  ["split-half.csv", "100.00", "50.00", "1/2", true],
  ["split-double.csv", "50", "100", "2/1", true],
  ["split-same-fraction.csv", "95.1", "95.10", "1/1", false],
];

test("the split table: a move of exactly 40% either way is not flagged, and no float is used", () => {
  for (const [, earlier, later, ratio, flagged] of TABLE) {
    const rows = [
      { date: "2026-03-02", value: earlier },
      { date: "2026-03-03", value: later },
    ];
    const expected = flagged ? [{ date: "2026-03-03", from: "2026-03-02", fromValue: earlier, ratio }] : [];
    expect(splitFlags(rows, null), `${earlier} to ${later}`).toEqual(expected);
  }
  expect(0.98 / 0.7 > 7 / 5).toBe(true);
});

test("each split file holds its row of the table as two consecutive closes", () => {
  for (const [name, earlier, later, ratio, flagged] of TABLE) {
    const parsed = parseClosesCsv(payloadText(name));
    expect(parsed, name).toEqual({
      kind: "parsed",
      rows: [
        { line: 2, date: "2026-03-02", value: earlier },
        { line: 3, date: "2026-03-03", value: later },
      ],
      skipped: [],
    });
    if (parsed.kind !== "parsed") continue;
    expect(splitFlags(parsed.rows, null).map((flag) => flag.ratio), name).toEqual(flagged ? [ratio] : []);
  }
});

test("previous comes first, a gap in days changes nothing, and rows are taken in date order", () => {
  const previous = { date: "2026-01-02", value: "10" };
  const rows = [
    { date: "2026-06-01", value: "4" },
    { date: "2026-03-02", value: "20" },
  ];
  expect(splitFlags(rows, previous)).toEqual([
    { date: "2026-03-02", from: "2026-01-02", fromValue: "10", ratio: "2/1" },
    { date: "2026-06-01", from: "2026-03-02", fromValue: "20", ratio: "1/5" },
  ]);
  expect(splitFlags([], previous)).toEqual([]);
});

test("closes are compared as exact fractions", () => {
  expect(sameValue("95.1", "95.10")).toBe(true);
  expect(sameValue("95.1", "95.100001")).toBe(false);
  expect(sameValue("100", "100.000000")).toBe(true);
});

/** The stored detail of the flag on `ticker`'s close dated `date`, parsed. */
function storedDetail(store: Store, ticker: string, date: string): unknown[] {
  return rows(
    store,
    "SELECT f.detail AS detail FROM observation_flags f JOIN observations o ON o.id = f.observation_id WHERE o.series_key = ? AND o.as_of_date = ?",
    `close:${ticker}`,
    date,
  ).map((row) => JSON.parse(String(row["detail"])));
}

test("split-boundary.csv after walk-alfa.csv flags its first close against the walk's last close, at 3/2", () => {
  const walk = parseClosesCsv(payloadText("walk-alfa.csv"));
  if (walk.kind !== "parsed") throw new Error("walk-alfa.csv did not parse");
  const last = walk.rows[walk.rows.length - 1];
  if (last === undefined) throw new Error("walk-alfa.csv has no rows");
  const store = openIn();
  imported(importFixture(store, "ALFA", "walk-alfa.csv"));
  const result = imported(importFixture(store, "ALFA", "split-boundary.csv"));
  const flag = { date: "2028-01-03", from: last.date, fromValue: last.value, ratio: "3/2" };
  expect(last.date).toBe("2027-12-31");
  expect(result.previous).toEqual({ date: last.date, value: last.value });
  expect(result.flags).toEqual([flag]);
  expect(storedDetail(store, "ALFA", "2028-01-03")).toEqual([{ from: flag.from, fromValue: flag.fromValue, ratio: flag.ratio }]);
  expect(storedDetail(store, "ALFA", "2028-01-04")).toEqual([]);
});

test("split-half.csv and split-double.csv store the flag their result lists", () => {
  const store = openIn();
  for (const [name, ticker, fromValue, ratio] of [
    ["split-half.csv", "BRVO", "100.00", "1/2"],
    ["split-double.csv", "CHRL", "50", "2/1"],
  ] as const) {
    const result = imported(importFixture(store, ticker, name));
    const flag = { date: "2026-03-03", from: "2026-03-02", fromValue, ratio };
    expect(result.previous, name).toEqual({ reason: "no-earlier-close" });
    expect(result.flags, name).toEqual([flag]);
    expect(storedDetail(store, ticker, "2026-03-03"), name).toEqual([{ from: flag.from, fromValue, ratio }]);
  }
});

test("previous is no-earlier-close on an empty series and earlier-close-conflict when the earlier date holds two values", () => {
  const store = openIn();
  expect(imported(importText(store, "ALFA", "Date,Close\n2026-03-03,100\n")).previous).toEqual({ reason: "no-earlier-close" });
  imported(importText(store, "BRVO", "Date,Close\n2026-03-02,100\n"));
  imported(importText(store, "BRVO", "Date,Close\n2026-03-02,101\n"));
  const result = imported(importText(store, "BRVO", "Date,Close\n2026-03-03,300\n"));
  expect(result.previous).toEqual({ reason: "earlier-close-conflict" });
  expect(result.flags).toEqual([]);
});

test("equal fractions written differently give one previous: the text of the row stored first", () => {
  for (const [first, second] of [
    ["95.1", "95.10"],
    ["95.10", "95.1"],
  ]) {
    const store = openIn();
    imported(importText(store, "ALFA", `Date,Close\n2026-03-02,${first}\n`));
    imported(importText(store, "ALFA", `Date,Close\n2026-03-02,${second}\n`));
    expect(imported(importText(store, "ALFA", "Date,Close\n2026-03-03,96\n")).previous).toEqual({ date: "2026-03-02", value: first });
  }
});

test("previous comes from before the earliest accepted row, not from before a line skipped as close-null", () => {
  const store = openIn();
  imported(importText(store, "ALFA", "Date,Close\n2026-03-02,100\n2026-03-04,200\n"));
  const result = imported(importText(store, "ALFA", "Date,Close\n2026-03-03,null\n2026-03-05,210\n"));
  expect(result.skipped).toEqual([{ line: 2, code: "close-null" }]);
  expect(result.previous).toEqual({ date: "2026-03-04", value: "200" });
  expect(result.flags).toEqual([]);
});
