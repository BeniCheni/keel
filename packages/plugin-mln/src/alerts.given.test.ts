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
//
// The given results agree with themselves (PR #93, round 1, item E): a field the engine derives
// from a copied one, or from the terms' two levels, follows it by the engine's rule, written here.
// So an edit keyed to such a field meets it at each value the copied fields give it.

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
// Each status a barrier level can have with a value (S01, Terms): alertView reads the status.
const BARRIER_STATUSES = ["primary", "document", "advisor", "user", "estimate", "assumed"] as const;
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
// A row takes one of these dates, and a schedule index or none, by its place and by the turn of
// the row list it is in: over the fifteen turns each row has each date with and without an index.
const ROW_DATES = ["2027-12-01", "2028-01-14", "2028-03-01", "2031-02-26", "2031-03-03"];
const ROW_TURNS = 15;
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
  /** Not in the view: the status of the term the row's date comes from, which the engine's row has. */
  dateStatus: BarrierStatus;
}
type NextSpec = { kind: NextEvent["kind"]; scheduleIndex: number | null; date: string | null; evidenced: boolean } | null;
type MetricsSpec = { date: string; worst: WorstSpec; unverified: string[] } | null;
type Status = (typeof STATUSES)[number];
type BarrierStatus = (typeof BARRIER_STATUSES)[number];
type ViewEvaluation = NoteView["evaluation"];
type ViewMetrics = NoteView["metrics"];

/** No value, then every pair of a ticker and a ratio. */
const WORSTS: Array<WorstSpec | null> = [null, ...TICKERS.flatMap((ticker) => RATIOS.map((ratio) => ({ ticker, ratio })))];

/**
 * Every row, on one turn: each kind with each outcome, each payout and each worst. A row's date,
 * whether it has a schedule index, and its date's status go by its place plus the turn.
 */
const rowsOn = (turn: number): RowSpec[] =>
  ROW_KINDS.flatMap((kind) => OUTCOMES.flatMap((outcome) => PAYOUTS.flatMap((payoutCents) => WORSTS.map((worst) => ({ kind, outcome, payoutCents, worst }))))).map((row, place) => ({
    ...row,
    scheduleIndex: (place + turn) % 3 === 0 ? null : place % 19,
    date: ROW_DATES[(place + turn) % ROW_DATES.length] ?? "",
    dateStatus: BARRIER_STATUSES[(place + turn) % BARRIER_STATUSES.length] ?? "primary",
  }));
const ROWS: RowSpec[] = rowsOn(0);

/** No next event, then each kind with and without a date, with and without a schedule index, evidenced and not. */
const NEXTS: NextSpec[] = [
  null,
  ...NEXT_KINDS.flatMap((kind) => NEXT_DATES.flatMap((date) => NEXT_INDEXES.flatMap((scheduleIndex) => [true, false].map((evidenced) => ({ kind, scheduleIndex, date, evidenced }))))),
];

/** The metrics of a day: none, then each worst with each list of unverified paths, dated that day and the day before. */
const metricsOf = ([asOf, before]: [string, string]): MetricsSpec[] =>
  WORSTS.flatMap((worst) => (worst === null ? [null] : [asOf, before].flatMap((date) => UNVERIFIED.map((unverified) => ({ date, worst, unverified })))));

/** What a barrier level has beside its value at each status: its lines in the file, and what the loader gives for them. */
const BARRIER_TERM: Record<BarrierStatus, { yaml: string; loaded: Record<string, string> }> = {
  primary: { yaml: 'status: primary\n    source: "supplement"\n', loaded: { status: "primary", source: "supplement" } },
  document: { yaml: 'status: document\n    source: "term-sheet"\n', loaded: { status: "document", source: "term-sheet" } },
  advisor: { yaml: 'status: advisor\n    source: "advisor-email"\n', loaded: { status: "advisor", source: "advisor-email" } },
  user: { yaml: "status: user\n", loaded: { status: "user" } },
  estimate: { yaml: 'status: estimate\n    rule: "a synthetic rule"\n', loaded: { status: "estimate", rule: "a synthetic rule" } },
  assumed: { yaml: 'status: assumed\n    note: "a synthetic default"\n', loaded: { status: "assumed", note: "a synthetic default" } },
};

/** g04-final-above-call's terms as the loader gives them, with this call level, and this barrier level at this status. */
function termsWith(callLevel: number, barrierLevel: number, status: BarrierStatus): Terms {
  const golden = readGolden(GOLDEN).yaml;
  const call = 'call:\n  level:\n    value: 9500\n    status: primary\n    source: "supplement"\n';
  const barrier = 'barrier:\n  level:\n    value: 6000\n    status: primary\n    source: "supplement"\n';
  const sources = 'sources:\n  supplement:\n    kind: primary\n    file: "sources/supplement.pdf"\n';
  for (const part of [call, barrier, sources]) if (golden.split(part).length !== 2) throw new Error("the golden's terms are not as this file expects");
  // A second and a third source, for the statuses that cite one: each kind must be the status.
  const cited = status === "document" ? '  term-sheet:\n    kind: document\n    file: "sources/term-sheet.pdf"\n' : status === "advisor" ? '  advisor-email:\n    kind: advisor\n    file: "sources/advisor-email.pdf"\n' : "";
  const yaml = golden
    .replace(call, `call:\n  level:\n    value: ${String(callLevel)}\n    status: primary\n    source: "supplement"\n`)
    .replace(barrier, `barrier:\n  level:\n    value: ${String(barrierLevel)}\n    ${BARRIER_TERM[status].yaml}`)
    .replace(sources, `${sources}${cited}`);
  const loaded = loadTerms(yaml, "terms.yaml");
  if (!loaded.ok) throw new Error(`the terms with call.level ${String(callLevel)} and barrier.level ${String(barrierLevel)} at ${status} did not load`);
  return loaded.terms;
}

