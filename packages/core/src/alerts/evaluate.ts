import { addDays, addMonths, compareCivil, formatIso, parseIso, type Civil } from "../schedule/civil.ts";
import { observationSchedule } from "../schedule/schedule.ts";
import type { ExchangeCalendar } from "../schedule/types.ts";
import type { Term, Terms } from "../terms/types.ts";
import {
  compareToMultiple,
  formatAlert,
  memberLabel,
  observationName,
  parseRatio,
  type Fraction,
  type TextInput,
} from "./text.ts";
import { inWindow, isTradingDay, tradingDaysAfter } from "./trading.ts";
import type {
  AlertInput,
  AlertResult,
  AlertState,
  Band,
  Firing,
  InvalidReason,
  NextView,
  NoteView,
  RowView,
  Rule,
  Severity,
  SkipReason,
  SuppressReason,
} from "./types.ts";

type AnyTerm = Term<string> | Term<number>;

function byCodeUnit(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function sortedUnique(values: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const value of values) seen.add(value);
  return [...seen].sort(byCodeUnit);
}

function sameList(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** True when `test` holds for every slot of `list`, an empty slot included: `every` skips those. */
function everySlot(list: readonly unknown[], test: (item: unknown) => boolean): boolean {
  for (let index = 0; index < list.length; index += 1) {
    if (!test(list[index])) return false;
  }
  return true;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && everySlot(value, (item) => typeof item === "string");
}

/** Strictly ascending by code unit, so sorted with no duplicate. */
function ascending(values: readonly string[]): boolean {
  for (let index = 1; index < values.length; index += 1) {
    const before = values[index - 1];
    const here = values[index];
    if (before === undefined || here === undefined || !(before < here)) return false;
  }
  return true;
}

function onOrBefore(left: Civil, right: Civil): boolean {
  return compareCivil(left, right) <= 0;
}

// ---------------------------------------------------------------------------------------------
// Terms
// ---------------------------------------------------------------------------------------------

const EVIDENCED = new Set(["primary", "document", "advisor", "user"]);

function isPrimary(term: AnyTerm | undefined): boolean {
  return term !== undefined && term.status === "primary";
}

/** A term's value when it has one that is a real ISO day. */
function realDay(term: Term<string> | undefined): { text: string; civil: Civil } | null {
  if (term === undefined || term.status === "unknown" || term.status === "conflict") return null;
  if (typeof term.value !== "string") return null;
  const civil = parseIso(term.value);
  return civil === null ? null : { text: term.value, civil };
}

interface OwnTerm {
  path: string;
  status: string;
}

/** The own term of an observation day: the term its day comes from, and that term's status. */
function ownTerm(terms: Terms, kind: "call" | "final" | "observation" | "maturity", scheduleIndex: number | null): OwnTerm {
  if (kind === "final") {
    const term = terms.dates.final_valuation;
    return { path: "dates.final_valuation", status: term === undefined ? "unknown" : term.status };
  }
  if (scheduleIndex === null) return { path: "dates.observation_schedule", status: "unknown" };
  const list = terms.dates.observation_schedule;
  if (list !== undefined) {
    const item = list[scheduleIndex];
    return {
      path: `dates.observation_schedule[${String(scheduleIndex)}]`,
      status: item === undefined ? "unknown" : item.status,
    };
  }
  if (scheduleIndex === 0) {
    return { path: "dates.first_call_observation", status: terms.dates.first_call_observation.status };
  }
  // A generated day of an estimated schedule.
  return { path: "dates.observation_schedule", status: "estimate" };
}

/**
 * The unverified inputs of the observation at `rows[at]`: its day's own term, the own term of each
 * earlier row's day, each member's initial level, the rounding rule and the call level, and for a
 * final row the barrier level and what happens below it.
 */
function observationUnverified(terms: Terms, rows: readonly RowView[], at: number): string[] {
  const paths: string[] = [];
  for (let index = 0; index <= at; index += 1) {
    const row = rows[index];
    if (row === undefined) continue;
    const own = ownTerm(terms, row.kind, row.scheduleIndex);
    if (own.status !== "primary") paths.push(own.path);
  }
  terms.underlyings.members.forEach((member, index) => {
    if (!isPrimary(member.initial)) paths.push(`underlyings.members[${String(index)}].initial`);
  });
  if (!isPrimary(terms.underlyings.performance_rounding)) paths.push("underlyings.performance_rounding");
  if (!isPrimary(terms.call.level)) paths.push("call.level");
  const row = rows[at];
  if (row !== undefined && row.kind === "final") {
    if (!isPrimary(terms.barrier.level)) paths.push("barrier.level");
    if (!isPrimary(terms.barrier.below_barrier)) paths.push("barrier.below_barrier");
  }
  return sortedUnique(paths);
}

/** The inputs of a call's expected payout that are not primary. */
function payoutUnverified(terms: Terms): string[] {
  const paths: string[] = [];
  if (!isPrimary(terms.premium.rate_per_year)) paths.push("premium.rate_per_year");
  if (!isPrimary(terms.premium.accrual)) paths.push("premium.accrual");
  if (!isPrimary(terms.call.non_call_months)) paths.push("call.non_call_months");
  if (!isPrimary(terms.call.frequency)) paths.push("call.frequency");
  return sortedUnique(paths);
}

/** The critical terms that are not primary. An estimated schedule is unverified as a whole. */
function criticalUnverified(terms: Terms): string[] {
  const paths: string[] = [];
  terms.underlyings.members.forEach((member, index) => {
    if (!isPrimary(member.initial)) paths.push(`underlyings.members[${String(index)}].initial`);
  });
  if (!isPrimary(terms.dates.maturity)) paths.push("dates.maturity");
  if (!isPrimary(terms.dates.first_call_observation)) paths.push("dates.first_call_observation");
  const finalValuation = terms.dates.final_valuation;
  if (finalValuation !== undefined && !isPrimary(finalValuation)) paths.push("dates.final_valuation");
  if (!isPrimary(terms.call.frequency)) paths.push("call.frequency");
  const list = terms.dates.observation_schedule;
  const listVerified = list !== undefined && list.length > 0 && list.every((item) => item.status === "primary");
  if (!listVerified) paths.push("dates.observation_schedule");
  if (!isPrimary(terms.call.level)) paths.push("call.level");
  if (!isPrimary(terms.barrier.observation)) paths.push("barrier.observation");
  if (!isPrimary(terms.barrier.below_barrier)) paths.push("barrier.below_barrier");
  return sortedUnique(paths);
}

/** The values a ticker must not equal before it is printed: the issuer's and the identifiers'. */
function screenedValues(terms: Terms): string[] {
  const values: string[] = [];
  const add = (term: Term<string> | undefined): void => {
    if (term === undefined || term.status === "unknown") return;
    if (term.status === "conflict") {
      for (const candidate of term.candidates) {
        if (typeof candidate.value === "string") values.push(candidate.value);
      }
      return;
    }
    if (typeof term.value === "string") values.push(term.value);
  };
  add(terms.issuer);
  if (terms.identifiers !== undefined) {
    add(terms.identifiers.cusip);
    add(terms.identifiers.isin);
  }
  return values;
}

// ---------------------------------------------------------------------------------------------
// The prior state's shape
// ---------------------------------------------------------------------------------------------

const TOKEN = /^m([1-9][0-9]*)$/;
const A3_KEY = /^([0-9]{4}-[0-9]{2}-[0-9]{2}):(t5|t1|result)$/;
const MISSING_KEY = /^([0-9]{4}-[0-9]{2}-[0-9]{2}):(m[1-9][0-9]*)$/;
const MEMBER_FACT = /^underlyings\.members\.(m[1-9][0-9]*)\.initial$/;
const LISTED_PATH = /^dates\.observation_schedule\[(0|[1-9][0-9]*)\]$/;

const PLAIN_PATHS = new Set([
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

const BANDS: readonly Band[] = ["none", "watch", "elevated", "below"];

function isBand(value: unknown): value is Band {
  return value === "none" || value === "watch" || value === "elevated" || value === "below";
}

/** A token "m<k>" with k from 1 to `count`, written without leading zeros. */
function tokenWithin(token: string, count: number): boolean {
  const match = TOKEN.exec(token);
  if (match === null) return false;
  const digits = match[1];
  if (digits === undefined || digits.length > 15) return false;
  return Number(digits) <= count;
}

/** A listed entry's index, when the path names one. */
function listedIndex(path: string): number | null {
  const match = LISTED_PATH.exec(path);
  if (match === null) return null;
  const digits = match[1];
  if (digits === undefined || digits.length > 15) return Infinity;
  return Number(digits);
}

function factPathValid(path: string, memberCount: number): boolean {
  if (PLAIN_PATHS.has(path)) return true;
  if (LISTED_PATH.test(path)) return true;
  const member = MEMBER_FACT.exec(path);
  if (member === null) return false;
  const token = member[1];
  return token !== undefined && tokenWithin(token, memberCount);
}

/**
 * The fields of a prior state that break its shape, in code-unit order. `runDay` is the run's day,
 * or `null` when it is not a real day, which skips the snooze's bound on it.
 */
function stateFieldErrors(prior: AlertState, runDay: Civil | null): string[] {
  const bad = new Set<string>();
  const state: Record<string, unknown> = isRecord(prior) ? prior : {};
  if (state.version !== 1) bad.add("version");

  const stateDay = typeof state.asOf === "string" ? parseIso(state.asOf) : null;
  if (stateDay === null) bad.add("asOf");
  /** A real day, on or before the state's own day when that day is known. */
  const dated = (value: unknown): boolean => {
    if (typeof value !== "string") return false;
    const civil = parseIso(value);
    if (civil === null) return false;
    return stateDay === null || onOrBefore(civil, stateDay);
  };

  let memberCount = 0;
  if (isStringList(state.members) && state.members.every((ticker) => ticker !== "") && new Set(state.members).size === state.members.length) {
    memberCount = state.members.length;
  } else {
    bad.add("members");
  }

  const a1 = isRecord(state.a1) ? state.a1 : {};
  if (!isBand(a1.band)) bad.add("a1.band");
  const lastFired = a1.lastFired;
  if (lastFired !== null) {
    const ok = isRecord(lastFired) && isBand(lastFired.band) && lastFired.band !== "none" && dated(lastFired.date);
    if (!ok) bad.add("a1.lastFired");
  }

  if (isStringList(state.a3) && ascending(state.a3)) {
    for (const key of state.a3) {
      const match = A3_KEY.exec(key);
      // A reminder names a day still ahead. A result is of a day that has come, so it is held to
      // the state's own day: one dated after it would stand in for a result not yet delivered.
      const real = match !== null && parseIso(match[1] ?? "") !== null;
      const held = match !== null && (match[2] !== "result" || dated(match[1]));
      if (!(real && held)) bad.add("a3");
    }
  } else {
    bad.add("a3");
  }

  if (!(isStringList(state.a4) && ascending(state.a4) && state.a4.every((day) => dated(day)))) bad.add("a4");

  const a8 = isRecord(state.a8) ? state.a8 : {};
  if (!(isStringList(a8.stale) && ascending(a8.stale) && a8.stale.every((token) => tokenWithin(token, memberCount)))) {
    bad.add("a8.stale");
  }
  if (isStringList(a8.missing) && ascending(a8.missing)) {
    for (const key of a8.missing) {
      const match = MISSING_KEY.exec(key);
      // A missing close is of an observation day that has come, so its day is held to the state's own.
      if (match === null || !dated(match[1]) || !tokenWithin(match[2] ?? "", memberCount)) {
        bad.add("a8.missing");
      }
    }
  } else {
    bad.add("a8.missing");
  }

  const a9 = isRecord(state.a9) ? state.a9 : {};
  if (!(a9.lastNotice === null || dated(a9.lastNotice))) bad.add("a9.lastNotice");
  if (typeof a9.high30 !== "boolean") bad.add("a9.high30");
  if (typeof a9.high7 !== "boolean" || (a9.high7 && a9.high30 !== true)) bad.add("a9.high7");
  if (a9.snooze !== null) {
    const snooze = isRecord(a9.snooze) ? a9.snooze : {};
    const setOn = typeof snooze.setOn === "string" ? parseIso(snooze.setOn) : null;
    const until = typeof snooze.until === "string" ? parseIso(snooze.until) : null;
    const ordered = setOn !== null && until !== null && onOrBefore(setOn, until);
    const beforeRun = setOn !== null && (runDay === null || onOrBefore(setOn, runDay));
    if (!(ordered && beforeRun)) bad.add("a9.snooze");
  }

  const a10 = isRecord(state.a10) ? state.a10 : {};
  let scheduleLength: number | null = null;
  if (a10.schedule !== null) {
    const lists = a10.schedule;
    if (Array.isArray(lists) && everySlot(lists, (entry) => isStringList(entry) && ascending(entry))) {
      scheduleLength = lists.length;
    } else {
      bad.add("a10.schedule");
      scheduleLength = Infinity;
    }
  }
  let conflictCount = 0;
  if (Array.isArray(a10.conflicts)) {
    conflictCount = a10.conflicts.length;
    const paths: string[] = [];
    for (const entry of a10.conflicts as unknown[]) {
      if (!isRecord(entry) || typeof entry.path !== "string") {
        bad.add("a10.conflicts");
        continue;
      }
      paths.push(entry.path);
      const candidates = entry.candidates;
      const candidatesOk = isStringList(candidates) && candidates.length > 0 && ascending(candidates);
      const severityOk = entry.severity === "info" || entry.severity === "high";
      if (!candidatesOk || !severityOk || !factPathValid(entry.path, memberCount)) bad.add("a10.conflicts");
      const index = listedIndex(entry.path);
      if (index !== null && (scheduleLength === null || index >= scheduleLength)) bad.add("a10.conflicts");
    }
    if (!ascending(paths)) bad.add("a10.conflicts");
  } else {
    bad.add("a10.conflicts");
  }
  const fired = a10.fired;
  if (!(typeof fired === "number" && Number.isSafeInteger(fired) && fired >= 0 && fired >= conflictCount)) {
    bad.add("a10.fired");
  }

  return [...bad].sort(byCodeUnit);
}

/** Every failing reason, in the order the spec lists them. An empty list means the inputs stand. */
function invalidReasons(input: AlertInput, prior: AlertState | null, calendar: ExchangeCalendar): InvalidReason[] {
  const reasons: InvalidReason[] = [];
  const runDay = parseIso(input.asOf);
  if (runDay === null) {
    reasons.push({ code: "as-of-invalid" });
  } else {
    if (runDay.year < calendar.fromYear || runDay.year > calendar.toYear) {
      reasons.push({ code: "outside-calendar", date: input.asOf });
    }
    if (input.view.asOf !== input.asOf) reasons.push({ code: "view-as-of-mismatch" });
  }
  if (prior === null) return reasons;
  const state: Record<string, unknown> = isRecord(prior) ? prior : {};
  if (state.note !== input.terms.id) reasons.push({ code: "state-other-note" });
  if (state.calendar !== calendar.id) reasons.push({ code: "state-other-calendar" });
  if (runDay !== null && typeof state.asOf === "string") {
    const stateDay = parseIso(state.asOf);
    if (stateDay !== null && compareCivil(runDay, stateDay) < 0) {
      reasons.push({ code: "as-of-before-state", stateAsOf: state.asOf });
    }
  }
  for (const field of stateFieldErrors(prior, runDay)) reasons.push({ code: "state-invalid", field });
  return reasons;
}

// ---------------------------------------------------------------------------------------------
// One run
// ---------------------------------------------------------------------------------------------

interface Run {
  terms: Terms;
  view: NoteView;
  closes: readonly { ticker: string; date: string }[];
  asOf: string;
  day: Civil;
  calendar: ExchangeCalendar;
  prior: AlertState;
  tradingDay: boolean;
  /** Ticker to its token "m<k>". */
  tokens: Map<string, string>;
  /** Ticker to the text that stands for it: itself when safe, "underlying <i>" otherwise. */
  label: (ticker: string) => string;
  firings: Firing[];
  suppressed: { rule: Rule; key: string; reason: SuppressReason }[];
  skipped: { rule: Rule; reason: SkipReason }[];
}

function fire(run: Run, rule: Rule, key: string, thread: string, severity: Severity, input: TextInput): void {
  run.firings.push({ rule, key, thread, severity, text: formatAlert(input) });
}

function emptyState(note: string, calendar: string, asOf: string): AlertState {
  return {
    version: 1,
    note,
    calendar,
    asOf,
    members: [],
    a1: { band: "none", lastFired: null },
    a3: [],
    a4: [],
    a8: { stale: [], missing: [] },
    a9: { lastNotice: null, high30: false, high7: false, snooze: null },
    a10: { fired: 0, conflicts: [], schedule: null },
  };
}

/** The evaluation's status when it has one. */
function statusOf(view: NoteView): "live" | "called" | "final-fixed" | "matured" | "unknown" | null {
  return view.evaluation.kind === "evaluated" ? view.evaluation.status : null;
}

function noteEnded(view: NoteView): boolean {
  const status = statusOf(view);
  return status === "called" || status === "final-fixed" || status === "matured";
}

/** Skips a rule that needs an evaluation, with the reason. True when the rule may run. */
function needsEvaluation(run: Run, rule: Rule): boolean {
  if (!run.tradingDay) {
    run.skipped.push({ rule, reason: "not-a-trading-day" });
    return false;
  }
  if (run.view.evaluation.kind === "unavailable") {
    run.skipped.push({ rule, reason: "evaluation-unavailable" });
    return false;
  }
  if (run.view.evaluation.kind === "unsupported") {
    run.skipped.push({ rule, reason: "evaluation-unsupported" });
    return false;
  }
  return true;
}

function reasonCode(reason: unknown): string | null {
  return isRecord(reason) && typeof reason.code === "string" ? reason.code : null;
}

/** Nothing but the closes keeps A1 from running. */
function onlyClosesPauseA1(view: NoteView): boolean {
  if (view.evaluation.kind === "unsupported") return false;
  if (view.metrics.kind === "metrics") return true;
  const reasons = view.metrics.reasons;
  if (reasons.length === 0) return false;
  return reasons.every((reason) => {
    const code = reasonCode(reason);
    return code === "no-close" || code === "close-missing";
  });
}

// ---------------------------------------------------------------------------------------------
// A8: stale data, and a missing close on an observation day
// ---------------------------------------------------------------------------------------------

/** The latest real day, on or before the run's, among a ticker's closes. */
function latestClose(run: Run, ticker: string): string | null {
  let latest: string | null = null;
  for (const close of run.closes) {
    if (close.ticker !== ticker) continue;
    const civil = parseIso(close.date);
    if (civil === null || compareCivil(civil, run.day) > 0) continue;
    if (latest === null || close.date > latest) latest = close.date;
  }
  return latest;
}

/** The observation days A8 checks for a close, sorted, each once. */
function observationDays(run: Run): string[] {
  const terms = run.terms;
  const first = realDay(terms.dates.first_call_observation);
  const final = realDay(terms.dates.final_valuation);
  const maturity = realDay(terms.dates.maturity);
  const days: string[] = [];

  const schedule = observationSchedule(terms, run.calendar);
  if (schedule.kind === "unavailable") {
    run.skipped.push({ rule: "A8", reason: "schedule-unavailable" });
  } else {
    const entries: { day: string; status: string }[] = [];
    if (schedule.kind === "estimated") {
      // Only the stated first day has a term of its own; a generated day is a planning day.
      for (const entry of schedule.entries) {
        if (entry.origin === "stated") entries.push({ day: entry.date, status: entry.status });
      }
    } else {
      for (const entry of schedule.entries) {
        if (entry.date !== null) entries.push({ day: entry.date, status: entry.term.status });
      }
    }
    for (const entry of entries) {
      if (!EVIDENCED.has(entry.status)) continue;
      const civil = parseIso(entry.day);
      if (civil === null) continue;
      if (first !== null && compareCivil(civil, first.civil) < 0) continue;
      if (final !== null && compareCivil(civil, final.civil) > 0) continue;
      if (maturity !== null && compareCivil(civil, maturity.civil) > 0) continue;
      days.push(entry.day);
    }
  }

  const finalTerm = terms.dates.final_valuation;
  if (final !== null && finalTerm !== undefined && EVIDENCED.has(finalTerm.status)) {
    const afterFirst = first === null || compareCivil(final.civil, first.civil) >= 0;
    const beforeMaturity = maturity === null || compareCivil(final.civil, maturity.civil) <= 0;
    if (afterFirst && beforeMaturity) days.push(final.text);
  }

  let kept = days;
  if (run.view.evaluation.kind === "evaluated" && run.view.evaluation.status === "called") {
    // The call ended the note: no day after the called row's is an observation day.
    let calledDay: Civil | null = null;
    for (const row of run.view.evaluation.rows) {
      if (row.outcome === "called") calledDay = parseIso(row.date);
    }
    if (calledDay !== null) {
      const limit = calledDay;
      kept = days.filter((day) => {
        const civil = parseIso(day);
        return civil !== null && compareCivil(civil, limit) <= 0;
      });
    }
  }
  return sortedUnique(kept);
}

function ruleA8(run: Run): { state: AlertState["a8"]; anyStale: boolean } {
  const prior = run.prior.a8;
  if (!run.tradingDay) {
    run.skipped.push({ rule: "A8", reason: "not-a-trading-day" });
    return { state: { stale: [...prior.stale], missing: [...prior.missing] }, anyStale: false };
  }

  // The stale check pauses the barrier alerts, and none follows a fixed payoff.
  const staleCheckRuns = !noteEnded(run.view);
  let stale: string[] = [...prior.stale];
  if (staleCheckRuns) {
    stale = [];
    for (const member of run.terms.underlyings.members) {
      const token = run.tokens.get(member.ticker);
      if (token === undefined || stale.includes(token)) continue;
      const latest = latestClose(run, member.ticker);
      const age = latest === null ? null : tradingDaysAfter(latest, run.asOf, run.calendar);
      const fresh = age !== null && age <= 3;
      if (fresh) continue;
      stale.push(token);
      if (prior.stale.includes(token)) continue;
      fire(run, "A8", `A8:stale:${token}:${run.asOf}`, `A8:stale:${token}`, "notice", {
        rule: "A8",
        part: "stale",
        ticker: run.label(member.ticker),
        latest,
        pausesBarrierAlerts: onlyClosesPauseA1(run.view),
      });
    }
  }

  const missing: string[] = [...prior.missing];
  for (const day of observationDays(run)) {
    if (!inWindow(day, run.asOf, run.calendar)) continue;
    for (const member of run.terms.underlyings.members) {
      const token = run.tokens.get(member.ticker);
      if (token === undefined) continue;
      // Only a close on the day itself counts: a later close does not stand in for it.
      const has = run.closes.some((close) => close.ticker === member.ticker && close.date === day);
      if (has) continue;
      const entry = `${day}:${token}`;
      if (missing.includes(entry)) continue;
      missing.push(entry);
      fire(run, "A8", `A8:missing:${day}:${token}`, `obs:${day}`, "critical", {
        rule: "A8",
        part: "missing",
        ticker: run.label(member.ticker),
        date: day,
      });
    }
  }

  return {
    state: { stale: sortedUnique(stale), missing: sortedUnique(missing) },
    anyStale: staleCheckRuns && stale.length > 0,
  };
}

// ---------------------------------------------------------------------------------------------
// A1: barrier proximity
// ---------------------------------------------------------------------------------------------

function rank(band: Band): number {
  return BANDS.indexOf(band);
}

/** The band a level falls in, with no memory: on a line counts as inside it, on the barrier is not Below. */
function rawBand(worst: Fraction, barrier: Fraction): Band {
  if (compareToMultiple(worst, barrier, 1, 1) < 0) return "below";
  if (compareToMultiple(worst, barrier, 11, 10) <= 0) return "elevated";
  if (compareToMultiple(worst, barrier, 5, 4) <= 0) return "watch";
  return "none";
}

/** Whether a level is strictly above a band's exit: its entry line plus a twentieth of the barrier. */
function aboveExit(band: Band, worst: Fraction, barrier: Fraction): boolean {
  if (band === "watch") return compareToMultiple(worst, barrier, 13, 10) > 0;
  if (band === "elevated") return compareToMultiple(worst, barrier, 23, 20) > 0;
  return compareToMultiple(worst, barrier, 21, 20) > 0;
}

/** The band after hysteresis: a fall takes the raw band, a rise leaves one band at a time. */
function nextBand(before: Band, worst: Fraction, barrier: Fraction): Band {
  const raw = rawBand(worst, barrier);
  if (rank(raw) >= rank(before)) return raw;
  let band = before;
  while (rank(band) > rank(raw) && aboveExit(band, worst, barrier)) {
    band = BANDS[rank(band) - 1] ?? "none";
  }
  return band;
}

function ruleA1(run: Run, anyStale: boolean): AlertState["a1"] {
  const prior = run.prior.a1;
  const carried: AlertState["a1"] = {
    band: prior.band,
    lastFired: prior.lastFired === null ? null : { band: prior.lastFired.band, date: prior.lastFired.date },
  };
  if (!run.tradingDay) {
    run.skipped.push({ rule: "A1", reason: "not-a-trading-day" });
    return carried;
  }
  const metrics = run.view.metrics;
  let skipped = false;
  if (metrics.kind !== "metrics") {
    run.skipped.push({ rule: "A1", reason: "metrics-unavailable" });
    skipped = true;
  }
  if (run.view.evaluation.kind === "unsupported") {
    run.skipped.push({ rule: "A1", reason: "evaluation-unsupported" });
    skipped = true;
  }
  if (noteEnded(run.view)) {
    run.skipped.push({ rule: "A1", reason: "note-ended" });
    skipped = true;
  }
  if (skipped || metrics.kind !== "metrics") return carried;
  if (anyStale) {
    // A stale run measures nothing: the band is left as it was.
    run.suppressed.push({ rule: "A1", key: "A1", reason: "stale" });
    return carried;
  }

  const worst = parseRatio(metrics.worst.ratio);
  const barrier = parseRatio(metrics.barrier);
  if (worst === null || barrier === null) throw new Error("metrics ratio is not a fraction");
  const band = nextBand(prior.band, worst, barrier);
  if (band === "none" || rank(band) <= rank(prior.band)) return { band, lastFired: carried.lastFired };

  const key = `A1:${band}:${run.asOf}`;
  if (prior.lastFired !== null && rank(prior.lastFired.band) >= rank(band)) {
    const since = tradingDaysAfter(prior.lastFired.date, run.asOf, run.calendar);
    if (since !== null && since < 5) {
      run.suppressed.push({ rule: "A1", key, reason: "no-repeat" });
      return { band, lastFired: carried.lastFired };
    }
  }

  const terms = run.terms;
  const unverified: string[] = [...metrics.unverified];
  if (!isPrimary(terms.dates.maturity)) unverified.push("dates.maturity");
  let statusUnknown = true;
  if (run.view.evaluation.kind === "evaluated") {
    statusUnknown = run.view.evaluation.status === "unknown";
    // A row's day decides whether the note is still live, so its own term is an input.
    for (const row of run.view.evaluation.rows) {
      const own = ownTerm(terms, row.kind, row.scheduleIndex);
      if (own.status !== "primary") unverified.push(own.path);
    }
  }
  const provisional = unverified.length > 0 || statusUnknown;
  let severity: Severity = "notice";
  const maturity = realDay(terms.dates.maturity);
  if (maturity !== null && compareCivil(run.day, addMonths(maturity.civil, -12)) >= 0) severity = "high";
  if (provisional) severity = "info";
  const observation = terms.barrier.observation;
  fire(run, "A1", key, "A1", severity, {
    rule: "A1",
    band,
    ticker: run.label(metrics.worst.ticker),
    ratio: metrics.worst.ratio,
    date: metrics.date,
    provisional,
    unverified: sortedUnique(unverified),
    barrierOnFinalOnly: observation.status === "primary" && observation.value === "final",
  });
  return { band, lastFired: { band, date: run.asOf } };
}

// ---------------------------------------------------------------------------------------------
// A3: observation reminders and result
// ---------------------------------------------------------------------------------------------

function isReminderEvent(next: NextView): next is NextView & { date: string; kind: "call" | "final" | "observation" } {
  return next.date !== null && (next.kind === "call" || next.kind === "final" || next.kind === "observation");
}

function ruleA3(run: Run): string[] {
  const fired: string[] = [...run.prior.a3];
  if (!needsEvaluation(run, "A3") || run.view.evaluation.kind !== "evaluated") return fired;
  const terms = run.terms;
  const rows = run.view.evaluation.rows;

  const next = run.view.evaluation.next;
  if (next !== null && isReminderEvent(next)) {
    const ahead = tradingDaysAfter(run.asOf, next.date, run.calendar);
    const part = ahead === null ? null : ahead === 1 ? "t1" : ahead >= 2 && ahead <= 5 ? "t5" : null;
    const entry = part === null ? "" : `${next.date}:${part}`;
    if (ahead !== null && part !== null && !fired.includes(entry)) {
      // The reminder rests on its own day's term and on every row's inputs: a row's day and the
      // terms that decided its outcome decide whether this next event exists.
      const unverified: string[] = [];
      const own = ownTerm(terms, next.kind, next.scheduleIndex);
      if (own.status !== "primary") unverified.push(own.path);
      for (let index = 0; index < rows.length; index += 1) unverified.push(...observationUnverified(terms, rows, index));
      const capped = unverified.length > 0;
      const severity: Severity = capped ? "info" : part === "t1" ? "high" : "notice";
      fired.push(entry);
      fire(run, "A3", `A3:${entry}`, `obs:${next.date}`, severity, {
        rule: "A3",
        part: "reminder",
        observation: observationName(next.kind, next.scheduleIndex),
        date: next.date,
        tradingDays: ahead,
        estimated: !next.evidenced,
        unverified: sortedUnique(unverified),
      });
    }
  }

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row === undefined || row.worst === null) continue;
    const outcome = row.outcome;
    if (outcome === "called" || outcome === "unknown") continue;
    if (!inWindow(row.date, run.asOf, run.calendar)) continue;
    const entry = `${row.date}:result`;
    if (fired.includes(entry)) continue;
    const unverified = observationUnverified(terms, rows, index);
    fired.push(entry);
    fire(run, "A3", `A3:${entry}`, `obs:${row.date}`, unverified.length > 0 ? "info" : "notice", {
      rule: "A3",
      part: "result",
      observation: observationName(row.kind, row.scheduleIndex),
      outcome,
      ticker: run.label(row.worst.ticker),
      ratio: row.worst.ratio,
      date: row.date,
      unverified,
    });
  }
  return sortedUnique(fired);
}

// ---------------------------------------------------------------------------------------------
// A4: call detected
// ---------------------------------------------------------------------------------------------

function ruleA4(run: Run): string[] {
  const fired: string[] = [...run.prior.a4];
  if (!needsEvaluation(run, "A4") || run.view.evaluation.kind !== "evaluated") return fired;
  const rows = run.view.evaluation.rows;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row === undefined || row.outcome !== "called") continue;
    if (!inWindow(row.date, run.asOf, run.calendar)) continue;
    if (fired.includes(row.date)) continue;
    // The engine names the worst member of every called row. A view without it is not the engine's.
    if (row.worst === null) throw new Error("called row has no worst member");
    fired.push(row.date);
    // Never capped: an unverified input changes the wording, and the payout's inputs only the amount's.
    fire(run, "A4", `A4:${row.date}`, `obs:${row.date}`, "high", {
      rule: "A4",
      date: row.date,
      ticker: run.label(row.worst.ticker),
      ratio: row.worst.ratio,
      unverified: observationUnverified(run.terms, rows, index),
      payoutCents: row.payoutCents,
      payoutUnverified: payoutUnverified(run.terms),
    });
  }
  return sortedUnique(fired);
}

