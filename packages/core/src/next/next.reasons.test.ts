import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadMinimal } from "../schedule/samples.ts";
import { observationSchedule } from "../schedule/schedule.ts";
import type { ExchangeCalendar, ExchangeClosure, UnavailableReason } from "../schedule/types.ts";
import type { Term, Terms } from "../terms/types.ts";
import { nextDate } from "./next.ts";
import { loadNote } from "./test-support/load.ts";
import type { Next } from "./types.ts";

// The schedule has six reason codes and three inputs. Twelve payloads follow: the three input codes with each of
// the three inputs, and the other three codes. Each case is checked twice: the schedule really gives that payload
// first, and the rule's answer carries it, unchanged, as the reason why the later observations are open.

const nyse = nyseRulesCalendar();

function primary(value: string): Term<string> {
  return { value, status: "primary", source: "supplement" };
}

const UNKNOWN: Term<string> = { value: null, status: "unknown" };

function conflict(first: string, second: string): Term<string> {
  return {
    status: "conflict",
    candidates: [
      { value: first, status: "primary", source: "supplement" },
      { value: second, status: "user" },
    ],
  };
}

/** Every weekday from 2027-02-01 through 2027-03-01 is closed, as in S02's case 14. */
function collisionCalendar(): ExchangeCalendar {
  const closures: ExchangeClosure[] = [];
  const weekdays = [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 22, 23, 24, 25, 26];
  for (const dayOfMonth of weekdays) closures.push({ date: `2027-02-${`${dayOfMonth}`.padStart(2, "0")}`, name: "closed" });
  closures.push({ date: "2027-03-01", name: "closed" });
  return { id: "test-collision", fromYear: 2027, toYear: 2027, closures };
}

interface Case {
  payload: UnavailableReason;
  edit: (terms: Terms) => void;
  calendar: ExchangeCalendar;
  today: string;
  /** What the answer holds. Only `anchor-after-maturity` is not an open date: rule 4 finds it first, as a clash. */
  next: Next;
}

function later(payload: UnavailableReason, today: string): Next {
  return { kind: "open", first: { what: "later-observations", reason: payload, earliest: today } };
}

function inputCase(payload: UnavailableReason, edit: (terms: Terms) => void, today: string): Case {
  return { payload, edit, calendar: nyse, today, next: later(payload, today) };
}

const FIRST = "dates.first_call_observation";
const MATURITY = "dates.maturity";
const FREQUENCY = "call.frequency";

const CASES: Case[] = [
  inputCase({ code: "input-unknown", path: FIRST }, (terms) => void (terms.dates.first_call_observation = UNKNOWN), "2026-08-31"),
  inputCase({ code: "input-unknown", path: MATURITY }, (terms) => void (terms.dates.maturity = UNKNOWN), "2026-12-23"),
  inputCase({ code: "input-unknown", path: FREQUENCY }, (terms) => void (terms.call.frequency = UNKNOWN), "2026-12-23"),
  inputCase(
    { code: "input-conflict", path: FIRST },
    (terms) => void (terms.dates.first_call_observation = conflict("2026-09-01", "2026-09-03")),
    "2026-09-02",
  ),
  inputCase(
    { code: "input-conflict", path: MATURITY },
    (terms) => void (terms.dates.maturity = conflict("2031-03-03", "2031-03-04")),
    "2026-12-23",
  ),
  inputCase(
    { code: "input-conflict", path: FREQUENCY },
    (terms) => void (terms.call.frequency = conflict("quarterly", "monthly")),
    "2026-12-23",
  ),
  inputCase({ code: "input-invalid", path: FIRST }, (terms) => void (terms.dates.first_call_observation = primary("2027-02-30")), "2026-08-31"),
  inputCase({ code: "input-invalid", path: MATURITY }, (terms) => void (terms.dates.maturity = primary("2031-02-30")), "2026-12-23"),
  inputCase({ code: "input-invalid", path: FREQUENCY }, (terms) => void (terms.call.frequency = primary("weekly")), "2026-12-23"),
  {
    payload: { code: "anchor-after-maturity", path: FIRST },
    edit: (terms) => void (terms.dates.first_call_observation = primary("2031-04-01")),
    calendar: nyse,
    today: "2026-10-01",
    next: {
      kind: "clash",
      clash: {
        form: "after",
        first: { what: "first-observation", index: null },
        firstDay: "2031-04-01",
        second: { what: "maturity", index: null },
        secondDay: "2031-03-03",
      },
    },
  },
  {
    payload: { code: "outside-calendar", date: "2061-01-30" },
    edit: (terms) => {
      terms.dates.first_call_observation = primary("2060-11-30");
      terms.dates.maturity = primary("2061-01-31");
      terms.call.frequency = primary("monthly");
    },
    calendar: nyse,
    today: "2060-12-15",
    next: later({ code: "outside-calendar", date: "2061-01-30" }, "2060-12-15"),
  },
  {
    payload: { code: "calendar-collision", date: "2027-03-02" },
    edit: (terms) => {
      terms.dates.first_call_observation = primary("2027-01-01");
      terms.dates.maturity = primary("2027-03-03");
      terms.call.frequency = primary("monthly");
    },
    calendar: collisionCalendar(),
    today: "2027-01-15",
    next: later({ code: "calendar-collision", date: "2027-03-02" }, "2027-01-15"),
  },
];

