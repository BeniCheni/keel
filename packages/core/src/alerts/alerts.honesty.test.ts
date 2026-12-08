import { describe, expect, test, vi } from "vitest";
import { parseIso } from "../schedule/civil.ts";
import { cusipCheckDigit } from "../terms/cusip.ts";
import type { Term, Terms } from "../terms/types.ts";
import { evaluateAlerts } from "./evaluate.ts";
import {
  alertsOf,
  buildTerms,
  buildView,
  calendar,
  called,
  closeMissing,
  closesThrough,
  conflict,
  documented,
  estimated,
  firingsOf,
  inputOf,
  notCalled,
  primary,
  shift,
  stateOf,
  unknownTerm,
  without,
  type Alerts,
  type Close,
  type ViewOptions,
} from "./types.test.ts";
import type { AlertInput, AlertState, Firing, Ratio, RowView } from "./types.ts";

// What the alerts must never do, whatever the input. Each test below fails against a planted fault;
// the pull request names the fault planted for each.

// What evaluate.ts hands the one formatter, call by call. The real formatter still runs: this only
// keeps each call's argument list, so a value that is handed over and never printed is seen too.
const FORMATTER = vi.hoisted(() => ({ calls: [] as unknown[][] }));

vi.mock("./text.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./text.ts")>();
  const real = actual.formatAlert as (...args: unknown[]) => unknown;
  return {
    ...actual,
    formatAlert: (...args: unknown[]): unknown => {
      FORMATTER.calls.push(args);
      return real(...args);
    },
  };
});

const FOOTER = "Information only, not advice. Your offering documents govern.";
const COPY_WORD = /(?:^|[^A-Za-z])(should|buy|sell|hold)(?![A-Za-z])/i;
const NINE_DIGITS = /[0-9]{9,}/;

// ---------------------------------------------------------------------------------------------
// The cases: every frozen case the core tests run, replayed here for its firings and states, and
// adversarial cases built below. `change` rewrites each case's terms before it runs.
// ---------------------------------------------------------------------------------------------

interface Case {
  name: string;
  input: AlertInput;
  prior: AlertState | null;
  result: Alerts;
  /** What the formatter was given on this run: one argument list for each call. */
  given: unknown[][];
}

interface Step {
  terms: Terms;
  asOf: string;
  view?: ViewOptions;
  closes?: readonly Close[];
  /** Rewrites the carried state before the run, as a caller does when it sets a snooze. */
  prior?: (carried: AlertState | null, terms: Terms) => AlertState | null;
}

type Change = (terms: Terms) => Terms;

function tickers(terms: Terms): string[] {
  return terms.underlyings.members.map((member) => member.ticker);
}

/** Nine letters and digits that end in their own valid check digit, built here and never written out. */
function checkedRun(body: string): string {
  const digit = cusipCheckDigit(body);
  if (digit === null) throw new Error("body is not eight letters and digits");
  return `${body}${String(digit)}`;
}

const IDENTIFIER_TICKER = ["TST", "ID"].join("");
const ISSUER_TICKER = ["TS", "TI", "SS"].join("");
const NINE_DIGIT_TICKER = `T${"1".repeat(9)}`;
const CHECKED_TICKER = checkedRun("TSTCUSIP");

/** The adversarial members, in the order the terms list them. */
const ADVERSARIAL: Array<{ ticker: string; safe: boolean }> = [
  { ticker: "A8", safe: true },
  { ticker: "M1", safe: true },
  { ticker: "OBS", safe: true },
  { ticker: "SHOULD", safe: false },
  { ticker: "BUY", safe: false },
  { ticker: "SELL", safe: false },
  { ticker: "HOLD", safe: false },
  { ticker: CHECKED_TICKER, safe: false },
  { ticker: `${CHECKED_TICKER}.`, safe: false },
  { ticker: IDENTIFIER_TICKER, safe: false },
  { ticker: ISSUER_TICKER, safe: false },
  { ticker: NINE_DIGIT_TICKER, safe: false },
];

const ADVERSARIAL_DAY = "2027-01-22";

function adversarialTerms(): Terms {
  const terms = buildTerms({
    members: ADVERSARIAL.map((member) => member.ticker),
    maturity: "2027-03-01",
    schedule: ["2026-10-22", ADVERSARIAL_DAY],
    finalValuation: "2027-02-24",
  });
  terms.identifiers = { cusip: primary(IDENTIFIER_TICKER) };
  // Lower case, so only the issuer comparison, which ignores case, can screen the ticker.
  terms.issuer = primary(ISSUER_TICKER.toLowerCase());
  return terms;
}

const S1_LEVELS: Array<[asOf: string, w: Ratio]> = [
  ["2027-01-04", "4/5"],
  ["2027-01-05", "3/4"],
  ["2027-01-06", "77/100"],
  ["2027-01-07", "79/100"],
  ["2027-01-08", "37/50"],
  ["2027-01-11", "33/50"],
  ["2027-01-12", "69/100"],
  ["2027-01-13", "7/10"],
  ["2027-01-14", "5999/10000"],
  ["2027-01-15", "4/5"],
  ["2027-01-19", "3/4"],
  ["2027-01-20", "4/5"],
  ["2027-01-22", "3/4"],
];

const S1B_LEVELS: Array<[asOf: string, w: Ratio]> = [
  ["2027-02-01", "59/100"],
  ["2027-02-02", "67/100"],
  ["2027-02-03", "33/50"],
  ["2027-02-04", "7/10"],
  ["2027-02-05", "4/5"],
  ["2027-02-09", "59/100"],
  ["2027-02-10", "4/5"],
];

