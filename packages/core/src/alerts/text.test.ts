import { expect, test } from "vitest";
import { cusipCheckDigit } from "../terms/cusip.ts";
import type { Terms } from "../terms/types.ts";
import { evaluateAlerts } from "./evaluate.ts";
import {
  FOOTER,
  compareToMultiple,
  compareWhole,
  divideWhole,
  dollars,
  formatAlert,
  isSafeTicker,
  memberLabel,
  multiplyWhole,
  observationName,
  parseRatio,
  percent,
  type TextInput,
} from "./text.ts";
import { alertsOf, buildTerms, buildView, calendar, closesThrough, documented, firingsOf, inputOf, notCalled, primary } from "./types.test.ts";
import type { AlertText } from "./types.ts";

test("the footer is the fixed footer", () => {
  expect(FOOTER).toBe("Information only, not advice. Your offering documents govern.");
});

// The spec's percentage list (Frozen values, Percentages), value for value.
const PERCENTAGES: Array<[ratio: string, printed: string]> = [
  ["3/4", "75.0%"],
  ["33/50", "66.0%"],
  ["5999/10000", "59.9%"],
  ["177/2000", "8.8%"],
  ["2/3", "66.6%"],
  ["1/1", "100.0%"],
  ["12345/100", "12,345.0%"],
  ["1000000/1", "100,000,000.0%"],
  ["6004/10000", "60.0%"],
];

for (const [ratio, printed] of PERCENTAGES) {
  test(`${ratio} prints as ${printed}`, () => {
    expect(percent(ratio)).toBe(printed);
  });
}

test("the percentage list has the spec's nine values", () => {
  expect(PERCENTAGES).toHaveLength(9);
});

test("a percentage is truncated, never rounded up, and never prints above the level measured", () => {
  // 8.85% and 59.99%: half-up would print 8.9% and 60.0%.
  expect(percent("177/2000")).toBe("8.8%");
  expect(percent("5999/10000")).toBe("59.9%");
  expect(percent("59999/100000")).toBe("59.9%");
  expect(percent("3/5")).toBe("60.0%");
  // A level below a barrier of 6005/10000 prints as the barrier itself would.
  expect(percent("6004/10000")).toBe(percent("6005/10000"));
  expect(percent("0/1")).toBe("0.0%");
  expect(percent("1/1000")).toBe("0.1%");
  expect(percent("1/1001")).toBe("0.0%");
  expect(percent("999/1000")).toBe("99.9%");
  expect(percent("9999/10000")).toBe("99.9%");
});

test("a percentage's whole part is grouped in threes, so no printed run is longer than three digits", () => {
  expect(percent("10/1")).toBe("1,000.0%");
  expect(percent("9999/1000")).toBe("999.9%");
  expect(percent("12345/100")).toBe("12,345.0%");
  expect(percent("1000000/1")).toBe("100,000,000.0%");
  expect(/[0-9]{4}/.test(percent("1000000/1"))).toBe(false);
});

test("a percentage is exact past what a double holds", () => {
  // 2^53 + 1 over 2^53: a double reads the two as equal and would print 100.0% for both.
  const big = (2n ** 53n + 1n).toString();
  const base = (2n ** 53n).toString();
  expect(percent(`${big}/${base}`)).toBe("100.0%");
  expect(percent(`${base}/${big}`)).toBe("99.9%");
  const wide = (10n ** 40n).toString();
  expect(percent(`${wide}/3`)).toBe(`${(10n ** 43n / 3n).toString().slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.3%`);
});

test("a ratio that is not a fraction is refused, not printed", () => {
  expect(() => percent("0.75")).toThrow();
  expect(() => percent("3/0")).toThrow();
  expect(() => percent("-3/4")).toThrow();
  expect(() => percent("03/4")).toThrow();
  expect(parseRatio("3/4")).toEqual({ p: "3", q: "4" });
  expect(parseRatio("3")).toBeNull();
  expect(parseRatio(" 3/4")).toBeNull();
});

