import { loadTerms, type NoteView, type RowView, type Terms } from "@keel/core";
import { describe, expect, test, vi } from "vitest";
import { alertView } from "./alerts.ts";
import { calendar, readGolden } from "./test-support/access.test.ts";
import type { Close, EngineResult, Metrics, MetricsResult, NextEvent, Outcome, Row } from "./types.ts";

// AC8, from the other side (#90; PR #93, Pass 1 F1 to F6). alerts.test.ts runs the real engine on
// chosen inputs and compares the view with what the engine gave. An edit of a copy passes there
// wherever no input meets its condition, and each input added closes one such place. Here the
// engine's two functions are replaced, so the results alertView copies are chosen directly and
// every listed value of every field it copies is given, crossed with the others. The view expected
// for each combination is written from the listed values, never from a view or by the adapter.

// The results the two functions give, and the call each one last had.
const GIVEN = vi.hoisted(() => ({
  evaluation: null as unknown,
  metrics: null as unknown,
  evaluateNote: { calls: 0, terms: null as unknown, calendar: null as unknown, closes: null as unknown, asOf: null as unknown },
  noteMetrics: { calls: 0, terms: null as unknown, closes: null as unknown, asOf: null as unknown },
}));

vi.mock("./engine.ts", () => ({
  evaluateNote: (terms: unknown, givenCalendar: unknown, closes: unknown, asOf: unknown) => {
    GIVEN.evaluateNote = { calls: GIVEN.evaluateNote.calls + 1, terms, calendar: givenCalendar, closes, asOf };
    return GIVEN.evaluation;
  },
  noteMetrics: (terms: unknown, closes: unknown, asOf: unknown) => {
    GIVEN.noteMetrics = { calls: GIVEN.noteMetrics.calls + 1, terms, closes, asOf };
    return GIVEN.metrics;
  },
}));

const cal = calendar();
const GOLDEN = "g04-final-above-call";

// ---------------------------------------------------------------------------------------------
// The lists. Every value a combination below uses is one of these.
// ---------------------------------------------------------------------------------------------

const STATUSES = ["live", "unknown", "called", "final-fixed", "matured"] as const;
// The golden's call level, the two others the grid of alerts.test.ts uses, one below and one above.
const CALL_LEVELS = [9000, 9500, 10000, 10001, 10002];
// Each barrier level with the ratio the view shows for it.
const BARRIERS: Array<[basisPoints: number, ratio: string]> = [[6000, "3/5"], [7000, "7/10"]];
// The grid's seven worsts, then 90.00%, 94.98% and 100.02%.
const RATIOS = ["5999/10000", "3/5", "9499/10000", "19/20", "9999/10000", "1/1", "10001/10000", "9/10", "4749/5000", "5001/5000"];
const TICKERS = ["ALFA", "BRVO", "CHRL", "DLTA"];
// Each day a view is taken on, with the day before it, for metrics measured before asOf.
const DAYS: Array<[asOf: string, before: string]> = [["2028-01-14", "2028-01-13"], ["2028-03-01", "2028-02-29"], ["2031-02-26", "2031-02-25"], ["2031-03-03", "2031-02-28"]];
const UNVERIFIED = [[], ["barrier.level"], ["call.level", "barrier.level"], ["underlyings.members[0].initial", "call.level", "barrier.level"]];
const ROW_KINDS = ["call", "final"] as const;
const OUTCOMES: Outcome[] = ["called", "not-called", "final-above-call", "final-at-or-above-barrier", "final-below-barrier", "unknown"];
// No payout, par, and a call's principal with its premium.
const PAYOUTS = [null, 100000, 119125];
// Not crossed: a row takes one of these dates, and its own schedule index or none, by its place.
const ROW_DATES = ["2027-12-01", "2028-01-14", "2028-03-01", "2031-02-26", "2031-03-03"];
const NEXT_KINDS = ["call", "final", "observation", "maturity"] as const;
// A next event's date and schedule index when it has one. The date is no day a view is taken on.
const NEXT_DATES = [null, "2028-06-01"];
const NEXT_INDEXES = [null, 7];