function cases(change: Change = (terms) => terms): Case[] {
  const found: Case[] = [];
  const sequence = (name: string, steps: Step[]): void => {
    let state: AlertState | null = null;
    steps.forEach((step, index) => {
      const terms = change(step.terms);
      const prior = step.prior === undefined ? state : step.prior(state, terms);
      const input = inputOf(terms, buildView(step.asOf, step.view), step.closes ?? closesThrough(tickers(terms), step.asOf));
      const from = FORMATTER.calls.length;
      const result = alertsOf(evaluateAlerts(input, prior, calendar));
      found.push({ name: `${name}, run ${String(index + 1)} on ${step.asOf}`, input, prior, result, given: FORMATTER.calls.slice(from) });
      state = result.state;
    });
  };
  const levels = (name: string, rows: Array<[string, Ratio]>, terms: () => Terms, view: (asOf: string) => ViewOptions = () => ({})): void =>
    sequence(
      name,
      rows.map(([asOf, w]) => ({ terms: terms(), asOf, view: { worst: w, ...view(asOf) } })),
    );

  // S1 and its variants.
  levels("S1", S1_LEVELS, () => buildTerms());
  levels("S1 near maturity", S1_LEVELS, () => buildTerms({ maturity: "2027-12-31", finalValuation: "2027-12-28" }));
  levels(
    "S1, an initial at document",
    S1_LEVELS,
    () => {
      const terms = buildTerms();
      const first = terms.underlyings.members[0];
      if (first !== undefined) first.initial = documented("100");
      return terms;
    },
    () => ({ metricsUnverified: ["underlyings.members[0].initial"] }),
  );
  levels("S1, maturity at document", S1_LEVELS, () => {
    const terms = buildTerms();
    terms.dates.maturity = documented("2030-06-28");
    return terms;
  });
  levels(
    "S1, an earlier row at document",
    S1_LEVELS,
    () => {
      const terms = buildTerms();
      terms.dates.observation_schedule = [documented("2026-12-01"), primary("2027-06-01"), primary("2027-12-01")];
      return terms;
    },
    () => ({ rows: [notCalled(0, "2026-12-01")] }),
  );
  levels(
    "S1, a row on asOf at document",
    S1_LEVELS,
    () => {
      const terms = buildTerms({ firstCall: "2027-01-05" });
      terms.dates.observation_schedule = [documented("2027-01-05"), primary("2027-06-01"), primary("2027-12-01")];
      return terms;
    },
    (asOf) => ({ rows: asOf >= "2027-01-05" ? [notCalled(0, "2027-01-05")] : [] }),
  );
  levels("S1, barrier.observation at document", S1_LEVELS, () => {
    const terms = buildTerms();
    terms.barrier.observation = documented("final");
    return terms;
  });
  levels("S1, status unknown", S1_LEVELS, () => buildTerms(), () => ({ status: "unknown" }));

  // S1b, S1c, S1d, S1e.
  levels("S1b", S1B_LEVELS, () => buildTerms());
  levels(
    "S1c",
    [
      ["2027-03-01", "37/50"],
      ["2027-03-02", "19/25"],
      ["2027-03-03", "4/5"],
    ],
    () => buildTerms(),
  );
  sequence("S1d", [
    { terms: buildTerms(), asOf: "2027-03-05", view: { worst: "4/5" } },
    { terms: buildTerms(), asOf: "2027-03-08", view: { worst: "7/10" }, closes: [...closesThrough(["TSTA"], "2027-03-08"), ...closesThrough(["TSTB"], "2027-03-01")] },
    { terms: buildTerms(), asOf: "2027-03-09", view: { worst: "37/50" } },
    { terms: buildTerms(), asOf: "2027-03-10", view: { worst: "19/25" } },
  ]);
  sequence("S1e", [
    { terms: buildTerms(), asOf: "2027-03-15", view: { worst: "79/100", barrier: "3/5" } },
    { terms: buildTerms({ barrier: 7000 }), asOf: "2027-03-16", view: { worst: "4/5", barrier: "7/10" } },
  ]);

  // S2.
  const OBS = "2027-01-22";
  const s2 = (): Terms => buildTerms({ maturity: "2027-03-01", schedule: ["2026-07-22", "2026-10-22", OBS], finalValuation: "2027-02-24" });
  const s2With = (term: Term<string>): Terms => {
    const terms = s2();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), term];
    return terms;
  };
  const earlier: RowView[] = [notCalled(0, "2026-07-22"), notCalled(1, "2026-10-22")];
  const live: ViewOptions = { rows: earlier, next: { kind: "call", scheduleIndex: 2, date: OBS, evidenced: true } };
  const result: ViewOptions = { rows: [...earlier, notCalled(2, OBS)], next: { kind: "final", scheduleIndex: null, date: "2027-02-24", evidenced: true } };
  const wasCalled: ViewOptions = { status: "called", rows: [...earlier, called(2, OBS, 105000)], next: null };
  const missing: ViewOptions = { status: "unknown", rows: [...earlier, closeMissing(2, OBS)], next: null };
  sequence("S2, the reminders and the result", [
    ...["2027-01-13", "2027-01-14", "2027-01-15", "2027-01-20", "2027-01-21"].map((asOf) => ({ terms: s2(), asOf, view: live })),
    { terms: s2(), asOf: OBS, view: result },
  ]);
  sequence("S2, an estimated date", [
    { terms: s2With(estimated(OBS)), asOf: "2027-01-14", view: { ...live, next: { kind: "call", scheduleIndex: 2, date: OBS, evidenced: false } } },
    { terms: s2With(estimated(OBS)), asOf: "2027-01-21", view: { ...live, next: { kind: "call", scheduleIndex: 2, date: OBS, evidenced: false } } },
    { terms: s2With(estimated(OBS)), asOf: OBS, view: { status: "unknown", rows: earlier, next: null } },
  ]);
  sequence("S2, a date at document", [
    { terms: s2With(documented(OBS)), asOf: "2027-01-21", view: live },
    { terms: s2With(documented(OBS)), asOf: OBS, view: result },
  ]);
  for (const asOf of [OBS, "2027-01-29", "2027-02-01"]) {
    sequence("S2, the result on a first run", [{ terms: s2(), asOf, view: result }]);
    sequence("S2, a call on a first run", [{ terms: s2(), asOf, view: wasCalled }]);
    sequence("S2, a missing close on a first run", [
      { terms: s2(), asOf, view: { ...missing, ...(asOf === OBS ? { worst: null } : {}) }, closes: without(closesThrough(["TSTA", "TSTB"], asOf), "TSTB", OBS) },
    ]);
  }
  sequence("S2, after a call", [{ terms: s2(), asOf: "2027-02-22", view: wasCalled }]);
  sequence("S2, a call on a date at document", [{ terms: s2With(documented(OBS)), asOf: OBS, view: wasCalled }]);
  sequence("S2, a call with a premium rate at document", [
    {
      terms: (() => {
        const terms = s2();
        terms.premium.rate_per_year = documented(1000);
        return terms;
      })(),
      asOf: OBS,
      view: wasCalled,
    },
  ]);
  sequence("S2, past the calendar", [
    { terms: s2(), asOf: "2060-12-29", view: { rows: earlier, next: { kind: "observation", scheduleIndex: 2, date: "2061-01-03", evidenced: true } } },
  ]);
  sequence("a final row", [
    {
      terms: s2(),
      asOf: "2027-02-24",
      view: {
        status: "final-fixed",
        rows: [
          ...earlier,
          notCalled(2, OBS),
          { kind: "final", scheduleIndex: null, date: "2027-02-24", outcome: "final-below-barrier", worst: { ticker: "TSTB", ratio: "1/2" }, payoutCents: 50000 },
        ],
        next: { kind: "maturity", scheduleIndex: null, date: "2027-03-01", evidenced: true },
      },
    },
  ]);
  sequence("a call at a grouped percentage", [
    { terms: s2(), asOf: OBS, view: { status: "called", rows: [...earlier, called(2, OBS, 105000, "1000000/1")], next: null } },
  ]);

  // A8 after a reorder, and A8 stale.
  const reorder = (members: string[]): Terms => buildTerms({ members, schedule: [OBS, "2027-06-01"], firstCall: OBS });
  const reorderView: ViewOptions = { status: "unknown", rows: [closeMissing(0, OBS)], next: null, worst: null };
  sequence("A8 after a reorder", [
    { terms: reorder(["TSTA", "TSTB"]), asOf: OBS, view: reorderView, closes: without(closesThrough(["TSTA", "TSTB"], OBS), "TSTB", OBS) },
    { terms: reorder(["TSTB", "TSTA"]), asOf: OBS, view: reorderView, closes: without(closesThrough(["TSTA", "TSTB"], OBS), "TSTA", OBS) },
    { terms: reorder(["TSTB", "TSTC", "TSTA"]), asOf: OBS, view: reorderView, closes: without(closesThrough(["TSTA", "TSTB", "TSTC"], OBS), "TSTC", OBS) },
    {
      terms: reorder(["TSTB", "TSAA", "TSTC", "TSTA"]),
      asOf: OBS,
      view: reorderView,
      closes: without(closesThrough(["TSTA", "TSTB", "TSTC", "TSAA"], OBS), "TSAA", OBS),
    },
  ]);
  sequence(
    "A8 stale",
    ["2027-01-20", "2027-01-21", "2027-01-22"].map((asOf) => ({
      terms: buildTerms(),
      asOf,
      closes: [...closesThrough(["TSTA"], asOf), ...closesThrough(["TSTB"], "2027-01-14")],
    })),
  );
  sequence("A8 stale, before the calendar", [
    { terms: buildTerms(), asOf: "2026-01-05", closes: [...closesThrough(["TSTA"], "2026-01-05"), { ticker: "TSTB", date: "2025-12-31" }] },
  ]);
  sequence("A8 stale, no close at all", [{ terms: buildTerms(), asOf: "2027-01-20", closes: [] }]);

  // A9.
  const F = "2027-03-01";
  const a9Verified = (): Terms => buildTerms({ firstCall: F, schedule: [F, "2027-06-01", "2027-09-01"] });
  const a9 = (): Terms => {
    const terms = a9Verified();
    terms.barrier.below_barrier = documented("one-for-one-worst");
    return terms;
  };
  sequence(
    "A9",
    ["2027-01-04", "2027-01-10", "2027-01-11", "2027-01-30", "2027-02-06", "2027-02-22", "2027-02-23"].map((asOf) => ({ terms: a9(), asOf })),
  );
  sequence("A9, a first run on 2027-02-23", [{ terms: a9(), asOf: "2027-02-23" }]);
  sequence("A9, a snooze", [
    { terms: a9(), asOf: "2027-01-04" },
    {
      terms: a9(),
      asOf: "2027-01-11",
      prior: (carried) => (carried === null ? null : { ...carried, a9: { ...carried.a9, snooze: { setOn: "2027-01-05", until: "2027-02-28" } } }),
    },
    { terms: a9(), asOf: "2027-01-19" },
    { terms: a9(), asOf: "2027-01-20" },
  ]);
  sequence("A9, verified then regressed", [
    { terms: a9(), asOf: "2027-01-30" },
    { terms: a9Verified(), asOf: "2027-02-01" },
    { terms: a9(), asOf: "2027-02-03" },
    { terms: a9(), asOf: "2027-02-06" },
    { terms: a9(), asOf: "2027-02-22" },
  ]);
  sequence("A9, several terms", [
    {
      terms: (() => {
        const terms = buildTerms({ firstCall: F, schedule: null });
        terms.call.frequency = unknownTerm();
        terms.dates.final_valuation = estimated("2030-06-25");
        return terms;
      })(),
      asOf: "2027-01-04",
    },
  ]);

  // A10.
  const maturityIn = (...dates: string[]): Terms => {
    const terms = buildTerms();
    terms.dates.maturity = conflict(...dates);
    return terms;
  };
  sequence("A10, maturity in conflict", [
    { terms: maturityIn("2027-02-15", "2027-02-16"), asOf: "2026-11-01" },
    { terms: maturityIn("2027-02-15", "2027-02-16"), asOf: "2026-12-16" },
    { terms: maturityIn("2027-02-15", "2027-02-16"), asOf: "2026-12-17" },
    { terms: maturityIn("2027-02-15", "2027-02-16"), asOf: "2026-12-18" },
    { terms: maturityIn("2027-02-15", "2027-02-20"), asOf: "2026-12-20" },
    { terms: maturityIn("2027-02-15", "2027-02-21"), asOf: "2026-12-20" },
  ]);
  sequence("A10, call.level in conflict", [
    {
      terms: (() => {
        const terms = buildTerms();
        terms.call.level = conflict(9500, 10000);
        return terms;
      })(),
      asOf: "2026-11-01",
    },
  ]);
  for (const fired of [Number.MAX_SAFE_INTEGER, 10 ** 8 - 1]) {
    sequence("A10, a long count", [
      {
        terms: maturityIn("2027-02-15", "2027-02-16"),
        asOf: "2026-11-01",
        prior: (_carried, terms) => stateOf(terms, "2026-11-01", { a10: { fired, conflicts: [], schedule: [["2026-12-01"], ["2027-06-01"], ["2027-12-01"]] } }),
      },
    ]);
  }
  const pair = (): Term<string> => conflict("2027-03-02", "2027-03-01");
  const listed = (entries: Term<string>[]): Terms => {
    const terms = buildTerms({ firstCall: "2027-01-04" });
    terms.dates.observation_schedule = entries;
    return terms;
  };
  const four = (): Terms => listed([primary("2027-01-04"), unknownTerm(), pair(), primary("2027-06-01")]);
  const five = (): Terms => listed([primary("2027-01-04"), unknownTerm(), pair(), pair(), primary("2027-06-01")]);
  sequence("A10, a listed entry", [
    { terms: four(), asOf: "2026-11-02" },
    { terms: five(), asOf: "2026-11-03" },
    { terms: five(), asOf: "2026-11-03" },
    { terms: four(), asOf: "2026-11-04" },
    { terms: four(), asOf: "2026-11-05" },
  ]);
  sequence("A10, a listed entry, the same length", [
    { terms: four(), asOf: "2026-11-02" },
    { terms: listed([primary("2027-01-04"), unknownTerm(), pair(), pair()]), asOf: "2026-11-03" },
  ]);
  const memberConflict = (members: string[]): Terms => {
    const terms = buildTerms({ members });
    for (const member of terms.underlyings.members) {
      if (member.ticker === "TSTB") member.initial = conflict("101", "100");
    }
    return terms;
  };
  sequence("A10, a member's conflict across a reorder", [
    { terms: memberConflict(["TSTA", "TSTB"]), asOf: "2026-11-02" },
    { terms: memberConflict(["TSTB", "TSTA"]), asOf: "2026-11-03" },
  ]);

  // Adversarial members: no close at all, so each is stale and each is missing on the observation
  // date; then each in turn as the worst member of a band entry, a result and a call.
  const adversarialRows: RowView[] = [notCalled(0, "2026-10-22")];
  sequence("adversarial members, stale and missing", [
    {
      terms: adversarialTerms(),
      asOf: ADVERSARIAL_DAY,
      view: { status: "unknown", rows: [...adversarialRows, closeMissing(1, ADVERSARIAL_DAY)], next: null, worst: null, metricsReasons: [{ code: "no-close" }] },
      closes: [],
    },
  ]);
  for (const { ticker } of ADVERSARIAL) {
    sequence(`adversarial member ${String(ADVERSARIAL.findIndex((member) => member.ticker === ticker) + 1)} as the worst`, [
      { terms: adversarialTerms(), asOf: "2027-01-21", view: { worst: "3/4", ticker, rows: adversarialRows } },
      {
        terms: adversarialTerms(),
        asOf: ADVERSARIAL_DAY,
        view: {
          worst: "59/100",
          ticker,
          rows: [...adversarialRows, notCalled(1, ADVERSARIAL_DAY, "9/10", ticker)],
          next: { kind: "final", scheduleIndex: null, date: "2027-02-24", evidenced: true },
        },
      },
      {
        terms: adversarialTerms(),
        asOf: "2027-01-25",
        view: { status: "called", rows: [...adversarialRows, called(1, ADVERSARIAL_DAY, 105000, "101/100", ticker)], next: null },
      },
    ]);
  }
  return found;
}

