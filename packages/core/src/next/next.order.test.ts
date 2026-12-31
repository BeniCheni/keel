import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadMinimal } from "../schedule/samples.ts";
import { leastCertain } from "./chain.ts";
import { nextDate } from "./next.ts";
import { loadNote } from "./test-support/load.ts";
import type { Day, NoteEdit, Sourced } from "./test-support/note.ts";
import type { DaySource, NextAnswer } from "./types.ts";

// Which date is named when two could be: rule 10's order on one shared day, the earliest date that clashes,
// the order of the sentences on a settled day, and the order of the sources.

const calendar = nyseRulesCalendar();

function answerOf(edit: NoteEdit, today: string): NextAnswer {
  const answer = nextDate(loadNote(edit), calendar, today);
  if (!answer.ok) throw new Error("the rule gave no answer");
  return answer;
}

/** What keeps the next day open, as one word, or the kind of the answer when nothing does. */
function opens(edit: NoteEdit, today: string): string {
  const next = answerOf(edit, today).next;
  if (next.kind !== "open") return next.kind;
  return next.first.what === "observation" ? `observation ${next.first.index}` : next.first.what;
}

const doc = (value: string): Day => ({ day: value, status: "document" });
const adv = (value: string): Day => ({ day: value, status: "advisor" });

describe("rule 10: the order on one shared earliest day", () => {
  test("an observation in conflict stands before the later observations", () => {
    // Without a call frequency keel cannot work out the later observations. They begin the day after the first
    // observation's earliest day, so from 2026-09-02 both are open, and on 2026-09-03 both have that earliest day.
    const edit: NoteEdit = { frequency: null, first: { conflict: [doc("2026-09-01"), adv("2026-09-03")] } };
    expect(opens(edit, "2026-09-01")).toBe("observation 0");
    expect(opens(edit, "2026-09-02")).toBe("later-observations");
    expect(opens(edit, "2026-09-03")).toBe("observation 0");
    expect(opens(edit, "2026-09-04")).toBe("later-observations");
  });

  test("the later observations stand before a final valuation in conflict", () => {
    const edit: NoteEdit = { frequency: null, final: { conflict: [doc("2030-12-02"), adv("2030-12-04")] } };
    expect(opens(edit, "2030-12-01")).toBe("later-observations");
    expect(opens(edit, "2030-12-02")).toBe("later-observations");
    expect(opens(edit, "2030-12-03")).toBe("later-observations");
    // They end the day before the final valuation's latest day.
    expect(opens(edit, "2030-12-04")).toBe("final-valuation");
  });

  test("the later observations stand before a maturity in conflict, up to and on its latest day", () => {
    // The terms give no final valuation, so the later observations end with the maturity's latest possible day.
    // The maturity in conflict is itself the first reason why keel cannot work out the schedule.
    const edit: NoteEdit = { frequency: null, maturity: { conflict: [doc("2031-03-03"), adv("2031-03-05")] } };
    expect(opens(edit, "2031-03-02")).toBe("later-observations");
    expect(opens(edit, "2031-03-03")).toBe("later-observations");
    expect(opens(edit, "2031-03-04")).toBe("later-observations");
    expect(opens(edit, "2031-03-05")).toBe("later-observations");
    expect(answerOf(edit, "2031-03-05").next).toEqual({
      kind: "open",
      first: { what: "later-observations", reason: { code: "input-conflict", path: "dates.maturity" }, earliest: "2031-03-05" },
    });
    expect(opens(edit, "2031-03-06")).toBe("none");
  });

  test("a final valuation in conflict stands before a maturity in conflict", () => {
    const both = { conflict: [doc("2026-12-04"), adv("2026-12-08")] };
    const edit: NoteEdit = { listed: ["2026-09-01", "2026-12-01"], final: both, maturity: both };
    expect(opens(edit, "2026-12-02")).toBe("final-valuation");
    expect(opens(edit, "2026-12-04")).toBe("final-valuation");
    expect(opens(edit, "2026-12-05")).toBe("final-valuation");
    expect(opens(edit, "2026-12-08")).toBe("final-valuation");
  });

  test("of two listed observations without a date, the earlier one in the list is named", () => {
    // The spec does not say this in words. Observation 1 may fall on 2026-09-02 or 2026-09-03, and
    // observation 2 on 2026-09-03 or 2026-09-04, so on 2026-09-03 both have that earliest day.
    const edit: NoteEdit = { listed: ["2026-09-01", null, null, "2026-09-05"] };
    expect(opens(edit, "2026-09-02")).toBe("observation 1");
    expect(opens(edit, "2026-09-03")).toBe("observation 1");
    expect(opens(edit, "2026-09-04")).toBe("observation 2");
    expect(opens(edit, "2026-09-05")).toBe("settled");
  });

  test("a maturity that the terms do not give comes last, after such a final valuation", () => {
    const edit: NoteEdit = { listed: ["2026-09-01"], final: null, maturity: null };
    expect(answerOf(edit, "2026-09-02").next).toEqual({
      kind: "open",
      first: { what: "final-valuation", index: null, why: "missing", earliest: "2026-09-02" },
    });
    // With the final valuation given, the maturity is what the terms do not give.
    const given: NoteEdit = { listed: ["2026-09-01"], final: "2026-09-10", maturity: null };
    expect(opens(given, "2026-09-02")).toBe("settled");
    expect(answerOf(given, "2026-09-11").next).toEqual({
      kind: "open",
      first: { what: "maturity", index: null, why: "missing", earliest: "2026-09-11" },
    });
  });
});