// ---------------------------------------------------------------------------------------------
// A9: terms still unverified
// ---------------------------------------------------------------------------------------------

function ruleA9(run: Run): AlertState["a9"] {
  const prior = run.prior.a9;
  const snoozeBefore = prior.snooze === null ? null : { setOn: prior.snooze.setOn, until: prior.snooze.until };
  const status = statusOf(run.view);
  if (status === "called" || status === "matured") {
    run.skipped.push({ rule: "A9", reason: "note-ended" });
    return { lastNotice: prior.lastNotice, high30: prior.high30, high7: prior.high7, snooze: snoozeBefore };
  }
  const paths = criticalUnverified(run.terms);
  if (paths.length === 0) {
    // Verified: nothing fires and the snooze is cleared. The rest is kept, so a term that later
    // regresses gets no second escalation and no key repeats.
    return { lastNotice: prior.lastNotice, high30: prior.high30, high7: prior.high7, snooze: null };
  }

  // The snooze ends on the earlier of its own end and fourteen days after it was set.
  let snooze: { setOn: string; until: string } | null = null;
  if (snoozeBefore !== null) {
    const setOn = parseIso(snoozeBefore.setOn);
    const until = parseIso(snoozeBefore.until);
    if (setOn !== null && until !== null) {
      const cap = addDays(setOn, 14);
      const capped = compareCivil(until, cap) <= 0;
      const end = capped ? until : cap;
      if (compareCivil(end, run.day) >= 0) {
        snooze = { setOn: snoozeBefore.setOn, until: capped ? snoozeBefore.until : formatIso(cap) };
      }
    }
  }
  const snoozed = snooze !== null;

  let high30 = prior.high30;
  let high7 = prior.high7;
  let escalated = false;
  const first = realDay(run.terms.dates.first_call_observation);
  if (first !== null && compareCivil(first.civil, run.day) > 0) {
    const due7 = !high7 && compareCivil(run.day, addDays(first.civil, -7)) >= 0;
    const due30 = !high30 && compareCivil(run.day, addDays(first.civil, -30)) >= 0;
    if (due7 || due30) {
      // When both are due on one run, only the nearer one fires and both are marked.
      const part = due7 ? "t7" : "t30";
      if (due7) high7 = true;
      high30 = true;
      escalated = true;
      fire(run, "A9", `A9:${part}`, "A9", "high", {
        rule: "A9",
        part: "escalation",
        paths,
        firstObservation: first.text,
      });
    }
  }

  let lastNotice = prior.lastNotice;
  const last = lastNotice === null ? null : parseIso(lastNotice);
  const due = last === null || compareCivil(last, addDays(run.day, -7)) <= 0;
  if (due) {
    const key = `A9:weekly:${run.asOf}`;
    if (escalated) {
      run.suppressed.push({ rule: "A9", key, reason: "folded" });
      lastNotice = run.asOf;
    } else if (snoozed) {
      run.suppressed.push({ rule: "A9", key, reason: "snoozed" });
    } else {
      fire(run, "A9", key, "A9", "notice", { rule: "A9", part: "weekly", paths });
      lastNotice = run.asOf;
    }
  }
  return { lastNotice, high30, high7, snooze };
}

