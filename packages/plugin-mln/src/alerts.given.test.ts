import { loadTerms, scheduleDateFlags, type NoteView, type RowView, type Terms } from "@keel/core";
import { describe, expect, test, vi } from "vitest";
import { alertView } from "./alerts.ts";
import { evaluateNote, noteMetrics } from "./engine.ts";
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
//
// What is crossed is counted from what alertView was given (PR #93, round 2): after each view is
// compared, the terms and the day the two functions were handed and the results they gave back
// are read, and every tally below is filled from those, never from the loop that chose them. The
// test after the crosses adds the tallies up: every two and every three listed values are met in
// one view.

/** The fields of the terms that a tally reads, copied at a call. A level with no value has null. */
interface Passed {
  callLevel: unknown;
  barrierLevel: unknown;
  barrierStatus: unknown;
}

// The results the two functions give, and the call each one last had with what it gave back.
//
// The terms, the closes and the calendar that the crosses hand to the adapter are frozen through
// (#100 F4): a change to any part of one throws, so an adapter cannot give a call any of them
// changed and put it back afterwards. With each call held to the very terms, closes and calendar
// the adapter got, what a function was passed is what the adapter was given, in every field the
// engine can read.
//
// Each call also copies the fields of the terms that a tally reads (PR #93, round 3, F16), so
// what is counted is what was passed, and `viewed` copies the same fields once more as it hands
// the terms over and holds each call to that copy (#97, F20). On frozen terms the copies cannot
// differ. The controls show those checks on terms of their own that are not frozen; there the
// three copied fields are compared, and no other field of the terms.
const GIVEN = vi.hoisted(() => {
  const passed = (terms: unknown): Passed => {
    const { call, barrier } = terms as Terms;
    return { callLevel: "value" in call.level ? call.level.value : null, barrierLevel: "value" in barrier.level ? barrier.level.value : null, barrierStatus: barrier.level.status };
  };
  const none: Passed = { callLevel: null, barrierLevel: null, barrierStatus: null };
  // The parts of a given result that could still read otherwise later, as a function handed the
  // result over (#100 F3, F8, F9). What a tally reads is read once the adapter has returned, and
  // a part that is frozen by then can have been changed first. So each function goes through
  // the result it gives, every part of it, and keeps each part that is not frozen and plain,
  // with what was found:
  // - it is not frozen;
  // - it is not an ordinary object or list, so a field or a place it does not have of its own
  //   can be read from a prototype made for it, which can change;
  // - it has a field that is not held as a value: a getter can answer otherwise each time.
  // Every own field is gone through, whether or not it is listed when the part is enumerated.
  // A part kept in a view stays kept for that view (#100 F9): one part can be in both results,
  // loose in the first and frozen by the second. A later view that hands it over frozen and
  // plain takes it back. A part found frozen and plain through is not gone through again,
  // since it can no longer change.
  const loose = new WeakMap<object, [view: number, found: string]>();
  const whole = new WeakSet<object>();
  let view = 0;
  const handed = (part: unknown): boolean => {
    if (typeof part !== "object" || part === null || whole.has(part)) return true;
    const fields = Reflect.ownKeys(part).map((name) => Object.getOwnPropertyDescriptor(part, name) as PropertyDescriptor);
    const found = !Object.isFrozen(part)
      ? "was not frozen when it was given"
      : Object.getPrototypeOf(part) !== (Array.isArray(part) ? Array.prototype : Object.prototype)
        ? "was not an ordinary object or list when it was given"
        : fields.some((field) => !("value" in field))
          ? "had a field that is not held as a value when it was given"
          : null;
    if (found !== null) loose.set(part, [view, found]);
    else if (loose.get(part)?.[0] !== view) loose.delete(part);
    let through = !loose.has(part);
    for (const field of fields) if ("value" in field && !handed(field.value)) through = false;
    if (through) whole.add(part);
    return through;
  };
  return {
    passed,
    /** What was found on a part as it was handed over, when it was kept. */
    found: (part: unknown): string | undefined => (typeof part === "object" && part !== null ? loose.get(part)?.[1] : undefined),
    /** A view begins: what the views before it kept no longer holds for a part this one hands over frozen and plain. */
    begin: (): void => void (view += 1),
    handed,
    evaluation: null as unknown,
    metrics: null as unknown,
    evaluateNote: { calls: 0, terms: null as unknown, passed: none, calendar: null as unknown, closes: null as unknown, asOf: null as unknown, gave: null as unknown },
    noteMetrics: { calls: 0, terms: null as unknown, passed: none, closes: null as unknown, asOf: null as unknown, gave: null as unknown },
  };
});

vi.mock("./engine.ts", () => ({
  evaluateNote: (terms: unknown, givenCalendar: unknown, closes: unknown, asOf: unknown) => {
    const gave = GIVEN.evaluation;
    GIVEN.handed(gave);
    GIVEN.evaluateNote = { calls: GIVEN.evaluateNote.calls + 1, terms, passed: GIVEN.passed(terms), calendar: givenCalendar, closes, asOf, gave };
    return gave;
  },
  noteMetrics: (terms: unknown, closes: unknown, asOf: unknown) => {
    const gave = GIVEN.metrics;
    GIVEN.handed(gave);
    GIVEN.noteMetrics = { calls: GIVEN.noteMetrics.calls + 1, terms, passed: GIVEN.passed(terms), closes, asOf, gave };
    return gave;
  },
}));

// Frozen through, like the terms and the closes below (#100 F4).
const cal = frozen(calendar());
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
// Each day a view is taken on, with the trading day before it, for metrics measured before asOf.
const DAYS: Array<[asOf: string, before: string]> = [["2028-01-14", "2028-01-13"], ["2028-03-01", "2028-02-29"], ["2031-02-26", "2031-02-25"], ["2031-03-03", "2031-02-28"]];
const UNVERIFIED = [[], ["barrier.level"], ["call.level", "barrier.level"], ["underlyings.members[0].initial", "call.level", "barrier.level"]];
// The three states of an evaluated result (PR #93, round 2, item G). The engine's listed schedule
// is provisional whenever a term it uses is not primary, and its estimated schedule always is.
// Each state has the unverified paths an evaluation in it lists (#100 F2, F5): none, or one path
// that no list of the metrics' paths holds.
const STATES = [
  { provisional: false, schedule: "listed", unverified: [] },
  { provisional: true, schedule: "listed", unverified: ["dates.maturity"] },
  { provisional: true, schedule: "estimated", unverified: ["dates.maturity"] },
] as const;
const ROW_KINDS = ["call", "final"] as const;
const OUTCOMES: Outcome[] = ["called", "not-called", "final-above-call", "final-at-or-above-barrier", "final-below-barrier", "unknown"];
// No payout, par, and a call's principal with its premium.
const PAYOUTS = [null, 100000, 119125];
// A row's schedule index, the status of its date and its date are three lists of their own
// (PR #93, round 2, item F): no index and nineteen numbers, six statuses and five dates.
const ROW_INDEXES: Array<number | null> = [null, ...Array.from({ length: 19 }, (_, index) => index)];
const DATE_STATUSES = BARRIER_STATUSES;
const ROW_DATES = ["2027-12-01", "2028-01-14", "2028-03-01", "2031-02-26", "2031-03-03"];
// The 600 combinations of the three, and as many turns of the row list: on a turn each row has
// one combination, seven places on from the row before it, and over the turns each row has all.
const COMBINATIONS = ROW_INDEXES.length * DATE_STATUSES.length * ROW_DATES.length;
const ROW_TURNS = COMBINATIONS;
const ROW_STEP = 7;
const NEXT_KINDS = ["call", "final", "observation", "maturity"] as const;
// A next event's date and schedule index when it has one. The date is no day a view is taken on.
const NEXT_DATES = [null, "2028-06-01"];
const NEXT_INDEXES = [null, 7];

interface WorstSpec {
  ticker: string;
  ratio: string;
}
/** A row's four fields that every row list holds at each combination: 1,476 rows. */
interface BaseRow {
  kind: "call" | "final";
  outcome: Outcome;
  payoutCents: number | null;
  worst: WorstSpec | null;
}
interface RowSpec extends BaseRow {
  scheduleIndex: number | null;
  date: string;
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

/** Each kind with each outcome, each payout and each worst. */
const BASE_ROWS: BaseRow[] = ROW_KINDS.flatMap((kind) => OUTCOMES.flatMap((outcome) => PAYOUTS.flatMap((payoutCents) => WORSTS.map((worst) => ({ kind, outcome, payoutCents, worst })))));

/**
 * Every row, on one turn of the 600. The row in place p has the combination of schedule index,
 * date status and date in place (turn + 7p) mod 600: the index goes by that place mod 20, the
 * status by its twenties and the date by its hundred-and-twenties. So over the turns every row
 * has every index with every status on every date, and on any one turn the list holds each of
 * the 600 combinations on some row.
 */
const rowsOn = (turn: number): RowSpec[] =>
  BASE_ROWS.map((row, place) => {
    const at = (turn + ROW_STEP * place) % COMBINATIONS;
    return {
      ...row,
      scheduleIndex: ROW_INDEXES[at % ROW_INDEXES.length] ?? null,
      dateStatus: DATE_STATUSES[Math.floor(at / ROW_INDEXES.length) % DATE_STATUSES.length] ?? "primary",
      date: ROW_DATES[Math.floor(at / (ROW_INDEXES.length * DATE_STATUSES.length))] ?? "",
    };
  });
const ROWS: RowSpec[] = rowsOn(0);

/** No next event, then each kind with and without a date, with and without a schedule index, evidenced and not. */
const NEXTS: NextSpec[] = [
  null,
  ...NEXT_KINDS.flatMap((kind) => NEXT_DATES.flatMap((date) => NEXT_INDEXES.flatMap((scheduleIndex) => [true, false].map((evidenced) => ({ kind, scheduleIndex, date, evidenced }))))),
];

/** The metrics of a day: none, then each worst with each list of unverified paths, dated that day and the trading day before it. */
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

/**
 * Each call level with each barrier level: ten pairs, each with its six terms. The list is frozen
 * through, every part of every terms included, and so are the closes (#100 F4): what the crosses
 * hand to alertView cannot be changed, for a call or for good.
 */
const LEVELS: Levels[] = frozen(
  CALL_LEVELS.flatMap((callLevel, callPlace) =>
    BARRIERS.map(([barrierLevel, barrier], barrierPlace) => ({
      callLevel,
      barrierLevel,
      barrier,
      barrierPlace,
      place: callPlace * BARRIERS.length + barrierPlace,
      terms: BARRIER_STATUSES.map((status) => termsWith(callLevel, barrierLevel, status)),
    })),
  ),
);
const CLOSES: Close[] = frozen(readGolden(GOLDEN).input.closes);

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

/** Whether a value is frozen through: itself and every part of it. */
function through(value: unknown): boolean {
  return typeof value !== "object" || value === null || (Object.isFrozen(value) && Object.values(value).every(through));
}

// The reasons of results that are not evaluated or not measured, as the engine's types have them.
const UNAVAILABLE_REASONS = [{ code: "input-unknown", path: "call.frequency" }, { code: "no-close" }, { code: "as-of-invalid" }] as const;
const UNSUPPORTED_REASONS = [{ code: "barrier-continuous", path: "barrier.observation" }, { code: "accrual-compound", path: "premium.accrual" }] as const;
const UNMEASURED_REASONS = [{ code: "initial-unknown", ticker: "ALFA" }, { code: "no-close" }] as const;

// What every given row holds outside the copied fields: one member, and one reason or none.
const ROW_MEMBERS: Row["members"] = frozen([{ ticker: "ZULU", close: "1.00", sources: ["synthetic"], ratio: "1/7" }]);
const ROW_REASON: Row["reasons"] = frozen([{ code: "close-missing", ticker: "ZULU" }]);
const NO_REASON: Row["reasons"] = frozen([]);
const NO_ROWS: readonly Row[] = frozen([]);

/**
 * The engine's rows for these values, frozen. The fields the view does not copy hold values no
 * copied field has: an index that is not the schedule index, and a member level at another ratio.
 * A row has a reason exactly when its outcome is unknown, as the engine has it.
 */
const givenRows = (rows: readonly RowSpec[]): Row[] =>
  Object.freeze(
    rows.map((row, place) =>
      Object.freeze({
        index: 1000 + place,
        kind: row.kind,
        scheduleIndex: row.scheduleIndex,
        date: row.date,
        dateOrigin: row.kind === "final" ? "final-valuation" : "listed",
        dateStatus: row.dateStatus,
        premiumMonths: 6,
        members: ROW_MEMBERS,
        worst: row.worst === null ? null : Object.freeze({ ticker: row.worst.ticker, ratio: row.worst.ratio }),
        outcome: row.outcome,
        payoutCents: row.payoutCents,
        reasons: row.outcome === "unknown" ? ROW_REASON : NO_REASON,
      }),
    ),
  ) as Row[];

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
 * An evaluated result, as the engine's type has it, in one of the three states. Its own asOf,
 * payout, reasons and unverified paths are values no field of the view has, so a view that took
 * one of them differs. The fields the engine derives follow its rules: a payout once the note is
 * called, fixed or matured and none before; a reason exactly when the status is unknown;
 * provisional exactly when it lists an unverified path.
 */
const givenEvaluated = (status: Status, rows: Row[], next: NextSpec, state: number): EngineResult => {
  const { provisional, schedule } = STATES[state] ?? STATES[0];
  return {
    kind: "evaluated",
    asOf: "2001-01-02",
    calendar: "synthetic",
    schedule,
    status,
    rows,
    next: next === null ? null : { kind: next.kind, scheduleIndex: next.scheduleIndex, date: next.date, evidenced: next.evidenced },
    payoutCents: status === "called" || status === "final-fixed" || status === "matured" ? 123456 : null,
    reasons: status === "unknown" ? [{ code: "date-unknown", index: 3 }] : [],
    unverified: provisional ? ["dates.maturity"] : [],
    provisional,
    assumptions: [{ code: "per-1000-principal" }],
  };
};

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

/** One result to give, with the view written for it. */
interface Case {
  label: string;
  given: EngineResult;
  view: ViewEvaluation;
}
/** One evaluation in each of the three states, in the order of STATES. */
type Cases = [Case, Case, Case];
interface GivenMetrics {
  label: string;
  /** The engine's metrics under each pair of levels of LEVELS, in its order. */
  given: MetricsResult[];
  /** The view's metrics under each barrier of BARRIERS, in its order. */
  views: ViewMetrics[];
}

const nextLabel = (next: NextSpec): string => (next === null ? "no next event" : `next ${next.kind} ${String(next.scheduleIndex)} ${String(next.date)} ${next.evidenced ? "evidenced" : "not evidenced"}`);
const stateLabel = (state: number): string => (state === 0 ? "not provisional" : `provisional on ${STATES[state]?.schedule === "estimated" ? "an estimated" : "a listed"} schedule`);

/** An evaluated result of these given rows in one state, with the view of the same rows. */
const evaluatedCase = (status: Status, given: Row[], view: RowView[], next: NextSpec, state: number): Case => ({
  label: `${status}, ${String(given.length)} rows, ${nextLabel(next)}, ${stateLabel(state)}`,
  given: frozen(givenEvaluated(status, given, next, state)),
  view: viewEvaluated(status, view, next),
});

/** Each status with each next event, on the given rows, each in the three states. */
const evaluatedWith = (rows: readonly RowSpec[], statuses: readonly Status[] = STATUSES, nexts: readonly NextSpec[] = NEXTS): Cases[] => {
  const given = givenRows(rows);
  const view = viewRows(rows);
  return statuses.flatMap((status) => nexts.map((next): Cases => [evaluatedCase(status, given, view, next, 0), evaluatedCase(status, given, view, next, 1), evaluatedCase(status, given, view, next, 2)]));
};

/** The two results that are not evaluated. They have no state. */
const NOT_EVALUATED: Case[] = [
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
    given: LEVELS.map(({ callLevel, barrierLevel }) => frozen(givenMetrics(spec, callLevel, barrierLevel))),
    views: BARRIERS.map(([, barrier]) => viewMetrics(spec, barrier)),
  }));

/** The 321 metrics of each day of DAYS, in its order: none, then for each worst its eight, two dates with four lists of paths. */
const METRICS: GivenMetrics[][] = DAYS.map((day) => metricsWith(metricsOf(day)));

/** The status of the barrier level and the state of the evaluation: eighteen pairs, taken in turn. */
const PAIRS = BARRIER_STATUSES.length * STATES.length;

// ---------------------------------------------------------------------------------------------
// The comparison
// ---------------------------------------------------------------------------------------------

/**
 * Whether a list's own names are its places and its length, and no other. Own names that are
 * places come first, in order, so the length comes right after them exactly when every place is
 * the list's own: an empty place reads what the prototype has there (PR #93, round 3, F17).
 */
function ownPlaces(list: readonly unknown[]): boolean {
  const names = Object.getOwnPropertyNames(list);
  return names.length === list.length + 1 && names[list.length] === "length";
}

/**
 * Whether two values are the same: the same primitive, or lists of the same parts in order, or
 * objects of one prototype with the same own fields and the same value in each. Own fields are
 * of every kind (PR #93, Pass 2 F12): named or keyed by a symbol, listed when the object is
 * enumerated or not. Whether a field holds its value or computes it is not compared.
 */
function same(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  if (Array.isArray(left)) {
    if (!Array.isArray(right) || left.length !== right.length) return false;
    for (let index = 0; index < left.length; index += 1) if (!same(left[index], right[index])) return false;
    if (!ownPlaces(left) || !ownPlaces(right)) return false;
  } else {
    if (Array.isArray(right)) return false;
    const fields = Object.getOwnPropertyNames(left);
    if (fields.length !== Object.getOwnPropertyNames(right).length) return false;
    // A field that is not there reads as undefined, so each is looked for by name too.
    for (const field of fields) if (!Object.hasOwn(right, field) || !same((left as Record<string, unknown>)[field], (right as Record<string, unknown>)[field])) return false;
  }
  // The fields keyed by a symbol, which the names above do not include.
  const symbols = Object.getOwnPropertySymbols(left);
  if (symbols.length !== Object.getOwnPropertySymbols(right).length) return false;
  for (const symbol of symbols) {
    if (!Object.hasOwn(right, symbol) || !same((left as Record<symbol, unknown>)[symbol], (right as Record<symbol, unknown>)[symbol])) return false;
  }
  return Object.getPrototypeOf(left) === Object.getPrototypeOf(right);
}