test("whole-number arithmetic agrees with exact integers", () => {
  const samples = ["0", "1", "7", "10", "99", "100", "12345", "9007199254740993", "340282366920938463463374607431768211456"];
  for (const left of samples) {
    for (const right of samples) {
      expect(multiplyWhole(left, right)).toBe((BigInt(left) * BigInt(right)).toString());
      const order = BigInt(left) < BigInt(right) ? -1 : BigInt(left) > BigInt(right) ? 1 : 0;
      expect(Math.sign(compareWhole(left, right))).toBe(order);
      if (right !== "0") expect(divideWhole(left, right)).toBe((BigInt(left) / BigInt(right)).toString());
    }
  }
  expect(() => divideWhole("1", "0")).toThrow();
  expect(() => multiplyWhole("1.5", "2")).toThrow();
  expect(() => compareWhole("01", "1")).toThrow();
});

test("a level is compared with a multiple of the barrier exactly", () => {
  const barrier = { p: "3", q: "5" };
  expect(compareToMultiple({ p: "3", q: "4" }, barrier, 5, 4)).toBe(0);
  expect(compareToMultiple({ p: "3001", q: "4000" }, barrier, 5, 4)).toBeGreaterThan(0);
  expect(compareToMultiple({ p: "2999", q: "4000" }, barrier, 5, 4)).toBeLessThan(0);
  expect(compareToMultiple({ p: "3", q: "5" }, barrier, 1, 1)).toBe(0);
  expect(compareToMultiple({ p: "599999", q: "1000000" }, barrier, 1, 1)).toBeLessThan(0);
});

test("amounts are dollars with two decimals from cents, grouped in threes", () => {
  expect(dollars(105000)).toBe("$1,050.00");
  expect(dollars(100000)).toBe("$1,000.00");
  expect(dollars(0)).toBe("$0.00");
  expect(dollars(5)).toBe("$0.05");
  expect(dollars(99)).toBe("$0.99");
  expect(dollars(12345678)).toBe("$123,456.78");
  expect(() => dollars(-1)).toThrow();
  expect(() => dollars(1.5)).toThrow();
  expect(() => dollars(Number.NaN)).toThrow();
});

// --- Safe tickers -------------------------------------------------------------------------------

/** Nine letters and digits that end in their own valid check digit, built here and never written out. */
function checkedRun(body: string): string {
  const digit = cusipCheckDigit(body);
  if (digit === null) throw new Error("body is not eight letters and digits");
  return `${body}${String(digit)}`;
}

test("an ordinary ticker is safe", () => {
  for (const ticker of ["TSTA", "ALFA", "BRK.B", "A8", "M1", "OBS", "X", "SHOULDER", "BUYER", "HOLDS", "RESELL"]) {
    expect(isSafeTicker(ticker, [])).toBe(true);
    expect(memberLabel(ticker, 1, [])).toBe(ticker);
  }
});

test("a ticker that reads as one of the four copy words is not safe, in any case", () => {
  for (const word of ["should", "buy", "sell", "hold"]) {
    expect(isSafeTicker(word.toUpperCase(), [])).toBe(false);
    expect(isSafeTicker(word, [])).toBe(false);
    expect(isSafeTicker(`${word[0]?.toUpperCase() ?? ""}${word.slice(1)}`, [])).toBe(false);
    // A period or a digit ends a word, as the copy lint reads one.
    expect(isSafeTicker(`${word.toUpperCase()}.A`, [])).toBe(false);
    expect(isSafeTicker(`A.${word.toUpperCase()}`, [])).toBe(false);
    expect(isSafeTicker(`${word.toUpperCase()}2`, [])).toBe(false);
    expect(memberLabel(word.toUpperCase(), 3, [])).toBe("underlying 3");
  }
});

test("a run of nine letters and digits with a valid check digit is not safe, alone or beside a period", () => {
  const run = checkedRun("TSTCUSIP");
  expect(run).toHaveLength(9);
  expect(isSafeTicker(run, [])).toBe(false);
  expect(isSafeTicker(`${run}.`, [])).toBe(false);
  expect(isSafeTicker(`A.${run}`, [])).toBe(false);
  expect(isSafeTicker(run.toLowerCase(), [])).toBe(false);
  expect(memberLabel(`${run}.`, 2, [])).toBe("underlying 2");
  // The same eight characters with any other last digit are an ordinary ticker.
  const digit = Number(run[8]);
  const other = `${run.slice(0, 8)}${String((digit + 1) % 10)}`;
  expect(isSafeTicker(other, [])).toBe(true);
  // Ten in a row are not nine: the rule is the tripwire's, on each maximal run.
  expect(isSafeTicker(`${run}A`, [])).toBe(true);
});

