import { describe, expect, test } from "vitest";
import type { Term, Terms } from "../terms/types.ts";
import { evaluateAlerts } from "./evaluate.ts";
import { FOOTER } from "./text.ts";
import {
  alertsOf,
  brief,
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
  listedValues,
  notCalled,
  primary,
  stateOf,
  unknownTerm,
  without,
  type Alerts,
  type Close,
  type ViewOptions,
} from "./types.test.ts";
import type { AlertState, Band, Firing, NextView, Ratio, RowView, Severity } from "./types.ts";

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

function gcd(left: bigint, right: bigint): bigint {
  let a = left;
  let b = right;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

function fraction(numerator: bigint, denominator: bigint): Ratio {
  const divisor = gcd(numerator, denominator);
  return `${(numerator / divisor).toString()}/${(denominator / divisor).toString()}`;
}

function parts(ratio: Ratio): [bigint, bigint] {
  const [p, q] = ratio.split("/");
  return [BigInt(p ?? "0"), BigInt(q ?? "1")];
}

const MILLION = 1000000n;

/** One part in a million above (+1) or below (-1) a level. */
function nudge(ratio: Ratio, direction: 1 | -1): Ratio {
  const [p, q] = parts(ratio);
  return fraction(p * MILLION + BigInt(direction) * q, q * MILLION);
}

function times(ratio: Ratio, numerator: bigint, denominator: bigint): Ratio {
  const [p, q] = parts(ratio);
  return fraction(p * numerator, q * denominator);
}

function members(terms: Terms): string[] {
  return terms.underlyings.members.map((member) => member.ticker);
}

function run(terms: Terms, asOf: string, prior: AlertState | null, options: ViewOptions = {}, closes?: readonly Close[]): Alerts {
  const view = buildView(asOf, options);
  return alertsOf(evaluateAlerts(inputOf(terms, view, closes ?? closesThrough(members(terms), asOf)), prior, calendar));
}

const FINAL_ONLY = "The barrier is tested only on the final valuation date.";
const PAUSE = "Barrier alerts for this note pause until every underlying has a current close on the latest close date.";

const A1_TITLES = { watch: "Worst-of in Watch band", elevated: "Worst-of in Elevated band", below: "Worst-of below the barrier" } as const;

interface A1Wording {
  severity: Severity;
  /** What follows the sentence when the firing is provisional; absent when it is not. */
  suffix?: string;
  notMeaning?: string;
}

function a1Firing(band: Exclude<Band, "none">, asOf: string, printed: string, wording: A1Wording): Firing {
  return {
    rule: "A1",
    key: `A1:${band}:${asOf}`,
    thread: "A1",
    severity: wording.severity,
    text: {
      title: wording.suffix === undefined ? A1_TITLES[band] : `${A1_TITLES[band]} (provisional)`,
      happened: `TSTA closed at ${printed} of its initial level on ${asOf}.${wording.suffix ?? ""}`,
      notMeaning: wording.notMeaning ?? FINAL_ONLY,
      detail: "",
      footer: FOOTER,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// AC1: bands and exits
// ---------------------------------------------------------------------------------------------

/** The band after one run at level `w`, from a prior band, at barrier `b`. */
function bandAfter(b: Ratio, w: Ratio, before: Band): { band: Band; fired: string[] } {
  const terms = buildTerms();
  const prior = before === "none" ? null : stateOf(terms, "2027-01-04", { a1: { band: before, lastFired: { band: before, date: "2027-01-04" } } });
  const result = run(terms, "2027-01-05", prior, { worst: w, barrier: b });
  return { band: result.state.a1.band, fired: firingsOf(result, "A1").map((firing) => firing.key) };
}

describe("AC1: the raw bands at b = 3/5", () => {
  const TABLE: Array<[w: Ratio, band: Band, note: string]> = [
    ["4/5", "none", ""],
    ["3/4", "watch", "5b/4, on the line"],
    ["3001/4000", "none", "just above"],
    ["33/50", "elevated", "11b/10, on the line"],
    ["3/5", "elevated", "b itself is not Below"],
    ["599999/1000000", "below", ""],
  ];
  for (const [w, band, note] of TABLE) {
    test(`w = ${w} is ${band} ${note}`, () => {
      const after = bandAfter("3/5", w, "none");
      expect(after.band).toBe(band);
      // A first run inside a band is an entry, and fires; outside every band nothing fires.
      expect(after.fired).toEqual(band === "none" ? [] : [`A1:${band}:2027-01-05`]);
    });
  }
  test("the table has the spec's six rows", () => {
    expect(TABLE).toHaveLength(6);
  });
});

// The spec's table of lines and exits (Frozen values, Bands and exits), row for row.
const LINES: Array<{ b: Ratio; watch: Ratio; elevated: Ratio; watchExit: Ratio; elevatedExit: Ratio; belowExit: Ratio }> = [
  { b: "1/2", watch: "5/8", elevated: "11/20", watchExit: "13/20", elevatedExit: "23/40", belowExit: "21/40" },
  { b: "3/5", watch: "3/4", elevated: "33/50", watchExit: "39/50", elevatedExit: "69/100", belowExit: "63/100" },
  { b: "7/10", watch: "7/8", elevated: "77/100", watchExit: "91/100", elevatedExit: "161/200", belowExit: "147/200" },
];

describe("AC1: lines and exits at each barrier", () => {
  for (const row of LINES) {
    const at = `b = ${row.b}`;

    test(`${at}: the frozen lines and exits are the barrier's multiples`, () => {
      expect(times(row.b, 5n, 4n)).toBe(row.watch);
      expect(times(row.b, 11n, 10n)).toBe(row.elevated);
      expect(times(row.b, 13n, 10n)).toBe(row.watchExit);
      expect(times(row.b, 23n, 20n)).toBe(row.elevatedExit);
      expect(times(row.b, 21n, 20n)).toBe(row.belowExit);
    });

    test(`${at}: the Watch line ${row.watch} is inside Watch, and a millionth above it is not`, () => {
      expect(bandAfter(row.b, row.watch, "none").band).toBe("watch");
      expect(bandAfter(row.b, nudge(row.watch, 1), "none").band).toBe("none");
      expect(bandAfter(row.b, nudge(row.watch, -1), "none").band).toBe("watch");
    });

    test(`${at}: the Elevated line ${row.elevated} is inside Elevated, and a millionth above it is Watch`, () => {
      expect(bandAfter(row.b, row.elevated, "none").band).toBe("elevated");
      expect(bandAfter(row.b, nudge(row.elevated, 1), "none").band).toBe("watch");
      expect(bandAfter(row.b, nudge(row.elevated, -1), "none").band).toBe("elevated");
    });

    test(`${at}: the barrier itself is not Below, and a millionth under it is`, () => {
      expect(bandAfter(row.b, row.b, "none").band).toBe("elevated");
      expect(bandAfter(row.b, nudge(row.b, 1), "none").band).toBe("elevated");
      expect(bandAfter(row.b, nudge(row.b, -1), "none").band).toBe("below");
    });

    test(`${at}: Watch is left only strictly above its exit ${row.watchExit}`, () => {
      expect(bandAfter(row.b, row.watchExit, "watch")).toEqual({ band: "watch", fired: [] });
      expect(bandAfter(row.b, nudge(row.watchExit, 1), "watch")).toEqual({ band: "none", fired: [] });
      expect(bandAfter(row.b, nudge(row.watchExit, -1), "watch")).toEqual({ band: "watch", fired: [] });
    });

    test(`${at}: Elevated is left only strictly above its exit ${row.elevatedExit}`, () => {
      expect(bandAfter(row.b, row.elevatedExit, "elevated")).toEqual({ band: "elevated", fired: [] });
      expect(bandAfter(row.b, nudge(row.elevatedExit, 1), "elevated")).toEqual({ band: "watch", fired: [] });
      expect(bandAfter(row.b, nudge(row.elevatedExit, -1), "elevated")).toEqual({ band: "elevated", fired: [] });
    });

    test(`${at}: Below is left only strictly above its exit ${row.belowExit}`, () => {
      expect(bandAfter(row.b, row.belowExit, "below")).toEqual({ band: "below", fired: [] });
      expect(bandAfter(row.b, nudge(row.belowExit, 1), "below")).toEqual({ band: "elevated", fired: [] });
      expect(bandAfter(row.b, nudge(row.belowExit, -1), "below")).toEqual({ band: "below", fired: [] });
    });
  }

  test("the table has the spec's three barriers", () => {
    expect(LINES.map((row) => row.b)).toEqual(["1/2", "3/5", "7/10"]);
  });

  test("bands are decided on the exact ratios, not on the printed percentage", () => {
    // 6004/10000 prints 60.0%, as the barrier 6005/10000 does, and is below it.
    const result = run(buildTerms(), "2027-01-05", null, { worst: "6004/10000", barrier: "6005/10000" });
    expect(result.state.a1.band).toBe("below");
    expect(result.firings[0]?.text.title).toBe("Worst-of below the barrier");
    expect(result.firings[0]?.text.happened).toBe("TSTA closed at 60.0% of its initial level on 2027-01-05.");
  });

  test("a ratio wider than a double is compared exactly", () => {
    // b = 3/5 and w one part in 10^30 below it: a double reads the two as equal.
    const wide = 10n ** 30n;
    expect(bandAfter("3/5", fraction(3n * wide - 5n, 5n * wide), "none").band).toBe("below");
    expect(bandAfter("3/5", fraction(3n * wide + 5n, 5n * wide), "none").band).toBe("elevated");
  });
});

// ---------------------------------------------------------------------------------------------
// AC3: sequences S1, S1b, S1c, S1d, S1e
// ---------------------------------------------------------------------------------------------

type Entered = Exclude<Band, "none">;

interface Step {
  asOf: string;
  w: Ratio;
  band: Band;
  /** The band A1 fires, with the percentage its text prints. */
  fires?: [Entered, string];
  /** The band whose entry is suppressed as a repeat. */
  noRepeat?: Entered;
  /** `lastFired` after the run. */
  last: [Entered, string] | null;
}

// The spec's Sequence S1, row for row.
const S1: Step[] = [
  { asOf: "2027-01-04", w: "4/5", band: "none", last: null },
  { asOf: "2027-01-05", w: "3/4", band: "watch", fires: ["watch", "75.0%"], last: ["watch", "2027-01-05"] },
  { asOf: "2027-01-06", w: "77/100", band: "watch", last: ["watch", "2027-01-05"] },
  { asOf: "2027-01-07", w: "79/100", band: "none", last: ["watch", "2027-01-05"] },
  { asOf: "2027-01-08", w: "37/50", band: "watch", noRepeat: "watch", last: ["watch", "2027-01-05"] },
  { asOf: "2027-01-11", w: "33/50", band: "elevated", fires: ["elevated", "66.0%"], last: ["elevated", "2027-01-11"] },
  { asOf: "2027-01-12", w: "69/100", band: "elevated", last: ["elevated", "2027-01-11"] },
  { asOf: "2027-01-13", w: "7/10", band: "watch", last: ["elevated", "2027-01-11"] },
  { asOf: "2027-01-14", w: "5999/10000", band: "below", fires: ["below", "59.9%"], last: ["below", "2027-01-14"] },
  { asOf: "2027-01-15", w: "4/5", band: "none", last: ["below", "2027-01-14"] },
  { asOf: "2027-01-19", w: "3/4", band: "watch", noRepeat: "watch", last: ["below", "2027-01-14"] },
  { asOf: "2027-01-20", w: "4/5", band: "none", last: ["below", "2027-01-14"] },
  { asOf: "2027-01-22", w: "3/4", band: "watch", fires: ["watch", "75.0%"], last: ["watch", "2027-01-22"] },
];

const S1B: Step[] = [
  { asOf: "2027-02-01", w: "59/100", band: "below", fires: ["below", "59.0%"], last: ["below", "2027-02-01"] },
  { asOf: "2027-02-02", w: "67/100", band: "elevated", last: ["below", "2027-02-01"] },
  { asOf: "2027-02-03", w: "33/50", band: "elevated", last: ["below", "2027-02-01"] },
  { asOf: "2027-02-04", w: "7/10", band: "watch", last: ["below", "2027-02-01"] },
  { asOf: "2027-02-05", w: "4/5", band: "none", last: ["below", "2027-02-01"] },
  { asOf: "2027-02-09", w: "59/100", band: "below", fires: ["below", "59.0%"], last: ["below", "2027-02-09"] },
  { asOf: "2027-02-10", w: "4/5", band: "none", last: ["below", "2027-02-09"] },
];

const S1C: Step[] = [
  { asOf: "2027-03-01", w: "37/50", band: "watch", fires: ["watch", "74.0%"], last: ["watch", "2027-03-01"] },
  { asOf: "2027-03-02", w: "19/25", band: "watch", last: ["watch", "2027-03-01"] },
  { asOf: "2027-03-03", w: "4/5", band: "none", last: ["watch", "2027-03-01"] },
];

interface SequenceOptions {
  terms?: (asOf: string) => Terms;
  view?: (asOf: string) => ViewOptions;
  wording?: A1Wording;
  /** Compare the whole result; otherwise A1's firings, suppressions and state only. */
  whole?: boolean;
}

function a1State(step: Step): AlertState["a1"] {
  return { band: step.band, lastFired: step.last === null ? null : { band: step.last[0], date: step.last[1] } };
}

/** Runs a sequence, carrying the state, and compares each day with its row. */
function runSequence(steps: readonly Step[], options: SequenceOptions = {}): void {
  const wording = options.wording ?? { severity: "notice" };
  let state: AlertState | null = null;
  for (const step of steps) {
    const terms = options.terms === undefined ? buildTerms() : options.terms(step.asOf);
    const result = run(terms, step.asOf, state, { worst: step.w, ...(options.view === undefined ? {} : options.view(step.asOf)) });
    const firings = step.fires === undefined ? [] : [a1Firing(step.fires[0], step.asOf, step.fires[1], wording)];
    const suppressed = step.noRepeat === undefined ? [] : [{ rule: "A1", key: `A1:${step.noRepeat}:${step.asOf}`, reason: "no-repeat" }];
    const label = `on ${step.asOf}`;
    expect(firingsOf(result, "A1"), label).toEqual(firings);
    expect(result.suppressed.filter((entry) => entry.rule === "A1"), label).toEqual(suppressed);
    expect(result.state.a1, label).toEqual(a1State(step));
    if (options.whole !== false) {
      expect(result.firings, label).toEqual(firings);
      expect(result.suppressed, label).toEqual(suppressed);
      expect(result.skipped, label).toEqual([]);
      expect(result.state, label).toEqual(stateOf(terms, step.asOf, { a1: a1State(step) }));
    }
    state = result.state;
  }
}

describe("AC3: sequence S1", () => {
  test("the sequence has the spec's thirteen days", () => {
    expect(S1).toHaveLength(13);
    expect(S1.filter((step) => step.fires !== undefined).map((step) => step.asOf)).toEqual(["2027-01-05", "2027-01-11", "2027-01-14", "2027-01-22"]);
    expect(S1.filter((step) => step.noRepeat !== undefined).map((step) => step.asOf)).toEqual(["2027-01-08", "2027-01-19"]);
  });

  test("S1: each day's firings, suppressions and state, carrying the state", () => {
    runSequence(S1);
  });

  test("S1 with maturity 2027-12-31: each firing is a High", () => {
    runSequence(S1, { terms: () => buildTerms({ maturity: "2027-12-31", finalValuation: "2027-12-28" }), wording: { severity: "high" } });
  });

  test("the High starts on maturity minus twelve months, and not the day before", () => {
    // Maturity 2028-01-05: its twelve-month line is 2027-01-05.
    const on = run(buildTerms({ maturity: "2028-01-05", finalValuation: "2028-01-03" }), "2027-01-05", null, { worst: "3/4" });
    expect(brief(on.firings)).toEqual(["A1 A1:watch:2027-01-05 A1 high"]);
    const before = run(buildTerms({ maturity: "2028-01-06", finalValuation: "2028-01-03" }), "2027-01-05", null, { worst: "3/4" });
    expect(brief(before.firings)).toEqual(["A1 A1:watch:2027-01-05 A1 notice"]);
    // Month arithmetic clamps to the month's end: 2028-02-29 minus twelve months is 2027-02-28.
    const leap = buildTerms({ maturity: "2028-02-29", finalValuation: "2028-02-25" });
    expect(brief(run(leap, "2027-02-26", null, { worst: "3/4" }).firings)).toEqual(["A1 A1:watch:2027-02-26 A1 notice"]);
    expect(brief(run(leap, "2027-03-01", null, { worst: "3/4" }).firings)).toEqual(["A1 A1:watch:2027-03-01 A1 high"]);
  });

  test("S1 with one member's initial at document: each firing is Info, provisional", () => {
    runSequence(S1, {
      terms: () => {
        const terms = buildTerms();
        const first = terms.underlyings.members[0];
        if (first !== undefined) first.initial = documented("100");
        return terms;
      },
      view: () => ({ metricsUnverified: ["underlyings.members[0].initial"] }),
      wording: { severity: "info", suffix: " Unverified: underlyings.members[0].initial." },
      whole: false,
    });
  });

  test("S1 with maturity at document: each firing is Info, provisional", () => {
    runSequence(S1, {
      terms: () => {
        const terms = buildTerms();
        terms.dates.maturity = documented("2030-06-28");
        return terms;
      },
      wording: { severity: "info", suffix: " Unverified: dates.maturity." },
      whole: false,
    });
  });

  test("S1 with maturity at document and inside twelve months: Info, never High", () => {
    runSequence(S1, {
      terms: () => {
        const terms = buildTerms({ finalValuation: "2027-12-28" });
        terms.dates.maturity = documented("2027-12-31");
        return terms;
      },
      wording: { severity: "info", suffix: " Unverified: dates.maturity." },
      whole: false,
    });
  });

  test("S1 with an earlier row whose listed date is at document: each firing is Info, naming that date", () => {
    runSequence(S1, {
      terms: () => {
        const terms = buildTerms();
        terms.dates.observation_schedule = [documented("2026-12-01"), primary("2027-06-01"), primary("2027-12-01")];
        return terms;
      },
      view: () => ({ rows: [notCalled(0, "2026-12-01")] }),
      wording: { severity: "info", suffix: " Unverified: dates.observation_schedule[0]." },
      whole: false,
    });
  });

  test("S1 with that row dated 2027-01-05, in the views from that day on: a row dated on asOf counts", () => {
    runSequence(S1, {
      terms: () => {
        const terms = buildTerms({ firstCall: "2027-01-05" });
        terms.dates.observation_schedule = [documented("2027-01-05"), primary("2027-06-01"), primary("2027-12-01")];
        return terms;
      },
      view: (asOf) => ({ rows: asOf >= "2027-01-05" ? [notCalled(0, "2027-01-05")] : [] }),
      wording: { severity: "info", suffix: " Unverified: dates.observation_schedule[0]." },
      whole: false,
    });
  });

  test("S1 with barrier.observation at document: Notice as S1, and the barrier is not stated as settled", () => {
    runSequence(S1, {
      terms: () => {
        const terms = buildTerms();
        terms.barrier.observation = documented("final");
        return terms;
      },
      wording: { severity: "notice", notMeaning: "" },
      whole: false,
    });
  });

  test("a barrier that is primary and not final-only is not stated as final-only", () => {
    const terms = buildTerms();
    terms.barrier.observation = primary("daily-close");
    const result = run(terms, "2027-01-05", null, { worst: "3/4" });
    expect(firingsOf(result, "A1")).toEqual([a1Firing("watch", "2027-01-05", "75.0%", { severity: "notice", notMeaning: "" })]);
  });

  test("an unknown status, or no evaluation, makes A1 provisional with its own wording", () => {
    const wording: A1Wording = { severity: "info", suffix: " The note's status is unknown." };
    const unknown = run(buildTerms(), "2027-01-05", null, { worst: "3/4", status: "unknown" });
    expect(firingsOf(unknown, "A1")).toEqual([a1Firing("watch", "2027-01-05", "75.0%", wording)]);
    const view = buildView("2027-01-05", { worst: "3/4" });
    view.evaluation = { kind: "unavailable", reasons: [{ code: "term-unknown" }] };
    const terms = buildTerms();
    const unavailable = alertsOf(evaluateAlerts(inputOf(terms, view, closesThrough(members(terms), "2027-01-05")), null, calendar));
    expect(firingsOf(unavailable, "A1")).toEqual([a1Firing("watch", "2027-01-05", "75.0%", wording)]);
    expect(unavailable.skipped).toEqual([
      { rule: "A3", reason: "evaluation-unavailable" },
      { rule: "A4", reason: "evaluation-unavailable" },
    ]);
  });

  test("a term outside A1's inputs does not cap it", () => {
    const terms = buildTerms();
    terms.premium.rate_per_year = documented(1000);
    terms.issuer = documented("Synthetic Issuer");
    const result = run(terms, "2027-01-05", null, { worst: "3/4" });
    expect(result.firings).toEqual([a1Firing("watch", "2027-01-05", "75.0%", { severity: "notice" })]);
  });
});

describe("AC3: sequences S1b and S1c", () => {
  test("S1b: a rise leaves one band at a time", () => {
    expect(S1B).toHaveLength(7);
    runSequence(S1B);
  });

  test("S1c: a first run inside a band fires, and the rise after it fires nothing", () => {
    expect(S1C).toHaveLength(3);
    runSequence(S1C);
  });
});

describe("AC3: sequence S1d, recovery from a stale spell", () => {
  const terms = buildTerms();
  const staleFiring: Firing = {
    rule: "A8",
    key: "A8:stale:m2:2027-03-08",
    thread: "A8:stale:m2",
    severity: "notice",
    text: { title: "No recent close for TSTB", happened: "The latest close for TSTB is 2027-03-01.", notMeaning: PAUSE, detail: "", footer: FOOTER },
  };
  /** TSTA current, TSTB's latest close on 2027-03-01: five trading days before 2027-03-08. */
  const staleCloses = [...closesThrough(["TSTA"], "2027-03-08"), ...closesThrough(["TSTB"], "2027-03-01")];

  function fromStale(before: AlertState | null, bandBefore: AlertState["a1"]): void {
    const stale = alertsOf(evaluateAlerts(inputOf(terms, buildView("2027-03-08", { worst: "7/10" }), staleCloses), before, calendar));
    expect(stale.firings).toEqual([staleFiring]);
    expect(stale.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    expect(stale.skipped).toEqual([]);
    expect(stale.state).toEqual(stateOf(terms, "2027-03-08", { a1: bandBefore, a8: { stale: ["m2"], missing: [] } }));

    const recovered = run(terms, "2027-03-09", stale.state, { worst: "37/50" });
    const watch = { band: "watch", lastFired: { band: "watch", date: "2027-03-09" } } as const;
    expect(recovered.firings).toEqual([a1Firing("watch", "2027-03-09", "74.0%", { severity: "notice" })]);
    expect(recovered.suppressed).toEqual([]);
    expect(recovered.state).toEqual(stateOf(terms, "2027-03-09", { a1: watch }));

    const next = run(terms, "2027-03-10", recovered.state, { worst: "19/25" });
    expect(next.firings).toEqual([]);
    expect(next.suppressed).toEqual([]);
    expect(next.state).toEqual(stateOf(terms, "2027-03-10", { a1: watch }));
  }

  test("S1d: a stale first run measures nothing, and the next run enters Watch though w rose", () => {
    fromStale(null, { band: "none", lastFired: null });
  });

  test("S1d with a measured first run on 2027-03-05 at 4/5: 2027-03-09 fires the same Watch", () => {
    const first = run(terms, "2027-03-05", null, { worst: "4/5" });
    expect(first.firings).toEqual([]);
    expect(first.state).toEqual(stateOf(terms, "2027-03-05"));
    fromStale(first.state, { band: "none", lastFired: null });
  });

  test("a stale run carries a band it did not measure", () => {
    const first = run(terms, "2027-03-05", null, { worst: "7/10" });
    expect(first.state.a1.band).toBe("watch");
    // 4/5 would leave Watch, and 59/100 would enter Below: a stale run does neither.
    for (const w of ["4/5", "59/100"]) {
      const stale = alertsOf(evaluateAlerts(inputOf(terms, buildView("2027-03-08", { worst: w }), staleCloses), first.state, calendar));
      expect(stale.state.a1).toEqual(first.state.a1);
      expect(firingsOf(stale, "A1")).toEqual([]);
      expect(stale.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    }
  });
});

describe("AC3: sequence S1e, a verified barrier change", () => {
  test("S1e: at b = 7/10 the level 4/5 is in Watch, though w rose from 79/100", () => {
    const before = buildTerms();
    const first = run(before, "2027-03-15", null, { worst: "79/100", barrier: "3/5" });
    expect(first.firings).toEqual([]);
    expect(first.suppressed).toEqual([]);
    expect(first.state).toEqual(stateOf(before, "2027-03-15"));

    const revised = buildTerms({ barrier: 7000 });
    const second = run(revised, "2027-03-16", first.state, { worst: "4/5", barrier: "7/10" });
    expect(second.firings).toEqual([a1Firing("watch", "2027-03-16", "80.0%", { severity: "notice" })]);
    expect(second.suppressed).toEqual([]);
    expect(second.state).toEqual(stateOf(revised, "2027-03-16", { a1: { band: "watch", lastFired: { band: "watch", date: "2027-03-16" } } }));
    // At the old barrier the same level is outside every band.
    expect(run(before, "2027-03-16", first.state, { worst: "4/5", barrier: "3/5" }).firings).toEqual([]);
  });
});

describe("AC3: when A1 runs", () => {
  const terms = buildTerms();

  test("2027-01-16 and 2027-01-18 are not trading days: A1, A3, A4 and A8 are skipped and carry their state", () => {
    const friday = run(terms, "2027-01-15", null, { worst: "3/4" });
    expect(friday.state.a1.band).toBe("watch");
    for (const asOf of ["2027-01-16", "2027-01-18"]) {
      // A level in Below, a called row in the window and no close at all: nothing is read.
      const view = buildView(asOf, { worst: "1/2", status: "called", rows: [called(0, "2027-01-15", 105000)] });
      const result = alertsOf(evaluateAlerts(inputOf(terms, view, []), friday.state, calendar));
      expect(result.firings).toEqual([]);
      expect(result.suppressed).toEqual([]);
      expect(result.skipped).toEqual([
        { rule: "A1", reason: "not-a-trading-day" },
        { rule: "A3", reason: "not-a-trading-day" },
        { rule: "A4", reason: "not-a-trading-day" },
        { rule: "A8", reason: "not-a-trading-day" },
        { rule: "A9", reason: "note-ended" },
      ]);
      expect(result.state).toEqual({ ...friday.state, asOf });
    }
  });

  test("A1 is skipped, with the reason, when metrics are unavailable, and carries its state", () => {
    const before = run(terms, "2027-01-05", null, { worst: "3/4" }).state;
    const result = run(terms, "2027-01-06", before, { worst: null });
    expect(result.skipped).toEqual([{ rule: "A1", reason: "metrics-unavailable" }]);
    expect(result.state.a1).toEqual(before.a1);
    expect(result.firings).toEqual([]);
  });

  test("A1 stops when the note has ended, whatever the level", () => {
    for (const status of ["called", "final-fixed", "matured"] as const) {
      const result = run(terms, "2027-01-05", null, { worst: "1/2", status });
      expect(firingsOf(result, "A1")).toEqual([]);
      expect(result.skipped.filter((entry) => entry.rule === "A1")).toEqual([{ rule: "A1", reason: "note-ended" }]);
      expect(result.state.a1).toEqual({ band: "none", lastFired: null });
    }
  });

  test("A1 is skipped on an unsupported evaluation", () => {
    const view = buildView("2027-01-05", { worst: "1/2" });
    view.evaluation = { kind: "unsupported", reasons: [{ code: "barrier-continuous" }] };
    const result = alertsOf(evaluateAlerts(inputOf(terms, view, closesThrough(members(terms), "2027-01-05")), null, calendar));
    expect(result.firings).toEqual([]);
    expect(result.skipped).toEqual([
      { rule: "A1", reason: "evaluation-unsupported" },
      { rule: "A3", reason: "evaluation-unsupported" },
      { rule: "A4", reason: "evaluation-unsupported" },
    ]);
  });

  test("no-repeat holds below 5 trading days, and a null count is no repeat window", () => {
    const before = stateOf(terms, "2027-01-05", { a1: { band: "none", lastFired: { band: "below", date: "2027-01-05" } } });
    const fourDays = run(terms, "2027-01-11", before, { worst: "3/4" });
    expect(fourDays.suppressed).toEqual([{ rule: "A1", key: "A1:watch:2027-01-11", reason: "no-repeat" }]);
    expect(fourDays.state.a1).toEqual({ band: "watch", lastFired: { band: "below", date: "2027-01-05" } });
    const fiveDays = run(terms, "2027-01-12", before, { worst: "3/4" });
    expect(brief(fiveDays.firings)).toEqual(["A1 A1:watch:2027-01-12 A1 notice"]);
    // A state may remember a firing from before the calendar's years: its count is null, not a
    // number below 5, so the band fires.
    const early = `${String(calendar.fromYear - 1)}-12-31`;
    const old = stateOf(terms, "2027-01-05", { a1: { band: "none", lastFired: { band: "below", date: early } } });
    const afterOld = run(terms, "2027-01-06", old, { worst: "3/4" });
    expect(brief(afterOld.firings)).toEqual(["A1 A1:watch:2027-01-06 A1 notice"]);
    expect(afterOld.suppressed).toEqual([]);
    // A band worse than the one last fired is never a repeat.
    const worse = stateOf(terms, "2027-01-05", { a1: { band: "none", lastFired: { band: "watch", date: "2027-01-05" } } });
    expect(brief(run(terms, "2027-01-06", worse, { worst: "33/50" }).firings)).toEqual(["A1 A1:elevated:2027-01-06 A1 notice"]);
  });
});

// ---------------------------------------------------------------------------------------------
// AC4: sequence S2, around one observation
// ---------------------------------------------------------------------------------------------

describe("AC4: sequence S2", () => {
  const OBS = "2027-01-22";
  const s2Terms = (): Terms => buildTerms({ maturity: "2027-03-01", schedule: ["2026-07-22", "2026-10-22", OBS], finalValuation: "2027-02-24" });
  const earlier: RowView[] = [notCalled(0, "2026-07-22"), notCalled(1, "2026-10-22")];
  const nextCall: NextView = { kind: "call", scheduleIndex: 2, date: OBS, evidenced: true };
  const nextFinal: NextView = { kind: "final", scheduleIndex: null, date: "2027-02-24", evidenced: true };

  const live: ViewOptions = { rows: earlier, next: nextCall };
  const result: ViewOptions = { rows: [...earlier, notCalled(2, OBS)], next: nextFinal };
  const wasCalled: ViewOptions = { status: "called", rows: [...earlier, called(2, OBS, 105000)], next: null };
  const missing: ViewOptions = { status: "unknown", rows: [...earlier, closeMissing(2, OBS)], next: null };

  const reminder = (part: "t5" | "t1", severity: Severity, happened: string): Firing => ({
    rule: "A3",
    key: `A3:${OBS}:${part}`,
    thread: `obs:${OBS}`,
    severity,
    text: { title: `Observation 3 on ${OBS}`, happened, notMeaning: "", detail: "", footer: FOOTER },
  });
  const resultFiring: Firing = {
    rule: "A3",
    key: `A3:${OBS}:result`,
    thread: `obs:${OBS}`,
    severity: "notice",
    text: { title: "Observation 3: not called", happened: `Worst TSTA at 90.0% on ${OBS}.`, notMeaning: "", detail: "", footer: FOOTER },
  };
  const callFiring = (title: string, happened: string, detail: string): Firing => ({
    rule: "A4",
    key: `A4:${OBS}`,
    thread: `obs:${OBS}`,
    severity: "high",
    text: { title, happened, notMeaning: "keel does not wait for a mailed notice.", detail, footer: FOOTER },
  });
  const plainCall = callFiring(`Call condition met on ${OBS}`, "Worst TSTA at 101.0%, at or above the call level.", "Expected payout: $1,050.00 per $1,000.00.");
  const missingFiring: Firing = {
    rule: "A8",
    key: `A8:missing:${OBS}:m2`,
    thread: `obs:${OBS}`,
    severity: "critical",
    text: {
      title: "Missing close on an observation date",
      happened: `No close for TSTB on ${OBS}, an observation date.`,
      notMeaning: "The outcome of this observation cannot be computed without it.",
      detail: "",
      footer: FOOTER,
    },
  };
  const ended = [
    { rule: "A1", reason: "note-ended" },
    { rule: "A9", reason: "note-ended" },
  ];

  test("the reminders: nothing at n = 6, T-5 once at n = 5, nothing more until T-1", () => {
    const terms = s2Terms();
    const t5 = reminder("t5", "notice", "Observation 3 is in 5 trading days.");
    const t1 = reminder("t1", "high", "Observation 3 is in 1 trading day.");
    const days: Array<[asOf: string, fires: Firing[], a3: string[]]> = [
      ["2027-01-13", [], []],
      ["2027-01-14", [t5], [`${OBS}:t5`]],
      ["2027-01-15", [], [`${OBS}:t5`]],
      ["2027-01-20", [], [`${OBS}:t5`]],
      ["2027-01-21", [t1], [`${OBS}:t1`, `${OBS}:t5`]],
    ];
    let state: AlertState | null = null;
    for (const [asOf, fires, a3] of days) {
      const day = run(terms, asOf, state, live);
      expect(day.firings, asOf).toEqual(fires);
      expect(day.suppressed, asOf).toEqual([]);
      expect(day.skipped, asOf).toEqual([]);
      expect(day.state, asOf).toEqual(stateOf(terms, asOf, { a3 }));
      state = day.state;
    }
    // Carried on to the observation day: the result joins its reminders' thread.
    const onDay = run(terms, OBS, state, result);
    expect(onDay.firings).toEqual([resultFiring]);
    expect(onDay.state).toEqual(stateOf(terms, OBS, { a3: [`${OBS}:result`, `${OBS}:t1`, `${OBS}:t5`] }));
  });

  test("a first run between T-5 and T-2 fires the T-5 reminder once", () => {
    const terms = s2Terms();
    for (const asOf of ["2027-01-15", "2027-01-19", "2027-01-20"]) {
      expect(brief(run(terms, asOf, null, live).firings), asOf).toEqual([`A3 A3:${OBS}:t5 obs:${OBS} notice`]);
    }
    const twoDays = run(terms, "2027-01-20", null, live);
    expect(twoDays.firings[0]?.text.happened).toBe("Observation 3 is in 2 trading days.");
    // On the day itself the event is no longer ahead: n = 0 fires no reminder.
    expect(run(terms, OBS, null, live).firings).toEqual([]);
  });

  test("with the date's term at estimate and next not evidenced: the reminders are Info and say the date is estimated", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), estimated(OBS)];
    const view: ViewOptions = { rows: earlier, next: { ...nextCall, evidenced: false } };
    const first = run(terms, "2027-01-14", null, view);
    expect(firingsOf(first, "A3", "A4", "A8")).toEqual([reminder("t5", "info", "Observation 3 is in 5 trading days. The date is estimated.")]);
    expect(first.state.a3).toEqual([`${OBS}:t5`]);
    const second = run(terms, "2027-01-21", first.state, view);
    expect(firingsOf(second, "A3", "A4", "A8")).toEqual([reminder("t1", "info", "Observation 3 is in 1 trading day. The date is estimated.")]);
    expect(second.state.a3).toEqual([`${OBS}:t1`, `${OBS}:t5`]);
    expect(second.state.a4).toEqual([]);
    expect(second.state.a8).toEqual({ stale: [], missing: [] });
  });

  test("with the date's term at document: the reminders are Info and name the term", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), documented(OBS)];
    const suffix = " Unverified: dates.observation_schedule[2].";
    expect(firingsOf(run(terms, "2027-01-14", null, live), "A3")).toEqual([reminder("t5", "info", `Observation 3 is in 5 trading days.${suffix}`)]);
    expect(firingsOf(run(terms, "2027-01-21", null, live), "A3")).toEqual([reminder("t1", "info", `Observation 3 is in 1 trading day.${suffix}`)]);
  });

  test("the result: a Notice on the day, in the window through 5 trading days, and not at 6", () => {
    const terms = s2Terms();
    const onDay = run(terms, OBS, null, result);
    expect(onDay.firings).toEqual([resultFiring]);
    expect(onDay.skipped).toEqual([]);
    expect(onDay.state).toEqual(stateOf(terms, OBS, { a3: [`${OBS}:result`] }));
    const atFive = run(terms, "2027-01-29", null, result);
    expect(atFive.firings).toEqual([resultFiring]);
    expect(atFive.state).toEqual(stateOf(terms, "2027-01-29", { a3: [`${OBS}:result`] }));
    const atSix = run(terms, "2027-02-01", null, result);
    expect(atSix.firings).toEqual([]);
    expect(atSix.state).toEqual(stateOf(terms, "2027-02-01"));
    // Once fired it is not fired again.
    expect(run(terms, "2027-01-25", onDay.state, result).firings).toEqual([]);
  });

  test("a call: A4 at High with the expected payout, and no A3 result", () => {
    const terms = s2Terms();
    const onDay = run(terms, OBS, null, wasCalled);
    expect(onDay.firings).toEqual([plainCall]);
    expect(onDay.skipped).toEqual(ended);
    expect(onDay.state).toEqual(stateOf(terms, OBS, { a4: [OBS] }));
    const atFive = run(terms, "2027-01-29", null, wasCalled);
    expect(atFive.firings).toEqual([plainCall]);
    expect(atFive.state).toEqual(stateOf(terms, "2027-01-29", { a4: [OBS] }));
    const atSix = run(terms, "2027-02-01", null, wasCalled);
    expect(atSix.firings).toEqual([]);
    expect(atSix.state).toEqual(stateOf(terms, "2027-02-01"));
    expect(run(terms, "2027-01-25", onDay.state, wasCalled).firings).toEqual([]);
  });

  test("after a call next is null: no reminder on 2027-02-22, two trading days before the final valuation date", () => {
    const terms = s2Terms();
    const late = run(terms, "2027-02-22", null, wasCalled);
    expect(late.firings).toEqual([]);
    expect(late.skipped).toEqual(ended);
    expect(late.state).toEqual(stateOf(terms, "2027-02-22"));
    // The same day on a live view, with next the final valuation: the reminder does fire.
    const liveLate = run(terms, "2027-02-22", null, { rows: [...earlier, notCalled(2, OBS)], next: nextFinal });
    expect(brief(liveLate.firings)).toEqual(["A3 A3:2027-02-24:t5 obs:2027-02-24 notice"]);
    expect(liveLate.firings[0]?.text.title).toBe("Final valuation on 2027-02-24");
  });

  test("a call on a date at document: still High, and the text says the condition appears met", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), documented(OBS)];
    const onDay = run(terms, OBS, null, wasCalled);
    expect(firingsOf(onDay, "A3", "A4", "A8")).toEqual([
      callFiring(
        `Call condition appears met on ${OBS}`,
        "Worst TSTA at 101.0%, at or above the call level. Unverified: dates.observation_schedule[2].",
        "Expected payout: $1,050.00 per $1,000.00.",
      ),
    ]);
    expect(onDay.state.a4).toEqual([OBS]);
  });

  test("a call with premium.rate_per_year at document: High, condition met, and the amount is provisional", () => {
    const terms = s2Terms();
    terms.premium.rate_per_year = documented(1000);
    const onDay = run(terms, OBS, null, wasCalled);
    expect(onDay.firings).toEqual([
      callFiring(
        `Call condition met on ${OBS}`,
        "Worst TSTA at 101.0%, at or above the call level.",
        "Expected payout (provisional): $1,050.00 per $1,000.00. Unverified: premium.rate_per_year.",
      ),
    ]);
  });

  test("an evaluation stopped at a planning date has no row for it: no result, no call, no missing close", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), estimated(OBS)];
    const stopped: ViewOptions = { status: "unknown", rows: earlier, next: null };
    const onDay = run(terms, OBS, null, stopped);
    expect(firingsOf(onDay, "A3", "A4", "A8")).toEqual([]);
    expect(onDay.state.a3).toEqual([]);
    expect(onDay.state.a4).toEqual([]);
    expect(onDay.state.a8).toEqual({ stale: [], missing: [] });
    // Even with no close on it: a planning date is not an observation date.
    const closes = without(closesThrough(members(terms), OBS), "TSTB", OBS);
    const bare = run(terms, OBS, null, stopped, closes);
    expect(firingsOf(bare, "A3", "A4", "A8")).toEqual([]);
    expect(bare.state.a8).toEqual({ stale: [], missing: [] });
  });

  test("a missing close on the observation date: A8 Critical on its thread, and no A3 result", () => {
    const terms = s2Terms();
    const closes = without(closesThrough(members(terms), OBS), "TSTB", OBS);
    const onDay = run(terms, OBS, null, { ...missing, worst: null }, closes);
    expect(onDay.firings).toEqual([missingFiring]);
    expect(onDay.skipped).toEqual([{ rule: "A1", reason: "metrics-unavailable" }]);
    expect(onDay.state).toEqual(stateOf(terms, OBS, { a8: { stale: [], missing: [`${OBS}:m2`] } }));
    // Fired once: the same run again, and the next day, add nothing.
    expect(run(terms, OBS, onDay.state, { ...missing, worst: null }, closes).firings).toEqual([]);
    expect(run(terms, "2027-01-25", onDay.state, missing, without(closesThrough(members(terms), "2027-01-25"), "TSTB", OBS)).firings).toEqual([]);
  });

  test("a later close does not stand in for the missing one, through 5 trading days and not at 6", () => {
    const terms = s2Terms();
    // TSTB has closes from 2027-01-25 on, and before the observation date, but none on it.
    const atFive = run(terms, "2027-01-29", null, missing, without(closesThrough(members(terms), "2027-01-29"), "TSTB", OBS));
    expect(atFive.firings).toEqual([missingFiring]);
    expect(atFive.state).toEqual(stateOf(terms, "2027-01-29", { a8: { stale: [], missing: [`${OBS}:m2`] } }));
    const atSix = run(terms, "2027-02-01", null, missing, without(closesThrough(members(terms), "2027-02-01"), "TSTB", OBS));
    expect(atSix.firings).toEqual([]);
    expect(atSix.state).toEqual(stateOf(terms, "2027-02-01"));
  });

  test("a next event past the calendar's years fires no reminder", () => {
    const terms = s2Terms();
    const far = run(terms, "2060-12-29", null, { rows: earlier, next: { kind: "observation", scheduleIndex: 2, date: "2061-01-03", evidenced: true } });
    expect(far.firings).toEqual([]);
    expect(far.state).toEqual(stateOf(terms, "2060-12-29"));
    // Two trading days ahead inside the calendar, the same view does fire.
    const near = run(terms, "2060-12-29", null, { rows: earlier, next: { kind: "observation", scheduleIndex: 2, date: "2060-12-31", evidenced: true } });
    expect(brief(near.firings)).toEqual(["A3 A3:2060-12-31:t5 obs:2060-12-31 notice"]);
  });

  test("a next event that is the maturity, or has no date, fires no reminder", () => {
    const terms = s2Terms();
    const rows = [...earlier, notCalled(2, OBS)];
    expect(run(terms, "2027-02-26", null, { rows, next: { kind: "maturity", scheduleIndex: null, date: "2027-03-01", evidenced: true } }).firings).toEqual([]);
    expect(run(terms, "2027-02-26", null, { rows, next: { kind: "call", scheduleIndex: 3, date: null, evidenced: false } }).firings).toEqual([]);
  });

  test("an unverified term that is not an input of the observation does not cap its result", () => {
    const terms = s2Terms();
    terms.premium.rate_per_year = documented(1000);
    terms.barrier.level = documented(6000);
    terms.dates.maturity = documented("2027-03-01");
    expect(firingsOf(run(terms, OBS, null, result), "A3")).toEqual([resultFiring]);
  });

  test("each input of the observation caps its result at Info and is named", () => {
    const cases: Array<[path: string, change: (terms: Terms) => void]> = [
      ["call.level", (terms) => (terms.call.level = documented(10000))],
      ["underlyings.performance_rounding", (terms) => (terms.underlyings.performance_rounding = documented("half-up-4dp"))],
      ["underlyings.members[1].initial", (terms) => terms.underlyings.members.forEach((member, index) => index === 1 && (member.initial = documented("100")))],
      ["dates.observation_schedule[2]", (terms) => terms.dates.observation_schedule?.splice(2, 1, documented(OBS))],
      ["dates.observation_schedule[0]", (terms) => terms.dates.observation_schedule?.splice(0, 1, documented("2026-07-22"))],
    ];
    for (const [path, change] of cases) {
      const terms = s2Terms();
      change(terms);
      const fired = firingsOf(run(terms, OBS, null, result), "A3");
      expect(fired, path).toEqual([
        { ...resultFiring, severity: "info", text: { ...resultFiring.text, happened: `Worst TSTA at 90.0% on ${OBS}. Unverified: ${path}.` } },
      ]);
    }
  });

  test("a final row also rests on the barrier's level and on what happens below it", () => {
    const FINAL = "2027-02-24";
    const rows: RowView[] = [
      ...earlier,
      notCalled(2, OBS),
      { kind: "final", scheduleIndex: null, date: FINAL, outcome: "final-below-barrier", worst: { ticker: "TSTB", ratio: "1/2" }, payoutCents: 50000 },
    ];
    const view: ViewOptions = { status: "final-fixed", rows, next: { kind: "maturity", scheduleIndex: null, date: "2027-03-01", evidenced: true } };
    const plain = run(s2Terms(), FINAL, null, view);
    expect(plain.firings).toEqual([
      {
        rule: "A3",
        key: `A3:${FINAL}:result`,
        thread: `obs:${FINAL}`,
        severity: "notice",
        text: { title: "Final valuation: below barrier", happened: `Worst TSTB at 50.0% on ${FINAL}.`, notMeaning: "", detail: "", footer: FOOTER },
      },
    ]);
    const terms = s2Terms();
    terms.barrier.level = documented(6000);
    terms.barrier.below_barrier = documented("one-for-one-worst");
    const capped = firingsOf(run(terms, FINAL, null, view), "A3");
    expect(capped.map((firing) => firing.severity)).toEqual(["info"]);
    expect(capped[0]?.text.happened).toBe(`Worst TSTB at 50.0% on ${FINAL}. Unverified: barrier.below_barrier, barrier.level.`);
    const dated = s2Terms();
    dated.dates.final_valuation = documented(FINAL);
    expect(firingsOf(run(dated, FINAL, null, view), "A3")[0]?.text.happened).toBe(`Worst TSTB at 50.0% on ${FINAL}. Unverified: dates.final_valuation.`);
  });
});
