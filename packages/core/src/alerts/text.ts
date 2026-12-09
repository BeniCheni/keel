import { cusipCheckDigit } from "../terms/cusip.ts";
import type { AlertText, Band, Ratio } from "./types.ts";

export const FOOTER = "Information only, not advice. Your offering documents govern.";

// Exact arithmetic on non-negative whole numbers written as decimal digits, with no leading zero.
// The payoff engine's ratios can carry more digits than a double holds exactly, and this package
// keeps to the pure names its purity check allows, so the digits are worked by hand.

const NATURAL = /^(0|[1-9][0-9]*)$/;
const RATIO = /^(0|[1-9][0-9]*)\/([1-9][0-9]*)$/;

function digitsOf(text: string): number[] {
  if (!NATURAL.test(text)) throw new Error("not a whole number");
  const digits: number[] = [];
  for (let index = text.length - 1; index >= 0; index -= 1) digits.push(text.charCodeAt(index) - 48);
  return digits;
}

/** Least significant digit first, in; most significant first, out, with leading zeros dropped. */
function textOf(digits: readonly number[]): string {
  let top = digits.length - 1;
  while (top > 0 && digits[top] === 0) top -= 1;
  let text = "";
  for (let index = top; index >= 0; index -= 1) text += String(digits[index] ?? 0);
  return text === "" ? "0" : text;
}

export function multiplyWhole(left: string, right: string): string {
  const a = digitsOf(left);
  const b = digitsOf(right);
  const product: number[] = [];
  for (let index = 0; index < a.length + b.length; index += 1) product.push(0);
  for (let i = 0; i < a.length; i += 1) {
    let carry = 0;
    const ai = a[i] ?? 0;
    for (let j = 0; j < b.length; j += 1) {
      const sum = (product[i + j] ?? 0) + ai * (b[j] ?? 0) + carry;
      product[i + j] = sum % 10;
      carry = Math.floor(sum / 10);
    }
    let at = i + b.length;
    while (carry > 0) {
      const sum = (product[at] ?? 0) + carry;
      product[at] = sum % 10;
      carry = Math.floor(sum / 10);
      at += 1;
    }
  }
  return textOf(product);
}