test("a ticker with a run of nine or more digits is not safe", () => {
  const nine = "1".repeat(9);
  expect(isSafeTicker(`T${nine}`, [])).toBe(false);
  expect(isSafeTicker(`T${nine}1`, [])).toBe(false);
  expect(isSafeTicker(`T${"1".repeat(8)}`, [])).toBe(true);
  expect(isSafeTicker(`T${"1".repeat(4)}.${"1".repeat(5)}`, [])).toBe(true);
  expect(memberLabel(`T${nine}`, 4, [])).toBe("underlying 4");
});

test("a ticker equal to a screened value is not safe, whatever its case", () => {
  expect(isSafeTicker("ACME", ["acme"])).toBe(false);
  expect(isSafeTicker("ACME", ["Other", "ACME"])).toBe(false);
  expect(isSafeTicker("acme", ["ACME"])).toBe(false);
  expect(isSafeTicker("ACME", ["ACMEX"])).toBe(true);
  expect(isSafeTicker("ACME", [])).toBe(true);
  expect(memberLabel("ACME", 1, ["acme"])).toBe("underlying 1");
  expect(memberLabel("ACME", null, ["acme"])).toBe("underlying");
});

// --- Observation names ----------------------------------------------------------------------------

test("an observation is named by its kind and its place in the schedule", () => {
  expect(observationName("call", 0)).toBe("Observation 1");
  expect(observationName("call", 2)).toBe("Observation 3");
  expect(observationName("observation", 1)).toBe("Observation 2");
  expect(observationName("final", null)).toBe("Final valuation");
  expect(observationName("final", 7)).toBe("Final valuation");
  expect(observationName("call", null)).toBe("Observation");
  expect(observationName("observation", null)).toBe("Observation");
});

// --- The Text table, one firing per row, all five fields --------------------------------------------

const FINAL_ONLY = "The barrier is tested only on the final valuation date.";
const PAUSE = "Barrier alerts for this note pause until every underlying has a current close on the latest close date.";

const a1 = (changes: Partial<Extract<TextInput, { rule: "A1" }>>): TextInput => ({
  rule: "A1",
  band: "watch",
  ticker: "TSTA",
  ratio: "3/4",
  date: "2027-01-05",
  provisional: false,
  unverified: [],
  barrierOnFinalOnly: true,
  ...changes,
});