interface WorstSpec {
  ticker: string;
  ratio: string;
}
interface RowSpec {
  kind: "call" | "final";
  scheduleIndex: number | null;
  date: string;
  outcome: Outcome;
  worst: WorstSpec | null;
  payoutCents: number | null;
}
type NextSpec = { kind: NextEvent["kind"]; scheduleIndex: number | null; date: string | null; evidenced: boolean } | null;
type MetricsSpec = { date: string; worst: WorstSpec; unverified: string[] } | null;
type Status = (typeof STATUSES)[number];
type ViewEvaluation = NoteView["evaluation"];
type ViewMetrics = NoteView["metrics"];

/** No value, then every pair of a ticker and a ratio. */
const WORSTS: Array<WorstSpec | null> = [null, ...TICKERS.flatMap((ticker) => RATIOS.map((ratio) => ({ ticker, ratio })))];

/** Every row: each kind with each outcome, each payout and each worst. */
const ROWS: RowSpec[] = ROW_KINDS.flatMap((kind) => OUTCOMES.flatMap((outcome) => PAYOUTS.flatMap((payoutCents) => WORSTS.map((worst) => ({ kind, outcome, payoutCents, worst }))))).map(
  (row, place) => ({ ...row, scheduleIndex: place % 3 === 0 ? null : place % 19, date: ROW_DATES[place % ROW_DATES.length] ?? "" }),
);

/** No next event, then each kind with and without a date, with and without a schedule index, evidenced and not. */
const NEXTS: NextSpec[] = [
  null,
  ...NEXT_KINDS.flatMap((kind) => NEXT_DATES.flatMap((date) => NEXT_INDEXES.flatMap((scheduleIndex) => [true, false].map((evidenced) => ({ kind, scheduleIndex, date, evidenced }))))),
];

/** The metrics of a day: none, then each worst with each list of unverified paths, dated that day and the day before. */
const metricsOf = ([asOf, before]: [string, string]): MetricsSpec[] =>
  WORSTS.flatMap((worst) => (worst === null ? [null] : [asOf, before].flatMap((date) => UNVERIFIED.map((unverified) => ({ date, worst, unverified })))));

/** g04-final-above-call's terms as the loader gives them, with each call level and each barrier level. */
const TERMS = CALL_LEVELS.flatMap((callLevel) =>
  BARRIERS.map(([barrierLevel, barrier], barrierPlace) => {
    const yaml = readGolden(GOLDEN)
      .yaml.replace("call:\n  level:\n    value: 9500\n    status: primary\n", `call:\n  level:\n    value: ${String(callLevel)}\n    status: primary\n`)
      .replace("barrier:\n  level:\n    value: 6000\n    status: primary\n", `barrier:\n  level:\n    value: ${String(barrierLevel)}\n    status: primary\n`);
    const loaded = loadTerms(yaml, "terms.yaml");
    if (!loaded.ok) throw new Error(`the terms with call.level ${String(callLevel)} and barrier.level ${String(barrierLevel)} did not load`);
    return { callLevel, barrierLevel, barrier, barrierPlace, terms: loaded.terms };
  }),
);
const CLOSES: Close[] = readGolden(GOLDEN).input.closes;

// ---------------------------------------------------------------------------------------------
// What the engine is made to give, and the view written for it
// ---------------------------------------------------------------------------------------------

function frozen<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    for (const part of Object.values(value)) frozen(part);
    Object.freeze(value);
  }
  return value;
}

// The reasons of results that are not evaluated or not measured, as the engine's types have them.
const UNAVAILABLE_REASONS = [{ code: "input-unknown", path: "call.frequency" }, { code: "no-close" }] as const;
const UNSUPPORTED_REASONS = [{ code: "barrier-continuous", path: "barrier.observation" }, { code: "accrual-compound", path: "premium.accrual" }] as const;
const UNMEASURED_REASONS = [{ code: "initial-unknown", ticker: "ALFA" }, { code: "no-close" }] as const;

/**
 * The engine's rows for these values. The fields the view does not copy hold values no copied
 * field has: an index that is not the schedule index, and a member level at another ratio.
 */
const givenRows = (rows: readonly RowSpec[]): Row[] =>
  rows.map((row, place) => ({
    index: 1000 + place,
    kind: row.kind,
    scheduleIndex: row.scheduleIndex,
    date: row.date,
    dateOrigin: row.kind === "final" ? "final-valuation" : "listed",
    dateStatus: "primary",
    premiumMonths: 6,
    members: [{ ticker: "ZULU", close: "1.00", sources: ["synthetic"], ratio: "1/7" }],
    worst: row.worst === null ? null : { ticker: row.worst.ticker, ratio: row.worst.ratio },
    outcome: row.outcome,
    payoutCents: row.payoutCents,
    reasons: [],
  }));