// The crosses compare some twelve million rows, and `same` reads each field by a name it has
// just looked up. `isView` below gives the same verdict for a view against the one written for
// it, with each part's fields written out, in about half the time. The second test puts every
// changed view through both, and the third puts each through the crosses' own comparison.

type Fields = Record<string, unknown>;
const VIEW_FIELDS = ["asOf", "evaluation", "metrics"];
const EVALUATED_FIELDS = ["kind", "status", "rows", "next"];
const ROW_VIEW_FIELDS = ["kind", "scheduleIndex", "date", "outcome", "worst", "payoutCents"];
const WORST_FIELDS = ["ticker", "ratio"];
const NEXT_FIELDS = ["kind", "scheduleIndex", "date", "evidenced"];
const METRICS_FIELDS = ["kind", "date", "worst", "barrier", "unverified"];
const REASONED_FIELDS = ["kind", "reasons"];

/**
 * Whether a value is a plain object whose own names are these fields and no other, listed when it
 * is enumerated or not, with no field keyed by a symbol. A list is not a plain object. Each name
 * is looked for among the object's own (PR #93, round 3, F17): a field it does not have can still
 * be read, from the prototype, and another name in its place keeps the count.
 */
function holds(value: unknown, fields: readonly string[]): value is Fields {
  if (typeof value !== "object" || value === null) return false;
  const names = Object.getOwnPropertyNames(value);
  if (names.length !== fields.length || Object.getOwnPropertySymbols(value).length !== 0 || Object.getPrototypeOf(value) !== Object.prototype) return false;
  for (let place = 0; place < fields.length; place += 1) if (names[place] !== fields[place] && !names.includes(fields[place] as string)) return false;
  return true;
}

/** Whether a value is a plain list of exactly these parts in order, with no other own field. */
function isList<T>(value: unknown, written: readonly T[], isPart: (part: unknown, written: T) => boolean): boolean {
  if (!Array.isArray(value) || value.length !== written.length) return false;
  for (let place = 0; place < written.length; place += 1) if (!isPart(value[place], written[place] as T)) return false;
  return ownPlaces(value) && Object.getOwnPropertySymbols(value).length === 0 && Object.getPrototypeOf(value) === Array.prototype;
}

const isWorst = (value: unknown, written: { ticker: string; ratio: string } | null): boolean =>
  written === null ? value === null : holds(value, WORST_FIELDS) && value.ticker === written.ticker && value.ratio === written.ratio;

const isRow = (value: unknown, written: RowView): boolean =>
  holds(value, ROW_VIEW_FIELDS) &&
  value.kind === written.kind &&
  value.scheduleIndex === written.scheduleIndex &&
  value.date === written.date &&
  value.outcome === written.outcome &&
  value.payoutCents === written.payoutCents &&
  isWorst(value.worst, written.worst);

function isEvaluation(value: unknown, written: ViewEvaluation): boolean {
  if (written.kind !== "evaluated") return holds(value, REASONED_FIELDS) && value.kind === written.kind && isList(value.reasons, written.reasons, same);
  const { next } = written;
  return (
    holds(value, EVALUATED_FIELDS) &&
    value.kind === "evaluated" &&
    value.status === written.status &&
    isList(value.rows, written.rows, isRow) &&
    (next === null
      ? value.next === null
      : holds(value.next, NEXT_FIELDS) && value.next.kind === next.kind && value.next.scheduleIndex === next.scheduleIndex && value.next.date === next.date && value.next.evidenced === next.evidenced)
  );
}

const isMetrics = (value: unknown, written: ViewMetrics): boolean =>
  written.kind === "metrics"
    ? holds(value, METRICS_FIELDS) && value.kind === "metrics" && value.date === written.date && value.barrier === written.barrier && isWorst(value.worst, written.worst) && isList(value.unverified, written.unverified, Object.is)
    : holds(value, REASONED_FIELDS) && value.kind === written.kind && isList(value.reasons, written.reasons, same);

/** Whether a value is the view written for it: `same`, with the view's fields written out. */
const isView = (value: unknown, written: { asOf: string; evaluation: ViewEvaluation; metrics: ViewMetrics }): boolean =>
  holds(value, VIEW_FIELDS) && value.asOf === written.asOf && isEvaluation(value.evaluation, written.evaluation) && isMetrics(value.metrics, written.metrics);

// ---------------------------------------------------------------------------------------------
// What alertView was given, read back
// ---------------------------------------------------------------------------------------------

/**
 * What alertView was given in the last view that passed the comparison, as places in the lists:
 * read from the levels and the status copied from the terms at the calls, from the day the two
 * functions were handed and from the results they gave back, which are frozen; never from what
 * the caller of `viewed` asked for. The evaluation is a status's place in
 * STATUSES, or 5 for unavailable and 6 for unsupported, which have no next event, state or rows.
 * The metrics' worst is its place in WORSTS; without one there is no date and no list of paths
 * (-1). `metrics` is the place among the day's 321.
 */
const SEEN = { day: 0, call: 0, barrier: 0, barrierStatus: 0, evaluation: 0, next: 0, state: 0, rows: NO_ROWS, worst: 0, date: 0, paths: 0, metrics: 0 };

/** The place of each value of a list, by the value itself: text is not a number, nor nothing a value. */
const places = (list: readonly unknown[]): ReadonlyMap<unknown, number> => new Map(list.map((value, place) => [value, place]));
const CALL_PLACES = places(CALL_LEVELS);
const BARRIER_PLACES = places(BARRIERS.map(([level]) => level));
const BARRIER_STATUS_PLACES = places(BARRIER_STATUSES);
const DAY_PLACES = places(DAYS.map(([asOf]) => asOf));
const STATUS_PLACES = places(STATUSES);
const NOT_EVALUATED_PLACES = places(["unavailable", "unsupported"]);
const NEXT_KIND_PLACES = places(NEXT_KINDS);
const NEXT_DATE_PLACES = places(NEXT_DATES);
const NEXT_INDEX_PLACES = places(NEXT_INDEXES);
const EVIDENCED_PLACES = places([true, false]);
const TICKER_PLACES = places(TICKERS);
const RATIO_PLACES = places(RATIOS);
const NOT_MEASURED_PLACES = places(["unavailable"]);
const NOT_LISTED = places([]);
const ROW_KIND_PLACES = places(ROW_KINDS);
const OUTCOME_PLACES = places(OUTCOMES);
const PAYOUT_PLACES = places(PAYOUTS);
const ROW_INDEX_PLACES = places(ROW_INDEXES);
const DATE_STATUS_PLACES = places(DATE_STATUSES);
const ROW_DATE_PLACES = places(ROW_DATES);

/**
 * The place of a given value in its list. Every tally is filled through this: the value itself is
 * looked up before anything is worked out from it, and one that is not listed stops the test (PR
 * #93, round 3, F15). A map takes -0 for 0, and no list has it.
 */
function placed(list: ReadonlyMap<unknown, number>, value: unknown, what: string): number {
  const place = list.get(value);
  if (place === undefined || Object.is(value, -0)) throw new Error(`alertView was given ${what} that is not a listed one: ${String(value)}`);
  return place;
}

/**
 * Stops the test when a given part could have changed since it was given: it is read after the
 * call. It must be frozen now, and must have been frozen and plain as the function handed it
 * over (#100 F3, F8, F9): a part given loose can be changed and frozen before it is read here,
 * and one that is frozen but not plain can read otherwise without being changed.
 */
function fixed(part: unknown, what: string): void {
  if (!Object.isFrozen(part)) throw new Error(`${what} is not frozen`);
  const found = GIVEN.found(part);
  if (found !== undefined) throw new Error(`${what} ${found}`);
}

/** The place in WORSTS, which has none first, of a worst a result holds. */
function measuredWorst(worst: { ticker: string; ratio: string }): number {
  fixed(worst, "a given worst");
  return 1 + placed(TICKER_PLACES, worst.ticker, "a ticker") * RATIOS.length + placed(RATIO_PLACES, worst.ratio, "a ratio");
}

/** Reads into SEEN what the two functions were handed and what they gave back. */
function see(passed: Passed, asOf: string, evaluation: EngineResult, metrics: MetricsResult): void {
  SEEN.call = placed(CALL_PLACES, passed.callLevel, "a call level");
  SEEN.barrier = placed(BARRIER_PLACES, passed.barrierLevel, "a barrier level");
  SEEN.barrierStatus = placed(BARRIER_STATUS_PLACES, passed.barrierStatus, "a status of the barrier level");
  SEEN.day = placed(DAY_PLACES, asOf, "a day");
  fixed(evaluation, "a given evaluation");
  if (evaluation.kind === "evaluated") {
    const { next } = evaluation;
    SEEN.evaluation = placed(STATUS_PLACES, evaluation.status, "a status");
    // Its place in NEXTS: none, then by kind, date, schedule index and evidenced, in that order.
    fixed(next, "a given next event");
    SEEN.next =
      next === null
        ? 0
        : 1 +
          ((placed(NEXT_KIND_PLACES, next.kind, "a kind of next event") * 2 + placed(NEXT_DATE_PLACES, next.date, "a date of the next event")) * 2 + placed(NEXT_INDEX_PLACES, next.scheduleIndex, "a schedule index of the next event")) * 2 +
          placed(EVIDENCED_PLACES, next.evidenced, "a next event's evidenced");
    // Its place in STATES. An estimated schedule that is not provisional is not a listed state, nor is a result that is provisional with no unverified path.
    SEEN.state = evaluation.provisional ? (evaluation.schedule === "estimated" ? 2 : 1) : 0;
    const state = STATES[SEEN.state];
    // A list of paths is a list before its length is read (#97, F15): text has a length too, and is frozen.
    if (!Array.isArray(evaluation.unverified)) throw new Error("alertView was given an evaluation's list of unverified paths that is not a listed one");
    // The evaluation's own list of paths is read after the call like the other parts (#97, F21).
    fixed(evaluation.unverified, "a given evaluation's list of unverified paths");
    if (state?.schedule !== evaluation.schedule || state.provisional !== evaluation.provisional || evaluation.unverified.length > 0 !== evaluation.provisional) throw new Error("alertView was given an evaluation in a state that is not a listed one");
    // Its paths are the ones listed for the state, path by path, as the metrics' are below (#100
    // F2, F5): a list of the right length can hold an empty place, or a path the metrics list too.
    // Each place is the list's own (#100 F8): an empty one reads what a prototype has there.
    const stated: readonly string[] = state.unverified;
    if (evaluation.unverified.length !== stated.length) throw new Error("alertView was given an evaluation's list of unverified paths that is not a listed one");
    for (let path = 0; path < stated.length; path += 1) if (!Object.hasOwn(evaluation.unverified, path) || evaluation.unverified[path] !== stated[path]) throw new Error("alertView was given an evaluation's list of unverified paths that is not a listed one");
    fixed(evaluation.rows, "a given list of rows");
    SEEN.rows = evaluation.rows;
  } else {
    SEEN.evaluation = STATUSES.length + placed(NOT_EVALUATED_PLACES, evaluation.kind, "a kind of evaluation");
    SEEN.next = 0;
    SEEN.state = 0;
    SEEN.rows = NO_ROWS;
  }
  fixed(metrics, "a given metrics");
  if (metrics.kind === "metrics") {
    if (!Array.isArray(metrics.unverified)) throw new Error("alertView was given a list of unverified paths that is not a listed one");
    fixed(metrics.unverified, "a given list of unverified paths");
    const paths = metrics.unverified.length;
    const listed = UNVERIFIED[paths];
    if (listed === undefined) throw new Error("alertView was given a list of unverified paths that is not a listed one");
    for (let path = 0; path < paths; path += 1) if (!Object.hasOwn(metrics.unverified, path) || metrics.unverified[path] !== listed[path]) throw new Error("alertView was given a list of unverified paths that is not a listed one");
    SEEN.worst = measuredWorst(metrics.worst);
    SEEN.date = metrics.date === asOf ? 0 : metrics.date === DAYS[SEEN.day]?.[1] ? 1 : placed(NOT_LISTED, metrics.date, "a date of the metrics");
    SEEN.paths = paths;
    SEEN.metrics = 1 + (SEEN.worst - 1) * 8 + SEEN.date * 4 + paths;
  } else {
    SEEN.worst = placed(NOT_MEASURED_PLACES, metrics.kind, "a kind of metrics");
    SEEN.date = -1;
    SEEN.paths = -1;
    SEEN.metrics = 0;
  }
}

// The seven fields of a row, in the order a row's place is counted in: its kind, outcome, payout
// and worst give its place among the 1,476; its index, date status and date give the place of
// its combination among the 600.
const ROW_FIELDS = [ROW_KINDS.length, OUTCOMES.length, PAYOUTS.length, WORSTS.length, ROW_INDEXES.length, DATE_STATUSES.length, ROW_DATES.length];
// The ten other fields: the day, the call level, the barrier level, the evaluation's status, the
// next event, the state, the barrier level's status, and the metrics' worst, date and paths.
const OTHER_FIELDS = [DAYS.length, CALL_LEVELS.length, BARRIERS.length, STATUSES.length, NEXTS.length, STATES.length, BARRIER_STATUSES.length, WORSTS.length, 2, UNVERIFIED.length];

/** Where each pair of fields starts in one table of every pair of their values, and the table's size. */
function pairTables(sizes: readonly number[]): { tables: Array<[first: number, second: number, start: number]>; size: number } {
  const tables: Array<[number, number, number]> = [];
  let size = 0;
  for (let first = 0; first < sizes.length; first += 1) {
    for (let second = first + 1; second < sizes.length; second += 1) {
      tables.push([first, second, size]);
      size += (sizes[first] ?? 0) * (sizes[second] ?? 0);
    }
  }
  return { tables, size };
}
const ROW_PAIRS = pairTables(ROW_FIELDS);
const OTHER_PAIRS = pairTables(OTHER_FIELDS);

/**
 * A given row as one number, read from its fields: its place among the 1,476 times 600, plus the
 * place of its combination of schedule index, date status and date among the 600.
 */
function rowCode(row: Row): number {
  fixed(row, "a given row");
  const index = placed(ROW_INDEX_PLACES, row.scheduleIndex, "a schedule index of a row");
  const payout = placed(PAYOUT_PLACES, row.payoutCents, "a payout of a row");
  const worst = row.worst === null ? 0 : measuredWorst(row.worst);
  const base = ((placed(ROW_KIND_PLACES, row.kind, "a kind of row") * OUTCOMES.length + placed(OUTCOME_PLACES, row.outcome, "an outcome")) * PAYOUTS.length + payout) * WORSTS.length + worst;
  const combination = index + ROW_INDEXES.length * (placed(DATE_STATUS_PLACES, row.dateStatus, "a status of a row's date") + DATE_STATUSES.length * placed(ROW_DATE_PLACES, row.date, "a date of a row"));
  return base * COMBINATIONS + combination;
}

/** The place of each of a row's seven fields, from its number. */
function rowFields(code: number, into: Int32Array): Int32Array {
  const base = Math.floor(code / COMBINATIONS);
  const combination = code % COMBINATIONS;
  into[0] = Math.floor(base / 738);
  into[1] = Math.floor(base / 123) % 6;
  into[2] = Math.floor(base / 41) % 3;
  into[3] = base % 41;
  into[4] = combination % 20;
  into[5] = Math.floor(combination / 20) % 6;
  into[6] = Math.floor(combination / 120);
  return into;
}

const FIELDS = new Int32Array(ROW_FIELDS.length);
const OTHERS = new Int32Array(OTHER_FIELDS.length);

/** Marks, in a table of ROW_PAIRS, each pair of values that two fields of this row have. */
function markRowPairs(table: Uint8Array, fields: Int32Array): void {
  for (const [first, second, start] of ROW_PAIRS.tables) table[start + (fields[first] ?? 0) * (ROW_FIELDS[second] ?? 0) + (fields[second] ?? 0)] = 1;
}

/** The places of the ten other fields in the last view, from SEEN. */
function others(): Int32Array {
  OTHERS[0] = SEEN.day;
  OTHERS[1] = SEEN.call;
  OTHERS[2] = SEEN.barrier;
  OTHERS[3] = SEEN.evaluation;
  OTHERS[4] = SEEN.next;
  OTHERS[5] = SEEN.state;
  OTHERS[6] = SEEN.barrierStatus;
  OTHERS[7] = SEEN.worst;
  OTHERS[8] = SEEN.date;
  OTHERS[9] = SEEN.paths;
  return OTHERS;
}

/** Marks with this number, in a table of OTHER_PAIRS, each pair of values that two of the ten other fields have in the last view. */
function markOtherPairs(table: Uint8Array | Uint16Array, mark = 1): void {
  const fields = others();
  for (const [first, second, start] of OTHER_PAIRS.tables) {
    const one = fields[first] ?? -1;
    const other = fields[second] ?? -1;
    if (one >= 0 && other >= 0 && one < (OTHER_FIELDS[first] ?? 0)) table[start + one * (OTHER_FIELDS[second] ?? 0) + other] = mark;
  }
}

interface RowsRead {
  /** Each row's number, in the list's order. */
  codes: Int32Array;
  /** Each row's place among the 1,476 times 120, plus the place of its index and date status among the 120. */
  short: Int32Array;
  /** How many of the 1,476 rows the list holds, each counted once. */
  rows: number;
  /** How many pairs of values of two of a row's seven fields are on one row of the list. */
  pairs: number;
}
const ROWS_READ = new WeakMap<readonly Row[], RowsRead>();

