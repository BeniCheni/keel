import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadMinimal } from "../schedule/samples.ts";
import type { Terms } from "../terms/types.ts";
import { nextDate } from "./next.ts";
import { loadNote } from "./test-support/load.ts";
import type { Day, NoteEdit } from "./test-support/note.ts";
import type { CallStatus } from "./types.ts";

// The call status without closes. NOT CALLED needs proof from the dates alone. Everything else is UNKNOWN,
// with the reason that the sentence under it gives.

const calendar = nyseRulesCalendar();

function call(terms: Terms, today: string): CallStatus {
  const answer = nextDate(terms, calendar, today);
  if (!answer.ok) throw new Error("the rule gave no answer");
  return answer.call;
}

function callOf(edit: NoteEdit, today: string): CallStatus {
  return call(loadNote(edit), today);
}

const NOT_CALLED: CallStatus = { status: "not-called" };
const NO_CLOSES: CallStatus = { status: "unknown", why: "no-closes" };
const TODAY: CallStatus = { status: "unknown", why: "no-closes-today" };
const UNCONFIRMED: CallStatus = { status: "unknown", why: "first-observation-unconfirmed" };

const doc = (value: string): Day => ({ day: value, status: "document" });
const adv = (value: string): Day => ({ day: value, status: "advisor" });

describe("NOT CALLED and its boundary", () => {
  test("the day before the first observation, the day itself and the day after", () => {
    expect(call(loadMinimal(), "2026-08-31")).toEqual(NOT_CALLED);
    expect(call(loadMinimal(), "2026-09-01")).toEqual(NO_CLOSES);
    expect(call(loadMinimal(), "2026-09-02")).toEqual(NO_CLOSES);
  });

  test("each status that is evidence proves it, and a plan does not", () => {
    for (const status of ["primary", "document", "advisor", "user"] as const) {
      expect(callOf({ first: { day: "2026-09-01", status } }, "2026-08-31"), status).toEqual(NOT_CALLED);
    }
    expect(callOf({ first: { day: "2026-09-01", status: "estimate" } }, "2026-08-31")).toEqual(UNCONFIRMED);
    expect(callOf({ first: { day: "2026-09-01", status: "assumed" } }, "2026-08-31")).toEqual(UNCONFIRMED);
  });

  test("the first listed observation can give the proof, in either direction", () => {
    const estimate: Day = { day: "2026-09-01", status: "estimate" };
    expect(callOf({ first: estimate, listed: ["2026-09-01", "2026-12-01"] }, "2026-08-31")).toEqual(NOT_CALLED);
    expect(callOf({ first: "2026-09-01", listed: [estimate, "2026-12-01"] }, "2026-08-31")).toEqual(NOT_CALLED);
    expect(callOf({ first: estimate, listed: [estimate, "2026-12-01"] }, "2026-08-31")).toEqual(UNCONFIRMED);
    // A later listed observation proves nothing about the first.
    expect(callOf({ first: estimate, listed: [{ day: "2026-09-01", status: "assumed" }, "2026-12-01"] }, "2026-08-31")).toEqual(UNCONFIRMED);
  });

  test("a missing first observation is never proof", () => {
    expect(callOf({ first: null }, "2026-03-05")).toEqual(NO_CLOSES);
    expect(callOf({ first: null, listed: [null, "2026-12-01"] }, "2026-03-05")).toEqual(NO_CLOSES);
    expect(callOf({ first: null, listed: ["2026-09-01", "2026-12-01"] }, "2026-08-31")).toEqual(NOT_CALLED);
  });

  test("every candidate is compared with today, not only the latest", () => {
    const edit: NoteEdit = { first: { conflict: [doc("2026-09-01"), adv("2026-09-03")] } };
    expect(callOf(edit, "2026-08-31")).toEqual(NOT_CALLED);
    expect(callOf(edit, "2026-09-01")).toEqual(NO_CLOSES);
    expect(callOf(edit, "2026-09-02")).toEqual(NO_CLOSES);
    const listed: NoteEdit = { listed: ["2026-09-15", { conflict: [doc("2026-09-20"), adv("2026-12-01")] }] };
    expect(callOf(listed, "2026-08-31")).toEqual(NOT_CALLED);
  });

  test("the first observation field counts when a list stands beside it", () => {
    // The field is the earliest day on which an observation can fall. Once it has come, nothing is proved.
    const edit: NoteEdit = { listed: ["2026-09-15", "2026-12-01"] };
    expect(callOf(edit, "2026-08-31")).toEqual(NOT_CALLED);
    expect(callOf(edit, "2026-09-01")).toEqual(NO_CLOSES);
    expect(callOf(edit, "2026-09-14")).toEqual(NO_CLOSES);
  });

  test("the final valuation counts, with the day before it, the day itself and the day after", () => {
    // A final valuation on the first observation's own day: the day before proves, the day does not.
    const edit: NoteEdit = { first: "2026-09-01", final: "2026-09-01", listed: ["2026-09-01"] };
    expect(callOf(edit, "2026-08-31")).toEqual(NOT_CALLED);
    expect(callOf(edit, "2026-09-01")).toEqual(NO_CLOSES);
    expect(callOf(edit, "2026-09-02")).toEqual(NO_CLOSES);
  });

  test("first observation, final valuation and maturity on one day: NOT CALLED the day before, UNKNOWN from the day on", () => {
    // The day before the maturity is NOT CALLED here, and the day before the final valuation too.
    const edit: NoteEdit = { first: "2026-09-01", final: "2026-09-01", maturity: "2026-09-01" };
    expect(callOf(edit, "2026-08-31")).toEqual(NOT_CALLED);
    expect(callOf(edit, "2026-09-01")).toEqual(NO_CLOSES);
    expect(callOf(edit, "2026-09-02")).toEqual(NO_CLOSES);
  });

  test("the same day with an estimated first observation: UNKNOWN the day before the first observation and the final valuation", () => {
    const edit: NoteEdit = { first: { day: "2026-09-01", status: "estimate" }, final: "2026-09-01", maturity: "2026-09-01" };
    expect(callOf(edit, "2026-08-31")).toEqual(UNCONFIRMED);
    expect(callOf(edit, "2026-09-01")).toEqual(NO_CLOSES);
  });

  test("UNKNOWN on the day before a later observation", () => {
    // 2027-03-01 is an observation from keel's schedule on minimal.yaml. The first one has passed, so nothing is proved.
    expect(call(loadMinimal(), "2027-02-28")).toEqual(NO_CLOSES);
    expect(call(loadMinimal(), "2027-03-01")).toEqual(NO_CLOSES);
    expect(call(loadMinimal(), "2027-03-02")).toEqual(NO_CLOSES);
  });

  test("dates that clash keep no NOT CALLED", () => {
    expect(callOf({ first: "2031-04-01" }, "2026-03-05")).toEqual(NO_CLOSES);
    expect(callOf({ listed: ["2026-09-01", "2026-12-01", "2027-03-01"], final: "2027-02-26" }, "2026-08-31")).toEqual(NO_CLOSES);
    // The same list without the clash does prove it.
    expect(callOf({ listed: ["2026-09-01", "2026-12-01", "2027-03-01"], final: "2027-03-01" }, "2026-08-31")).toEqual(NOT_CALLED);
  });
});