let corpus: Case[] | null = null;

/** Every case, run once. Built inside the tests, so a fault that stops a run fails each test by name. */
function all(): Case[] {
  corpus ??= cases();
  return corpus;
}

function allFirings(found: readonly Case[]): Firing[] {
  return found.flatMap((item) => item.result.firings);
}

test("the cases reach every rule at every severity it can have, so no check below is empty", () => {
  const seen = new Set(allFirings(all()).map((firing) => `${firing.rule} ${firing.severity}`));
  expect([...seen].sort()).toEqual([
    "A1 high",
    "A1 info",
    "A1 notice",
    "A10 high",
    "A10 info",
    "A3 high",
    "A3 info",
    "A3 notice",
    "A4 high",
    "A8 critical",
    "A8 notice",
    "A9 high",
    "A9 notice",
  ]);
  expect(all().length).toBeGreaterThan(150);
  expect(allFirings(all()).length).toBeGreaterThan(150);
  expect(allFirings(all()).some((firing) => firing.text.detail !== "")).toBe(true);
});

// ---------------------------------------------------------------------------------------------
// A rise alone never fires A1
// ---------------------------------------------------------------------------------------------

describe("a rise alone never fires A1", () => {
  /** A small fixed generator, so every run of the test sees the same sequences. */
  function generator(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };
  }

  const BARRIERS: Array<{ ratio: Ratio; points: number }> = [
    { ratio: "1/2", points: 5000 },
    { ratio: "3/5", points: 6000 },
    { ratio: "7/10", points: 7000 },
  ];

  /** w1 >= w2, exactly. */
  function atOrAbove(left: Ratio, right: Ratio): boolean {
    const [lp, lq] = left.split("/").map((part) => BigInt(part));
    const [rp, rq] = right.split("/").map((part) => BigInt(part));
    return (lp ?? 0n) * (rq ?? 1n) >= (rp ?? 0n) * (lq ?? 1n);
  }

  interface Tally {
    runs: number;
    measured: number;
    rises: number;
    risesThatChangedBand: number;
    fired: number;
    firedOnRise: string[];
  }

  function walk(seed: number, tally: Tally): void {
    const next = generator(seed);
    let state: AlertState | null = null;
    let latest: { w: Ratio; barrier: Ratio } | null = null;
    let barrier = BARRIERS[Math.floor(next() * BARRIERS.length)] ?? { ratio: "3/5", points: 6000 };
    let day = "2027-01-04";
    for (let step = 0; step < 120; step += 1) {
      // Now and then the terms change the barrier, a member goes stale, or metrics are missing.
      if (next() < 0.05) barrier = BARRIERS[Math.floor(next() * BARRIERS.length)] ?? barrier;
      const stale = next() < 0.1;
      const noMetrics = next() < 0.05;
      // Levels from 0.85b to 1.40b in steps of b/200, so lines and exits are hit exactly.
      const [bp, bq] = barrier.ratio.split("/").map((part) => BigInt(part));
      const w: Ratio = `${String((bp ?? 0n) * BigInt(170 + Math.floor(next() * 111)))}/${String((bq ?? 1n) * 200n)}`;
      const terms = buildTerms({ barrier: barrier.points });
      const closes = stale ? closesThrough(["TSTA"], day) : closesThrough(["TSTA", "TSTB"], day);
      const view = buildView(day, { worst: noMetrics ? null : w, barrier: barrier.ratio });
      const before: Band = state === null ? "none" : state.a1.band;
      const result = alertsOf(evaluateAlerts(inputOf(terms, view, closes), state, calendar));
      const firedA1 = firingsOf(result, "A1");
      const measured = !result.skipped.some((entry) => entry.rule === "A1") && !result.suppressed.some((entry) => entry.rule === "A1");
      tally.runs += 1;
      tally.fired += firedA1.length;
      if (latest !== null && latest.barrier === barrier.ratio && !noMetrics && atOrAbove(w, latest.w)) {
        tally.rises += 1;
        if (result.state.a1.band !== before) tally.risesThatChangedBand += 1;
        if (firedA1.length > 0) tally.firedOnRise.push(`seed ${String(seed)} on ${day}: ${firedA1[0]?.key ?? ""} at ${w} after ${latest.w}`);
      }
      if (measured) {
        tally.measured += 1;
        latest = { w, barrier: barrier.ratio };
      }
      state = result.state;
      day = shift(day, 1);
    }
  }

  type Band = AlertState["a1"]["band"];

  test("from any state a run returns, at or above the last measured level, at the same barrier", () => {
    const tally: Tally = { runs: 0, measured: 0, rises: 0, risesThatChangedBand: 0, fired: 0, firedOnRise: [] };
    for (let seed = 1; seed <= 60; seed += 1) walk(seed, tally);
    expect(tally.firedOnRise).toEqual([]);
    // The walk is not empty: it measures, fires, rises, and rises through band exits.
    expect(tally.runs).toBe(60 * 120);
    expect(tally.measured).toBeGreaterThan(3000);
    expect(tally.fired).toBeGreaterThan(300);
    expect(tally.rises).toBeGreaterThan(1500);
    expect(tally.risesThatChangedBand).toBeGreaterThan(300);
  });

  test("the frozen sequences: no A1 firing on a level at or above the one last measured", () => {
    for (const rows of [S1_LEVELS, S1B_LEVELS]) {
      let state: AlertState | null = null;
      let latest: Ratio | null = null;
      for (const [asOf, w] of rows) {
        const result = alertsOf(evaluateAlerts(inputOf(buildTerms(), buildView(asOf, { worst: w }), closesThrough(["TSTA", "TSTB"], asOf)), state, calendar));
        if (latest !== null && atOrAbove(w, latest)) expect(firingsOf(result, "A1"), asOf).toEqual([]);
        latest = w;
        state = result.state;
      }
    }
  });

  test("with no measured run before it a band is an entry, not a rise", () => {
    // A first run (S1c), and the first run after a stale spell whose level was higher (S1d).
    const first = alertsOf(evaluateAlerts(inputOf(buildTerms(), buildView("2027-03-01", { worst: "37/50" }), closesThrough(["TSTA", "TSTB"], "2027-03-01")), null, calendar));
    expect(firingsOf(first, "A1").map((firing) => firing.key)).toEqual(["A1:watch:2027-03-01"]);
    const stale = alertsOf(evaluateAlerts(inputOf(buildTerms(), buildView("2027-03-08", { worst: "7/10" }), closesThrough(["TSTA"], "2027-03-08")), null, calendar));
    expect(firingsOf(stale, "A1")).toEqual([]);
    const after = alertsOf(evaluateAlerts(inputOf(buildTerms(), buildView("2027-03-09", { worst: "37/50" }), closesThrough(["TSTA", "TSTB"], "2027-03-09")), stale.state, calendar));
    expect(firingsOf(after, "A1").map((firing) => firing.key)).toEqual(["A1:watch:2027-03-09"]);
  });
});

