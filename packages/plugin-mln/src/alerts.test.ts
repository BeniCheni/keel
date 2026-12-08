import { evaluateAlerts, loadTerms, type AlertResult, type Firing, type NoteView, type Term, type Terms } from "@keel/core";
import { describe, expect, test, vi } from "vitest";
import { alertView } from "./alerts.ts";
import { evaluateNote, noteMetrics } from "./engine.ts";
import { formatRatio, levelRatio } from "./fraction.ts";
import { calendar, readGolden } from "./test-support/access.test.ts";
import { closeFor, MEMBER_ORDER } from "./test-support/closes.ts";
import { clone, sourced, unknownTerm } from "./test-support/edit.ts";
import type { Close } from "./types.ts";

// The spec's rows on golden terms: the adapter against the engine it copies (AC8), and the alert
// rules run on the adapter's view of real golden terms (AC5). Golden terms are read as they are.

// Each call made to the engine's two functions, with its arguments, from the adapter and from this
// file alike. The real functions still run: the mock only keeps the calls.
const ENGINE = vi.hoisted(() => ({ evaluateNote: [] as unknown[][], noteMetrics: [] as unknown[][] }));

vi.mock("./engine.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./engine.ts")>();
  return {
    ...actual,
    evaluateNote: (...given: Parameters<typeof actual.evaluateNote>) => {
      ENGINE.evaluateNote.push(given);
      return actual.evaluateNote(...given);
    },
    noteMetrics: (...given: Parameters<typeof actual.noteMetrics>) => {
      ENGINE.noteMetrics.push(given);
      return actual.noteMetrics(...given);
    },
  };
});

const cal = calendar();
const FOOTER = "Information only, not advice. Your offering documents govern.";
const PAUSE = "Barrier alerts for this note pause until every underlying has a current close on the latest close date.";

function golden(id: string): { terms: Terms; closes: Close[]; asOf: string } {
  const read = readGolden(id);
  const loaded = loadTerms(read.yaml, "terms.yaml");
  if (!loaded.ok) throw new Error(`${id} terms did not load`);
  return { terms: loaded.terms, closes: read.input.closes, asOf: read.input.asOf };
}

/** The same term with another value, keeping its status and source. */
function revalued(term: Term<string> | undefined, value: string): Term<string> {
  if (term === undefined || term.status === "unknown" || term.status === "conflict") throw new Error("term has no value");
  return { ...term, value };
}

type Alerts = Extract<AlertResult, { kind: "alerts" }>;

const COPY_WORD = /(?:^|[^A-Za-z])(should|buy|sell|hold)(?![A-Za-z])/i;

/** Runs the rules on the adapter's view, as a first run, and holds every firing to the text rules. */
function firstRun(terms: Terms, closes: Close[], asOf: string): { view: NoteView; result: Alerts } {
  const view = alertView(terms, closes, asOf, cal);
  const result = evaluateAlerts({ terms, view, closes, asOf }, null, cal);
  if (result.kind !== "alerts") throw new Error(`invalid: ${JSON.stringify(result.reasons)}`);
  for (const firing of result.firings) {
    const text = firing.text;
    expect(text.footer, firing.key).toBe(FOOTER);
    for (const field of [text.title, text.happened, text.notMeaning, text.footer, firing.thread]) expect(field.includes("$"), field).toBe(false);
    for (const field of [text.title, text.happened, text.notMeaning, text.detail, text.footer, firing.thread]) {
      expect(/[0-9]{9,}/.test(field), field).toBe(false);
      expect(COPY_WORD.test(field), field).toBe(false);
    }
  }
  // Run again with its own state: no firing, and the same state.
  const again = evaluateAlerts({ terms, view, closes, asOf }, result.state, cal);
  expect(again.kind === "alerts" ? again.firings : null).toEqual([]);
  expect(again.kind === "alerts" ? again.state : null).toEqual(result.state);
  return { view, result };
}

function of(result: Alerts, ...rules: string[]): Firing[] {
  return result.firings.filter((firing) => rules.includes(firing.rule));
}

function brief(firings: readonly Firing[]): string[] {
  return firings.map((firing) => `${firing.rule} ${firing.key} ${firing.thread} ${firing.severity}`);
}

