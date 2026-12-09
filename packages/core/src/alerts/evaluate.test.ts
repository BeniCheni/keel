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
  /** The state of the three rules S2 compares on each row: A3's, A4's and A8's, each whole. */
  const scoped = (alerts: Alerts): Pick<AlertState, "a3" | "a4" | "a8"> => ({ a3: alerts.state.a3, a4: alerts.state.a4, a8: alerts.state.a8 });
  const NO_A8 = { stale: [], missing: [] };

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
      const first = run(terms, asOf, null, live);
      expect(brief(first.firings), asOf).toEqual([`A3 A3:${OBS}:t5 obs:${OBS} notice`]);
      expect(first.state, asOf).toEqual(stateOf(terms, asOf, { a3: [`${OBS}:t5`] }));
    }
    const twoDays = run(terms, "2027-01-20", null, live);
    expect(twoDays.firings[0]?.text.happened).toBe("Observation 3 is in 2 trading days.");
    // On the day itself the event is no longer ahead: n = 0 fires no reminder.
    const onDay = run(terms, OBS, null, live);
    expect(onDay.firings).toEqual([]);
    expect(onDay.state).toEqual(stateOf(terms, OBS));
  });

  test("with the date's term at estimate and next not evidenced: the reminders are Info and say the date is estimated", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), estimated(OBS)];
    const view: ViewOptions = { rows: earlier, next: { ...nextCall, evidenced: false } };
    const first = run(terms, "2027-01-14", null, view);
    expect(firingsOf(first, "A3", "A4", "A8")).toEqual([reminder("t5", "info", "Observation 3 is in 5 trading days. The date is estimated.")]);
    expect(scoped(first)).toEqual({ a3: [`${OBS}:t5`], a4: [], a8: NO_A8 });
    const second = run(terms, "2027-01-21", first.state, view);
    expect(firingsOf(second, "A3", "A4", "A8")).toEqual([reminder("t1", "info", "Observation 3 is in 1 trading day. The date is estimated.")]);
    expect(scoped(second)).toEqual({ a3: [`${OBS}:t1`, `${OBS}:t5`], a4: [], a8: NO_A8 });
  });

  test("with the date's term at document: the reminders are Info and name the term", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), documented(OBS)];
    const suffix = " Unverified: dates.observation_schedule[2].";
    const early = run(terms, "2027-01-14", null, live);
    expect(firingsOf(early, "A3", "A4", "A8")).toEqual([reminder("t5", "info", `Observation 3 is in 5 trading days.${suffix}`)]);
    expect(scoped(early)).toEqual({ a3: [`${OBS}:t5`], a4: [], a8: NO_A8 });
    const late = run(terms, "2027-01-21", null, live);
    expect(firingsOf(late, "A3", "A4", "A8")).toEqual([reminder("t1", "info", `Observation 3 is in 1 trading day.${suffix}`)]);
    expect(scoped(late)).toEqual({ a3: [`${OBS}:t1`], a4: [], a8: NO_A8 });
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
    // Once fired it is not fired again, and it stays remembered.
    const later = run(terms, "2027-01-25", onDay.state, result);
    expect(later.firings).toEqual([]);
    expect(later.state).toEqual(stateOf(terms, "2027-01-25", { a3: [`${OBS}:result`] }));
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
    const later = run(terms, "2027-01-25", onDay.state, wasCalled);
    expect(later.firings).toEqual([]);
    expect(later.state).toEqual(stateOf(terms, "2027-01-25", { a4: [OBS] }));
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
    expect(liveLate.state).toEqual(stateOf(terms, "2027-02-22", { a3: ["2027-02-24:t5"] }));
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
    expect(scoped(onDay)).toEqual({ a3: [], a4: [OBS], a8: NO_A8 });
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
    // The call is remembered whatever the payout rests on: premium.rate_per_year is no critical term, so the whole state compares.
    expect(onDay.state).toEqual(stateOf(terms, OBS, { a4: [OBS] }));
  });

  test("an evaluation stopped at a planning date has no row for it: no result, no call, no missing close", () => {
    const terms = s2Terms();
    terms.dates.observation_schedule = [primary("2026-07-22"), primary("2026-10-22"), estimated(OBS)];
    const stopped: ViewOptions = { status: "unknown", rows: earlier, next: null };
    const onDay = run(terms, OBS, null, stopped);
    expect(firingsOf(onDay, "A3", "A4", "A8")).toEqual([]);
    expect(scoped(onDay)).toEqual({ a3: [], a4: [], a8: NO_A8 });
    // Even with no close on it: a planning date is not an observation date.
    const closes = without(closesThrough(members(terms), OBS), "TSTB", OBS);
    const bare = run(terms, OBS, null, stopped, closes);
    expect(firingsOf(bare, "A3", "A4", "A8")).toEqual([]);
    expect(scoped(bare)).toEqual({ a3: [], a4: [], a8: NO_A8 });
  });

  test("a missing close on the observation date: A8 Critical on its thread, and no A3 result", () => {
    const terms = s2Terms();
    const closes = without(closesThrough(members(terms), OBS), "TSTB", OBS);
    const onDay = run(terms, OBS, null, { ...missing, worst: null }, closes);
    expect(onDay.firings).toEqual([missingFiring]);
    expect(onDay.skipped).toEqual([{ rule: "A1", reason: "metrics-unavailable" }]);
    expect(onDay.state).toEqual(stateOf(terms, OBS, { a8: { stale: [], missing: [`${OBS}:m2`] } }));
    // Fired once: the same run again, and the next day, add nothing and keep it remembered.
    const again = run(terms, OBS, onDay.state, { ...missing, worst: null }, closes);
    expect(again.firings).toEqual([]);
    expect(again.state).toEqual(onDay.state);
    const nextDay = run(terms, "2027-01-25", onDay.state, missing, without(closesThrough(members(terms), "2027-01-25"), "TSTB", OBS));
    expect(nextDay.firings).toEqual([]);
    expect(nextDay.state).toEqual(stateOf(terms, "2027-01-25", { a8: { stale: [], missing: [`${OBS}:m2`] } }));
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
    expect(near.state).toEqual(stateOf(terms, "2060-12-29", { a3: ["2060-12-31:t5"] }));
  });

  test("a next event that is the maturity, or has no date, fires no reminder", () => {
    const terms = s2Terms();
    const rows = [...earlier, notCalled(2, OBS)];
    for (const next of [
      { kind: "maturity", scheduleIndex: null, date: "2027-03-01", evidenced: true },
      { kind: "call", scheduleIndex: 3, date: null, evidenced: false },
    ] as const) {
      const quiet = run(terms, "2027-02-26", null, { rows, next });
      expect(quiet.firings, next.kind).toEqual([]);
      expect(quiet.state, next.kind).toEqual(stateOf(terms, "2027-02-26"));
    }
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

// ---------------------------------------------------------------------------------------------
// AC5: A8
// ---------------------------------------------------------------------------------------------

describe("AC5: A8 after a reorder", () => {
  const OBS = "2027-01-22";
  const termsWith = (tickers: string[]): Terms => buildTerms({ members: tickers, schedule: [OBS, "2027-06-01"], firstCall: OBS });
  const view: ViewOptions = { status: "unknown", rows: [closeMissing(0, OBS)], next: null, worst: null };
  /** Every member current through 2027-01-21, and on the observation date all but `absent`. */
  const closesFor = (tickers: string[], absent: string): Close[] => without(closesThrough(tickers, OBS), absent, OBS);
  const missingKeys = (result: Alerts): string[] => brief(firingsOf(result, "A8"));

  test("each member keeps its token through a reorder, and a new member takes the next one", () => {
    const first = run(termsWith(["TSTA", "TSTB"]), OBS, null, view, closesFor(["TSTA", "TSTB"], "TSTB"));
    expect(missingKeys(first)).toEqual([`A8 A8:missing:${OBS}:m2 obs:${OBS} critical`]);
    expect(first.state.members).toEqual(["TSTA", "TSTB"]);
    expect(first.state.a8).toEqual({ stale: [], missing: [`${OBS}:m2`] });

    const second = run(termsWith(["TSTB", "TSTA"]), OBS, first.state, view, closesFor(["TSTA", "TSTB"], "TSTA"));
    expect(missingKeys(second)).toEqual([`A8 A8:missing:${OBS}:m1 obs:${OBS} critical`]);
    expect(second.firings[0]?.text.happened).toBe(`No close for TSTA on ${OBS}, an observation date.`);
    expect(second.state.members).toEqual(["TSTA", "TSTB"]);
    expect(second.state.a8).toEqual({ stale: [], missing: [`${OBS}:m1`, `${OBS}:m2`] });

    const third = run(termsWith(["TSTB", "TSTC", "TSTA"]), OBS, second.state, view, closesFor(["TSTA", "TSTB", "TSTC"], "TSTC"));
    expect(missingKeys(third)).toEqual([`A8 A8:missing:${OBS}:m3 obs:${OBS} critical`]);
    expect(third.state.members).toEqual(["TSTA", "TSTB", "TSTC"]);
    expect(third.state.a8).toEqual({ stale: [], missing: [`${OBS}:m1`, `${OBS}:m2`, `${OBS}:m3`] });

    const fourth = run(termsWith(["TSTB", "TSAA", "TSTC", "TSTA"]), OBS, third.state, view, closesFor(["TSTA", "TSTB", "TSTC", "TSAA"], "TSAA"));
    expect(missingKeys(fourth)).toEqual([`A8 A8:missing:${OBS}:m4 obs:${OBS} critical`]);
    expect(fourth.firings[0]?.text.happened).toBe(`No close for TSAA on ${OBS}, an observation date.`);
    expect(fourth.state.members).toEqual(["TSTA", "TSTB", "TSTC", "TSAA"]);
    expect(fourth.state.a8).toEqual({ stale: [], missing: [`${OBS}:m1`, `${OBS}:m2`, `${OBS}:m3`, `${OBS}:m4`] });

    // The fourth state goes back in as it came out, and nothing fires again.
    const again = run(termsWith(["TSTB", "TSAA", "TSTC", "TSTA"]), OBS, fourth.state, view, closesFor(["TSTA", "TSTB", "TSTC", "TSAA"], "TSAA"));
    expect(again.firings).toEqual([]);
    expect(again.state).toEqual(fourth.state);
  });

  test("a ticker that leaves the terms keeps its place, on a day that is not a trading day too", () => {
    const first = run(termsWith(["TSTA", "TSTB"]), "2027-01-21", null, { worst: "4/5" });
    const weekend = run(termsWith(["TSTB", "TSTC"]), "2027-01-23", first.state, { worst: "4/5" });
    expect(weekend.state.members).toEqual(["TSTA", "TSTB", "TSTC"]);
    expect(weekend.skipped.map((entry) => entry.reason)).toEqual(["not-a-trading-day", "not-a-trading-day", "not-a-trading-day", "not-a-trading-day"]);
  });
});

describe("AC5: A8 stale", () => {
  const terms = buildTerms();
  const staleFiring = (asOf: string, latest: string): Firing => ({
    rule: "A8",
    key: `A8:stale:m2:${asOf}`,
    thread: "A8:stale:m2",
    severity: "notice",
    text: { title: "No recent close for TSTB", happened: `The latest close for TSTB is ${latest}.`, notMeaning: PAUSE, detail: "", footer: FOOTER },
  });
  const closesAt = (asOf: string, latestB: string): Close[] => [...closesThrough(["TSTA"], asOf), ...closesThrough(["TSTB"], latestB)];

  test("latest close 2027-01-14: fresh at 3 trading days, stale at 4, and nothing more at 5", () => {
    const three = run(terms, "2027-01-20", null, {}, closesAt("2027-01-20", "2027-01-14"));
    expect(three.firings).toEqual([]);
    expect(three.suppressed).toEqual([]);
    expect(three.state).toEqual(stateOf(terms, "2027-01-20"));

    const four = run(terms, "2027-01-21", three.state, {}, closesAt("2027-01-21", "2027-01-14"));
    expect(four.firings).toEqual([staleFiring("2027-01-21", "2027-01-14")]);
    expect(four.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    expect(four.state).toEqual(stateOf(terms, "2027-01-21", { a8: { stale: ["m2"], missing: [] } }));

    const five = run(terms, "2027-01-22", four.state, {}, closesAt("2027-01-22", "2027-01-14"));
    expect(five.firings).toEqual([]);
    expect(five.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    expect(five.state).toEqual(stateOf(terms, "2027-01-22", { a8: { stale: ["m2"], missing: [] } }));

    // Fresh again: it leaves the list silently, and a later stale spell fires again.
    const fresh = run(terms, "2027-01-25", five.state, {});
    expect(fresh.firings).toEqual([]);
    expect(fresh.suppressed).toEqual([]);
    expect(fresh.state).toEqual(stateOf(terms, "2027-01-25"));
    const again = run(terms, "2027-01-29", fresh.state, {}, closesAt("2027-01-29", "2027-01-25"));
    expect(again.firings).toEqual([staleFiring("2027-01-29", "2027-01-25")]);
  });

  test("a latest close before the calendar is stale: its count is null, not a number", () => {
    const closes: Close[] = [...closesThrough(["TSTA"], "2026-01-05"), { ticker: "TSTB", date: "2025-12-31" }];
    const result = run(terms, "2026-01-05", null, {}, closes);
    expect(result.firings).toEqual([staleFiring("2026-01-05", "2025-12-31")]);
    expect(result.state.a8.stale).toEqual(["m2"]);
  });

  test("a ticker with no close at all is stale on any date", () => {
    for (const asOf of ["2027-01-20", "2026-01-05", "2060-12-29"]) {
      const result = run(terms, asOf, null, {}, closesThrough(["TSTA"], asOf));
      expect(firingsOf(result, "A8"), asOf).toEqual([{ ...staleFiring(asOf, "none") }]);
      expect(result.state.a8.stale, asOf).toEqual(["m2"]);
    }
  });

  test("a close after the run's day is not the latest close", () => {
    const closes: Close[] = [...closesThrough(["TSTA"], "2027-01-21"), ...closesThrough(["TSTB"], "2027-01-14"), { ticker: "TSTB", date: "2027-01-22" }];
    expect(run(terms, "2027-01-21", null, {}, closes).firings).toEqual([staleFiring("2027-01-21", "2027-01-14")]);
  });

  test("the stale check stops when the note has ended, and carries its list", () => {
    const stale = run(terms, "2027-01-21", null, {}, closesAt("2027-01-21", "2027-01-14")).state;
    for (const status of ["called", "final-fixed", "matured"] as const) {
      const fromNone = run(terms, "2027-01-21", null, { status }, closesAt("2027-01-21", "2027-01-14"));
      expect(firingsOf(fromNone, "A8"), status).toEqual([]);
      expect(fromNone.state.a8.stale, status).toEqual([]);
      expect(fromNone.suppressed, status).toEqual([]);
      const carried = run(terms, "2027-01-22", stale, { status }, closesAt("2027-01-22", "2027-01-14"));
      expect(firingsOf(carried, "A8"), status).toEqual([]);
      expect(carried.state.a8.stale, status).toEqual(["m2"]);
    }
  });

  test("the stale text promises barrier alerts only when nothing but the closes keeps A1 from running", () => {
    const none = closesThrough(["TSTA"], "2027-01-21");
    const text = (options: ViewOptions, unsupported = false): string => {
      const view = buildView("2027-01-21", options);
      if (unsupported) view.evaluation = { kind: "unsupported", reasons: [{ code: "barrier-continuous" }] };
      const result = alertsOf(evaluateAlerts(inputOf(terms, view, none), null, calendar));
      return firingsOf(result, "A8")[0]?.text.notMeaning ?? "no firing";
    };
    expect(text({})).toBe(PAUSE);
    expect(text({ worst: null, metricsReasons: [{ code: "no-close" }] })).toBe(PAUSE);
    expect(text({ worst: null, metricsReasons: [{ code: "close-missing" }] })).toBe(PAUSE);
    expect(text({ worst: null, metricsReasons: [{ code: "close-missing" }, { code: "no-close" }] })).toBe(PAUSE);
    expect(text({ worst: null, metricsReasons: [{ code: "term-unknown", path: "barrier.level" }] })).toBe("");
    expect(text({ worst: null, metricsReasons: [{ code: "no-close" }, { code: "term-unknown", path: "barrier.level" }] })).toBe("");
    expect(text({ worst: null, metricsReasons: [] })).toBe("");
    expect(text({}, true)).toBe("");
    expect(text({ worst: null, metricsReasons: [{ code: "no-close" }] }, true)).toBe("");
  });
});

describe("AC5: A8's observation dates", () => {
  const OBS = "2027-01-22";
  const FINAL = "2027-02-24";
  const view: ViewOptions = { status: "unknown", rows: [], next: null, worst: null };
  /** No close for TSTB on `date`; both members current otherwise. */
  const closes = (asOf: string, date: string): Close[] => without(closesThrough(["TSTA", "TSTB"], asOf), "TSTB", date);
  const missingOn = (terms: Terms, asOf: string, date: string, options: ViewOptions = view): string[] =>
    firingsOf(run(terms, asOf, null, options, closes(asOf, date)), "A8").map((firing) => firing.key);

  test("a listed date and the final valuation date are observation dates", () => {
    const terms = buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: FINAL });
    expect(missingOn(terms, OBS, OBS)).toEqual([`A8:missing:${OBS}:m2`]);
    expect(missingOn(terms, FINAL, FINAL)).toEqual([`A8:missing:${FINAL}:m2`]);
    // A day that is neither is not checked.
    expect(missingOn(terms, "2027-01-21", "2027-01-21")).toEqual([]);
  });

  test("a listed date needs an evidenced term of its own", () => {
    for (const [term, expected] of [
      [documented(OBS), [`A8:missing:${OBS}:m2`]],
      [{ value: OBS, status: "user" } as const, [`A8:missing:${OBS}:m2`]],
      [estimated(OBS), []],
      [{ value: OBS, status: "assumed", note: "built in a test" } as const, []],
      [unknownTerm(), []],
      [conflict(OBS, "2027-01-25"), []],
    ] as const) {
      const terms = buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: FINAL });
      terms.dates.observation_schedule?.splice(1, 1, term);
      expect(missingOn(terms, OBS, OBS), term.status).toEqual(expected);
    }
  });

  test("on an estimated schedule only the stated first date is an observation date", () => {
    const terms = buildTerms({ maturity: "2028-03-01", schedule: null, firstCall: OBS, finalValuation: "2028-02-24" });
    expect(missingOn(terms, OBS, OBS)).toEqual([`A8:missing:${OBS}:m2`]);
    // 2027-04-22 is a generated date, three months on: a planning date, which A9 covers.
    expect(missingOn(terms, "2027-04-22", "2027-04-22")).toEqual([]);
    const estimatedFirst = buildTerms({ maturity: "2028-03-01", schedule: null, firstCall: OBS, finalValuation: "2028-02-24" });
    estimatedFirst.dates.first_call_observation = estimated(OBS);
    expect(missingOn(estimatedFirst, OBS, OBS)).toEqual([]);
  });

  test("a listed date outside the terms' own bounds is not an observation date", () => {
    // Before the first call observation.
    const early = buildTerms({ maturity: "2027-03-01", schedule: [OBS, "2027-02-01"], firstCall: "2027-01-25", finalValuation: FINAL });
    expect(missingOn(early, OBS, OBS)).toEqual([]);
    // After the final valuation date, though before maturity.
    const late = buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", "2027-02-25"], finalValuation: FINAL });
    expect(missingOn(late, "2027-02-25", "2027-02-25")).toEqual([]);
    // After maturity, though before a final valuation date stated later still.
    const past = buildTerms({ maturity: "2027-02-24", schedule: ["2026-10-22", "2027-02-25"], finalValuation: "2027-02-26" });
    expect(missingOn(past, "2027-02-25", "2027-02-25")).toEqual([]);
    // On each bound it is one.
    const onBounds = buildTerms({ maturity: FINAL, schedule: [OBS, FINAL], firstCall: OBS, finalValuation: FINAL });
    expect(missingOn(onBounds, OBS, OBS)).toEqual([`A8:missing:${OBS}:m2`]);
    expect(missingOn(onBounds, FINAL, FINAL)).toEqual([`A8:missing:${FINAL}:m2`]);
  });

  test("the final valuation date is a candidate only when evidenced and inside its bounds", () => {
    const base = (): Terms => buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: FINAL });
    const estimate = base();
    estimate.dates.final_valuation = estimated(FINAL);
    expect(missingOn(estimate, FINAL, FINAL)).toEqual([]);
    const afterMaturity = buildTerms({ maturity: "2027-02-23", schedule: ["2026-10-22", OBS], finalValuation: FINAL });
    expect(missingOn(afterMaturity, FINAL, FINAL)).toEqual([]);
    const beforeFirst = buildTerms({ maturity: "2027-03-01", schedule: ["2027-02-25"], firstCall: "2027-02-25", finalValuation: FINAL });
    expect(missingOn(beforeFirst, FINAL, FINAL)).toEqual([]);
    // A bound applies only when its term has a value that is a real date.
    const noMaturity = base();
    noMaturity.dates.maturity = unknownTerm();
    expect(missingOn(noMaturity, FINAL, FINAL)).toEqual([`A8:missing:${FINAL}:m2`]);
  });

  test("with the schedule unavailable A8 says so and still checks the final valuation date", () => {
    const terms = buildTerms({ maturity: "2027-03-01", schedule: null, firstCall: "2026-10-22", finalValuation: FINAL });
    terms.call.frequency = unknownTerm();
    const result = run(terms, FINAL, null, view, closes(FINAL, FINAL));
    expect(firingsOf(result, "A8").map((firing) => firing.key)).toEqual([`A8:missing:${FINAL}:m2`]);
    expect(result.skipped).toEqual([
      { rule: "A1", reason: "metrics-unavailable" },
      { rule: "A8", reason: "schedule-unavailable" },
    ]);
  });

  test("after a call no date past the called row's is an observation date; the called row's own date still is", () => {
    const terms = buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: FINAL });
    const wasCalled: ViewOptions = { status: "called", rows: [called(0, "2026-10-22", 105000)], next: null };
    expect(missingOn(terms, OBS, OBS, wasCalled)).toEqual([]);
    expect(missingOn(terms, FINAL, FINAL, wasCalled)).toEqual([]);
    const calledOnDay: ViewOptions = { status: "called", rows: [notCalled(0, "2026-10-22"), called(1, OBS, 105000)], next: null };
    expect(missingOn(terms, OBS, OBS, calledOnDay)).toEqual([`A8:missing:${OBS}:m2`]);
  });
});