const ROWS: Array<[name: string, input: TextInput, title: string, happened: string, notMeaning: string, detail: string]> = [
  ["A1 Watch", a1({}), "Worst-of in Watch band", "TSTA closed at 75.0% of its initial level on 2027-01-05.", FINAL_ONLY, ""],
  [
    "A1 Elevated",
    a1({ band: "elevated", ratio: "33/50", date: "2027-01-11" }),
    "Worst-of in Elevated band",
    "TSTA closed at 66.0% of its initial level on 2027-01-11.",
    FINAL_ONLY,
    "",
  ],
  [
    "A1 Below",
    a1({ band: "below", ratio: "5999/10000", date: "2027-01-14" }),
    "Worst-of below the barrier",
    "TSTA closed at 59.9% of its initial level on 2027-01-14.",
    FINAL_ONLY,
    "",
  ],
  [
    "A1 with a barrier term that is not settled",
    a1({ barrierOnFinalOnly: false }),
    "Worst-of in Watch band",
    "TSTA closed at 75.0% of its initial level on 2027-01-05.",
    "",
    "",
  ],
  [
    "A1, provisional, unverified terms",
    a1({ provisional: true, unverified: ["underlyings.members[0].initial", "dates.maturity"] }),
    "Worst-of in Watch band (provisional)",
    "TSTA closed at 75.0% of its initial level on 2027-01-05. Unverified: dates.maturity, underlyings.members[0].initial.",
    FINAL_ONLY,
    "",
  ],
  [
    "A1, provisional, status unknown",
    a1({ band: "below", ratio: "1/2", provisional: true }),
    "Worst-of below the barrier (provisional)",
    "TSTA closed at 50.0% of its initial level on 2027-01-05. The note's status is unknown.",
    FINAL_ONLY,
    "",
  ],
  [
    "A3 T-5",
    { rule: "A3", part: "reminder", observation: "Observation 3", date: "2027-01-22", tradingDays: 5, estimated: false, unverified: [] },
    "Observation 3 on 2027-01-22",
    "Observation 3 is in 5 trading days.",
    "",
    "",
  ],
  [
    "A3 T-1",
    { rule: "A3", part: "reminder", observation: "Final valuation", date: "2027-02-24", tradingDays: 1, estimated: false, unverified: [] },
    "Final valuation on 2027-02-24",
    "Final valuation is in 1 trading day.",
    "",
    "",
  ],
  [
    "A3 reminder on an estimated date",
    { rule: "A3", part: "reminder", observation: "Observation 3", date: "2027-01-22", tradingDays: 2, estimated: true, unverified: ["dates.observation_schedule[2]"] },
    "Observation 3 on 2027-01-22",
    "Observation 3 is in 2 trading days. The date is estimated.",
    "",
    "",
  ],
  [
    "A3 reminder, capped",
    { rule: "A3", part: "reminder", observation: "Observation 2", date: "2026-12-01", tradingDays: 1, estimated: false, unverified: ["dates.observation_schedule[0]", "call.level"] },
    "Observation 2 on 2026-12-01",
    "Observation 2 is in 1 trading day. Unverified: call.level, dates.observation_schedule[0].",
    "",
    "",
  ],
  [
    "A3 result, not called",
    { rule: "A3", part: "result", observation: "Observation 3", outcome: "not-called", ticker: "TSTA", ratio: "9/10", date: "2027-01-22", unverified: [] },
    "Observation 3: not called",
    "Worst TSTA at 90.0% on 2027-01-22.",
    "",
    "",
  ],
  [
    "A3 result, above call",
    { rule: "A3", part: "result", observation: "Final valuation", outcome: "final-above-call", ticker: "TSTB", ratio: "11/10", date: "2027-02-24", unverified: [] },
    "Final valuation: above call",
    "Worst TSTB at 110.0% on 2027-02-24.",
    "",
    "",
  ],
  [
    "A3 result, at or above barrier",
    { rule: "A3", part: "result", observation: "Final valuation", outcome: "final-at-or-above-barrier", ticker: "TSTB", ratio: "3/5", date: "2027-02-24", unverified: [] },
    "Final valuation: at or above barrier",
    "Worst TSTB at 60.0% on 2027-02-24.",
    "",
    "",
  ],
  [
    "A3 result, below barrier",
    { rule: "A3", part: "result", observation: "Final valuation", outcome: "final-below-barrier", ticker: "underlying 2", ratio: "5999/10000", date: "2027-02-24", unverified: [] },
    "Final valuation: below barrier",
    "Worst underlying 2 at 59.9% on 2027-02-24.",
    "",
    "",
  ],
  [
    "A3 result, capped",
    { rule: "A3", part: "result", observation: "Observation", outcome: "not-called", ticker: "TSTA", ratio: "9/10", date: "2027-01-22", unverified: ["underlyings.performance_rounding"] },
    "Observation: not called",
    "Worst TSTA at 90.0% on 2027-01-22. Unverified: underlyings.performance_rounding.",
    "",
    "",
  ],
  [
    "A4",
    { rule: "A4", date: "2027-01-22", ticker: "TSTA", ratio: "101/100", unverified: [], payoutCents: 105000, payoutUnverified: [] },
    "Call condition met on 2027-01-22",
    "Worst TSTA at 101.0%, at or above the call level.",
    "keel does not wait for a mailed notice.",
    "Expected payout: $1,050.00 per $1,000.00.",
  ],
  [
    "A4, unverified",
    { rule: "A4", date: "2027-01-22", ticker: "TSTA", ratio: "101/100", unverified: ["dates.observation_schedule[2]"], payoutCents: 105000, payoutUnverified: [] },
    "Call condition appears met on 2027-01-22",
    "Worst TSTA at 101.0%, at or above the call level. Unverified: dates.observation_schedule[2].",
    "keel does not wait for a mailed notice.",
    "Expected payout: $1,050.00 per $1,000.00.",
  ],
  [
    "A4, provisional payout",
    { rule: "A4", date: "2027-01-22", ticker: "TSTA", ratio: "101/100", unverified: [], payoutCents: 105000, payoutUnverified: ["premium.rate_per_year", "call.frequency"] },
    "Call condition met on 2027-01-22",
    "Worst TSTA at 101.0%, at or above the call level.",
    "keel does not wait for a mailed notice.",
    "Expected payout (provisional): $1,050.00 per $1,000.00. Unverified: call.frequency, premium.rate_per_year.",
  ],
  [
    "A4 with no payout",
    { rule: "A4", date: "2027-01-22", ticker: "TSTA", ratio: "101/100", unverified: [], payoutCents: null, payoutUnverified: ["premium.rate_per_year"] },
    "Call condition met on 2027-01-22",
    "Worst TSTA at 101.0%, at or above the call level.",
    "keel does not wait for a mailed notice.",
    "",
  ],
  [
    "A4 at a grouped percentage",
    { rule: "A4", date: "2027-01-22", ticker: "TSTA", ratio: "1000000/1", unverified: [], payoutCents: null, payoutUnverified: [] },
    "Call condition met on 2027-01-22",
    "Worst TSTA at 100,000,000.0%, at or above the call level.",
    "keel does not wait for a mailed notice.",
    "",
  ],
  [
    "A8 stale",
    { rule: "A8", part: "stale", ticker: "TSTB", latest: "2027-01-14", pausesBarrierAlerts: true },
    "No recent close for TSTB",
    "The latest close for TSTB is 2027-01-14.",
    PAUSE,
    "",
  ],
  [
    "A8 stale with no close, where fresh closes would not bring A1 back",
    { rule: "A8", part: "stale", ticker: "underlying 1", latest: null, pausesBarrierAlerts: false },
    "No recent close for underlying 1",
    "The latest close for underlying 1 is none.",
    "",
    "",
  ],
  [
    "A8 missing",
    { rule: "A8", part: "missing", ticker: "TSTB", date: "2027-01-22" },
    "Missing close on an observation date",
    "No close for TSTB on 2027-01-22, an observation date.",
    "The outcome of this observation cannot be computed without it.",
    "",
  ],
  [
    "A9 weekly, one term",
    { rule: "A9", part: "weekly", paths: ["dates.observation_schedule"] },
    "Terms not yet verified",
    "1 critical term is not verified: dates.observation_schedule.",
    "",
    "",
  ],
  [
    "A9 weekly, two terms",
    { rule: "A9", part: "weekly", paths: ["dates.observation_schedule", "call.frequency"] },
    "Terms not yet verified",
    "2 critical terms are not verified: call.frequency, dates.observation_schedule.",
    "",
    "",
  ],
  [
    "A9 T-30, T-7",
    { rule: "A9", part: "escalation", paths: ["barrier.below_barrier"], firstObservation: "2027-03-01" },
    "Terms not yet verified, first observation on 2027-03-01",
    "1 critical term is not verified: barrier.below_barrier.",
    "",
    "",
  ],
  [
    "A10",
    { rule: "A10", path: "call.level", count: 2, withinSixtyDays: false },
    "Conflicting values for call.level",
    "The terms file has 2 values for call.level.",
    "",
    "",
  ],
  [
    "A10, a date within 60 days",
    { rule: "A10", path: "dates.maturity", count: 3, withinSixtyDays: true },
    "Conflicting values for dates.maturity",
    "The terms file has 3 values for dates.maturity. A date in conflict is within 60 days.",
    "",
    "",
  ],
];