describe("a settled day: what is certain to happen on it, and the sentence under it", () => {
  test("a final valuation candidate that does not fit takes no name from an observation on its day", () => {
    // The final valuation cannot be on 2026-09-01, before the second listed observation, so that day is an
    // observation for certain.
    const edit: NoteEdit = { listed: ["2026-09-01", "2026-12-01"], final: { conflict: [doc("2026-09-01"), adv("2027-02-26")] } };
    expect(answerOf(edit, "2026-08-31").next).toMatchObject({ kind: "settled", date: "2026-09-01", names: ["observation"], sameDay: null });
    // A candidate that fits does: the first of two listed days may be the final valuation.
    const fitting: NoteEdit = { listed: ["2026-09-01"], final: { conflict: [doc("2026-09-01"), adv("2027-02-26")] } };
    expect(answerOf(fitting, "2026-08-31").next).toMatchObject({ kind: "settled", date: "2026-09-01", names: [] });
  });

  test("a date in conflict on the settled day is named before a final valuation that the terms do not give", () => {
    // 2026-12-01 is the last listed observation and may be the final valuation, which the terms do not give.
    // The maturity may fall on that day too. The sentence is about the maturity.
    const edit: NoteEdit = { listed: ["2026-09-01", "2026-12-01"], maturity: { conflict: [doc("2026-12-01"), adv("2026-12-04")] } };
    expect(answerOf(edit, "2026-11-20").next).toEqual({
      kind: "settled",
      date: "2026-12-01",
      daysAway: 11,
      names: [],
      source: "primary",
      observationMarked: false,
      dayMarked: false,
      sameDay: {
        what: "maturity",
        index: null,
        why: "conflict",
        days: [
          { date: "2026-12-01", fits: true, passed: false },
          { date: "2026-12-04", fits: true, passed: false },
        ],
      },
    });
    // Without the conflict the sentence is about the final valuation.
    const plain: NoteEdit = { listed: ["2026-09-01", "2026-12-01"] };
    expect(answerOf(plain, "2026-11-20").next).toMatchObject({ names: [], sameDay: { what: "final-valuation", index: null, why: "missing" } });
  });

  test("a list of one date: that date is the last listed one, so it has no certain name", () => {
    const edit: NoteEdit = { listed: ["2026-09-01"] };
    expect(answerOf(edit, "2026-08-31").next).toEqual({
      kind: "settled",
      date: "2026-09-01",
      daysAway: 1,
      names: [],
      source: "primary",
      observationMarked: false,
      dayMarked: false,
      sameDay: { what: "final-valuation", index: null, why: "missing" },
    });
    expect(answerOf(edit, "2026-08-31").call).toEqual({ status: "not-called" });
    expect(answerOf(edit, "2026-09-01").call).toEqual({ status: "unknown", why: "no-closes" });
  });
});