// ---------------------------------------------------------------------------------------------
// The copy rules and the footer
// ---------------------------------------------------------------------------------------------

test("no firing's text uses should, buy, sell or hold as a word, and every footer is the fixed footer", () => {
  for (const item of all()) {
    for (const firing of item.result.firings) {
      const text = firing.text;
      for (const [name, value] of Object.entries(text)) {
        expect(COPY_WORD.test(value), `${item.name}: ${firing.key} ${name}: ${value}`).toBe(false);
      }
      expect(text.footer, `${item.name}: ${firing.key}`).toBe(FOOTER);
      expect(Object.keys(text).sort(), firing.key).toEqual(["detail", "footer", "happened", "notMeaning", "title"]);
    }
  }
});

// ---------------------------------------------------------------------------------------------
// Amounts, identifiers and the grammar of keys, threads and state
// ---------------------------------------------------------------------------------------------

const PLAIN_FACTS = new Set([
  "issuer",
  "identifiers.cusip",
  "identifiers.isin",
  "dates.trade",
  "dates.settlement",
  "dates.maturity",
  "dates.first_call_observation",
  "dates.final_valuation",
  "underlyings.performance_rounding",
  "call.level",
  "call.non_call_months",
  "call.frequency",
  "premium.rate_per_year",
  "premium.accrual",
  "barrier.level",
  "barrier.observation",
  "barrier.below_barrier",
  "economics.issue_price",
  "economics.estimated_value",
  "economics.fees",
]);