interface Levels {
  callLevel: number;
  barrierLevel: number;
  /** The ratio the view shows for the barrier level, and its place in BARRIERS. */
  barrier: string;
  barrierPlace: number;
  /** Its place among the ten. */
  place: number;
  /** The terms with these two levels and the barrier level at each status of BARRIER_STATUSES, in its order. */
  terms: Terms[];
}

/** Each call level with each barrier level: ten pairs, each with its six terms. */
const LEVELS: Levels[] = CALL_LEVELS.flatMap((callLevel, callPlace) =>
  BARRIERS.map(([barrierLevel, barrier], barrierPlace) => ({
    callLevel,
    barrierLevel,
    barrier,
    barrierPlace,
    place: callPlace * BARRIERS.length + barrierPlace,
    terms: BARRIER_STATUSES.map((status) => termsWith(callLevel, barrierLevel, status)),
  })),
);
const CLOSES: Close[] = readGolden(GOLDEN).input.closes;

// ---------------------------------------------------------------------------------------------
// What the engine is made to give, and the view written for it
// ---------------------------------------------------------------------------------------------

function frozen<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    for (const part of Object.values(value)) frozen(part);
    Object.freeze(value);
  }
  return value;
}

// The reasons of results that are not evaluated or not measured, as the engine's types have them.
const UNAVAILABLE_REASONS = [{ code: "input-unknown", path: "call.frequency" }, { code: "no-close" }, { code: "as-of-invalid" }] as const;
const UNSUPPORTED_REASONS = [{ code: "barrier-continuous", path: "barrier.observation" }, { code: "accrual-compound", path: "premium.accrual" }] as const;
const UNMEASURED_REASONS = [{ code: "initial-unknown", ticker: "ALFA" }, { code: "no-close" }] as const;

/**
 * The engine's rows for these values. The fields the view does not copy hold values no copied
 * field has: an index that is not the schedule index, and a member level at another ratio. A row
 * has a reason exactly when its outcome is unknown, as the engine has it.
 */