describe("dates that clash: the earliest date that cannot stand", () => {
  test("of two clashes the one earlier in the order is named", () => {
    // The second listed observation is after the final valuation, and the final valuation is after the maturity.
    const edit: NoteEdit = { listed: ["2026-09-01", "2026-12-01"], final: "2026-11-01", maturity: "2026-10-01" };
    expect(answerOf(edit, "2026-08-01").next).toEqual({
      kind: "clash",
      clash: {
        form: "after",
        first: { what: "observation", index: 1 },
        firstDay: "2026-12-01",
        second: { what: "final-valuation", index: null },
        secondDay: "2026-11-01",
      },
    });
  });

  test("a clash leaves nothing out, and a date without a single day stays open", () => {
    // Settlement is after the first observation. The final valuation, were the dates to fit, would leave out
    // every observation of keel's schedule after 2027-03-01.
    const cut = answerOf({ settlement: "2026-09-02", final: "2027-03-01" }, "2026-10-01");
    expect(cut.next.kind).toBe("clash");
    expect(cut.leftOut).toBe(0);
    expect(cut.dates.length).toBe(21);
    expect(cut.dates.filter((item) => item.state === "left-out").length).toBe(0);
    // The spec does not say which state a date in conflict or without a date has when the dates clash. It stays
    // open, also when every day that the terms give for it has passed.
    const open = answerOf(
      { settlement: "2026-09-02", listed: ["2026-09-01"], maturity: { conflict: [doc("2027-01-04"), adv("2027-02-01")] } },
      "2028-01-03",
    );
    expect(open.next.kind).toBe("clash");
    expect(open.dates.map((item) => `${item.what} ${item.given} ${item.state}`)).toEqual([
      "observation day passed",
      "final-valuation missing open",
      "maturity conflict open",
    ]);
  });
});

describe("a final valuation or a maturity in conflict is open until its last possible day has passed", () => {
  test("the day before the last possible day, the day itself and the day after", () => {
    const state = (edit: NoteEdit, what: string, today: string): string | undefined =>
      answerOf(edit, today).dates.find((item) => item.what === what)?.state;
    const final: NoteEdit = { final: { conflict: [doc("2030-12-02"), adv("2030-12-04")] } };
    expect(["2030-12-03", "2030-12-04", "2030-12-05"].map((today) => state(final, "final-valuation", today))).toEqual(["open", "open", "passed"]);
    const maturity: NoteEdit = { maturity: { conflict: [doc("2031-03-03"), adv("2031-03-05")] } };
    expect(["2031-03-04", "2031-03-05", "2031-03-06"].map((today) => state(maturity, "maturity", today))).toEqual(["open", "open", "passed"]);
  });
});

