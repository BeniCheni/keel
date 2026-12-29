import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadExample, loadMinimal } from "../schedule/samples.ts";
import type { UnavailableReason } from "../schedule/types.ts";
import type { Terms } from "../terms/types.ts";
import { nextDate } from "./next.ts";
import { tryNote } from "./test-support/load.ts";
import type { Day, NoteEdit } from "./test-support/note.ts";
import type { CallStatus, CandidateDay, ChainRef, DaySource, InPlay, Next, SameDay } from "./types.ts";

// The rows of "Worked examples" in docs/specs/s92-next-date.md, in the spec's order. Each row holds the whole
// `next` and `call` of the answer, written from the spec's text, and the test compares them with `toEqual`,
// so an answer that says more or less than its row fails.

const calendar = nyseRulesCalendar();

function day(date: string, fits = true, passed = false): CandidateDay {
  return { date, fits, passed };
}

const FINAL_MISSING: SameDay = { what: "final-valuation", index: null, why: "missing" };

function conflict(what: InPlay, index: number | null, days: CandidateDay[]): SameDay {
  return { what, index, why: "conflict", days };
}

interface SettledExtra {
  marked?: "both" | "observation";
  sameDay?: SameDay;
}

function settled(date: string, daysAway: number, names: InPlay[], source: DaySource, extra: SettledExtra = {}): Next {
  return {
    kind: "settled",
    date,
    daysAway,
    names,
    source,
    observationMarked: extra.marked !== undefined,
    dayMarked: extra.marked === "both",
    sameDay: extra.sameDay ?? null,
  };
}

function openConflict(what: InPlay, index: number | null, days: CandidateDay[]): Next {
  return { kind: "open", first: { what, index, why: "conflict", days } };
}

function openMissing(what: InPlay, index: number | null, earliest: string): Next {
  return { kind: "open", first: { what, index, why: "missing", earliest } };
}

function openLater(reason: UnavailableReason, earliest: string): Next {
  return { kind: "open", first: { what: "later-observations", reason, earliest } };
}

function ref(what: ChainRef["what"], index: number | null = null): ChainRef {
  return { what, index };
}

const NONE: Next = { kind: "none" };
const NOT_CALLED: CallStatus = { status: "not-called" };
const NO_CLOSES: CallStatus = { status: "unknown", why: "no-closes" };
const UNCONFIRMED: CallStatus = { status: "unknown", why: "first-observation-unconfirmed" };

const either = (...days: Day[]): { conflict: Day[] } => ({ conflict: days });
const doc = (value: string): Day => ({ day: value, status: "document" });
const adv = (value: string): Day => ({ day: value, status: "advisor" });
const two = (first: string, second: string): { conflict: Day[] } => either(doc(first), adv(second));

interface Row {
  terms: string;
  note: "minimal" | "example" | NoteEdit;
  today: string;
  next: Next;
  call: CallStatus;
}

const LISTED_GAP: NoteEdit = { listed: ["2026-09-01", null, "2027-03-01"] };
const LISTED_AFTER_FINAL: NoteEdit = { listed: ["2026-09-01", "2026-12-01", "2027-03-01"], final: "2027-02-26" };
const FIRST_TWO: NoteEdit = { first: two("2026-09-01", "2026-09-03") };
const OBSERVATION_AFTER_FINAL = { form: "after", first: ref("observation", 2), firstDay: "2027-03-01", second: ref("final-valuation"), secondDay: "2027-02-26" } as const;