/** The rows of the view for the same values. */
const viewRows = (rows: readonly RowSpec[]): RowView[] =>
  rows.map((row) => ({
    kind: row.kind,
    scheduleIndex: row.scheduleIndex,
    date: row.date,
    outcome: row.outcome,
    worst: row.worst === null ? null : { ticker: row.worst.ticker, ratio: row.worst.ratio },
    payoutCents: row.payoutCents,
  }));

/**
 * An evaluated result, as the engine's type has it. Its own asOf, payout, reasons and unverified
 * paths are values no field of the view has, so a view that took one of them differs.
 */
const givenEvaluated = (status: Status, rows: Row[], next: NextSpec): EngineResult => ({
  kind: "evaluated",
  asOf: "2001-01-02",
  calendar: "synthetic",
  schedule: "listed",
  status,
  rows,
  next: next === null ? null : { kind: next.kind, scheduleIndex: next.scheduleIndex, date: next.date, evidenced: next.evidenced },
  payoutCents: 123456,
  reasons: [{ code: "date-unknown", index: 3 }],
  unverified: ["dates.maturity"],
  provisional: false,
  assumptions: [{ code: "per-1000-principal" }],
});

const viewEvaluated = (status: Status, rows: RowView[], next: NextSpec): ViewEvaluation => ({
  kind: "evaluated",
  status,
  rows,
  next: next === null ? null : { kind: next.kind, scheduleIndex: next.scheduleIndex, date: next.date, evidenced: next.evidenced },
});

/** The engine's metrics for these values, or none. Its asOf and its distances are values no field of the view has. */
const givenMetrics = (spec: MetricsSpec): MetricsResult => {
  if (spec === null) return { kind: "unavailable", reasons: UNMEASURED_REASONS.map((reason) => ({ ...reason })) };
  const metrics: Metrics = {
    kind: "metrics",
    asOf: "2001-01-03",
    date: spec.date,
    members: [{ ticker: "ZULU", close: "1.00", sources: ["synthetic"], ratio: "1/7" }],
    worst: { ticker: spec.worst.ticker, ratio: spec.worst.ratio },
    toBarrier: "1/9",
    toCall: "1/11",
    belowBarrier: false,
    atOrAboveCall: false,
    unverified: [...spec.unverified],
    provisional: false,
  };
  return metrics;
};

const viewMetrics = (spec: MetricsSpec, barrier: string): ViewMetrics =>
  spec === null
    ? { kind: "unavailable", reasons: UNMEASURED_REASONS.map((reason) => ({ ...reason })) }
    : { kind: "metrics", date: spec.date, worst: { ticker: spec.worst.ticker, ratio: spec.worst.ratio }, barrier, unverified: [...spec.unverified] };

interface GivenEvaluation {
  label: string;
  given: EngineResult;
  view: ViewEvaluation;
}
interface GivenMetrics {
  label: string;
  given: MetricsResult;
  /** The view's metrics under each barrier of BARRIERS, in its order. */
  views: ViewMetrics[];
}

const nextLabel = (next: NextSpec): string => (next === null ? "no next event" : `next ${next.kind} ${String(next.scheduleIndex)} ${String(next.date)} ${next.evidenced ? "evidenced" : "not evidenced"}`);

/** Each status with each next event, on the given rows. */
const evaluatedWith = (rows: readonly RowSpec[], statuses: readonly Status[] = STATUSES, nexts: readonly NextSpec[] = NEXTS): GivenEvaluation[] => {
  const given = frozen(givenRows(rows));
  const view = viewRows(rows);
  return statuses.flatMap((status) =>
    nexts.map((next) => ({ label: `${status}, ${String(rows.length)} rows, ${nextLabel(next)}`, given: frozen(givenEvaluated(status, given, next)), view: viewEvaluated(status, view, next) })),
  );
};