function key(reason: UnavailableReason): string {
  return "path" in reason ? `${reason.code} ${reason.path}` : reason.code;
}

describe("the twelve reason payloads of the schedule", () => {
  test("the cases are the three input codes with each input, and the other three codes", () => {
    const expected: string[] = [];
    for (const code of ["input-unknown", "input-conflict", "input-invalid"]) {
      for (const path of [FIRST, MATURITY, FREQUENCY]) expected.push(`${code} ${path}`);
    }
    expected.push(`anchor-after-maturity ${FIRST}`, "outside-calendar", "calendar-collision");
    expect(CASES.map((item) => key(item.payload))).toEqual(expected);
    expect(new Set(expected).size).toBe(12);
  });

  for (const item of CASES) {
    test(`${key(item.payload)} reaches the answer`, () => {
      const terms = loadMinimal();
      item.edit(terms);
      const schedule = observationSchedule(terms, item.calendar);
      if (schedule.kind !== "unavailable") throw new Error("the schedule is available");
      expect(schedule.reasons[0]).toEqual(item.payload);
      const answer = nextDate(terms, item.calendar, item.today);
      if (!answer.ok) throw new Error("the rule gave no answer");
      expect(answer.next).toEqual(item.next);
    });
  }

  test("with several reasons, the answer carries the first in the core's order", () => {
    const terms = loadMinimal();
    terms.dates.first_call_observation = UNKNOWN;
    terms.dates.maturity = UNKNOWN;
    terms.call.frequency = UNKNOWN;
    const schedule = observationSchedule(terms, nyse);
    if (schedule.kind !== "unavailable") throw new Error("the schedule is available");
    expect(schedule.reasons.length).toBe(3);
    const answer = nextDate(terms, nyse, "2026-08-31");
    if (!answer.ok) throw new Error("the rule gave no answer");
    expect(answer.next).toEqual(later({ code: "input-unknown", path: FIRST }, "2026-08-31"));
  });

  test("the later observations end the day before the final valuation's latest day, and begin the day after the first observation", () => {
    // The call frequency is unknown, so keel cannot work out the later observations. One of them on the final
    // valuation's own day would be the final valuation, so on that day they are not open any more.
    const terms = loadNote({
      frequency: null,
      final: { conflict: [{ day: "2030-12-02", status: "document" }, { day: "2030-12-04", status: "advisor" }] },
    });
    const reason: UnavailableReason = { code: "input-unknown", path: FREQUENCY };
    const first = (today: string): Next => {
      const answer = nextDate(terms, nyse, today);
      if (!answer.ok) throw new Error("the rule gave no answer");
      return answer.next;
    };
    // On the first observation's own day, 2026-09-01, that day is the next date. From the day after, the later ones are open.
    expect(first("2026-09-01").kind).toBe("settled");
    expect(first("2026-09-02")).toEqual(later(reason, "2026-09-02"));
    expect(first("2030-12-03")).toEqual(later(reason, "2030-12-03"));
    expect(first("2030-12-04")).toEqual({
      kind: "open",
      first: {
        what: "final-valuation",
        index: null,
        why: "conflict",
        days: [
          { date: "2030-12-02", fits: true, passed: true },
          { date: "2030-12-04", fits: true, passed: false },
        ],
      },
    });
    // With one final valuation day the later observations end the day before it, and the day itself is settled.
    const single = loadNote({ frequency: null, final: "2030-12-04" });
    const onDay = nextDate(single, nyse, "2030-12-04");
    const before = nextDate(single, nyse, "2030-12-03");
    if (!onDay.ok || !before.ok) throw new Error("the rule gave no answer");
    expect(before.next).toEqual(later(reason, "2030-12-03"));
    expect(onDay.next.kind).toBe("settled");
    if (onDay.next.kind === "settled") expect(onDay.next.names).toEqual(["final-valuation"]);
  });

  test("a schedule that keel can work out leaves no later observations open", () => {
    const answer = nextDate(loadMinimal(), nyse, "2026-12-23");
    if (!answer.ok) throw new Error("the rule gave no answer");
    expect(answer.next.kind).toBe("settled");
  });
});