for (const [name, input, title, happened, notMeaning, detail] of ROWS) {
  test(`text: ${name}`, () => {
    expect(formatAlert(input)).toEqual({ title, happened, notMeaning, detail, footer: FOOTER });
  });
}

test("the table covers every rule the formatter is given", () => {
  const seen = new Set(ROWS.map(([, input]) => ("part" in input ? `${input.rule} ${input.part}` : input.rule)));
  expect([...seen].sort()).toEqual(["A1", "A10", "A3 reminder", "A3 result", "A4", "A8 missing", "A8 stale", "A9 escalation", "A9 weekly"]);
});

test("paths print in code-unit order, each once", () => {
  const text = formatAlert(a1({ provisional: true, unverified: ["b", "a", "b", "B", "a[10]", "a[2]"] }));
  expect(text.happened).toBe("TSTA closed at 75.0% of its initial level on 2027-01-05. Unverified: B, a, a[10], a[2], b.");
});

test("only detail carries an amount, and no fixed copy uses a copy word", () => {
  const word = /(?:^|[^A-Za-z])(should|buy|sell|hold)(?![A-Za-z])/i;
  for (const [, input] of ROWS) {
    const text = formatAlert(input);
    for (const field of [text.title, text.happened, text.notMeaning, text.footer]) {
      expect(field.includes("$")).toBe(false);
    }
    for (const field of [text.title, text.happened, text.notMeaning, text.detail, text.footer]) {
      expect(word.test(field)).toBe(false);
    }
    expect(text.footer).toBe(FOOTER);
  }
});

