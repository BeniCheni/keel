import { expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { addDays, formatIso, parseIso } from "../schedule/civil.ts";
import type { ExchangeCalendar } from "../schedule/types.ts";
import type { ConflictTerm, Term, Terms, UnknownTerm } from "../terms/types.ts";
import { isTradingDay } from "./trading.ts";
import type { AlertInput, AlertResult, AlertState, Firing, NextView, NoteView, Ratio, RowView } from "./types.ts";

// The builders the alerts tests share. They live in a test file, beside the types they build, so the
// package's sources stay the four the slice names. Everything here is synthetic.

export const calendar: ExchangeCalendar = nyseRulesCalendar();

export function primary<T>(value: T): Term<T> {
  return { value, status: "primary", source: "supplement" };
}

export function documented<T>(value: T): Term<T> {
  return { value, status: "document", source: "sheet" };
}

export function estimated<T>(value: T): Term<T> {
  return { value, status: "estimate", rule: "built in a test" };
}

export function unknownTerm(): UnknownTerm {
  return { value: null, status: "unknown" };
}

export function conflict<T>(...values: T[]): ConflictTerm<T> {
  return { status: "conflict", candidates: values.map((value) => ({ value, status: "document", source: "sheet" })) };
}

export interface TermsOptions {
  id?: string;
  members?: string[];
  maturity?: string;
  firstCall?: string;
  finalValuation?: string | null;
  /** Listed observation dates, each `primary`; `null` leaves the schedule out, so it is estimated. */
  schedule?: string[] | null;
  /** The barrier level in basis points of the initial level. */
  barrier?: number;
}

/**
 * Terms with every term `primary`, `barrier.observation` `final` and a listed schedule, as the
 * spec's frozen cases start from. A case changes what it names on the returned object.
 */
export function buildTerms(options: TermsOptions = {}): Terms {
  const members = options.members ?? ["TSTA", "TSTB"];
  const schedule = options.schedule === undefined ? ["2026-12-01", "2027-06-01", "2027-12-01"] : options.schedule;
  const terms: Terms = {
    schema: "mln-terms/0.2",
    id: options.id ?? "note-under-test",
    category: "mln",
    structure: "autocall-snowball-worst-of",
    issuer: primary("Synthetic Issuer"),
    dates: {
      trade: primary("2026-06-01"),
      settlement: primary("2026-06-04"),
      maturity: primary(options.maturity ?? "2030-06-28"),
      first_call_observation: primary(options.firstCall ?? schedule?.[0] ?? "2026-12-01"),
    },
    underlyings: {
      basket: "worst_of",
      members: members.map((ticker) => ({ ticker, initial: primary("100") })),
      performance_rounding: primary("half-up-4dp"),
    },
    call: { level: primary(10000), non_call_months: primary(6), frequency: primary("quarterly") },
    premium: { rate_per_year: primary(1000), accrual: primary("simple") },
    barrier: { level: primary(options.barrier ?? 6000), observation: primary("final"), below_barrier: primary("one-for-one-worst") },
    economics: { issue_price: primary(10000) },
    sources: { supplement: { kind: "primary", file: "sources/supplement.pdf" }, sheet: { kind: "document", file: "sources/sheet.pdf" } },
  };
  if (options.finalValuation !== null) terms.dates.final_valuation = primary(options.finalValuation ?? "2030-06-25");
  if (schedule !== null) terms.dates.observation_schedule = schedule.map((date) => primary(date));
  return terms;
}

export interface Close {
  ticker: string;
  date: string;
}

function mustParse(date: string): { year: number; month: number; day: number } {
  const civil = parseIso(date);
  if (civil === null) throw new Error(`not a date: ${date}`);
  return civil;
}

export function shift(date: string, days: number): string {
  return formatIso(addDays(mustParse(date), days));
}

/** A close for each ticker on every trading day of the two weeks up to `through`, inclusive. */
export function closesThrough(tickers: readonly string[], through: string): Close[] {
  const closes: Close[] = [];
  for (let back = 14; back >= 0; back -= 1) {
    const date = shift(through, -back);
    if (isTradingDay(date, calendar) !== true) continue;
    for (const ticker of tickers) closes.push({ ticker, date });
  }
  return closes;
}

export function without(closes: readonly Close[], ticker: string, date: string): Close[] {
  return closes.filter((close) => !(close.ticker === ticker && close.date === date));
}

export interface ViewOptions {
  /** The worst member's ratio in `metrics`; `null` makes the metrics unavailable. */
  worst?: Ratio | null;
  barrier?: Ratio;
  ticker?: string;
  metricsDate?: string;
  metricsUnverified?: string[];
  metricsReasons?: unknown[];
  status?: "live" | "called" | "final-fixed" | "matured" | "unknown";
  rows?: RowView[];
  next?: NextView | null;
}

/** A view shaped as the adapter returns it, with an `evaluated` evaluation. */
export function buildView(asOf: string, options: ViewOptions = {}): NoteView {
  const worst = options.worst === undefined ? "4/5" : options.worst;
  return {
    asOf,
    evaluation: {
      kind: "evaluated",
      status: options.status ?? "live",
      rows: options.rows ?? [],
      next: options.next === undefined ? null : options.next,
    },
    metrics:
      worst === null
        ? { kind: "unavailable", reasons: options.metricsReasons ?? [{ code: "close-missing" }] }
        : {
            kind: "metrics",
            date: options.metricsDate ?? asOf,
            worst: { ticker: options.ticker ?? "TSTA", ratio: worst },
            barrier: options.barrier ?? "3/5",
            unverified: options.metricsUnverified ?? [],
          },
  };
}

export function notCalled(scheduleIndex: number, date: string, ratio: Ratio = "9/10", ticker = "TSTA"): RowView {
  return { kind: "call", scheduleIndex, date, outcome: "not-called", worst: { ticker, ratio }, payoutCents: null };
}

export function called(scheduleIndex: number, date: string, payoutCents: number | null, ratio: Ratio = "101/100", ticker = "TSTA"): RowView {
  return { kind: "call", scheduleIndex, date, outcome: "called", worst: { ticker, ratio }, payoutCents };
}

export function closeMissing(scheduleIndex: number, date: string): RowView {
  return { kind: "call", scheduleIndex, date, outcome: "unknown", worst: null, payoutCents: null };
}

export function inputOf(terms: Terms, view: NoteView, closes: readonly Close[]): AlertInput {
  return { terms, view, closes, asOf: view.asOf };
}

export type Alerts = Extract<AlertResult, { kind: "alerts" }>;

export function alertsOf(result: AlertResult): Alerts {
  if (result.kind !== "alerts") throw new Error(`invalid: ${JSON.stringify(result.reasons)}`);
  return result;
}

export function firingsOf(result: Alerts, ...rules: string[]): Firing[] {
  return result.firings.filter((firing) => rules.includes(firing.rule));
}

/** A firing's rule, key, thread and severity on one line, for comparing lists of firings. */
export function brief(firings: readonly Firing[]): string[] {
  return firings.map((firing) => `${firing.rule} ${firing.key} ${firing.thread} ${firing.severity}`);
}

/** The listed schedule as a state remembers it: each entry's value, or nothing for an entry without one. */
export function listedValues(terms: Terms): string[][] | null {
  const list = terms.dates.observation_schedule;
  if (list === undefined) return null;
  return list.map((item) => {
    if (item.status === "conflict") return item.candidates.map((candidate) => String(candidate.value)).sort();
    return item.status === "unknown" ? [] : [String(item.value)];
  });
}

/** The state a first run would start from, for tests that pass a prior state in. */
export function stateOf(terms: Terms, asOf: string, changes: Partial<AlertState> = {}): AlertState {
  return {
    version: 1,
    note: terms.id,
    calendar: calendar.id,
    asOf,
    members: terms.underlyings.members.map((member) => member.ticker),
    a1: { band: "none", lastFired: null },
    a3: [],
    a4: [],
    a8: { stale: [], missing: [] },
    a9: { lastNotice: null, high30: false, high7: false, snooze: null },
    a10: { fired: 0, conflicts: [], schedule: listedValues(terms) },
    ...changes,
  };
}

function statuses(value: unknown, found: string[]): string[] {
  if (Array.isArray(value)) {
    for (const item of value) statuses(item, found);
  } else if (typeof value === "object" && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      if (key === "status" && typeof item === "string") found.push(item);
      else if (key !== "sources") statuses(item, found);
    }
  }
  return found;
}