function isDate(text: string | undefined): boolean {
  return text !== undefined && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(text) && parseIso(text) !== null;
}

/** A member slot parses as a token "m<k>", with k from 1 to the number of members. */
function isToken(text: string | undefined, memberCount: number): boolean {
  if (text === undefined) return false;
  const match = /^m([1-9][0-9]*)$/.exec(text);
  return match !== null && Number(match[1]) <= memberCount;
}

function isFact(path: string | undefined, memberCount: number): boolean {
  if (path === undefined) return false;
  const member = /^underlyings\.members\.([^.]*)\.initial$/.exec(path);
  if (member !== null) return isToken(member[1], memberCount);
  if (/^dates\.observation_schedule\[(0|[1-9][0-9]*)\]$/.test(path)) return true;
  return PLAIN_FACTS.has(path);
}

/** A whole number in decimal, without a leading zero, that a state can hold. */
function isCount(text: string | undefined): boolean {
  return text !== undefined && /^[1-9][0-9]*$/.test(text) && Number.isSafeInteger(Number(text));
}

function keyParses(firing: Firing, memberCount: number): boolean {
  const parts = firing.key.split(":");
  if (parts[0] !== firing.rule) return false;
  if (firing.rule === "A1") return parts.length === 3 && ["watch", "elevated", "below"].includes(parts[1] ?? "") && isDate(parts[2]);
  if (firing.rule === "A3") return parts.length === 3 && isDate(parts[1]) && ["t5", "t1", "result"].includes(parts[2] ?? "");
  if (firing.rule === "A4") return parts.length === 2 && isDate(parts[1]);
  if (firing.rule === "A8") {
    if (parts.length !== 4) return false;
    if (parts[1] === "stale") return isToken(parts[2], memberCount) && isDate(parts[3]);
    return parts[1] === "missing" && isDate(parts[2]) && isToken(parts[3], memberCount);
  }
  if (firing.rule === "A9") {
    if (parts.length === 2) return parts[1] === "t30" || parts[1] === "t7";
    return parts.length === 3 && parts[1] === "weekly" && isDate(parts[2]);
  }
  return parts.length === 3 && isFact(parts[1], memberCount) && isCount(parts[2]);
}

function threadParses(firing: Firing, memberCount: number): boolean {
  const parts = firing.thread.split(":");
  const observation = parts.length === 2 && parts[0] === "obs" && isDate(parts[1]);
  if (firing.rule === "A1" || firing.rule === "A9") return firing.thread === firing.rule;
  if (firing.rule === "A3" || firing.rule === "A4") return observation;
  if (firing.rule === "A8") return observation || (parts.length === 3 && parts[0] === "A8" && parts[1] === "stale" && isToken(parts[2], memberCount));
  return parts.length === 2 && parts[0] === "A10" && isFact(parts[1], memberCount);
}

/** The fields the formatter takes for each rule and part, and no other (`TextInput` in text.ts). */
const FORMATTER_FIELDS: Record<string, string[]> = {
  A1: ["band", "barrierOnFinalOnly", "date", "provisional", "ratio", "rule", "ticker", "unverified"],
  "A3 reminder": ["date", "estimated", "observation", "part", "rule", "tradingDays", "unverified"],
  "A3 result": ["date", "observation", "outcome", "part", "ratio", "rule", "ticker", "unverified"],
  A4: ["date", "payoutCents", "payoutUnverified", "ratio", "rule", "ticker", "unverified"],
  "A8 stale": ["latest", "part", "pausesBarrierAlerts", "rule", "ticker"],
  "A8 missing": ["date", "part", "rule", "ticker"],
  "A9 weekly": ["part", "paths", "rule"],
  "A9 escalation": ["firstObservation", "part", "paths", "rule"],
  A10: ["count", "path", "rule", "withinSixtyDays"],
};

/** Which entry of `FORMATTER_FIELDS` an argument answers to: its rule, and its part when it has one. */
function fieldsOf(argument: unknown): string {
  if (typeof argument !== "object" || argument === null) return "not an object";
  const { rule, part } = argument as { rule?: unknown; part?: unknown };
  return typeof part === "string" ? `${String(rule)} ${part}` : String(rule);
}

/** Every string inside a value, at any depth: each string it holds and each key it is held under. */
function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((item) => stringsIn(item));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, held]) => [key, ...stringsIn(held)]);
}

/** Every value the terms hold as their issuer or as an identifier, a conflict's candidates included. */
function identifying(terms: Terms): string[] {
  const values: string[] = [];
  const add = (term: Term<string> | undefined): void => {
    if (term === undefined || term.status === "unknown") return;
    if (term.status === "conflict") values.push(...term.candidates.map((candidate) => String(candidate.value)));
    else values.push(String(term.value));
  };
  add(terms.issuer);
  add(terms.identifiers?.cusip);
  add(terms.identifiers?.isin);
  return values;
}