describe("why the status is UNKNOWN: the first observation's proof and the passed day that does not fit", () => {
  test("a first listed observation that is only a plan gives the unconfirmed reason, without a first observation field", () => {
    const edit: NoteEdit = { first: null, listed: [{ day: "2026-09-01", status: "estimate" }, "2026-12-01"] };
    expect(answerOf(edit, "2026-08-31").call).toEqual({ status: "unknown", why: "first-observation-unconfirmed" });
    expect(answerOf(edit, "2026-09-01").call).toEqual({ status: "unknown", why: "no-closes-today" });
  });

  test("a passed day that does not fit is no reason when the terms give no first observation", () => {
    // The final valuation's first candidate is on the settlement day, which the order does not allow. The terms
    // date no first observation, so nothing proves that the note was not called, with or without that day.
    const edit: NoteEdit = { first: null, final: { conflict: [doc("2026-03-04"), adv("2031-02-26")] } };
    expect(answerOf(edit, "2026-03-10").call).toEqual({ status: "unknown", why: "no-closes" });
    // With the first observation dated on evidence, that day is the reason.
    const dated: NoteEdit = { final: { conflict: [doc("2026-03-04"), adv("2031-02-26")] } };
    expect(answerOf(dated, "2026-03-10").call).toEqual({
      status: "unknown",
      why: "unfit-passed",
      what: "final-valuation",
      index: null,
      date: "2026-03-04",
    });
  });

  test("two dates share the earliest passed day that does not fit: the first in the order is named", () => {
    // The spec does not say which. Both the first observation field and the first listed observation have a
    // candidate on the settlement day, 2026-03-04.
    const edit: NoteEdit = {
      first: { conflict: ["2026-03-04", { day: "2026-03-05", status: "primary-b" }] },
      listed: [{ conflict: [doc("2026-03-04"), adv("2026-03-06")] }],
    };
    expect(answerOf(edit, "2026-03-03").call).toEqual({ status: "not-called" });
    expect(answerOf(edit, "2026-03-04").call).toEqual({
      status: "unknown",
      why: "unfit-passed",
      what: "first-observation",
      index: null,
      date: "2026-03-04",
    });
  });
});

describe("the order of the sources: the day's tag is the least certain of the sources on it", () => {
  // Written out here and not read from the rule, so that a changed order in the rule fails.
  const pairs: readonly (readonly [DaySource, DaySource])[] = [
    ["estimate", "assumed"],
    ["assumed", "user"],
    ["user", "advisor"],
    ["advisor", "document"],
    ["document", "primary"],
  ];

  test.each(pairs)("of %s and %s on one day, the day has the first", (less, more) => {
    expect(leastCertain([more, less])).toBe(less);
    expect(leastCertain([less, more])).toBe(less);
    // The final valuation and the maturity on one day, each from one source of the pair, in both arrangements.
    const day = (status: Sourced): Day => ({ day: "2026-12-04", status });
    // Two days before, the day before and on the day itself.
    for (const [final, maturity] of [[less, more], [more, less]] as const) {
      for (const [today, daysAway] of [["2026-12-02", 2], ["2026-12-03", 1], ["2026-12-04", 0]] as const) {
        const next = answerOf({ listed: ["2026-09-01", "2026-12-01"], final: day(final), maturity: day(maturity) }, today).next;
        expect(next).toMatchObject({ kind: "settled", date: "2026-12-04", daysAway, names: ["final-valuation", "maturity"], source: less });
      }
    }
  });

  test("a final valuation from a primary source and a maturity from the advisor on one day: the advisor's, also tomorrow and today", () => {
    // 2031-03-03 is also the last observation of keel's schedule. On the final valuation's day it is the final valuation.
    const edit: NoteEdit = { final: "2031-03-03", maturity: adv("2031-03-03") };
    for (const [today, daysAway] of [["2031-03-01", 2], ["2031-03-02", 1], ["2031-03-03", 0]] as const) {
      expect(answerOf(edit, today).next).toEqual({
        kind: "settled",
        date: "2031-03-03",
        daysAway,
        names: ["final-valuation", "maturity"],
        source: "advisor",
        observationMarked: false,
        dayMarked: false,
        sameDay: null,
      });
    }
  });

  test("an observation from keel's schedule on the maturity's day keeps the day an estimate", () => {
    const terms = loadNote({ maturity: { day: "2031-03-03", status: "assumed" } });
    const answer = nextDate(terms, calendar, "2031-03-02");
    if (!answer.ok) throw new Error("the rule gave no answer");
    expect(answer.next).toMatchObject({ kind: "settled", date: "2031-03-03", source: "estimate" });
    const minimal = nextDate(loadMinimal(), calendar, "2031-03-02");
    if (!minimal.ok) throw new Error("the rule gave no answer");
    expect(minimal.next).toMatchObject({ kind: "settled", date: "2031-03-03", source: "estimate" });
  });
});