const givenRows = (rows: readonly RowSpec[]): Row[] =>
  rows.map((row, place) => ({
    index: 1000 + place,
    kind: row.kind,
    scheduleIndex: row.scheduleIndex,
    date: row.date,
    dateOrigin: row.kind === "final" ? "final-valuation" : "listed",
    dateStatus: row.dateStatus,
    premiumMonths: 6,
    members: [{ ticker: "ZULU", close: "1.00", sources: ["synthetic"], ratio: "1/7" }],
    worst: row.worst === null ? null : { ticker: row.worst.ticker, ratio: row.worst.ratio },
    outcome: row.outcome,
    payoutCents: row.payoutCents,
    reasons: row.outcome === "unknown" ? [{ code: "close-missing", ticker: "ZULU" }] : [],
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
 * paths are values no field of the view has, so a view that took one of them differs. The fields
 * the engine derives follow its rules: a payout once the note is called, fixed or matured and
 * none before; a reason exactly when the status is unknown; provisional exactly when it lists an
 * unverified path, which it is given both with and without. Its schedule is estimated when it is
 * provisional, since the engine's estimated schedule always is, and listed when it is not.
 */
const givenEvaluated = (status: Status, rows: Row[], next: NextSpec, provisional: boolean): EngineResult => ({
  kind: "evaluated",
  asOf: "2001-01-02",
  calendar: "synthetic",
  schedule: provisional ? "estimated" : "listed",
  status,
  rows,
  next: next === null ? null : { kind: next.kind, scheduleIndex: next.scheduleIndex, date: next.date, evidenced: next.evidenced },
  payoutCents: status === "called" || status === "final-fixed" || status === "matured" ? 123456 : null,
  reasons: status === "unknown" ? [{ code: "date-unknown", index: 3 }] : [],
  unverified: provisional ? ["dates.maturity"] : [],
  provisional,
  assumptions: [{ code: "per-1000-principal" }],
});

const viewEvaluated = (status: Status, rows: RowView[], next: NextSpec): ViewEvaluation => ({
  kind: "evaluated",
  status,
  rows,
  next: next === null ? null : { kind: next.kind, scheduleIndex: next.scheduleIndex, date: next.date, evidenced: next.evidenced },
});

/** A ratio as the engine writes one: two whole numbers in lowest terms. */
function lowest(above: bigint, below: bigint): string {
  let [left, right] = [above < 0n ? -above : above, below];
  while (right !== 0n) [left, right] = [right, left % right];
  return `${String(above / left)}/${String(below / left)}`;
}

/**
 * The fields of the engine's metrics that it derives from the ones the view copies and from the
 * two levels, by the engine's rules (S03, noteMetrics), written here and not taken from it. The
 * worst is below the barrier when it is under the barrier level, and at or above the call when it
 * is on or over the call level. toBarrier is 1 - barrier / worst over the barrier and 0/1
 * otherwise; toCall is call / worst - 1 under the call level and 0/1 otherwise. The metrics are
 * provisional when they list an unverified path. Levels are in basis points.
 */
function derived(ratio: string, callLevel: number, barrierLevel: number, unverified: readonly string[]): Pick<Metrics, "toBarrier" | "toCall" | "belowBarrier" | "atOrAboveCall" | "provisional"> {
  const [above, below] = ratio.split("/").map((part) => BigInt(part));
  if (above === undefined || below === undefined || above <= 0n || below <= 0n) throw new Error(`${ratio} is not a ratio over zero`);
  // worst - level, over the common 10000 x below.
  const overBarrier = above * 10000n - BigInt(barrierLevel) * below;
  const overCall = above * 10000n - BigInt(callLevel) * below;
  return {
    toBarrier: overBarrier > 0n ? lowest(overBarrier, above * 10000n) : "0/1",
    toCall: overCall >= 0n ? "0/1" : lowest(-overCall, above * 10000n),
    belowBarrier: overBarrier < 0n,
    atOrAboveCall: overCall >= 0n,
    provisional: unverified.length > 0,
  };
}

/**
 * The engine's metrics for these values under these two levels, or none. Its asOf and its members
 * are values no field of the view has; the fields it derives follow the copied ones.
 */
const givenMetrics = (spec: MetricsSpec, callLevel: number, barrierLevel: number): MetricsResult => {
  if (spec === null) return { kind: "unavailable", reasons: UNMEASURED_REASONS.map((reason) => ({ ...reason })) };
  const metrics: Metrics = {
    kind: "metrics",
    asOf: "2001-01-03",
    date: spec.date,
    members: [{ ticker: "ZULU", close: "1.00", sources: ["synthetic"], ratio: "1/7" }],
    worst: { ticker: spec.worst.ticker, ratio: spec.worst.ratio },
    unverified: [...spec.unverified],
    ...derived(spec.worst.ratio, callLevel, barrierLevel, spec.unverified),
  };
  return metrics;
};

const viewMetrics = (spec: MetricsSpec, barrier: string): ViewMetrics =>
  spec === null
    ? { kind: "unavailable", reasons: UNMEASURED_REASONS.map((reason) => ({ ...reason })) }
    : { kind: "metrics", date: spec.date, worst: { ticker: spec.worst.ticker, ratio: spec.worst.ratio }, barrier, unverified: [...spec.unverified] };

interface GivenEvaluation {
  label: string;
  /** The engine's result, not provisional and then provisional. A result that is not evaluated has no such field and is the same twice. */
  given: [EngineResult, EngineResult];
  view: ViewEvaluation;
}
interface GivenMetrics {
  label: string;
  /** The engine's metrics under each pair of levels of LEVELS, in its order. */
  given: MetricsResult[];
  /** The view's metrics under each barrier of BARRIERS, in its order. */
  views: ViewMetrics[];
}

const nextLabel = (next: NextSpec): string => (next === null ? "no next event" : `next ${next.kind} ${String(next.scheduleIndex)} ${String(next.date)} ${next.evidenced ? "evidenced" : "not evidenced"}`);

/** Each status with each next event, on the given rows, each not provisional and provisional. */
const evaluatedWith = (rows: readonly RowSpec[], statuses: readonly Status[] = STATUSES, nexts: readonly NextSpec[] = NEXTS): GivenEvaluation[] => {
  const given = frozen(givenRows(rows));
  const view = viewRows(rows);
  return statuses.flatMap((status) =>
    nexts.map((next) => ({
      label: `${status}, ${String(rows.length)} rows, ${nextLabel(next)}`,
      given: [frozen(givenEvaluated(status, given, next, false)), frozen(givenEvaluated(status, given, next, true))],
      view: viewEvaluated(status, view, next),
    })),
  );
};

const unavailable: EngineResult = frozen({ kind: "unavailable", reasons: UNAVAILABLE_REASONS.map((reason) => ({ ...reason })) });
const unsupported: EngineResult = frozen({ kind: "unsupported", reasons: UNSUPPORTED_REASONS.map((reason) => ({ ...reason })) });

/** The two results that are not evaluated. */
const NOT_EVALUATED: GivenEvaluation[] = [
  { label: "an unavailable evaluation", given: [unavailable, unavailable], view: { kind: "unavailable", reasons: UNAVAILABLE_REASONS.map((reason) => ({ ...reason })) } },
  { label: "an unsupported evaluation", given: [unsupported, unsupported], view: { kind: "unsupported", reasons: UNSUPPORTED_REASONS.map((reason) => ({ ...reason })) } },
];

const metricsWith = (specs: MetricsSpec[]): GivenMetrics[] =>
  specs.map((spec) => ({
    label: spec === null ? "no metrics" : `metrics of ${spec.date} with ${spec.worst.ticker} at ${spec.worst.ratio} and ${String(spec.unverified.length)} unverified`,
    given: LEVELS.map(({ callLevel, barrierLevel }) => frozen(givenMetrics(spec, callLevel, barrierLevel))),
    views: BARRIERS.map(([, barrier]) => viewMetrics(spec, barrier)),
  }));

/** The 321 metrics of each day of DAYS, in its order. */
const METRICS: GivenMetrics[][] = DAYS.map((day) => metricsWith(metricsOf(day)));

/** The status of the barrier level and whether the evaluation is provisional: twelve pairs, taken in turn. */
const PAIRS = BARRIER_STATUSES.length * 2;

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
 * One call of alertView on given results: under these levels with the barrier level at the status
 * in this place, on this day, with this evaluation, provisional or not, and these metrics. It
 * fails when the view is not the expected one, when either engine function was not called exactly
 * once, or when a call did not get the terms, the calendar, the closes and the day that alertView
 * got.
 */
function viewed(levels: Levels, statusPlace: number, asOf: string, evaluation: GivenEvaluation, provisional: 0 | 1, metrics: GivenMetrics): void {
  const terms = levels.terms[statusPlace];
  const measured = metrics.given[levels.place];
  if (terms === undefined || measured === undefined) throw new Error("no terms or no metrics");
  const evaluateCalls = GIVEN.evaluateNote.calls;
  const metricsCalls = GIVEN.noteMetrics.calls;
  GIVEN.evaluation = evaluation.given[provisional];
  GIVEN.metrics = measured;
  const view = alertView(terms, CLOSES, asOf, cal);
  const expected = { asOf, evaluation: evaluation.view, metrics: metrics.views[levels.barrierPlace] };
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
  const label = `on ${asOf}, call.level ${String(levels.callLevel)}, barrier.level ${String(levels.barrierLevel)} at ${String(BARRIER_STATUSES[statusPlace])}, ${evaluation.label}${provisional === 1 ? ", provisional" : ""}, ${metrics.label}`;
  expect({ evaluateNote: one.calls - evaluateCalls, noteMetrics: other.calls - metricsCalls }, label).toEqual({ evaluateNote: 1, noteMetrics: 1 });
  expect([one.terms === terms, one.calendar === cal, one.closes === CLOSES, one.asOf === asOf, other.terms === terms, other.closes === CLOSES, other.asOf === asOf], label).toEqual(Array.from({ length: 7 }, () => true));
  expect(view, label).toStrictEqual(expected);
  throw new Error(`${label}: the view is not the expected one`);
}

/** How many places of a tally are marked. */
const marked = (tally: Uint8Array): number => tally.reduce((count, mark) => count + mark, 0);

const LONG = 300_000;

describe("AC8: alertView copies given engine results, at every listed value of every field, crossed", () => {
  test("the lists hold what the crosses below are named for, and the terms are the loader's", () => {
    expect([STATUSES.length, CALL_LEVELS.length, BARRIERS.length, BARRIER_STATUSES.length, RATIOS.length, TICKERS.length, DAYS.length, UNVERIFIED.length]).toEqual([5, 5, 2, 6, 10, 4, 4, 4]);
    expect(UNVERIFIED.map((paths) => paths.length)).toEqual([0, 1, 2, 3]);
    // 41 worsts: none, and each of the four tickers at each of the ten ratios.
    expect([WORSTS.length, new Set(WORSTS.map((worst) => (worst === null ? "none" : `${worst.ticker} ${worst.ratio}`))).size]).toEqual([41, 41]);
    // 1476 rows: two kinds x six outcomes x three payouts x 41 worsts, each one once.
    expect([ROWS.length, new Set(ROWS.map((row) => `${row.kind} ${row.outcome} ${String(row.payoutCents)} ${row.worst === null ? "none" : `${row.worst.ticker} ${row.worst.ratio}`}`)).size]).toEqual([1476, 1476]);
    // Both kinds of row come with and without a schedule index, and on each of the five dates.
    expect([...new Set(ROWS.map((row) => `${row.kind} ${row.scheduleIndex === null ? "no index" : "index"}`))].sort()).toEqual(["call index", "call no index", "final index", "final no index"]);
    expect(new Set(ROWS.map((row) => `${row.kind} ${row.date}`)).size).toBe(10);
    // Over the fifteen turns each of the 1,476 rows has each of the five dates with and without a
    // schedule index, and each of the six statuses of its date; its other fields stay.
    const turns = Array.from({ length: ROW_TURNS }, (_, turn) => rowsOn(turn));
    const dated = new Set(turns.flatMap((rows) => rows.map((row, place) => `${String(place)} ${row.date} ${row.scheduleIndex === null ? "no index" : "index"}`)));
    const sourced = new Set(turns.flatMap((rows) => rows.map((row, place) => `${String(place)} ${row.dateStatus}`)));
    expect([turns.length, dated.size, sourced.size]).toEqual([15, 1476 * 5 * 2, 1476 * 6]);
    expect(turns.every((rows) => JSON.stringify(rows.map(({ kind, outcome, payoutCents, worst }) => [kind, outcome, payoutCents, worst])) === JSON.stringify(ROWS.map(({ kind, outcome, payoutCents, worst }) => [kind, outcome, payoutCents, worst])))).toBe(true);
    // The engine's fields that follow a copied one: a row has a reason exactly when its outcome is
    // unknown; an evaluation has a payout once it is called, fixed or matured, and a reason exactly
    // when its status is unknown.
    expect(givenRows(ROWS).filter((row) => row.reasons.length > 0 !== (row.outcome === "unknown"))).toEqual([]);
    expect(givenRows(ROWS).filter((row) => row.reasons.length > 0)).toHaveLength(1476 / 6);
    expect(STATUSES.map((status) => givenEvaluated(status, [], null, false)).map((result) => (result.kind === "evaluated" ? [result.status, result.payoutCents, result.reasons.length] : []))).toEqual([
      ["live", null, 0],
      ["unknown", null, 1],
      ["called", 123456, 0],
      ["final-fixed", 123456, 0],
      ["matured", 123456, 0],
    ]);
    // The reasons of the three results that are not evaluated or not measured: three, two and two.
    expect([UNAVAILABLE_REASONS.length, UNSUPPORTED_REASONS.length, UNMEASURED_REASONS.length]).toEqual([3, 2, 2]);
    // 33 next events: none, and four kinds x two dates x two indexes x evidenced or not.
    expect([NEXTS.length, new Set(NEXTS.map(nextLabel)).size]).toEqual([33, 33]);
    // 321 metrics a day: none, and 40 worsts x two dates x four lists of paths.
    for (const [dayPlace, day] of DAYS.entries()) {
      const specs = metricsOf(day);
      expect([specs.length, METRICS[dayPlace]?.length, new Set(METRICS[dayPlace]?.map((metrics) => metrics.label)).size]).toEqual([321, 321, 321]);
      expect([...new Set(specs.map((spec) => (spec === null ? "none" : spec.date)))].sort()).toEqual([day[1], day[0], "none"].sort());
      // Each of the 321 is given once under each of the ten pairs of levels.
      expect(METRICS[dayPlace]?.every((metrics) => metrics.given.length === 10 && metrics.views.length === 2)).toBe(true);
    }
    // Ten pairs of levels in their places, and sixty terms: each pair with the barrier level at
    // each of the six statuses, as the loader gives that status, the call level at primary, and
    // the four members in order.
    expect(LEVELS.map(({ place }) => place)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(LEVELS.flatMap(({ terms }) => terms.map((loaded) => [loaded.call.level, loaded.barrier.level]))).toEqual(
      CALL_LEVELS.flatMap((callLevel) =>
        BARRIERS.flatMap(([barrierLevel]) => BARRIER_STATUSES.map((status) => [{ value: callLevel, status: "primary", source: "supplement" }, { value: barrierLevel, ...BARRIER_TERM[status].loaded }])),
      ),
    );
    expect(LEVELS.flatMap(({ terms }) => terms)).toHaveLength(60);
    expect(BARRIER_STATUSES.map((status) => BARRIER_TERM[status].loaded.status)).toEqual(["primary", "document", "advisor", "user", "estimate", "assumed"]);
    for (const { terms } of LEVELS) for (const loaded of terms) expect(loaded.underlyings.members.map((member) => member.ticker)).toEqual(TICKERS);
    // No value the engine's results hold outside the copied fields is a listed one.
    expect(DAYS.flat()).not.toContain("2001-01-02");
    expect(DAYS.flat()).not.toContain("2001-01-03");
    expect(RATIOS).not.toContain("1/7");
    // Nor is a distance the metrics hold: no toBarrier or toCall is a worst's ratio or a barrier's.
    const distances = new Set(RATIOS.flatMap((ratio) => LEVELS.flatMap(({ callLevel, barrierLevel }) => Object.values(derived(ratio, callLevel, barrierLevel, [])).filter((value) => typeof value === "string"))));
    expect(distances.size).toBeGreaterThan(1);
    expect([...RATIOS, ...BARRIERS.map(([, ratio]) => ratio)].filter((ratio) => distances.has(ratio))).toEqual([]);
    expect(BARRIERS.map(([, ratio]) => ratio)).toEqual(["3/5", "7/10"]);
    expect(PAYOUTS).not.toContain(123456);
    expect(UNVERIFIED.flat()).not.toContain("dates.maturity");
    expect(TICKERS).not.toContain("ZULU");
  });

  test("the comparison can fail: a view with a field changed, added or left out, or a list longer, shorter or in another order, is not the same", () => {
    const [day] = DAYS;
    const [first] = LEVELS;
    const [terms] = first?.terms ?? [];
    if (day === undefined || first === undefined || terms === undefined) throw new Error("the lists are empty");
    const row: RowSpec = { kind: "call", scheduleIndex: 6, date: "2028-03-01", outcome: "not-called", worst: { ticker: "BRVO", ratio: "9499/10000" }, payoutCents: 119125, dateStatus: "document" };
    const next: NextSpec = { kind: "call", scheduleIndex: 7, date: "2028-06-01", evidenced: true };
    const spec: MetricsSpec = { date: day[1], worst: { ticker: "CHRL", ratio: "3/5" }, unverified: ["call.level", "barrier.level"] };
    const expected = (): Record<string, unknown> => ({ asOf: day[0], evaluation: viewEvaluated("live", viewRows([row, row]), next), metrics: viewMetrics(spec, "3/5") });
    GIVEN.evaluation = frozen(givenEvaluated("live", givenRows([row, row]), next, true));
    GIVEN.metrics = frozen(givenMetrics(spec, first.callLevel, first.barrierLevel));
    expect(same(alertView(terms, CLOSES, day[0], cal), expected())).toBe(true);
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

  test("the fields the engine derives follow its rules: at the boundaries, at every listed worst under every pair of levels, and on the metrics of the thirteen goldens", () => {
    // One step below and exactly on a barrier level and a call level.
    expect(derived("5999/10000", 9500, 6000, [])).toEqual({ toBarrier: "0/1", toCall: "3501/5999", belowBarrier: true, atOrAboveCall: false, provisional: false });
    expect(derived("3/5", 9500, 6000, ["barrier.level"])).toEqual({ toBarrier: "0/1", toCall: "7/12", belowBarrier: false, atOrAboveCall: false, provisional: true });
    expect(derived("3/5", 9500, 7000, [])).toEqual({ toBarrier: "0/1", toCall: "7/12", belowBarrier: true, atOrAboveCall: false, provisional: false });
    expect(derived("9499/10000", 9500, 6000, [])).toEqual({ toBarrier: "3499/9499", toCall: "1/9499", belowBarrier: false, atOrAboveCall: false, provisional: false });
    expect(derived("19/20", 9500, 6000, ["call.level", "barrier.level"])).toEqual({ toBarrier: "7/19", toCall: "0/1", belowBarrier: false, atOrAboveCall: true, provisional: true });
    expect(derived("1/1", 10001, 7000, [])).toEqual({ toBarrier: "3/10", toCall: "1/10000", belowBarrier: false, atOrAboveCall: false, provisional: false });
    expect(derived("10001/10000", 10001, 7000, [])).toEqual({ toBarrier: "3001/10001", toCall: "0/1", belowBarrier: false, atOrAboveCall: true, provisional: false });

    // Each of the ten listed worsts under each of the ten pairs of levels: which are below the
    // barrier, by barrier level, and which are at or above the call, by call level.
    const under = (level: number): string[] => RATIOS.filter((ratio) => derived(ratio, 9500, level, []).belowBarrier);
    const reached = (level: number): string[] => RATIOS.filter((ratio) => derived(ratio, level, 6000, []).atOrAboveCall);
    expect(BARRIERS.map(([level]) => under(level))).toEqual([["5999/10000"], ["5999/10000", "3/5"]]);
    expect(CALL_LEVELS.map((level) => reached(level))).toEqual([
      ["9499/10000", "19/20", "9999/10000", "1/1", "10001/10000", "9/10", "4749/5000", "5001/5000"],
      ["19/20", "9999/10000", "1/1", "10001/10000", "5001/5000"],
      ["1/1", "10001/10000", "5001/5000"],
      ["10001/10000", "5001/5000"],
      ["5001/5000"],
    ]);
    // The given metrics hold them: of the 3,200 a day that have a worst, by flag.
    for (const metrics of METRICS) {
      const given = metrics.flatMap((measured) => measured.given.flatMap((result) => (result.kind === "metrics" ? [result] : [])));
      expect([
        given.length,
        given.filter((result) => result.belowBarrier).length,
        given.filter((result) => result.atOrAboveCall).length,
        given.filter((result) => result.provisional).length,
        given.filter((result) => result.provisional !== result.unverified.length > 0).length,
        given.filter((result) => result.belowBarrier && result.atOrAboveCall).length,
      ]).toEqual([3_200, 480, 1_216, 2_400, 0, 0]);
    }

    // The same rules give each golden's own metrics, which the engine wrote, from its worst, its
    // unverified paths and its two levels. No golden's worst is below its barrier, so the goldens
    // check that flag false, and toBarrier over the barrier only.
    const goldens = ["g01-called-first", "g02-called-second", "g03-live", "g04-final-above-call", "g05-final-fixed-par", "g06-final-below-boundary", "g07-final-deep", "g08-unknown-missing", "g09-unknown-conflict", "g10-truncate-provisional", "g11-estimated-stop", "g12-listed-after-final", "g13-year-10000-slot"];
    const met = { belowBarrier: 0, atOrAboveCall: 0, provisional: 0 };
    for (const id of goldens) {
      const golden = readGolden(id);
      const loaded = loadTerms(golden.yaml, "terms.yaml");
      const { metrics } = JSON.parse(golden.expectedText) as { metrics: MetricsResult };
      if (!loaded.ok || metrics.kind !== "metrics") throw new Error(`${id} has no terms or no metrics`);
      const call = loaded.terms.call.level;
      const barrier = loaded.terms.barrier.level;
      if (!("value" in call) || call.value === null || !("value" in barrier) || barrier.value === null) throw new Error(`${id} has a level with no value`);
      const { toBarrier, toCall, belowBarrier, atOrAboveCall, provisional } = metrics;
      expect(derived(metrics.worst.ratio, call.value, barrier.value, metrics.unverified), id).toEqual({ toBarrier, toCall, belowBarrier, atOrAboveCall, provisional });
      for (const flag of ["belowBarrier", "atOrAboveCall", "provisional"] as const) if (metrics[flag]) met[flag] += 1;
    }
    expect(met).toEqual({ belowBarrier: 0, atOrAboveCall: 3, provisional: 1 });
  });

  // The first cross: everything, on an evaluation of one row. Each of the 165 evaluated results
  // (the five statuses with each of the 33 next events, each holding one row, a different one for
  // each) with each of the 321 metrics of the day, under each of the ten pairs of levels, on each
  // of the four days. Each view takes one of twelve pairs in turn: the barrier level at one of its
  // six statuses, and the evaluation provisional or not. The turn is such that each pair meets
  // every evaluation with every metrics, every day and pair of levels with every status and
  // metrics, and every day and pair of levels with every status and next event; the tallies
  // freeze that. What it leaves out is a pair with one day and pair of levels, one next event and
  // one metrics at once: one of the twelve. The two results that are not evaluated are not
  // provisional either way, and are given with every metrics under all sixty terms on each day.
  test(
    "every evaluation and next event with every metrics, under every call level and barrier level, on every day, with the barrier level's status and the evaluation's provisional in turn: 2,272,680 views, each the one written for it",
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
      // Both ways: a result is provisional exactly when it lists an unverified path.
      expect(single.map(({ given }) => given.map((result) => (result.kind === "evaluated" ? [result.provisional, result.unverified.length, result.schedule] : []))).every((ways) => JSON.stringify(ways) === '[[false,0,"listed"],[true,1,"estimated"]]')).toBe(true);

      const places = DAYS.length * LEVELS.length;
      const count = METRICS[0]?.length ?? 0;
      expect([PAIRS, places, count]).toEqual([12, 40, 321]);
      // A pair with: an evaluation and a metrics; a day, a pair of levels, a status and a metrics; a day, a pair of levels and an evaluation.
      const withBoth = new Uint8Array(PAIRS * single.length * count);
      const withMetrics = new Uint8Array(PAIRS * places * STATUSES.length * count);
      const withEvaluation = new Uint8Array(PAIRS * places * single.length);
      let ran = 0;
      for (const [dayPlace, day] of DAYS.entries()) {
        const metrics = METRICS[dayPlace] ?? [];
        for (const levels of LEVELS) {
          const place = dayPlace * LEVELS.length + levels.place;
          for (const [evaluationPlace, evaluation] of single.entries()) {
            const statusPlace = Math.floor(evaluationPlace / NEXTS.length);
            for (const [metricsPlace, measured] of metrics.entries()) {
              const pair = (place + evaluationPlace + metricsPlace) % PAIRS;
              viewed(levels, pair % BARRIER_STATUSES.length, day[0], evaluation, pair < BARRIER_STATUSES.length ? 0 : 1, measured);
              withBoth[(pair * single.length + evaluationPlace) * count + metricsPlace] = 1;
              withMetrics[((pair * places + place) * STATUSES.length + statusPlace) * count + metricsPlace] = 1;
              withEvaluation[(pair * places + place) * single.length + evaluationPlace] = 1;
              ran += 1;
            }
          }
        }
      }
      expect(ran).toBe(2_118_600);
      expect([marked(withBoth), marked(withMetrics), marked(withEvaluation)]).toEqual([withBoth.length, withMetrics.length, withEvaluation.length]);
      expect([marked(withBoth), marked(withMetrics), marked(withEvaluation)]).toEqual([635_580, 770_400, 79_200]);

      for (const [dayPlace, day] of DAYS.entries()) {
        for (const levels of LEVELS) {
          for (const statusPlace of BARRIER_STATUSES.keys()) {
            for (const evaluation of NOT_EVALUATED) {
              for (const measured of METRICS[dayPlace] ?? []) {
                viewed(levels, statusPlace, day[0], evaluation, 0, measured);
                ran += 1;
              }
            }
          }
        }
      }
      expect(ran).toBe(2_272_680);
      expect(ran).toBe(places * count * (single.length + BARRIER_STATUSES.length * NOT_EVALUATED.length));
    },
    LONG,
  );

  // The second cross: the rows. Every evaluation holds all 1,476 rows, so each row is copied in
  // each status, under each of the ten pairs of levels, on each day, with each of the 33 next
  // events and beside each of the 41 metrics' worsts: no metrics, and each ticker at each ratio.
  // A view pairs one next event with one worst, and the pairing shifts by one with each day and
  // pair of levels, so over the forty of them each row in each status meets every one of the
  // 1,353 pairs of a next event and a worst. The metrics' date and unverified paths are taken in
  // turn, and so are the twelve pairs of the barrier level's status and the evaluation's
  // provisional: each worst in each status meets each of the eight and each of the twelve. A row
  // is not crossed with those and a next event at once, nor with a next event and a worst on one
  // day under one pair of levels. The row list is taken on one of its fifteen turns, which give
  // each row each date with and without a schedule index and each status of its date: each turn
  // meets each next event and each worst, in each status.
  test(
    "every row in every status, under every call level and barrier level, on every day, with every next event beside every metrics worst: 8,200 views of 1,476 rows, each the one written for it",
    () => {
      // The 165 evaluations of all the rows, on each of the fifteen turns of the row list.
      const turns = Array.from({ length: ROW_TURNS }, (_, turn) => evaluatedWith(rowsOn(turn)));
      expect(turns.map((evaluations) => evaluations.length)).toEqual(Array.from({ length: ROW_TURNS }, () => STATUSES.length * NEXTS.length));
      const turnWithNext = new Set<string>();
      const turnBesideWorst = new Set<string>();
      const withNext = new Set<string>();
      const besideWorst = new Set<string>();
      const nextBesideWorst = new Set<string>();
      const pairBesideWorst = new Set<string>();
      const datedBesideWorst = new Set<string>();
      let ran = 0;
      let rows = 0;
      for (const [dayPlace, day] of DAYS.entries()) {
        const all = METRICS[dayPlace] ?? [];
        // The day's metrics by worst: none, then the eight of each ticker at each ratio: two dates with four lists of paths.
        const byWorst = WORSTS.map((worst) => all.filter(({ label }) => (worst === null ? label === "no metrics" : label.includes(` with ${worst.ticker} at ${worst.ratio} and `))));
        expect(byWorst.map((list) => list.length)).toEqual([1, ...Array.from({ length: 40 }, () => 8)]);
        for (const levels of LEVELS) {
          const place = dayPlace * LEVELS.length + levels.place;
          for (const [statusPlace, status] of STATUSES.entries()) {
            for (const [worstPlace, list] of byWorst.entries()) {
              const nextPlace = (worstPlace + place) % NEXTS.length;
              const turn = (2 * place + worstPlace + statusPlace) % ROW_TURNS;
              const evaluation = turns[turn]?.[statusPlace * NEXTS.length + nextPlace];
              const measured = list[ran % list.length];
              const pair = ran % PAIRS;
              if (evaluation === undefined || measured === undefined) throw new Error("no evaluation or no metrics");
              viewed(levels, pair % BARRIER_STATUSES.length, day[0], evaluation, pair < BARRIER_STATUSES.length ? 0 : 1, measured);
              withNext.add(`${String(place)} ${status} ${String(nextPlace)}`);
              besideWorst.add(`${String(place)} ${status} ${String(worstPlace)}`);
              nextBesideWorst.add(`${status} ${String(nextPlace)} ${String(worstPlace)}`);
              turnWithNext.add(`${status} ${String(turn)} ${String(nextPlace)}`);
              turnBesideWorst.add(`${status} ${String(turn)} ${String(worstPlace)}`);
              pairBesideWorst.add(`${status} ${String(worstPlace)} ${String(pair)}`);
              if (list.length > 1) datedBesideWorst.add(`${status} ${String(worstPlace)} ${String(ran % list.length)}`);
              ran += 1;
              rows += ROWS.length;
            }
          }
        }
      }
      expect([ran, rows]).toEqual([8_200, 12_103_200]);
      expect([withNext.size, besideWorst.size]).toEqual([DAYS.length * LEVELS.length * STATUSES.length * NEXTS.length, DAYS.length * LEVELS.length * STATUSES.length * WORSTS.length]);
      expect([withNext.size, besideWorst.size]).toEqual([6_600, 8_200]);
      // In each status, each of the 33 x 41 pairs of a next event and a worst.
      expect(nextBesideWorst.size).toBe(STATUSES.length * NEXTS.length * WORSTS.length);
      expect(nextBesideWorst.size).toBe(6_765);
      // In each status, each of the 41 worsts with each of the twelve pairs; and each of the 40 that are metrics with each of their eight dates and lists.
      expect([pairBesideWorst.size, datedBesideWorst.size]).toEqual([STATUSES.length * WORSTS.length * PAIRS, STATUSES.length * (WORSTS.length - 1) * 8]);
      expect([pairBesideWorst.size, datedBesideWorst.size]).toEqual([2_460, 1_600]);
      // In each status, each of the fifteen turns of the row list with each next event, and beside each worst.
      expect([turnWithNext.size, turnBesideWorst.size]).toEqual([STATUSES.length * ROW_TURNS * NEXTS.length, STATUSES.length * ROW_TURNS * WORSTS.length]);
      expect([turnWithNext.size, turnBesideWorst.size]).toEqual([2_475, 3_075]);
    },
    LONG,
  );

  // The third cross: an evaluation with no row, in each status with each next event, under each
  // of the ten pairs of levels, on each day. The metrics and the twelve pairs are taken in turn,
  // and each pair meets each status and next event.
  test("every status and next event on an evaluation with no row, under every call level and barrier level, on every day: 6,600 views, each the one written for it", () => {
    const evaluations = evaluatedWith([]);
    const withPair = new Set<number>();
    let ran = 0;
    for (const [dayPlace, day] of DAYS.entries()) {
      const metrics = METRICS[dayPlace] ?? [];
      for (const levels of LEVELS) {
        for (const [evaluationPlace, evaluation] of evaluations.entries()) {
          const measured = metrics[ran % metrics.length];
          const pair = (dayPlace * LEVELS.length + levels.place + evaluationPlace) % PAIRS;
          if (measured === undefined) throw new Error("no metrics");
          viewed(levels, pair % BARRIER_STATUSES.length, day[0], evaluation, pair < BARRIER_STATUSES.length ? 0 : 1, measured);
          withPair.add(pair * evaluations.length + evaluationPlace);
          ran += 1;
        }
      }
    }
    expect(ran).toBe(6_600);
    expect(withPair.size).toBe(PAIRS * evaluations.length);
    expect(withPair.size).toBe(1_980);
  });
});