const ROWS: Row[] = [
  {
    terms: "minimal.yaml",
    note: "minimal",
    today: "2026-08-31",
    next: settled("2026-09-01", 1, [], "primary", { sameDay: FINAL_MISSING }),
    call: NOT_CALLED,
  },
  {
    terms: "minimal.yaml",
    note: "minimal",
    today: "2026-09-01",
    next: settled("2026-09-01", 0, [], "primary", { sameDay: FINAL_MISSING }),
    call: NO_CLOSES,
  },
  {
    terms: "minimal.yaml",
    note: "minimal",
    today: "2026-09-02",
    next: settled("2026-12-01", 90, ["observation"], "estimate", { marked: "both" }),
    call: NO_CLOSES,
  },
  {
    terms: "minimal.yaml",
    note: "minimal",
    today: "2026-12-23",
    next: settled("2027-03-01", 68, ["observation"], "estimate", { marked: "both" }),
    call: NO_CLOSES,
  },
  {
    terms: "minimal.yaml",
    note: "minimal",
    today: "2031-03-02",
    next: settled("2031-03-03", 1, ["observation", "maturity"], "estimate", { marked: "both" }),
    call: NO_CLOSES,
  },
  {
    terms: "minimal.yaml",
    note: "minimal",
    today: "2031-03-03",
    next: settled("2031-03-03", 0, ["observation", "maturity"], "estimate", { marked: "observation" }),
    call: NO_CLOSES,
  },
  { terms: "minimal.yaml", note: "minimal", today: "2031-03-04", next: NONE, call: NO_CLOSES },
  {
    terms: "example-autocall.yaml",
    note: "example",
    today: "2026-07-31",
    next: settled("2026-08-01", 1, ["observation"], "primary"),
    call: NOT_CALLED,
  },
  {
    terms: "example-autocall.yaml",
    note: "example",
    today: "2026-12-23",
    next: openLater({ code: "input-conflict", path: "dates.maturity" }, "2026-12-23"),
    call: NO_CLOSES,
  },
  {
    terms: "example-autocall.yaml",
    note: "example",
    today: "2031-07-09",
    next: settled("2031-07-09", 0, ["final-valuation"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "example-autocall.yaml",
    note: "example",
    today: "2031-07-10",
    next: openConflict("maturity", null, [day("2031-07-14"), day("2031-07-27")]),
    call: NO_CLOSES,
  },
  { terms: "example-autocall.yaml", note: "example", today: "2031-07-28", next: NONE, call: NO_CLOSES },
  {
    terms: "Final valuation 2030-12-02",
    note: { final: "2030-12-02" },
    today: "2030-12-02",
    next: settled("2030-12-02", 0, ["final-valuation"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2030-12-02",
    note: { final: "2030-12-02" },
    today: "2030-12-03",
    next: settled("2031-03-03", 90, ["maturity"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation unknown",
    note: { final: null },
    today: "2026-11-20",
    next: settled("2026-12-01", 11, ["observation"], "estimate", { marked: "both" }),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2030-11-29 or 2031-02-26",
    note: { final: two("2030-11-29", "2031-02-26") },
    today: "2030-09-04",
    next: openConflict("final-valuation", null, [day("2030-11-29"), day("2031-02-26")]),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2030-10-30 or 2031-02-26",
    note: { final: two("2030-10-30", "2031-02-26") },
    today: "2030-11-15",
    next: openConflict("final-valuation", null, [day("2030-10-30", true, true), day("2031-02-26")]),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2030-11-29 or 2031-02-26",
    note: { final: two("2030-11-29", "2031-02-26") },
    today: "2031-02-27",
    next: settled("2031-03-03", 4, ["maturity"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2026-12-01 or 2027-03-01",
    note: { final: two("2026-12-01", "2027-03-01") },
    today: "2026-11-20",
    next: settled("2026-12-01", 11, [], "estimate", {
      sameDay: conflict("final-valuation", null, [day("2026-12-01"), day("2027-03-01")]),
    }),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2026-12-01 or 2027-03-01",
    note: { final: two("2026-12-01", "2027-03-01") },
    today: "2026-12-01",
    next: settled("2026-12-01", 0, [], "estimate", {
      sameDay: conflict("final-valuation", null, [day("2026-12-01"), day("2027-03-01")]),
    }),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2027-03-01, from two sources in conflict",
    note: { final: either("2027-03-01", { day: "2027-03-01", status: "primary-b" }) },
    today: "2027-02-20",
    next: settled("2027-03-01", 9, ["final-valuation"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, no date, 2027-03-01",
    note: LISTED_GAP,
    today: "2026-09-02",
    next: openMissing("observation", 1, "2026-09-02"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, no date, 2027-03-01",
    note: LISTED_GAP,
    today: "2027-03-01",
    next: settled("2027-03-01", 0, [], "primary", { sameDay: FINAL_MISSING }),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, no date, 2027-03-01",
    note: LISTED_GAP,
    today: "2027-03-02",
    next: openMissing("final-valuation", null, "2027-03-02"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed, the third is 2027-03-01 or 2027-03-03",
    note: { listed: ["2026-09-01", "2026-12-01", two("2027-03-01", "2027-03-03")] },
    today: "2027-03-02",
    next: openConflict("observation", 2, [day("2027-03-01", true, true), day("2027-03-03")]),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2026-12-01, 2027-03-01, final valuation 2027-02-26",
    note: LISTED_AFTER_FINAL,
    today: "2026-10-01",
    next: { kind: "clash", clash: OBSERVATION_AFTER_FINAL },
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2026-12-01, 2027-03-01, final valuation 2027-02-26",
    note: LISTED_AFTER_FINAL,
    today: "2027-02-27",
    next: { kind: "clash", clash: OBSERVATION_AFTER_FINAL },
    call: NO_CLOSES,
  },
  {
    terms: "First observation 2026-09-01 or 2026-09-03",
    note: FIRST_TWO,
    today: "2026-08-31",
    next: openConflict("observation", 0, [day("2026-09-01"), day("2026-09-03")]),
    call: NOT_CALLED,
  },
  {
    terms: "First observation 2026-09-01 or 2026-09-03",
    note: FIRST_TWO,
    today: "2026-09-02",
    next: openLater({ code: "input-conflict", path: "dates.first_call_observation" }, "2026-09-02"),
    call: NO_CLOSES,
  },
  {
    terms: "First observation unknown, listed 2026-09-01, 2026-12-01",
    note: { first: null, listed: ["2026-09-01", "2026-12-01"] },
    today: "2026-08-31",
    next: settled("2026-09-01", 1, ["observation"], "primary"),
    call: NOT_CALLED,
  },
  {
    terms: "First observation unknown, listed no date, 2026-12-01, 2027-03-01",
    note: { first: null, listed: [null, "2026-12-01", "2027-03-01"] },
    today: "2026-09-02",
    next: openMissing("observation", 0, "2026-09-02"),
    call: NO_CLOSES,
  },
  {
    terms: "First observation 2031-04-01",
    note: { first: "2031-04-01" },
    today: "2026-10-01",
    next: {
      kind: "clash",
      clash: { form: "after", first: ref("first-observation"), firstDay: "2031-04-01", second: ref("maturity"), secondDay: "2031-03-03" },
    },
    call: NO_CLOSES,
  },
  {
    terms: "First observation 2030-05-22",
    note: { first: "2030-05-22" },
    today: "2027-02-01",
    next: settled("2030-05-22", 1206, [], "primary", { sameDay: FINAL_MISSING }),
    call: NOT_CALLED,
  },
  {
    terms: "Call frequency unknown",
    note: { frequency: null },
    today: "2026-12-23",
    next: openLater({ code: "input-unknown", path: "call.frequency" }, "2026-12-23"),
    call: NO_CLOSES,
  },
  {
    terms: "Maturity unknown",
    note: { maturity: null },
    today: "2026-12-23",
    next: openLater({ code: "input-unknown", path: "dates.maturity" }, "2026-12-23"),
    call: NO_CLOSES,
  },
  {
    terms: "First observation unknown, listed 2026-03-04, 2026-12-01",
    note: { first: null, listed: ["2026-03-04", "2026-12-01"] },
    today: "2026-03-01",
    next: {
      kind: "clash",
      clash: { form: "same-day", first: ref("settlement"), firstDay: "2026-03-04", second: ref("observation", 0), secondDay: "2026-03-04" },
    },
    call: NO_CLOSES,
  },
  {
    terms: "First observation unknown, listed 2026-03-05, 2026-12-01",
    note: { first: null, listed: ["2026-03-05", "2026-12-01"] },
    today: "2026-03-01",
    next: settled("2026-03-05", 4, ["observation"], "primary"),
    call: NOT_CALLED,
  },
  {
    terms: "First observation 2026-09-01, an estimate",
    note: { first: { day: "2026-09-01", status: "estimate" } },
    today: "2026-08-31",
    next: settled("2026-09-01", 1, [], "estimate", { sameDay: FINAL_MISSING }),
    call: UNCONFIRMED,
  },
  {
    terms: "First observation 2026-09-01, assumed",
    note: { first: { day: "2026-09-01", status: "assumed" } },
    today: "2026-08-31",
    next: settled("2026-09-01", 1, [], "assumed", { sameDay: FINAL_MISSING }),
    call: UNCONFIRMED,
  },
  {
    terms: "First observation 2026-09-01, your own entry",
    note: { first: { day: "2026-09-01", status: "user" } },
    today: "2026-08-31",
    next: settled("2026-09-01", 1, [], "user", { sameDay: FINAL_MISSING }),
    call: NOT_CALLED,
  },
  {
    terms: "First observation 2026-09-01, an estimate, listed 2026-09-01, 2026-12-01",
    note: { first: { day: "2026-09-01", status: "estimate" }, listed: ["2026-09-01", "2026-12-01"] },
    today: "2026-08-31",
    next: settled("2026-09-01", 1, ["observation"], "primary"),
    call: NOT_CALLED,
  },
  {
    terms: "Listed 2026-09-15, 2026-12-01",
    note: { listed: ["2026-09-15", "2026-12-01"] },
    today: "2026-08-31",
    next: settled("2026-09-15", 15, ["observation"], "primary"),
    call: NOT_CALLED,
  },
  {
    terms: "Listed 2026-09-15, 2026-12-01",
    note: { listed: ["2026-09-15", "2026-12-01"] },
    today: "2026-09-01",
    next: settled("2026-09-15", 14, ["observation"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed no date, 2026-12-01",
    note: { listed: [null, "2026-12-01"] },
    today: "2026-08-31",
    next: openMissing("observation", 0, "2026-09-01"),
    call: NOT_CALLED,
  },
  {
    terms: "Listed 2026-09-01, no date, 2026-09-02",
    note: { listed: ["2026-09-01", null, "2026-09-02"] },
    today: "2026-08-31",
    next: { kind: "clash", clash: { form: "pair", first: ref("observation", 0), second: ref("observation", 2) } },
    call: NO_CLOSES,
  },
  {
    terms: "First observation unknown",
    note: { first: null },
    today: "2026-08-31",
    next: openLater({ code: "input-unknown", path: "dates.first_call_observation" }, "2026-08-31"),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2026-08-03 or 2031-02-26",
    note: { final: two("2026-08-03", "2031-02-26") },
    today: "2026-07-31",
    next: settled("2026-09-01", 32, ["observation"], "primary"),
    call: NOT_CALLED,
  },
  {
    terms: "Final valuation 2026-08-03 or 2031-02-26",
    note: { final: two("2026-08-03", "2031-02-26") },
    today: "2026-08-10",
    next: settled("2026-09-01", 22, ["observation"], "primary"),
    call: { status: "unknown", why: "unfit-passed", what: "final-valuation", index: null, date: "2026-08-03" },
  },
  {
    terms: "Final valuation 2030-10-30 or 2031-03-03",
    note: { final: two("2030-10-30", "2031-03-03") },
    today: "2030-11-15",
    next: openConflict("final-valuation", null, [day("2030-10-30", true, true), day("2031-03-03")]),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2026-08-03 or 2026-12-01",
    note: { final: two("2026-08-03", "2026-12-01") },
    today: "2026-11-20",
    next: settled("2026-12-01", 11, [], "estimate", {
      sameDay: conflict("final-valuation", null, [day("2026-08-03", false, true), day("2026-12-01")]),
    }),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2031-02-26 or 2031-03-04",
    note: { final: two("2031-02-26", "2031-03-04") },
    today: "2031-02-20",
    next: openConflict("final-valuation", null, [day("2031-02-26"), day("2031-03-04", false)]),
    call: NO_CLOSES,
  },
  {
    terms: "Final valuation 2031-02-26 or 2031-03-03",
    note: { final: two("2031-02-26", "2031-03-03") },
    today: "2031-02-27",
    next: settled("2031-03-03", 4, ["maturity"], "primary", {
      sameDay: conflict("final-valuation", null, [day("2031-02-26", true, true), day("2031-03-03")]),
    }),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2027-02-26 as an estimate, final valuation 2027-02-26",
    note: { listed: ["2026-09-01", { day: "2027-02-26", status: "estimate" }], final: "2027-02-26" },
    today: "2026-10-01",
    next: settled("2027-02-26", 148, ["final-valuation"], "primary"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2027-03-01 as an estimate, final valuation 2027-02-26",
    note: { listed: ["2026-09-01", { day: "2027-03-01", status: "estimate" }], final: "2027-02-26" },
    today: "2026-10-01",
    next: {
      kind: "clash",
      clash: { form: "after", first: ref("observation", 1), firstDay: "2027-03-01", second: ref("final-valuation"), secondDay: "2027-02-26" },
    },
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2031-03-01 or 2031-03-03",
    note: { listed: ["2026-09-01", two("2031-03-01", "2031-03-03")] },
    today: "2031-03-02",
    next: openMissing("final-valuation", null, "2031-03-02"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-20, 2026-09-15 or 2026-09-30, 2026-09-25",
    note: { listed: ["2026-09-20", two("2026-09-15", "2026-09-30"), "2026-09-25"] },
    today: "2026-08-31",
    next: { kind: "clash", clash: { form: "together" } },
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2026-12-01",
    note: { listed: ["2026-09-01", "2026-12-01"] },
    today: "2026-11-20",
    next: settled("2026-12-01", 11, [], "primary", { sameDay: FINAL_MISSING }),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2031-03-03",
    note: { listed: ["2026-09-01", "2031-03-03"] },
    today: "2031-02-20",
    next: settled("2031-03-03", 11, ["maturity"], "primary", { sameDay: FINAL_MISSING }),
    call: NO_CLOSES,
  },
  {
    terms: "First observation 2031-03-03",
    note: { first: "2031-03-03" },
    today: "2031-02-20",
    next: settled("2031-03-03", 11, ["maturity"], "primary", { sameDay: FINAL_MISSING }),
    call: NOT_CALLED,
  },
  {
    terms: "Listed 2026-09-01, 2026-12-01, final valuation 2026-12-01, maturity unknown",
    note: { listed: ["2026-09-01", "2026-12-01"], final: "2026-12-01", maturity: null },
    today: "2026-12-02",
    next: openMissing("maturity", null, "2026-12-02"),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-03-03 or 2026-09-01, 2026-12-01",
    note: { listed: [two("2026-03-03", "2026-09-01"), "2026-12-01"] },
    today: "2026-03-04",
    next: openConflict("observation", 0, [day("2026-03-03", false, true), day("2026-09-01")]),
    call: { status: "unknown", why: "unfit-passed", what: "observation", index: 0, date: "2026-03-03" },
  },
  {
    terms: "Listed 2026-09-01, 2026-12-01 or 2026-12-02, final valuation 2026-08-03 or 2026-12-02",
    note: { listed: ["2026-09-01", two("2026-12-01", "2026-12-02")], final: two("2026-08-03", "2026-12-02") },
    today: "2026-12-02",
    next: openConflict("observation", 1, [day("2026-12-01", true, true), day("2026-12-02")]),
    call: NO_CLOSES,
  },
  {
    terms: "Listed 2026-09-01, 2026-12-01 or 2026-12-02, final valuation 2026-12-02, maturity 2026-12-02 or 2026-12-04",
    note: {
      listed: ["2026-09-01", two("2026-12-01", "2026-12-02")],
      final: "2026-12-02",
      maturity: two("2026-12-02", "2026-12-04"),
    },
    today: "2026-12-02",
    next: settled("2026-12-02", 0, ["final-valuation"], "primary", {
      sameDay: conflict("observation", 1, [day("2026-12-01", true, true), day("2026-12-02")]),
    }),
    call: NO_CLOSES,
  },
  {
    terms: "Maturity 2031-03-03 or 2031-03-04, final valuation 2031-02-26",
    note: { maturity: two("2031-03-03", "2031-03-04"), final: "2031-02-26" },
    today: "2026-09-02",
    next: openLater({ code: "input-conflict", path: "dates.maturity" }, "2026-09-02"),
    call: NO_CLOSES,
  },
];

function termsOf(row: Row): Terms {
  if (row.note === "minimal") return loadMinimal();
  if (row.note === "example") return loadExample();
  const loaded = tryNote(row.note);
  // Every row's terms load without an error before the rule sees them.
  expect(loaded.ok ? [] : loaded.errors.map((item) => `${item.code} ${item.path}`), row.terms).toEqual([]);
  if (!loaded.ok) throw new Error("the row's terms did not load");
  return loaded.terms;
}

describe("the worked examples of S92", () => {
  test("the table has all 64 rows of the spec", () => {
    expect(ROWS.length).toBe(64);
    expect(ROWS.filter((row) => row.note === "minimal").length).toBe(7);
    expect(ROWS.filter((row) => row.note === "example").length).toBe(5);
    expect(ROWS.filter((row) => row.call.status === "not-called").length).toBe(12);
  });

  ROWS.forEach((row, index) => {
    test(`row ${index + 1}: ${row.terms} on ${row.today}`, () => {
      const answer = nextDate(termsOf(row), calendar, row.today);
      if (!answer.ok) throw new Error("the rule gave no answer");
      expect(answer.today).toBe(row.today);
      expect(answer.next).toEqual(row.next);
      expect(answer.call).toEqual(row.call);
    });
  });
});