// ---------------------------------------------------------------------------------------------
// AC5: A9
// ---------------------------------------------------------------------------------------------

describe("AC5: A9, first call observation 2027-03-01, one critical term unverified", () => {
  const F = "2027-03-01";
  const unverifiedTerms = (): Terms => {
    const terms = buildTerms({ firstCall: F, schedule: [F, "2027-06-01", "2027-09-01"] });
    terms.barrier.below_barrier = documented("one-for-one-worst");
    return terms;
  };
  const HAPPENED = "1 critical term is not verified: barrier.below_barrier.";
  const weekly = (asOf: string): Firing => ({
    rule: "A9",
    key: `A9:weekly:${asOf}`,
    thread: "A9",
    severity: "notice",
    text: { title: "Terms not yet verified", happened: HAPPENED, notMeaning: "", detail: "", footer: FOOTER },
  });
  const escalation = (part: "t30" | "t7"): Firing => ({
    rule: "A9",
    key: `A9:${part}`,
    thread: "A9",
    severity: "high",
    text: { title: `Terms not yet verified, first observation on ${F}`, happened: HAPPENED, notMeaning: "", detail: "", footer: FOOTER },
  });
  const folded = (asOf: string) => ({ rule: "A9", key: `A9:weekly:${asOf}`, reason: "folded" });
  const snoozed = (asOf: string) => ({ rule: "A9", key: `A9:weekly:${asOf}`, reason: "snoozed" });
  const a9Suppressed = (result: Alerts) => result.suppressed.filter((entry) => entry.rule === "A9");

  type Day = [asOf: string, fires: Firing[], suppressed: unknown[], a9: AlertState["a9"]];

  function runDays(days: Day[], start: AlertState | null = null, termsFor: (asOf: string) => Terms = unverifiedTerms): AlertState | null {
    let state = start;
    for (const [asOf, fires, suppressed, a9] of days) {
      const result = run(termsFor(asOf), asOf, state, {});
      expect(firingsOf(result, "A9"), asOf).toEqual(fires);
      expect(a9Suppressed(result), asOf).toEqual(suppressed);
      expect(result.state.a9, asOf).toEqual(a9);
      // Nothing else is unverified here, so A9's firings are the run's.
      expect(result.firings, asOf).toEqual(fires);
      state = result.state;
    }
    return state;
  }

  test("F minus 30 days is 2027-01-30 and F minus 7 days is 2027-02-22", () => {
    const high = (asOf: string): string[] => brief(firingsOf(run(unverifiedTerms(), asOf, null, {}), "A9").filter((firing) => firing.severity === "high"));
    expect(high("2027-01-29")).toEqual([]);
    expect(high("2027-01-30")).toEqual(["A9 A9:t30 A9 high"]);
    expect(high("2027-02-21")).toEqual(["A9 A9:t30 A9 high"]);
    expect(high("2027-02-22")).toEqual(["A9 A9:t7 A9 high"]);
    expect(high("2027-02-28")).toEqual(["A9 A9:t7 A9 high"]);
    // On the first call observation date itself, and after it, only the weekly line remains.
    expect(high(F)).toEqual([]);
    expect(high("2027-03-02")).toEqual([]);
  });

  test("the frozen runs: weekly on a seven-day rhythm, each High once, the Notice folded into it", () => {
    const none = { high30: false, high7: false, snooze: null };
    runDays([
      ["2027-01-04", [weekly("2027-01-04")], [], { lastNotice: "2027-01-04", ...none }],
      ["2027-01-10", [], [], { lastNotice: "2027-01-04", ...none }],
      ["2027-01-11", [weekly("2027-01-11")], [], { lastNotice: "2027-01-11", ...none }],
      ["2027-01-30", [escalation("t30")], [folded("2027-01-30")], { lastNotice: "2027-01-30", high30: true, high7: false, snooze: null }],
      ["2027-02-06", [weekly("2027-02-06")], [], { lastNotice: "2027-02-06", high30: true, high7: false, snooze: null }],
      ["2027-02-22", [escalation("t7")], [folded("2027-02-22")], { lastNotice: "2027-02-22", high30: true, high7: true, snooze: null }],
      ["2027-02-23", [], [], { lastNotice: "2027-02-22", high30: true, high7: true, snooze: null }],
    ]);
  });

  test("a first run on 2027-02-23 fires the T-7 High only, folds the Notice and sets both flags", () => {
    runDays([["2027-02-23", [escalation("t7")], [folded("2027-02-23")], { lastNotice: "2027-02-23", high30: true, high7: true, snooze: null }]]);
  });

  test("an escalation with no Notice due folds nothing", () => {
    const state = runDays([["2027-01-25", [weekly("2027-01-25")], [], { lastNotice: "2027-01-25", high30: false, high7: false, snooze: null }]]);
    runDays([["2027-01-30", [escalation("t30")], [], { lastNotice: "2027-01-25", high30: true, high7: false, snooze: null }]], state);
  });

  test("a snooze set on 2027-01-05 until 2027-02-28 ends on 2027-01-19, and does not slide", () => {
    const none = { high30: false, high7: false };
    const first = runDays([["2027-01-04", [weekly("2027-01-04")], [], { lastNotice: "2027-01-04", ...none, snooze: null }]]);
    if (first === null) throw new Error("no state");
    const withSnooze: AlertState = { ...first, a9: { ...first.a9, snooze: { setOn: "2027-01-05", until: "2027-02-28" } } };
    const capped = { setOn: "2027-01-05", until: "2027-01-19" };
    runDays(
      [
        ["2027-01-11", [], [snoozed("2027-01-11")], { lastNotice: "2027-01-04", ...none, snooze: capped }],
        ["2027-01-19", [], [snoozed("2027-01-19")], { lastNotice: "2027-01-04", ...none, snooze: capped }],
        ["2027-01-20", [weekly("2027-01-20")], [], { lastNotice: "2027-01-20", ...none, snooze: null }],
      ],
      withSnooze,
    );
  });

  test("a snooze shorter than fourteen days keeps its own end, and its first and last days are inside it", () => {
    const base = stateOf(unverifiedTerms(), "2027-01-05", { a9: { lastNotice: null, high30: false, high7: false, snooze: { setOn: "2027-01-05", until: "2027-01-08" } } });
    const kept = { setOn: "2027-01-05", until: "2027-01-08" };
    const none = { high30: false, high7: false };
    runDays([["2027-01-05", [], [snoozed("2027-01-05")], { lastNotice: null, ...none, snooze: kept }]], base);
    runDays([["2027-01-08", [], [snoozed("2027-01-08")], { lastNotice: null, ...none, snooze: kept }]], base);
    runDays([["2027-01-09", [weekly("2027-01-09")], [], { lastNotice: "2027-01-09", ...none, snooze: null }]], base);
  });

  test("an escalation High fires whatever the snooze", () => {
    const base = stateOf(unverifiedTerms(), "2027-01-25", { a9: { lastNotice: "2027-01-25", high30: false, high7: false, snooze: { setOn: "2027-01-25", until: "2027-02-08" } } });
    runDays(
      [
        ["2027-01-30", [escalation("t30")], [], { lastNotice: "2027-01-25", high30: true, high7: false, snooze: { setOn: "2027-01-25", until: "2027-02-08" } }],
        ["2027-02-01", [], [snoozed("2027-02-01")], { lastNotice: "2027-01-25", high30: true, high7: false, snooze: { setOn: "2027-01-25", until: "2027-02-08" } }],
      ],
      base,
    );
  });

  test("verified, then regressed: no second T-30 High, and the Notice resumes on its rhythm", () => {
    const verified = (): Terms => buildTerms({ firstCall: F, schedule: [F, "2027-06-01", "2027-09-01"] });
    runDays(
      [
        ["2027-01-30", [escalation("t30")], [folded("2027-01-30")], { lastNotice: "2027-01-30", high30: true, high7: false, snooze: null }],
        ["2027-02-01", [], [], { lastNotice: "2027-01-30", high30: true, high7: false, snooze: null }],
        ["2027-02-03", [], [], { lastNotice: "2027-01-30", high30: true, high7: false, snooze: null }],
        ["2027-02-06", [weekly("2027-02-06")], [], { lastNotice: "2027-02-06", high30: true, high7: false, snooze: null }],
        ["2027-02-22", [escalation("t7")], [folded("2027-02-22")], { lastNotice: "2027-02-22", high30: true, high7: true, snooze: null }],
      ],
      null,
      (asOf) => (asOf === "2027-02-01" ? verified() : unverifiedTerms()),
    );
  });

  test("verified terms clear a snooze", () => {
    const terms = buildTerms({ firstCall: F, schedule: [F, "2027-06-01", "2027-09-01"] });
    const base = stateOf(terms, "2027-01-05", { a9: { lastNotice: "2027-01-04", high30: false, high7: false, snooze: { setOn: "2027-01-05", until: "2027-01-12" } } });
    const result = run(terms, "2027-01-06", base, {});
    expect(result.firings).toEqual([]);
    expect(result.state.a9).toEqual({ lastNotice: "2027-01-04", high30: false, high7: false, snooze: null });
  });

  test("A9 runs on a day that is not a trading day, and stops at a call or at maturity", () => {
    const sunday = run(unverifiedTerms(), "2027-01-10", null, {});
    expect(sunday.firings).toEqual([weekly("2027-01-10")]);
    for (const status of ["called", "matured"] as const) {
      const ended = run(unverifiedTerms(), "2027-01-04", null, { status });
      expect(firingsOf(ended, "A9"), status).toEqual([]);
      expect(ended.skipped.filter((entry) => entry.rule === "A9"), status).toEqual([{ rule: "A9", reason: "note-ended" }]);
      expect(ended.state.a9, status).toEqual({ lastNotice: null, high30: false, high7: false, snooze: null });
    }
    // A fixed final payoff has not matured yet: A9 still runs.
    expect(firingsOf(run(unverifiedTerms(), "2027-01-04", null, { status: "final-fixed" }), "A9")).toEqual([weekly("2027-01-04")]);
  });

  test("each critical term counts, and a term that is not critical does not", () => {
    const base = (): Terms => buildTerms({ firstCall: F, schedule: [F, "2027-06-01", "2027-09-01"] });
    const critical: Array<[path: string, change: (terms: Terms) => void]> = [
      ["underlyings.members[1].initial", (terms) => terms.underlyings.members.forEach((member, index) => index === 1 && (member.initial = documented("100")))],
      ["dates.maturity", (terms) => (terms.dates.maturity = documented("2030-06-28"))],
      ["dates.first_call_observation", (terms) => (terms.dates.first_call_observation = documented(F))],
      ["dates.final_valuation", (terms) => (terms.dates.final_valuation = documented("2030-06-25"))],
      ["call.frequency", (terms) => (terms.call.frequency = documented("quarterly"))],
      ["dates.observation_schedule", (terms) => terms.dates.observation_schedule?.splice(1, 1, documented("2027-06-01"))],
      ["dates.observation_schedule", (terms) => (terms.dates.observation_schedule = [])],
      ["dates.observation_schedule", (terms) => delete terms.dates.observation_schedule],
      ["call.level", (terms) => (terms.call.level = unknownTerm())],
      ["barrier.observation", (terms) => (terms.barrier.observation = conflict("final", "daily-close"))],
      ["barrier.below_barrier", (terms) => (terms.barrier.below_barrier = estimated("one-for-one-worst"))],
    ];
    for (const [path, change] of critical) {
      const terms = base();
      change(terms);
      const fired = firingsOf(run(terms, "2027-01-04", null, {}), "A9");
      expect(fired.map((firing) => firing.text.happened), path).toEqual([`1 critical term is not verified: ${path}.`]);
    }
    const other = base();
    other.premium.rate_per_year = documented(1000);
    other.premium.accrual = documented("simple");
    other.call.non_call_months = documented(6);
    other.barrier.level = documented(6000);
    other.underlyings.performance_rounding = documented("half-up-4dp");
    other.issuer = documented("Synthetic Issuer");
    other.dates.trade = documented("2026-06-01");
    other.economics.issue_price = documented(10000);
    expect(firingsOf(run(other, "2027-01-04", null, {}), "A9")).toEqual([]);
    const noFinal = buildTerms({ firstCall: F, schedule: [F, "2027-06-01"], finalValuation: null });
    expect(firingsOf(run(noFinal, "2027-01-04", null, {}), "A9")).toEqual([]);
  });

  test("several unverified terms are counted and listed in code-unit order", () => {
    const terms = unverifiedTerms();
    terms.call.level = documented(10000);
    terms.dates.maturity = documented("2030-06-28");
    const fired = firingsOf(run(terms, "2027-01-04", null, {}), "A9");
    expect(fired[0]?.text.happened).toBe("3 critical terms are not verified: barrier.below_barrier, call.level, dates.maturity.");
  });

  test("with no first call observation date there is no escalation", () => {
    const terms = unverifiedTerms();
    terms.dates.first_call_observation = unknownTerm();
    const result = run(terms, "2027-02-23", null, {});
    expect(brief(firingsOf(result, "A9"))).toEqual(["A9 A9:weekly:2027-02-23 A9 notice"]);
    expect(result.state.a9).toEqual({ lastNotice: "2027-02-23", high30: false, high7: false, snooze: null });
  });
});