/** A given list of rows, read once: it is frozen, so what it holds does not change. */
function readRows(rows: readonly Row[]): RowsRead {
  let read = ROWS_READ.get(rows);
  if (read === undefined) {
    fixed(rows, "a given list of rows");
    const codes = new Int32Array(rows.length);
    const short = new Int32Array(rows.length);
    const held = new Uint8Array(BASE_ROWS.length);
    const pairs = new Uint8Array(ROW_PAIRS.size);
    for (const [place, row] of rows.entries()) {
      const code = rowCode(row);
      codes[place] = code;
      short[place] = Math.floor(code / COMBINATIONS) * 120 + (code % 120);
      held[Math.floor(code / COMBINATIONS)] = 1;
      markRowPairs(pairs, rowFields(code, FIELDS));
    }
    read = { codes, short, rows: marked(held), pairs: marked(pairs) };
    ROWS_READ.set(rows, read);
  }
  return read;
}

/** Whether two copies of the terms' fields hold the same call level, barrier level and status of the barrier level. */
const agree = (one: Passed, other: Passed): boolean => one.callLevel === other.callLevel && one.barrierLevel === other.barrierLevel && one.barrierStatus === other.barrierStatus;

/** The two checks of the calls against what the adapter was given, by the names `viewed` gives them. */
const ENTERED = ["evaluateNote passed the levels and status the adapter was given", "noteMetrics passed the levels and status the adapter was given"] as const;

/**
 * One call of an adapter on given results: under these levels with the barrier level at the
 * status in this place, on this day, with this evaluation and these metrics. It fails when the
 * view is not the expected one, when either engine function was not called exactly once, when a
 * call did not get the terms, the calendar, the closes and the day that the adapter got, when the
 * terms held another call level, barrier level or status of the barrier level at a call than when
 * the adapter was given them (#97, F20), or when a function gave back another result. When it
 * passes, SEEN holds what was given at the calls, which in those three fields is what the adapter
 * was given. The adapter is alertView. The controls below put others through it: the negative
 * controls must fail, and an adapter that calls the two functions as alertView does must pass.
 */
function viewed(levels: Levels, statusPlace: number, asOf: string, evaluation: Case, metrics: GivenMetrics, adapter: typeof alertView = alertView): void {
  const terms = levels.terms[statusPlace];
  const measured = metrics.given[levels.place];
  const written = metrics.views[levels.barrierPlace];
  if (terms === undefined || measured === undefined || written === undefined) throw new Error("no terms or no metrics");
  const evaluateCalls = GIVEN.evaluateNote.calls;
  const metricsCalls = GIVEN.noteMetrics.calls;
  GIVEN.evaluation = evaluation.given;
  GIVEN.metrics = measured;
  GIVEN.begin();
  // What the terms hold as the adapter is given them. Two calls that agree with each other can
  // both have been passed something else, changed before them and put back after (#97, F20).
  const entered = GIVEN.passed(terms);
  const view = adapter(terms, CLOSES, asOf, cal);
  const expected = { asOf, evaluation: evaluation.view, metrics: written };
  const one = GIVEN.evaluateNote;
  const other = GIVEN.noteMetrics;
  if (
    isView(view, expected) &&
    one.calls === evaluateCalls + 1 &&
    other.calls === metricsCalls + 1 &&
    one.terms === terms &&
    one.calendar === cal &&
    one.closes === CLOSES &&
    one.asOf === asOf &&
    one.gave === evaluation.given &&
    other.terms === terms &&
    other.closes === CLOSES &&
    other.asOf === asOf &&
    other.gave === measured &&
    agree(one.passed, entered) &&
    agree(other.passed, entered)
  ) {
    see(one.passed, one.asOf as string, one.gave as EngineResult, other.gave as MetricsResult);
    return;
  }
  const label = `on ${asOf}, call.level ${String(levels.callLevel)}, barrier.level ${String(levels.barrierLevel)} at ${String(BARRIER_STATUSES[statusPlace])}, ${evaluation.label}, ${metrics.label}`;
  // Which check on the calls failed, by name; when none did, the view is not the expected one.
  const calls: Array<[name: string, holds: boolean]> = [
    ["evaluateNote called once", one.calls === evaluateCalls + 1],
    ["noteMetrics called once", other.calls === metricsCalls + 1],
    ["evaluateNote given the terms", one.terms === terms],
    ["evaluateNote given the calendar", one.calendar === cal],
    ["evaluateNote given the closes", one.closes === CLOSES],
    ["evaluateNote given the day", one.asOf === asOf],
    ["evaluateNote gave the result set for it", one.gave === evaluation.given],
    ["noteMetrics given the terms", other.terms === terms],
    ["noteMetrics given the closes", other.closes === CLOSES],
    ["noteMetrics given the day", other.asOf === asOf],
    ["noteMetrics gave the result set for it", other.gave === measured],
    [ENTERED[0], agree(one.passed, entered)],
    [ENTERED[1], agree(other.passed, entered)],
  ];
  const failing = calls.filter(([, holds]) => !holds).map(([name]) => name);
  if (failing.length > 0) throw new Error(`${label}: not so: ${failing.join("; ")}`);
  expect(view, label).toStrictEqual(expected);
  throw new Error(`${label}: the view is not the expected one`);
}

/** How many places of a tally are marked, or the sum of its marks when they are numbers. */
function marked(tally: Uint8Array | Uint16Array): number {
  let count = 0;
  for (let place = 0; place < tally.length; place += 1) count += tally[place] ?? 0;
  return count;
}

/**
 * The first cross's tallies. Each of the ten other fields, numbered as in OTHER_FIELDS, is read
 * from one of four things a view has: the day and pair of levels (40), the evaluation (165, a
 * status with a next event), the metrics (321, a worst with a date and paths, or none) and the
 * pair taken in turn (18, a state with a status of the barrier level). A tally is the product of
 * three of the four, the third of them with the status alone in the evaluation's place. A full
 * tally holds every combination of values of the fields under its parts.
 */
const FIRST_PARTS = [
  { size: 40, fields: [0, 1, 2] },
  { size: 165, fields: [3, 4] },
  { size: 321, fields: [7, 8, 9] },
  { size: 18, fields: [5, 6] },
  { size: 5, fields: [3] },
];
const FIRST_TALLIES = [
  [0, 1, 2],
  [3, 1, 2],
  [3, 0, 4, 2],
  [3, 0, 1],
];

/** Which crosses ran to their end with every tally full: the test after the crosses adds them up. */
const HELD: Record<string, boolean> = {};

const LONG = 300_000;

// ---------------------------------------------------------------------------------------------
// Changed views, for the controls
// ---------------------------------------------------------------------------------------------

type Part = Record<PropertyKey, unknown>;
type Change = [name: string, change: (view: Part) => void];
type Written = { asOf: string; evaluation: ViewEvaluation; metrics: ViewMetrics };
const rowsOf = (view: Part): Part[] => (view.evaluation as { rows: Part[] }).rows;
const reasonsOf = (part: unknown): unknown[] => (part as { reasons: unknown[] }).reasons;
const unverifiedOf = (view: Part): string[] => (view.metrics as { unverified: string[] }).unverified;

// The view the controls change: a live evaluation of two rows, the first with no worst, with a
// next event and metrics.
const CONTROL_ROWS: RowSpec[] = [
  { kind: "final", scheduleIndex: null, date: "2031-02-26", outcome: "final-below-barrier", worst: null, payoutCents: null, dateStatus: "estimate" },
  { kind: "call", scheduleIndex: 6, date: "2028-03-01", outcome: "not-called", worst: { ticker: "BRVO", ratio: "9499/10000" }, payoutCents: 119125, dateStatus: "document" },
];
const CONTROL_NEXT: NextSpec = { kind: "call", scheduleIndex: 7, date: "2028-06-01", evidenced: true };
const CONTROL_METRICS: MetricsSpec = { date: "2028-01-13", worst: { ticker: "CHRL", ratio: "3/5" }, unverified: ["call.level", "barrier.level"] };

/** Each part of that view: an own field of any kind added to one of them makes another view. */
const PARTS: Array<[name: string, part: (view: Part) => unknown]> = [
  ["the view", (view) => view],
  ["the evaluation", (view) => view.evaluation],
  ["the list of rows", (view) => rowsOf(view)],
  ["a row", (view) => rowsOf(view)[1]],
  ["a row's worst", (view) => (rowsOf(view)[1] as Part).worst],
  ["the next event", (view) => (view.evaluation as Part).next],
  ["the metrics", (view) => view.metrics],
  ["the metrics' worst", (view) => (view.metrics as Part).worst],
  ["the list of unverified paths", (view) => unverifiedOf(view)],
];

/** Each part of that view changed one way: 94 changes. */
const CHANGES: Change[] = [
  ["asOf", (view) => (view.asOf = "2028-01-13")],
  ["a field added to the view", (view) => (view.extra = null)],
  ["the evaluation's kind", (view) => ((view.evaluation as Part).kind = "unavailable")],
  ["the status", (view) => ((view.evaluation as Part).status = "called")],
  ["a field added to the evaluation", (view) => ((view.evaluation as Part).reasons = undefined)],
  ["a row left out", (view) => rowsOf(view).pop()],
  ["a row added", (view) => rowsOf(view).push({ ...rowsOf(view)[0] })],
  ["the rows in another order", (view) => rowsOf(view).reverse()],
  ["the rows as an object", (view) => ((view.evaluation as Part).rows = { ...rowsOf(view) })],
  ["the rows as an object with a list's names", (view) => ((view.evaluation as Part).rows = Object.assign(Object.create(Array.prototype) as object, { ...rowsOf(view), length: 2 }))],
  ["an empty place after the rows", (view) => (rowsOf(view).length = 3)],
  ["an empty place for a row", (view) => delete rowsOf(view)[0]],
  ...["kind", "scheduleIndex", "date", "outcome", "worst", "payoutCents"].flatMap((field): Change[] => [
    [`a row's ${field} changed`, (view) => ((rowsOf(view)[1] as Part)[field] = "another")],
    [`a row's ${field} left out`, (view) => delete (rowsOf(view)[1] as Part)[field]],
  ]),
  ["a row's payout as text", (view) => ((rowsOf(view)[1] as Part).payoutCents = "119125")],
  ["a row's payout under another name, holding nothing", (view) => (delete (rowsOf(view)[1] as Part).payoutCents, ((rowsOf(view)[1] as Part).payout = undefined))],
  ["a row's schedule index gone", (view) => ((rowsOf(view)[1] as Part).scheduleIndex = null)],
  ["a row's payout gone", (view) => ((rowsOf(view)[1] as Part).payoutCents = null)],
  ["a row's worst gone", (view) => ((rowsOf(view)[1] as Part).worst = null)],
  ["a row with no worst given one", (view) => ((rowsOf(view)[0] as Part).worst = { ticker: "BRVO", ratio: "9499/10000" })],
  ["a row with no schedule index given one", (view) => ((rowsOf(view)[0] as Part).scheduleIndex = 0)],
  ["a row with no payout given one", (view) => ((rowsOf(view)[0] as Part).payoutCents = 0)],
  ["a field added to a row", (view) => ((rowsOf(view)[0] as Part).index = 0)],
  ["a row's worst ticker", (view) => (((rowsOf(view)[1] as Part).worst as Part).ticker = "ALFA")],
  ["a row's worst ratio", (view) => (((rowsOf(view)[1] as Part).worst as Part).ratio = "19/20")],
  ["a field added to a row's worst", (view) => (((rowsOf(view)[1] as Part).worst as Part).close = "1.00")],
  ["no next event", (view) => ((view.evaluation as Part).next = null)],
  ...["kind", "scheduleIndex", "date", "evidenced"].flatMap((field): Change[] => [
    [`the next event's ${field} changed`, (view) => (((view.evaluation as Part).next as Part)[field] = "another")],
    [`the next event's ${field} left out`, (view) => delete ((view.evaluation as Part).next as Part)[field]],
  ]),
  ["a field added to the next event", (view) => (((view.evaluation as Part).next as Part).premiumMonths = 6)],
  ["the metrics' kind", (view) => ((view.metrics as Part).kind = "unavailable")],
  ...["date", "worst", "barrier", "unverified"].flatMap((field): Change[] => [
    [`the metrics' ${field} changed`, (view) => ((view.metrics as Part)[field] = "another")],
    [`the metrics' ${field} left out`, (view) => delete (view.metrics as Part)[field]],
  ]),
  ["a field added to the metrics", (view) => ((view.metrics as Part).asOf = "2028-01-14")],
  ["the metrics' worst gone", (view) => ((view.metrics as Part).worst = null)],
  ["the metrics' worst ticker", (view) => (((view.metrics as Part).worst as Part).ticker = "ALFA")],
  ["the metrics' worst ratio", (view) => (((view.metrics as Part).worst as Part).ratio = "19/20")],
  ["a field added to the metrics' worst", (view) => (((view.metrics as Part).worst as Part).close = "1.00")],
  ["an unverified path left out", (view) => unverifiedOf(view).pop()],
  ["an unverified path added", (view) => unverifiedOf(view).push("call.level")],
  ["an unverified path changed", (view) => (unverifiedOf(view)[0] = "barrier.level")],
  ["the unverified paths in another order", (view) => unverifiedOf(view).reverse()],
  ["the unverified paths as an object", (view) => ((view.metrics as Part).unverified = { 0: "call.level", 1: "barrier.level" })],
  ["the unverified paths as an object with a list's names", (view) => ((view.metrics as Part).unverified = Object.assign(Object.create(Array.prototype) as object, { 0: "call.level", 1: "barrier.level", length: 2 }))],
  ["an empty place after the unverified paths", (view) => (unverifiedOf(view).length = 3)],
  // On each part: an own field that is not listed when the part is enumerated (PR #93, Pass 2 F12), one keyed by a symbol, and another prototype, which has a field of its own.
  ...PARTS.flatMap(([name, part]): Change[] => [
    [`a hidden field on ${name}`, (view) => void Object.defineProperty(part(view), "internalMarker", { value: true })],
    [`a field keyed by a symbol on ${name}`, (view) => ((part(view) as Part)[Symbol("marker")] = true)],
    [`another prototype under ${name}`, (view) => void Object.setPrototypeOf(part(view), Object.create(Object.getPrototypeOf(part(view)) as object, { internalMarker: { value: true } }))],
  ]),
];

/** The path to each field and each place of every part of a view. */
const pathsOf = (part: unknown, path: readonly string[] = []): string[][] =>
  typeof part !== "object" || part === null ? [] : Object.keys(part).flatMap((field) => [[...path, field], ...pathsOf((part as Part)[field], [...path, field])]);

/**
 * Takes one field away from its part and puts another own name in its place, with the value now
 * read from the part's prototype (PR #93, round 3, F17): the part has as many own names as
 * before and still reads the same. It returns what it read there, and how to clear the prototype.
 */
function inherit(view: Part, path: readonly string[]): { reads: boolean; clear: () => void } {
  const field = path[path.length - 1] as string;
  const part = path.slice(0, -1).reduce((whole, name) => whole[name] as Part, view);
  const prototype = Object.getPrototypeOf(part) as Part;
  const value = part[field];
  const names = Object.getOwnPropertyNames(part).length;
  delete part[field];
  part.another = value;
  Object.defineProperty(prototype, field, { value, configurable: true, writable: true });
  return { reads: part[field] === value && !Object.hasOwn(part, field) && Object.getOwnPropertyNames(part).length === names, clear: () => void delete prototype[field] };
}

/**
 * Puts each field, or each place of a list, through both comparisons and through `viewed` while
 * it is not the view's own. Each must fail, and not for the calls. It returns how many views each
 * of the two ways compared.
 */
function standIns(ofLists: boolean): [compared: number, viewed: number] {
  const [day] = DAYS;
  const [first] = LEVELS;
  const [measured, none] = metricsWith([CONTROL_METRICS, null]);
  const [unavailable] = NOT_EVALUATED;
  if (day === undefined || first === undefined || measured === undefined || none === undefined || unavailable === undefined) throw new Error("the lists are empty");
  const ran: [number, number] = [0, 0];
  for (const [evaluation, metrics] of [[evaluatedCase("live", givenRows(CONTROL_ROWS), viewRows(CONTROL_ROWS), CONTROL_NEXT, 1), measured], [unavailable, none]] as const) {
    const written = (): Written => structuredClone({ asOf: day[0], evaluation: evaluation.view, metrics: metrics.views[0] as ViewMetrics });
    for (const path of pathsOf(written()).filter((names) => /^\d+$/.test(names[names.length - 1] ?? "") === ofLists)) {
      const changed = written() as unknown as Part;
      const kept = written();
      const before = [same(changed, kept), same(kept, changed), isView(changed, kept)];
      const { reads, clear } = inherit(changed, path);
      let after: boolean[];
      try {
        after = [same(changed, kept), same(kept, changed), isView(changed, kept)];
      } finally {
        clear();
      }
      expect([before, reads, after], path.join(".")).toEqual([[true, true, true], true, [false, false, false]]);
      ran[0] += 1;

      // And alertView with that change made to its view. The view shares the reasons with the given result, which is frozen, so the change is made on a copy.
      const clears: Array<() => void> = [];
      let message = "";
      try {
        viewed(first, 1, day[0], evaluation, metrics, (terms, closes, asOf, givenCalendar) => {
          const view = structuredClone(alertView(terms, closes, asOf, givenCalendar));
          const made = inherit(view as unknown as Part, path);
          clears.push(made.clear);
          if (made.reads) ran[1] += 1;
          return view;
        });
      } catch (error) {
        message = String(error);
      } finally {
        for (const undo of clears) undo();
      }
      expect([message.length > 0, message.includes(": not so: ")], path.join(".")).toEqual([true, false]);
    }
  }
  return ran;
}

/** Each part of a view of an evaluation with no row and no next event, with no metrics, changed one way: 6 changes. */
const CHANGES_BARE: Change[] = [
  ["a next event given", (view) => ((view.evaluation as Part).next = { kind: "call", scheduleIndex: 7, date: "2028-06-01", evidenced: true })],
  ["the next event as nothing at all", (view) => ((view.evaluation as Part).next = undefined)],
  ["the next event left out", (view) => delete (view.evaluation as Part).next],
  ["a row given", (view) => rowsOf(view).push(viewRows(CONTROL_ROWS)[0] as unknown as Part)],
  ["the rows gone", (view) => ((view.evaluation as Part).rows = null)],
  ["metrics given", (view) => (view.metrics = viewMetrics(CONTROL_METRICS, "3/5"))],
];