describe("why the status is UNKNOWN", () => {
  test("a candidate that does not fit and has passed: the earliest such day is named, the day itself included", () => {
    const edit: NoteEdit = { final: { conflict: [doc("2026-08-03"), adv("2031-02-26")] } };
    const unfit: CallStatus = { status: "unknown", why: "unfit-passed", what: "final-valuation", index: null, date: "2026-08-03" };
    expect(callOf(edit, "2026-08-02")).toEqual(NOT_CALLED);
    expect(callOf(edit, "2026-08-03")).toEqual(unfit);
    expect(callOf(edit, "2026-08-31")).toEqual(unfit);
    // Once the first observation has come, the passed day is no longer the only reason.
    expect(callOf(edit, "2026-09-01")).toEqual(TODAY);
    expect(callOf(edit, "2026-09-02")).toEqual(NO_CLOSES);
  });

  test("with several days that do not fit, the earliest is named", () => {
    const edit: NoteEdit = {
      listed: [{ conflict: [doc("2026-03-10"), adv("2026-09-01")] }, "2026-12-01"],
      final: { conflict: [doc("2026-03-06"), adv("2031-02-26")] },
    };
    expect(callOf(edit, "2026-03-05")).toEqual(NOT_CALLED);
    expect(callOf(edit, "2026-03-08")).toEqual({ status: "unknown", why: "unfit-passed", what: "final-valuation", index: null, date: "2026-03-06" });
    expect(callOf(edit, "2026-03-15")).toEqual({ status: "unknown", why: "unfit-passed", what: "final-valuation", index: null, date: "2026-03-06" });
    const other: NoteEdit = {
      listed: [{ conflict: [doc("2026-03-05"), adv("2026-09-01")] }, "2026-12-01"],
      final: { conflict: [doc("2026-03-06"), adv("2031-02-26")] },
    };
    expect(callOf(other, "2026-03-15")).toEqual({ status: "unknown", why: "unfit-passed", what: "observation", index: 0, date: "2026-03-05" });
  });

  test("an unconfirmed first observation stands before a passed day that does not fit", () => {
    const edit: NoteEdit = {
      first: { day: "2026-09-01", status: "estimate" },
      final: { conflict: [doc("2026-08-03"), adv("2031-02-26")] },
    };
    expect(callOf(edit, "2026-08-10")).toEqual(UNCONFIRMED);
    expect(callOf(edit, "2026-09-01")).toEqual(TODAY);
    expect(callOf(edit, "2026-09-02")).toEqual(NO_CLOSES);
  });

  test("today is an observation before the final valuation", () => {
    // A listed observation before the last one keeps its name, also without a final valuation.
    const listed: NoteEdit = { listed: ["2026-09-01", "2026-12-01", "2027-03-01"] };
    expect(callOf(listed, "2026-12-01")).toEqual(TODAY);
    expect(callOf(listed, "2026-11-30")).toEqual(NO_CLOSES);
    expect(callOf(listed, "2026-12-02")).toEqual(NO_CLOSES);
    // The last one may be the final valuation itself, so the plain sentence stands.
    expect(callOf(listed, "2027-03-01")).toEqual(NO_CLOSES);
    // With the final valuation given and later, an observation from keel's schedule counts too.
    expect(callOf({ final: "2030-12-02" }, "2026-12-01")).toEqual(TODAY);
    // On the final valuation itself the note is not asked whether it is called.
    expect(callOf({ final: "2030-12-02" }, "2030-12-02")).toEqual(NO_CLOSES);
    // An observation that depends on a final valuation which the terms do not give is not certain to be one.
    expect(call(loadMinimal(), "2026-12-01")).toEqual(NO_CLOSES);
  });
});