function checkGrammar(item: Case): void {
  const state = item.result.state;
  const count = state.members.length;
  for (const firing of item.result.firings) {
    const at = `${item.name}: ${firing.key}`;
    const text = firing.text;
    for (const field of [text.title, text.happened, text.notMeaning, text.footer, firing.thread]) {
      expect(field.includes("$"), `${at}: ${field}`).toBe(false);
    }
    for (const field of [text.title, text.happened, text.notMeaning, text.detail, text.footer, firing.thread]) {
      expect(NINE_DIGITS.test(field), `${at}: ${field}`).toBe(false);
    }
    expect(keyParses(firing, count), `${at} key`).toBe(true);
    expect(threadParses(firing, count), `${at} thread ${firing.thread}`).toBe(true);
  }
  for (const token of state.a8.stale) expect(isToken(token, count), `${item.name}: a8.stale ${token}`).toBe(true);
  for (const entry of state.a8.missing) {
    const parts = entry.split(":");
    expect(parts.length === 2 && isDate(parts[0]) && isToken(parts[1], count), `${item.name}: a8.missing ${entry}`).toBe(true);
  }
  for (const entry of state.a10.conflicts) expect(isFact(entry.path, count), `${item.name}: a10.conflicts ${entry.path}`).toBe(true);
}