/** Each part of a view of a result that is not evaluated, with no metrics, changed one way: 21 changes. */
const CHANGES_WITHOUT: Change[] = [
  ["the evaluation's kind", (view) => ((view.evaluation as Part).kind = "unsupported")],
  ["a reason left out", (view) => reasonsOf(view.evaluation).pop()],
  ["a reason added", (view) => reasonsOf(view.evaluation).push({ code: "no-close" })],
  ["the reasons in another order", (view) => reasonsOf(view.evaluation).reverse()],
  ["a reason changed", (view) => (reasonsOf(view.evaluation)[0] = { code: "input-unknown", path: "call.level" })],
  ["a reason without its path", (view) => (reasonsOf(view.evaluation)[0] = { code: "input-unknown" })],
  ["a reason with a field added", (view) => (reasonsOf(view.evaluation)[1] = { code: "no-close", path: "call.level" })],
  ["a reason with a hidden field", (view) => (reasonsOf(view.evaluation)[1] = Object.defineProperty({ code: "no-close" }, "internalMarker", { value: true }))],
  ["a reason with a field keyed by a symbol", (view) => (reasonsOf(view.evaluation)[1] = { code: "no-close", [Symbol("marker")]: true })],
  ["a reason on another prototype", (view) => (reasonsOf(view.evaluation)[1] = Object.assign(Object.create({ internalMarker: true }) as object, { code: "no-close" }))],
  ["another prototype under the list of reasons", (view) => void Object.setPrototypeOf(reasonsOf(view.evaluation), Object.create(Array.prototype))],
  ["a hidden field on the list of reasons", (view) => void Object.defineProperty(reasonsOf(view.evaluation), "internalMarker", { value: true })],
  ["a field keyed by a symbol on the list of reasons", (view) => ((reasonsOf(view.evaluation) as unknown as Part)[Symbol("marker")] = true)],
  ["a field added to the evaluation", (view) => ((view.evaluation as Part).status = "unknown")],
  ["a hidden field on the evaluation", (view) => void Object.defineProperty(view.evaluation, "internalMarker", { value: true })],
  ["the metrics' kind", (view) => ((view.metrics as Part).kind = "metrics")],
  ["a reason of the metrics left out", (view) => reasonsOf(view.metrics).pop()],
  ["the metrics' reasons in another order", (view) => reasonsOf(view.metrics).reverse()],
  ["a reason of the metrics changed", (view) => (reasonsOf(view.metrics)[0] = { code: "initial-unknown", ticker: "BRVO" })],
  ["a field added to the metrics", (view) => ((view.metrics as Part).date = "2028-01-13")],
  ["a hidden field on the list of the metrics' reasons", (view) => void Object.defineProperty(reasonsOf(view.metrics), "internalMarker", { value: true })],
];