describe("the day itself of a date with one single day: nothing is open on it any more", () => {
  const settledOn = (date: string, daysAway: number, names: string[], sameDay: unknown = null): unknown => ({
    kind: "settled",
    date,
    daysAway,
    names,
    source: "primary",
    observationMarked: false,
    dayMarked: false,
    sameDay,
  });
  const laterOpen = (earliest: string): unknown => ({
    kind: "open",
    first: { what: "later-observations", reason: { code: "input-unknown", path: "call.frequency" }, earliest },
  });

  test("later observations that keel cannot work out are over on the final valuation's day, and the maturity day is the maturity's", () => {
    // The call frequency is unknown. The later observations end on 2030-12-01, the day before the final valuation.
    const edit: NoteEdit = { frequency: null, final: "2030-12-02" };
    expect(answerOf(edit, "2030-12-01").next).toEqual(laterOpen("2030-12-01"));
    expect(answerOf(edit, "2030-12-02").next).toEqual(settledOn("2030-12-02", 0, ["final-valuation"]));
    expect(answerOf(edit, "2031-03-02").next).toEqual(settledOn("2031-03-03", 1, ["maturity"]));
    const onTheDay = answerOf(edit, "2031-03-03");
    expect(onTheDay.next).toEqual(settledOn("2031-03-03", 0, ["maturity"]));
    expect(onTheDay.dates.map((item) => item.state)).toEqual(["passed", "passed", "next"]);
    expect(answerOf(edit, "2031-03-04").next).toEqual({ kind: "none" });
  });

  test("without a final valuation date they run up to the maturity day, and on that day itself the maturity stands", () => {
    const edit: NoteEdit = { frequency: null };
    expect(answerOf(edit, "2031-03-02").next).toEqual(laterOpen("2031-03-02"));
    const onTheDay = answerOf(edit, "2031-03-03");
    expect(onTheDay.next).toEqual(settledOn("2031-03-03", 0, ["maturity"]));
    expect(onTheDay.dates.map((item) => item.state)).toEqual(["passed", "open", "next"]);
    expect(answerOf(edit, "2031-03-04").next).toEqual({ kind: "none" });
  });

  test("a final valuation that the terms do not give, with one possible day left: that day stays the maturity's", () => {
    // The last listed observation and the maturity are both on 2031-03-03, so the final valuation can only be that day.
    const edit: NoteEdit = { listed: ["2026-09-01", "2031-03-03"] };
    const sameDay = { what: "final-valuation", index: null, why: "missing" };
    expect(answerOf(edit, "2031-03-02").next).toEqual(settledOn("2031-03-03", 1, ["maturity"], sameDay));
    const onTheDay = answerOf(edit, "2031-03-03");
    expect(onTheDay.next).toEqual(settledOn("2031-03-03", 0, ["maturity"], sameDay));
    expect(onTheDay.dates.map((item) => item.state)).toEqual(["passed", "next", "open", "next"]);
    expect(answerOf(edit, "2031-03-04").next).toEqual({ kind: "none" });
  });

  test("a final valuation in conflict with one candidate that fits, on the last listed observation's day: the day is settled", () => {
    // 2026-08-03 is before the first observation, so only 2026-12-01 fits. The day has no certain name.
    const edit: NoteEdit = { listed: ["2026-09-01", "2026-12-01"], final: { conflict: [doc("2026-08-03"), adv("2026-12-01")] } };
    const sameDay = {
      what: "final-valuation",
      index: null,
      why: "conflict",
      days: [
        { date: "2026-08-03", fits: false, passed: true },
        { date: "2026-12-01", fits: true, passed: false },
      ],
    };
    expect(answerOf(edit, "2026-11-30").next).toEqual(settledOn("2026-12-01", 1, [], sameDay));
    const onTheDay = answerOf(edit, "2026-12-01");
    expect(onTheDay.next).toEqual(settledOn("2026-12-01", 0, [], sameDay));
    expect(onTheDay.dates.map((item) => item.state)).toEqual(["passed", "next", "open", "ahead"]);
    expect(answerOf(edit, "2026-12-02").next).toEqual(settledOn("2031-03-03", 1552, ["maturity"]));
  });
});
