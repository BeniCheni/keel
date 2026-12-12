import { evaluateAlerts, loadTerms, type AlertResult, type Firing, type NoteView, type Term, type Terms } from "@keel/core";
import { describe, expect, test, vi } from "vitest";
import { alertView } from "./alerts.ts";
import { parseIso } from "./dates.ts";
import { evaluateNote, noteMetrics } from "./engine.ts";
import { formatRatio, levelRatio } from "./fraction.ts";
import { calendar, goldenIds, readGolden } from "./test-support/access.test.ts";
import { closeFor, MEMBER_ORDER } from "./test-support/closes.ts";
import { clone, conflictTerm, primary, sourced, unknownTerm } from "./test-support/edit.ts";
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

// ---------------------------------------------------------------------------------------------
// The honesty rules on golden terms (S05, Honesty tests). The core honesty file builds its own
// views, so the rules that hold for every firing and state are held here to the adapter's view of
// each golden case: inside every run a test below makes, and over the runs of `goldenRuns`.
// ---------------------------------------------------------------------------------------------

const COPY_WORD = /(?:^|[^A-Za-z])(should|buy|sell|hold)(?![A-Za-z])/i;
const NINE_DIGITS = /[0-9]{9,}/;
const TEXT_FIELDS = ["detail", "footer", "happened", "notMeaning", "title"];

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
  return values.filter((value) => value !== "");
}

/** A first run of the alert rules on the adapter's view of the terms it is given. */
type FirstRun = (terms: Terms, closes: Close[], asOf: string) => AlertResult;

const adapterRun: FirstRun = (terms, closes, asOf) => evaluateAlerts({ terms, view: alertView(terms, closes, asOf, cal), closes, asOf }, null, cal);

// The stem of every marker, built here: it occurs in no fixed copy.
const MARKER = ["Zq", "x".repeat(3), "Jv"].join("");

/** A marker in another spelling: its letter `i` changes case when bit `i` of `spelling` is set. */
function spelled(marker: string, spelling: number): string {
  let letter = 0;
  const other = (char: string): string => (char === char.toLowerCase() ? char.toUpperCase() : char.toLowerCase());
  return [...marker].map((char) => (other(char) !== char && ((spelling >> letter++) & 1) === 1 ? other(char) : char)).join("");
}

/**
 * The same terms and closes under one renaming. Each issuer and identifier value, a conflict's
 * candidates included, is replaced by a marker: one marker for each distinct value, so a conflict
 * keeps as many values as it had. Every status and source stays.
 *
 * A marker is the stem and a number: the first number whose marker is, in any case, no issuer or
 * identifier value of the terms, no member ticker, no ticker of the closes and no marker already
 * chosen. So no input can hold its own marker. As a value it would stand for itself, and the marker
 * run would repeat its substitution; as a ticker, the marker run alone would screen it; as the
 * ticker of a close no member has, a renamed member would take that close in the marker run alone.
 *
 * A member ticker that equals one of those values in some case is renamed with it, in the terms and
 * in the closes: to another spelling of that value's marker, one for each such ticker. The rules
 * screen a ticker that equals a value in any case, so the marker run screens that ticker as the
 * first run does. Every other ticker stays.
 */
function marked(terms: Terms, closes: readonly Close[]): { terms: Terms; closes: Close[] } {
  const copy = clone(terms);
  const taken = new Set([...identifying(terms), ...terms.underlyings.members.map((member) => member.ticker), ...closes.map((close) => close.ticker)].map((name) => name.toLowerCase()));
  const markers = new Map<string, string>();
  const markerOf = (value: string): string => {
    let made = markers.get(value);
    for (let number = 1; made === undefined; number += 1) {
      const next = `${MARKER}${String(number)}`;
      if (taken.has(next.toLowerCase())) continue;
      taken.add(next.toLowerCase());
      made = next;
    }
    markers.set(value, made);
    return made;
  };
  const mark = (term: Term<string> | undefined): void => {
    if (term === undefined || term.status === "unknown") return;
    if (term.status === "conflict") for (const candidate of term.candidates) candidate.value = markerOf(candidate.value);
    else term.value = markerOf(term.value);
  };
  mark(copy.issuer);
  mark(copy.identifiers?.cusip);
  mark(copy.identifiers?.isin);
  const tickers = new Map<string, string>();
  const spellings = new Map<string, number>();
  for (const member of copy.underlyings.members) {
    const marker = [...markers].find(([value]) => value.toLowerCase() === member.ticker.toLowerCase())?.[1];
    if (marker === undefined) continue;
    if (!tickers.has(member.ticker)) {
      const spelling = (spellings.get(marker) ?? 0) + 1;
      spellings.set(marker, spelling);
      tickers.set(member.ticker, spelled(marker, spelling));
    }
    member.ticker = tickers.get(member.ticker) ?? member.ticker;
  }
  return { terms: copy, closes: closes.map((close) => ({ ...close, ticker: tickers.get(close.ticker) ?? close.ticker })) };
}

/** A firing's five text fields and its thread, by name. */
function fieldsOf(firing: Firing): Array<[string, string]> {
  return [...Object.entries(firing.text), ["thread", firing.thread]];
}

/** A term's one value. */
function valueOf(term: Term<string> | undefined): string {
  if (term === undefined || term.status === "unknown" || term.status === "conflict") throw new Error("term has no value");
  return term.value;
}

/** The adapter's run with one value of the terms it is given added to a field of every firing, as a build that substitutes would. */
function substituting(field: keyof Firing["text"], value: (given: Terms) => string): FirstRun {
  return (given, closes, asOf) => {
    const result = adapterRun(given, closes, asOf);
    if (result.kind !== "alerts") return result;
    return { ...result, firings: result.firings.map((firing) => ({ ...firing, text: { ...firing.text, [field]: `${firing.text[field]} ${value(given)}` } })) };
  };
}

/** A golden's terms as the loader gives them once `edit` has changed their YAML: every value in them is one the loader accepts. */
function loadedGolden(id: string, edit: (yaml: string) => string): Terms {
  const yaml = readGolden(id).yaml;
  const edited = edit(yaml);
  if (edited === yaml) throw new Error(`${id}: the edit changed nothing`);
  const loaded = loadTerms(edited, "terms.yaml");
  if (!loaded.ok) throw new Error(`${id}: the edited terms did not load`);
  return loaded.terms;
}

/**
 * Each way a first run's result breaks a rule that holds for every firing and state, named by rule,
 * key and field; empty when it breaks none. The rules: none of the four copy words, the fixed footer
 * and the five text fields, no `$` outside detail, no run of nine digits, no issuer or identifier
 * value of the terms substituted into any text, and every key, thread and state entry parsing by
 * its grammar.
 *
 * Fixed copy that happens to equal an issuer or identifier value is not a substitution (S05, Text).
 * So a field that holds such a value, in any case, is a fault only when it differs from the same
 * field of the same firing in the marker run: `evaluate` on the same day, given the terms and closes
 * that `marked` renames. Text the values did not put there is the same in both runs, the label of a
 * member whose ticker equals a value included: `marked` renames that ticker with its value, so both
 * runs screen it.
 *
 * The firings of the two runs pair by key, one to one. A key that either run holds twice, or that
 * one run holds more often than the other, is a fault of its own, named for the run that holds the
 * extra firing. Its firings have no one firing to be compared with, so their fields are not judged
 * as substitutions.
 */
function honestyFaults(terms: Terms, closes: Close[], asOf: string, result: Alerts, evaluate: FirstRun = adapterRun): string[] {
  const faults: string[] = [];
  const count = result.state.members.length;
  const named = identifying(terms).map((value) => value.toLowerCase());
  const renamed = marked(terms, closes);
  const twin = evaluate(renamed.terms, renamed.closes, asOf);
  if (twin.kind !== "alerts") throw new Error("the marker run is invalid");
  const times = (firings: readonly Firing[]): Map<string, number> => {
    const counted = new Map<string, number>();
    for (const firing of firings) counted.set(firing.key, (counted.get(firing.key) ?? 0) + 1);
    return counted;
  };
  const here = times(result.firings);
  const there = times(twin.firings);
  for (const key of new Set([...here.keys(), ...there.keys()])) {
    const [mine, its] = [here.get(key) ?? 0, there.get(key) ?? 0];
    if (mine > 1) faults.push(`duplicate ${key}`);
    if (its > 1) faults.push(`duplicate ${key} in the marker run`);
    if (mine > its) faults.push(`unmatched ${key}`);
    if (its > mine) faults.push(`unmatched ${key} in the marker run`);
  }
  const pairs = new Map(twin.firings.filter((firing) => here.get(firing.key) === 1 && there.get(firing.key) === 1).map((firing) => [firing.key, new Map(fieldsOf(firing))]));
  for (const firing of result.firings) {
    const paired = pairs.get(firing.key);
    if (Object.keys(firing.text).sort().join() !== TEXT_FIELDS.join()) faults.push(`fields ${firing.key}`);
    if (firing.text.footer !== FOOTER) faults.push(`footer ${firing.key}`);
    for (const [name, value] of fieldsOf(firing)) {
      if (COPY_WORD.test(value)) faults.push(`copy-word ${firing.key} ${name}`);
      if (name !== "detail" && value.includes("$")) faults.push(`dollar ${firing.key} ${name}`);
      if (NINE_DIGITS.test(value)) faults.push(`nine-digits ${firing.key} ${name}`);
      if (paired !== undefined && named.some((held) => value.toLowerCase().includes(held)) && value !== paired.get(name)) faults.push(`identifier ${firing.key} ${name}`);
    }
    if (!keyParses(firing, count)) faults.push(`key ${firing.key}`);
    if (!threadParses(firing, count)) faults.push(`thread ${firing.key} ${firing.thread}`);
  }
  for (const token of result.state.a8.stale) if (!isToken(token, count)) faults.push(`a8.stale ${token}`);
  for (const entry of result.state.a8.missing) {
    const parts = entry.split(":");
    if (!(parts.length === 2 && isDate(parts[0]) && isToken(parts[1], count))) faults.push(`a8.missing ${entry}`);
  }
  for (const entry of result.state.a10.conflicts) if (!isFact(entry.path, count)) faults.push(`a10.conflicts ${entry.path}`);
  return faults;
}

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

/** The closes reversed, and interleaved from both ends so neither tickers nor dates stay in order. */
function shuffles(closes: readonly Close[]): Close[][] {
  const mixed: Close[] = [];
  for (let low = 0, high = closes.length - 1; low <= high; low += 1, high -= 1) {
    const a = closes[high];
    const b = closes[low];
    if (a !== undefined) mixed.push(a);
    if (b !== undefined && low !== high) mixed.push(b);
  }
  return [[...closes].reverse(), mixed];
}

/**
 * Each way a first run breaks an honesty rule: the faults of its firings and state, a firing or a
 * changed state on the same input run again with its own state, and a result that changes when the
 * closes or a conflict's candidates are shuffled. Empty when it breaks none.
 */
function runFaults(terms: Terms, view: NoteView, closes: Close[], asOf: string, result: Alerts): string[] {
  const faults = honestyFaults(terms, closes, asOf, result);
  const again = evaluateAlerts({ terms, view, closes, asOf }, result.state, cal);
  if (again.kind !== "alerts") return [...faults, "again invalid"];
  if (again.firings.length > 0) faults.push(`again fired ${again.firings.map((firing) => firing.key).join(" ")}`);
  if (JSON.stringify(again.state) !== JSON.stringify(result.state)) faults.push("again state");
  const expected = JSON.stringify(result);
  for (const shuffled of shuffles(closes)) {
    if (JSON.stringify(evaluateAlerts({ terms, view, closes: shuffled, asOf }, null, cal)) !== expected) faults.push("shuffled closes");
    if (JSON.stringify(evaluateAlerts({ terms: reversedCandidates(terms), view, closes: shuffled, asOf }, null, cal)) !== expected) faults.push("shuffled candidates");
  }
  return faults;
}