/** Negative when `left` is smaller, zero when equal, positive when larger. */
export function compareWhole(left: string, right: string): number {
  if (!NATURAL.test(left) || !NATURAL.test(right)) throw new Error("not a whole number");
  if (left.length !== right.length) return left.length < right.length ? -1 : 1;
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

/** `left - right`, for `left >= right`. */
function subtractWhole(left: string, right: string): string {
  const a = digitsOf(left);
  const b = digitsOf(right);
  const difference: number[] = [];
  let borrow = 0;
  for (let index = 0; index < a.length; index += 1) {
    let digit = (a[index] ?? 0) - borrow - (b[index] ?? 0);
    if (digit < 0) {
      digit += 10;
      borrow = 1;
    } else {
      borrow = 0;
    }
    difference.push(digit);
  }
  if (borrow !== 0) throw new Error("negative difference");
  return textOf(difference);
}

/** The whole part of `dividend / divisor`, by long division. */
export function divideWhole(dividend: string, divisor: string): string {
  if (!NATURAL.test(dividend) || !NATURAL.test(divisor)) throw new Error("not a whole number");
  if (divisor === "0") throw new Error("zero divisor");
  let quotient = "";
  let remainder = "0";
  for (let index = 0; index < dividend.length; index += 1) {
    const next = dividend[index] ?? "0";
    remainder = remainder === "0" ? next : `${remainder}${next}`;
    let count = 0;
    while (compareWhole(remainder, divisor) >= 0) {
      remainder = subtractWhole(remainder, divisor);
      count += 1;
    }
    quotient += String(count);
  }
  return textOf(digitsOf(quotient.replace(/^0+(?=[0-9])/, "")));
}

export interface Fraction {
  p: string;
  q: string;
}

export function parseRatio(text: Ratio): Fraction | null {
  const match = RATIO.exec(text);
  if (match === null) return null;
  const p = match[1];
  const q = match[2];
  if (p === undefined || q === undefined) return null;
  return { p, q };
}

/**
 * Compares `value` with `numerator / denominator` of `base`, exactly: negative when `value` is
 * below that level, zero on it, positive above it.
 */
export function compareToMultiple(value: Fraction, base: Fraction, numerator: number, denominator: number): number {
  const left = multiplyWhole(multiplyWhole(value.p, base.q), String(denominator));
  const right = multiplyWhole(multiplyWhole(base.p, value.q), String(numerator));
  return compareWhole(left, right);
}

/** Commas between groups of three digits, so no printed number has a run of more than three. */
function grouped(whole: string): string {
  let text = "";
  for (let index = 0; index < whole.length; index += 1) {
    const left = whole.length - index;
    if (index > 0 && left % 3 === 0) text += ",";
    text += whole[index] ?? "";
  }
  return text;
}

/**
 * `100 x ratio`, truncated toward zero to one decimal place, so the text never shows a level above
 * the one measured.
 */
export function percent(ratio: Ratio): string {
  const fraction = parseRatio(ratio);
  if (fraction === null) throw new Error("ratio is not a fraction");
  const tenths = divideWhole(multiplyWhole(fraction.p, "1000"), fraction.q);
  const whole = tenths.length > 1 ? tenths.slice(0, -1) : "0";
  const tenth = tenths.slice(-1);
  return `${grouped(whole)}.${tenth}%`;
}

/** Dollars with two decimals from integer cents. */
export function dollars(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error("cents are not a whole amount");
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `$${grouped(String(whole))}.${rest < 10 ? "0" : ""}${String(rest)}`;
}

const COPY_WORD = /(?:^|[^A-Za-z])(should|buy|sell|hold)(?![A-Za-z])/i;
const LONG_DIGIT_RUN = /[0-9]{9,}/;

function cusipShaped(run: string): boolean {
  if (run.length !== 9) return false;
  const digit = cusipCheckDigit(run.slice(0, 8));
  return digit !== null && run[8] === String(digit);
}

/**
 * Whether a ticker may be printed. `screened` holds the values a ticker must not equal: the terms'
 * identifiers and issuer. The formatter below never receives them.
 */
export function isSafeTicker(ticker: string, screened: readonly string[]): boolean {
  if (COPY_WORD.test(ticker)) return false;
  if (LONG_DIGIT_RUN.test(ticker)) return false;
  for (const run of ticker.split(/[^A-Za-z0-9]+/)) {
    if (cusipShaped(run)) return false;
  }
  const lowered = ticker.toLowerCase();
  for (const value of screened) {
    if (value.toLowerCase() === lowered) return false;
  }
  return true;
}

/** A safe ticker prints as itself, any other as its 1-based position among the members. */
export function memberLabel(ticker: string, position: number | null, screened: readonly string[]): string {
  if (isSafeTicker(ticker, screened)) return ticker;
  return position === null ? "underlying" : `underlying ${String(position)}`;
}

export function observationName(kind: "call" | "final" | "observation" | "maturity", scheduleIndex: number | null): string {
  if (kind === "final") return "Final valuation";
  if (scheduleIndex === null) return "Observation";
  return `Observation ${String(scheduleIndex + 1)}`;
}

function byCodeUnit(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function pathList(paths: readonly string[]): string {
  const seen = new Set<string>();
  for (const path of paths) seen.add(path);
  return [...seen].sort(byCodeUnit).join(", ");
}

export type ResultOutcome = "not-called" | "final-above-call" | "final-at-or-above-barrier" | "final-below-barrier";

/** What the formatter is given. `ticker` is always a label from `memberLabel`, never a raw ticker. */
export type TextInput =
  | {
      rule: "A1";
      band: Exclude<Band, "none">;
      ticker: string;
      ratio: Ratio;
      date: string;
      provisional: boolean;
      unverified: readonly string[];
      /** `barrier.observation` is `final` and `primary`. */
      barrierOnFinalOnly: boolean;
    }
  | {
      rule: "A3";
      part: "reminder";
      observation: string;
      date: string;
      tradingDays: number;
      estimated: boolean;
      unverified: readonly string[];
    }
  | {
      rule: "A3";
      part: "result";
      observation: string;
      outcome: ResultOutcome;
      ticker: string;
      ratio: Ratio;
      date: string;
      unverified: readonly string[];
    }
  | {
      rule: "A4";
      date: string;
      ticker: string;
      ratio: Ratio;
      unverified: readonly string[];
      payoutCents: number | null;
      payoutUnverified: readonly string[];
    }
  | { rule: "A8"; part: "stale"; ticker: string; latest: string | null; pausesBarrierAlerts: boolean }
  | { rule: "A8"; part: "missing"; ticker: string; date: string }
  | { rule: "A9"; part: "weekly"; paths: readonly string[] }
  | { rule: "A9"; part: "escalation"; paths: readonly string[]; firstObservation: string }
  | { rule: "A10"; path: string; count: number; withinSixtyDays: boolean };

function text(title: string, happened: string, notMeaning: string, detail: string): AlertText {
  return { title, happened, notMeaning, detail, footer: FOOTER };
}

function unverifiedSuffix(paths: readonly string[]): string {
  return paths.length === 0 ? "" : ` Unverified: ${pathList(paths)}.`;
}

function a1Title(band: Exclude<Band, "none">): string {
  if (band === "watch") return "Worst-of in Watch band";
  if (band === "elevated") return "Worst-of in Elevated band";
  return "Worst-of below the barrier";
}

function resultTitle(outcome: ResultOutcome): string {
  if (outcome === "not-called") return "not called";
  if (outcome === "final-above-call") return "above call";
  if (outcome === "final-at-or-above-barrier") return "at or above barrier";
  return "below barrier";
}

function unverifiedTerms(paths: readonly string[]): string {
  const count = new Set(paths).size;
  const lead = count === 1 ? "1 critical term is not verified" : `${String(count)} critical terms are not verified`;
  return `${lead}: ${pathList(paths)}.`;
}

/** The one formatter: every firing's text is built here. */
export function formatAlert(input: TextInput): AlertText {
  if (input.rule === "A1") {
    const title = input.provisional ? `${a1Title(input.band)} (provisional)` : a1Title(input.band);
    let happened = `${input.ticker} closed at ${percent(input.ratio)} of its initial level on ${input.date}.`;
    if (input.provisional) {
      happened += input.unverified.length > 0 ? unverifiedSuffix(input.unverified) : " The note's status is unknown.";
    }
    const notMeaning = input.barrierOnFinalOnly ? "The barrier is tested only on the final valuation date." : "";
    return text(title, happened, notMeaning, "");
  }
  if (input.rule === "A3") {
    if (input.part === "reminder") {
      const span = input.tradingDays === 1 ? "1 trading day" : `${String(input.tradingDays)} trading days`;
      let happened = `${input.observation} is in ${span}.`;
      if (input.estimated) happened += " The date is estimated.";
      else happened += unverifiedSuffix(input.unverified);
      return text(`${input.observation} on ${input.date}`, happened, "", "");
    }
    const happened = `Worst ${input.ticker} at ${percent(input.ratio)} on ${input.date}.${unverifiedSuffix(input.unverified)}`;
    return text(`${input.observation}: ${resultTitle(input.outcome)}`, happened, "", "");
  }
  if (input.rule === "A4") {
    const met = input.unverified.length > 0 ? "appears met" : "met";
    const happened = `Worst ${input.ticker} at ${percent(input.ratio)}, at or above the call level.${unverifiedSuffix(input.unverified)}`;
    let detail = "";
    if (input.payoutCents !== null) {
      detail =
        input.payoutUnverified.length > 0
          ? `Expected payout (provisional): ${dollars(input.payoutCents)} per $1,000.00.${unverifiedSuffix(input.payoutUnverified)}`
          : `Expected payout: ${dollars(input.payoutCents)} per $1,000.00.`;
    }
    return text(`Call condition ${met} on ${input.date}`, happened, "keel does not wait for a mailed notice.", detail);
  }
  if (input.rule === "A8") {
    if (input.part === "stale") {
      const notMeaning = input.pausesBarrierAlerts
        ? "Barrier alerts for this note pause until every underlying has a current close on the latest close date."
        : "";
      return text(
        `No recent close for ${input.ticker}`,
        `The latest close for ${input.ticker} is ${input.latest === null ? "none" : input.latest}.`,
        notMeaning,
        "",
      );
    }
    return text(
      "Missing close on an observation date",
      `No close for ${input.ticker} on ${input.date}, an observation date.`,
      "The outcome of this observation cannot be computed without it.",
      "",
    );
  }
  if (input.rule === "A9") {
    const title =
      input.part === "weekly"
        ? "Terms not yet verified"
        : `Terms not yet verified, first observation on ${input.firstObservation}`;
    return text(title, unverifiedTerms(input.paths), "", "");
  }
  let happened = `The terms file has ${String(input.count)} values for ${input.path}.`;
  if (input.withinSixtyDays) happened += " A date in conflict is within 60 days.";
  return text(`Conflicting values for ${input.path}`, happened, "", "");
}