// ---------------------------------------------------------------------------------------------
// AC5: A10
// ---------------------------------------------------------------------------------------------

describe("AC5: A10", () => {
  const maturityIn = (...dates: string[]): Terms => {
    const terms = buildTerms();
    terms.dates.maturity = conflict(...dates);
    return terms;
  };
  const a10Firing = (path: string, fact: string, number: number, severity: "info" | "high", count = 2): Firing => ({
    rule: "A10",
    key: `A10:${fact}:${String(number)}`,
    thread: `A10:${fact}`,
    severity,
    text: {
      title: `Conflicting values for ${path}`,
      happened: `The terms file has ${String(count)} values for ${path}.${severity === "high" ? " A date in conflict is within 60 days." : ""}`,
      notMeaning: "",
      detail: "",
      footer: FOOTER,
    },
  });
  const maturityFiring = (number: number, severity: "info" | "high"): Firing => a10Firing("dates.maturity", "dates.maturity", number, severity);
  const SCHEDULE = [["2026-12-01"], ["2027-06-01"], ["2027-12-01"]];

  test("dates.maturity in conflict: Info, one upgrade to High at 60 days, and a new conflict fires again", () => {
    const first = maturityIn("2027-02-15", "2027-02-16");
    const steps: Array<[asOf: string, terms: Terms, fires: Firing[], a10: AlertState["a10"]]> = [
      ["2026-11-01", first, [maturityFiring(1, "info")], { fired: 1, conflicts: [{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-16"], severity: "info" }], schedule: SCHEDULE }],
      ["2026-12-16", first, [], { fired: 1, conflicts: [{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-16"], severity: "info" }], schedule: SCHEDULE }],
      ["2026-12-17", first, [maturityFiring(2, "high")], { fired: 2, conflicts: [{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-16"], severity: "high" }], schedule: SCHEDULE }],
      ["2026-12-18", first, [], { fired: 2, conflicts: [{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-16"], severity: "high" }], schedule: SCHEDULE }],
      [
        "2026-12-20",
        maturityIn("2027-02-15", "2027-02-20"),
        [maturityFiring(3, "high")],
        { fired: 3, conflicts: [{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-20"], severity: "high" }], schedule: SCHEDULE },
      ],
      [
        "2026-12-20",
        maturityIn("2027-02-15", "2027-02-21"),
        [maturityFiring(4, "high")],
        { fired: 4, conflicts: [{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-21"], severity: "high" }], schedule: SCHEDULE },
      ],
    ];
    let state: AlertState | null = null;
    for (const [asOf, terms, fires, a10] of steps) {
      const result = run(terms, asOf, state, {});
      expect(firingsOf(result, "A10"), asOf).toEqual(fires);
      expect(result.state.a10, asOf).toEqual(a10);
      state = result.state;
    }
  });

  test("a first run at 61 days is Info and at 60 days is High; the window starts on asOf and ends 60 days on", () => {
    const terms = maturityIn("2027-02-15", "2027-02-16");
    expect(firingsOf(run(terms, "2026-12-16", null, {}), "A10")).toEqual([maturityFiring(1, "info")]);
    expect(firingsOf(run(terms, "2026-12-17", null, {}), "A10")).toEqual([maturityFiring(1, "high")]);
    expect(firingsOf(run(terms, "2027-02-16", null, {}), "A10")).toEqual([maturityFiring(1, "high")]);
    // Both candidates in the past: nothing lies from asOf on.
    expect(firingsOf(run(terms, "2027-02-17", null, {}), "A10")).toEqual([maturityFiring(1, "info")]);
  });

  test("a conflict never fires a downgrade, and the state keeps the highest severity delivered", () => {
    const terms = maturityIn("2027-02-15", "2027-02-16");
    const high = run(terms, "2027-02-16", null, {});
    const later = run(terms, "2027-02-17", high.state, {});
    expect(firingsOf(later, "A10")).toEqual([]);
    expect(later.state.a10.conflicts).toEqual([{ path: "dates.maturity", candidates: ["2027-02-15", "2027-02-16"], severity: "high" }]);
  });

  test("a conflict that is resolved leaves the state silently, and one that returns is new", () => {
    const first = run(maturityIn("2027-02-15", "2027-02-16"), "2026-11-01", null, {});
    const resolved = run(buildTerms(), "2026-11-02", first.state, {});
    expect(resolved.firings).toEqual([]);
    expect(resolved.state.a10).toEqual({ fired: 1, conflicts: [], schedule: SCHEDULE });
    const back = run(maturityIn("2027-02-15", "2027-02-16"), "2026-11-03", resolved.state, {});
    expect(firingsOf(back, "A10")).toEqual([maturityFiring(2, "info")]);
  });

  test("call.level in conflict on its own: Info, once", () => {
    const terms = buildTerms();
    terms.call.level = conflict(9500, 10000);
    const first = run(terms, "2026-11-01", null, {});
    expect(firingsOf(first, "A10")).toEqual([a10Firing("call.level", "call.level", 1, "info")]);
    expect(first.state.a10).toEqual({ fired: 1, conflicts: [{ path: "call.level", candidates: ["10000", "9500"], severity: "info" }], schedule: SCHEDULE });
    const second = run(terms, "2026-11-02", first.state, {});
    expect(firingsOf(second, "A10")).toEqual([]);
    expect(second.state.a10).toEqual(first.state.a10);
  });

  test("a term that is not a date is Info however near its candidates read as dates", () => {
    const terms = buildTerms();
    terms.issuer = conflict("2026-11-02", "2026-11-03");
    expect(firingsOf(run(terms, "2026-11-01", null, {}), "A10")).toEqual([a10Firing("issuer", "issuer", 1, "info")]);
    // Every term that is not a date, each alone, with candidates that read as dates a day away.
    const near = <T,>(): Term<T> => conflict("2026-11-02", "2026-11-03") as unknown as Term<T>;
    const NOT_DATES: Array<[path: string, set: (terms: Terms) => void]> = [
      ["identifiers.cusip", (t) => (t.identifiers = { cusip: near() })],
      ["identifiers.isin", (t) => (t.identifiers = { isin: near() })],
      ["underlyings.performance_rounding", (t) => (t.underlyings.performance_rounding = near())],
      ["call.level", (t) => (t.call.level = near())],
      ["call.non_call_months", (t) => (t.call.non_call_months = near())],
      ["call.frequency", (t) => (t.call.frequency = near())],
      ["premium.rate_per_year", (t) => (t.premium.rate_per_year = near())],
      ["premium.accrual", (t) => (t.premium.accrual = near())],
      ["barrier.level", (t) => (t.barrier.level = near())],
      ["barrier.observation", (t) => (t.barrier.observation = near())],
      ["barrier.below_barrier", (t) => (t.barrier.below_barrier = near())],
      ["economics.issue_price", (t) => (t.economics.issue_price = near())],
      ["economics.estimated_value", (t) => (t.economics.estimated_value = near())],
      ["economics.fees", (t) => (t.economics.fees = near())],
    ];
    for (const [path, set] of NOT_DATES) {
      const changed = buildTerms();
      set(changed);
      const fired = firingsOf(run(changed, "2026-11-01", null, { worst: null }), "A10");
      expect(brief(fired), path).toEqual([`A10 A10:${path}:1 A10:${path} info`]);
    }
    const member = buildTerms();
    const first = member.underlyings.members[0];
    if (first !== undefined) first.initial = near();
    expect(brief(firingsOf(run(member, "2026-11-01", null, { worst: null }), "A10"))).toEqual([
      "A10 A10:underlyings.members.m1.initial:1 A10:underlyings.members.m1.initial info",
    ]);
    // And every date term is High there.
    const DATES: Array<[path: string, set: (terms: Terms) => void]> = [
      ["dates.trade", (t) => (t.dates.trade = near())],
      ["dates.settlement", (t) => (t.dates.settlement = near())],
      ["dates.maturity", (t) => (t.dates.maturity = near())],
      ["dates.first_call_observation", (t) => (t.dates.first_call_observation = near())],
      ["dates.final_valuation", (t) => (t.dates.final_valuation = near())],
      ["dates.observation_schedule[1]", (t) => ((t.dates.observation_schedule ?? [])[1] = near())],
    ];
    for (const [path, set] of DATES) {
      const changed = buildTerms();
      set(changed);
      const fired = firingsOf(run(changed, "2026-11-01", null, { worst: null }), "A10");
      expect(brief(fired), path).toEqual([`A10 A10:${path}:1 A10:${path} high`]);
    }
  });

  test("several conflicts on one run are numbered in code-unit order of their fact paths", () => {
    const terms = buildTerms();
    terms.premium.accrual = conflict("simple", "compound");
    terms.call.level = conflict(9500, 10000, 9500);
    terms.dates.trade = conflict("2026-06-01", "2026-06-02", "2026-06-03");
    const result = run(terms, "2026-11-01", null, {});
    expect(firingsOf(result, "A10")).toEqual([
      a10Firing("call.level", "call.level", 1, "info"),
      a10Firing("dates.trade", "dates.trade", 2, "info", 3),
      a10Firing("premium.accrual", "premium.accrual", 3, "info"),
    ]);
    expect(result.state.a10.conflicts.map((entry) => entry.path)).toEqual(["call.level", "dates.trade", "premium.accrual"]);
    expect(result.state.a10.conflicts[0]?.candidates).toEqual(["10000", "9500"]);
  });

  test("with no number left A10 fires nothing, says so, and returns a10 unchanged", () => {
    const terms = maturityIn("2027-02-15", "2027-02-16");
    const a10 = { fired: Number.MAX_SAFE_INTEGER, conflicts: [], schedule: SCHEDULE };
    const result = run(terms, "2026-11-01", stateOf(terms, "2026-11-01", { a10 }), {});
    expect(firingsOf(result, "A10")).toEqual([]);
    // 2026-11-01 is a Sunday, so the market rules are skipped too; A10 runs every day.
    expect(result.skipped.filter((entry) => entry.rule === "A10")).toEqual([{ rule: "A10", reason: "counter-exhausted" }]);
    expect(result.state.a10).toEqual(a10);
    // One below the last number, one conflict still fits, and two do not.
    const oneLeft = { fired: Number.MAX_SAFE_INTEGER - 1, conflicts: [], schedule: SCHEDULE };
    const fits = run(terms, "2026-11-01", stateOf(terms, "2026-11-01", { a10: oneLeft }), {});
    expect(firingsOf(fits, "A10").map((firing) => firing.key)).toEqual([`A10:dates.maturity:${String(Number.MAX_SAFE_INTEGER)}`]);
    expect(fits.state.a10.fired).toBe(Number.MAX_SAFE_INTEGER);
    const two = maturityIn("2027-02-15", "2027-02-16");
    two.call.level = conflict(9500, 10000);
    const full = run(two, "2026-11-01", stateOf(two, "2026-11-01", { a10: oneLeft }), {});
    expect(firingsOf(full, "A10")).toEqual([]);
    expect(full.skipped.filter((entry) => entry.rule === "A10")).toEqual([{ rule: "A10", reason: "counter-exhausted" }]);
    expect(full.state.a10).toEqual(oneLeft);
  });

  test("a count past the last safe integer is refused as a state", () => {
    const terms = maturityIn("2027-02-15", "2027-02-16");
    const a10 = { fired: Number.MAX_SAFE_INTEGER + 1, conflicts: [], schedule: SCHEDULE };
    const view = buildView("2026-11-01", {});
    expect(evaluateAlerts(inputOf(terms, view, []), stateOf(terms, "2026-11-01", { a10 }), calendar)).toEqual({
      kind: "invalid",
      reasons: [{ code: "state-invalid", field: "a10.fired" }],
    });
  });

  test("the first nine-digit number is a key like any other", () => {
    const terms = maturityIn("2027-02-15", "2027-02-16");
    const eightNines = 10 ** 8 - 1;
    const a10 = { fired: eightNines, conflicts: [], schedule: SCHEDULE };
    const result = run(terms, "2026-11-01", stateOf(terms, "2026-11-01", { a10 }), {});
    const number = String(10 ** 8);
    expect(number).toHaveLength(9);
    expect(firingsOf(result, "A10")).toEqual([maturityFiring(10 ** 8, "info")]);
    expect(firingsOf(result, "A10")[0]?.key).toBe(`A10:dates.maturity:${number}`);
    expect(result.state.a10.fired).toBe(10 ** 8);
  });

  describe("a listed entry's conflict across changes to the list", () => {
    const pair = (): ReturnType<typeof conflict<string>> => conflict("2027-03-02", "2027-03-01");
    const PAIR = ["2027-03-01", "2027-03-02"];
    const listed = (entries: Term<string>[]): Terms => {
      const terms = buildTerms({ firstCall: "2027-01-04" });
      terms.dates.observation_schedule = entries;
      return terms;
    };
    const four = (): Terms => listed([primary("2027-01-04"), unknownTerm(), pair(), primary("2027-06-01")]);
    const five = (): Terms => listed([primary("2027-01-04"), unknownTerm(), pair(), pair(), primary("2027-06-01")]);
    const sameLength = (): Terms => listed([primary("2027-01-04"), unknownTerm(), pair(), pair()]);
    const entry = (index: number, number: number): Firing => {
      const path = `dates.observation_schedule[${String(index)}]`;
      return a10Firing(path, path, number, "info");
    };
    const remembered = (...indexes: number[]) =>
      indexes.map((index) => ({ path: `dates.observation_schedule[${String(index)}]`, candidates: PAIR, severity: "info" }));
    const FOUR = [["2027-01-04"], [], PAIR, ["2027-06-01"]];
    const FIVE = [["2027-01-04"], [], PAIR, PAIR, ["2027-06-01"]];

    test("an insertion, a second run, a removal and an unchanged run", () => {
      const first = run(four(), "2026-11-02", null, {});
      expect(firingsOf(first, "A10")).toEqual([entry(2, 1)]);
      expect(first.state.a10).toEqual({ fired: 1, conflicts: remembered(2), schedule: FOUR });

      const inserted = run(five(), "2026-11-03", first.state, {});
      expect(firingsOf(inserted, "A10")).toEqual([entry(2, 2), entry(3, 3)]);
      expect(inserted.state.a10).toEqual({ fired: 3, conflicts: remembered(2, 3), schedule: FIVE });

      // The state passes the shape check, and with it nothing fires again.
      const again = run(five(), "2026-11-03", inserted.state, {});
      expect(firingsOf(again, "A10")).toEqual([]);
      expect(again.state).toEqual(inserted.state);

      const removed = run(four(), "2026-11-04", again.state, {});
      expect(firingsOf(removed, "A10")).toEqual([entry(2, 4)]);
      expect(removed.state.a10).toEqual({ fired: 4, conflicts: remembered(2), schedule: FOUR });
      expect(removed.state.a10.schedule).toEqual(first.state.a10.schedule);

      const unchanged = run(four(), "2026-11-05", removed.state, {});
      expect(firingsOf(unchanged, "A10")).toEqual([]);
      expect(unchanged.state.a10).toEqual(removed.state.a10);
    });

    test("an insertion and a removal at once: the same length, and both entries fire", () => {
      const first = run(four(), "2026-11-02", null, {});
      const swapped = run(sameLength(), "2026-11-03", first.state, {});
      expect(firingsOf(swapped, "A10")).toEqual([entry(2, 2), entry(3, 3)]);
      expect(swapped.state.a10).toEqual({ fired: 3, conflicts: remembered(2, 3), schedule: [["2027-01-04"], [], PAIR, PAIR] });
    });

    test("a changed date anywhere in the list repeats the listed conflict once; a changed status does not", () => {
      const first = run(four(), "2026-11-02", null, {});
      const moved = listed([primary("2027-01-05"), unknownTerm(), pair(), primary("2027-06-01")]);
      moved.dates.first_call_observation = primary("2027-01-05");
      expect(firingsOf(run(moved, "2026-11-03", first.state, {}), "A10")).toEqual([entry(2, 2)]);
      const restated = listed([documented("2027-01-04"), unknownTerm(), pair(), documented("2027-06-01")]);
      expect(firingsOf(run(restated, "2026-11-03", first.state, {}), "A10")).toEqual([]);
      // The order of a conflict's candidates is not a change either.
      const reversed = listed([primary("2027-01-04"), unknownTerm(), conflict("2027-03-01", "2027-03-02"), primary("2027-06-01")]);
      const same = run(reversed, "2026-11-03", first.state, {});
      expect(firingsOf(same, "A10")).toEqual([]);
      expect(same.state.a10).toEqual(first.state.a10);
    });

    test("a conflict outside the list is not repeated when the list changes", () => {
      const withLevel = (terms: Terms): Terms => {
        terms.call.level = conflict(9500, 10000);
        return terms;
      };
      const first = run(withLevel(four()), "2026-11-02", null, {});
      expect(firingsOf(first, "A10").map((firing) => firing.key)).toEqual(["A10:call.level:1", "A10:dates.observation_schedule[2]:2"]);
      const inserted = run(withLevel(five()), "2026-11-03", first.state, {});
      expect(firingsOf(inserted, "A10").map((firing) => firing.key)).toEqual(["A10:dates.observation_schedule[2]:3", "A10:dates.observation_schedule[3]:4"]);
    });

    test("a schedule that stops being listed is remembered as null, and listing it again repeats its conflicts", () => {
      const first = run(four(), "2026-11-02", null, {});
      const unlisted = buildTerms({ firstCall: "2027-01-04", schedule: null });
      const gone = run(unlisted, "2026-11-03", first.state, {});
      expect(gone.state.a10).toEqual({ fired: 1, conflicts: [], schedule: null });
      expect(firingsOf(run(four(), "2026-11-04", gone.state, {}), "A10")).toEqual([entry(2, 2)]);
    });
  });

  test("a member's conflict is remembered by its token, so a reorder does not make it new", () => {
    const withConflict = (tickers: string[]): Terms => {
      const terms = buildTerms({ members: tickers });
      for (const member of terms.underlyings.members) {
        if (member.ticker === "TSTB") member.initial = conflict("100", "101");
      }
      return terms;
    };
    const first = run(withConflict(["TSTA", "TSTB"]), "2026-11-02", null, {});
    expect(firingsOf(first, "A10")).toEqual([a10Firing("underlyings.members[1].initial", "underlyings.members.m2.initial", 1, "info")]);
    expect(first.firings.find((firing) => firing.rule === "A10")?.text.title).toBe("Conflicting values for underlyings.members[1].initial");
    expect(first.state.a10.conflicts).toEqual([{ path: "underlyings.members.m2.initial", candidates: ["100", "101"], severity: "info" }]);

    const reordered = run(withConflict(["TSTB", "TSTA"]), "2026-11-03", first.state, {});
    expect(firingsOf(reordered, "A10")).toEqual([]);
    expect(reordered.state.a10).toEqual(first.state.a10);
    expect(reordered.state.members).toEqual(["TSTA", "TSTB"]);

    // A new conflict after the reorder prints the current path and keeps the token.
    const changed = withConflict(["TSTB", "TSTA"]);
    const moved = changed.underlyings.members[0];
    if (moved !== undefined) moved.initial = conflict("100", "102");
    const third = run(changed, "2026-11-04", reordered.state, {});
    expect(firingsOf(third, "A10")).toEqual([a10Firing("underlyings.members[0].initial", "underlyings.members.m2.initial", 2, "info")]);
  });
});

// ---------------------------------------------------------------------------------------------
// The result's order, and the same run twice
// ---------------------------------------------------------------------------------------------

describe("the result's order", () => {
  test("firings sort by severity, then rule, then key; suppressed and skipped by rule", () => {
    const OBS = "2027-01-22";
    const terms = buildTerms({ members: ["TSTB", "TSTA", "TSTC"], maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: "2027-02-24" });
    terms.call.level = conflict(9500, 10000);
    terms.dates.maturity = conflict("2027-02-26", "2027-03-01");
    // TSTA and TSTC have no close on the observation date; TSTC's latest is five trading days back.
    const closes = [
      ...closesThrough(["TSTB"], OBS),
      ...closesThrough(["TSTA"], "2027-01-21"),
      ...closesThrough(["TSTC"], "2027-01-14"),
    ];
    const result = run(terms, OBS, null, { status: "unknown", rows: [notCalled(0, "2026-10-22"), closeMissing(1, OBS)], next: null, worst: "1/2" }, closes);
    expect(brief(result.firings)).toEqual([
      `A8 A8:missing:${OBS}:m2 obs:${OBS} critical`,
      `A8 A8:missing:${OBS}:m3 obs:${OBS} critical`,
      "A10 A10:dates.maturity:2 A10:dates.maturity high",
      `A8 A8:stale:m3:${OBS} A8:stale:m3 notice`,
      `A9 A9:weekly:${OBS} A9 notice`,
      "A10 A10:call.level:1 A10:call.level info",
    ]);
    expect(result.suppressed).toEqual([{ rule: "A1", key: "A1", reason: "stale" }]);
    expect(result.skipped).toEqual([]);
    expect(result.state.members).toEqual(["TSTB", "TSTA", "TSTC"]);
  });

  test("A10 sorts before A3 by code unit, inside one severity", () => {
    const OBS = "2027-01-22";
    const terms = buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: "2027-02-24" });
    terms.call.level = documented(10000);
    terms.premium.accrual = conflict("simple", "compound");
    const result = run(terms, OBS, null, { rows: [notCalled(0, "2026-10-22"), notCalled(1, OBS)], next: null });
    expect(brief(result.firings)).toEqual([
      `A9 A9:weekly:${OBS} A9 notice`,
      "A10 A10:premium.accrual:1 A10:premium.accrual info",
      `A3 A3:${OBS}:result obs:${OBS} info`,
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// AC7: invalid input is refused whole
// ---------------------------------------------------------------------------------------------

/** `items` with one empty slot put in at index `at`: a hole, not an `undefined` that was set. */
function withHole<T>(items: readonly T[], at: number): T[] {
  const list: T[] = [];
  list.length = items.length + 1;
  items.forEach((item, index) => {
    list[index < at ? index : index + 1] = item;
  });
  return list;
}

describe("AC7: invalid input", () => {
  const terms = buildTerms();
  const DAY = "2027-01-05";
  const closes = closesThrough(["TSTA", "TSTB"], DAY);
  /** A valid state from the day before, for a case to break in one place. */
  const good = (): AlertState => stateOf(terms, "2027-01-04");
  const refuse = (prior: AlertState | null, asOf = DAY, viewAsOf = asOf): unknown =>
    evaluateAlerts({ terms, view: buildView(viewAsOf, { worst: "3/4" }), closes, asOf }, prior, calendar);
  const invalid = (...reasons: unknown[]): unknown => ({ kind: "invalid", reasons });
  const field = (name: string): unknown => ({ code: "state-invalid", field: name });

  test("the valid state the cases start from is accepted", () => {
    expect(alertsOf(evaluateAlerts(inputOf(terms, buildView(DAY, { worst: "3/4" }), closes), good(), calendar)).firings).toHaveLength(1);
  });

  test("as-of-invalid, alone", () => {
    for (const asOf of ["2027-02-30", "2027-1-25", "", "2027-01-05T00:00:00", "20270105"]) {
      expect(refuse(null, asOf), asOf).toEqual(invalid({ code: "as-of-invalid" }));
    }
  });

  test("outside-calendar, alone", () => {
    expect(refuse(null, "2061-01-04")).toEqual(invalid({ code: "outside-calendar", date: "2061-01-04" }));
    expect(refuse(null, "2025-12-31")).toEqual(invalid({ code: "outside-calendar", date: "2025-12-31" }));
    // The calendar's first and last days are inside it.
    expect(alertsOf(evaluateAlerts(inputOf(terms, buildView("2026-01-01"), []), null, calendar)).asOf).toBe("2026-01-01");
    expect(alertsOf(evaluateAlerts(inputOf(terms, buildView("2060-12-31"), []), null, calendar)).asOf).toBe("2060-12-31");
  });

  test("view-as-of-mismatch, alone", () => {
    expect(refuse(null, DAY, "2027-01-06")).toEqual(invalid({ code: "view-as-of-mismatch" }));
    expect(refuse(null, DAY, "2027-01-04")).toEqual(invalid({ code: "view-as-of-mismatch" }));
  });

  test("state-other-note, alone", () => {
    expect(refuse({ ...good(), note: "another-note" })).toEqual(invalid({ code: "state-other-note" }));
  });

  test("state-other-calendar, alone", () => {
    expect(refuse({ ...good(), calendar: "another-calendar" })).toEqual(invalid({ code: "state-other-calendar" }));
  });

  test("as-of-before-state, alone; the state's own day is not before it", () => {
    expect(refuse({ ...good(), asOf: "2027-01-06" })).toEqual(invalid({ code: "as-of-before-state", stateAsOf: "2027-01-06" }));
    expect(alertsOf(evaluateAlerts(inputOf(terms, buildView(DAY, { worst: "3/4" }), closes), { ...good(), asOf: DAY }, calendar)).asOf).toBe(DAY);
  });

  test("state-invalid, alone", () => {
    expect(refuse({ ...good(), version: 2 } as unknown as AlertState)).toEqual(invalid(field("version")));
  });

  test("the first of the two largest sets, in order", () => {
    const prior = { ...stateOf(terms, "2062-01-02"), note: "another-note", calendar: "another-calendar", version: 2 } as unknown as AlertState;
    expect(refuse(prior, "2061-01-04", "2061-01-05")).toEqual(
      invalid(
        { code: "outside-calendar", date: "2061-01-04" },
        { code: "view-as-of-mismatch" },
        { code: "state-other-note" },
        { code: "state-other-calendar" },
        { code: "as-of-before-state", stateAsOf: "2062-01-02" },
        field("version"),
      ),
    );
  });

  test("the second: an asOf that is not a date skips the checks that read it", () => {
    const prior = { ...stateOf(terms, "2062-01-02"), note: "another-note", calendar: "another-calendar", version: 2 } as unknown as AlertState;
    expect(refuse(prior, "2027-02-30", "2061-01-05")).toEqual(
      invalid({ code: "as-of-invalid" }, { code: "state-other-note" }, { code: "state-other-calendar" }, field("version")),
    );
  });

  test("an invalid result carries no firing and no state", () => {
    const result = refuse({ ...good(), version: 2 } as unknown as AlertState);
    expect(Object.keys(result as object).sort()).toEqual(["kind", "reasons"]);
  });

  // One case, or more, for each rule of the state's shape. Each breaks one field of a valid state.
  const SHAPE: Array<[rule: string, fieldName: string, change: (state: AlertState) => unknown]> = [
    ["version is 1", "version", (s) => ({ ...s, version: 0 })],
    ["version is 1, not a string", "version", (s) => ({ ...s, version: "1" })],
    ["asOf is a real date", "asOf", (s) => ({ ...s, asOf: "2027-02-30" })],
    ["a1.band is a band", "a1.band", (s) => ({ ...s, a1: { band: "low", lastFired: null } })],
    ["a1.lastFired names a band that fired", "a1.lastFired", (s) => ({ ...s, a1: { band: "none", lastFired: { band: "none", date: "2027-01-04" } } })],
    ["a1.lastFired's date is real", "a1.lastFired", (s) => ({ ...s, a1: { band: "watch", lastFired: { band: "watch", date: "2027-02-30" } } })],
    ["a1.lastFired's date is on or before the state's", "a1.lastFired", (s) => ({ ...s, a1: { band: "watch", lastFired: { band: "watch", date: "2027-01-05" } } })],
    ["an a3 key matches its grammar", "a3", (s) => ({ ...s, a3: ["2027-01-22:t9"] })],
    ["an a3 key has no ticker in it", "a3", (s) => ({ ...s, a3: ["2027-01-22:TSTA:result"] })],
    ["an a3 key's date is real", "a3", (s) => ({ ...s, a3: ["2027-02-30:t5"] })],
    ["an a3 result key's date is on or before the state's", "a3", (s) => ({ ...s, a3: ["2027-01-05:result"] })],
    ["a3 is in code-unit order", "a3", (s) => ({ ...s, a3: ["2027-01-22:t5", "2027-01-22:t1"] })],
    ["a3 has no duplicate", "a3", (s) => ({ ...s, a3: ["2027-01-22:t5", "2027-01-22:t5"] })],
    ["a3 is a list of strings", "a3", (s) => ({ ...s, a3: [20270122] })],
    ["an a4 date is real", "a4", (s) => ({ ...s, a4: ["2026-02-30"] })],
    ["an a4 date is on or before the state's", "a4", (s) => ({ ...s, a4: ["2027-01-05"] })],
    ["a4 is in code-unit order", "a4", (s) => ({ ...s, a4: ["2026-12-01", "2026-09-01"] })],
    ["a4 has no duplicate", "a4", (s) => ({ ...s, a4: ["2026-12-01", "2026-12-01"] })],
    ["an a8.stale entry is a token", "a8.stale", (s) => ({ ...s, a8: { stale: ["TSTA"], missing: [] } })],
    ["a token counts from 1", "a8.stale", (s) => ({ ...s, a8: { stale: ["m0"], missing: [] } })],
    ["a token has no leading zero", "a8.stale", (s) => ({ ...s, a8: { stale: ["m01"], missing: [] } })],
    ["a token is within members", "a8.stale", (s) => ({ ...s, a8: { stale: ["m3"], missing: [] } })],
    ["a8.stale is in code-unit order", "a8.stale", (s) => ({ ...s, a8: { stale: ["m2", "m1"], missing: [] } })],
    ["a8.stale has no duplicate", "a8.stale", (s) => ({ ...s, a8: { stale: ["m1", "m1"], missing: [] } })],
    ["an a8.missing key matches its grammar", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: ["2027-01-04"] } })],
    ["an a8.missing key's date is real", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: ["2027-02-30:m1"] } })],
    ["an a8.missing key's date is on or before the state's", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: ["2027-01-05:m1"] } })],
    ["an a8.missing key's token is within members", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: ["2027-01-04:m3"] } })],
    ["an a8.missing key holds a token, not a ticker", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: ["2027-01-04:TSTA"] } })],
    ["a8.missing is in code-unit order", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: ["2027-01-04:m2", "2027-01-04:m1"] } })],
    ["members are distinct", "members", (s) => ({ ...s, members: ["TSTA", "TSTA"] })],
    ["members are not empty strings", "members", (s) => ({ ...s, members: ["TSTA", ""] })],
    ["members is a list of strings", "members", (s) => ({ ...s, members: "TSTA" })],
    ["a9.lastNotice is a real date", "a9.lastNotice", (s) => ({ ...s, a9: { ...s.a9, lastNotice: "2027-02-30" } })],
    ["a9.lastNotice is on or before the state's date", "a9.lastNotice", (s) => ({ ...s, a9: { ...s.a9, lastNotice: "2027-01-05" } })],
    ["a9.high30 is a flag", "a9.high30", (s) => ({ ...s, a9: { ...s.a9, high30: 1 } })],
    ["a9.high7 implies a9.high30", "a9.high7", (s) => ({ ...s, a9: { ...s.a9, high7: true } })],
    ["a snooze has real dates", "a9.snooze", (s) => ({ ...s, a9: { ...s.a9, snooze: { setOn: "2027-02-30", until: "2027-03-05" } } })],
    ["a snooze's end is a real date", "a9.snooze", (s) => ({ ...s, a9: { ...s.a9, snooze: { setOn: "2027-01-04", until: "soon" } } })],
    ["a snooze is set on or before its end", "a9.snooze", (s) => ({ ...s, a9: { ...s.a9, snooze: { setOn: "2027-01-04", until: "2027-01-03" } } })],
    ["a snooze is set on or before the run's day", "a9.snooze", (s) => ({ ...s, a9: { ...s.a9, snooze: { setOn: "2027-01-06", until: "2027-01-10" } } })],
    ["a10.fired is a whole number", "a10.fired", (s) => ({ ...s, a10: { ...s.a10, fired: 1.5 } })],
    ["a10.fired is not negative", "a10.fired", (s) => ({ ...s, a10: { ...s.a10, fired: -1 } })],
    ["a10.fired is a safe integer", "a10.fired", (s) => ({ ...s, a10: { ...s.a10, fired: 2 ** 53 } })],
    [
      "a10.fired is no smaller than the number of conflicts",
      "a10.fired",
      (s) => ({ ...s, a10: { ...s.a10, fired: 0, conflicts: [{ path: "call.level", candidates: ["10000", "9500"], severity: "info" }] } }),
    ],
    [
      "a10.conflicts is in code-unit order of path",
      "a10.conflicts",
      (s) => ({
        ...s,
        a10: {
          ...s.a10,
          fired: 2,
          conflicts: [
            { path: "dates.maturity", candidates: ["2027-02-15", "2027-02-16"], severity: "info" },
            { path: "call.level", candidates: ["10000", "9500"], severity: "info" },
          ],
        },
      }),
    ],
    [
      "a conflict's path is there once",
      "a10.conflicts",
      (s) => ({
        ...s,
        a10: {
          ...s.a10,
          fired: 2,
          conflicts: [
            { path: "call.level", candidates: ["10000", "9500"], severity: "info" },
            { path: "call.level", candidates: ["10000", "9500"], severity: "info" },
          ],
        },
      }),
    ],
    ["a conflict has candidates", "a10.conflicts", (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: [{ path: "call.level", candidates: [], severity: "info" }] } })],
    [
      "a conflict's candidates are sorted",
      "a10.conflicts",
      (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: [{ path: "call.level", candidates: ["9500", "10000"], severity: "info" }] } }),
    ],
    [
      "a conflict's severity is one A10 gives",
      "a10.conflicts",
      (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: [{ path: "call.level", candidates: ["10000", "9500"], severity: "notice" }] } }),
    ],
    [
      "a member's fact path holds a token within members",
      "a10.conflicts",
      (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: [{ path: "underlyings.members.m3.initial", candidates: ["100", "101"], severity: "info" }] } }),
    ],
    [
      "a member's fact path holds a token, not an index",
      "a10.conflicts",
      (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: [{ path: "underlyings.members[1].initial", candidates: ["100", "101"], severity: "info" }] } }),
    ],
    [
      "a listed entry's path names an index below the schedule's length",
      "a10.conflicts",
      (s) => ({
        ...s,
        a10: { ...s.a10, fired: 1, conflicts: [{ path: "dates.observation_schedule[3]", candidates: ["2027-03-01", "2027-03-02"], severity: "info" }] },
      }),
    ],
    [
      "a listed entry's path needs a remembered schedule",
      "a10.conflicts",
      (s) => ({
        ...s,
        a10: { fired: 1, conflicts: [{ path: "dates.observation_schedule[0]", candidates: ["2027-03-01", "2027-03-02"], severity: "info" }], schedule: null },
      }),
    ],
    ["a10.schedule is null or a list of lists of strings", "a10.schedule", (s) => ({ ...s, a10: { ...s.a10, schedule: ["2026-12-01"] } })],
    ["an entry of a10.schedule is sorted", "a10.schedule", (s) => ({ ...s, a10: { ...s.a10, schedule: [["2027-03-02", "2027-03-01"]] } })],
    ["an entry of a10.schedule has no duplicate", "a10.schedule", (s) => ({ ...s, a10: { ...s.a10, schedule: [["2027-03-01", "2027-03-01"]] } })],
    // Every slot of a list counts, an empty one included: `Array.prototype.every` skips those.
    ["members has no empty slot", "members", (s) => ({ ...s, members: withHole([], 0) })],
    ["members has no empty slot between two tickers", "members", (s) => ({ ...s, members: withHole(["TSTA", "TSTB"], 1) })],
    ["a3 has no empty slot", "a3", (s) => ({ ...s, a3: withHole([], 0) })],
    ["a4 has no empty slot", "a4", (s) => ({ ...s, a4: withHole([], 0) })],
    ["a4 has no empty slot after a date", "a4", (s) => ({ ...s, a4: withHole(["2026-09-01"], 1) })],
    ["a8.stale has no empty slot", "a8.stale", (s) => ({ ...s, a8: { stale: withHole([], 0), missing: [] } })],
    ["a8.missing has no empty slot", "a8.missing", (s) => ({ ...s, a8: { stale: [], missing: withHole([], 0) } })],
    ["a10.conflicts has no empty slot", "a10.conflicts", (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: withHole([], 0) } })],
    [
      "a conflict's candidates have no empty slot",
      "a10.conflicts",
      (s) => ({ ...s, a10: { ...s.a10, fired: 1, conflicts: [{ path: "call.level", candidates: withHole([], 0), severity: "info" }] } }),
    ],
    ["a10.schedule has no empty slot", "a10.schedule", (s) => ({ ...s, a10: { ...s.a10, schedule: withHole([], 0) } })],
    ["a10.schedule has no empty slot after an entry", "a10.schedule", (s) => ({ ...s, a10: { ...s.a10, schedule: withHole([["2027-03-01"]], 1) } })],
    ["an entry of a10.schedule has no empty slot", "a10.schedule", (s) => ({ ...s, a10: { ...s.a10, schedule: [withHole([], 0)] } })],
  ];

  for (const [rule, fieldName, change] of SHAPE) {
    test(`shape: ${rule} (${fieldName})`, () => {
      expect(refuse(change(good()) as AlertState)).toEqual(invalid(field(fieldName)));
    });
  }

  test("the shape cases name every field of the state that has a rule", () => {
    expect([...new Set(SHAPE.map(([, fieldName]) => fieldName))].sort()).toEqual([
      "a1.band",
      "a1.lastFired",
      "a10.conflicts",
      "a10.fired",
      "a10.schedule",
      "a3",
      "a4",
      "a8.missing",
      "a8.stale",
      "a9.high30",
      "a9.high7",
      "a9.lastNotice",
      "a9.snooze",
      "asOf",
      "members",
      "version",
    ]);
  });

  test("several failing fields are listed once each, in code-unit order", () => {
    const prior = { ...good(), version: 3, a4: ["2026-02-30", "2026-02-31"], a3: ["x"], members: [""] } as unknown as AlertState;
    expect(refuse(prior)).toEqual(invalid(field("a3"), field("a4"), field("members"), field("version")));
  });

  test("the shape allows what the evaluator returns", () => {
    // A reminder's key holds the observation's date, which is after the state's own.
    const future = { ...good(), a3: ["2027-01-22:t1", "2027-01-22:t5"] };
    expect(alertsOf(refuse(future) as never).state.a3).toEqual(["2027-01-22:t1", "2027-01-22:t5"]);
    // A result and a missing close are held to the state's own day, and that day itself is inside.
    const onDay = { ...good(), a3: ["2027-01-04:result"], a8: { stale: [], missing: ["2027-01-04:m1"] } };
    const kept = alertsOf(refuse(onDay) as never).state;
    expect(kept.a3).toEqual(["2027-01-04:result"]);
    expect(kept.a8.missing).toEqual(["2027-01-04:m1"]);
    // The outer list of a10.schedule keeps the terms' order and its equal entries.
    const listed = buildTerms({ firstCall: "2027-06-01", schedule: ["2027-06-01", "2027-03-01", "2027-06-01"] });
    const state = stateOf(listed, "2027-01-04");
    expect(state.a10.schedule).toEqual([["2027-06-01"], ["2027-03-01"], ["2027-06-01"]]);
    const result = evaluateAlerts(inputOf(listed, buildView(DAY), closes), state, calendar);
    expect(alertsOf(result).state.a10.schedule).toEqual(state.a10.schedule);
    // A snooze may end after the state's day and after the run's.
    const snoozed = { ...good(), a9: { ...good().a9, snooze: { setOn: DAY, until: "2027-03-01" } } };
    expect(alertsOf(refuse(snoozed) as never).kind).toBe("alerts");
  });

  test("the hole helper builds a list with an empty slot, which every() skips", () => {
    const one = withHole<string>([], 0);
    expect(one).toHaveLength(1);
    expect(Object.keys(one)).toEqual([]);
    expect(one.every((item) => typeof item === "string")).toBe(true);
    const three = withHole(["TSTA", "TSTB"], 1);
    expect(three).toHaveLength(3);
    expect(Object.keys(three)).toEqual(["0", "2"]);
    expect([three[0], three[2]]).toEqual(["TSTA", "TSTB"]);
  });

  for (const name of ["members", "a4"] as const) {
    test(`an empty slot in ${name} is refused on the first call, so no state it leads to is refused on replay`, () => {
      // Before every slot was checked, this state was accepted and the state returned for it was refused.
      const sparse = { ...good(), [name]: withHole([], 0) } as AlertState;
      expect(refuse(sparse)).toEqual(invalid(field(name)));
      // The same state with the list as the evaluator writes it: accepted, and its own state replays.
      const input = inputOf(terms, buildView(DAY, { worst: "3/4" }), closes);
      const first = alertsOf(evaluateAlerts(input, good(), calendar));
      for (const list of [first.state.members, first.state.a3, first.state.a4, first.state.a8.stale, first.state.a8.missing, first.state.a10.conflicts]) {
        expect(Object.keys(list)).toHaveLength(list.length);
      }
      for (const entry of first.state.a10.schedule ?? []) expect(Object.keys(entry)).toHaveLength(entry.length);
      const again = alertsOf(evaluateAlerts(input, first.state, calendar));
      expect(again.firings).toEqual([]);
      expect(again.state).toEqual(first.state);
    });
  }

  test("a result or a missing close dated after the state's day is refused, so it cannot stand in for one not yet delivered", () => {
    // A state from the trading day before an observation, holding that observation's reminders.
    const OBS = "2027-01-22";
    const noted = buildTerms({ maturity: "2027-03-01", schedule: ["2026-07-22", "2026-10-22", OBS], finalValuation: "2027-02-24" });
    const earlier = [notCalled(0, "2026-07-22"), notCalled(1, "2026-10-22")];
    const before = run(noted, "2027-01-21", null, { rows: earlier, next: { kind: "call", scheduleIndex: 2, date: OBS, evidenced: true } }).state;
    expect(before.a3).toEqual([`${OBS}:t1`]);
    const live: ViewOptions = { rows: [...earlier, notCalled(2, OBS)], next: { kind: "final", scheduleIndex: null, date: "2027-02-24", evidenced: true } };
    const stopped: ViewOptions = { status: "unknown", rows: [...earlier, closeMissing(2, OBS)], next: null, worst: null };
    const full = closesThrough(["TSTA", "TSTB"], OBS);
    const bare = without(full, "TSTB", OBS);
    const onDay = (prior: AlertState, options: ViewOptions, closes: readonly Close[]): unknown =>
      evaluateAlerts(inputOf(noted, buildView(OBS, options), closes), prior, calendar);
    // As the evaluator returned it, the state lets the day's result through, and its missing close.
    expect(brief(alertsOf(onDay(before, live, full) as never).firings)).toEqual([`A3 A3:${OBS}:result obs:${OBS} notice`]);
    expect(brief(alertsOf(onDay(before, stopped, bare) as never).firings)).toEqual([`A8 A8:missing:${OBS}:m2 obs:${OBS} critical`]);
    // With either one written in ahead of its day, the state is refused whole and nothing is kept back.
    const ahead = { ...before, a3: [`${OBS}:result`, `${OBS}:t1`] };
    expect(onDay(ahead, live, full)).toEqual(invalid(field("a3")));
    const absent = { ...before, a8: { stale: [], missing: [`${OBS}:m2`] } };
    expect(onDay(absent, stopped, bare)).toEqual(invalid(field("a8.missing")));
    // The bound is the state's own day, not the run's: the same keys dated on the state's day stand.
    const own = { ...before, a3: ["2027-01-21:result", `${OBS}:t1`], a8: { stale: [], missing: ["2027-01-21:m2"] } };
    expect(alertsOf(onDay(own, live, full) as never).state.a3).toEqual(["2027-01-21:result", `${OBS}:result`, `${OBS}:t1`]);
    expect(alertsOf(onDay(own, stopped, bare) as never).state.a8.missing).toEqual(["2027-01-21:m2", `${OBS}:m2`]);
  });

  test("with an asOf that is not a date, the snooze's bound on it is skipped", () => {
    const prior = { ...good(), a9: { ...good().a9, snooze: { setOn: "2027-06-01", until: "2027-06-10" } } };
    expect(refuse(prior, "2027-02-30")).toEqual(invalid({ code: "as-of-invalid" }));
    expect(refuse(prior)).toEqual(invalid(field("a9.snooze")));
  });

  test("a state that is not an object is refused field by field, never thrown on", () => {
    const result = refuse("state" as unknown as AlertState) as { kind: string; reasons: Array<{ code: string }> };
    expect(result.kind).toBe("invalid");
    expect(result.reasons.map((reason) => reason.code)).toContain("state-invalid");
    expect(result.reasons.map((reason) => reason.code)).toContain("state-other-note");
  });
});