// ---------------------------------------------------------------------------------------------
// The same text through the evaluator (AC6): what a real run prints
// ---------------------------------------------------------------------------------------------

function a1Text(terms: Terms, asOf = "2027-01-05"): AlertText | undefined {
  const tickers = terms.underlyings.members.map((member) => member.ticker);
  const view = buildView(asOf, { worst: "3/4", ticker: tickers[0] ?? "TSTA" });
  const result = alertsOf(evaluateAlerts(inputOf(terms, view, closesThrough(tickers, asOf)), null, calendar));
  return firingsOf(result, "A1")[0]?.text;
}

test("A1's notMeaning with barrier.observation final: stated at primary, empty at document", () => {
  const settled = "The barrier is tested only on the final valuation date.";
  expect(a1Text(buildTerms())).toEqual({
    title: "Worst-of in Watch band",
    happened: "TSTA closed at 75.0% of its initial level on 2027-01-05.",
    notMeaning: settled,
    detail: "",
    footer: FOOTER,
  });
  const atDocument = buildTerms();
  atDocument.barrier.observation = documented("final");
  expect(a1Text(atDocument)).toEqual({
    title: "Worst-of in Watch band",
    happened: "TSTA closed at 75.0% of its initial level on 2027-01-05.",
    notMeaning: "",
    detail: "",
    footer: FOOTER,
  });
  // Primary, and not final-only: nothing is said about when the barrier is tested.
  const daily = buildTerms();
  daily.barrier.observation = primary("daily-close");
  expect(a1Text(daily)?.notMeaning).toBe("");
});

test("the safe-ticker fallback through the evaluator: an unsafe member is named by its position", () => {
  // The second member reads as a copy word, so every text names it "underlying 2".
  const terms = buildTerms({ members: ["TSTA", "HOLD"], schedule: ["2026-12-01", "2027-01-22"] });
  const asOf = "2027-01-22";
  const closes = closesThrough(["TSTA"], asOf);
  const view = buildView(asOf, { worst: null, rows: [notCalled(0, "2026-12-01"), notCalled(1, asOf, "9/10", "HOLD")] });
  const result = alertsOf(evaluateAlerts(inputOf(terms, view, closes), null, calendar));
  const texts = result.firings.map((firing) => `${firing.key} | ${firing.text.title} | ${firing.text.happened}`);
  expect(texts).toEqual([
    "A8:missing:2027-01-22:m2 | Missing close on an observation date | No close for underlying 2 on 2027-01-22, an observation date.",
    "A3:2027-01-22:result | Observation 2: not called | Worst underlying 2 at 90.0% on 2027-01-22.",
    "A8:stale:m2:2027-01-22 | No recent close for underlying 2 | The latest close for underlying 2 is none.",
  ]);
  for (const firing of result.firings) {
    for (const field of Object.values(firing.text)) expect(field.includes("HOLD")).toBe(false);
  }
  // As the worst member of a band entry too, and a safe member beside it keeps its ticker.
  const band = a1Text(buildTerms({ members: ["HOLD", "TSTB"] }));
  expect(band?.happened).toBe("underlying 1 closed at 75.0% of its initial level on 2027-01-05.");
  expect(a1Text(buildTerms({ members: ["TSTB", "HOLD"] }))?.happened).toBe("TSTB closed at 75.0% of its initial level on 2027-01-05.");
});