// ---------------------------------------------------------------------------------------------
// A10: conflict in the terms file
// ---------------------------------------------------------------------------------------------

interface Conflict {
  /** The term's path as the terms hold it now. */
  path: string;
  /** The path with a member's index replaced by its token. */
  fact: string;
  candidates: string[];
  severity: "info" | "high";
}

function candidateValues(term: AnyTerm): string[] {
  if (term.status !== "conflict") return [];
  const values: string[] = [];
  for (const candidate of term.candidates) values.push(String(candidate.value));
  return sortedUnique(values);
}

function conflictsIn(run: Run): Conflict[] {
  const terms = run.terms;
  const horizon = addDays(run.day, 60);
  const found: Conflict[] = [];
  const add = (path: string, fact: string, term: AnyTerm | undefined, dated: boolean): void => {
    if (term === undefined || term.status !== "conflict") return;
    const candidates = candidateValues(term);
    // High only for a day in conflict from the run's day to sixty days after it, inclusive.
    const near =
      dated &&
      candidates.some((candidate) => {
        const civil = parseIso(candidate);
        return civil !== null && compareCivil(civil, run.day) >= 0 && compareCivil(civil, horizon) <= 0;
      });
    found.push({ path, fact, candidates, severity: near ? "high" : "info" });
  };
  const plain = (path: string, term: AnyTerm | undefined, dated = false): void => add(path, path, term, dated);

  plain("issuer", terms.issuer);
  if (terms.identifiers !== undefined) {
    plain("identifiers.cusip", terms.identifiers.cusip);
    plain("identifiers.isin", terms.identifiers.isin);
  }
  plain("dates.trade", terms.dates.trade, true);
  plain("dates.settlement", terms.dates.settlement, true);
  plain("dates.maturity", terms.dates.maturity, true);
  plain("dates.first_call_observation", terms.dates.first_call_observation, true);
  plain("dates.final_valuation", terms.dates.final_valuation, true);
  const list = terms.dates.observation_schedule;
  if (list !== undefined) {
    list.forEach((item, index) => plain(`dates.observation_schedule[${String(index)}]`, item, true));
  }
  terms.underlyings.members.forEach((member, index) => {
    const token = run.tokens.get(member.ticker);
    if (token === undefined) return;
    add(`underlyings.members[${String(index)}].initial`, `underlyings.members.${token}.initial`, member.initial, false);
  });
  plain("underlyings.performance_rounding", terms.underlyings.performance_rounding);
  plain("call.level", terms.call.level);
  plain("call.non_call_months", terms.call.non_call_months);
  plain("call.frequency", terms.call.frequency);
  plain("premium.rate_per_year", terms.premium.rate_per_year);
  plain("premium.accrual", terms.premium.accrual);
  plain("barrier.level", terms.barrier.level);
  plain("barrier.observation", terms.barrier.observation);
  plain("barrier.below_barrier", terms.barrier.below_barrier);
  plain("economics.issue_price", terms.economics.issue_price);
  plain("economics.estimated_value", terms.economics.estimated_value);
  plain("economics.fees", terms.economics.fees);
  return found.sort((left, right) => byCodeUnit(left.fact, right.fact));
}