describe("AC8: alertView copies given engine results, at every listed value of every field, crossed", () => {
  test("the lists hold what the crosses below are named for, and the terms are the loader's", () => {
    expect([STATUSES.length, CALL_LEVELS.length, BARRIERS.length, BARRIER_STATUSES.length, RATIOS.length, TICKERS.length, DAYS.length, UNVERIFIED.length]).toEqual([5, 5, 2, 6, 10, 4, 4, 4]);
    expect(UNVERIFIED.map((paths) => paths.length)).toEqual([0, 1, 2, 3]);
    // Each day's second date is the trading day before it: the day before, or the Friday before a Monday.
    const dayBefore = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const tradingDayBefore = (day: string): string => {
      let before = dayBefore(day);
      while (scheduleDateFlags(before, cal).length > 0) before = dayBefore(before);
      return before;
    };
    expect(DAYS.map(([asOf]) => tradingDayBefore(asOf))).toEqual(DAYS.map(([, before]) => before));
    expect(DAYS.map(([asOf, before]) => (Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${before}T00:00:00Z`)) / 86_400_000)).toEqual([1, 1, 1, 3]);
    // 41 worsts: none, and each of the four tickers at each of the ten ratios.
    expect([WORSTS.length, new Set(WORSTS.map((worst) => (worst === null ? "none" : `${worst.ticker} ${worst.ratio}`))).size]).toEqual([41, 41]);
    // 1476 rows: two kinds x six outcomes x three payouts x 41 worsts, each one once.
    expect([BASE_ROWS.length, new Set(BASE_ROWS.map((row) => `${row.kind} ${row.outcome} ${String(row.payoutCents)} ${row.worst === null ? "none" : `${row.worst.ticker} ${row.worst.ratio}`}`)).size]).toEqual([1476, 1476]);
    // A row's schedule index, date status and date: 20 x 6 x 5 = 600 combinations, and as many turns.
    expect(ROW_INDEXES).toEqual([null, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect([ROW_INDEXES.length, DATE_STATUSES.length, ROW_DATES.length, new Set(ROW_DATES).size, COMBINATIONS, ROW_TURNS]).toEqual([20, 6, 5, 5, 600, 600]);
    expect([ROW_FIELDS, ROW_PAIRS.size, OTHER_FIELDS, OTHER_PAIRS.size]).toEqual([[2, 6, 3, 41, 20, 6, 5], 2_349, [4, 5, 2, 5, 33, 3, 6, 41, 2, 4], 4_060]);
    // On a turn the 1,476 rows keep their four fields, and every combination is on some row.
    for (const turn of [0, 1, 599]) {
      const rows = rowsOn(turn);
      expect(rows.map(({ kind, outcome, payoutCents, worst }) => ({ kind, outcome, payoutCents, worst }))).toEqual(BASE_ROWS);
      expect(new Set(rows.map((row) => `${String(row.scheduleIndex)} ${row.dateStatus} ${row.date}`)).size).toBe(600);
    }
    // A row's place and its number agree, as the crosses count rows: the row in place p on turn t
    // has number 600p + (t + 7p) mod 600.
    expect(givenRows(rowsOn(11)).map((row) => rowCode(row))).toEqual(BASE_ROWS.map((_, place) => place * 600 + ((11 + 7 * place) % 600)));
    expect([...rowFields(rowCode(givenRows([{ kind: "final", outcome: "unknown", payoutCents: 119125, worst: { ticker: "DLTA", ratio: "5001/5000" }, scheduleIndex: 18, dateStatus: "assumed", date: "2031-03-03" }])[0] as Row), new Int32Array(7))]).toEqual([1, 5, 2, 40, 19, 5, 4]);
    // The engine's fields that follow a copied one: a row has a reason exactly when its outcome is
    // unknown; an evaluation has a payout once it is called, fixed or matured, and a reason exactly
    // when its status is unknown.
    expect(givenRows(ROWS).filter((row) => row.reasons.length > 0 !== (row.outcome === "unknown"))).toEqual([]);
    expect(givenRows(ROWS).filter((row) => row.reasons.length > 0)).toHaveLength(1476 / 6);
    expect(STATUSES.map((status) => givenEvaluated(status, [], null, 0)).map((result) => (result.kind === "evaluated" ? [result.status, result.payoutCents, result.reasons.length] : []))).toEqual([
      ["live", null, 0],
      ["unknown", null, 1],
      ["called", 123456, 0],
      ["final-fixed", 123456, 0],
      ["matured", 123456, 0],
    ]);
    // The three states: a result is provisional exactly when it lists an unverified path, and an
    // estimated schedule is never given without it.
    expect([0, 1, 2].map((state) => givenEvaluated("live", [], null, state)).map((result) => (result.kind === "evaluated" ? [result.provisional, result.unverified.length, result.schedule] : []))).toEqual([
      [false, 0, "listed"],
      [true, 1, "listed"],
      [true, 1, "estimated"],
    ]);
    // The paths an evaluation lists in each state, written out (#100 F2, F5): what is given holds
    // exactly them, and none is a path the metrics list, so a view that took one differs.
    expect(STATES.map((state) => state.unverified)).toEqual([[], ["dates.maturity"], ["dates.maturity"]]);
    expect([0, 1, 2].map((state) => givenEvaluated("live", [], null, state)).map((result) => (result.kind === "evaluated" ? result.unverified : null))).toEqual(STATES.map((state) => state.unverified));
    expect(STATES.flatMap((state) => state.unverified).filter((path) => UNVERIFIED.flat().includes(path))).toEqual([]);
    // Every given result is frozen through, so one read once is the one compared each time.
    expect(Object.isFrozen(givenRows(ROWS)) && givenRows(ROWS).every((row) => Object.isFrozen(row) && Object.isFrozen(row.worst) && Object.isFrozen(row.members) && Object.isFrozen(row.reasons))).toBe(true);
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
    // What the crosses hand to alertView is frozen through (#100 F4): the ten pairs with all
    // sixty terms, the closes and the calendar. A copy is not, nor is one frozen only on top or
    // with one inner part left loose, so the check can fail.
    expect([through(LEVELS), through(CLOSES), through(cal), CLOSES.length, cal.closures.length > 0]).toEqual([true, true, true, 232, true]);
    const [someTerms] = LEVELS[0]?.terms ?? [];
    if (someTerms === undefined) throw new Error("the lists are empty");
    const onTop = Object.freeze(structuredClone(someTerms));
    const butOne = Object.freeze({ ...someTerms, barrier: Object.freeze({ ...someTerms.barrier, level: { ...someTerms.barrier.level } }) });
    expect([through(someTerms), through(structuredClone(someTerms)), [Object.isFrozen(onTop), through(onTop)], [Object.isFrozen(butOne), Object.isFrozen(butOne.barrier), through(butOne)], through(Object.freeze([...CLOSES, {}]))]).toEqual([true, false, [true, false], [true, true, false], false]);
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

  test("the comparison can fail: a view with a field changed, added, hidden or left out, a list longer, shorter or in another order, or a part on another prototype, is not the same", () => {
    const [day] = DAYS;
    const [first] = LEVELS;
    const [terms] = first?.terms ?? [];
    if (day === undefined || first === undefined || terms === undefined) throw new Error("the lists are empty");
    expect(CONTROL_METRICS?.date).toBe(day[1]);
    const written = (): Written => ({ asOf: day[0], evaluation: viewEvaluated("live", viewRows(CONTROL_ROWS), CONTROL_NEXT), metrics: viewMetrics(CONTROL_METRICS, "3/5") });
    const bare = (): Written => ({ asOf: day[0], evaluation: viewEvaluated("unknown", [], null), metrics: viewMetrics(null, "3/5") });
    const without = (): Written => ({ asOf: day[0], evaluation: { kind: "unavailable", reasons: UNAVAILABLE_REASONS.map((reason) => ({ ...reason })) }, metrics: viewMetrics(null, "3/5") });
    GIVEN.evaluation = frozen(givenEvaluated("live", givenRows(CONTROL_ROWS), CONTROL_NEXT, 1));
    GIVEN.metrics = frozen(givenMetrics(CONTROL_METRICS, first.callLevel, first.barrierLevel));
    const view = alertView(terms, CLOSES, day[0], cal);
    expect([same(view, written()), isView(view, written())]).toEqual([true, true]);
    // The fields of each part in another order are the same fields.
    const turned = (part: unknown): unknown => (Array.isArray(part) ? part.map(turned) : typeof part === "object" && part !== null ? Object.fromEntries(Object.entries(part).reverse().map(([field, value]) => [field, turned(value)])) : part);
    expect([Object.keys(turned(written()) as Part), same(turned(written()), written()), isView(turned(written()), written())]).toEqual([["metrics", "evaluation", "asOf"], true, true]);
    // Each changed view is not the same as the one written, either way round, by `same` and by `isView`.
    expect([CHANGES.length, CHANGES_BARE.length, CHANGES_WITHOUT.length]).toEqual([94, 6, 21]);
    for (const changes of [CHANGES, CHANGES_BARE, CHANGES_WITHOUT]) expect(new Set(changes.map(([name]) => name)).size).toBe(changes.length);
    for (const [changes, fresh] of [[CHANGES, written], [CHANGES_BARE, bare], [CHANGES_WITHOUT, without]] as const) {
      expect([same(fresh(), fresh()), isView(fresh(), fresh())]).toEqual([true, true]);
      for (const [name, change] of changes) {
        const changed: Part = { ...fresh() };
        change(changed);
        expect([same(changed, fresh()), same(fresh(), changed), isView(changed, fresh())], name).toEqual([false, false, false]);
      }
    }
  });

  // The control of the crosses' own comparison (PR #93, Pass 2 F13). Every cross below compares
  // through `viewed`. Here `viewed` is given an adapter that is alertView with one part of its
  // view changed, or one that calls the engine's two functions another way, and must fail each
  // time; and after a view that passes, SEEN holds what was given.
  test("a wrong view does not pass the crosses' comparison: alertView with each part of its view changed, or an adapter that calls the engine another way, fails it", () => {
    const [day, otherDay] = DAYS;
    const [first] = LEVELS;
    if (day === undefined || otherDay === undefined || first === undefined) throw new Error("the lists are empty");
    const evaluation = evaluatedCase("live", givenRows(CONTROL_ROWS), viewRows(CONTROL_ROWS), CONTROL_NEXT, 1);
    const bare = evaluatedCase("unknown", givenRows([]), [], null, 2);
    const [measured, none] = metricsWith([CONTROL_METRICS, null]);
    const [unavailable] = NOT_EVALUATED;
    if (measured === undefined || none === undefined || unavailable === undefined) throw new Error("no metrics or no evaluation");

    // Unchanged, each passes, and what was given is read back.
    viewed(first, 1, day[0], evaluation, measured);
    expect({ ...SEEN, rows: SEEN.rows.length }).toEqual({ day: 0, call: 0, barrier: 0, barrierStatus: 1, evaluation: 0, next: 1 + 6, state: 1, rows: 2, worst: 1 + 2 * 10 + 1, date: 1, paths: 2, metrics: 1 + 21 * 8 + 4 + 2 });
    expect(SEEN.rows.map((row) => [...rowFields(rowCode(row), new Int32Array(7))])).toEqual([[1, 4, 0, 0, 0, 4, 3], [0, 1, 2, 1 + 10 + 2, 7, 1, 2]]);
    viewed(first, 0, otherDay[0], bare, none);
    expect({ ...SEEN, rows: SEEN.rows.length }).toEqual({ day: 1, call: 0, barrier: 0, barrierStatus: 0, evaluation: 1, next: 0, state: 2, rows: 0, worst: 0, date: -1, paths: -1, metrics: 0 });
    viewed(first, 5, otherDay[0], unavailable, none);
    expect({ ...SEEN, rows: SEEN.rows.length }).toEqual({ day: 1, call: 0, barrier: 0, barrierStatus: 5, evaluation: 5, next: 0, state: 0, rows: 0, worst: 0, date: -1, paths: -1, metrics: 0 });

    // Each part of the view changed. Each change is made, so what fails is the comparison after it.
    let changed = 0;
    const changing =
      (change: (view: Part) => void): typeof alertView =>
      (terms, closes, asOf, givenCalendar) => {
        const view = alertView(terms, closes, asOf, givenCalendar);
        change(view as unknown as Part);
        changed += 1;
        return view;
      };
    const notOnTheCalls = /^(?![^]*: not so: )/;
    for (const [name, change] of CHANGES) expect(() => viewed(first, 1, day[0], evaluation, measured, changing(change)), name).toThrow(notOnTheCalls);
    for (const [name, change] of CHANGES_BARE) expect(() => viewed(first, 0, otherDay[0], bare, none, changing(change)), name).toThrow(notOnTheCalls);
    for (const [name, change] of CHANGES_WITHOUT) expect(() => viewed(first, 5, otherDay[0], unavailable, none, changing(change)), name).toThrow(notOnTheCalls);
    expect(changed).toBe(94 + 6 + 21);
    // Each call made another way. These adapters call the two functions themselves and give the
    // view written for the results, so only the checks on the calls can fail them: one check
    // each, which `viewed` names, and two for a change of the terms that lasts for both calls.
    const written = { asOf: day[0], evaluation: evaluation.view, metrics: measured.views[0] as ViewMetrics };
    const other = { terms: { ...(first.terms[1] as Terms) }, closes: [...CLOSES], calendar: { ...cal }, asOf: otherDay[0] };
    const calling =
      (call: (terms: Terms, closes: readonly Close[], asOf: string, givenCalendar: typeof cal) => void): typeof alertView =>
      (terms, closes, asOf, givenCalendar) => {
        call(terms, closes, asOf, givenCalendar);
        return { asOf: written.asOf, evaluation: written.evaluation, metrics: written.metrics };
      };
    const asGiven = calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf)]);
    viewed(first, 1, day[0], evaluation, measured, asGiven);
    const calls: Array<[name: string, check: string, adapter: typeof alertView]> = [
      ["evaluateNote not called", "evaluateNote called once", calling((terms, closes, asOf) => void noteMetrics(terms, closes, asOf))],
      ["noteMetrics not called", "noteMetrics called once", calling((terms, closes, asOf, givenCalendar) => void evaluateNote(terms, givenCalendar, closes, asOf))],
      ["evaluateNote called twice", "evaluateNote called once", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, asOf), evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf)])],
      ["noteMetrics called twice", "noteMetrics called once", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf), noteMetrics(terms, closes, asOf)])],
      ["evaluateNote given a copy of the terms", "evaluateNote given the terms", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(other.terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf)])],
      ["evaluateNote given a copy of the calendar", "evaluateNote given the calendar", calling((terms, closes, asOf) => void [evaluateNote(terms, other.calendar, closes, asOf), noteMetrics(terms, closes, asOf)])],
      ["evaluateNote given a copy of the closes", "evaluateNote given the closes", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, other.closes, asOf), noteMetrics(terms, closes, asOf)])],
      ["evaluateNote given another day", "evaluateNote given the day", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, other.asOf), noteMetrics(terms, closes, asOf)])],
      ["noteMetrics given a copy of the terms", "noteMetrics given the terms", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(other.terms, closes, asOf)])],
      ["noteMetrics given a copy of the closes", "noteMetrics given the closes", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, other.closes, asOf)])],
      ["noteMetrics given another day", "noteMetrics given the day", calling((terms, closes, asOf, givenCalendar) => void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, other.asOf)])],
      [
        "evaluateNote giving back another result",
        "evaluateNote gave the result set for it",
        calling((terms, closes, asOf, givenCalendar) => {
          GIVEN.evaluation = frozen(givenEvaluated("live", givenRows(CONTROL_ROWS), CONTROL_NEXT, 1));
          void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf)];
        }),
      ],
      [
        "noteMetrics giving back another result",
        "noteMetrics gave the result set for it",
        calling((terms, closes, asOf, givenCalendar) => {
          GIVEN.metrics = frozen(givenMetrics(CONTROL_METRICS, first.callLevel, first.barrierLevel));
          void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf)];
        }),
      ],
    ];
    // The terms changed around the calls (PR #93, round 3, F16; #97, F20). Each call is held to
    // what the terms had when the adapter was given them. So a change for the length of one call
    // fails on that call's check; the same change for the length of both, which leaves the two
    // calls agreeing with each other, fails on both checks; and a change made once both calls
    // are done passes, with the tallies reading what was passed at the calls and not what the
    // terms hold once the adapter has returned.
    //
    // The crosses' terms are frozen through and cannot be changed at all (#100 F4). So the
    // controls that change terms run on terms of their own, loaded again for the same levels and
    // statuses and left as the loader gives them: each still fails on the check it names.
    const unfrozen = (levels: Levels): Levels => ({ ...levels, terms: BARRIER_STATUSES.map((status) => termsWith(levels.callLevel, levels.barrierLevel, status)) });
    const own = unfrozen(first);
    expect([own.terms, own.terms.map((terms) => [Object.isFrozen(terms), Object.isFrozen(terms.barrier.level), Object.isFrozen(terms.call.level)].includes(true)), first.terms.every(through)]).toEqual([first.terms, [false, false, false, false, false, false], true]);
    const shifted: Array<[name: string, check: string, adapter: typeof alertView]> = [];
    const shifting = (terms: Terms): Array<[name: string, part: Part, field: string, value: unknown]> => [
      ["the status of the barrier level", terms.barrier.level as unknown as Part, "status", "document"],
      ["the barrier level", terms.barrier.level as unknown as Part, "value", 7000],
      ["the call level", terms.call.level as unknown as Part, "value", 10002],
    ];
    const changedFor = (part: Part, field: string, value: unknown, run: () => void): void => {
      const kept = part[field];
      part[field] = value;
      try {
        run();
      } finally {
        part[field] = kept;
      }
    };
    // What is counted is what was passed, not what `viewed` was asked for (PR #93, round 3, F16;
    // #97, F20). The changes for both calls showed it while they passed, and now they fail. So
    // here the terms themselves are another pair's: asked for call level 9000 and barrier level
    // 6000 at a document's status, `viewed` hands alertView the terms of 10000 and 7000 at an
    // estimate. alertView passes on what it was given, the view passes, and the tallies read
    // the levels and the status of those terms.
    const [, , , , , elsewhere] = LEVELS;
    if (elsewhere === undefined) throw new Error("the lists are empty");
    const mislabelled: Levels = { ...elsewhere, callLevel: first.callLevel, barrierLevel: first.barrierLevel, terms: elsewhere.terms.slice(3) };
    expect([mislabelled.callLevel, mislabelled.barrierLevel, BARRIER_STATUSES[1], GIVEN.passed(mislabelled.terms[1])]).toEqual([9000, 6000, "document", { callLevel: 10000, barrierLevel: 7000, barrierStatus: "estimate" }]);
    viewed(mislabelled, 1, day[0], evaluation, measured);
    expect(SEEN).toMatchObject({ day: 0, call: 2, barrier: 1, barrierStatus: 4 });
    // That case keeps the other pair's two places, since its metrics are measured and the view
    // of them holds the barrier: a tally counting by a place asked for read the same there
    // (#100 F1). With no metrics the view holds no barrier, so every value asked for can be the
    // first pair's: its levels, its place among the ten and its barrier's place, with the same
    // terms of 10000 and 7000 at an estimate. The tallies still read those terms.
    expect([first.place, first.barrierPlace, GIVEN.passed(elsewhere.terms[4])]).toEqual([0, 0, { callLevel: 10000, barrierLevel: 7000, barrierStatus: "estimate" }]);
    viewed({ ...first, terms: elsewhere.terms.slice(3) }, 1, day[0], evaluation, none);
    expect(SEEN).toMatchObject({ day: 0, call: 2, barrier: 1, barrierStatus: 4 });
    // With measured metrics the view holds the barrier, and alertView takes it from the terms it
    // is handed. So where the barrier asked for is not the terms' own, the view that `viewed`
    // expects in the place asked for has to be the one written for the terms' barrier (#100 F7):
    // these are the measured metrics with that view in both places. alertView gives that view,
    // and not the one written for the barrier asked for, and the tallies read the terms. Here it
    // is at each barrier: asked for 9000 and 6000 with the terms of 10000 and 7000, and asked for
    // 10000 and 7000 with the terms of 9000 and 6000, each with the places asked for as well.
    const under = (held: Levels, metrics: GivenMetrics): GivenMetrics => ({ ...metrics, views: BARRIERS.map(() => metrics.views[held.barrierPlace] as ViewMetrics) });
    expect([under(elsewhere, measured).views.map((view) => (view as { barrier?: string }).barrier), under(first, measured).views.map((view) => (view as { barrier?: string }).barrier)]).toEqual([["7/10", "7/10"], ["3/5", "3/5"]]);
    expect(() => viewed({ ...first, terms: elsewhere.terms.slice(3) }, 1, day[0], evaluation, measured)).toThrow(notOnTheCalls);
    viewed({ ...first, terms: elsewhere.terms.slice(3) }, 1, day[0], evaluation, under(elsewhere, measured));
    expect(SEEN).toMatchObject({ day: 0, call: 2, barrier: 1, barrierStatus: 4, worst: 1 + 2 * 10 + 1 });
    expect([elsewhere.place, elsewhere.barrierPlace, GIVEN.passed(first.terms[4])]).toEqual([5, 1, { callLevel: 9000, barrierLevel: 6000, barrierStatus: "estimate" }]);
    expect(() => viewed({ ...elsewhere, terms: first.terms }, 4, day[0], evaluation, measured)).toThrow(notOnTheCalls);
    viewed({ ...elsewhere, terms: first.terms }, 4, day[0], evaluation, under(first, measured));
    expect(SEEN).toMatchObject({ day: 0, call: 0, barrier: 0, barrierStatus: 4, worst: 1 + 2 * 10 + 1 });
    // And so for every value asked for against every terms handed over: each of the sixty terms
    // under each of the ten pairs of levels and each of the six statuses asked for, with no
    // metrics and with measured ones, whether or not the barrier asked for is the terms' own.
    // Each time the tallies hold the levels and the status that the terms have, whichever call
    // level, barrier level, status, place or barrier's place `viewed` was asked for. A tally can
    // count by a value asked for only while something else holds, as #100 F7's does only while
    // the metrics are measured. So all of that runs on each day, with an evaluation in each of
    // the three states, an unavailable one and an unsupported one: twenty times, on the day of
    // each with that day's measured metrics. The first of the twenty is the control's own day
    // and evaluation, with the metrics it had.
    const settled = evaluatedCase("matured", givenRows([]), [], null, 0);
    const kinds = [evaluation, bare, settled, ...NOT_EVALUATED];
    expect(kinds.map((kind) => (kind.given.kind === "evaluated" ? `${kind.given.status} ${String(STATES.findIndex((state) => state.schedule === (kind.given as { schedule: string }).schedule && state.provisional === (kind.given as { provisional: boolean }).provisional))}` : kind.given.kind))).toEqual(["live 1", "unknown 2", "matured 0", "unavailable", "unsupported"]);
    let relabelled = 0;
    let apart = 0;
    for (const [dayPlace, [asOf, before]] of DAYS.entries()) {
      const measuredThen: GivenMetrics | undefined = dayPlace === 0 ? measured : metricsWith([{ ...(CONTROL_METRICS as NonNullable<MetricsSpec>), date: before }])[0];
      if (measuredThen === undefined) throw new Error("no metrics");
      const measuredUnder: GivenMetrics[] = LEVELS.slice(0, BARRIERS.length).map((held) => under(held, measuredThen));
      for (const kind of kinds) {
        for (const asked of LEVELS) {
          for (const askedStatus of BARRIER_STATUSES.keys()) {
            for (const held of LEVELS) {
              for (const terms of held.terms) {
                const labelled: Levels = { ...asked, terms: BARRIER_STATUSES.map(() => terms) };
                const { callLevel, barrierLevel, barrierStatus } = GIVEN.passed(terms);
                const both: GivenMetrics[] = [none, asked.barrierPlace === held.barrierPlace ? measuredThen : (measuredUnder[held.barrierPlace] as GivenMetrics)];
                for (const metrics of both) {
                  viewed(labelled, askedStatus, asOf, kind, metrics);
                  expect([SEEN.day, CALL_LEVELS[SEEN.call], BARRIERS[SEEN.barrier]?.[0], BARRIER_STATUSES[SEEN.barrierStatus], SEEN.metrics > 0]).toEqual([dayPlace, callLevel, barrierLevel, barrierStatus, metrics !== none]);
                  relabelled += 1;
                  if (metrics !== none && asked.barrierPlace !== held.barrierPlace) apart += 1;
                }
              }
            }
          }
        }
      }
    }
    // Of each twentieth, 3,600 views have no metrics and 3,600 have measured ones; 1,800 of the
    // measured ones are the views with the barrier asked for apart from the terms' own.
    expect([relabelled, apart]).toEqual([(3_600 + 3_600) * 20, 1_800 * 20]);
    // A tally can also count by a value asked for only while one other field of the view holds
    // one of its values (#100 F7): the twenty above have three of the five statuses, two next
    // events, two lists of rows and one written metrics for a day. So every listed value of every
    // other field is put in a view whose values asked for are not the terms' own. There are
    // forty-one turns, as many as the longest list has values. On turn t the evaluation has the
    // status, the next event and the state in place t of their lists, each list gone round as
    // often as it takes, and one row with each of its seven fields in place t of its list. The
    // measured metrics have the worst, the date and the paths in place t of theirs, and the day
    // is the one in place t. On each turn each of the sixty askings, a pair of levels with a
    // status, goes with the terms of the pair three places on at the status one place on: neither
    // level asked for is the terms' own, nor the status, the place or the barrier's place. Each
    // runs with no metrics and with the measured ones, under the terms' barrier as above, and
    // each time the tallies hold the levels and the status that the terms have. This is one
    // other field at one value: two or more of them at once are met only as the turns pair them.
    const round = <T>(list: readonly T[], place: number): T => list[place % list.length] as T;
    const metIn: Record<string, Set<number>> = {};
    const meet = (field: string, place: number): void => void (metIn[field] ??= new Set()).add(place);
    const rowPlaces = new Int32Array(ROW_FIELDS.length);
    let turned = 0;
    let theirOwn = 0;
    for (let turn = 0; turn < WORSTS.length; turn += 1) {
      const dayPlace = turn % DAYS.length;
      const [asOf, before] = DAYS[dayPlace] as [string, string];
      const rows: RowSpec[] = [{ kind: round(ROW_KINDS, turn), outcome: round(OUTCOMES, turn), payoutCents: round(PAYOUTS, turn), worst: round(WORSTS, turn), scheduleIndex: round(ROW_INDEXES, turn), dateStatus: round(DATE_STATUSES, turn), date: round(ROW_DATES, turn) }];
      const inTurn = evaluatedCase(round(STATUSES, turn), givenRows(rows), viewRows(rows), round(NEXTS, turn), turn % STATES.length);
      const [measuredInTurn] = metricsWith([{ date: round([asOf, before], turn), worst: round(WORSTS.slice(1), turn) as WorstSpec, unverified: round(UNVERIFIED, turn) }]);
      if (measuredInTurn === undefined) throw new Error("no metrics");
      for (const asked of LEVELS) {
        const held = round(LEVELS, asked.place + 3);
        for (const askedStatus of BARRIER_STATUSES.keys()) {
          const terms = round(held.terms, askedStatus + 1);
          const labelled: Levels = { ...asked, terms: BARRIER_STATUSES.map(() => terms) };
          const { callLevel, barrierLevel, barrierStatus } = GIVEN.passed(terms);
          if (callLevel === asked.callLevel || barrierLevel === asked.barrierLevel || barrierStatus === BARRIER_STATUSES[askedStatus] || held.place === asked.place || held.barrierPlace === asked.barrierPlace) theirOwn += 1;
          const both: GivenMetrics[] = [none, under(held, measuredInTurn)];
          for (const metrics of both) {
            viewed(labelled, askedStatus, asOf, inTurn, metrics);
            expect([SEEN.day, CALL_LEVELS[SEEN.call], BARRIERS[SEEN.barrier]?.[0], BARRIER_STATUSES[SEEN.barrierStatus], SEEN.metrics > 0]).toEqual([dayPlace, callLevel, barrierLevel, barrierStatus, metrics !== none]);
            turned += 1;
            // What each view held, as places in the lists, read from what was given.
            rowFields(rowCode(SEEN.rows[0] as Row), rowPlaces);
            for (const [field, place] of [SEEN.day, SEEN.evaluation, SEEN.next, SEEN.state, ...rowPlaces].entries()) meet(["day", "status", "next event", "state", "row kind", "row outcome", "row payout", "row worst", "row index", "row date status", "row date"][field] as string, place);
            if (metrics !== none) for (const [field, place] of [SEEN.worst, SEEN.date, SEEN.paths].entries()) meet(["worst", "date", "paths"][field] as string, place);
          }
        }
      }
    }
    // Forty-one turns of sixty askings, each with no metrics and with measured ones; no asking met
    // a value of its own in the terms; and every value of each of the fourteen lists was in a view.
    expect([turned, theirOwn]).toEqual([41 * 60 * 2, 0]);
    expect(Object.fromEntries(Object.entries(metIn).map(([field, met]) => [field, met.size]))).toEqual({ day: 4, status: 5, "next event": 33, state: 3, "row kind": 2, "row outcome": 6, "row payout": 3, "row worst": 41, "row index": 20, "row date status": 6, "row date": 5, worst: 40, date: 2, paths: 4 });
    const asAsked = { day: 0, call: 0, barrier: 0, barrierStatus: 2 };
    viewed(first, 2, day[0], evaluation, measured, asGiven);
    expect(SEEN).toMatchObject(asAsked);
    for (const [name, part, field, value] of shifting(own.terms[2] as Terms)) {
      // After both calls, and still so when `viewed` reads what was given: it passes, as asked.
      const kept = part[field];
      try {
        viewed(own, 2, day[0], evaluation, measured, (terms, closes, asOf, givenCalendar) => {
          const view = asGiven(terms, closes, asOf, givenCalendar);
          part[field] = value;
          return view;
        });
        expect([part[field], { ...SEEN }], name).toMatchObject([value, asAsked]);
      } finally {
        part[field] = kept;
      }
      // For one call, or for both. The status is a document's on the terms these run on, so it is changed to an advisor's.
      const during = (terms: Terms, run: () => void): void => {
        const [, shifted] = shifting(terms).find(([other]) => other === name) ?? [];
        changedFor(shifted as Part, field, value === "document" ? "advisor" : value, run);
      };
      shifted.push([
        `${name} changed for the first call`,
        ENTERED[0],
        calling((terms, closes, asOf, givenCalendar) => {
          during(terms, () => void evaluateNote(terms, givenCalendar, closes, asOf));
          noteMetrics(terms, closes, asOf);
        }),
      ]);
      shifted.push([
        `${name} changed for the second call`,
        ENTERED[1],
        calling((terms, closes, asOf, givenCalendar) => {
          evaluateNote(terms, givenCalendar, closes, asOf);
          during(terms, () => void noteMetrics(terms, closes, asOf));
        }),
      ]);
      shifted.push([`${name} changed for both calls`, ENTERED.join("; "), calling((terms, closes, asOf, givenCalendar) => during(terms, () => void [evaluateNote(terms, givenCalendar, closes, asOf), noteMetrics(terms, closes, asOf)]))]);
    }
    // alertView itself, with the barrier level's status another while it runs and put back before
    // it returns (#97, F20): an advisor's as a document's; and under barrier level 7000 on
    // 2028-01-14 a primary one as a user's and a user's as a primary one, which the real engine
    // answers differently. The view is the expected one and the two calls agree with each other,
    // but neither was passed the status the adapter was given, and the terms end as they began.
    const [, sevenThousand] = LEVELS;
    if (sevenThousand === undefined) throw new Error("the lists are empty");
    expect([sevenThousand.barrierLevel, day[0]]).toEqual([7000, "2028-01-14"]);
    const ownSevenThousand = unfrozen(sevenThousand);
    const swaps: Array<[levels: Levels, statusPlace: number, status: BarrierStatus]> = [[own, 2, "document"], [ownSevenThousand, 0, "user"], [ownSevenThousand, 3, "primary"]];
    for (const [levels, statusPlace, status] of swaps) {
      const swapping: typeof alertView = (terms, closes, asOf, givenCalendar) => {
        let view: ReturnType<typeof alertView> | undefined;
        changedFor(terms.barrier.level as unknown as Part, "status", status, () => (view = alertView(terms, closes, asOf, givenCalendar)));
        return view as ReturnType<typeof alertView>;
      };
      expect(() => viewed(levels, statusPlace, day[0], evaluation, measured, swapping), status).toThrow(new RegExp(`: not so: ${ENTERED.join("; ")}$`));
      expect([GIVEN.evaluateNote.passed.barrierStatus, GIVEN.noteMetrics.passed.barrierStatus, levels.terms[statusPlace]?.barrier.level.status], status).toEqual([status, status, BARRIER_STATUSES[statusPlace]]);
    }
    // The thirteen calls made another way run on the crosses' frozen terms, as before; the nine
    // changes of the terms around the calls run on the terms that are not frozen.
    expect([calls.length, shifted.length]).toEqual([13, 3 + 6]);
    let failed = 0;
    for (const [levels, adapters] of [[first, calls], [own, shifted]] as const) {
      viewed(levels, 1, day[0], evaluation, measured, asGiven);
      for (const [name, check, adapter] of adapters) {
        // It fails on the one check named, or on the two when the change is for both calls, and on no other.
        expect(() => viewed(levels, 1, day[0], evaluation, measured, adapter), name).toThrow(new RegExp(`: not so: ${check}$`));
        failed += 1;
        // And between them the adapter that calls as alertView does still passes.
        viewed(levels, 1, day[0], evaluation, measured, asGiven);
      }
    }
    expect(failed).toBe(13 + 3 + 6);
    // What the crosses hand over cannot be changed for a call and put back (#100 F4). On the
    // frozen terms, closes and calendar, an adapter that tries one of these changes does not get
    // past it: the change throws, before both calls, which would be for both or for the first,
    // and between them, which would be for the second. Each is a change, as it shows on copies
    // that are not frozen. So both functions were passed what the adapter was given in every
    // field, and not only in the three that are copied.
    const at = (whole: unknown, ...names: PropertyKey[]): Part => names.reduce<unknown>((part, name) => (part as Part)[name], whole) as Part;
    const listAt = (whole: unknown, ...names: PropertyKey[]): unknown[] => at(whole, ...names) as unknown as unknown[];
    const tries: Array<[name: string, change: (terms: unknown, closes: unknown, givenCalendar: unknown) => unknown]> = [
      ["the status of the call level", (terms) => (at(terms, "call", "level").status = "user")],
      ["the call level", (terms) => (at(terms, "call", "level").value = 10002)],
      ["the months before the first call", (terms) => (at(terms, "call", "non_call_months").value = 3)],
      ["the status of the barrier level", (terms) => (at(terms, "barrier", "level").status = "user")],
      ["the barrier level", (terms) => (at(terms, "barrier", "level").value = 7000)],
      ["how the barrier is observed", (terms) => (at(terms, "barrier", "observation").value = "continuous")],
      ["a member's initial level", (terms) => (at(terms, "underlyings", "members", 1, "initial").value = "80.51")],
      ["the status of a member's initial level", (terms) => (at(terms, "underlyings", "members", 1, "initial").status = "user")],
      ["a member's ticker", (terms) => (at(terms, "underlyings", "members", 0).ticker = "ZULU")],
      ["a member left out", (terms) => listAt(terms, "underlyings", "members").pop()],
      ["the premium's rate", (terms) => (at(terms, "premium", "rate_per_year").value = 851)],
      ["the maturity date", (terms) => (at(terms, "dates", "maturity").value = "2031-03-04")],
      ["the final valuation date", (terms) => (at(terms, "dates", "final_valuation").value = "2031-02-25")],
      ["an observation date", (terms) => (at(terms, "dates", "observation_schedule", 5).value = "2027-12-02")],
      ["the status of an observation date", (terms) => (at(terms, "dates", "observation_schedule", 5).status = "user")],
      ["an observation left out", (terms) => listAt(terms, "dates", "observation_schedule").pop()],
      ["an observation added", (terms) => listAt(terms, "dates", "observation_schedule").push({ value: "2031-02-27", status: "user" })],
      ["a field added to the terms", (terms) => (at(terms).extra = null)],
      ["a part taken from the terms", (terms) => delete at(terms).premium],
      ["the first close replaced by the second", (_terms, closes) => (listAt(closes)[0] = listAt(closes)[1])],
      ["a close's value", (_terms, closes) => (at(closes, 0).value = "0.01")],
      ["a close's date", (_terms, closes) => (at(closes, 0).date = "2026-08-28")],
      ["a close's ticker", (_terms, closes) => (at(closes, 0).ticker = "BRVO")],
      ["a close left out", (_terms, closes) => listAt(closes).pop()],
      ["a close added", (_terms, closes) => listAt(closes).push({ ...at(closes, 0), date: "2031-03-04" })],
      ["the closes in another order", (_terms, closes) => listAt(closes).reverse()],
      ["no closes", (_terms, closes) => (listAt(closes).length = 0)],
      ["a closure of the calendar left out", (_terms, _closes, givenCalendar) => listAt(givenCalendar, "closures").pop()],
      ["a closure's date", (_terms, _closes, givenCalendar) => (at(givenCalendar, "closures", 0).date = "2001-01-02")],
      ["the calendar's last year", (_terms, _closes, givenCalendar) => (at(givenCalendar).toYear = 2027)],
    ];
    expect(new Set(tries.map(([name]) => name)).size).toBe(tries.length);
    const handedOver = [first.terms[1], CLOSES, cal];
    const asHandedOver = JSON.stringify(handedOver);
    let tried = 0;
    for (const [name, change] of tries) {
      const copies = structuredClone(handedOver);
      change(copies[0], copies[1], copies[2]);
      expect(JSON.stringify(copies) === asHandedOver, name).toBe(false);
      for (const between of [false, true]) {
        const trying = calling((terms, closes, asOf, givenCalendar) => {
          if (between) evaluateNote(terms, givenCalendar, closes, asOf);
          change(terms, closes, givenCalendar);
          if (!between) evaluateNote(terms, givenCalendar, closes, asOf);
          noteMetrics(terms, closes, asOf);
        });
        expect(() => viewed(first, 1, day[0], evaluation, measured, trying), name).toThrow(TypeError);
        tried += 1;
      }
      viewed(first, 1, day[0], evaluation, measured, asGiven);
    }
    expect([tries.length, tried, JSON.stringify(handedOver) === asHandedOver]).toEqual([30, 60, true]);
    // alertView itself, called on a copy of the terms, on another day, or twice.
    expect(() => viewed(first, 1, day[0], evaluation, measured, (terms, closes, asOf, givenCalendar) => alertView({ ...terms }, closes, asOf, givenCalendar))).toThrow(": not so: evaluateNote given the terms; noteMetrics given the terms");
    expect(() => viewed(first, 1, day[0], evaluation, measured, (terms, closes, asOf, givenCalendar) => ({ ...alertView(terms, closes, otherDay[0], givenCalendar), asOf }))).toThrow(": not so: evaluateNote given the day; noteMetrics given the day");
    expect(() => viewed(first, 1, day[0], evaluation, measured, (terms, closes, asOf, givenCalendar) => (alertView(terms, closes, asOf, givenCalendar), alertView(terms, closes, asOf, givenCalendar)))).toThrow(": not so: evaluateNote called once; noteMetrics called once");

    // A value that is not a listed one stops the reading, whichever field has it, before a place
    // is worked out from it (PR #93, round 3, F15): one under or over the list, between two of its
    // values, or written another way.
    const passed = GIVEN.passed(first.terms[1]);
    const given = measured.given[0] as Metrics;
    const evaluated = evaluation.given as Extract<EngineResult, { kind: "evaluated" }>;
    // A list with no place of its own, on a prototype that holds these paths in its places (#100 F8). It is a list, it is frozen, and it reads as the listed one.
    const inherited = (...paths: string[]): string[] => Object.freeze(Object.setPrototypeOf(new Array<string>(paths.length), Object.freeze(Object.assign(Object.create(Array.prototype) as object, { ...paths })))) as string[];
    expect([[...inherited("call.level", "barrier.level")], Array.isArray(inherited("dates.maturity")), Object.isFrozen(inherited("dates.maturity")), Object.keys(inherited("dates.maturity"))]).toEqual([["call.level", "barrier.level"], true, true, []]);
    const notListed: Array<[what: string, read: (value: unknown) => void, values: unknown[]]> = [
      ["a call level", (callLevel) => see({ ...passed, callLevel }, day[0], evaluated, given), [8999, 10003, "9000", null, undefined]],
      ["a barrier level", (barrierLevel) => see({ ...passed, barrierLevel }, day[0], evaluated, given), [5999, 7001, "6000", null, undefined]],
      ["a status of the barrier level", (barrierStatus) => see({ ...passed, barrierStatus }, day[0], evaluated, given), ["unknown", "constructor", null, undefined]],
      ["a day", (asOf) => see(passed, asOf as string, evaluated, given), ["2028-01-13", "", undefined]],
      ["a status", (status) => see(passed, day[0], frozen({ ...evaluated, status }) as EngineResult, given), ["unavailable", null]],
      ["a kind of evaluation", (kind) => see(passed, day[0], frozen({ ...evaluated, kind }) as EngineResult, given), ["metrics", null, undefined]],
      ...(["kind", "date", "scheduleIndex", "evidenced"] as const).map((field): [string, (value: unknown) => void, unknown[]] => [
        { kind: "a kind of next event", date: "a date of the next event", scheduleIndex: "a schedule index of the next event", evidenced: "a next event's evidenced" }[field],
        (value) => see(passed, day[0], frozen({ ...evaluated, next: { ...evaluated.next, [field]: value } }) as EngineResult, given),
        { kind: ["listed", null], date: ["2028-06-02", undefined], scheduleIndex: [-1, 0, 6, 8, "7", undefined], evidenced: [0, 1, "true", null, undefined] }[field],
      ]),
      ["an evaluation in a state", (schedule) => see(passed, day[0], frozen({ ...givenEvaluated("live", [], null, 0), schedule }) as EngineResult, given), ["estimated", null]],
      ["an evaluation in a state", (provisional) => see(passed, day[0], frozen({ ...evaluated, provisional }) as EngineResult, given), [false, 1, "true", undefined]],
      ["an evaluation in a state", (unverified) => see(passed, day[0], frozen({ ...evaluated, unverified }) as EngineResult, given), [[]]],
      // Paths that are not a list (#97, F15): text, or an object with a length and places. Each is
      // frozen and has the length that the state it is given in asks for, one path when the
      // evaluation is provisional and none when it is not, so only what it is can stop the reading.
      ["an evaluation's list of unverified paths", (unverified) => see(passed, day[0], frozen({ ...evaluated, unverified }) as EngineResult, given), ["y", { 0: "dates.maturity", length: 1 }]],
      ["an evaluation's list of unverified paths", (unverified) => see(passed, day[0], frozen({ ...givenEvaluated("live", [], null, 0), unverified }) as EngineResult, given), ["", { length: 0 }]],
      // Paths that are not the state's (#100 F2, F5). Each is a frozen list with a path, as a
      // provisional evaluation has, so only what it holds can stop the reading: an empty place,
      // text with no character, a path the metrics list, the state's path twice, and the state's
      // path after another. The last list is given on an estimated schedule.
      ["an evaluation's list of unverified paths", (unverified) => see(passed, day[0], frozen({ ...evaluated, unverified }) as EngineResult, given), [Array<string>(1), [""], ["barrier.level"], ["dates.maturity", "dates.maturity"], ["barrier.level", "dates.maturity"]]],
      ["an evaluation's list of unverified paths", (unverified) => see(passed, day[0], frozen({ ...givenEvaluated("live", [], null, 2), unverified }) as EngineResult, given), [["barrier.level"]]],
      // The listed paths in places that are not the list's own (#100 F8), for the evaluation and for the metrics.
      ["an evaluation's list of unverified paths", (unverified) => see(passed, day[0], frozen({ ...evaluated, unverified }) as EngineResult, given), [inherited("dates.maturity")]],
      ["a list of unverified paths", (unverified) => see(passed, day[0], evaluated, frozen({ ...given, unverified }) as MetricsResult), [inherited("call.level", "barrier.level")]],
      ["a kind of metrics", (kind) => see(passed, day[0], evaluated, frozen({ ...given, kind }) as MetricsResult), ["unsupported", null, undefined]],
      ["a date of the metrics", (date) => see(passed, day[0], evaluated, frozen({ ...given, date }) as MetricsResult), ["2028-01-12", null, undefined]],
      ["a list of unverified paths", (unverified) => see(passed, day[0], evaluated, frozen({ ...given, unverified }) as MetricsResult), [["barrier.level", "call.level"], ["call.level"], ["", "", "", ""]]],
      // The same for the metrics (#97, F15): text with no character, which spreads to the listed empty list, and objects that hold a listed list's length and paths.
      ["a list of unverified paths", (unverified) => see(passed, day[0], evaluated, frozen({ ...given, unverified }) as MetricsResult), ["", { length: 0 }, { 0: "call.level", 1: "barrier.level", length: 2 }]],
      ["a ticker", (ticker) => see(passed, day[0], evaluated, frozen({ ...given, worst: { ...given.worst, ticker } }) as MetricsResult), ["ZULU", null]],
      ["a ratio", (ratio) => see(passed, day[0], evaluated, frozen({ ...given, worst: { ...given.worst, ratio } }) as MetricsResult), ["1/7", "6000/10000", null]],
    ];
    const ofRow: Array<[field: keyof RowSpec, what: string, values: unknown[]]> = [
      ["scheduleIndex", "a schedule index of a row", [-1, 19, 20, 0.5, -0, Number.NaN, "3", undefined]],
      ["dateStatus", "a status of a row's date", ["unknown", "constructor", null, undefined]],
      ["date", "a date of a row", ["2028-01-15", "", null, undefined]],
      ["kind", "a kind of row", ["maturity", null]],
      ["outcome", "an outcome", ["live", null]],
      ["payoutCents", "a payout of a row", [-1, 0, 100001, "100000", undefined]],
    ];
    const [, row] = CONTROL_ROWS as [RowSpec, RowSpec];
    for (const [field, what, values] of ofRow) notListed.push([what, (value) => void rowCode(givenRows([{ ...row, [field]: value }])[0] as Row), values]);
    notListed.push(["a ticker", (ticker) => void rowCode(givenRows([{ ...row, worst: { ticker: ticker as string, ratio: "3/5" } }])[0] as Row), ["ZULU"]]);
    notListed.push(["a ratio", (ratio) => void rowCode(givenRows([{ ...row, worst: { ticker: "ALFA", ratio: ratio as string } }])[0] as Row), ["1/7"]]);
    see(passed, day[0], evaluated, given);
    let stopped = 0;
    for (const [what, read, values] of notListed) {
      for (const value of values) {
        expect(() => read(value), `${what}: ${String(value)}`).toThrow(`alertView was given ${what} that is not a listed one`);
        stopped += 1;
      }
    }
    expect(stopped).toBe(85 + 7 + 6 + 2);
    // Such a row passes the comparison, since the view has what was given; reading the rows stops.
    for (const [field, what, values] of ofRow.slice(0, 3)) {
      const rows = [{ ...row, [field]: values[0] } as RowSpec];
      viewed(first, 1, day[0], evaluatedCase("live", givenRows(rows), viewRows(rows), null, 0), measured);
      expect(() => readRows(SEEN.rows), what).toThrow(`alertView was given ${what} that is not a listed one`);
    }
    // What is read after the call cannot have changed since it was given: one part that is not frozen stops the reading.
    // These are read directly, with no call; the parts changed around a call follow them.
    const loose: Array<[what: string, read: () => void]> = [
      ["a given evaluation", () => see(passed, day[0], { ...evaluated }, given)],
      ["a given next event", () => see(passed, day[0], Object.freeze({ ...evaluated, next: { ...evaluated.next } }) as EngineResult, given)],
      ["a given list of rows", () => see(passed, day[0], Object.freeze({ ...evaluated, rows: [...evaluated.rows] }), given)],
      ["a given evaluation's list of unverified paths", () => see(passed, day[0], Object.freeze({ ...evaluated, unverified: [...evaluated.unverified] }), given)],
      ["a given metrics", () => see(passed, day[0], evaluated, { ...given })],
      ["a given list of unverified paths", () => see(passed, day[0], evaluated, Object.freeze({ ...given, unverified: [...given.unverified] }))],
      ["a given worst", () => see(passed, day[0], evaluated, Object.freeze({ ...given, worst: { ...given.worst } }))],
      ["a given row", () => void rowCode({ ...(evaluated.rows[1] as Row) })],
      ["a given worst", () => void rowCode(Object.freeze({ ...(evaluated.rows[1] as Row), worst: { ticker: "ALFA", ratio: "3/5" } }))],
      ["a given list of rows", () => void readRows([...evaluated.rows])],
    ];
    for (const [what, read] of loose) expect(read, what).toThrow(`${what} is not frozen`);
    // The same through `viewed` (#97, F21): a provisional evaluation given with no path, in a list
    // that is not frozen, and a path added to the list once alertView has returned. Read then, the
    // evaluation would pass as a listed state; as given, provisional with no path, it is in none.
    const late: string[] = [];
    const lateCase: Case = { ...evaluation, given: Object.freeze({ ...evaluated, unverified: late }) };
    const adding: typeof alertView = (terms, closes, asOf, givenCalendar) => {
      const view = alertView(terms, closes, asOf, givenCalendar);
      late.push("dates.maturity");
      return view;
    };
    expect(() => viewed(first, 1, day[0], lateCase, measured, adding)).toThrow("a given evaluation's list of unverified paths is not frozen");
    expect([GIVEN.evaluateNote.gave === lateCase.given, late]).toEqual([true, ["dates.maturity"]]);
    // And frozen once it is changed (#100 F3). Each part that `fixed` is called on is given
    // loose, in a result that is frozen everywhere else, changed to another listed value once
    // alertView has returned, and frozen then. The view is the one written, since alertView
    // copied what it was given; read afterwards the part is frozen and holds a listed value, so
    // only what the function saw as it handed the part over can stop the reading. A row and its
    // worst are read with the rows, after `viewed` has passed.
    const [firstRow, secondRow] = evaluated.rows as [Row, Row];
    const lately: Array<[what: string, make: () => { result: EngineResult | MetricsResult; part: Part; change: () => void }, withTheRows?: boolean]> = [
      ["a given evaluation", () => ((part) => ({ result: part as unknown as EngineResult, part, change: () => (part.status = "called") }))({ ...evaluated } as Part)],
      ["a given next event", () => ((part) => ({ result: Object.freeze({ ...evaluated, next: part as unknown as NextEvent }), part, change: () => (part.date = null) }))({ ...evaluated.next } as Part)],
      ["a given evaluation's list of unverified paths", () => ((part) => ({ result: Object.freeze({ ...evaluated, unverified: part }), part: part as unknown as Part, change: () => part.push("dates.maturity") }))([] as string[])],
      ["a given list of rows", () => ((part) => ({ result: Object.freeze({ ...evaluated, rows: part }), part: part as unknown as Part, change: () => part.pop() }))([...evaluated.rows])],
      ["a given row", () => ((part) => ({ result: Object.freeze({ ...evaluated, rows: Object.freeze([firstRow, part as unknown as Row]) as Row[] }), part, change: () => (part.outcome = "called") }))({ ...secondRow } as Part), true],
      ["a given worst", () => ((part) => ({ result: Object.freeze({ ...evaluated, rows: Object.freeze([firstRow, Object.freeze({ ...secondRow, worst: part as unknown as Row["worst"] })]) as Row[] }), part, change: () => (part.ratio = "19/20") }))({ ...secondRow.worst } as Part), true],
      ["a given metrics", () => ((part) => ({ result: part as unknown as MetricsResult, part, change: () => (part.date = day[0]) }))({ ...given } as Part)],
      ["a given list of unverified paths", () => ((part) => ({ result: Object.freeze({ ...given, unverified: part }), part: part as unknown as Part, change: () => part.shift() }))([...given.unverified])],
      ["a given worst", () => ((part) => ({ result: Object.freeze({ ...given, worst: part as unknown as Metrics["worst"] }), part, change: () => (part.ticker = "ALFA") }))({ ...given.worst } as Part)],
    ];
    let latelyChanged = 0;
    for (const [what, make, withTheRows] of lately) {
      const { result, part, change } = make();
      const lateEvaluation: Case = result.kind === "metrics" ? evaluation : { ...evaluation, given: result as EngineResult };
      const lateMetrics: GivenMetrics = result.kind === "metrics" ? { ...measured, given: [result] } : measured;
      const before = JSON.stringify(part);
      expect(() => {
        viewed(first, 1, day[0], lateEvaluation, lateMetrics, (terms, closes, asOf, givenCalendar) => {
          const view = alertView(terms, closes, asOf, givenCalendar);
          change();
          Object.freeze(part);
          latelyChanged += 1;
          return view;
        });
        if (withTheRows === true) readRows(SEEN.rows);
      }, what).toThrow(`${what} was not frozen when it was given`);
      expect([Object.isFrozen(part), JSON.stringify(part) === before], what).toEqual([true, false]);
    }
    expect(latelyChanged).toBe(9);
    // And plain as it was given (#100 F8, F9). A part can be frozen as the adapter returns, or
    // all along, and still read otherwise than it did for the view: through a prototype made for
    // it, through a getter, under a field that is not listed when the result is enumerated, or
    // because the first function handed it over loose and it was frozen by the second. Each
    // part below is given through `viewed` in such a result. The view is the one written, and
    // what the part reads afterwards is a listed value. So only what the function saw as it
    // handed the part over can stop the reading, on the check that names what it saw.
    const NOT_FROZEN = "was not frozen when it was given";
    const NOT_ORDINARY = "was not an ordinary object or list when it was given";
    const NOT_HELD = "had a field that is not held as a value when it was given";
    const taking =
      (after: () => void): typeof alertView =>
      (terms, closes, asOf, givenCalendar) => {
        const view = alertView(terms, closes, asOf, givenCalendar);
        after();
        return view;
      };
    const withEvaluation = (result: object): Case => ({ ...evaluation, given: result as EngineResult });
    const withMetrics = (result: object): GivenMetrics => ({ ...measured, given: [result as MetricsResult] });
    // A path in no place of the list's own: the evaluation's one path is read from a prototype.
    const inheritedPaths = inherited("dates.maturity");
    // A worst whose ratio is its prototype's, which is changed once the view is taken.
    const holder = { ratio: "3/5" };
    const inheritedWorst = Object.freeze(Object.create(holder, { ticker: { value: "CHRL", enumerable: true } })) as Metrics["worst"];
    // The evaluation's list of paths under a field that is not enumerated: empty as it is given, and given its path and frozen once the view is taken.
    const hiddenPaths: string[] = [];
    // One worst in a row and in the metrics, loose as evaluateNote hands the row over, then changed to the metrics' worst and frozen before noteMetrics hands the metrics over.
    const shared = { ...secondRow.worst } as { ticker: string; ratio: string };
    const sharedEvaluation = Object.freeze({ ...evaluated, rows: Object.freeze([firstRow, Object.freeze({ ...secondRow, worst: shared })]) as Row[] });
    const sharedMetrics = Object.freeze({ ...given, worst: shared });
    // A worst whose ratio is a getter, which answers 3/5 until the view is taken and 19/20 after.
    let taken = false;
    const answering = Object.freeze({
      ticker: "CHRL",
      get ratio() {
        return taken ? "19/20" : "3/5";
      },
    });
    const plain: Array<[name: string, what: string, found: string, evaluation: Case, metrics: GivenMetrics, adapter: typeof alertView, reads: () => unknown, read: unknown]> = [
      ["a path read from a prototype", "a given evaluation's list of unverified paths", NOT_ORDINARY, withEvaluation(Object.freeze({ ...evaluated, unverified: inheritedPaths })), measured, alertView, () => [Object.isFrozen(inheritedPaths), Object.hasOwn(inheritedPaths, 0), inheritedPaths[0]], [true, false, "dates.maturity"]],
      ["a worst's ratio read from a prototype", "a given worst", NOT_ORDINARY, evaluation, withMetrics(Object.freeze({ ...given, worst: inheritedWorst })), taking(() => (holder.ratio = "19/20")), () => [Object.isFrozen(inheritedWorst), Object.hasOwn(inheritedWorst, "ratio"), inheritedWorst.ratio], [true, false, "19/20"]],
      [
        "a list of paths under a field that is not enumerated",
        "a given evaluation's list of unverified paths",
        NOT_FROZEN,
        withEvaluation(Object.freeze(Object.defineProperty({ ...evaluated }, "unverified", { value: hiddenPaths, enumerable: false }))),
        measured,
        taking(() => void [hiddenPaths.push("dates.maturity"), Object.freeze(hiddenPaths)]),
        () => [Object.isFrozen(hiddenPaths), hiddenPaths],
        [true, ["dates.maturity"]],
      ],
      [
        "a worst in a row and in the metrics, changed between the two calls",
        "a given worst",
        NOT_FROZEN,
        withEvaluation(sharedEvaluation),
        withMetrics(sharedMetrics),
        calling((terms, closes, asOf, givenCalendar) => {
          evaluateNote(terms, givenCalendar, closes, asOf);
          Object.freeze(Object.assign(shared, given.worst));
          noteMetrics(terms, closes, asOf);
        }),
        () => [Object.isFrozen(shared), shared, secondRow.worst, given.worst],
        [true, { ticker: "CHRL", ratio: "3/5" }, { ticker: "BRVO", ratio: "9499/10000" }, { ticker: "CHRL", ratio: "3/5" }],
      ],
      ["a worst's ratio behind a getter", "a given worst", NOT_HELD, evaluation, withMetrics(Object.freeze({ ...given, worst: answering })), taking(() => (taken = true)), () => [Object.isFrozen(answering), answering.ratio], [true, "19/20"]],
    ];
    let plainStopped = 0;
    for (const [name, what, found, evaluationCase, metricsCase, adapter, reads, read] of plain) {
      expect(() => viewed(first, 1, day[0], evaluationCase, metricsCase, adapter), name).toThrow(new RegExp(`^${what} ${found}$`));
      expect(reads(), name).toEqual(read);
      plainStopped += 1;
    }
    expect(plainStopped).toBe(5);
    // A part is kept for the view it was loose in, and not for good. The shared worst is frozen
    // now: handed over again in a view of its own, with the view written for what it holds, it
    // passes and its row is read.
    const [oneRow, otherRow] = CONTROL_ROWS as [RowSpec, RowSpec];
    viewed(first, 1, day[0], { ...withEvaluation(sharedEvaluation), view: viewEvaluated("live", viewRows([oneRow, { ...otherRow, worst: { ticker: "CHRL", ratio: "3/5" } }]), CONTROL_NEXT) }, withMetrics(sharedMetrics));
    expect([SEEN.worst, [...rowFields(rowCode(SEEN.rows[1] as Row), new Int32Array(7))][3]]).toEqual([1 + 2 * 10 + 1, 1 + 2 * 10 + 1]);
    // And after all of them alertView still passes.
    viewed(first, 1, day[0], evaluation, measured);
  });

  // Own names (PR #93, round 3, F17). The 46 fields of the parts of two views; the nine places of
  // their lists are in this file's last test.
  test("a field the view does not have of its own, read from a prototype, with another own name in its place, fails both comparisons: each of 46 fields", () => {
    expect(standIns(false)).toEqual([46, 46]);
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
  // of the four days. Each view takes one of eighteen pairs in turn: the barrier level at one of
  // its six statuses, and the evaluation in one of its three states. The turn is such that each
  // pair meets every evaluation with every metrics, every day and pair of levels with every
  // status and metrics, and every day and pair of levels with every evaluation. What it leaves
  // out is a pair with one day and pair of levels, one next event and one metrics at once: one of
  // the eighteen. The two results that are not evaluated have no state, and are given with every
  // metrics under all sixty terms on each day. Every tally is filled from SEEN.
  test(
    "every evaluation and next event with every metrics, under every call level and barrier level, on every day, with the barrier level's status and the evaluation's state in turn: 2,272,680 views, each the one written for it",
    () => {
      // The row of each evaluated result: every eighth of the 1,476, so no two share one.
      const single = STATUSES.flatMap((status, statusPlace) =>
        NEXTS.flatMap((next, nextPlace) => {
          const place = (statusPlace * NEXTS.length + nextPlace) * 8;
          return evaluatedWith(ROWS.slice(place, place + 1), [status], [next]);
        }),
      );
      const held = single.map(([{ view }]) => (view.kind === "evaluated" ? JSON.stringify(view.rows) : ""));
      expect([single.length, single.filter(([{ view }]) => view.kind === "evaluated" && view.rows.length === 1).length, new Set(held).size]).toEqual([165, 165, 165]);

      const spots = DAYS.length * LEVELS.length;
      const count = METRICS[0]?.length ?? 0;
      expect([PAIRS, spots, count]).toEqual([18, 40, 321]);
      // Every day and pair of levels with every evaluation and every metrics; and a pair with: an
      // evaluation and a metrics; a day, a pair of levels, a status and a metrics; a day, a pair
      // of levels and an evaluation.
      const sizes = FIRST_PARTS.map((part) => part.size);
      expect(sizes).toEqual([spots, single.length, count, PAIRS, STATUSES.length]);
      const tallies = FIRST_TALLIES.map((parts) => new Uint8Array(parts.reduce((size, part) => size * (sizes[part] ?? 0), 1)));
      const at = [0, 0, 0, 0, 0];
      let ran = 0;
      let ofOneRow = 0;
      for (const [dayPlace, day] of DAYS.entries()) {
        const metrics = METRICS[dayPlace] ?? [];
        for (const levels of LEVELS) {
          const place = dayPlace * LEVELS.length + levels.place;
          for (const [evaluationPlace, cases] of single.entries()) {
            for (const [metricsPlace, measured] of metrics.entries()) {
              const turn = (place + evaluationPlace + metricsPlace) % PAIRS;
              const evaluation = cases[Math.floor(turn / BARRIER_STATUSES.length)];
              if (evaluation === undefined) throw new Error("no evaluation");
              viewed(levels, turn % BARRIER_STATUSES.length, day[0], evaluation, measured);
              // What alertView was given, not what this loop chose.
              at[0] = SEEN.day * LEVELS.length + SEEN.call * BARRIERS.length + SEEN.barrier;
              at[1] = SEEN.evaluation * NEXTS.length + SEEN.next;
              at[2] = SEEN.metrics;
              at[3] = SEEN.state * BARRIER_STATUSES.length + SEEN.barrierStatus;
              at[4] = SEEN.evaluation;
              for (let tally = 0; tally < FIRST_TALLIES.length; tally += 1) {
                let where = 0;
                for (const part of FIRST_TALLIES[tally] ?? []) where = where * (sizes[part] ?? 0) + (at[part] ?? 0);
                (tallies[tally] as Uint8Array)[where] = 1;
              }
              if (SEEN.rows.length === 1) ofOneRow += 1;
              ran += 1;
            }
          }
        }
      }
      expect([ran, ofOneRow]).toEqual([2_118_600, 2_118_600]);
      expect(tallies.map(marked)).toEqual(tallies.map((tally) => tally.length));
      expect(tallies.map(marked)).toEqual([2_118_600, 953_370, 1_155_600, 118_800]);
      HELD.first = true;

      // Each of the two results that are not evaluated, with every metrics, under all sixty terms, on each day.
      const without = new Uint8Array(NOT_EVALUATED.length * spots * BARRIER_STATUSES.length * count);
      for (const [dayPlace, day] of DAYS.entries()) {
        for (const levels of LEVELS) {
          for (const statusPlace of BARRIER_STATUSES.keys()) {
            for (const evaluation of NOT_EVALUATED) {
              for (const measured of METRICS[dayPlace] ?? []) {
                viewed(levels, statusPlace, day[0], evaluation, measured);
                const spot = SEEN.day * LEVELS.length + SEEN.call * BARRIERS.length + SEEN.barrier;
                without[(((SEEN.evaluation - STATUSES.length) * spots + spot) * BARRIER_STATUSES.length + SEEN.barrierStatus) * count + SEEN.metrics] = 1;
                ran += 1;
              }
            }
          }
        }
      }
      expect(ran).toBe(2_272_680);
      expect([marked(without), without.length]).toEqual([154_080, 154_080]);
      HELD.notEvaluated = true;
    },
    LONG,
  );

  // The second cross: the rows. Every evaluation holds all 1,476 rows, on one of the 600 turns of
  // the row list. There are 8,200 views: each day and pair of levels, in each status, beside each
  // of the 41 metrics' worsts. The next event, the turn, the eighteen pairs of the barrier
  // level's status and the evaluation's state, and the metrics' date and paths are taken in turn,
  // so that the tallies below, each filled from SEEN and from the rows alertView was given, come
  // out full:
  // - each row has every schedule index with every date status on every date (885,600), and
  //   every index with every date status in every status under every call level (4,428,000);
  // - each list holds each of the 1,476 rows once and, on one row, every pair of values of two
  //   of a row's seven fields (2,349);
  // - each next event and each metrics' worst is met on each day under each pair of levels in
  //   each status, and each pair of a next event and a worst in each status;
  // - every two of: the day and pair of levels, the status, the next event, the worst, the
  //   eighteen pairs, and the metrics' date and paths;
  // - every two values of two of a row's fields, on one row, beside every two values of two of
  //   the ten other fields (2,349 x 4,054): each list has all the first, whatever it is beside.
  // A view is not crossed further than that: the tallies say what is.
  test(
    "every row in every status, under every call level and barrier level, on every day, with every next event beside every metrics worst, each row at every index, date status and date: 8,200 views of 1,476 rows, each the one written for it",
    () => {
      const spots = DAYS.length * LEVELS.length;
      // The day's metrics by worst: none, then the eight of each ticker at each ratio: two dates with four lists of paths.
      const byWorst = METRICS.map((all) => WORSTS.map((worst) => all.filter(({ label }) => (worst === null ? label === "no metrics" : label.includes(` with ${worst.ticker} at ${worst.ratio} and `)))));
      for (const day of byWorst) expect(day.map((list) => list.length)).toEqual([1, ...Array.from({ length: 40 }, () => 8)]);
      // The views, by the turn of the row list each takes, so that a list is built once and dropped.
      const byTurn: number[][] = Array.from({ length: ROW_TURNS }, () => []);
      for (const dayPlace of DAYS.keys()) {
        for (const levels of LEVELS) {
          for (const statusPlace of STATUSES.keys()) {
            for (const worst of WORSTS.keys()) {
              const callPlace = Math.floor(levels.place / BARRIERS.length);
              const turn = ((worst + WORSTS.length * (dayPlace * BARRIERS.length + levels.barrierPlace)) % 120) + 120 * ((callPlace + statusPlace) % ROW_DATES.length);
              byTurn[turn]?.push(((dayPlace * LEVELS.length + levels.place) * STATUSES.length + statusPlace) * WORSTS.length + worst);
            }
          }
        }
      }
      const every = new Uint8Array(spots * STATUSES.length * WORSTS.length);
      const withNext = new Uint8Array(spots * STATUSES.length * NEXTS.length);
      const nextBesideWorst = new Uint8Array(STATUSES.length * NEXTS.length * WORSTS.length);
      const pairBesideWorst = new Uint8Array(STATUSES.length * WORSTS.length * PAIRS);
      const datedBesideWorst = new Uint8Array(STATUSES.length * (WORSTS.length - 1) * 8);
      const pairOnSpot = new Uint8Array(spots * PAIRS);
      const pairWithNext = new Uint8Array(NEXTS.length * PAIRS);
      const datedOnSpot = new Uint8Array(spots * 8);
      const datedWithNext = new Uint8Array(NEXTS.length * 8);
      const pairWithDated = new Uint8Array(PAIRS * 8);
      const twoOthers = new Uint8Array(OTHER_PAIRS.size);
      const rowPairsBesideTwo = new Uint16Array(OTHER_PAIRS.size);
      const rowCombination = new Uint8Array(BASE_ROWS.length * COMBINATIONS);
      const rowInStatus = new Uint8Array(BASE_ROWS.length * 120 * STATUSES.length * CALL_LEVELS.length);
      const lists = new WeakSet<readonly Row[]>();
      let ran = 0;
      let rows = 0;
      let listsRead = 0;
      let listsWhole = 0;
      let viewsWhole = 0;
      for (const [turn, views] of byTurn.entries()) {
        const specs = rowsOn(turn);
        const given = givenRows(specs);
        const view = viewRows(specs);
        for (const code of views) {
          const worst = code % WORSTS.length;
          const statusPlace = Math.floor(code / WORSTS.length) % STATUSES.length;
          const place = Math.floor(code / (WORSTS.length * STATUSES.length));
          const dayPlace = Math.floor(place / LEVELS.length);
          const levels = LEVELS[place % LEVELS.length];
          const day = DAYS[dayPlace];
          const status = STATUSES[statusPlace];
          const next = NEXTS[(worst + place) % NEXTS.length];
          const turnOfPair = (place + statusPlace + 2 * worst) % PAIRS;
          const list = byWorst[dayPlace]?.[worst] ?? [];
          const measured = list[(place + 3 * worst) % list.length];
          if (levels === undefined || day === undefined || status === undefined || next === undefined || measured === undefined) throw new Error("no levels, day, status, next event or metrics");
          viewed(levels, turnOfPair % BARRIER_STATUSES.length, day[0], evaluatedCase(status, given, view, next, Math.floor(turnOfPair / BARRIER_STATUSES.length)), measured);
          // What alertView was given, not what this loop chose.
          const spot = SEEN.day * LEVELS.length + SEEN.call * BARRIERS.length + SEEN.barrier;
          const pair = SEEN.state * BARRIER_STATUSES.length + SEEN.barrierStatus;
          const dated = SEEN.date * UNVERIFIED.length + SEEN.paths;
          every[(spot * STATUSES.length + SEEN.evaluation) * WORSTS.length + SEEN.worst] = 1;
          withNext[(spot * STATUSES.length + SEEN.evaluation) * NEXTS.length + SEEN.next] = 1;
          nextBesideWorst[(SEEN.evaluation * NEXTS.length + SEEN.next) * WORSTS.length + SEEN.worst] = 1;
          pairBesideWorst[(SEEN.evaluation * WORSTS.length + SEEN.worst) * PAIRS + pair] = 1;
          pairOnSpot[spot * PAIRS + pair] = 1;
          pairWithNext[SEEN.next * PAIRS + pair] = 1;
          if (SEEN.worst > 0) {
            datedBesideWorst[(SEEN.evaluation * (WORSTS.length - 1) + SEEN.worst - 1) * 8 + dated] = 1;
            datedOnSpot[spot * 8 + dated] = 1;
            datedWithNext[SEEN.next * 8 + dated] = 1;
            pairWithDated[pair * 8 + dated] = 1;
          }
          markOtherPairs(twoOthers);
          // The rows it was given.
          const read = readRows(SEEN.rows);
          const whole = read.codes.length === BASE_ROWS.length && read.rows === BASE_ROWS.length && read.pairs === ROW_PAIRS.size;
          if (whole) viewsWhole += 1;
          // Beside each two values of two of the ten other fields: how many pairs of values of two of a row's fields the list has.
          markOtherPairs(rowPairsBesideTwo, read.pairs);
          if (!lists.has(SEEN.rows)) {
            lists.add(SEEN.rows);
            listsRead += 1;
            if (whole) listsWhole += 1;
            for (const row of read.codes) rowCombination[row] = 1;
          }
          const under = SEEN.evaluation * CALL_LEVELS.length + SEEN.call;
          for (const row of read.short) rowInStatus[row * 25 + under] = 1;
          ran += 1;
          rows += SEEN.rows.length;
        }
      }
      expect([ran, rows]).toEqual([8_200, 12_103_200]);
      // Each list alertView was given holds the 1,476 rows once each and every pair of values of two of a row's fields.
      expect([listsRead, listsWhole, ROW_PAIRS.size]).toEqual([600, 600, 2_349]);
      // Each view holds such a list, so whatever a tally below finds beside the rows is beside each row and each of those pairs.
      expect(viewsWhole).toBe(8_200);
      // Each row at each of the 600 combinations; and at each of the 120 of index and date status, in each status under each call level.
      expect([marked(rowCombination), marked(rowInStatus)]).toEqual([rowCombination.length, rowInStatus.length]);
      expect([marked(rowCombination), marked(rowInStatus)]).toEqual([885_600, 4_428_000]);
      // Each day and pair of levels, in each status, beside each worst and with each next event; in each status, each of the 33 x 41 pairs of a next event and a worst.
      expect([marked(every), marked(withNext), marked(nextBesideWorst)]).toEqual([every.length, withNext.length, nextBesideWorst.length]);
      expect([marked(every), marked(withNext), marked(nextBesideWorst)]).toEqual([8_200, 6_600, 6_765]);
      // In each status, each worst with each of the eighteen pairs, and each of the 40 that are metrics with each of their eight dates and lists.
      expect([marked(pairBesideWorst), marked(datedBesideWorst)]).toEqual([pairBesideWorst.length, datedBesideWorst.length]);
      expect([marked(pairBesideWorst), marked(datedBesideWorst)]).toEqual([3_690, 1_600]);
      // Each of the eighteen pairs and each of the eight on each day under each pair of levels and with each next event, and with each other.
      expect([marked(pairOnSpot), marked(pairWithNext), marked(datedOnSpot), marked(datedWithNext), marked(pairWithDated)]).toEqual([pairOnSpot.length, pairWithNext.length, datedOnSpot.length, datedWithNext.length, pairWithDated.length]);
      expect([marked(pairOnSpot), marked(pairWithNext), marked(datedOnSpot), marked(datedWithNext), marked(pairWithDated)]).toEqual([720, 594, 320, 264, 144]);
      // So every two values of two of the ten other fields: all but the six that cannot be, no metrics with a date or a list of paths.
      expect([marked(twoOthers), OTHER_PAIRS.size - 6]).toEqual([4_054, 4_054]);
      // And every two values of two of a row's fields, on one row, beside every two values of two of the ten others.
      expect([...new Set(rowPairsBesideTwo)].sort((one, other) => one - other)).toEqual([0, 2_349]);
      expect([marked(rowPairsBesideTwo), 2_349 * 4_054]).toEqual([9_522_846, 9_522_846]);
      HELD.second = true;
    },
    LONG,
  );

  // The third cross: an evaluation with no row. Each status and next event, under each of the ten
  // pairs of levels, on each day, with each of the eighteen pairs: 118,800 views. The metrics are
  // taken in turn, so that each of the 321 meets every status and next event, every day and pair
  // of levels, and every one of the eighteen pairs. Every tally is filled from SEEN.
  test("every status and next event on an evaluation with no row, under every call level and barrier level, on every day, with each of the eighteen pairs: 118,800 views, each the one written for it", () => {
    const evaluations = evaluatedWith([]);
    const spots = DAYS.length * LEVELS.length;
    const count = METRICS[0]?.length ?? 0;
    const every = new Uint8Array(spots * evaluations.length * PAIRS);
    const metricsWithEvaluation = new Uint8Array(count * evaluations.length);
    const metricsOnSpot = new Uint8Array(count * spots);
    const metricsWithPair = new Uint8Array(count * PAIRS);
    const twoOthers = new Uint8Array(OTHER_PAIRS.size);
    let ran = 0;
    let ofNoRow = 0;
    for (const [dayPlace, day] of DAYS.entries()) {
      const metrics = METRICS[dayPlace] ?? [];
      for (const levels of LEVELS) {
        const place = dayPlace * LEVELS.length + levels.place;
        for (const [evaluationPlace, cases] of evaluations.entries()) {
          for (let step = 0; step < PAIRS; step += 1) {
            const turn = (step + place + evaluationPlace) % PAIRS;
            const evaluation = cases[Math.floor(turn / BARRIER_STATUSES.length)];
            const measured = metrics[(place + 2 * evaluationPlace + 17 * step) % metrics.length];
            if (evaluation === undefined || measured === undefined) throw new Error("no evaluation or no metrics");
            viewed(levels, turn % BARRIER_STATUSES.length, day[0], evaluation, measured);
            const spot = SEEN.day * LEVELS.length + SEEN.call * BARRIERS.length + SEEN.barrier;
            const given = SEEN.evaluation * NEXTS.length + SEEN.next;
            const pair = SEEN.state * BARRIER_STATUSES.length + SEEN.barrierStatus;
            every[(spot * evaluations.length + given) * PAIRS + pair] = 1;
            metricsWithEvaluation[SEEN.metrics * evaluations.length + given] = 1;
            metricsOnSpot[SEEN.metrics * spots + spot] = 1;
            metricsWithPair[SEEN.metrics * PAIRS + pair] = 1;
            markOtherPairs(twoOthers);
            if (SEEN.rows.length === 0) ofNoRow += 1;
            ran += 1;
          }
        }
      }
    }
    expect([ran, ofNoRow]).toEqual([118_800, 118_800]);
    expect([marked(every), marked(metricsWithEvaluation), marked(metricsOnSpot), marked(metricsWithPair)]).toEqual([every.length, metricsWithEvaluation.length, metricsOnSpot.length, metricsWithPair.length]);
    expect([marked(every), marked(metricsWithEvaluation), marked(metricsOnSpot), marked(metricsWithPair)]).toEqual([118_800, 52_965, 12_840, 5_778]);
    expect([marked(twoOthers), OTHER_PAIRS.size - 6]).toEqual([4_054, 4_054]);
    HELD.third = true;
  });

  // The fourth cross: an evaluation of one row, each row in turn. Each of the 1,476 rows alone,
  // as it is on the first turn of the row list, in 41 views; view k takes the k-th of each other
  // list, going round the shorter ones: the day and pair of levels, the status, the next event,
  // the eighteen pairs, and the metrics, whose worst is the k-th. So each row alone meets every
  // metrics worst. Over the rows, not for each of them, a row alone has every pair of values of
  // two of its seven fields, and every value of each of its fields with every value of each of the
  // ten other fields (PR #93, round 3, F19). Every tally is filled from SEEN.
  test("every row alone beside every metrics worst, and over those rows every two values of a row's fields and every value of each with every value of each other field: 60,516 views, each the one written for it", () => {
    const every = new Uint8Array(BASE_ROWS.length * WORSTS.length);
    const twoOfTheRow = new Uint8Array(ROW_PAIRS.size);
    // Each value of each of a row's seven fields with each value of each of the ten others.
    const starts: number[][] = [];
    let size = 0;
    for (const rowField of ROW_FIELDS) {
      const row: number[] = [];
      for (const otherField of OTHER_FIELDS) {
        row.push(size);
        size += rowField * otherField;
      }
      starts.push(row);
    }
    const rowWithOther = new Uint8Array(size);
    let ran = 0;
    for (let turn = 0; turn < WORSTS.length; turn += 1) {
      const place = turn % (DAYS.length * LEVELS.length);
      const dayPlace = Math.floor(place / LEVELS.length);
      const levels = LEVELS[place % LEVELS.length];
      const day = DAYS[dayPlace];
      const status = STATUSES[turn % STATUSES.length];
      const next = NEXTS[turn % NEXTS.length];
      const measured = METRICS[dayPlace]?.[turn === 0 ? 0 : 1 + (turn - 1) * 8 + (turn % 8)];
      if (levels === undefined || day === undefined || status === undefined || next === undefined || measured === undefined) throw new Error("no levels, day, status, next event or metrics");
      for (const spec of ROWS) {
        const alone = [spec];
        viewed(levels, turn % BARRIER_STATUSES.length, day[0], evaluatedCase(status, givenRows(alone), viewRows(alone), next, Math.floor((turn % PAIRS) / BARRIER_STATUSES.length)), measured);
        const [row] = SEEN.rows;
        if (SEEN.rows.length !== 1 || row === undefined) throw new Error("alertView was not given one row");
        const code = rowCode(row);
        const fields = rowFields(code, FIELDS);
        const other = others();
        every[Math.floor(code / COMBINATIONS) * WORSTS.length + SEEN.worst] = 1;
        markRowPairs(twoOfTheRow, fields);
        for (const [rowField, row_] of starts.entries()) {
          for (const [otherField, start] of row_.entries()) {
            const value = other[otherField] ?? -1;
            if (value >= 0) rowWithOther[start + (fields[rowField] ?? 0) * (OTHER_FIELDS[otherField] ?? 0) + value] = 1;
          }
        }
        ran += 1;
      }
    }
    expect(ran).toBe(60_516);
    expect([marked(every), marked(twoOfTheRow), marked(rowWithOther)]).toEqual([every.length, twoOfTheRow.length, rowWithOther.length]);
    expect([marked(every), marked(twoOfTheRow), marked(rowWithOther)]).toEqual([60_516, 2_349, 8_715]);
    HELD.fourth = true;
  });

  // The count (PR #93, round 2). The listed fields are eighteen: the ten others, the number of
  // rows of an evaluation (none, one or all 1,476), and a row's seven. Every combination of
  // values of two or of three of them that can be is met in one view, the row's fields on one
  // row. This test takes each such combination in turn, names the cross whose tallies hold it,
  // and counts them. A combination cannot be when it has a result that is not evaluated with a
  // next event, a state or rows; no rows with a row's field; or no metrics with their date or
  // their paths.
  //
  // - Of the ten others alone, or with one row: the first cross, when the fields are all under
  //   the parts of one of its four tallies. This test checks that they are.
  // - With a result that is not evaluated: the first cross's second part, which is a full cross
  //   of all that such a view has.
  // - With no rows: the third cross, whose `twoOthers` holds every two of the ten.
  // - With all the rows, or with a row's field and not on a row alone: the second cross. Its
  //   `twoOthers` holds every two of the ten beside all the rows; every list it gave holds, on
  //   one row, every value and every pair of values of a row's fields, so each of them is beside
  //   every value of the ten and every two; and `rowCombination` holds every row at every
  //   combination, which is every value of all seven of a row's fields at once.
  // - With a row's field on a row alone: the fourth cross.
  test("every combination of two and of three listed values is met in one view: 15,727 twos and 725,162 threes, over the 153 pairs and 816 triples of the eighteen fields", () => {
    expect(HELD, "the four crosses above ran, each with every tally full").toEqual({ first: true, notEvaluated: true, second: true, third: true, fourth: true });
    // The eighteen fields: the ten others, the evaluation with its two other kinds after its five statuses; the number of rows; and a row's seven.
    const [EVALUATION, NEXT, STATE, WORST, DATE, PATHS, NUMBER, ROW] = [3, 4, 5, 7, 8, 9, 10, 11];
    const sizes = [...OTHER_FIELDS.map((size, field) => (field === EVALUATION ? size + NOT_EVALUATED.length : size)), 3, ...ROW_FIELDS];
    expect(sizes).toEqual([4, 5, 2, 7, 33, 3, 6, 41, 2, 4, 3, 2, 6, 3, 41, 20, 6, 5]);
    // The fields under each of the first cross's four tallies.
    const under = FIRST_TALLIES.map((parts) => new Set(parts.flatMap((part) => FIRST_PARTS[part]?.fields ?? [])));
    expect(under.map((fields) => [...fields].sort((one, other) => one - other))).toEqual([
      [0, 1, 2, 3, 4, 7, 8, 9],
      [3, 4, 5, 6, 7, 8, 9],
      [0, 1, 2, 3, 5, 6, 7, 8, 9],
      [0, 1, 2, 3, 4, 5, 6],
    ]);
    const counts: Record<string, number> = {};
    const fields: number[] = [];
    const values: number[] = [];
    /** The cross that holds the combination in `fields` and `values`, or that it cannot be. */
    const held = (): string => {
      const value = (field: number): number | undefined => values[fields.indexOf(field)];
      const ofRow = fields.some((field) => field >= ROW);
      const notEvaluated = (value(EVALUATION) ?? 0) >= STATUSES.length;
      if (notEvaluated && fields.some((field) => field === NEXT || field === STATE || field >= NUMBER)) return "cannot be";
      if (value(NUMBER) === 0 && ofRow) return "cannot be";
      if (value(WORST) === 0 && fields.some((field) => field === DATE || field === PATHS)) return "cannot be";
      if (notEvaluated) return "not evaluated";
      if (ofRow) return value(NUMBER) === 1 ? "fourth" : "second";
      if (value(NUMBER) === 0) return "third";
      if (value(NUMBER) === 2) return "second";
      return under.some((tally) => fields.every((field) => field === NUMBER || tally.has(field))) ? "first" : "no cross";
    };
    const take = (from: number, left: number): void => {
      if (left === 0) {
        const name = `${String(fields.length)}: ${held()}`;
        counts[name] = (counts[name] ?? 0) + 1;
        return;
      }
      for (let field = from; field < sizes.length; field += 1) {
        for (let value = 0; value < (sizes[field] ?? 0); value += 1) {
          fields.push(field);
          values.push(value);
          take(field + 1, left - 1);
          fields.pop();
          values.pop();
        }
      }
    };
    take(0, 2);
    take(0, 3);
    let pairs = 0;
    let triples = 0;
    for (let first = 0; first < sizes.length; first += 1) {
      for (let second = first + 1; second < sizes.length; second += 1) {
        pairs += 1;
        triples += sizes.length - 1 - second;
      }
    }
    expect([pairs, triples]).toEqual([153, 816]);
    expect(counts).toEqual({
      "2: cannot be": 333,
      "2: first": 4_159,
      "2: not evaluated": 128,
      "2: second": 11_252,
      "2: third": 105,
      "2: fourth": 83,
      "3: cannot be": 39_150,
      "3: first": 79_288,
      "3: not evaluated": 2_302,
      "3: second": 628_454,
      "3: third": 4_054,
      "3: fourth": 11_064,
    });
    const met = (size: number): number => Object.entries(counts).reduce((sum, [name, count]) => (name.startsWith(`${String(size)}: `) && !name.endsWith("cannot be") ? sum + count : sum), 0);
    expect([met(2), met(3)]).toEqual([15_727, 725_162]);
  });

  // Last in the file: a value set on Array.prototype, even for a moment, makes every list slower
  // to read from then on, and the crosses above read millions.
  test("a place a list does not have of its own, read from a prototype, with another own name in its stead, fails both comparisons: each of nine places", () => {
    expect(standIns(true)).toEqual([9, 9]);
  });
});