describe("amounts, identifiers and member slots", () => {
  test("the grammar checks can fail: a ticker in a member slot, an amount, a long digit run", () => {
    const sample: Firing = {
      rule: "A8",
      key: "A8:stale:m1:2027-01-22",
      thread: "A8:stale:m1",
      severity: "notice",
      text: { title: "", happened: "", notMeaning: "", detail: "", footer: FOOTER },
    };
    expect(keyParses(sample, 1)).toBe(true);
    expect(threadParses(sample, 1)).toBe(true);
    for (const slot of ["A8", "M1", "OBS", "m0", "m01", "m2", "TSTA", ""]) {
      expect(keyParses({ ...sample, key: `A8:stale:${slot}:2027-01-22` }, 1), slot).toBe(false);
      expect(keyParses({ ...sample, key: `A8:missing:2027-01-22:${slot}` }, 1), slot).toBe(false);
      expect(threadParses({ ...sample, thread: `A8:stale:${slot}` }, 1), slot).toBe(false);
      expect(isFact(`underlyings.members.${slot}.initial`, 1), slot).toBe(false);
    }
    expect(keyParses({ ...sample, key: "A8:stale:m1:2027-02-30" }, 1)).toBe(false);
    expect(keyParses({ ...sample, rule: "A10", key: "A10:dates.maturity:01" }, 1)).toBe(false);
    expect(keyParses({ ...sample, rule: "A10", key: "A10:dates.maturity" }, 1)).toBe(false);
    expect(keyParses({ ...sample, rule: "A10", key: `A10:dates.maturity:${String(10 ** 8)}` }, 1)).toBe(true);
    expect(keyParses({ ...sample, rule: "A10", key: `A10:underlyings.members[0].initial:1` }, 1)).toBe(false);
    expect(NINE_DIGITS.test(String(10 ** 8))).toBe(true);
    expect(NINE_DIGITS.test("100,000,000.0%")).toBe(false);
    expect(COPY_WORD.test("on hold.")).toBe(true);
    expect(COPY_WORD.test("BUY 2")).toBe(true);
    expect(COPY_WORD.test("threshold")).toBe(false);
  });

  test("no $ outside detail, no run of nine digits, and every key, thread and state entry parses", () => {
    for (const item of all()) checkGrammar(item);
  });

  test("a long count is a number in its key, not an identifier", () => {
    const long = allFirings(all()).filter((firing) => firing.rule === "A10" && NINE_DIGITS.test(firing.key));
    expect(long.map((firing) => firing.key)).toEqual([`A10:dates.maturity:${String(10 ** 8)}`]);
  });

  test("the adversarial members each fire A8 stale and A8 missing, by token", () => {
    const item = all().find((entry) => entry.name.startsWith("adversarial members, stale and missing"));
    if (item === undefined) throw new Error("no adversarial case");
    const fired = firingsOf(item.result, "A8");
    expect(ADVERSARIAL).toHaveLength(12);
    expect(CHECKED_TICKER).toHaveLength(9);
    ADVERSARIAL.forEach(({ ticker, safe }, index) => {
      const token = `m${String(index + 1)}`;
      const name = safe ? ticker : `underlying ${String(index + 1)}`;
      const stale = fired.find((firing) => firing.key === `A8:stale:${token}:${ADVERSARIAL_DAY}`);
      const missing = fired.find((firing) => firing.key === `A8:missing:${ADVERSARIAL_DAY}:${token}`);
      expect(stale?.thread, token).toBe(`A8:stale:${token}`);
      expect(stale?.severity, token).toBe("notice");
      expect(stale?.text.title, token).toBe(`No recent close for ${name}`);
      expect(stale?.text.happened, token).toBe(`The latest close for ${name} is none.`);
      expect(missing?.thread, token).toBe(`obs:${ADVERSARIAL_DAY}`);
      expect(missing?.severity, token).toBe("critical");
      expect(missing?.text.happened, token).toBe(`No close for ${name} on ${ADVERSARIAL_DAY}, an observation date.`);
    });
    expect(fired).toHaveLength(24);
    const tokens = ADVERSARIAL.map((_, index) => `m${String(index + 1)}`).sort();
    expect(item.result.state.a8.stale).toEqual(tokens);
    expect(item.result.state.a8.missing).toEqual(tokens.map((token) => `${ADVERSARIAL_DAY}:${token}`).sort());
    expect(item.result.state.members).toEqual(ADVERSARIAL.map((member) => member.ticker));
  });

  test("an unsafe ticker is never printed, as the worst member of a band entry, a result or a call either", () => {
    ADVERSARIAL.forEach(({ ticker, safe }, index) => {
      const found = all().filter((entry) => entry.name.startsWith(`adversarial member ${String(index + 1)} as the worst`));
      expect(found).toHaveLength(3);
      const name = safe ? ticker : `underlying ${String(index + 1)}`;
      const texts = found.flatMap((entry) => firingsOf(entry.result, "A1", "A3", "A4")).map((firing) => firing.text.happened);
      expect(texts, ticker).toEqual([
        `${name} closed at 75.0% of its initial level on 2027-01-21.`,
        // The band entry is a High this near maturity, so it sorts before the result's Notice.
        `${name} closed at 59.0% of its initial level on ${ADVERSARIAL_DAY}.`,
        `Worst ${name} at 90.0% on ${ADVERSARIAL_DAY}.`,
        `Worst ${name} at 101.0%, at or above the call level.`,
      ]);
    });
  });

  test("a ticker equal to an identifier or to the issuer appears in no text field, in any case", () => {
    const adversarial = all().filter((entry) => entry.name.startsWith("adversarial"));
    const fields = adversarial.flatMap((entry) => entry.result.firings).flatMap((firing) => Object.values(firing.text));
    expect(fields.length).toBeGreaterThan(200);
    for (const ticker of [IDENTIFIER_TICKER, ISSUER_TICKER]) {
      expect(ticker).toBe(ticker.toUpperCase());
      for (const field of fields) expect(field.toLowerCase().includes(ticker.toLowerCase()), `${ticker} in: ${field}`).toBe(false);
    }
    expect(ISSUER_TICKER).toHaveLength(6);
    // The issuer-equal ticker equals no identifier, and the identifier-equal one differs from the issuer.
    const terms = adversarialTerms();
    expect(terms.identifiers).toEqual({ cusip: primary(IDENTIFIER_TICKER) });
    expect(terms.issuer).toEqual(primary(ISSUER_TICKER.toLowerCase()));
    // The members named by position are the ones the test meant.
    const position = (ticker: string): number => ADVERSARIAL.findIndex((member) => member.ticker === ticker) + 1;
    expect(fields).toContain(`No recent close for underlying ${String(position(IDENTIFIER_TICKER))}`);
    expect(fields).toContain(`No recent close for underlying ${String(position(ISSUER_TICKER))}`);
  });

  test("the formatter is never given the identifiers or the issuer", () => {
    // A marker built here, which occurs in no fixed copy.
    const marker = ["Zq", "x".repeat(3), "Jv"].join("");
    const withValues = (issuer: string): Change => (terms) => {
      // The adversarial terms keep their own values: there a ticker is screened against them.
      if (terms.identifiers !== undefined) return terms;
      return { ...terms, issuer: primary(issuer), identifiers: { cusip: primary(`${marker}C`), isin: primary(`${marker}I`) } };
    };
    const marked = cases(withValues(marker));
    const worded = cases(withValues("Observation"));
    expect(marked.length).toBe(all().length);
    let compared = 0;
    for (const item of marked) {
      for (const firing of item.result.firings) {
        for (const value of [...Object.values(firing.text), firing.key, firing.thread]) {
          expect(value.includes(marker), `${item.name}: ${firing.key}: ${value}`).toBe(false);
        }
      }
      expect(JSON.stringify(item.result.state).includes(marker), item.name).toBe(false);
    }
    // What the formatter was handed, call by call, printed or not: one argument, holding its rule's
    // own fields and no other, and no string in it that the terms hold as an issuer or an identifier.
    let handed = 0;
    const held = new Set<string>();
    for (const item of marked) {
      expect(item.given.length, item.name).toBe(item.result.firings.length);
      const values = identifying(item.input.terms);
      expect(values.length, item.name).toBeGreaterThan(1);
      for (const value of values) held.add(value);
      for (const given of item.given) {
        expect(given, item.name).toHaveLength(1);
        const fields = FORMATTER_FIELDS[fieldsOf(given[0])];
        expect(fields, `${item.name}: ${fieldsOf(given[0])}`).toBeDefined();
        expect(Object.keys(given[0] as object).sort(), item.name).toEqual(fields);
        for (const text of stringsIn(given)) {
          for (const value of [marker, ...values]) {
            expect(text.toLowerCase().includes(value.toLowerCase()), `${item.name}: ${value} in ${text}`).toBe(false);
          }
        }
        handed += 1;
      }
    }
    expect(handed).toBeGreaterThan(150);
    // The values looked for are the ones set above, and the adversarial terms' own.
    for (const value of [marker, `${marker}C`, `${marker}I`, ISSUER_TICKER.toLowerCase(), IDENTIFIER_TICKER]) expect(held, value).toContain(value);
    // The checks on what was handed over can fail: a field too many, and a value under a field it has.
    const sample = marked.flatMap((item) => item.given).find((given) => fieldsOf(given[0]) === "A9 escalation");
    if (sample === undefined) throw new Error("no A9 escalation was handed to the formatter");
    const extra = { ...(sample[0] as object), issuer: primary(marker) };
    expect(Object.keys(extra).sort()).not.toEqual(FORMATTER_FIELDS["A9 escalation"]);
    expect(stringsIn([extra]).some((text) => text.includes(marker))).toBe(true);
    expect(stringsIn([{ paths: [`${marker}C`] }])).toEqual(["paths", `${marker}C`]);
    marked.forEach((item, index) => {
      const other = worded[index];
      expect(other?.name).toBe(item.name);
      expect(other?.result.firings, item.name).toEqual(item.result.firings);
      // The same arguments too, whatever the issuer says: it does not reach the formatter unprinted either.
      expect(other?.given, item.name).toEqual(item.given);
      compared += item.result.firings.length;
    });
    expect(compared).toBeGreaterThan(150);
    // The fixed word is in the copy, so the comparison would catch an issuer that reached the text.
    expect(marked.flatMap((item) => item.result.firings).some((firing) => firing.text.title.includes("Observation"))).toBe(true);
    // And the values were really set: a conflict in the issuer is reported, by path, without them.
    const conflicted = buildTerms();
    conflicted.issuer = conflict(marker, `${marker}2`);
    const reported = alertsOf(evaluateAlerts(inputOf(conflicted, buildView("2027-01-05"), closesThrough(["TSTA", "TSTB"], "2027-01-05")), null, calendar));
    expect(firingsOf(reported, "A10").map((firing) => firing.text.title)).toEqual(["Conflicting values for issuer"]);
    expect(JSON.stringify(reported.firings).includes(marker)).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
// The unverified cap
// ---------------------------------------------------------------------------------------------

describe("the unverified cap", () => {
  const OBS = "2027-01-22";
  const base = (): Terms => buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: "2027-02-24" });
  const earlier: RowView[] = [notCalled(0, "2026-10-22")];
  const live: ViewOptions = { rows: earlier, next: { kind: "call", scheduleIndex: 1, date: OBS, evidenced: true } };
  const result: ViewOptions = { rows: [...earlier, notCalled(1, OBS)], next: null };
  const wasCalled: ViewOptions = { status: "called", rows: [...earlier, called(1, OBS, 105000)], next: null };
  const missing: ViewOptions = { status: "unknown", rows: [...earlier, closeMissing(1, OBS)], next: null, worst: null };
  const severities = (terms: Terms, asOf: string, view: ViewOptions, rule: string, closes?: readonly Close[]): string[] =>
    firingsOf(alertsOf(evaluateAlerts(inputOf(terms, buildView(asOf, view), closes ?? closesThrough(tickers(terms), asOf)), null, calendar)), rule).map(
      (firing) => `${firing.key} ${firing.severity}`,
    );
  const unverified = (): Terms => {
    const terms = base();
    terms.call.level = documented(10000);
    return terms;
  };

  test("verified inputs: A1 High near maturity, the reminders Notice and High, the result Notice", () => {
    expect(severities(base(), "2027-01-21", { ...live, worst: "3/4" }, "A1")).toEqual(["A1:watch:2027-01-21 high"]);
    expect(severities(base(), "2027-01-15", live, "A3")).toEqual([`A3:${OBS}:t5 notice`]);
    expect(severities(base(), "2027-01-21", live, "A3")).toEqual([`A3:${OBS}:t1 high`]);
    expect(severities(base(), OBS, result, "A3")).toEqual([`A3:${OBS}:result notice`]);
  });

  test("an unverified input caps A1, an A3 reminder and an A3 result at Info", () => {
    expect(severities(unverified(), "2027-01-21", { ...live, worst: "3/4", metricsUnverified: ["call.level"] }, "A1")).toEqual(["A1:watch:2027-01-21 info"]);
    expect(severities(unverified(), "2027-01-15", live, "A3")).toEqual([`A3:${OBS}:t5 info`]);
    expect(severities(unverified(), "2027-01-21", live, "A3")).toEqual([`A3:${OBS}:t1 info`]);
    expect(severities(unverified(), OBS, result, "A3")).toEqual([`A3:${OBS}:result info`]);
  });

  test("an unverified input never caps A4 or A8's missing close", () => {
    expect(severities(unverified(), OBS, wasCalled, "A4")).toEqual([`A4:${OBS} high`]);
    const everything = unverified();
    everything.dates.observation_schedule = [documented("2026-10-22"), documented(OBS)];
    everything.dates.final_valuation = documented("2027-02-24");
    everything.dates.maturity = documented("2027-03-01");
    everything.underlyings.performance_rounding = documented("half-up-4dp");
    for (const member of everything.underlyings.members) member.initial = documented("100");
    expect(severities(everything, OBS, wasCalled, "A4")).toEqual([`A4:${OBS} high`]);
    const closes = without(closesThrough(["TSTA", "TSTB"], OBS), "TSTB", OBS);
    expect(severities(everything, OBS, missing, "A8", closes)).toEqual([`A8:missing:${OBS}:m2 critical`]);
    expect(severities(base(), OBS, missing, "A8", closes)).toEqual([`A8:missing:${OBS}:m2 critical`]);
  });

  test("an unverified term that is not a rule's input does not cap it", () => {
    const premium = base();
    premium.premium.rate_per_year = documented(1000);
    expect(severities(premium, OBS, result, "A3")).toEqual([`A3:${OBS}:result notice`]);
    expect(severities(premium, "2027-01-21", live, "A3")).toEqual([`A3:${OBS}:t1 high`]);
    expect(severities(premium, "2027-01-21", { ...live, worst: "3/4" }, "A1")).toEqual(["A1:watch:2027-01-21 high"]);
    // An estimated schedule makes dates.observation_schedule unverified as a whole, but a result on
    // its stated first date rests on that date's own term, which is primary.
    const estimatedSchedule = buildTerms({ maturity: "2028-03-01", schedule: null, firstCall: OBS, finalValuation: "2028-02-24" });
    const first: ViewOptions = { rows: [notCalled(0, OBS)], next: null };
    expect(severities(estimatedSchedule, OBS, first, "A3")).toEqual([`A3:${OBS}:result notice`]);
    expect(severities(estimatedSchedule, OBS, first, "A9")).toEqual([`A9:weekly:${OBS} notice`]);
  });

  test("an unverified payout input marks A4's amount provisional and leaves its severity High", () => {
    for (const [path, change] of [
      ["premium.rate_per_year", (terms: Terms) => (terms.premium.rate_per_year = documented(1000))],
      ["premium.accrual", (terms: Terms) => (terms.premium.accrual = documented("simple"))],
      ["call.non_call_months", (terms: Terms) => (terms.call.non_call_months = documented(6))],
      ["call.frequency", (terms: Terms) => (terms.call.frequency = documented("quarterly"))],
    ] as const) {
      const terms = base();
      change(terms);
      const fired = firingsOf(alertsOf(evaluateAlerts(inputOf(terms, buildView(OBS, wasCalled), closesThrough(["TSTA", "TSTB"], OBS)), null, calendar)), "A4");
      expect(fired.map((firing) => firing.severity), path).toEqual(["high"]);
      expect(fired[0]?.text.title, path).toBe(`Call condition met on ${OBS}`);
      expect(fired[0]?.text.happened, path).toBe("Worst TSTA at 101.0%, at or above the call level.");
      expect(fired[0]?.text.detail, path).toBe(`Expected payout (provisional): $1,050.00 per $1,000.00. Unverified: ${path}.`);
    }
    const plain = firingsOf(alertsOf(evaluateAlerts(inputOf(base(), buildView(OBS, wasCalled), closesThrough(["TSTA", "TSTB"], OBS)), null, calendar)), "A4");
    expect(plain[0]?.text.detail).toBe("Expected payout: $1,050.00 per $1,000.00.");
  });
});

// ---------------------------------------------------------------------------------------------
// The same input twice, and shuffled input
// ---------------------------------------------------------------------------------------------

test("the same input twice, the second with the first's state, gives no firing and the same state", () => {
  let checked = 0;
  for (const item of all()) {
    const again = alertsOf(evaluateAlerts(item.input, item.result.state, calendar));
    expect(again.firings, item.name).toEqual([]);
    expect(again.state, item.name).toEqual(item.result.state);
    // And a third time, from the second's state, which is the same.
    expect(alertsOf(evaluateAlerts(item.input, again.state, calendar)).state, item.name).toEqual(item.result.state);
    if (item.result.firings.length > 0) checked += 1;
  }
  expect(checked).toBeGreaterThan(100);
});

/** A deep copy with every conflict's candidates reversed. */
function reversedCandidates<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => reversedCandidates(item)) as T;
  if (typeof value === "object" && value !== null) {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = key === "candidates" && Array.isArray(item) ? [...item].reverse().map((entry) => reversedCandidates(entry)) : reversedCandidates(item);
    }
    return copy as T;
  }
  return value;
}