/**
 * The listed schedule as this run sees it, in the terms' order with equal entries kept: an entry
 * in conflict is its sorted candidates, an entry with a value is that value, any other is empty.
 */
function listedSnapshot(terms: Terms): string[][] | null {
  const list = terms.dates.observation_schedule;
  if (list === undefined) return null;
  return list.map((item) => {
    if (item.status === "conflict") return candidateValues(item);
    if (item.status === "unknown") return [];
    return [String(item.value)];
  });
}

function sameSnapshot(left: string[][] | null, right: string[][] | null): boolean {
  if (left === null || right === null) return left === right;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (!sameList(left[index] ?? [], right[index] ?? [])) return false;
  }
  return true;
}

function ruleA10(run: Run): AlertState["a10"] {
  const prior = run.prior.a10;
  const snapshot = listedSnapshot(run.terms);
  // A listed entry is known only by its place in an unchanged list. When the list differs in any
  // way, every remembered conflict of a listed entry is set aside, so each fires once more and
  // none inherits another's index.
  const listChanged = !sameSnapshot(snapshot, prior.schedule);
  const remembered = new Map<string, { candidates: string[]; severity: "info" | "high" }>();
  for (const entry of prior.conflicts) {
    if (listChanged && LISTED_PATH.test(entry.path)) continue;
    remembered.set(entry.path, { candidates: entry.candidates, severity: entry.severity });
  }

  const due: Conflict[] = [];
  const conflicts: AlertState["a10"]["conflicts"] = [];
  for (const conflict of conflictsIn(run)) {
    const before = remembered.get(conflict.fact);
    let severity = conflict.severity;
    if (before === undefined || !sameList(before.candidates, conflict.candidates)) {
      due.push(conflict);
    } else if (before.severity === "info" && conflict.severity === "high") {
      due.push(conflict);
    } else {
      // Never a downgrade: the state keeps the highest severity delivered.
      severity = before.severity;
    }
    conflicts.push({ path: conflict.fact, candidates: conflict.candidates, severity });
  }

  if (due.length > 0 && prior.fired > Number.MAX_SAFE_INTEGER - due.length) {
    // A number is never used twice: with none left, nothing fires and the state stands.
    run.skipped.push({ rule: "A10", reason: "counter-exhausted" });
    return {
      fired: prior.fired,
      conflicts: prior.conflicts.map((entry) => ({ path: entry.path, candidates: [...entry.candidates], severity: entry.severity })),
      schedule: prior.schedule === null ? null : prior.schedule.map((entry) => [...entry]),
    };
  }

  let fired = prior.fired;
  for (const conflict of due) {
    fired += 1;
    fire(run, "A10", `A10:${conflict.fact}:${String(fired)}`, `A10:${conflict.fact}`, conflict.severity, {
      rule: "A10",
      path: conflict.path,
      count: conflict.candidates.length,
      withinSixtyDays: conflict.severity === "high",
    });
  }
  return { fired, conflicts, schedule: snapshot };
}

