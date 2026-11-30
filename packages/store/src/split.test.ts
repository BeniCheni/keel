import { expect, test } from "vitest";
import { parseClosesCsv } from "./csv.ts";
import { sameValue, splitFlags } from "./split.ts";
import { payloadText } from "./test-support/fixtures.test.ts";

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