/** Runs the rules on the adapter's view, as a first run, and holds the run to the honesty rules. */
function firstRun(terms: Terms, closes: Close[], asOf: string): { view: NoteView; result: Alerts } {
  const view = alertView(terms, closes, asOf, cal);
  const result = evaluateAlerts({ terms, view, closes, asOf }, null, cal);
  if (result.kind !== "alerts") throw new Error(`invalid: ${JSON.stringify(result.reasons)}`);
  expect(runFaults(terms, view, closes, asOf, result), asOf).toEqual([]);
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
  const FINAL_PAYOUT = "g05-final-fixed-par";
  const LATE_CALL = "g05-final-fixed-par with every member at its initial on 2029-06-01";
  const DEEP_FINAL = "g07-final-deep";
  const ABOVE_CALL = "g04-final-above-call";
  const BELOW_BOUNDARY = "g06-final-below-boundary";
  const WORST_AT_BOUNDARY = "g06-final-below-boundary on 2031-02-27, with its closes up to 2031-02-26 and barrier.level at document";
  const WORST_AT_BARRIER = "g05-final-fixed-par on 2031-02-27, with its closes up to 2031-02-26 and barrier.level at document";
  const LIVE_BELOW_BARRIER = "g03-live on 2028-01-14, with its closes before that date and every member at 59.99% on it";
  const LIVE_AT_BARRIER = "g03-live on 2028-01-14, with its closes before that date and every member at 60.00% on it";
  const BELOW_CALL = "g04-final-above-call on 2031-02-26, with its closes before that date and every member at 94.99% on it";
  const BELOW_FULL_CALL = "g04-final-above-call on 2031-02-26, with call.level at 100.00%, its closes before that date and every member at 99.99% on it";
  const AT_FULL_CALL = "g04-final-above-call on 2031-02-26, with call.level at 100.00%, its closes before that date and every member at 100.00% on it";
  const UNDER_HIGHER_CALL = "g04-final-above-call on 2031-02-26, with call.level at 100.01%, its closes before that date and every member at 100.00% on it";
  const ON_CALL = "g04-final-above-call on 2031-02-26, with its closes before that date and every member at 95.00% on it";
  const lateCall = (): { terms: Terms; closes: Close[]; asOf: string } => {
    const g05 = golden("g05-final-fixed-par");
    const day = "2029-06-01";
    return { terms: g05.terms, closes: [...g05.closes.filter((close) => close.date < day), ...MEMBER_ORDER.map((ticker) => closeFor(ticker, day, "1/1"))], asOf: day };
  };
  /** g03-live on its own date, with its closes before that date and, on it, every member at `ratio` of its initial. */
  const liveAt = (ratio: string): { terms: Terms; closes: Close[]; asOf: string } => {
    const g03 = golden("g03-live");
    return { terms: g03.terms, closes: [...g03.closes.filter((close) => close.date < g03.asOf), ...MEMBER_ORDER.map((ticker) => closeFor(ticker, g03.asOf, ratio))], asOf: g03.asOf };
  };
  /**
   * g04-final-above-call on its final valuation date, 2031-02-26, with its closes before that date
   * and, on it, every member at `ratio` of its initial. With `callLevel`, in basis points, the terms
   * are the ones the loader gives for the golden's YAML with that call level in place of its 9500.
   */
  const finalAt = (ratio: string, callLevel?: number): { terms: Terms; closes: Close[]; asOf: string } => {
    const g04 = golden(ABOVE_CALL);
    const day = "2031-02-26";
    const terms = callLevel === undefined ? g04.terms : loadedGolden(ABOVE_CALL, (yaml) => yaml.replace("call:\n  level:\n    value: 9500\n", `call:\n  level:\n    value: ${String(callLevel)}\n`));
    return { terms, closes: [...g04.closes.filter((close) => close.date < day), ...MEMBER_ORDER.map((ticker) => closeFor(ticker, day, ratio))], asOf: day };
  };
  // A second source, of kind document, for the term that `documented` moves to document.
  const TERM_SHEET = "term-sheet";
  const TERM_SHEET_FILE = "sources/term-sheet.pdf";
  /**
   * The same input with barrier.level at document and only its closes up to `last`. The level cites
   * a source of kind document, registered here beside the supplement, which stays primary for every
   * other term: the loader takes a term only when its status and its source's kind agree (S01,
   * Schema versus loader), so these are terms a note can be loaded with (#89, F1).
   */
  const documented = (given: { terms: Terms; closes: Close[]; asOf: string }, last: string): { terms: Terms; closes: Close[]; asOf: string } => {
    const terms = clone(given.terms);
    const level = terms.barrier.level;
    if (level.status === "unknown" || level.status === "conflict") throw new Error("no barrier level");
    if (TERM_SHEET in terms.sources) throw new Error("the terms already have this source");
    terms.sources[TERM_SHEET] = { kind: "document", file: TERM_SHEET_FILE };
    terms.barrier.level = { value: level.value, status: "document", source: TERM_SHEET };
    return { terms, closes: given.closes.filter((close) => close.date <= last), asOf: given.asOf };
  };
  /** The final rows, each with its outcome, its worst member and ratio, and its payout. */
  const finalRows = (rows: ReadonlyArray<{ kind: string; date: string; outcome: string; worst: { ticker: string; ratio: string } | null; payoutCents: number | null }>): string[] =>
    rows.filter((row) => row.kind === "final").map((row) => `${row.date} ${row.outcome} ${row.worst === null ? "no worst" : `${row.worst.ticker} ${row.worst.ratio}`} ${String(row.payoutCents)}`);
  /** The rows that carry a payout, each with its place in the schedule. */
  const paying = (rows: ReadonlyArray<{ kind: string; scheduleIndex: number | null; date: string; outcome: string; payoutCents: number | null }>): string[] =>
    rows.filter((row) => row.payoutCents !== null).map((row) => `${row.kind} ${String(row.scheduleIndex)} ${row.date} ${row.outcome} ${String(row.payoutCents)}`);
  // The grid (#90, F7 to F9). "Each boundary" (AGENTS.md, Engineering) is each boundary in each
  // state of the evaluation, so the copy is compared at every cell of moment x call level x worst,
  // and not at one more case for each cell a review finds open. A moment is the day on which one
  // member closes at the cell's worst, the day the note is evaluated, the kind of the row that day
  // has, the status the engine gives with the worst below the call level and with it on or above
  // the call level, and an earlier date whose closes are left out, if any. Together they reach each
  // status an evaluated note has:
  const GRID_MOMENTS: Array<[day: string, asOf: string, row: "call" | "final" | null, below: string, onOrAbove: string, without: string | null]> = [
    // between two observation dates, where the note is live and only the metrics have the worst;
    ["2028-01-14", "2028-01-14", null, "live", "live", null],
    // the same day with no close on the observation date before it, where the status is unknown;
    ["2028-01-14", "2028-01-14", null, "unknown", "unknown", "2027-12-01"],
    // on a call observation date, where the call row has it: not called and live, or called;
    ["2028-03-01", "2028-03-01", "call", "live", "called", null],
    // on the final valuation date, where the final row has it;
    ["2031-02-26", "2031-02-26", "final", "final-fixed", "final-fixed", null],
    // and at maturity, with the closes up to the final valuation date.
    ["2031-02-26", "2031-03-03", "final", "matured", "matured", null],
  ];
  // The call levels the cases above use: the golden's, 100.00%, and 100.01% (S01 takes 1 to 20000).
  const GRID_CALL_LEVELS = [9500, 10000, 10001];
  // One step below and exactly on the barrier, 60.00%, and each of those call levels, in basis
  // points and as the ratio the engine prints.
  const GRID_WORSTS: Array<[basisPoints: number, ratio: string]> = [[5999, "5999/10000"], [6000, "3/5"], [9499, "9499/10000"], [9500, "19/20"], [9999, "9999/10000"], [10000, "1/1"], [10001, "10001/10000"]];
  const percent = (basisPoints: number): string => `${(basisPoints / 100).toFixed(2)}%`;
  // One member closes at the cell's worst on the cell's day, and the other three at 110.00%, above
  // every call level. Level members tie, the engine names the first of a tie, and the first
  // member's ticker written in place of the worst's changed no test at a cell where every member
  // is level. The one member is the second, the third or the fourth, by the cell's call level.
  const GRID_OTHERS = "11/10";
  // A moment may also say more: the call levels its cells take, if not all three; a date on which
  // every member closes at 110.00% in place of the golden's closes, where the note is called if
  // it was not before; that the golden's closes after the cell's day, up to the day the note is
  // evaluated, are kept; and the metrics every cell of it has, if they are not of the cell's day.
  type GridMoment = [day: string, asOf: string, row: "call" | "final" | null, below: string, onOrAbove: string, without: string | null, more?: { levels: number[]; called?: string; through?: true; metrics?: string }];
  /** Each cell of the moments: g04-final-above-call's terms as the loader gives them with the cell's call level, and its closes before the cell's day with one member at the cell's worst on that day. */
  const gridOf = (moments: GridMoment[]) =>
    moments.flatMap(([day, asOf, row, below, onOrAbove, without, more]) =>
      (more?.levels ?? GRID_CALL_LEVELS).flatMap((level) =>
        GRID_WORSTS.map(([basisPoints, ratio]) => {
          const worst = MEMBER_ORDER[1 + GRID_CALL_LEVELS.indexOf(level)] ?? "";
          const called = more?.called;
          const through = more?.through === true;
          return {
            name: `the grid: ${ABOVE_CALL} on ${asOf}, with call.level at ${percent(level)}, its closes before ${day}${without === null ? "" : ` but those of ${without}`}${through ? ` and after it up to ${asOf}` : ""}, ${worst} at ${percent(basisPoints)} and the other members at 110.00% on ${day}${called === undefined ? "" : `, and every member at 110.00% on ${called}`}`,
            day,
            row,
            level,
            basisPoints,
            ratio,
            worst,
            status: basisPoints < level ? below : onOrAbove,
            metrics: more?.metrics ?? `${day} ${worst} ${ratio}`,
            input: (): { terms: Terms; closes: Close[]; asOf: string } => {
              const g04 = golden(ABOVE_CALL);
              const terms = level === 9500 ? g04.terms : loadedGolden(ABOVE_CALL, (yaml) => yaml.replace("call:\n  level:\n    value: 9500\n", `call:\n  level:\n    value: ${String(level)}\n`));
              const kept = g04.closes.filter((close) => (close.date < day || (through && close.date <= asOf)) && close.date !== day && close.date !== without && close.date !== called);
              const on = MEMBER_ORDER.map((ticker) => closeFor(ticker, day, ticker === worst ? ratio : GRID_OTHERS));
              return { terms, closes: [...kept, ...on, ...(called === undefined ? [] : MEMBER_ORDER.map((ticker) => closeFor(ticker, called, GRID_OTHERS)))], asOf };
            },
          };
        }),
      ),
    );
  const GRID = gridOf(GRID_MOMENTS);
  // The provenance cells (#90, Beni's ruling on PR #93). Every cell of the grid has primary terms,
  // so its metrics list nothing unverified, and an edit that drops the list in one status changed
  // no test where no older case has that status with a term that is not primary. So one cell of
  // each moment is taken again with barrier.level at document, on a source of kind document: the
  // loader takes a term only when its status and its source's kind agree (S01, Schema versus
  // loader). The cell is the one under the golden's call level with its worst on it, at 95.00%,
  // which is called on the call observation date, so the five cells have the five statuses. A
  // live and a final-fixed evaluation have a next event, written here; the other three have none.
  const GRID_NEXT: Record<string, string> = { live: "call 6 2028-03-01 evidenced", "final-fixed": "maturity null 2031-03-03 evidenced" };
  const atTermSheet = (yaml: string): string =>
    yaml
      .replace('barrier:\n  level:\n    value: 6000\n    status: primary\n    source: "supplement"\n', `barrier:\n  level:\n    value: 6000\n    status: document\n    source: "${TERM_SHEET}"\n`)
      .replace('sources:\n  supplement:\n    kind: primary\n    file: "sources/supplement.pdf"\n', `sources:\n  supplement:\n    kind: primary\n    file: "sources/supplement.pdf"\n  ${TERM_SHEET}:\n    kind: document\n    file: "${TERM_SHEET_FILE}"\n`);
  const PROVENANCE = GRID.filter((cell) => cell.level === 9500 && cell.ratio === "19/20").map((cell) => ({
    name: `${cell.name}, and barrier.level at document`,
    status: cell.status,
    next: GRID_NEXT[cell.status] ?? null,
    input: (): { terms: Terms; closes: Close[]; asOf: string } => ({ ...cell.input(), terms: loadedGolden(ABOVE_CALL, atTermSheet) }),
  }));
  // The sixth cell (#90, Beni's later rulings on PR #93). The next event of every case above is
  // evidenced, so `true` written in place of the copy of next.evidenced changed no test. And no
  // case above lists more than one path unverified, so a list cut to its first entry changed none
  // either. This is the live provenance cell once more, with two more terms that are not primary:
  // the schedule's 2028-03-01 date at assumed, which is the date of its next event, and call.level
  // at document on the same source as barrier.level. The assumed date is unverified in the
  // evaluation, which the view does not copy, and not in the metrics, whose scope has no date; the
  // call level is what gives the metrics a second path. The five cells above stay as they are, and
  // this one is a list of its own, so their five statuses stay the five moments'.
  const sixthTerms = (yaml: string): string =>
    atTermSheet(yaml)
      .replace('  - value: "2028-03-01"\n    status: primary\n    source: "supplement"\n', '  - value: "2028-03-01"\n    status: assumed\n    note: "assumed for this cell"\n')
      .replace('call:\n  level:\n    value: 9500\n    status: primary\n    source: "supplement"\n', `call:\n  level:\n    value: 9500\n    status: document\n    source: "${TERM_SHEET}"\n`);
  const UNEVIDENCED_NEXT = PROVENANCE.filter((cell) => cell.status === "live").map((cell) => ({
    name: `${cell.name}, call.level at document and the observation date 2028-03-01 at assumed`,
    status: cell.status,
    next: "call 6 2028-03-01 not evidenced",
    unverified: ["call.level", "barrier.level"],
    input: (): { terms: Terms; closes: Close[]; asOf: string } => ({ ...cell.input(), terms: loadedGolden(ABOVE_CALL, sixthTerms) }),
  }));
  // Six more moments (#90), in the grid's form. In the five above, a live note is measured on
  // the day it is evaluated, a called note has its metrics only at a worst on or above its call
  // level, and a call row has the cell's worst only on its own day, so in a live or a called
  // evaluation and in no other. Each of these takes one call level:
  const GRID_MORE_MOMENTS: GridMoment[] = [
    // a live note measured on the day before the one it is evaluated on, so its metrics' date is not asOf;
    ["2028-01-13", "2028-01-14", null, "live", "live", null, { levels: [9500] }],
    // a note called on 2028-03-01 and measured on the day after, so a called note's metrics have each worst;
    ["2028-03-02", "2028-03-02", null, "called", "called", null, { levels: [9500], called: "2028-03-01" }],
    // and the call row of 2028-03-01 at the cell's worst, in an evaluation that goes on past that
    // day. Under 100.01% every worst but the last is below the call level, so the row is not
    // called, and at the last the note is called on that day. It goes on with no close on the next
    // observation date, 2028-06-01, where the status is unknown;
    ["2028-03-01", "2028-06-01", "call", "unknown", "called", null, { levels: [10001] }],
    // with a call on that date, where it is called there;
    ["2028-03-01", "2028-06-01", "call", "called", "called", null, { levels: [10001], called: "2028-06-01", metrics: "2028-06-01 ALFA 11/10" }],
    // with the golden's closes up to the final valuation date, where it is final-fixed;
    ["2028-03-01", "2031-02-26", "call", "final-fixed", "called", null, { levels: [10001], through: true, metrics: "2031-02-26 ALFA 19/20" }],
    // and with them up to maturity, where it is matured.
    ["2028-03-01", "2031-03-03", "call", "matured", "called", null, { levels: [10001], through: true, metrics: "2031-03-03 BRVO 6173/10000" }],
  ];
  const GRID_MORE = gridOf(GRID_MORE_MOMENTS);
  // The barrier cells (#90). Every case above has barrier.level at 60.00%, so "3/5" written for
  // the view's barrier changed no test. These are the five cells the provenance cells start from,
  // one of each status, with barrier.level at 70.00%, still primary.
  const GRID_BARRIER = 7000;
  const BARRIER = GRID.filter((cell) => cell.level === 9500 && cell.ratio === "19/20").map((cell) => ({
    name: `${cell.name}, and barrier.level at ${percent(GRID_BARRIER)}`,
    status: cell.status,
    input: (): { terms: Terms; closes: Close[]; asOf: string } => ({ ...cell.input(), terms: loadedGolden(ABOVE_CALL, (yaml) => yaml.replace("barrier:\n  level:\n    value: 6000\n", `barrier:\n  level:\n    value: ${String(GRID_BARRIER)}\n`)) }),
  }));
  // Three cells off a boundary (#90). No case above is live with the final valuation as its next
  // event, or with a next event that has no date, and none lists a member's initial unverified,
  // or more than two paths. So: a live cell under the golden's call level on the day after the
  // last call observation date, 2030-12-02, whose next event is the final valuation; the cell on
  // the call observation date 2028-03-01 one step under that call level, which is not called,
  // with the next schedule entry, 2028-06-01, at unknown, so its next event has no date and is
  // not evidenced; and the live provenance cell with call.level and the first member's initial at
  // document too, on the same source, so its metrics list three paths.
  const threePaths = (yaml: string): string =>
    atTermSheet(yaml)
      .replace('call:\n  level:\n    value: 9500\n    status: primary\n    source: "supplement"\n', `call:\n  level:\n    value: 9500\n    status: document\n    source: "${TERM_SHEET}"\n`)
      .replace('  - ticker: "ALFA"\n    initial:\n      value: "100.25"\n      status: primary\n      source: "supplement"\n', `  - ticker: "ALFA"\n    initial:\n      value: "100.25"\n      status: document\n      source: "${TERM_SHEET}"\n`);
  const OFF_BOUNDARY: Array<{ name: string; next: string; unverified: string[]; input: () => { terms: Terms; closes: Close[]; asOf: string } }> = [
    ...gridOf([["2030-12-03", "2030-12-03", null, "live", "live", null, { levels: [9500] }]])
      .filter((cell) => cell.ratio === "19/20")
      .map((cell) => ({ name: cell.name, next: "final null 2031-02-26 evidenced", unverified: [], input: cell.input })),
    ...GRID.filter((cell) => cell.day === "2028-03-01" && cell.level === 9500 && cell.ratio === "9499/10000").map((cell) => ({
      name: `${cell.name}, and the observation date 2028-06-01 at unknown`,
      next: "call 7 null not evidenced",
      unverified: [],
      input: (): { terms: Terms; closes: Close[]; asOf: string } => ({ ...cell.input(), terms: loadedGolden(ABOVE_CALL, (yaml) => yaml.replace('  - value: "2028-06-01"\n    status: primary\n    source: "supplement"\n', "  - value: null\n    status: unknown\n")) }),
    })),
    ...PROVENANCE.filter((cell) => cell.status === "live").map((cell) => ({
      name: `${cell.name}, and call.level and ALFA's initial at document`,
      next: "call 6 2028-03-01 evidenced",
      unverified: ["underlyings.members[0].initial", "call.level", "barrier.level"],
      input: (): { terms: Terms; closes: Close[]; asOf: string } => ({ ...cell.input(), terms: loadedGolden(ABOVE_CALL, threePaths) }),
    })),
  ];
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
    // And one whose final row carries a payout, so payoutCents is compared on a row that is not
    // called: no case above has such a row (#84, F13).
    [FINAL_PAYOUT, () => golden(FINAL_PAYOUT)],
    // And one whose call is paid late in the schedule, so payoutCents is compared on a called row
    // that is not among the first: the called rows above are the first and the second (#86, F5).
    [LATE_CALL, lateCall],
    // And one whose final row pays less than par, so a copied payout is told from par written
    // in its place: the final row above pays par (#86, F6).
    [DEEP_FINAL, () => golden(DEEP_FINAL)],
    // And one whose final row is at the call level, so payoutCents is compared on a row of each
    // outcome that carries a payout: no final row above has this one (#86, F8).
    [ABOVE_CALL, () => golden(ABOVE_CALL)],
    // And one whose final row is one step below the barrier, at 59.99% under a barrier of 60.00%,
    // so the row's outcome, worst and payoutCents are compared at that boundary: the one final row
    // below the barrier above is far below it (#87, F10).
    [BELOW_BOUNDARY, () => golden(BELOW_BOUNDARY)],
    // And the same golden a day after its final valuation date, with the closes up to that date,
    // so the metrics' worst is compared one step below the barrier too: no metrics above have a
    // worst at 59.99%. Its metrics rest on a barrier level that is not primary, so their unverified
    // paths are compared below the barrier as well: the one case above with a worst below the
    // barrier has none. And they are dated a day before asOf, so the date compared at 59.99% is
    // not asOf (#87, the metrics copy).
    [WORST_AT_BOUNDARY, () => documented({ ...golden(BELOW_BOUNDARY), asOf: "2031-02-27" }, "2031-02-26")],
    // And the other side of that boundary: metrics whose worst is exactly at the barrier, 60.00%,
    // dated a day before asOf and resting on a barrier level that is not primary. No metrics above
    // have a worst equal to their barrier (#87, the metrics copy).
    [WORST_AT_BARRIER, () => documented(golden(FINAL_PAYOUT), "2031-02-26")],
    // And the same two sides of the barrier on a live note, the one state where the alert rules
    // read the metrics' worst against the barrier: A1 does not run on the two cases above, whose
    // evaluations are final-fixed. Every member closes at 59.99%, and then at 60.00%, of its
    // initial on g03-live's own date, after its history (#89, F2).
    [LIVE_BELOW_BARRIER, () => liveAt("5999/10000")],
    [LIVE_AT_BARRIER, () => liveAt("3/5")],
    // And one step below the call level, on the final valuation date: a final row and metrics
    // whose worst is at 94.99% under the golden's call level of 95.00%, and at 99.99% under a call
    // level of 100.00%. Every final row and every metrics above sits on a call level or far from
    // one, so the copy of the row's outcome, worst and payoutCents, and of the metrics' worst, was
    // compared on no input where one step decides between par and the premium (#89, F3 and F4).
    [BELOW_CALL, () => finalAt("9499/10000")],
    [BELOW_FULL_CALL, () => finalAt("9999/10000", 10000)],
    // And the other side of that 100.00% call level: a final row whose worst is exactly on it, at
    // 100.00%, which is above the call and pays the principal and the premium. The final row
    // above that sits on its call level has a worst of 95.00%, and no final row above has a worst
    // of 100.00%, so the copy of a final row's outcome was compared on no row at 1/1 (#89, the
    // 100.00% side of F3's call level).
    [AT_FULL_CALL, () => finalAt("1/1", 10000)],
    // And the same worst of 100.00% one step under its call level: the schema takes any call level
    // from 1 to 20000 basis points (S01), so under one of 100.01% a final row at 1/1 is not above
    // the call and pays par. The one final row at 1/1 above is on its call level, where writing
    // final-above-call for every final row at 1/1 changes nothing; here it does (#89, F5).
    [UNDER_HIGHER_CALL, () => finalAt("1/1", 10001)],
    // And metrics whose worst is exactly on the golden's call level, 95.00%, while the evaluation
    // is final-fixed: on the final valuation date, with every member at 95.00% on it. The golden
    // on its own date holds a final row at 95.00%, but its evaluation is matured and its metrics
    // measure a later close, so the metrics' worst was compared at 95.00% in no final-fixed
    // case (#89, F6).
    [ON_CALL, () => finalAt("19/20")],
    // And every cell of the grid, so each test of a case runs at each cell of the five moments: a
    // case above sits on one cell, and an edit of the copy at another cell changed no test (#90,
    // F7 at 100.01%, F8 in a matured evaluation, F9 on a live note).
    ...GRID.map((cell): [string, () => { terms: Terms; closes: Close[]; asOf: string }] => [cell.name, cell.input]),
    // And the provenance cells, so each test of a case runs in each status on metrics that list a
    // term unverified (#90, Beni's ruling on PR #93).
    ...PROVENANCE.map((cell): [string, () => { terms: Terms; closes: Close[]; asOf: string }] => [cell.name, cell.input]),
    // And the sixth cell, so each test of a case runs on a next event that is not evidenced.
    ...UNEVIDENCED_NEXT.map((cell): [string, () => { terms: Terms; closes: Close[]; asOf: string }] => [cell.name, cell.input]),
    // And the cells of the six later moments, so each test of a case runs on metrics dated before
    // asOf at each worst of a live note, on a called note's metrics at each worst, and on a call
    // row at each worst below its call level in each status an evaluation has after that row.
    ...GRID_MORE.map((cell): [string, () => { terms: Terms; closes: Close[]; asOf: string }] => [cell.name, cell.input]),
    // And the barrier cells, so each test of a case runs in each status on a barrier that is not 60.00%.
    ...BARRIER.map((cell): [string, () => { terms: Terms; closes: Close[]; asOf: string }] => [cell.name, cell.input]),
    // And the three cells off a boundary, so each test of a case runs on a next event that is the
    // final valuation, on one with no date, and on metrics that list three paths.
    ...OFF_BOUNDARY.map((cell): [string, () => { terms: Terms; closes: Close[]; asOf: string }] => [cell.name, cell.input]),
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
      if (name === FINAL_PAYOUT) {
        // The row this case was added for is there, in the engine's result and in the view: a
        // final row with a payout, par in cents. So the rows compared above held one.
        const paid = (rows: ReadonlyArray<{ kind: string; date: string; outcome: string; payoutCents: number | null }>): string[] =>
          rows.filter((row) => row.kind === "final" && row.payoutCents !== null).map((row) => `${row.date} ${row.outcome} ${String(row.payoutCents)}`);
        expect(asOf).toBe("2031-02-27");
        expect(evaluation.kind === "evaluated" ? paid(evaluation.rows) : null).toEqual(["2031-02-26 final-at-or-above-barrier 100000"]);
        expect(view.evaluation.kind === "evaluated" ? paid(view.evaluation.rows) : null).toEqual(["2031-02-26 final-at-or-above-barrier 100000"]);
      }
      if (name === LATE_CALL) {
        // The row this case was added for is there, in the engine's result and in the view: the
        // twelfth observation, called, with its payout. No row before it carries one.
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["call 11 2029-06-01 called 127625"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["call 11 2029-06-01 called 127625"]);
      }
      if (name === DEEP_FINAL) {
        // The row this case was added for is there, in the engine's result and in the view: a
        // final row below the barrier, with a payout that is not par.
        expect(asOf).toBe("2031-03-03");
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["final null 2031-02-26 final-below-barrier 31420"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["final null 2031-02-26 final-below-barrier 31420"]);
      }
      if (name === ABOVE_CALL) {
        // The row this case was added for is there, in the engine's result and in the view: a
        // final row whose worst member is exactly at the call level, which pays the principal
        // and the premium.
        const called = terms.call.level;
        if (called.status === "unknown" || called.status === "conflict") throw new Error("no call level");
        const worstAtFinal = (rows: ReadonlyArray<{ kind: string; worst: { ratio: string } | null }>): Array<string | null> =>
          rows.filter((row) => row.kind === "final").map((row) => row.worst?.ratio ?? null);
        expect(asOf).toBe("2031-03-03");
        expect(evaluation.kind === "evaluated" ? worstAtFinal(evaluation.rows) : null).toEqual([formatRatio(levelRatio(called.value))]);
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["final null 2031-02-26 final-above-call 142500"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["final null 2031-02-26 final-above-call 142500"]);
      }
      if (name === BELOW_BOUNDARY) {
        // The row this case was added for is there, in the engine's result and in the view: a
        // final row whose worst member is at 5999/10000 under a barrier of 3/5, which is below the
        // barrier and pays one-for-one, 59990 cents. Its outcome, its worst member and ratio and
        // its payout are each written here, so the rows compared above held this one.
        const barrier = terms.barrier.level;
        if (barrier.status === "unknown" || barrier.status === "conflict") throw new Error("no barrier level");
        const finals = (rows: ReadonlyArray<{ kind: string; date: string; outcome: string; worst: { ticker: string; ratio: string } | null; payoutCents: number | null }>): string[] =>
          rows
            .filter((row) => row.kind === "final")
            .map((row) => `${row.date} ${row.outcome} ${row.worst === null ? "no worst" : `${row.worst.ticker} ${row.worst.ratio}`} ${String(row.payoutCents)}`);
        expect(asOf).toBe("2031-03-03");
        expect(formatRatio(levelRatio(barrier.value))).toBe("3/5");
        expect(evaluation.kind === "evaluated" ? finals(evaluation.rows) : null).toEqual(["2031-02-26 final-below-barrier CHRL 5999/10000 59990"]);
        expect(view.evaluation.kind === "evaluated" ? finals(view.evaluation.rows) : null).toEqual(["2031-02-26 final-below-barrier CHRL 5999/10000 59990"]);
      }
      if (name === WORST_AT_BOUNDARY) {
        // The metrics this case was added for are there, in the engine's result and in the view:
        // dated the final valuation date, a day before asOf, with the worst member at 5999/10000
        // and barrier.level unverified. The view's barrier beside it is 3/5, so that worst is one
        // step below the barrier.
        expect(asOf).toBe("2031-02-27");
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "CHRL", ratio: "5999/10000" },
          unverified: ["barrier.level"],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "CHRL", ratio: "5999/10000" },
          barrier: "3/5",
          unverified: ["barrier.level"],
        });
      }
      if (name === WORST_AT_BARRIER) {
        // The metrics this case was added for are there, in the engine's result and in the view:
        // dated the final valuation date, a day before asOf, with the worst member at 3/5 and
        // barrier.level unverified. The view's barrier beside it is 3/5 too, so that worst is
        // exactly at the barrier.
        expect(asOf).toBe("2031-02-27");
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "BRVO", ratio: "3/5" },
          unverified: ["barrier.level"],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "BRVO", ratio: "3/5" },
          barrier: "3/5",
          unverified: ["barrier.level"],
        });
      }
      if (name === LIVE_BELOW_BARRIER || name === LIVE_AT_BARRIER) {
        // The metrics this case was added for are there, in the engine's result and in the view,
        // beside a live evaluation: dated asOf, with the worst at the case's ratio under a barrier
        // of 3/5. The four members are level, and the engine names the first.
        const ratio = name === LIVE_BELOW_BARRIER ? "5999/10000" : "3/5";
        expect(asOf).toBe("2028-01-14");
        expect(evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind).toBe("live");
        expect(view.evaluation.kind === "evaluated" ? view.evaluation.status : view.evaluation.kind).toBe("live");
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2028-01-14",
          worst: { ticker: "ALFA", ratio },
          unverified: [],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2028-01-14",
          worst: { ticker: "ALFA", ratio },
          barrier: "3/5",
          unverified: [],
        });
      }
      if (name === BELOW_CALL || name === BELOW_FULL_CALL) {
        // The row and the metrics this case was added for are there, in the engine's results and
        // in the view, on the final valuation date itself. The final row's worst is one step below
        // the call level, so it is not above the call: it pays par, 100000 cents, and no premium.
        // The metrics of that date hold the same worst. The four members are level, and the engine
        // names the first.
        const [ratio, call] = name === BELOW_CALL ? ["9499/10000", "19/20"] : ["9999/10000", "1/1"];
        const called = terms.call.level;
        if (called.status === "unknown" || called.status === "conflict") throw new Error("no call level");
        expect(asOf).toBe("2031-02-26");
        expect(valueOf(terms.dates.final_valuation)).toBe("2031-02-26");
        expect(formatRatio(levelRatio(called.value))).toBe(call);
        expect(evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind).toBe("final-fixed");
        expect(evaluation.kind === "evaluated" ? finalRows(evaluation.rows) : null).toEqual([`2031-02-26 final-at-or-above-barrier ALFA ${ratio} 100000`]);
        expect(view.evaluation.kind === "evaluated" ? finalRows(view.evaluation.rows) : null).toEqual([`2031-02-26 final-at-or-above-barrier ALFA ${ratio} 100000`]);
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["final null 2031-02-26 final-at-or-above-barrier 100000"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["final null 2031-02-26 final-at-or-above-barrier 100000"]);
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio },
          unverified: [],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio },
          barrier: "3/5",
          unverified: [],
        });
      }
      if (name === AT_FULL_CALL) {
        // The row this case was added for is there, in the engine's result and in the view, on
        // the final valuation date itself: a final row whose worst is exactly on a call level of
        // 1/1. On the call level is above the call, so it pays the principal and the premium,
        // 142500 cents, where the row one step below pays par. The metrics of that date hold the
        // same worst. The four members are level, and the engine names the first.
        const called = terms.call.level;
        if (called.status === "unknown" || called.status === "conflict") throw new Error("no call level");
        expect(asOf).toBe("2031-02-26");
        expect(valueOf(terms.dates.final_valuation)).toBe("2031-02-26");
        expect(formatRatio(levelRatio(called.value))).toBe("1/1");
        expect(evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind).toBe("final-fixed");
        expect(evaluation.kind === "evaluated" ? finalRows(evaluation.rows) : null).toEqual(["2031-02-26 final-above-call ALFA 1/1 142500"]);
        expect(view.evaluation.kind === "evaluated" ? finalRows(view.evaluation.rows) : null).toEqual(["2031-02-26 final-above-call ALFA 1/1 142500"]);
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["final null 2031-02-26 final-above-call 142500"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["final null 2031-02-26 final-above-call 142500"]);
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio: "1/1" },
          unverified: [],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio: "1/1" },
          barrier: "3/5",
          unverified: [],
        });
      }
      if (name === UNDER_HIGHER_CALL) {
        // The row this case was added for is there, in the engine's result and in the view, on
        // the final valuation date itself: a final row whose worst is at 1/1 under a call level
        // of 10001/10000. It is one step below the call, so it is not above it: it pays par,
        // 100000 cents, and no premium, where the same worst on a call level of 1/1 pays 142500.
        // The metrics of that date hold the same worst. The four members are level, and the
        // engine names the first.
        const called = terms.call.level;
        if (called.status === "unknown" || called.status === "conflict") throw new Error("no call level");
        expect(asOf).toBe("2031-02-26");
        expect(valueOf(terms.dates.final_valuation)).toBe("2031-02-26");
        expect(called.value).toBe(10001);
        expect(formatRatio(levelRatio(called.value))).toBe("10001/10000");
        expect(evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind).toBe("final-fixed");
        expect(evaluation.kind === "evaluated" ? finalRows(evaluation.rows) : null).toEqual(["2031-02-26 final-at-or-above-barrier ALFA 1/1 100000"]);
        expect(view.evaluation.kind === "evaluated" ? finalRows(view.evaluation.rows) : null).toEqual(["2031-02-26 final-at-or-above-barrier ALFA 1/1 100000"]);
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["final null 2031-02-26 final-at-or-above-barrier 100000"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["final null 2031-02-26 final-at-or-above-barrier 100000"]);
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio: "1/1" },
          unverified: [],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio: "1/1" },
          barrier: "3/5",
          unverified: [],
        });
      }
      if (name === ON_CALL) {
        // The metrics this case was added for are there, in the engine's result and in the view,
        // beside a final-fixed evaluation: dated the final valuation date, which is asOf, with the
        // worst exactly on the call level of 19/20. The final row of that date holds the same
        // worst: on the call level is above the call, so it pays the principal and the premium,
        // 142500 cents. The four members are level, and the engine names the first.
        const called = terms.call.level;
        if (called.status === "unknown" || called.status === "conflict") throw new Error("no call level");
        expect(asOf).toBe("2031-02-26");
        expect(valueOf(terms.dates.final_valuation)).toBe("2031-02-26");
        expect(formatRatio(levelRatio(called.value))).toBe("19/20");
        expect(evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind).toBe("final-fixed");
        expect(view.evaluation.kind === "evaluated" ? view.evaluation.status : view.evaluation.kind).toBe("final-fixed");
        expect(metrics.kind === "metrics" ? { date: metrics.date, worst: metrics.worst, unverified: metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio: "19/20" },
          unverified: [],
        });
        expect(view.metrics.kind === "metrics" ? { date: view.metrics.date, worst: view.metrics.worst, barrier: view.metrics.barrier, unverified: view.metrics.unverified } : null).toEqual({
          date: "2031-02-26",
          worst: { ticker: "ALFA", ratio: "19/20" },
          barrier: "3/5",
          unverified: [],
        });
        expect(evaluation.kind === "evaluated" ? finalRows(evaluation.rows) : null).toEqual(["2031-02-26 final-above-call ALFA 19/20 142500"]);
        expect(view.evaluation.kind === "evaluated" ? finalRows(view.evaluation.rows) : null).toEqual(["2031-02-26 final-above-call ALFA 19/20 142500"]);
        expect(evaluation.kind === "evaluated" ? paying(evaluation.rows) : null).toEqual(["final null 2031-02-26 final-above-call 142500"]);
        expect(view.evaluation.kind === "evaluated" ? paying(view.evaluation.rows) : null).toEqual(["final null 2031-02-26 final-above-call 142500"]);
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
    expect(kinds).toEqual(["live metrics", "called metrics", "unknown metrics", "unknown metrics", "called metrics", "called metrics", "live metrics", "final-fixed metrics", "called metrics", "matured metrics", "matured metrics", "matured metrics", "final-fixed metrics", "final-fixed metrics", "live metrics", "live metrics", "final-fixed metrics", "final-fixed metrics", "final-fixed metrics", "final-fixed metrics", "final-fixed metrics", ...GRID.map((cell) => `${cell.status} metrics`), ...PROVENANCE.map((cell) => `${cell.status} metrics`), ...UNEVIDENCED_NEXT.map((cell) => `${cell.status} metrics`), ...GRID_MORE.map((cell) => `${cell.status} metrics`), ...BARRIER.map((cell) => `${cell.status} metrics`), ...OFF_BOUNDARY.map(() => "live metrics")]);
  });

  /** Holds each cell to its name: its call level, its status, its worst in the row of its day, if that day has one, and its metrics, in the engine's results and in the view. */
  const heldToName = (cells: typeof GRID): void => {
    for (const cell of cells) {
      const { terms, closes, asOf } = cell.input();
      const view = alertView(terms, closes, asOf, cal);
      expect(terms.call.level.status === "conflict" ? null : terms.call.level.value, cell.name).toBe(cell.level);
      const named = { status: cell.status, rows: cell.row === null ? [] : [`${cell.row} ${cell.worst} ${cell.ratio}`], metrics: cell.metrics };
      for (const [side, evaluation, metrics] of [["engine", evaluateNote(terms, cal, closes, asOf), noteMetrics(terms, closes, asOf)], ["view", view.evaluation, view.metrics]] as const) {
        const rows = evaluation.kind === "evaluated" ? evaluation.rows.filter((row) => row.date === cell.day).map((row) => `${row.kind} ${row.worst === null ? "no worst" : `${row.worst.ticker} ${row.worst.ratio}`}`) : null;
        const worst = metrics.kind === "metrics" ? `${metrics.date} ${metrics.worst.ticker} ${metrics.worst.ratio}` : metrics.kind;
        expect({ status: evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind, rows, metrics: worst }, `${cell.name}: ${side}`).toEqual(named);
      }
    }
  };

  test("the grid's cells are the ones they are named for: each has its status, its call level, and its worst in the row of its day and in the metrics, in the engine's results and in the view", () => {
    // 5 moments x 3 call levels x 7 worsts. On the call observation date a worst on or above the
    // call level is called: 4 of the 7 under 95.00%, 2 under 100.00% and 1 under 100.01%.
    expect(["live", "unknown", "called", "final-fixed", "matured"].map((status) => GRID.filter((cell) => cell.status === status).length)).toEqual([35, 21, 7, 21, 21]);
    // And one provenance cell for each moment, which is one for each status.
    expect(PROVENANCE.map((cell) => cell.status)).toEqual(["live", "unknown", "called", "final-fixed", "matured"]);
    // And the sixth cell, which is live.
    expect(UNEVIDENCED_NEXT.map((cell) => cell.status)).toEqual(["live"]);
    // No two cases have one name, so a case found by its name is that case.
    expect(new Set(CASES.map(([name]) => name)).size).toBe(CASES.length);
    // The worsts are one step below and exactly on the golden's barrier and each call level, and
    // no other. Each is built at the ratio of the basis points its name is written from.
    const barrier = golden(ABOVE_CALL).terms.barrier.level;
    if (barrier.status === "unknown" || barrier.status === "conflict") throw new Error("no barrier level");
    expect(GRID_WORSTS.map(([basisPoints]) => basisPoints)).toEqual([...new Set([barrier.value, ...GRID_CALL_LEVELS].flatMap((level) => [level - 1, level]))].sort((left, right) => left - right));
    expect(GRID_WORSTS.map(([, ratio]) => ratio)).toEqual(GRID_WORSTS.map(([basisPoints]) => formatRatio(levelRatio(basisPoints))));
    // And the member that has the worst is never the first.
    expect([...new Set(GRID.map((cell) => `${String(cell.level)} ${cell.worst}`))]).toEqual(["9500 BRVO", "10000 CHRL", "10001 DLTA"]);
    heldToName(GRID);
  });

  test("the cells of the six later moments are the ones they are named for: each has its status, its call level, its worst in the row of its day, and the metrics of its moment, in the engine's results and in the view", () => {
    // 6 moments x 1 call level x 7 worsts. The first is live and the second called at every worst.
    // In the other four the last worst, 100.01%, is on the call level, so the note is called on
    // the cell's day; under it the status is unknown, called on the later date, final-fixed and matured.
    expect(["live", "unknown", "called", "final-fixed", "matured"].map((status) => GRID_MORE.filter((cell) => cell.status === status).length)).toEqual([7, 6, 17, 6, 6]);
    expect([...new Set(GRID_MORE.map((cell) => `${String(cell.level)} ${cell.worst}`))]).toEqual(["9500 BRVO", "10001 DLTA"]);
    heldToName(GRID_MORE);
    // In the first the metrics are dated before asOf; in the last four the row of the cell's day is not the last row.
    const first = GRID_MORE.slice(0, 7).map((cell) => cell.input());
    expect(first.map(({ terms, closes, asOf }) => { const metrics = noteMetrics(terms, closes, asOf); return `${asOf} ${metrics.kind === "metrics" ? metrics.date : metrics.kind}`; })).toEqual(first.map(() => "2028-01-14 2028-01-13"));
    for (const cell of GRID_MORE.slice(14).filter((cell) => cell.basisPoints < cell.level)) {
      const { terms, closes, asOf } = cell.input();
      const evaluation = evaluateNote(terms, cal, closes, asOf);
      const rows = evaluation.kind === "evaluated" ? evaluation.rows.map((row) => `${row.date} ${row.outcome}`) : [];
      expect(rows.indexOf(`${cell.day} not-called`), cell.name).toBeGreaterThanOrEqual(0);
      expect(rows.indexOf(`${cell.day} not-called`), cell.name).toBeLessThan(rows.length - 1);
    }
  });

  test("the barrier cells are the ones they are named for: each has its status and barrier.level at 70.00%, and the view's barrier is 7/10", () => {
    expect(BARRIER.map((cell) => cell.status)).toEqual(["live", "unknown", "called", "final-fixed", "matured"]);
    for (const cell of BARRIER) {
      const { terms, closes, asOf } = cell.input();
      const evaluation = evaluateNote(terms, cal, closes, asOf);
      const view = alertView(terms, closes, asOf, cal);
      expect(terms.barrier.level, cell.name).toEqual({ value: GRID_BARRIER, status: "primary", source: "supplement" });
      expect(evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind, cell.name).toBe(cell.status);
      expect([view.evaluation.kind === "evaluated" ? view.evaluation.status : view.evaluation.kind, view.metrics.kind === "metrics" ? view.metrics.barrier : view.metrics.kind], cell.name).toEqual([cell.status, "7/10"]);
    }
  });

  test("the provenance cells are the ones they are named for: each has its status, barrier.level at document and unverified in its metrics, and its next event if its status has one, in the engine's results and in the view", () => {
    // The sixth cell with them. Its next event is the live cell's, and is not evidenced, because
    // its date is the one date of the six cells' schedules that is not primary. And its metrics
    // list two paths, because its call level is the one call level of the six that is not primary.
    const cells = [...PROVENANCE.map((cell) => ({ ...cell, unverified: ["barrier.level"] })), ...UNEVIDENCED_NEXT];
    expect(cells.map((cell) => (cell.input().terms.dates.observation_schedule ?? []).filter((entry) => entry.status !== "primary").length)).toEqual([0, 0, 0, 0, 0, 1]);
    expect(cells.map((cell) => [cell.input().terms.dates.observation_schedule?.[6], cell.input().terms.call.level])).toEqual([
      ...PROVENANCE.map(() => [{ value: "2028-03-01", status: "primary", source: "supplement" }, { value: 9500, status: "primary", source: "supplement" }]),
      [{ value: "2028-03-01", status: "assumed", note: "assumed for this cell" }, { value: 9500, status: "document", source: TERM_SHEET }],
    ]);
    for (const cell of cells) {
      const { terms, closes, asOf } = cell.input();
      const view = alertView(terms, closes, asOf, cal);
      expect(terms.barrier.level, cell.name).toEqual({ value: 6000, status: "document", source: TERM_SHEET });
      expect(terms.sources, cell.name).toEqual({ supplement: { kind: "primary", file: "sources/supplement.pdf" }, [TERM_SHEET]: { kind: "document", file: TERM_SHEET_FILE } });
      const named = { status: cell.status, next: cell.next, unverified: cell.unverified };
      for (const [side, evaluation, metrics] of [["engine", evaluateNote(terms, cal, closes, asOf), noteMetrics(terms, closes, asOf)], ["view", view.evaluation, view.metrics]] as const) {
        const next = evaluation.kind !== "evaluated" ? evaluation.kind : evaluation.next === null ? null : `${evaluation.next.kind} ${String(evaluation.next.scheduleIndex)} ${evaluation.next.date} ${evaluation.next.evidenced ? "evidenced" : "not evidenced"}`;
        expect({ status: evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind, next, unverified: metrics.kind === "metrics" ? metrics.unverified : metrics.kind }, `${cell.name}: ${side}`).toEqual(named);
      }
    }
  });

  test("the three cells off a boundary are the ones they are named for: each is live, with its next event and the paths its metrics list unverified, in the engine's results and in the view", () => {
    expect(OFF_BOUNDARY.map((cell) => cell.next)).toEqual(["final null 2031-02-26 evidenced", "call 7 null not evidenced", "call 6 2028-03-01 evidenced"]);
    for (const cell of OFF_BOUNDARY) {
      const { terms, closes, asOf } = cell.input();
      const view = alertView(terms, closes, asOf, cal);
      const named = { status: "live", next: cell.next, unverified: cell.unverified };
      for (const [side, evaluation, metrics] of [["engine", evaluateNote(terms, cal, closes, asOf), noteMetrics(terms, closes, asOf)], ["view", view.evaluation, view.metrics]] as const) {
        const next = evaluation.kind !== "evaluated" ? evaluation.kind : evaluation.next === null ? null : `${evaluation.next.kind} ${String(evaluation.next.scheduleIndex)} ${String(evaluation.next.date)} ${evaluation.next.evidenced ? "evidenced" : "not evidenced"}`;
        expect({ status: evaluation.kind === "evaluated" ? evaluation.status : evaluation.kind, next, unverified: metrics.kind === "metrics" ? metrics.unverified : metrics.kind }, `${cell.name}: ${side}`).toEqual(named);
      }
    }
  });

  test("the cases hold a row with a payout for every outcome that pays, in the engine's results and in the views, and no row of another outcome pays", () => {
    const paid = (rows: ReadonlyArray<{ outcome: string; payoutCents: number | null }>): string[] => rows.map((row) => `${row.outcome} ${row.payoutCents === null ? "no payout" : "payout"}`);
    const engine: string[] = [];
    const views: string[] = [];
    for (const [, input] of CASES) {
      const { terms, closes, asOf } = input();
      const evaluation = evaluateNote(terms, cal, closes, asOf);
      const view = alertView(terms, closes, asOf, cal).evaluation;
      if (evaluation.kind === "evaluated") engine.push(...paid(evaluation.rows));
      if (view.kind === "evaluated") views.push(...paid(view.rows));
    }
    // A call that is not made and a row with no outcome pay nothing; each other outcome pays, on every row that has it.
    const OUTCOMES = ["called payout", "final-above-call payout", "final-at-or-above-barrier payout", "final-below-barrier payout", "not-called no payout", "unknown no payout"];
    expect([...new Set(engine)].sort()).toEqual(OUTCOMES);
    expect([...new Set(views)].sort()).toEqual(OUTCOMES);
    expect(views).toEqual(engine);
  });

  test("the metrics' date and unverified paths are the engine's, not the adapter's", () => {
    const late = alertView(golden("g01-called-first").terms, golden("g01-called-first").closes, "2026-11-30", cal);
    expect(late.metrics.kind === "metrics" ? late.metrics.date : null).toBe("2026-09-02");
    const { terms, closes, asOf } = atDocument();
    const view = alertView(terms, closes, asOf, cal);
    expect(view.metrics.kind === "metrics" ? view.metrics.unverified : null).toEqual(["barrier.level"]);
    expect(view.metrics.kind === "metrics" ? view.metrics.barrier : null).toBe("3/5");
  });

  test("the two cases with barrier.level at document hold terms the loader gives, with the level on a source of kind document, and their views list it unverified", () => {
    // The same change written in a golden's YAML: the level's status, the source it cites and that
    // source's entry. Each of the three is made once, or the YAML is not the one this was written for.
    const once = (yaml: string, find: string, put: string): string => {
      if (yaml.split(find).length !== 2) throw new Error(`expected once: ${find}`);
      return yaml.replace(find, put);
    };
    const LEVEL = 'barrier:\n  level:\n    value: 6000\n    status: primary\n    source: "supplement"\n';
    const SUPPLEMENT = 'sources:\n  supplement:\n    kind: primary\n    file: "sources/supplement.pdf"\n';
    const atDocumentStatus = (yaml: string): string => once(yaml, LEVEL, LEVEL.replace("status: primary", "status: document"));
    const onTermSheet = (yaml: string): string =>
      once(
        once(atDocumentStatus(yaml), 'status: document\n    source: "supplement"\n', `status: document\n    source: "${TERM_SHEET}"\n`),
        SUPPLEMENT,
        `${SUPPLEMENT}  ${TERM_SHEET}:\n    kind: document\n    file: "${TERM_SHEET_FILE}"\n`,
      );
    for (const [name, id] of [
      [WORST_AT_BOUNDARY, BELOW_BOUNDARY],
      [WORST_AT_BARRIER, FINAL_PAYOUT],
    ] as const) {
      const input = CASES.find(([given]) => given === name)?.[1];
      if (input === undefined) throw new Error(`${name} is not a case`);
      const { terms, closes, asOf } = input();
      // The case's terms are, value for value, the terms the loader gives for that YAML.
      expect(terms, name).toStrictEqual(loadedGolden(id, onTermSheet));
      const level = terms.barrier.level;
      expect(level, name).toEqual({ value: 6000, status: "document", source: TERM_SHEET });
      expect(terms.sources, name).toEqual({ supplement: { kind: "primary", file: "sources/supplement.pdf" }, [TERM_SHEET]: { kind: "document", file: TERM_SHEET_FILE } });
      // This check can fail: the same level left on the supplement, a source of kind primary, is
      // refused by the loader, at that term's source.
      const refused = loadTerms(atDocumentStatus(readGolden(id).yaml), "terms.yaml");
      expect(refused.ok ? "loaded" : refused.errors.map((error) => `${error.code} ${error.path}`), name).toEqual(["source-kind barrier.level.source"]);
      // And on loadable terms the engine and the view still list the level as unverified.
      const metrics = noteMetrics(terms, closes, asOf);
      const view = alertView(terms, closes, asOf, cal);
      expect(metrics.kind === "metrics" ? metrics.unverified : null, name).toEqual(["barrier.level"]);
      expect(view.metrics.kind === "metrics" ? view.metrics.unverified : null, name).toEqual(["barrier.level"]);
    }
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

  test("g03-live with every member at 59.99% and then at 60.00% on 2028-01-14: a first run on the view fires A1 Below and then A1 Elevated", () => {
    // The alert rules read the band from the view's worst and barrier: Below when the worst is
    // under the barrier, Elevated when it is on the barrier, which is not Below (S05, A1, Bands).
    // The key is A1, the band and asOf. So a view with another worst at either ratio fires another
    // band, or none (#89, F2).
    for (const [name, ratio, band] of [
      [LIVE_BELOW_BARRIER, "5999/10000", "below"],
      [LIVE_AT_BARRIER, "3/5", "elevated"],
    ] as const) {
      const input = CASES.find(([given]) => given === name)?.[1];
      if (input === undefined) throw new Error(`${name} is not a case`);
      const { terms, closes, asOf } = input();
      const { view, result } = firstRun(terms, closes, asOf);
      expect(brief(of(result, "A1")), name).toEqual([`A1 A1:${band}:2028-01-14 A1 notice`]);
      expect(result.state.a1, name).toEqual({ band, lastFired: { band, date: "2028-01-14" } });
      expect(view.metrics.kind === "metrics" ? `${view.metrics.worst.ratio} under ${view.metrics.barrier}` : null, name).toBe(`${ratio} under 3/5`);
    }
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

// ---------------------------------------------------------------------------------------------
// AC9 on golden terms: the honesty rules over the golden alert cases
// ---------------------------------------------------------------------------------------------

interface GoldenRun {
  name: string;
  terms: Terms;
  view: NoteView;
  closes: Close[];
  asOf: string;
  result: AlertResult;
}

let goldenCorpus: GoldenRun[] | null = null;

/**
 * Every golden input on its own date and closes, and the golden alert cases above that fire: each a
 * first run on the adapter's view. Built inside the tests, so a fault that stops a run fails each
 * test by name, and no expectation is made here.
 */
function goldenRuns(): GoldenRun[] {
  if (goldenCorpus !== null) return goldenCorpus;
  const found: GoldenRun[] = [];
  const run = (name: string, terms: Terms, closes: Close[], asOf: string): void => {
    const view = alertView(terms, closes, asOf, cal);
    found.push({ name, terms, view, closes, asOf, result: evaluateAlerts({ terms, view, closes, asOf }, null, cal) });
  };
  for (const id of goldenIds()) {
    const own = golden(id);
    run(`${id} on its own date`, own.terms, own.closes, own.asOf);
  }
  const g01 = golden("g01-called-first");
  const g02 = golden("g02-called-second");
  const g03 = golden("g03-live");
  const g12 = golden("g12-listed-after-final");
  const upTo = (closes: Close[], asOf: string): Close[] => closes.filter((close) => close.date <= asOf);
  // A8 stale: the two g03-live stale rows, and its own closes four trading days on.
  run("g03-live with no closes", g03.terms, [], g03.asOf);
  const continuous = clone(g03.terms);
  continuous.barrier.observation = revalued(continuous.barrier.observation, "continuous");
  run("g03-live, continuous, with no closes", continuous, [], g03.asOf);
  run("g03-live four trading days after its closes", g03.terms, g03.closes, "2028-01-21");
  // A8 missing, with A9's weekly Notice.
  const noFrequency = clone(g01.terms);
  noFrequency.call.frequency = unknownTerm();
  run("g01-called-first with call.frequency unknown", noFrequency, g01.closes, "2031-02-26");
  run(
    "g12-listed-after-final without its final closes",
    g12.terms,
    [closeFor("ALFA", "2031-02-26", "1/1"), ...MEMBER_ORDER.slice(1).map((ticker) => closeFor(ticker, "2031-02-27", "1/1"))],
    "2031-03-03",
  );
  // A3 and A4: the reminder, the result and the call, verified and resting on a date at document.
  const atDocument = clone(g02.terms);
  const first = (atDocument.dates.observation_schedule ?? [])[0];
  if (first === undefined || first.status === "unknown" || first.status === "conflict") throw new Error("no listed date");
  (atDocument.dates.observation_schedule ?? [])[0] = sourced(first.value, "document");
  for (const asOf of ["2026-11-30", "2026-12-01"]) {
    run(`g02-called-second on ${asOf}`, g02.terms, upTo(g02.closes, asOf), asOf);
    run(`g02-called-second on ${asOf}, its first date at document`, atDocument, upTo(g02.closes, asOf), asOf);
  }
  // A1: each band on g03-live's own date, whose barrier is 3/5.
  for (const level of ["7/10", "13/20", "1/2"]) {
    run(`g03-live with every member at ${level}`, g03.terms, MEMBER_ORDER.map((ticker) => closeFor(ticker, g03.asOf, level)), g03.asOf);
  }
  // A10: a conflict on golden terms, in the issuer and in a date.
  const issuerConflict = clone(g03.terms);
  issuerConflict.issuer = {
    status: "conflict",
    candidates: [
      { value: "Example Bank SA", status: "document", source: "supplement" },
      { value: "Example Bank NV", status: "advisor", source: "supplement" },
    ],
  };
  run("g03-live with its issuer in conflict", issuerConflict, g03.closes, g03.asOf);
  const maturityConflict = clone(g03.terms);
  maturityConflict.dates.maturity = {
    status: "conflict",
    candidates: [
      { value: "2031-03-03", status: "document", source: "supplement" },
      { value: "2031-03-04", status: "advisor", source: "supplement" },
    ],
  };
  run("g03-live with its maturity in conflict", maturityConflict, g03.closes, g03.asOf);
  goldenCorpus = found;
  return found;
}

function fired(run: GoldenRun): Alerts {
  if (run.result.kind !== "alerts") throw new Error(`${run.name}: invalid`);
  return run.result;
}

describe("AC9 on golden terms: the honesty rules hold on the adapter's view of each golden case", () => {
  test("the golden checks can fail: an amount, a long digit run, a copy word, a footer, a ticker in a slot, an issuer", () => {
    const g03 = golden("g03-live");
    const view = alertView(g03.terms, [], g03.asOf, cal);
    const clean = evaluateAlerts({ terms: g03.terms, view, closes: [], asOf: g03.asOf }, null, cal);
    if (clean.kind !== "alerts") throw new Error("invalid");
    const key = "A8:stale:m1:2028-01-14";
    expect(clean.firings[0]?.key).toBe(key);
    expect(honestyFaults(g03.terms, [], g03.asOf, clean)).toEqual([]);
    const withFirst = (change: (firing: Firing) => Firing): Alerts => ({
      ...clean,
      firings: clean.firings.map((firing, index) => (index === 0 ? change(clone(firing)) : firing)),
    });
    const withText = (field: keyof Firing["text"], value: string): Alerts => withFirst((firing) => ({ ...firing, text: { ...firing.text, [field]: value } }));
    const withState = (change: (state: Alerts["state"]) => void): Alerts => {
      const state = clone(clean.state);
      change(state);
      return { ...clean, state };
    };
    const faults = (result: Alerts): string[] => honestyFaults(g03.terms, [], g03.asOf, result);

    // An amount: only detail may carry one.
    expect(faults(withText("title", "No recent close for ALFA $"))).toEqual([`dollar ${key} title`]);
    expect(faults(withText("happened", "$1"))).toEqual([`dollar ${key} happened`]);
    expect(faults(withText("notMeaning", "$"))).toEqual([`dollar ${key} notMeaning`]);
    expect(faults(withFirst((firing) => ({ ...firing, thread: "A8:stale:m1$" })))).toEqual([`dollar ${key} thread`, `thread ${key} A8:stale:m1$`]);
    expect(faults(withText("detail", "$1,050.00"))).toEqual([]);
    // A run of nine digits, in any field; a grouped percentage is not one.
    expect(faults(withText("detail", String(10 ** 8)))).toEqual([`nine-digits ${key} detail`]);
    expect(faults(withText("happened", "12345678"))).toEqual([]);
    expect(faults(withText("happened", "100,000,000.0%"))).toEqual([]);
    // A copy word, as a word.
    for (const word of ["should", "Buy", "SELL", "hold"]) expect(faults(withText("notMeaning", `on ${word}.`)), word).toEqual([`copy-word ${key} notMeaning`]);
    expect(faults(withText("notMeaning", "threshold"))).toEqual([]);
    // The footer and the five fields.
    expect(faults(withText("footer", `${FOOTER} `))).toEqual([`footer ${key}`]);
    expect(faults(withFirst((firing) => ({ ...firing, text: { ...firing.text, note: "" } as Firing["text"] })))).toEqual([`fields ${key}`]);
    // The issuer, as the terms write it and in another case.
    expect(identifying(g03.terms)).toEqual(["Example Bank SA"]);
    expect(faults(withText("title", "Example Bank SA"))).toEqual([`identifier ${key} title`]);
    expect(faults(withText("happened", "EXAMPLE BANK SA."))).toEqual([`identifier ${key} happened`]);
    expect(faults(withFirst((firing) => ({ ...firing, thread: "A8:stale:m1 example bank sa" })))).toEqual([
      `identifier ${key} thread`,
      `thread ${key} A8:stale:m1 example bank sa`,
    ]);
    expect(faults(withText("title", "Example Bank"))).toEqual([]);
    // A ticker, or a slot past the last member, where a token belongs.
    for (const slot of ["ALFA", "A8", "M1", "m0", "m01", "m5", ""]) {
      // A key the marker run does not hold is unmatched there, and so is the key it replaced.
      expect(faults(withFirst((firing) => ({ ...firing, key: `A8:stale:${slot}:2028-01-14` }))), slot).toEqual([
        `unmatched A8:stale:${slot}:2028-01-14`,
        `unmatched ${key} in the marker run`,
        `key A8:stale:${slot}:2028-01-14`,
      ]);
      expect(faults(withFirst((firing) => ({ ...firing, thread: `A8:stale:${slot}` }))), slot).toEqual([`thread ${key} A8:stale:${slot}`]);
      expect(faults(withState((state) => state.a8.stale.push(slot))), slot).toEqual([`a8.stale ${slot}`]);
      expect(faults(withState((state) => state.a8.missing.push(`2028-01-14:${slot}`))), slot).toEqual([`a8.missing 2028-01-14:${slot}`]);
      expect(
        faults(withState((state) => state.a10.conflicts.push({ path: `underlyings.members.${slot}.initial`, candidates: [], severity: "info" }))),
        slot,
      ).toEqual([`a10.conflicts underlyings.members.${slot}.initial`]);
    }
    // A date that is no date.
    expect(faults(withFirst((firing) => ({ ...firing, key: "A8:stale:m1:2028-02-30" })))).toEqual([
      "unmatched A8:stale:m1:2028-02-30",
      `unmatched ${key} in the marker run`,
      "key A8:stale:m1:2028-02-30",
    ]);
    expect(faults(withState((state) => state.a8.missing.push("2028-02-30:m1")))).toEqual(["a8.missing 2028-02-30:m1"]);
  });

  test("fixed copy that equals the issuer or an identifier is not a substitution: every golden run holds with an issuer that is a word of the footer, or of a title and a happened field, and with identifiers that are words of the copy", () => {
    const issuedBy = (terms: Terms, word: string): Terms => {
      const copy = clone(terms);
      // A conflict keeps its other candidate, so it stays a conflict of two values.
      if (copy.issuer.status === "conflict") copy.issuer.candidates = copy.issuer.candidates.map((candidate, index) => (index === 0 ? { ...candidate, value: word } : candidate));
      else copy.issuer = revalued(copy.issuer, word);
      return copy;
    };
    // Each change to the terms, the value it sets, and the fields of the golden runs that hold a value of the changed terms.
    const CHANGES: Array<[set: string, change: (terms: Terms) => Terms, holding: Record<string, number>]> = [
      ["Information", (terms) => issuedBy(terms, "Information"), { footer: 50 }],
      ["Observation", (terms) => issuedBy(terms, "Observation"), { title: 9, happened: 14, notMeaning: 7 }],
      // No golden terms hold an identifier: here each holds two.
      ["close", (terms) => ({ ...clone(terms), identifiers: { cusip: primary("Worst"), isin: primary("close") } }), { title: 35, happened: 42, notMeaning: 12 }],
    ];
    for (const [set, change, holding] of CHANGES) {
      const held: Record<string, number> = {};
      for (const run of goldenRuns()) {
        if (run.result.kind !== "alerts") continue;
        const terms = change(run.terms);
        const values = identifying(terms);
        expect(values, `${set}: ${run.name}`).toContain(set);
        const result = adapterRun(terms, run.closes, run.asOf);
        if (result.kind !== "alerts") throw new Error(`${set}: ${run.name}: invalid`);
        expect(honestyFaults(terms, run.closes, run.asOf, result), `${set}: ${run.name}`).toEqual([]);
        // The values change no firing, so a field that holds one holds it as fixed copy.
        expect(result.firings, `${set}: ${run.name}`).toEqual(run.result.firings);
        for (const firing of result.firings) {
          for (const [name, text] of fieldsOf(firing)) if (values.some((value) => text.toLowerCase().includes(value.toLowerCase()))) held[name] = (held[name] ?? 0) + 1;
        }
      }
      // The check was not empty: this many fields hold a value, each a fault by its content alone.
      expect(held, set).toEqual(holding);
    }
  });

  test("the issuer check can fail where the value is also fixed copy: a build that puts the issuer in a title, an identifier in detail, or the issuer in another case in happened", () => {
    const g02 = golden("g02-called-second");
    // The issuer is a word of the footer, and each identifier a word of a title or a happened field.
    const terms = clone(g02.terms);
    terms.issuer = revalued(terms.issuer, "Information");
    terms.identifiers = { cusip: primary("Observation"), isin: primary("Worst") };
    const BUILDS: Array<[field: keyof Firing["text"], value: (given: Terms) => string]> = [
      ["title", (given) => valueOf(given.issuer)],
      ["detail", (given) => valueOf(given.identifiers?.cusip)],
      ["happened", (given) => valueOf(given.issuer).toUpperCase()],
    ];
    // The reminder and the band entry a day before the call, then the call with its amount in detail.
    const DAYS: Array<[asOf: string, fixed: string[]]> = [
      ["2026-11-30", ["A3:2026-12-01:t1 title", "A3:2026-12-01:t1 happened", "A3:2026-12-01:t1 footer", "A1:below:2026-11-30 title", "A1:below:2026-11-30 footer"]],
      ["2026-12-01", ["A4:2026-12-01 happened", "A4:2026-12-01 footer"]],
    ];
    for (const [asOf, fixed] of DAYS) {
      const closes = g02.closes.filter((close) => close.date <= asOf);
      const clean = adapterRun(terms, closes, asOf);
      if (clean.kind !== "alerts") throw new Error("invalid");
      expect(honestyFaults(terms, closes, asOf, clean), asOf).toEqual([]);
      // The fields whose fixed copy holds a value of the terms: none of them was a fault.
      const values = identifying(terms).map((value) => value.toLowerCase());
      const holding = clean.firings.flatMap((firing) =>
        fieldsOf(firing)
          .filter(([, text]) => values.some((value) => text.toLowerCase().includes(value)))
          .map(([name]) => `${firing.key} ${name}`),
      );
      expect(holding, asOf).toEqual(fixed);
      for (const [field, value] of BUILDS) {
        const build = substituting(field, value);
        const faulty = build(terms, closes, asOf);
        if (faulty.kind !== "alerts") throw new Error("invalid");
        expect(faulty.firings.map((firing) => firing.text[field])).toEqual(clean.firings.map((firing) => `${firing.text[field]} ${value(terms)}`));
        // Judged against the same build's marker run: that field of each firing, and no fixed copy.
        expect(honestyFaults(terms, closes, asOf, faulty, build), `${asOf} ${field}`).toEqual(faulty.firings.map((firing) => `identifier ${firing.key} ${field}`));
      }
    }

    // The marker run replaces each value, with one marker for each distinct value, and nothing else.
    expect(identifying(marked(terms, []).terms)).toEqual([`${MARKER}1`, `${MARKER}2`, `${MARKER}3`]);
    expect({ ...marked(terms, []).terms, issuer: terms.issuer, identifiers: terms.identifiers }).toEqual(terms);
    expect(marked(terms, []).terms.issuer).toEqual(revalued(terms.issuer, `${MARKER}1`));
    // No ticker of these terms equals a value, so the closes are the same closes.
    expect(marked(terms, g02.closes).closes).toEqual(g02.closes);
    const conflicted = clone(terms);
    conflicted.issuer = conflictTerm("Worst", "Information");
    expect(identifying(conflicted)).toEqual(["Worst", "Information", "Observation", "Worst"]);
    expect(identifying(marked(conflicted, []).terms)).toEqual([`${MARKER}1`, `${MARKER}2`, `${MARKER}3`, `${MARKER}1`]);
  });

  test("a member ticker that equals the issuer or an identifier is screened in both runs: the adapter's result holds, each rule still fails, and a build that prints the value or the ticker is a fault", () => {
    const g03 = golden("g03-live");
    const day = g03.asOf;
    const g03With = (issuer: string, ticker = "ALFA"): Terms =>
      loadedGolden("g03-live", (yaml) => yaml.replace('value: "Example Bank SA"', `value: "${issuer}"`).replace('ticker: "ALFA"', `ticker: "${ticker}"`));
    const alerts = (result: AlertResult): Alerts => {
      if (result.kind !== "alerts") throw new Error("invalid");
      return result;
    };
    const STALE = ["A8:stale:m1:2028-01-14", "A8:stale:m2:2028-01-14", "A8:stale:m3:2028-01-14", "A8:stale:m4:2028-01-14"];
    const screened = ["underlying 1", "BRVO", "CHRL", "DLTA"].map((label) => `No recent close for ${label}`);

    // The issuer is the first ticker in lower case. The rules screen that ticker, and nothing is a fault.
    const terms = g03With("alfa");
    expect(terms.underlyings.members.map((member) => member.ticker)).toEqual(["ALFA", "BRVO", "CHRL", "DLTA"]);
    const clean = alerts(adapterRun(terms, [], day));
    expect(clean.firings.map((firing) => firing.key)).toEqual(STALE);
    expect(clean.firings.map((firing) => firing.text.title)).toEqual(screened);
    expect(honestyFaults(terms, [], day, clean)).toEqual([]);

    // Every other rule is still held on these terms: the footer, an amount, a digit run, a copy word, a key and the state.
    const key = STALE[0] ?? "";
    const withFirst = (change: (firing: Firing) => Firing): Alerts => ({ ...clean, firings: clean.firings.map((firing, index) => (index === 0 ? change(clone(firing)) : firing)) });
    const withText = (field: keyof Firing["text"], value: string): Alerts => withFirst((firing) => ({ ...firing, text: { ...firing.text, [field]: value } }));
    const faults = (result: Alerts): string[] => honestyFaults(terms, [], day, result);
    expect(faults(withText("footer", `${FOOTER} `))).toEqual([`footer ${key}`]);
    expect(faults(withText("title", "$1"))).toEqual([`dollar ${key} title`]);
    expect(faults(withText("detail", String(10 ** 8)))).toEqual([`nine-digits ${key} detail`]);
    expect(faults(withText("notMeaning", "on hold."))).toEqual([`copy-word ${key} notMeaning`]);
    expect(faults(withFirst((firing) => ({ ...firing, thread: "A8:stale:ALFA" })))).toEqual([`identifier ${key} thread`, `thread ${key} A8:stale:ALFA`]);
    expect(faults({ ...clean, state: { ...clean.state, a8: { ...clean.state.a8, stale: ["ALFA"] } } })).toEqual(["a8.stale ALFA"]);
    // And the value in a result that no build of the marker run repeats: by hand, in any case.
    expect(faults(withText("title", "No recent close for ALFA"))).toEqual([`identifier ${key} title`]);
    expect(faults(withText("happened", "Alfa"))).toEqual([`identifier ${key} happened`]);

    // A build that copies the issuer into a field, as it is written or in the ticker's case.
    for (const written of [(value: string) => value, (value: string) => value.toUpperCase()]) {
      const build = substituting("happened", (given) => written(valueOf(given.issuer)));
      const leaky = alerts(build(terms, [], day));
      expect(leaky.firings.map((firing) => firing.text.happened)).toEqual(clean.firings.map((firing) => `${firing.text.happened} ${written("alfa")}`));
      expect(honestyFaults(terms, [], day, leaky, build)).toEqual(STALE.map((stale) => `identifier ${stale} happened`));
    }
    // A build that does not screen: it prints the first member's ticker where its label belongs.
    const unscreened: FirstRun = (given, closes, asOf) => {
      const result = alerts(adapterRun(given, closes, asOf));
      const first = given.underlyings.members[0]?.ticker ?? "";
      const printed = (text: string): string => text.replaceAll("underlying 1", first);
      return { ...result, firings: result.firings.map((firing) => ({ ...firing, text: { ...firing.text, title: printed(firing.text.title), happened: printed(firing.text.happened) } })) };
    };
    const printing = alerts(unscreened(terms, [], day));
    expect(printing.firings.map((firing) => firing.text.title)).toEqual(MEMBER_ORDER.map((label) => `No recent close for ${label}`));
    expect(honestyFaults(terms, [], day, printing, unscreened)).toEqual(
      clean.firings.flatMap((firing) => (["title", "happened"] as const).filter((field) => firing.text[field].includes("underlying 1")).map((field) => `identifier ${firing.key} ${field}`)),
    );
    expect(honestyFaults(terms, [], day, printing, unscreened)).toContain(`identifier ${key} title`);

    // The issuer is a word of every title and a ticker in another case: the word stays fixed copy,
    // with no closes and with closes that put the screened member in a band.
    const worded = g03With("close", "CLOSE");
    expect(worded.underlyings.members.map((member) => member.ticker)).toEqual(["CLOSE", "BRVO", "CHRL", "DLTA"]);
    const none = alerts(adapterRun(worded, [], day));
    expect(none.firings.map((firing) => firing.text.title)).toEqual(screened);
    expect(honestyFaults(worded, [], day, none)).toEqual([]);
    const closes = MEMBER_ORDER.map((member) => ({ ...closeFor(member, day, "13/20"), ticker: member === "ALFA" ? "CLOSE" : member }));
    const banded = alerts(adapterRun(worded, closes, day));
    expect(brief(banded.firings)).toEqual(["A1 A1:elevated:2028-01-14 A1 info"]);
    expect(banded.firings.map((firing) => fieldsOf(firing).filter(([, text]) => text.toLowerCase().includes("close")).map(([name]) => name))).toEqual([["happened"]]);
    expect(banded.firings.map((firing) => fieldsOf(firing).filter(([, text]) => text.includes("underlying 1")).map(([name]) => name))).toEqual([["happened"]]);
    expect(honestyFaults(worded, closes, day, banded)).toEqual([]);

    // The marker run renames the ticker with its value, in the terms and in the closes, and nothing else.
    const renamed = marked(terms, g03.closes);
    const ticker = spelled(`${MARKER}1`, 1);
    expect(ticker).not.toBe(`${MARKER}1`);
    expect(ticker.toLowerCase()).toBe(`${MARKER}1`.toLowerCase());
    expect(identifying(renamed.terms)).toEqual([`${MARKER}1`]);
    expect(renamed.terms.underlyings.members.map((member) => member.ticker)).toEqual([ticker, "BRVO", "CHRL", "DLTA"]);
    expect(g03.closes.some((close) => close.ticker === "ALFA")).toBe(true);
    expect(renamed.closes).toEqual(g03.closes.map((close) => (close.ticker === "ALFA" ? { ...close, ticker } : close)));
    expect(alerts(adapterRun(renamed.terms, [], day)).firings).toEqual(clean.firings);
    // Two tickers that equal the value, which no loaded terms hold, get two spellings of its marker.
    const twice = clone(terms);
    const second = twice.underlyings.members[1];
    if (second === undefined) throw new Error("no second member");
    second.ticker = "Alfa";
    expect(marked(twice, []).terms.underlyings.members.map((member) => member.ticker)).toEqual([ticker, spelled(`${MARKER}1`, 2), "CHRL", "DLTA"]);
    expect(new Set([`${MARKER}1`, ticker, spelled(`${MARKER}1`, 2)].map((name) => name.toLowerCase())).size).toBe(1);
    expect(new Set([`${MARKER}1`, ticker, spelled(`${MARKER}1`, 2)]).size).toBe(3);

    // The same for a ticker that equals an identifier. The value is built here, nine characters
    // with a check digit the loader warns about and takes: so it is no CUSIP, and the rules screen
    // the ticker only because it equals the identifier.
    const body = ["KEEL", "X".repeat(4)].join("");
    const identifiedBy = (value: string, identifier: boolean): { terms: Terms; warnings: string[] } => {
      const block = ["identifiers:", "  cusip:", `    value: "${value}"`, "    status: primary", '    source: "supplement"', "issuer:"].join("\n");
      const yaml = readGolden("g03-live").yaml.replace('ticker: "ALFA"', `ticker: "${value}"`);
      const loaded = loadTerms(identifier ? yaml.replace(/^issuer:/m, block) : yaml, "terms.yaml");
      if (!loaded.ok) throw new Error("the terms with that ticker did not load");
      return { terms: loaded.terms, warnings: loaded.warnings.map((warning) => warning.code) };
    };
    const loose = [..."0123456789"].map((digit) => `${body}${digit}`).find((value) => identifiedBy(value, true).warnings.includes("cusip-check-digit")) ?? "";
    expect(loose).toMatch(/^[0-9A-Z]{9}$/);
    const alone = identifiedBy(loose, false).terms;
    const equal = identifiedBy(loose, true).terms;
    expect(identifying(equal)).toEqual(["Example Bank SA", loose]);
    expect(equal.underlyings.members.map((member) => member.ticker)).toEqual([loose, "BRVO", "CHRL", "DLTA"]);
    // With no identifier the ticker is printed; with it, the member is "underlying 1" and nothing is a fault.
    expect(alerts(adapterRun(alone, [], day)).firings.map((firing) => firing.text.title)).toEqual([loose, "BRVO", "CHRL", "DLTA"].map((label) => `No recent close for ${label}`));
    const held = alerts(adapterRun(equal, [], day));
    expect(held.firings.map((firing) => firing.text.title)).toEqual(screened);
    expect(honestyFaults(equal, [], day, held)).toEqual([]);
    // A build that prints that ticker where its label belongs, and one that copies the identifier into detail.
    const shown = alerts(unscreened(equal, [], day));
    expect(shown.firings.map((firing) => firing.text.title)).toEqual([loose, "BRVO", "CHRL", "DLTA"].map((label) => `No recent close for ${label}`));
    expect(honestyFaults(equal, [], day, shown, unscreened)).toEqual(honestyFaults(terms, [], day, printing, unscreened));
    const copying = substituting("detail", (given) => valueOf(given.identifiers?.cusip));
    expect(honestyFaults(equal, [], day, alerts(copying(equal, [], day)), copying)).toEqual(STALE.map((stale) => `identifier ${stale} detail`));
    // The ticker is renamed with the identifier's marker, the second.
    expect(marked(equal, []).terms.underlyings.members.map((member) => member.ticker)).toEqual([spelled(`${MARKER}2`, 1), "BRVO", "CHRL", "DLTA"]);
  });

  test("a marker is never a value or a ticker of the terms: an issuer that is the first marker, in any case, and a ticker that is", () => {
    const g03 = golden("g03-live");
    const first = `${MARKER}1`;
    const g03With = (issuer: string, ticker = "ALFA"): Terms =>
      loadedGolden("g03-live", (yaml) => yaml.replace('value: "Example Bank SA"', `value: "${issuer}"`).replace('ticker: "ALFA"', `ticker: "${ticker}"`));

    // The issuer is the first marker. A build that copies it into detail is a fault in every
    // firing: with the first marker for it, the marker run would hold the same text.
    const CASES: Array<[issuer: string, written: (value: string) => string]> = [
      [first, (value) => value],
      [first.toUpperCase(), (value) => value],
      [first.toLowerCase(), (value) => value.toUpperCase()],
    ];
    for (const [issuer, written] of CASES) {
      const terms = g03With(issuer);
      expect(identifying(terms)).toEqual([issuer]);
      const clean = adapterRun(terms, [], g03.asOf);
      if (clean.kind !== "alerts") throw new Error("invalid");
      expect(clean.firings.map((firing) => firing.key)).toEqual(["A8:stale:m1:2028-01-14", "A8:stale:m2:2028-01-14", "A8:stale:m3:2028-01-14", "A8:stale:m4:2028-01-14"]);
      expect(honestyFaults(terms, [], g03.asOf, clean), issuer).toEqual([]);
      const build = substituting("detail", (given) => written(valueOf(given.issuer)));
      const leaky = build(terms, [], g03.asOf);
      if (leaky.kind !== "alerts") throw new Error("invalid");
      expect(leaky.firings.map((firing) => firing.text.detail)).toEqual(clean.firings.map((firing) => `${firing.text.detail} ${written(issuer)}`));
      expect(honestyFaults(terms, [], g03.asOf, leaky, build), issuer).toEqual(clean.firings.map((firing) => `identifier ${firing.key} detail`));
      expect(identifying(marked(terms, []).terms), issuer).toEqual([`${MARKER}2`]);
    }

    // A ticker is the first marker, and the issuer a word of every title. The adapter's own result
    // breaks no rule: with the first marker for the issuer, the marker run alone would screen the ticker.
    const ticker = first.toUpperCase();
    const terms = g03With("close", ticker);
    expect(terms.underlyings.members.map((member) => member.ticker)).toEqual([ticker, "BRVO", "CHRL", "DLTA"]);
    const clean = adapterRun(terms, [], g03.asOf);
    if (clean.kind !== "alerts") throw new Error("invalid");
    expect(clean.firings.map((firing) => firing.text.title)).toEqual([ticker, "BRVO", "CHRL", "DLTA"].map((label) => `No recent close for ${label}`));
    expect(honestyFaults(terms, [], g03.asOf, clean)).toEqual([]);
    expect(identifying(marked(terms, []).terms)).toEqual([`${MARKER}2`]);

    // Each number is the first free one: past the values, the tickers and the markers before it.
    const crowded = clone(g03.terms);
    crowded.issuer = conflictTerm(first, `${MARKER}2`.toLowerCase());
    crowded.identifiers = { cusip: primary(`${MARKER}4`.toUpperCase()), isin: primary(first) };
    const third = crowded.underlyings.members[2];
    if (third === undefined) throw new Error("no third member");
    third.ticker = `${MARKER}3`.toUpperCase();
    expect(identifying(marked(crowded, []).terms)).toEqual([`${MARKER}5`, `${MARKER}6`, `${MARKER}7`, `${MARKER}5`]);
  });

  test("a marker is never a ticker of the closes: a close no member has, whose ticker spells the first marker, is in neither run a close of the renamed member", () => {
    const g03 = golden("g03-live");
    const day = g03.asOf;
    const first = `${MARKER}1`;
    const STALE = ["A8:stale:m1:2028-01-14", "A8:stale:m2:2028-01-14", "A8:stale:m3:2028-01-14", "A8:stale:m4:2028-01-14"];
    const g03With = (issuer: string, ticker: string): Terms =>
      loadedGolden("g03-live", (yaml) => yaml.replace('value: "Example Bank SA"', `value: "${issuer}"`).replace('ticker: "ALFA"', `ticker: "${ticker}"`));
    const alerts = (result: AlertResult): Alerts => {
      if (result.kind !== "alerts") throw new Error("invalid");
      return result;
    };
    /** A close on the day, at its member's initial level, under a ticker no member has. */
    const orphan = (ticker: string): Close => ({ ...closeFor("ALFA", day, "1/1"), ticker });

    // The issuer is the first ticker in lower case, so the marker run renames that ticker. The one
    // close is under the ticker it would get were the first marker free, or under another spelling
    // of that marker. No member has that ticker: the rules give what they give with no closes, and
    // the result breaks no rule. Were the renamed member to take the close, the marker run would
    // lose its first firing.
    const terms = g03With("alfa", "ALFA");
    const none = alerts(adapterRun(terms, [], day));
    expect(none.firings.map((firing) => firing.key)).toEqual(STALE);
    for (const ticker of [spelled(first, 1), spelled(first, 2), first, first.toUpperCase(), first.toLowerCase()]) {
      const closes = [orphan(ticker)];
      const plain = alerts(adapterRun(terms, closes, day));
      expect(plain, ticker).toEqual(none);
      expect(plain.firings[0]?.text.title, ticker).toBe("No recent close for underlying 1");
      expect(honestyFaults(terms, closes, day, plain), ticker).toEqual([]);
      // A build that copies the issuer is still a fault in every firing, with that close given.
      const build = substituting("detail", (given) => valueOf(given.issuer).toUpperCase());
      const leaky = alerts(build(terms, closes, day));
      expect(leaky.firings.map((firing) => firing.text.detail), ticker).toEqual(none.firings.map((firing) => `${firing.text.detail} ALFA`));
      expect(honestyFaults(terms, closes, day, leaky, build), ticker).toEqual(STALE.map((stale) => `identifier ${stale} detail`));
      // The marker is the second, the member is renamed to a spelling of it, and the close is as it came.
      const renamed = marked(terms, closes);
      expect(identifying(renamed.terms), ticker).toEqual([`${MARKER}2`]);
      expect(renamed.terms.underlyings.members.map((member) => member.ticker), ticker).toEqual([spelled(`${MARKER}2`, 1), "BRVO", "CHRL", "DLTA"]);
      expect(renamed.closes, ticker).toEqual(closes);
    }
    // The same close as a close of the first member is one the rules use: its firing is gone.
    expect(alerts(adapterRun(terms, [orphan("ALFA")], day)).firings.map((firing) => firing.key)).toEqual(STALE.slice(1));

    // With closes the rules do use, renamed with their member, and the close no member has: the
    // band firing of the screened member holds, where the issuer is also a word of the copy.
    const worded = g03With("close", "CLOSE");
    const used = MEMBER_ORDER.map((member) => ({ ...closeFor(member, day, "13/20"), ticker: member === "ALFA" ? "CLOSE" : member }));
    const banded = alerts(adapterRun(worded, used, day));
    expect(brief(banded.firings)).toEqual(["A1 A1:elevated:2028-01-14 A1 info"]);
    for (const closes of [[...used, orphan(spelled(first, 1))], [orphan(spelled(first, 1)), ...used]]) {
      expect(alerts(adapterRun(worded, closes, day))).toEqual(banded);
      expect(honestyFaults(worded, closes, day, banded)).toEqual([]);
      const renamed = marked(worded, closes);
      expect(renamed.terms.underlyings.members.map((member) => member.ticker)).toEqual([spelled(`${MARKER}2`, 1), "BRVO", "CHRL", "DLTA"]);
      expect(renamed.closes.map((close) => close.ticker).sort()).toEqual(["BRVO", "CHRL", "DLTA", spelled(first, 1), spelled(`${MARKER}2`, 1)].sort());
    }
    // A marker past the tickers of the closes as well: the first free number is the fourth.
    const crowded = marked(terms, [orphan(first.toUpperCase()), orphan(`${MARKER}2`.toLowerCase()), orphan(spelled(`${MARKER}3`, 1))]);
    expect(identifying(crowded.terms)).toEqual([`${MARKER}4`]);
    expect(crowded.terms.underlyings.members.map((member) => member.ticker)).toEqual([spelled(`${MARKER}4`, 1), "BRVO", "CHRL", "DLTA"]);
  });

  test("the firings of the two runs pair by key, one to one: a firing either run lacks or repeats is a fault of its own, and its fixed footer is no substitution", () => {
    const g03 = golden("g03-live");
    const day = g03.asOf;
    // The issuer is a word of every footer, so a firing judged against no firing would be a fault in its footer.
    const terms = loadedGolden("g03-live", (yaml) => yaml.replace('value: "Example Bank SA"', 'value: "Information"'));
    const alerts = (result: AlertResult): Alerts => {
      if (result.kind !== "alerts") throw new Error("invalid");
      return result;
    };
    const clean = alerts(adapterRun(terms, [], day));
    const keys = clean.firings.map((firing) => firing.key);
    expect(keys).toEqual(["A8:stale:m1:2028-01-14", "A8:stale:m2:2028-01-14", "A8:stale:m3:2028-01-14", "A8:stale:m4:2028-01-14"]);
    expect(clean.firings.map((firing) => fieldsOf(firing).filter(([, text]) => text.includes("Information")).map(([name]) => name))).toEqual([["footer"], ["footer"], ["footer"], ["footer"]]);
    const first = keys[0] ?? "";

    /** The adapter's run with its firings changed in one run only: the first run, on the terms as they are, or the marker run. */
    type Side = "first" | "marker" | "both";
    const changing =
      (side: Side, change: (firings: Firing[]) => Firing[]): FirstRun =>
      (given, closes, asOf) => {
        const result = alerts(adapterRun(given, closes, asOf));
        const run = identifying(given).includes("Information") ? "first" : "marker";
        return side === "both" || side === run ? { ...result, firings: change(result.firings) } : result;
      };
    const faults = (build: FirstRun): string[] => {
      const result = alerts(build(terms, [], day));
      // Whatever the build did to the firings, each footer is the fixed one.
      expect(result.firings.every((firing) => firing.text.footer === FOOTER)).toBe(true);
      return honestyFaults(terms, [], day, result, build);
    };
    const dropped = (firings: Firing[]): Firing[] => firings.slice(1);
    const repeated = (firings: Firing[]): Firing[] => [...firings.slice(0, 1), ...firings];

    // The control: the same firings in another order pair as they did.
    expect(faults(changing("both", (firings) => firings))).toEqual([]);
    expect(faults(changing("first", (firings) => [...firings].reverse()))).toEqual([]);
    expect(faults(changing("marker", (firings) => [...firings].reverse()))).toEqual([]);
    // A firing one run lacks: named for the run that holds it, and no footer is a substitution.
    expect(alerts(changing("first", dropped)(terms, [], day)).firings.map((firing) => firing.key)).toEqual(keys.slice(1));
    expect(faults(changing("first", dropped))).toEqual([`unmatched ${first} in the marker run`]);
    expect(faults(changing("marker", dropped))).toEqual([`unmatched ${first}`]);
    // A firing a run repeats.
    expect(faults(changing("first", repeated))).toEqual([`duplicate ${first}`, `unmatched ${first}`]);
    expect(faults(changing("marker", repeated))).toEqual([`duplicate ${first} in the marker run`, `unmatched ${first} in the marker run`]);
    expect(faults(changing("both", repeated))).toEqual([`duplicate ${first}`, `duplicate ${first} in the marker run`]);
    // A repeated key has no one firing to be compared with: a copy that differs is a duplicate, and is judged no further.
    const differing = (firings: Firing[]): Firing[] => [...firings.slice(0, 1).map((firing) => ({ ...firing, text: { ...firing.text, title: "Information" } })), ...firings];
    expect(faults(changing("first", differing))).toEqual([`duplicate ${first}`, `unmatched ${first}`]);
    expect(faults(changing("both", differing))).toEqual([`duplicate ${first}`, `duplicate ${first} in the marker run`]);
    // The pairs that match one to one are still judged: a build that also copies the issuer into every title.
    for (const side of ["first", "marker"] as const) {
      const build: FirstRun = (given, closes, asOf) => changing(side, dropped)(given, closes, asOf);
      const leaking: FirstRun = (given, closes, asOf) => {
        const result = alerts(build(given, closes, asOf));
        return { ...result, firings: result.firings.map((firing) => ({ ...firing, text: { ...firing.text, title: `${firing.text.title} ${valueOf(given.issuer)}` } })) };
      };
      const unmatched = side === "first" ? `unmatched ${first} in the marker run` : `unmatched ${first}`;
      expect(faults(leaking), side).toEqual([unmatched, ...keys.slice(1).map((key) => `identifier ${key} title`)]);
    }
  });

  test("identifiers in the shapes the loader takes: every golden case holds with a CUSIP and an ISIN, and a build that copies either one is a fault", () => {
    // Both values are built here, so that no string in the shape of an identifier is written in
    // this file: eight characters and the one check digit the loader takes, then that CUSIP inside
    // an ISIN. Neither is a real security's.
    const stem = ["KEEL", "X".repeat(4)].join("");
    const isinOf = (cusip: string): string => ["ZZ", cusip, "0"].join("");
    const identified = (id: string, cusip: string): { terms: Terms; warnings: string[] } => {
      const term = (name: string, value: string): string[] => [`  ${name}:`, `    value: "${value}"`, "    status: primary", '    source: "supplement"'];
      const block = ["identifiers:", ...term("cusip", cusip), ...term("isin", isinOf(cusip)), "issuer:"].join("\n");
      const loaded = loadTerms(readGolden(id).yaml.replace(/^issuer:/m, block), "terms.yaml");
      if (!loaded.ok) throw new Error(`${id}: the terms with identifiers did not load`);
      return { terms: loaded.terms, warnings: loaded.warnings.map((warning) => warning.code) };
    };
    const digits = [..."0123456789"].map((digit) => ({ digit, warnings: identified("g03-live", `${stem}${digit}`).warnings }));
    expect(digits.filter((tried) => tried.warnings.length > 0).map((tried) => tried.warnings)).toEqual(Array.from({ length: 9 }, () => ["cusip-check-digit"]));
    const cusip = `${stem}${digits.find((tried) => tried.warnings.length === 0)?.digit ?? ""}`;
    const isin = isinOf(cusip);
    expect(cusip).toMatch(/^[0-9A-Z]{9}$/);
    expect(isin).toMatch(/^[A-Z]{2}[0-9A-Z]{9}[0-9]$/);

    // Every golden case on its own date: the loader takes the identifiers, and they change no firing.
    let firings = 0;
    for (const id of goldenIds()) {
      const own = golden(id);
      const { terms, warnings } = identified(id, cusip);
      expect(warnings, id).toEqual([]);
      expect(terms, id).toEqual({ ...own.terms, identifiers: { cusip: primary(cusip), isin: primary(isin) } });
      expect(identifying(terms).slice(-2), id).toEqual([cusip, isin]);
      const plain = adapterRun(own.terms, own.closes, own.asOf);
      const result = adapterRun(terms, own.closes, own.asOf);
      if (plain.kind !== "alerts" || result.kind !== "alerts") {
        expect(result, id).toEqual(plain);
        continue;
      }
      expect(honestyFaults(terms, own.closes, own.asOf, result), id).toEqual([]);
      expect(result.firings, id).toEqual(plain.firings);
      firings += result.firings.length;
    }
    expect(firings).toBe(11);

    // A build that copies an identifier into a field of every firing, as written or in lower case,
    // and one that copies only a value in the shape of an ISIN, as a check written for words would miss.
    const shaped: FirstRun = (given, closes, asOf) => {
      const result = adapterRun(given, closes, asOf);
      const found = identifying(given).find((value) => /^[A-Z]{2}[0-9A-Z]{9}[0-9]$/.test(value));
      if (result.kind !== "alerts" || found === undefined) return result;
      return { ...result, firings: result.firings.map((firing) => ({ ...firing, text: { ...firing.text, detail: `${firing.text.detail} ${found}` } })) };
    };
    const BUILDS: Array<[field: keyof Firing["text"], build: FirstRun, written: string]> = [
      ["title", substituting("title", (given) => valueOf(given.identifiers?.cusip)), cusip],
      ["notMeaning", substituting("notMeaning", (given) => valueOf(given.identifiers?.cusip).toLowerCase()), cusip.toLowerCase()],
      ["detail", substituting("detail", (given) => valueOf(given.identifiers?.isin)), isin],
      ["happened", substituting("happened", (given) => valueOf(given.identifiers?.isin).toLowerCase()), isin.toLowerCase()],
      ["detail", shaped, isin],
    ];
    // Four stale rows with no closes, and a call with its amount in detail.
    const g02 = golden("g02-called-second");
    const RUNS: Array<[id: string, closes: Close[], asOf: string, keys: string[]]> = [
      ["g03-live", [], golden("g03-live").asOf, ["A8:stale:m1:2028-01-14", "A8:stale:m2:2028-01-14", "A8:stale:m3:2028-01-14", "A8:stale:m4:2028-01-14"]],
      ["g02-called-second", g02.closes.filter((close) => close.date <= "2026-12-01"), "2026-12-01", ["A4:2026-12-01"]],
    ];
    for (const [id, closes, asOf, keys] of RUNS) {
      const { terms } = identified(id, cusip);
      const clean = adapterRun(terms, closes, asOf);
      if (clean.kind !== "alerts") throw new Error("invalid");
      expect(clean.firings.map((firing) => firing.key), id).toEqual(keys);
      expect(honestyFaults(terms, closes, asOf, clean), id).toEqual([]);
      for (const [field, build, written] of BUILDS) {
        const faulty = build(terms, closes, asOf);
        if (faulty.kind !== "alerts") throw new Error("invalid");
        expect(faulty.firings.map((firing) => firing.text[field]), `${id} ${field}`).toEqual(clean.firings.map((firing) => `${firing.text[field]} ${written}`));
        expect(honestyFaults(terms, closes, asOf, faulty, build), `${id} ${field}`).toEqual(keys.map((key) => `identifier ${key} ${field}`));
      }
    }
  });

  test("the run checks can fail: a state that fires again, and a state another order of closes would not give", () => {
    const g03 = golden("g03-live");
    const view = alertView(g03.terms, g03.closes, "2028-01-21", cal);
    const clean = evaluateAlerts({ terms: g03.terms, view, closes: g03.closes, asOf: "2028-01-21" }, null, cal);
    if (clean.kind !== "alerts") throw new Error("invalid");
    expect(clean.state.a8.stale).toEqual(["m1", "m2", "m3", "m4"]);
    expect(runFaults(g03.terms, view, g03.closes, "2028-01-21", clean)).toEqual([]);
    // A state that forgot a stale member fires it again, and no shuffled run returns that state.
    const forgetful: Alerts = { ...clean, state: { ...clean.state, a8: { stale: ["m1", "m2", "m3"], missing: [] } } };
    expect(runFaults(g03.terms, view, g03.closes, "2028-01-21", forgetful)).toEqual([
      "again fired A8:stale:m4:2028-01-21",
      "again state",
      "shuffled closes",
      "shuffled candidates",
      "shuffled closes",
      "shuffled candidates",
    ]);
    expect(shuffles(g03.closes).map((closes) => closes.length)).toEqual([g03.closes.length, g03.closes.length]);
    expect(shuffles(g03.closes).map((closes) => JSON.stringify(closes) === JSON.stringify(g03.closes))).toEqual([false, false]);
  });

  test("the golden runs are every golden input on its own date and the cases that fire, and one is outside the calendar", () => {
    const runs = goldenRuns();
    expect(runs.slice(0, goldenIds().length).map((run) => run.name)).toEqual(goldenIds().map((id) => `${id} on its own date`));
    expect(goldenIds()).toHaveLength(13);
    expect(runs).toHaveLength(13 + 14);
    expect(runs.filter((run) => run.result.kind !== "alerts").map((run) => [run.name, run.result.kind === "invalid" ? run.result.reasons : null])).toEqual([
      ["g13-year-10000-slot on its own date", [{ code: "outside-calendar", date: "9999-11-30" }]],
    ]);
  });

  test("the golden runs reach every rule, at each severity these terms give it, so no check below is empty", () => {
    const reached = new Set<string>();
    for (const run of goldenRuns()) {
      if (run.result.kind !== "alerts") continue;
      for (const firing of run.result.firings) reached.add(`${firing.key.split(":").slice(0, firing.rule === "A8" ? 2 : 1).join(":")} ${firing.severity}`);
    }
    expect([...reached].sort()).toEqual([
      "A1 info",
      "A1 notice",
      "A10 info",
      "A3 high",
      "A3 info",
      "A3 notice",
      "A4 high",
      "A8:missing critical",
      "A8:stale notice",
      "A9 notice",
    ]);
  });

  test("every golden run: no copy word, no amount outside detail, no long digit run, no issuer, and every key, thread and state entry parses", () => {
    let firings = 0;
    for (const run of goldenRuns()) {
      if (run.result.kind !== "alerts") continue;
      expect(honestyFaults(run.terms, run.closes, run.asOf, run.result), run.name).toEqual([]);
      firings += run.result.firings.length;
    }
    expect(firings).toBe(50);
  });

  test("every golden run: the same input again gives no firing and the same state, and shuffled closes and candidates change nothing", () => {
    let withConflict = 0;
    for (const run of goldenRuns()) {
      if (run.result.kind !== "alerts") continue;
      expect(runFaults(run.terms, run.view, run.closes, run.asOf, fired(run)), run.name).toEqual([]);
      if (JSON.stringify(reversedCandidates(run.terms)) !== JSON.stringify(run.terms)) withConflict += 1;
    }
    expect(withConflict).toBe(2);
  });
});