/** The two results that are not evaluated. */
const NOT_EVALUATED: GivenEvaluation[] = [
  {
    label: "an unavailable evaluation",
    given: frozen({ kind: "unavailable", reasons: UNAVAILABLE_REASONS.map((reason) => ({ ...reason })) }),
    view: { kind: "unavailable", reasons: UNAVAILABLE_REASONS.map((reason) => ({ ...reason })) },
  },
  {
    label: "an unsupported evaluation",
    given: frozen({ kind: "unsupported", reasons: UNSUPPORTED_REASONS.map((reason) => ({ ...reason })) }),
    view: { kind: "unsupported", reasons: UNSUPPORTED_REASONS.map((reason) => ({ ...reason })) },
  },
];

const metricsWith = (specs: MetricsSpec[]): GivenMetrics[] =>
  specs.map((spec) => ({
    label: spec === null ? "no metrics" : `metrics of ${spec.date} with ${spec.worst.ticker} at ${spec.worst.ratio} and ${String(spec.unverified.length)} unverified`,
    given: frozen(givenMetrics(spec)),
    views: BARRIERS.map(([, barrier]) => viewMetrics(spec, barrier)),
  }));

// ---------------------------------------------------------------------------------------------
// The comparison
// ---------------------------------------------------------------------------------------------

/** Whether two values are the same: the same primitive, or lists of the same parts in order, or objects with the same fields and the same value in each. */
function same(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    for (let index = 0; index < left.length; index += 1) if (!same(left[index], right[index])) return false;
    return true;
  }
  const fields = Object.keys(left);
  if (fields.length !== Object.keys(right).length) return false;
  for (const field of fields) {
    if (!Object.hasOwn(right, field) || !same((left as Record<string, unknown>)[field], (right as Record<string, unknown>)[field])) return false;
  }
  return true;
}

/**
 * One call of alertView on given results. It fails when the view is not the expected one, when
 * either engine function was not called exactly once, or when a call did not get the terms, the
 * calendar, the closes and the day that alertView got.
 */
function viewed(terms: Terms, asOf: string, evaluation: GivenEvaluation, metrics: GivenMetrics, barrierPlace: number): void {
  const evaluateCalls = GIVEN.evaluateNote.calls;
  const metricsCalls = GIVEN.noteMetrics.calls;
  GIVEN.evaluation = evaluation.given;
  GIVEN.metrics = metrics.given;
  const view = alertView(terms, CLOSES, asOf, cal);
  const expected = { asOf, evaluation: evaluation.view, metrics: metrics.views[barrierPlace] };
  const one = GIVEN.evaluateNote;
  const other = GIVEN.noteMetrics;
  if (
    same(view, expected) &&
    one.calls === evaluateCalls + 1 &&
    other.calls === metricsCalls + 1 &&
    one.terms === terms &&
    one.calendar === cal &&
    one.closes === CLOSES &&
    one.asOf === asOf &&
    other.terms === terms &&
    other.closes === CLOSES &&
    other.asOf === asOf
  ) {
    return;
  }
  const label = `on ${asOf}, call.level ${String((terms.call.level as { value?: number }).value)}, barrier.level ${String((terms.barrier.level as { value?: number }).value)}, ${evaluation.label}, ${metrics.label}`;
  expect({ evaluateNote: one.calls - evaluateCalls, noteMetrics: other.calls - metricsCalls }, label).toEqual({ evaluateNote: 1, noteMetrics: 1 });
  expect([one.terms === terms, one.calendar === cal, one.closes === CLOSES, one.asOf === asOf, other.terms === terms, other.closes === CLOSES, other.asOf === asOf], label).toEqual(Array.from({ length: 7 }, () => true));
  expect(view, label).toStrictEqual(expected);
  throw new Error(`${label}: the view is not the expected one`);
}

const LONG = 300_000;