test("built terms have every term primary, a final-only barrier and a listed schedule", () => {
  const terms = buildTerms();
  const found = statuses(terms, []);
  expect(found.length).toBe(21);
  expect(new Set(found)).toEqual(new Set(["primary"]));
  expect(terms.barrier.observation.status === "primary" && terms.barrier.observation.value).toBe("final");
  expect(terms.dates.observation_schedule?.length).toBe(3);
  expect(buildTerms({ schedule: null }).dates.observation_schedule).toBeUndefined();
  expect(buildTerms({ finalValuation: null }).dates.final_valuation).toBeUndefined();
});

test("built closes cover each trading day up to the day asked, and no other day", () => {
  const closes = closesThrough(["TSTA"], "2027-01-19");
  const dates = closes.map((close) => close.date);
  expect(dates[dates.length - 1]).toBe("2027-01-19");
  // 2027-01-18 is a closure, 2027-01-16 and 2027-01-17 a weekend.
  expect(dates).toEqual(expect.arrayContaining(["2027-01-14", "2027-01-15"]));
  expect(dates).not.toEqual(expect.arrayContaining(["2027-01-16"]));
  expect(dates).not.toEqual(expect.arrayContaining(["2027-01-17"]));
  expect(dates).not.toEqual(expect.arrayContaining(["2027-01-18"]));
  expect(without(closes, "TSTA", "2027-01-19").map((close) => close.date)).not.toEqual(expect.arrayContaining(["2027-01-19"]));
});
