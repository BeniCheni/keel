import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadExample, loadMinimal } from "../schedule/samples.ts";
import type { Terms } from "../terms/types.ts";
import { isoOf, serialOf } from "./days.ts";
import { nextDate } from "./next.ts";
import type { NextResult } from "./types.ts";

// Every day from 2026-03-01 to 2031-08-10 on keel's two made-up notes: 1,989 days each.

const calendar = nyseRulesCalendar();
const FROM = "2026-03-01";
const TO = "2031-08-10";

interface Counts {
  days: number;
  settled: number;
  open: number;
  none: number;
  notCalled: number;
}

function serial(isoDay: string): number {
  const value = serialOf(isoDay);
  if (value === null) throw new Error(`not a day: ${isoDay}`);
  return value;
}

type Rule = (terms: Terms, today: string) => NextResult;

const theRule: Rule = (terms, today) => nextDate(terms, calendar, today);

function walk(terms: Terms, rule: Rule = theRule): Counts {
  const counts: Counts = { days: 0, settled: 0, open: 0, none: 0, notCalled: 0 };
  const before = JSON.stringify(terms);
  /** The settled next day that yesterday's answer gave, while that day has not passed. */
  let held: string | null = null;
  for (let now = serial(FROM); now <= serial(TO); now += 1) {
    const today = isoOf(now);
    const answer = rule(terms, today);
    if (!answer.ok) throw new Error(`no answer on ${today}`);
    counts.days += 1;
    if (answer.call.status === "not-called") counts.notCalled += 1;
    const next = answer.next;
    if (held !== null) {
      // A settled next date stays the same until its day has passed.
      expect(next.kind === "settled" ? next.date : next.kind, today).toBe(held);
    }
    if (next.kind === "settled") {
      counts.settled += 1;
      // No next date lies in the past.
      expect(serial(next.date), today).toBeGreaterThanOrEqual(now);
      expect(next.daysAway, today).toBe(serial(next.date) - now);
      held = serial(next.date) > now ? next.date : null;
      const marked = answer.dates.filter((item) => item.state === "next");
      expect(marked.length, today).toBeGreaterThan(0);
      for (const item of marked) expect(item.date, today).toBe(next.date);
    } else {
      held = null;
      expect(answer.dates.filter((item) => item.state === "next"), today).toEqual([]);
      if (next.kind === "open") {
        counts.open += 1;
        const first = next.first;
        if ("days" in first) {
          // An open date still has a day that fits, today or later.
          expect(first.days.some((item) => item.fits && serial(item.date) >= now), today).toBe(true);
          for (const item of first.days) expect(item.passed, today).toBe(serial(item.date) < now);
        } else {
          expect(serial(first.earliest), today).toBeGreaterThanOrEqual(now);
        }
      } else {
        expect(next.kind, today).toBe("none");
        counts.none += 1;
      }
    }
    for (const item of answer.dates) {
      if (item.date === null) continue;
      if (item.state === "passed") expect(serial(item.date), today).toBeLessThan(now);
      if (item.state === "ahead" || item.state === "next") expect(serial(item.date), today).toBeGreaterThanOrEqual(now);
    }
  }
  expect(JSON.stringify(terms)).toBe(before);
  return counts;
}

describe("the daily walk", () => {
  test("minimal.yaml: a next date on every day up to maturity, and none after", () => {
    // 2026-03-01 to 2031-03-03 is 1,829 days, and 2031-03-04 to 2031-08-10 is 160.
    // NOT CALLED stands from 2026-03-01 to 2026-08-31, the day before the first observation: 184 days.
    expect(walk(loadMinimal())).toEqual({ days: 1989, settled: 1829, open: 0, none: 160, notCalled: 184 });
  });

  test("example-autocall.yaml: settled up to the first observation and on the final valuation, open between", () => {
    // Settled from 2026-03-01 to 2026-08-01 (154 days) and on 2031-07-09. Open from 2026-08-02 to 2031-07-08
    // (1,802 days) and from 2031-07-10 to 2031-07-27 (18). No later date from 2031-07-28 to 2031-08-10 (14).
    // NOT CALLED stands from 2026-03-01 to 2026-07-31: 153 days.
    expect(walk(loadExample())).toEqual({ days: 1989, settled: 155, open: 1820, none: 14, notCalled: 153 });
  });

  test("control: a rule that counts today as passed names a later date too early, and the walk fails", () => {
    // On an observation day this broken rule already gives the date after it, so the date held since the day
    // before changes before its day has passed.
    const skipsToday: Rule = (terms, today) => nextDate(terms, calendar, isoOf(serial(today) + 1));
    expect(() => walk(loadMinimal(), skipsToday)).toThrow();
  });

  test("control: a rule that names a date in the past fails the walk", () => {
    const stale: Rule = (terms, today) => {
      const answer = nextDate(terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || today !== "2026-12-02") return answer;
      return { ...answer, next: { ...answer.next, date: "2026-12-01", daysAway: -1 } };
    };
    expect(() => walk(loadMinimal(), stale)).toThrow();
  });

  test("the walk covers 1,989 days", () => {
    expect(serial(TO) - serial(FROM) + 1).toBe(1989);
  });
});