function stale(index: number, asOf: string, latest: string, notMeaning = PAUSE): Firing {
  const ticker = MEMBER_ORDER[index] ?? "";
  return {
    rule: "A8",
    key: `A8:stale:m${String(index + 1)}:${asOf}`,
    thread: `A8:stale:m${String(index + 1)}`,
    severity: "notice",
    text: { title: `No recent close for ${ticker}`, happened: `The latest close for ${ticker} is ${latest}.`, notMeaning, detail: "", footer: FOOTER },
  };
}

function missing(index: number, date: string): Firing {
  const ticker = MEMBER_ORDER[index] ?? "";
  return {
    rule: "A8",
    key: `A8:missing:${date}:m${String(index + 1)}`,
    thread: `obs:${date}`,
    severity: "critical",
    text: {
      title: "Missing close on an observation date",
      happened: `No close for ${ticker} on ${date}, an observation date.`,
      notMeaning: "The outcome of this observation cannot be computed without it.",
      detail: "",
      footer: FOOTER,
    },
  };
}

function weekly(asOf: string, happened: string): Firing {
  return {
    rule: "A9",
    key: `A9:weekly:${asOf}`,
    thread: "A9",
    severity: "notice",
    text: { title: "Terms not yet verified", happened, notMeaning: "", detail: "", footer: FOOTER },
  };
}

const FOUR = [0, 1, 2, 3];
const UNAVAILABLE = [
  { rule: "A3", reason: "evaluation-unavailable" },
  { rule: "A4", reason: "evaluation-unavailable" },
];

// ---------------------------------------------------------------------------------------------
// AC8: the adapter decides nothing
// ---------------------------------------------------------------------------------------------

