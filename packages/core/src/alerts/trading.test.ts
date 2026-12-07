import { expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import type { ExchangeCalendar } from "../schedule/types.ts";
import { inWindow, isTradingDay, tradingDaysAfter } from "./trading.ts";

const calendar = nyseRulesCalendar();

// The spec's trading-day table (Frozen values, Trading days), row for row.
const TABLE: Array<[from: string, to: string, expected: number | null, note: string]> = [
  ["2027-01-14", "2027-01-22", 5, "skips 2027-01-18, Martin Luther King, Jr. Day"],
  ["2027-01-21", "2027-01-22", 1, "one day"],
  ["2027-02-11", "2027-02-19", 5, "skips 2027-02-15, Washington's Birthday"],
  ["2027-01-14", "2027-01-20", 3, "three days"],
  ["2027-01-14", "2027-01-21", 4, "four days"],
  ["2027-01-15", "2027-01-19", 1, "a weekend and a holiday"],
  ["2027-01-22", "2027-01-22", 0, "the same day"],
  ["2025-12-31", "2026-01-02", null, "before the calendar"],
  ["2027-02-30", "2027-03-01", null, "not a real date"],
  ["2027-01-22", "2027-1-25", null, "not an ISO date"],
  ["2027-01-22", "2027-01-14", 0, "to before from"],
  ["2061-01-03", "2027-01-04", null, "after the calendar, though to is before from"],
  ["2060-12-29", "2061-01-03", null, "after the calendar"],
];

test("the table has the spec's thirteen rows", () => {
  expect(TABLE).toHaveLength(13);
});

for (const [from, to, expected, note] of TABLE) {
  test(`tradingDaysAfter(${from}, ${to}) is ${String(expected)}: ${note}`, () => {
    expect(tradingDaysAfter(from, to, calendar)).toBe(expected);
  });
}

test("the calendar is the one the table was frozen on", () => {
  expect(calendar.id).toBe("nyse-rules-1");
  expect(calendar.closures.map((closure) => closure.date)).toEqual(
    expect.arrayContaining(["2027-01-18", "2027-02-15"]),
  );
});

test("a closure is not counted, where a weekday-only count would count it", () => {
  // 2027-01-18 is a Monday. Counting weekdays alone gives 6 and 2 here.
  expect(tradingDaysAfter("2027-01-14", "2027-01-22", calendar)).toBe(5);
  expect(tradingDaysAfter("2027-01-15", "2027-01-19", calendar)).toBe(1);
  const open: ExchangeCalendar = { id: "no-closures", fromYear: 2026, toYear: 2060, closures: [] };
  expect(tradingDaysAfter("2027-01-14", "2027-01-22", open)).toBe(6);
  expect(tradingDaysAfter("2027-01-15", "2027-01-19", open)).toBe(2);
});

test("the end date counts and the start date does not", () => {
  // Thursday to Friday: Friday counts. Friday to Friday: nothing does.
  expect(tradingDaysAfter("2027-01-21", "2027-01-22", calendar)).toBe(1);
  expect(tradingDaysAfter("2027-01-22", "2027-01-22", calendar)).toBe(0);
  // Friday to Saturday and to Sunday: the weekend adds nothing. To Monday: one.
  expect(tradingDaysAfter("2027-01-22", "2027-01-23", calendar)).toBe(0);
  expect(tradingDaysAfter("2027-01-22", "2027-01-24", calendar)).toBe(0);
  expect(tradingDaysAfter("2027-01-22", "2027-01-25", calendar)).toBe(1);
});

test("null comes from either date, in either order", () => {
  expect(tradingDaysAfter("2026-01-02", "2025-12-31", calendar)).toBeNull();
  expect(tradingDaysAfter("2027-03-01", "2027-02-30", calendar)).toBeNull();
  expect(tradingDaysAfter("2027-1-25", "2027-01-22", calendar)).toBeNull();
  expect(tradingDaysAfter("2061-01-03", "2060-12-29", calendar)).toBeNull();
  expect(tradingDaysAfter("", "2027-01-22", calendar)).toBeNull();
  expect(tradingDaysAfter("2027-01-22", "", calendar)).toBeNull();
});

test("the calendar's first and last years are inside it", () => {
  expect(tradingDaysAfter("2026-01-01", "2026-01-02", calendar)).toBe(1);
  expect(tradingDaysAfter("2060-12-30", "2060-12-31", calendar)).toBe(1);
  expect(tradingDaysAfter("2025-12-31", "2026-01-01", calendar)).toBeNull();
  expect(tradingDaysAfter("2060-12-31", "2061-01-01", calendar)).toBeNull();
});

// The spec's four inWindow rows.
test("inWindow holds from 0 to 5 trading days, inclusive", () => {
  expect(inWindow("2027-01-22", "2027-01-22", calendar)).toBe(true);
  expect(tradingDaysAfter("2027-01-22", "2027-01-29", calendar)).toBe(5);
  expect(inWindow("2027-01-22", "2027-01-29", calendar)).toBe(true);
  expect(tradingDaysAfter("2027-01-22", "2027-02-01", calendar)).toBe(6);
  expect(inWindow("2027-01-22", "2027-02-01", calendar)).toBe(false);
});

test("a date after asOf is outside the window, though its count is 0", () => {
  expect(tradingDaysAfter("2027-01-25", "2027-01-22", calendar)).toBe(0);
  expect(inWindow("2027-01-25", "2027-01-22", calendar)).toBe(false);
});

test("a null count is outside the window", () => {
  expect(inWindow("2025-12-31", "2026-01-02", calendar)).toBe(false);
  expect(inWindow("2027-02-30", "2027-03-01", calendar)).toBe(false);
  expect(inWindow("2027-01-22", "2027-1-25", calendar)).toBe(false);
  expect(inWindow("2060-12-29", "2061-01-03", calendar)).toBe(false);
});

// The spec's two non-trading days, and the days around them.
test("2027-01-16 and 2027-01-18 are not trading days", () => {
  expect(isTradingDay("2027-01-16", calendar)).toBe(false);
  expect(isTradingDay("2027-01-18", calendar)).toBe(false);
  expect(isTradingDay("2027-01-17", calendar)).toBe(false);
  expect(isTradingDay("2027-01-15", calendar)).toBe(true);
  expect(isTradingDay("2027-01-19", calendar)).toBe(true);
});

test("a date that is not real or lies outside the calendar has no trading-day answer", () => {
  expect(isTradingDay("2027-02-30", calendar)).toBeNull();
  expect(isTradingDay("2027-1-25", calendar)).toBeNull();
  expect(isTradingDay("2025-12-31", calendar)).toBeNull();
  expect(isTradingDay("2061-01-03", calendar)).toBeNull();
});
