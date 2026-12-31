import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadExample, loadMinimal } from "../schedule/samples.ts";
import type { Terms } from "../terms/types.ts";
import { nextDate } from "./next.ts";
import { loadNote } from "./test-support/load.ts";
import type { NextAnswer, NoteDay } from "./types.ts";

// The state of every date in play, which the list page reads: passed, next, ahead, open or left out.

const calendar = nyseRulesCalendar();

function answerOf(terms: Terms, today: string): NextAnswer {
  const answer = nextDate(terms, calendar, today);
  if (!answer.ok) throw new Error("the rule gave no answer");
  return answer;
}

function brief(item: NoteDay): string {
  const name = item.what === "observation" ? `observation ${item.index}` : item.what;
  return `${name} ${item.origin} ${item.given} ${item.date ?? "-"} ${item.source ?? "-"} ${item.state}`;
}

describe("the dates of the note and their states", () => {
  test("minimal.yaml on 2026-12-23: two passed, one next, the rest ahead, and an open final valuation", () => {
    const answer = answerOf(loadMinimal(), "2026-12-23");
    expect(answer.dates.length).toBe(21);
    expect(answer.dates.slice(0, 4).map(brief)).toEqual([
      "observation 0 stated day 2026-09-01 primary passed",
      "observation 1 generated day 2026-12-01 estimate passed",
      "observation 2 generated day 2027-03-01 estimate next",
      "observation 3 generated day 2027-06-01 estimate ahead",
    ]);
    expect(answer.dates.slice(4, 19).every((item) => item.state === "ahead" && item.origin === "generated")).toBe(true);
    expect(answer.dates.slice(19).map(brief)).toEqual([
      "final-valuation term missing - - open",
      "maturity term day 2031-03-03 primary ahead",
    ]);
    expect(answer.leftOut).toBe(0);
  });

  test("today is not passed: on 2027-03-01 that observation is next, and on 2027-03-02 it is passed", () => {
    expect(brief(answerOf(loadMinimal(), "2027-03-01").dates[2] as NoteDay)).toBe("observation 2 generated day 2027-03-01 estimate next");
    expect(brief(answerOf(loadMinimal(), "2027-03-02").dates[2] as NoteDay)).toBe("observation 2 generated day 2027-03-01 estimate passed");
    expect(brief(answerOf(loadMinimal(), "2027-02-28").dates[2] as NoteDay)).toBe("observation 2 generated day 2027-03-01 estimate next");
  });

  test("a final valuation on 2027-03-01 leaves out the 16 observations after it, and none of them is next", () => {
    const terms = loadNote({ final: "2027-03-01" });
    const answer = answerOf(terms, "2026-12-23");
    expect(answer.leftOut).toBe(16);
    expect(answer.dates.filter((item) => item.state === "left-out").map((item) => item.index)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(answer.dates.slice(0, 3).map(brief)).toEqual([
      "observation 0 stated day 2026-09-01 primary passed",
      "observation 1 generated day 2026-12-01 estimate passed",
      "observation 2 generated day 2027-03-01 estimate next",
    ]);
    expect(answer.dates.slice(19).map(brief)).toEqual([
      "final-valuation term day 2027-03-01 primary next",
      "maturity term day 2031-03-03 primary ahead",
    ]);
    // After the final valuation the left-out observations stay left out, and the maturity is next.
    const afterwards = answerOf(terms, "2027-03-02");
    expect(afterwards.leftOut).toBe(16);
    expect(afterwards.next).toMatchObject({ kind: "settled", date: "2031-03-03", names: ["maturity"] });
    expect(afterwards.dates.filter((item) => item.state === "next").map(brief)).toEqual(["maturity term day 2031-03-03 primary next"]);
  });

  test("the maturity is next up to its own day and on it, and passed the day after", () => {
    const maturity = (terms: Terms, today: string): string => brief(answerOf(terms, today).dates.at(-1) as NoteDay);
    for (const terms of [loadMinimal(), loadNote({ final: "2030-12-02" }), loadNote({ frequency: null, final: "2030-12-02" })]) {
      expect(maturity(terms, "2031-03-02")).toBe("maturity term day 2031-03-03 primary next");
      expect(maturity(terms, "2031-03-03")).toBe("maturity term day 2031-03-03 primary next");
      expect(maturity(terms, "2031-03-04")).toBe("maturity term day 2031-03-03 primary passed");
    }
    // While later observations that keel cannot work out are still open, nothing is next. On the maturity day it is.
    const open = loadNote({ frequency: null });
    expect(maturity(open, "2031-03-02")).toBe("maturity term day 2031-03-03 primary ahead");
    expect(maturity(open, "2031-03-03")).toBe("maturity term day 2031-03-03 primary next");
    expect(maturity(open, "2031-03-04")).toBe("maturity term day 2031-03-03 primary passed");
  });

  test("the cut is the day after the final valuation: an observation on that day stays, one a day later goes", () => {
    // minimal.yaml's schedule has 2027-03-01 and 2027-06-01.
    expect(answerOf(loadNote({ final: "2027-06-01" }), "2026-12-23").leftOut).toBe(15);
    expect(answerOf(loadNote({ final: "2027-05-31" }), "2026-12-23").leftOut).toBe(16);
    expect(answerOf(loadNote({ final: "2027-06-02" }), "2026-12-23").leftOut).toBe(15);
  });

  test("a final valuation in conflict cuts at its latest possible day, not at its earliest", () => {
    const terms = loadNote({
      final: { conflict: [{ day: "2027-03-01", status: "document" }, { day: "2027-09-01", status: "advisor" }] },
    });
    const answer = answerOf(terms, "2026-12-23");
    // 2027-03-01, 2027-06-01 and 2027-09-01 stay. The 14 after 2027-09-01 go.
    expect(answer.leftOut).toBe(14);
    expect(answer.dates.filter((item) => item.state === "left-out")[0]?.index).toBe(5);
  });

  test("a candidate that does not fit is not the limit of the cut", () => {
    // 2031-03-04 is after the maturity, so only 2030-12-02 is a possible day of the final valuation.
    const terms = loadNote({
      final: { conflict: [{ day: "2030-12-02", status: "document" }, { day: "2031-03-04", status: "advisor" }] },
    });
    expect(answerOf(terms, "2026-12-23").leftOut).toBe(1);
  });

  test("an observation that the terms list as an estimate is never left out", () => {
    const terms = loadNote({ listed: ["2026-09-01", { day: "2027-02-26", status: "estimate" }], final: "2027-02-26" });
    const answer = answerOf(terms, "2026-10-01");
    expect(answer.leftOut).toBe(0);
    expect(answer.dates.map(brief)).toEqual([
      "observation 0 listed day 2026-09-01 primary passed",
      "observation 1 listed day 2027-02-26 estimate next",
      "final-valuation term day 2027-02-26 primary next",
      "maturity term day 2031-03-03 primary ahead",
    ]);
  });

  test("a date in conflict or without a date is open until its last possible day has passed", () => {
    const terms = loadNote({
      listed: ["2026-09-01", null, { conflict: [{ day: "2027-03-01", status: "document" }, { day: "2027-03-03", status: "advisor" }] }],
    });
    const states = (today: string): string[] => answerOf(terms, today).dates.map((item) => item.state);
    // Observation 1 may fall from 2026-09-02 to 2027-03-02, and observation 2 on 2027-03-01 or 2027-03-03.
    expect(states("2027-03-02")).toEqual(["passed", "open", "open", "open", "ahead"]);
    expect(states("2027-03-03")).toEqual(["passed", "passed", "open", "open", "ahead"]);
    expect(states("2027-03-04")).toEqual(["passed", "passed", "passed", "open", "ahead"]);
    const third = answerOf(terms, "2027-03-02").dates[2] as NoteDay;
    expect(brief(third)).toBe("observation 2 listed conflict - - open");
  });

  test("a missing listed date keeps every day between its neighbours", () => {
    const terms = loadNote({ listed: ["2026-09-01", null, "2026-09-04"] });
    const next = (today: string): unknown => answerOf(terms, today).next;
    expect(next("2026-09-02")).toEqual({ kind: "open", first: { what: "observation", index: 1, why: "missing", earliest: "2026-09-02" } });
    expect(next("2026-09-03")).toEqual({ kind: "open", first: { what: "observation", index: 1, why: "missing", earliest: "2026-09-03" } });
    expect(next("2026-09-04")).toMatchObject({ kind: "settled", date: "2026-09-04", daysAway: 0 });
    // Before the first listed observation the gap opens nothing: its first possible day is the day after it.
    expect(next("2026-08-31")).toMatchObject({ kind: "settled", date: "2026-09-01", names: ["observation"] });
    expect(next("2026-09-01")).toMatchObject({ kind: "settled", date: "2026-09-01", names: ["observation"] });
  });

  test("a missing first observation field keeps the day after settlement for the first listed observation", () => {
    // Settlement is 2026-03-04, so a first listed observation without a date may fall from 2026-03-05 on.
    const terms = loadNote({ first: null, listed: [null, "2026-12-01"] });
    expect(answerOf(terms, "2026-03-01").next).toEqual({
      kind: "open",
      first: { what: "observation", index: 0, why: "missing", earliest: "2026-03-05" },
    });
    expect(answerOf(terms, "2026-03-05").next).toEqual({
      kind: "open",
      first: { what: "observation", index: 0, why: "missing", earliest: "2026-03-05" },
    });
    // With the field given, the first listed observation cannot come before it.
    expect(answerOf(loadNote({ listed: [null, "2026-12-01"] }), "2026-03-05").next).toEqual({
      kind: "open",
      first: { what: "observation", index: 0, why: "missing", earliest: "2026-09-01" },
    });
  });

  test("a first observation field on the settlement day clashes, and one a day later is the next date", () => {
    // Settlement is 2026-03-04. Rows 36 and 37 of the worked examples ask the same of a first listed observation.
    // The final valuation date is given, so that the first observation day has a certain name.
    const onTheDay = answerOf(loadNote({ first: "2026-03-04", final: "2030-12-02" }), "2026-03-01");
    expect(onTheDay.next).toEqual({
      kind: "clash",
      clash: {
        form: "same-day",
        first: { what: "settlement", index: null },
        firstDay: "2026-03-04",
        second: { what: "first-observation", index: null },
        secondDay: "2026-03-04",
      },
    });
    expect(onTheDay.call).toEqual({ status: "unknown", why: "no-closes" });
    const fits = loadNote({ first: "2026-03-05", final: "2030-12-02" });
    const dayAfter = answerOf(fits, "2026-03-01");
    expect(dayAfter.next).toEqual({
      kind: "settled",
      date: "2026-03-05",
      daysAway: 4,
      names: ["observation"],
      source: "primary",
      observationMarked: false,
      dayMarked: false,
      sameDay: null,
    });
    expect(dayAfter.call).toEqual({ status: "not-called" });
    // On the first observation day itself the date is still next, and the day after it has passed.
    expect(answerOf(fits, "2026-03-05").dates[0]?.state).toBe("next");
    expect(answerOf(fits, "2026-03-06").dates[0]?.state).toBe("passed");
  });

  test("the day before a final valuation names it as the next date, one day away", () => {
    // The day itself and the day after are rows 13 and 14 of the worked examples.
    const terms = loadNote({ final: "2030-12-02" });
    expect(answerOf(terms, "2030-12-01").next).toEqual({
      kind: "settled",
      date: "2030-12-02",
      daysAway: 1,
      names: ["final-valuation"],
      source: "primary",
      observationMarked: false,
      dayMarked: false,
      sameDay: null,
    });
    const state = (today: string): string | undefined =>
      answerOf(terms, today).dates.find((item) => item.what === "final-valuation")?.state;
    expect([state("2030-12-01"), state("2030-12-02"), state("2030-12-03")]).toEqual(["next", "next", "passed"]);
  });

  test("when the dates clash none is next, and the page shows what the terms give", () => {
    const terms = loadNote({ listed: ["2026-09-01", "2026-12-01", "2027-03-01"], final: "2027-02-26" });
    const answer = answerOf(terms, "2026-10-01");
    expect(answer.next.kind).toBe("clash");
    expect(answer.dates.map((item) => item.state)).toEqual(["passed", "ahead", "ahead", "ahead", "ahead"]);
    expect(answer.leftOut).toBe(0);
    // A clash on keel's own schedule leaves nothing out either: the page shows the schedule as it is.
    const estimated = answerOf(loadNote({ first: "2031-04-01" }), "2026-10-01");
    expect(estimated.next.kind).toBe("clash");
    expect(estimated.leftOut).toBe(0);
    expect(estimated.dates.some((item) => item.state === "next")).toBe(false);
  });

  test("example-autocall.yaml: the first observation, the final valuation and a maturity in conflict", () => {
    expect(answerOf(loadExample(), "2026-07-31").dates.map(brief)).toEqual([
      "observation 0 stated day 2026-08-01 primary next",
      "final-valuation term day 2031-07-09 primary ahead",
      "maturity term conflict - - open",
    ]);
    expect(answerOf(loadExample(), "2031-07-27").dates.map((item) => item.state)).toEqual(["passed", "passed", "open"]);
    expect(answerOf(loadExample(), "2031-07-28").dates.map((item) => item.state)).toEqual(["passed", "passed", "passed"]);
  });

  test("with a list, the first observation field is never a date in play", () => {
    const terms = loadNote({ first: { day: "2026-08-03", status: "estimate" }, listed: ["2026-09-01", "2026-12-01"] });
    const answer = answerOf(terms, "2026-07-01");
    expect(answer.dates.map(brief)).toEqual([
      "observation 0 listed day 2026-09-01 primary next",
      "observation 1 listed day 2026-12-01 primary ahead",
      "final-valuation term missing - - open",
      "maturity term day 2031-03-03 primary ahead",
    ]);
    expect(answer.next).toMatchObject({ kind: "settled", date: "2026-09-01", source: "primary", names: ["observation"] });
  });

  test("a day that is not a real day gets no answer", () => {
    expect(nextDate(loadMinimal(), calendar, "2027-02-30")).toEqual({ ok: false, code: "today-invalid" });
    expect(nextDate(loadMinimal(), calendar, "today")).toEqual({ ok: false, code: "today-invalid" });
  });
});