describe("AC8: alertView copies the engine's results", () => {
  const withoutFinal = (): { terms: Terms; closes: Close[]; asOf: string } => {
    const g02 = golden("g02-called-second");
    const terms = clone(g02.terms);
    delete terms.dates.final_valuation;
    return { terms, closes: g02.closes, asOf: g02.asOf };
  };
  const atDocument = (): { terms: Terms; closes: Close[]; asOf: string } => {
    const g03 = golden("g03-live");
    const terms = clone(g03.terms);
    const level = terms.barrier.level;
    if (level.status === "unknown" || level.status === "conflict") throw new Error("no barrier level");
    terms.barrier.level = sourced(level.value, "document");
    return { terms, closes: g03.closes, asOf: g03.asOf };
  };
  const CASES: Array<[name: string, input: () => { terms: Terms; closes: Close[]; asOf: string }]> = [
    ["g03-live", () => golden("g03-live")],
    ["g01-called-first", () => golden("g01-called-first")],
    ["g08-unknown-missing", () => golden("g08-unknown-missing")],
    ["g11-estimated-stop", () => golden("g11-estimated-stop")],
    ["g02-called-second without a final valuation term", withoutFinal],
    // Two more, so no copied field is the same in every case: metrics dated before asOf, and
    // metrics that rest on a term that is not primary.
    ["g01-called-first on 2026-11-30, after its last close", () => ({ ...golden("g01-called-first"), asOf: "2026-11-30" })],
    ["g03-live with barrier.level at document", atDocument],
  ];

  for (const [name, input] of CASES) {
    test(`${name}: every field of the view equals the engine result it copies`, () => {
      const { terms, closes, asOf } = input();
      const view = alertView(terms, closes, asOf, cal);
      const evaluation = evaluateNote(terms, cal, closes, asOf);
      const metrics = noteMetrics(terms, closes, asOf);
      expect(Object.keys(view).sort()).toEqual(["asOf", "evaluation", "metrics"]);
      expect(view.asOf).toBe(asOf);

      if (evaluation.kind === "evaluated") {
        if (view.evaluation.kind !== "evaluated") throw new Error("the view dropped the evaluation");
        expect(Object.keys(view.evaluation).sort()).toEqual(["kind", "next", "rows", "status"]);
        expect(view.evaluation.status).toBe(evaluation.status);
        expect(view.evaluation.rows).toHaveLength(evaluation.rows.length);
        evaluation.rows.forEach((row, index) => {
          expect(view.evaluation.kind === "evaluated" ? view.evaluation.rows[index] : null, `row ${String(index)}`).toEqual({
            kind: row.kind,
            scheduleIndex: row.scheduleIndex,
            date: row.date,
            outcome: row.outcome,
            worst: row.worst,
            payoutCents: row.payoutCents,
          });
        });
        expect(view.evaluation.next).toEqual(evaluation.next);
      } else {
        expect(view.evaluation).toEqual({ kind: evaluation.kind, reasons: evaluation.reasons });
      }

      if (metrics.kind === "metrics") {
        if (view.metrics.kind !== "metrics") throw new Error("the view dropped the metrics");
        expect(Object.keys(view.metrics).sort()).toEqual(["barrier", "date", "kind", "unverified", "worst"]);
        expect(view.metrics.date).toBe(metrics.date);
        expect(view.metrics.worst).toEqual(metrics.worst);
        expect(view.metrics.unverified).toEqual(metrics.unverified);
      } else {
        expect(view.metrics).toEqual({ kind: "unavailable", reasons: metrics.reasons });
      }
      // The view is the same on a second call, and holds no object of the engine's to edit.
      expect(alertView(terms, closes, asOf, cal)).toEqual(view);
    });

    test(`${name}: metrics.barrier is the engine's projection of barrier.level`, () => {
      const { terms, closes, asOf } = input();
      const view = alertView(terms, closes, asOf, cal);
      const level = terms.barrier.level;
      if (level.status === "unknown" || level.status === "conflict") throw new Error("no barrier level");
      if (view.metrics.kind !== "metrics") {
        // Without metrics there is no barrier to project.
        expect(noteMetrics(terms, closes, asOf).kind).toBe("unavailable");
        return;
      }
      expect(view.metrics.barrier).toBe(formatRatio(levelRatio(level.value)));
    });
  }

  /** The engine calls one `alertView` call makes: each function's argument lists, in order. */
  const engineCalls = (terms: Terms, closes: Close[], asOf: string): { evaluateNote: unknown[][]; noteMetrics: unknown[][] } => {
    const from = { evaluateNote: ENGINE.evaluateNote.length, noteMetrics: ENGINE.noteMetrics.length };
    alertView(terms, closes, asOf, cal);
    return { evaluateNote: ENGINE.evaluateNote.slice(from.evaluateNote), noteMetrics: ENGINE.noteMetrics.slice(from.noteMetrics) };
  };
  const unavailable = (): { terms: Terms; closes: Close[]; asOf: string } => {
    const g03 = golden("g03-live");
    const terms = clone(g03.terms);
    terms.call.frequency = unknownTerm();
    return { terms, closes: g03.closes, asOf: g03.asOf };
  };
  const unsupported = (): { terms: Terms; closes: Close[]; asOf: string } => {
    const g03 = golden("g03-live");
    const terms = clone(g03.terms);
    terms.barrier.observation = revalued(terms.barrier.observation, "continuous");
    return { terms, closes: g03.closes, asOf: g03.asOf };
  };
  const ONCE: typeof CASES = [
    ...CASES,
    // The branches the cases above do not take: no evaluation, an unsupported one, and no metrics.
    ["g03-live with call.frequency unknown", unavailable],
    ["g03-live with barrier.observation continuous", unsupported],
    ["g03-live with no closes", () => ({ ...golden("g03-live"), closes: [] })],
  ];

  for (const [name, input] of ONCE) {
    test(`${name}: one alertView call runs evaluateNote once and noteMetrics once, each on what it was given`, () => {
      const { terms, closes, asOf } = input();
      const calls = engineCalls(terms, closes, asOf);
      expect(calls.evaluateNote).toHaveLength(1);
      expect(calls.noteMetrics).toHaveLength(1);
      // The same terms, calendar, closes and day, not copies of them: both calls see one snapshot.
      const evaluated = calls.evaluateNote[0] ?? [];
      expect(evaluated).toHaveLength(4);
      expect(evaluated[0]).toBe(terms);
      expect(evaluated[1]).toBe(cal);
      expect(evaluated[2]).toBe(closes);
      expect(evaluated[3]).toBe(asOf);
      const measured = calls.noteMetrics[0] ?? [];
      expect(measured).toHaveLength(3);
      expect(measured[0]).toBe(terms);
      expect(measured[1]).toBe(closes);
      expect(measured[2]).toBe(asOf);
    });
  }

  test("the engine's calls are counted: a call made here adds one to its own count and none to the other", () => {
    const { terms, closes, asOf } = golden("g03-live");
    const from = { evaluateNote: ENGINE.evaluateNote.length, noteMetrics: ENGINE.noteMetrics.length };
    evaluateNote(terms, cal, closes, asOf);
    expect([ENGINE.evaluateNote.length - from.evaluateNote, ENGINE.noteMetrics.length - from.noteMetrics]).toEqual([1, 0]);
    noteMetrics(terms, closes, asOf);
    noteMetrics(terms, closes, asOf);
    expect([ENGINE.evaluateNote.length - from.evaluateNote, ENGINE.noteMetrics.length - from.noteMetrics]).toEqual([1, 2]);
    // And the kinds the three added inputs reach are the ones they were added for.
    const kinds = [unavailable, unsupported, () => ({ ...golden("g03-live"), closes: [] as Close[] })].map((input) => {
      const given = input();
      const view = alertView(given.terms, given.closes, given.asOf, cal);
      return `${view.evaluation.kind} ${view.metrics.kind}`;
    });
    expect(kinds[0]).toMatch(/^unavailable /);
    expect(kinds[1]).toMatch(/^unsupported /);
    expect(kinds[2]).toMatch(/ unavailable$/);
  });

  test("the cases reach every kind of evaluation the engine gives these terms", () => {
    const kinds = CASES.map(([, input]) => {
      const { terms, closes, asOf } = input();
      const view = alertView(terms, closes, asOf, cal);
      return `${view.evaluation.kind === "evaluated" ? view.evaluation.status : view.evaluation.kind} ${view.metrics.kind}`;
    });
    expect(kinds).toEqual(["live metrics", "called metrics", "unknown metrics", "unknown metrics", "called metrics", "called metrics", "live metrics"]);
  });

  test("the metrics' date and unverified paths are the engine's, not the adapter's", () => {
    const late = alertView(golden("g01-called-first").terms, golden("g01-called-first").closes, "2026-11-30", cal);
    expect(late.metrics.kind === "metrics" ? late.metrics.date : null).toBe("2026-09-02");
    const { terms, closes, asOf } = atDocument();
    const view = alertView(terms, closes, asOf, cal);
    expect(view.metrics.kind === "metrics" ? view.metrics.unverified : null).toEqual(["barrier.level"]);
    expect(view.metrics.kind === "metrics" ? view.metrics.barrier : null).toBe("3/5");
  });

  test("g03-live: the barrier is 3/5, and the engine's metrics have no barrier field", () => {
    const { terms, closes, asOf } = golden("g03-live");
    const view = alertView(terms, closes, asOf, cal);
    expect(view.metrics.kind === "metrics" ? view.metrics.barrier : null).toBe("3/5");
    expect("barrier" in noteMetrics(terms, closes, asOf)).toBe(false);
    expect(view.metrics.kind === "metrics" ? view.metrics.worst : null).toEqual({ ticker: "DLTA", ratio: "3287/5000" });
  });

  test("g02-called-second without a final valuation term keeps an evaluated, called evaluation", () => {
    const { terms, closes, asOf } = withoutFinal();
    const view = alertView(terms, closes, asOf, cal);
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.status : view.evaluation.kind).toBe("called");
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.next : "none").toBeNull();
  });

  test("an unavailable or unsupported evaluation passes the engine's kind and reasons through", () => {
    const g03 = golden("g03-live");
    const continuous = clone(g03.terms);
    continuous.barrier.observation = revalued(continuous.barrier.observation, "continuous");
    expect(alertView(continuous, g03.closes, g03.asOf, cal).evaluation).toEqual({ kind: "unsupported", reasons: [{ code: "barrier-continuous", path: "barrier.observation" }] });
    const noFrequency = clone(g03.terms);
    noFrequency.call.frequency = unknownTerm();
    const view = alertView(noFrequency, g03.closes, g03.asOf, cal);
    expect(view.evaluation).toEqual(evaluateNote(noFrequency, cal, g03.closes, g03.asOf));
    expect(view.evaluation.kind).toBe("unavailable");
    // Metrics the engine cannot give pass its reasons through, with no barrier beside them.
    const bare = alertView(g03.terms, [], g03.asOf, cal);
    expect(bare.metrics).toEqual({ kind: "unavailable", reasons: [{ code: "no-close" }] });
    expect(bare.metrics).toEqual(noteMetrics(g03.terms, [], g03.asOf));
  });

  test("g01-called-first on 2026-11-30, one trading day before its next scheduled date: no A3 reminder", () => {
    const g01 = golden("g01-called-first");
    const { view, result } = firstRun(g01.terms, g01.closes, "2026-11-30");
    expect(view.evaluation.kind === "evaluated" ? [view.evaluation.status, view.evaluation.next] : null).toEqual(["called", null]);
    expect(of(result, "A3")).toEqual([]);
    expect(result.state.a3).toEqual([]);
  });

  test("g11-estimated-stop: no A3 result and no A4", () => {
    const g11 = golden("g11-estimated-stop");
    const { result } = firstRun(g11.terms, g11.closes, g11.asOf);
    expect(of(result, "A3", "A4")).toEqual([]);
    expect(result.state.a3).toEqual([]);
    expect(result.state.a4).toEqual([]);
  });

  test("the two-date g02-called-second on 2026-11-30: the T-1 High names Observation 2", () => {
    const g02 = golden("g02-called-second");
    const terms = clone(g02.terms);
    terms.dates.observation_schedule = (terms.dates.observation_schedule ?? []).slice(0, 2);
    delete terms.dates.final_valuation;
    const asOf = "2026-11-30";
    const { view, result } = firstRun(
      terms,
      g02.closes.filter((close) => close.date <= asOf),
      asOf,
    );
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.next : null).toEqual({ kind: "observation", scheduleIndex: 1, date: "2026-12-01", evidenced: true });
    expect(of(result, "A3")).toEqual([
      {
        rule: "A3",
        key: "A3:2026-12-01:t1",
        thread: "obs:2026-12-01",
        severity: "high",
        text: { title: "Observation 2 on 2026-12-01", happened: "Observation 2 is in 1 trading day.", notMeaning: "", detail: "", footer: FOOTER },
      },
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// AC5: A8's observation dates, on golden terms
// ---------------------------------------------------------------------------------------------

describe("AC5: A8's observation dates", () => {
  test("g01-called-first at its final valuation date: no date after the call is a candidate", () => {
    const g01 = golden("g01-called-first");
    expect(g01.closes.filter((close) => close.date === "2031-02-26")).toEqual([]);
    const { view, result } = firstRun(g01.terms, g01.closes, "2031-02-26");
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.status : null).toBe("called");
    expect(result.firings).toEqual([]);
    expect(result.suppressed).toEqual([]);
    expect(result.skipped).toEqual([
      { rule: "A1", reason: "note-ended" },
      { rule: "A9", reason: "note-ended" },
    ]);
    expect(result.state.a8).toEqual({ stale: [], missing: [] });
  });

  test("g12-listed-after-final: a listed date after the final valuation date is not an observation date", () => {
    const g12 = golden("g12-listed-after-final");
    const closes: Close[] = MEMBER_ORDER.map((ticker) => closeFor(ticker, "2031-02-26", "1/1"));
    expect(g12.terms.dates.observation_schedule?.[18]).toMatchObject({ value: "2031-03-03" });
    const { view, result } = firstRun(g12.terms, closes, "2031-03-03");
    expect(view.evaluation).toEqual({ kind: "unavailable", reasons: [{ code: "listed-after-final-valuation", index: 18 }] });
    expect(result.firings).toEqual([]);
    expect(result.suppressed).toEqual([]);
    expect(result.skipped).toEqual(UNAVAILABLE);
    // Without its closes the final valuation date itself is reported: the row is not empty by default.
    const bare = firstRun(g12.terms, [closeFor("ALFA", "2031-02-26", "1/1"), ...MEMBER_ORDER.slice(1).map((ticker) => closeFor(ticker, "2031-02-27", "1/1"))], "2031-03-03");
    expect(brief(of(bare.result, "A8"))).toEqual([
      "A8 A8:missing:2031-02-26:m2 obs:2031-02-26 critical",
      "A8 A8:missing:2031-02-26:m3 obs:2031-02-26 critical",
      "A8 A8:missing:2031-02-26:m4 obs:2031-02-26 critical",
    ]);
  });

  test("g01-called-first with call.frequency unknown: the schedule is unavailable, and the final valuation date is still checked", () => {
    const g01 = golden("g01-called-first");
    const terms = clone(g01.terms);
    terms.call.frequency = unknownTerm();
    const asOf = "2031-02-26";
    const { view, result } = firstRun(terms, g01.closes, asOf);
    expect(view.evaluation.kind).toBe("unavailable");
    expect(view.metrics.kind === "metrics" ? view.metrics.date : null).toBe("2026-09-02");
    expect(result.firings).toEqual([
      ...FOUR.map((index) => missing(index, asOf)),
      ...FOUR.map((index) => stale(index, asOf, "2026-09-02")),
      weekly(asOf, "2 critical terms are not verified: call.frequency, dates.observation_schedule."),
    ]);
    expect(result.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    expect(result.skipped).toEqual([...UNAVAILABLE, { rule: "A8", reason: "schedule-unavailable" }]);
    expect(result.state.a8).toEqual({ stale: ["m1", "m2", "m3", "m4"], missing: FOUR.map((index) => `${asOf}:m${String(index + 1)}`) });
  });

  test("g01-called-first with a final valuation date after maturity: that date is not a candidate", () => {
    const g01 = golden("g01-called-first");
    const terms = clone(g01.terms);
    terms.dates.final_valuation = revalued(terms.dates.final_valuation, "2031-03-04");
    expect(terms.dates.maturity).toMatchObject({ value: "2031-03-03" });
    const asOf = "2031-03-04";
    const { view, result } = firstRun(terms, g01.closes, asOf);
    expect(view.evaluation.kind === "unavailable" ? view.evaluation.reasons : null).toContainEqual({ code: "final-valuation-after-maturity" });
    expect(result.firings).toEqual([
      ...FOUR.map((index) => stale(index, asOf, "2026-09-02")),
      weekly(asOf, "1 critical term is not verified: dates.observation_schedule."),
    ]);
    expect(result.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    expect(result.skipped).toEqual(UNAVAILABLE);
    expect(result.state.a8.missing).toEqual([]);
  });

  test("g12-listed-after-final with its last listed date after maturity, before a later final valuation date: not a candidate", () => {
    const g12 = golden("g12-listed-after-final");
    const terms = clone(g12.terms);
    terms.dates.final_valuation = revalued(terms.dates.final_valuation, "2031-03-05");
    const list = terms.dates.observation_schedule ?? [];
    list[18] = revalued(list[18], "2031-03-04");
    expect(terms.dates.maturity).toMatchObject({ value: "2031-03-03" });
    const asOf = "2031-03-04";
    const { view, result } = firstRun(terms, [], asOf);
    expect(view.evaluation.kind === "unavailable" ? view.evaluation.reasons : null).toContainEqual({ code: "listed-after-maturity", index: 18 });
    expect(result.firings).toEqual(FOUR.map((index) => stale(index, asOf, "none")));
    expect(result.suppressed).toEqual([]);
    expect(result.skipped).toEqual([{ rule: "A1", reason: "metrics-unavailable" }, ...UNAVAILABLE]);
    expect(result.state.a8).toEqual({ stale: ["m1", "m2", "m3", "m4"], missing: [] });
  });
});

// ---------------------------------------------------------------------------------------------
// AC5: A8 stale and A9, on golden terms
// ---------------------------------------------------------------------------------------------

describe("AC5: A8 stale on golden terms", () => {
  test("g05-final-fixed-par with maturity 2031-03-10, four trading days after its latest closes: no stale Notice", () => {
    const g05 = golden("g05-final-fixed-par");
    const terms = clone(g05.terms);
    terms.dates.maturity = revalued(terms.dates.maturity, "2031-03-10");
    const latest = g05.closes.map((close) => close.date).sort().pop();
    expect(latest).toBe("2031-02-27");
    const { view, result } = firstRun(terms, g05.closes, "2031-03-05");
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.status : null).toBe("final-fixed");
    expect(of(result, "A8")).toEqual([]);
    expect(result.state.a8).toEqual({ stale: [], missing: [] });
    expect(result.skipped.filter((entry) => entry.rule === "A1")).toEqual([{ rule: "A1", reason: "note-ended" }]);
    expect(result.suppressed).toEqual([]);
    // The same closes on a live note are stale: g03-live four trading days after its own.
    const g03 = golden("g03-live");
    const live = firstRun(g03.terms, g03.closes, "2028-01-21");
    expect(brief(of(live.result, "A8"))).toEqual(FOUR.map((index) => `A8 A8:stale:m${String(index + 1)}:2028-01-21 A8:stale:m${String(index + 1)} notice`));
  });

  test("g03-live with no closes: every member is stale, and fresh closes would bring A1 back", () => {
    const g03 = golden("g03-live");
    const { view, result } = firstRun(g03.terms, [], g03.asOf);
    expect(g03.asOf).toBe("2028-01-14");
    expect(view.evaluation.kind).toBe("evaluated");
    expect(view.metrics).toEqual({ kind: "unavailable", reasons: [{ code: "no-close" }] });
    expect(of(result, "A8").filter((firing) => firing.severity === "notice")).toEqual(FOUR.map((index) => stale(index, g03.asOf, "none")));
  });

  test("g03-live with barrier.observation continuous and no closes: the stale text promises nothing", () => {
    const g03 = golden("g03-live");
    const terms = clone(g03.terms);
    terms.barrier.observation = revalued(terms.barrier.observation, "continuous");
    const { view, result } = firstRun(terms, [], g03.asOf);
    expect(view.evaluation).toEqual({ kind: "unsupported", reasons: [{ code: "barrier-continuous", path: "barrier.observation" }] });
    expect(of(result, "A8").filter((firing) => firing.severity === "notice")).toEqual(FOUR.map((index) => stale(index, g03.asOf, "none", "")));
  });

  describe("staggered closes on g03-live at 2028-01-14", () => {
    const g03 = golden("g03-live");
    const on = (date: string, tickers: readonly string[] = MEMBER_ORDER): Close[] => tickers.map((ticker) => closeFor(ticker, date, "4/5"));
    const SKIPPED = [{ rule: "A1", reason: "metrics-unavailable" }];

    test("one member on 2028-01-14 and the rest on 2028-01-13: all fresh, and A1 is skipped", () => {
      const { view, result } = firstRun(g03.terms, [...on("2028-01-14", ["ALFA"]), ...on("2028-01-13", MEMBER_ORDER.slice(1))], g03.asOf);
      expect(view.metrics.kind === "unavailable" ? view.metrics.reasons.map((reason) => (reason as { code: string }).code) : null).toEqual([
        "close-missing",
        "close-missing",
        "close-missing",
      ]);
      expect(of(result, "A8")).toEqual([]);
      expect(result.state.a8.stale).toEqual([]);
      expect(result.skipped.filter((entry) => entry.rule === "A1")).toEqual(SKIPPED);
    });

    test("every member on 2028-01-13: metrics dated 2028-01-13, and A1 runs", () => {
      const { view, result } = firstRun(g03.terms, on("2028-01-13"), g03.asOf);
      expect(view.metrics.kind === "metrics" ? view.metrics.date : null).toBe("2028-01-13");
      expect(of(result, "A8")).toEqual([]);
      expect(result.skipped.filter((entry) => entry.rule === "A1")).toEqual([]);
      expect(result.suppressed).toEqual([]);
    });

    test("every member on 2028-01-13 and one also on 2028-01-14: all fresh, and A1 is skipped", () => {
      const { view, result } = firstRun(g03.terms, [...on("2028-01-13"), ...on("2028-01-14", ["ALFA"])], g03.asOf);
      expect(view.metrics.kind).toBe("unavailable");
      expect(of(result, "A8")).toEqual([]);
      expect(result.state.a8.stale).toEqual([]);
      expect(result.skipped.filter((entry) => entry.rule === "A1")).toEqual(SKIPPED);
    });
  });
});

describe("AC5: A9 on golden terms", () => {
  test("g11-estimated-stop: the weekly Notice names its estimated schedule, with no escalation", () => {
    const g11 = golden("g11-estimated-stop");
    expect(g11.asOf).toBe("2026-12-15");
    const { view, result } = firstRun(g11.terms, g11.closes, g11.asOf);
    expect(view.evaluation.kind === "evaluated" ? [view.evaluation.status, view.evaluation.rows.length] : null).toEqual(["unknown", 1]);
    expect(of(result, "A9")).toEqual([weekly(g11.asOf, "1 critical term is not verified: dates.observation_schedule.")]);
    expect(result.state.a9).toEqual({ lastNotice: g11.asOf, high30: false, high7: false, snooze: null });
    // The same note with its schedule listed from the documents is verified.
    const g12 = golden("g12-listed-after-final");
    expect(of(firstRun(g12.terms, g12.closes, g11.asOf).result, "A9")).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// AC5: later rows on earlier unverified terms
// ---------------------------------------------------------------------------------------------

describe("AC5: later rows on earlier unverified terms", () => {
  const earlierAtDocument = (): { terms: Terms; closes: Close[] } => {
    const g02 = golden("g02-called-second");
    const terms = clone(g02.terms);
    const list = terms.dates.observation_schedule ?? [];
    const first = list[0];
    if (first === undefined || first.status === "unknown" || first.status === "conflict") throw new Error("no listed date");
    expect(first.value).toBe("2026-09-01");
    list[0] = sourced(first.value, "document");
    return { terms, closes: g02.closes };
  };
  const upTo = (closes: Close[], asOf: string): Close[] => closes.filter((close) => close.date <= asOf);

  test("a call that exists only because of an earlier date at document: High, and the condition appears met", () => {
    const { terms, closes } = earlierAtDocument();
    const asOf = "2026-12-01";
    const { view, result } = firstRun(terms, upTo(closes, asOf), asOf);
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.rows.map((row) => `${row.date} ${row.outcome}`) : null).toEqual([
      "2026-09-01 not-called",
      "2026-12-01 called",
    ]);
    const fired = of(result, "A4");
    expect(brief(fired)).toEqual(["A4 A4:2026-12-01 obs:2026-12-01 high"]);
    expect(fired[0]?.text.title).toBe("Call condition appears met on 2026-12-01");
    expect(fired[0]?.text.happened).toBe("Worst DLTA at 103.1%, at or above the call level. Unverified: dates.observation_schedule[0].");
    // With every date primary the same call is stated plainly.
    const g02 = golden("g02-called-second");
    const plain = of(firstRun(g02.terms, upTo(g02.closes, asOf), asOf).result, "A4");
    expect(plain[0]?.text.title).toBe("Call condition met on 2026-12-01");
    expect(plain[0]?.text.happened).toBe("Worst DLTA at 103.1%, at or above the call level.");
  });

  test("the reminder a day earlier rests on that earlier date too: Info", () => {
    const { terms, closes } = earlierAtDocument();
    const asOf = "2026-11-30";
    const { view, result } = firstRun(terms, upTo(closes, asOf), asOf);
    expect(view.evaluation.kind === "evaluated" ? [view.evaluation.status, view.evaluation.next] : null).toEqual([
      "live",
      { kind: "call", scheduleIndex: 1, date: "2026-12-01", evidenced: true },
    ]);
    const fired = of(result, "A3");
    expect(brief(fired)).toEqual(["A3 A3:2026-12-01:t1 obs:2026-12-01 info"]);
    expect(fired[0]?.text.title).toBe("Observation 2 on 2026-12-01");
    expect(fired[0]?.text.happened).toBe("Observation 2 is in 1 trading day. Unverified: dates.observation_schedule[0].");
    // With every date primary the same reminder is a High.
    const g02 = golden("g02-called-second");
    expect(brief(of(firstRun(g02.terms, upTo(g02.closes, asOf), asOf).result, "A3"))).toEqual(["A3 A3:2026-12-01:t1 obs:2026-12-01 high"]);
  });

  test("with both dates primary and call.level at document, the reminder rests on the earlier row's call level: Info", () => {
    const g02 = golden("g02-called-second");
    const terms = clone(g02.terms);
    const level = terms.call.level;
    if (level.status === "unknown" || level.status === "conflict") throw new Error("no call level");
    expect(level.value).toBe(9500);
    terms.call.level = sourced(level.value, "document");
    const asOf = "2026-11-30";
    const { view, result } = firstRun(terms, upTo(g02.closes, asOf), asOf);
    expect(view.evaluation.kind === "evaluated" ? view.evaluation.status : null).toBe("live");
    const fired = of(result, "A3");
    expect(brief(fired)).toEqual(["A3 A3:2026-12-01:t1 obs:2026-12-01 info"]);
    expect(fired[0]?.text.title).toBe("Observation 2 on 2026-12-01");
    expect(fired[0]?.text.happened).toBe("Observation 2 is in 1 trading day. Unverified: call.level.");
  });
});