test("shuffling closes and each conflict's candidates changes nothing in the result", () => {
  let withConflict = 0;
  let withCloses = 0;
  for (const item of all()) {
    const closes = [...item.input.closes];
    const reversed = [...closes].reverse();
    // Interleaved from both ends, so neither tickers nor dates stay in order.
    const mixed: Close[] = [];
    for (let low = 0, high = closes.length - 1; low <= high; low += 1, high -= 1) {
      const a = closes[high];
      const b = closes[low];
      if (a !== undefined) mixed.push(a);
      if (b !== undefined && low !== high) mixed.push(b);
    }
    expect(mixed.length, item.name).toBe(closes.length);
    const terms = reversedCandidates(item.input.terms);
    if (JSON.stringify(terms) !== JSON.stringify(item.input.terms)) withConflict += 1;
    if (closes.length > 2) withCloses += 1;
    for (const shuffled of [reversed, mixed]) {
      expect(evaluateAlerts({ ...item.input, closes: shuffled }, item.prior, calendar), item.name).toEqual(item.result);
      expect(evaluateAlerts({ ...item.input, terms, closes: shuffled }, item.prior, calendar), item.name).toEqual(item.result);
    }
  }
  expect(withConflict).toBeGreaterThan(15);
  expect(withCloses).toBeGreaterThan(100);
});