describe("AC8: alertView copies given engine results, at every listed value of every field, crossed", () => {
  test("the lists hold what the crosses below are named for, and the terms are the loader's", () => {
    expect([STATUSES.length, CALL_LEVELS.length, BARRIERS.length, RATIOS.length, TICKERS.length, DAYS.length, UNVERIFIED.length]).toEqual([5, 5, 2, 10, 4, 4, 4]);
    expect(UNVERIFIED.map((paths) => paths.length)).toEqual([0, 1, 2, 3]);
    // 41 worsts: none, and each of the four tickers at each of the ten ratios.
    expect([WORSTS.length, new Set(WORSTS.map((worst) => (worst === null ? "none" : `${worst.ticker} ${worst.ratio}`))).size]).toEqual([41, 41]);
    // 1476 rows: two kinds x six outcomes x three payouts x 41 worsts, each one once.
    expect([ROWS.length, new Set(ROWS.map((row) => `${row.kind} ${row.outcome} ${String(row.payoutCents)} ${row.worst === null ? "none" : `${row.worst.ticker} ${row.worst.ratio}`}`)).size]).toEqual([1476, 1476]);
    // Both kinds of row come with and without a schedule index, and on each of the five dates.
    expect([...new Set(ROWS.map((row) => `${row.kind} ${row.scheduleIndex === null ? "no index" : "index"}`))].sort()).toEqual(["call index", "call no index", "final index", "final no index"]);
    expect(new Set(ROWS.map((row) => `${row.kind} ${row.date}`)).size).toBe(10);
    // 33 next events: none, and four kinds x two dates x two indexes x evidenced or not.
    expect([NEXTS.length, new Set(NEXTS.map(nextLabel)).size]).toEqual([33, 33]);
    // 321 metrics a day: none, and 40 worsts x two dates x four lists of paths.
    for (const day of DAYS) {
      const specs = metricsOf(day);
      expect([specs.length, new Set(metricsWith(specs).map((metrics) => metrics.label)).size]).toEqual([321, 321]);
      expect([...new Set(specs.map((spec) => (spec === null ? "none" : spec.date)))].sort()).toEqual([day[1], day[0], "none"].sort());
    }
    // Ten terms, each with its call level and barrier level at primary, and the four members in order.
    expect(TERMS.map(({ terms }) => [terms.call.level, terms.barrier.level])).toEqual(
      CALL_LEVELS.flatMap((callLevel) => BARRIERS.map(([barrierLevel]) => [{ value: callLevel, status: "primary", source: "supplement" }, { value: barrierLevel, status: "primary", source: "supplement" }])),
    );
    for (const { terms } of TERMS) expect(terms.underlyings.members.map((member) => member.ticker)).toEqual(TICKERS);
    // No value the engine's results hold outside the copied fields is a listed one.
    expect(DAYS.flat()).not.toContain("2001-01-02");
    expect(DAYS.flat()).not.toContain("2001-01-03");
    expect(RATIOS).not.toContain("1/7");
    expect(RATIOS).not.toContain("1/9");
    expect(RATIOS).not.toContain("1/11");
    expect(BARRIERS.map(([, ratio]) => ratio)).toEqual(["3/5", "7/10"]);
    expect(PAYOUTS).not.toContain(123456);
    expect(UNVERIFIED.flat()).not.toContain("dates.maturity");
    expect(TICKERS).not.toContain("ZULU");
  });

  test("the comparison can fail: a view with a field changed, added or left out, or a list longer, shorter or in another order, is not the same", () => {
    const [day] = DAYS;
    const [first] = TERMS;
    if (day === undefined || first === undefined) throw new Error("the lists are empty");
    const row: RowSpec = { kind: "call", scheduleIndex: 6, date: "2028-03-01", outcome: "not-called", worst: { ticker: "BRVO", ratio: "9499/10000" }, payoutCents: 119125 };
    const next: NextSpec = { kind: "call", scheduleIndex: 7, date: "2028-06-01", evidenced: true };
    const spec: MetricsSpec = { date: day[1], worst: { ticker: "CHRL", ratio: "3/5" }, unverified: ["call.level", "barrier.level"] };
    const expected = (): Record<string, unknown> => ({ asOf: day[0], evaluation: viewEvaluated("live", viewRows([row, row]), next), metrics: viewMetrics(spec, "3/5") });
    GIVEN.evaluation = frozen(givenEvaluated("live", givenRows([row, row]), next));
    GIVEN.metrics = frozen(givenMetrics(spec));
    expect(same(alertView(first.terms, CLOSES, day[0], cal), expected())).toBe(true);
    expect(same(expected(), expected())).toBe(true);

    type Part = Record<string, unknown>;
    const changes: Array<[name: string, change: (view: Part) => void]> = [
      ["asOf", (view) => (view.asOf = day[1])],
      ["a field added to the view", (view) => (view.extra = null)],
      ["the evaluation's kind", (view) => ((view.evaluation as Part).kind = "unavailable")],
      ["the status", (view) => ((view.evaluation as Part).status = "called")],
      ["a field added to the evaluation", (view) => ((view.evaluation as Part).reasons = undefined)],
      ["a row left out", (view) => ((view.evaluation as { rows: unknown[] }).rows.pop())],
      ["a row added", (view) => ((view.evaluation as { rows: unknown[] }).rows.push(viewRows([row])[0]))],
      ...["kind", "scheduleIndex", "date", "outcome", "worst", "payoutCents"].flatMap((field): Array<[string, (view: Part) => void]> => [
        [`a row's ${field} changed`, (view) => (((view.evaluation as { rows: Part[] }).rows[1] as Part)[field] = "another")],
        [`a row's ${field} left out`, (view) => delete ((view.evaluation as { rows: Part[] }).rows[1] as Part)[field]],
      ]),
      ["a field added to a row", (view) => (((view.evaluation as { rows: Part[] }).rows[0] as Part).index = 0)],
      ["a row's worst ticker", (view) => ((((view.evaluation as { rows: Part[] }).rows[1] as Part).worst as Part).ticker = "ALFA")],
      ["a row's worst ratio", (view) => ((((view.evaluation as { rows: Part[] }).rows[1] as Part).worst as Part).ratio = "19/20")],
      ["a field added to a row's worst", (view) => ((((view.evaluation as { rows: Part[] }).rows[1] as Part).worst as Part).close = "1.00")],
      ["no next event", (view) => ((view.evaluation as Part).next = null)],
      ...["kind", "scheduleIndex", "date", "evidenced"].flatMap((field): Array<[string, (view: Part) => void]> => [
        [`the next event's ${field} changed`, (view) => (((view.evaluation as Part).next as Part)[field] = "another")],
        [`the next event's ${field} left out`, (view) => delete ((view.evaluation as Part).next as Part)[field]],
      ]),
      ["a field added to the next event", (view) => (((view.evaluation as Part).next as Part).premiumMonths = 6)],
      ["the metrics' kind", (view) => ((view.metrics as Part).kind = "unavailable")],
      ...["date", "worst", "barrier", "unverified"].flatMap((field): Array<[string, (view: Part) => void]> => [
        [`the metrics' ${field} changed`, (view) => ((view.metrics as Part)[field] = "another")],
        [`the metrics' ${field} left out`, (view) => delete (view.metrics as Part)[field]],
      ]),
      ["a field added to the metrics", (view) => ((view.metrics as Part).asOf = day[0])],
      ["the metrics' worst ticker", (view) => (((view.metrics as Part).worst as Part).ticker = "ALFA")],
      ["the metrics' worst ratio", (view) => (((view.metrics as Part).worst as Part).ratio = "19/20")],
      ["an unverified path left out", (view) => ((view.metrics as { unverified: string[] }).unverified.pop())],
      ["an unverified path added", (view) => ((view.metrics as { unverified: string[] }).unverified.push("call.level"))],
      ["the unverified paths in another order", (view) => ((view.metrics as { unverified: string[] }).unverified.reverse())],
      ["the unverified paths as an object", (view) => ((view.metrics as Part).unverified = { 0: "call.level", 1: "barrier.level" })],
    ];
    expect(changes).toHaveLength(49);
    for (const [name, change] of changes) {
      const changed = expected();
      change(changed);
      expect(same(changed, expected()), name).toBe(false);
      expect(same(expected(), changed), name).toBe(false);
    }
  });

  // The first cross: everything, on an evaluation of one row. Each of the 167 evaluations (the
  // five statuses with each of the 33 next events, and the two results that are not evaluated)
  // with each of the 321 metrics of the day, under each of the ten terms, on each of the four
  // days. Each evaluated result holds one row, a different one for each status and next event.
  test(
    "every evaluation and next event with every metrics, under every call level and barrier level, on every day: 2,144,280 views, each the one written for it",
    () => {
      // The row of each evaluated result: every eighth of the 1,476, so no two share one.
      const single = STATUSES.flatMap((status, statusPlace) =>
        NEXTS.flatMap((next, nextPlace) => {
          const place = (statusPlace * NEXTS.length + nextPlace) * 8;
          return evaluatedWith(ROWS.slice(place, place + 1), [status], [next]);
        }),
      );
      const held = single.map(({ view }) => (view.kind === "evaluated" ? JSON.stringify(view.rows) : ""));
      expect([single.length, single.filter(({ view }) => view.kind === "evaluated" && view.rows.length === 1).length, new Set(held).size]).toEqual([165, 165, 165]);
      const evaluations = [...single, ...NOT_EVALUATED];
      expect(evaluations).toHaveLength(167);
      let ran = 0;
      for (const day of DAYS) {
        const metrics = metricsWith(metricsOf(day));
        for (const { terms, barrierPlace } of TERMS) {
          for (const evaluation of evaluations) {
            for (const measured of metrics) {
              viewed(terms, day[0], evaluation, measured, barrierPlace);
              ran += 1;
            }
          }
        }
      }
      expect(ran).toBe(2_144_280);
      expect(ran).toBe(DAYS.length * TERMS.length * (STATUSES.length * NEXTS.length + NOT_EVALUATED.length) * (1 + (WORSTS.length - 1) * 2 * UNVERIFIED.length));
    },
    LONG,
  );

  // The second cross: the rows. Every evaluation holds all 1,476 rows, so each row is copied in
  // each status, under each of the ten terms, on each day, with each of the 33 next events and
  // beside each of the 41 metrics' worsts: no metrics, and each ticker at each ratio. A view pairs
  // one next event with one worst, in turn, so a row is not crossed with the two at once; and the
  // metrics' date and unverified paths are taken in turn too.
  test(
    "every row in every status, under every call level and barrier level, on every day, with every next event and beside every metrics worst: 8,200 views of 1,476 rows, each the one written for it",
    () => {
      const evaluations = evaluatedWith(ROWS);
      expect(evaluations).toHaveLength(STATUSES.length * NEXTS.length);
      const withNext = new Set<string>();
      const besideWorst = new Set<string>();
      let ran = 0;
      let rows = 0;
      for (const day of DAYS) {
        const all = metricsWith(metricsOf(day));
        // The day's metrics by worst: none, then the eight of each ticker at each ratio.
        const byWorst = WORSTS.map((worst) =>
          all.filter(({ given }) => (worst === null ? given.kind === "unavailable" : given.kind === "metrics" && given.worst.ticker === worst.ticker && given.worst.ratio === worst.ratio)),
        );
        expect(byWorst.map((list) => list.length)).toEqual([1, ...Array.from({ length: 40 }, () => 8)]);
        for (const { terms, barrierPlace, callLevel, barrierLevel } of TERMS) {
          for (const [statusPlace, status] of STATUSES.entries()) {
            for (const [worstPlace, list] of byWorst.entries()) {
              const nextPlace = worstPlace % NEXTS.length;
              const evaluation = evaluations[statusPlace * NEXTS.length + nextPlace];
              const measured = list[ran % list.length];
              if (evaluation === undefined || measured === undefined) throw new Error("no evaluation or no metrics");
              viewed(terms, day[0], evaluation, measured, barrierPlace);
              ran += 1;
              rows += ROWS.length;
              withNext.add(`${day[0]} ${String(callLevel)} ${String(barrierLevel)} ${status} ${String(nextPlace)}`);
              besideWorst.add(`${day[0]} ${String(callLevel)} ${String(barrierLevel)} ${status} ${String(worstPlace)}`);
            }
          }
        }
      }
      expect([ran, rows]).toEqual([8_200, 12_103_200]);
      expect([withNext.size, besideWorst.size]).toEqual([DAYS.length * TERMS.length * STATUSES.length * NEXTS.length, DAYS.length * TERMS.length * STATUSES.length * WORSTS.length]);
      expect([withNext.size, besideWorst.size]).toEqual([6_600, 8_200]);
    },
    LONG,
  );

  // The third cross: an evaluation with no row, in each status with each next event, under each
  // of the ten terms, on each day. The metrics are taken in turn.
  test("every status and next event on an evaluation with no row, under every call level and barrier level, on every day: 6,600 views, each the one written for it", () => {
    const evaluations = evaluatedWith([]);
    let ran = 0;
    for (const day of DAYS) {
      const metrics = metricsWith(metricsOf(day));
      for (const { terms, barrierPlace } of TERMS) {
        for (const evaluation of evaluations) {
          const measured = metrics[ran % metrics.length];
          if (measured === undefined) throw new Error("no metrics");
          viewed(terms, day[0], evaluation, measured, barrierPlace);
          ran += 1;
        }
      }
    }
    expect(ran).toBe(6_600);
  });
});