// ---------------------------------------------------------------------------------------------
// The evaluator
// ---------------------------------------------------------------------------------------------

const SEVERITY_ORDER: readonly Severity[] = ["critical", "high", "notice", "info"];

/**
 * Says, for one evaluation day, which alerts fire, at what severity and with what text, and what
 * state to keep for the next run. It reads no clock, file or network: the same input and prior
 * state always give the same result.
 */
export function evaluateAlerts(input: AlertInput, prior: AlertState | null, calendar: ExchangeCalendar): AlertResult {
  const reasons = invalidReasons(input, prior, calendar);
  if (reasons.length > 0) return { kind: "invalid", reasons };
  const day = parseIso(input.asOf);
  if (day === null) return { kind: "invalid", reasons: [{ code: "as-of-invalid" }] };

  const terms = input.terms;
  const before = prior === null ? emptyState(terms.id, calendar.id, input.asOf) : prior;

  // A member's token is its ticker's place in a list that only grows, so a reordered basket keeps
  // each member's token and a ticker that leaves the terms keeps its place.
  const members = [...before.members];
  for (const member of terms.underlyings.members) {
    if (!members.includes(member.ticker)) members.push(member.ticker);
  }
  const tokens = new Map<string, string>();
  members.forEach((ticker, index) => tokens.set(ticker, `m${String(index + 1)}`));

  const screened = screenedValues(terms);
  const positions = new Map<string, number>();
  terms.underlyings.members.forEach((member, index) => {
    if (!positions.has(member.ticker)) positions.set(member.ticker, index + 1);
  });
  const label = (ticker: string): string => {
    const position = positions.get(ticker);
    return memberLabel(ticker, position === undefined ? null : position, screened);
  };

  const run: Run = {
    terms,
    view: input.view,
    closes: input.closes,
    asOf: input.asOf,
    day,
    calendar,
    prior: before,
    tradingDay: isTradingDay(input.asOf, calendar) === true,
    tokens,
    label,
    firings: [],
    suppressed: [],
    skipped: [],
  };

  const a8 = ruleA8(run);
  const a1 = ruleA1(run, a8.anyStale);
  const a3 = ruleA3(run);
  const a4 = ruleA4(run);
  const a9 = ruleA9(run);
  const a10 = ruleA10(run);

  const firings = [...run.firings].sort(
    (left, right) =>
      SEVERITY_ORDER.indexOf(left.severity) - SEVERITY_ORDER.indexOf(right.severity) ||
      byCodeUnit(left.rule, right.rule) ||
      byCodeUnit(left.key, right.key),
  );
  const suppressed = [...run.suppressed].sort(
    (left, right) => byCodeUnit(left.rule, right.rule) || byCodeUnit(left.key, right.key),
  );
  const skipped = [...run.skipped].sort(
    (left, right) => byCodeUnit(left.rule, right.rule) || byCodeUnit(left.reason, right.reason),
  );

  return {
    kind: "alerts",
    asOf: input.asOf,
    firings,
    state: {
      version: 1,
      note: terms.id,
      calendar: calendar.id,
      asOf: input.asOf,
      members,
      a1,
      a3,
      a4,
      a8: a8.state,
      a9,
      a10,
    },
    suppressed,
    skipped,
  };
}
