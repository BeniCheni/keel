import { dayOfWeek } from "../terms/dates.ts";
import { addDays, compareCivil, formatIso, parseIso, type Civil } from "../schedule/civil.ts";
import type { ExchangeCalendar } from "../schedule/types.ts";

function insideCalendar(civil: Civil, calendar: ExchangeCalendar): boolean {
  return civil.year >= calendar.fromYear && civil.year <= calendar.toYear;
}

function closureDates(calendar: ExchangeCalendar): Set<string> {
  const closed = new Set<string>();
  for (const closure of calendar.closures) closed.add(closure.date);
  return closed;
}

function openOn(civil: Civil, closed: Set<string>): boolean {
  const dow = dayOfWeek(civil.year, civil.month, civil.day);
  if (dow === 0 || dow === 6) return false;
  return !closed.has(formatIso(civil));
}

/**
 * Whether `date` is a trading day on `calendar`: a real ISO date inside the calendar's years that is
 * neither a Saturday, a Sunday nor a closure. `null` when the date is not real or lies outside the calendar.
 */
export function isTradingDay(date: string, calendar: ExchangeCalendar): boolean | null {
  const civil = parseIso(date);
  if (civil === null || !insideCalendar(civil, calendar)) return null;
  return openOn(civil, closureDates(calendar));
}

/**
 * Counts the dates `d` with `from < d <= to` that are trading days on `calendar`.
 * `null` when either date is not a real ISO date or lies outside the calendar's years, whichever
 * order they are in; otherwise `0` when `to <= from`.
 */
export function tradingDaysAfter(from: string, to: string, calendar: ExchangeCalendar): number | null {
  const start = parseIso(from);
  const end = parseIso(to);
  if (start === null || end === null) return null;
  if (!insideCalendar(start, calendar) || !insideCalendar(end, calendar)) return null;
  const closed = closureDates(calendar);
  let count = 0;
  let cursor = addDays(start, 1);
  while (compareCivil(cursor, end) <= 0) {
    if (openOn(cursor, closed)) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

/**
 * True when `date` is on or before `asOf` and at most five trading days lie after it up to `asOf`.
 * A `null` count is never inside the window.
 */
export function inWindow(date: string, asOf: string, calendar: ExchangeCalendar): boolean {
  const day = parseIso(date);
  const run = parseIso(asOf);
  if (day === null || run === null) return false;
  if (compareCivil(day, run) > 0) return false;
  const count = tradingDaysAfter(date, asOf, calendar);
  return count !== null && count >= 0 && count <= 5;
}
