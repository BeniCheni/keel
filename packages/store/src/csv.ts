/**
 * The closes CSV format (S04, "The CSV format"). Pure: it takes decoded text and
 * returns either every accepted row and every skipped line, or every reason the
 * file is rejected. It reads the Close column and never Adj Close.
 */

export type CsvReasonCode =
  | "quoted-field"
  | "no-rows"
  | "date-column-missing"
  | "close-column-missing"
  | "header-duplicate"
  | "row-width"
  | "date-invalid"
  | "close-invalid"
  | "date-duplicate";

export interface CsvReason {
  code: CsvReasonCode;
  line: number | null;
}

export type SkipCode = "line-blank" | "close-empty" | "close-null";

export interface CsvRow {
  line: number;
  date: string;
  value: string;
}

export interface CsvSkip {
  line: number;
  code: SkipCode;
}

export type CsvResult =
  | { kind: "parsed"; rows: CsvRow[]; skipped: CsvSkip[] }
  | { kind: "rejected"; reasons: CsvReason[] };

/** S03's close grammar. A close must also be greater than zero. */
export const CLOSE_GRAMMAR = /^(0|[1-9][0-9]{0,9})(\.[0-9]{1,6})?$/;
const ZERO = /^0(\.0+)?$/;
const ISO_DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const ORDER: readonly CsvReasonCode[] = [
  "quoted-field",
  "date-column-missing",
  "close-column-missing",
  "header-duplicate",
  "row-width",
  "date-invalid",
  "close-invalid",
  "date-duplicate",
];

function leap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** `YYYY-MM-DD` and a real Gregorian date. The store's own check; nothing is imported from core. */
export function isCivilDate(text: string): boolean {
  const match = ISO_DATE.exec(text);
  if (match === null) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const length = month === 2 && leap(year) ? 29 : (MONTH_DAYS[month - 1] ?? 0);
  return day >= 1 && day <= length;
}

/** A close in S03's grammar and greater than zero. */
export function isCloseText(text: string): boolean {
  return CLOSE_GRAMMAR.test(text) && !ZERO.test(text);
}

function rank(code: CsvReasonCode): number {
  return ORDER.indexOf(code);
}

/** Line `null` first, then by line, then by the order of the codes; the sort is stable, so header order holds. */
function sorted(reasons: CsvReason[]): CsvReason[] {
  return [...reasons].sort((a, b) => {
    if (a.line === null || b.line === null) return a.line === b.line ? 0 : a.line === null ? -1 : 1;
    return a.line - b.line || rank(a.code) - rank(b.code);
  });
}

function rejected(reasons: CsvReason[]): CsvResult {
  return { kind: "rejected", reasons: sorted(reasons) };
}

function splitLines(text: string): string[] {
  const body = text.startsWith("﻿") ? text.slice(1) : text;
  const lines = body.split("\n");
  // The empty string after a final newline is not a line.
  if (body.endsWith("\n")) lines.pop();
  return lines.map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
}

function headerReasons(cells: readonly string[], line: number): CsvReason[] {
  const reasons: CsvReason[] = [];
  const counts = new Map<string, number>();
  for (const cell of cells) counts.set(cell, (counts.get(cell) ?? 0) + 1);
  if (!counts.has("Date")) reasons.push({ code: "date-column-missing", line });
  if (!counts.has("Close")) reasons.push({ code: "close-column-missing", line });
  // A Map keeps first-appearance order, so repeated names are reported in header order, once each.
  for (const count of counts.values()) {
    if (count > 1) reasons.push({ code: "header-duplicate", line });
  }
  return reasons;
}

export function parseClosesCsv(text: string): CsvResult {
  const lines = splitLines(text);

  const quoted: CsvReason[] = [];
  lines.forEach((line, index) => {
    if (line.includes('"')) quoted.push({ code: "quoted-field", line: index + 1 });
  });
  if (quoted.length > 0) return rejected(quoted);

  const headerIndex = lines.findIndex((line) => line !== "");
  if (headerIndex === -1) return rejected([{ code: "no-rows", line: null }]);
  const header = (lines[headerIndex] ?? "").split(",");
  const fromHeader = headerReasons(header, headerIndex + 1);
  if (fromHeader.length > 0) return rejected(fromHeader);
  const dateAt = header.indexOf("Date");
  const closeAt = header.indexOf("Close");

  const reasons: CsvReason[] = [];
  const skipped: CsvSkip[] = [];
  const rows: CsvRow[] = [];
  const seen = new Set<string>();
  let remaining = 0;
  lines.forEach((text, index) => {
    const line = index + 1;
    if (text === "") {
      skipped.push({ line, code: "line-blank" });
      return;
    }
    if (index <= headerIndex) return;
    const cells = text.split(",");
    if (cells.length !== header.length) {
      reasons.push({ code: "row-width", line });
      remaining += 1;
      return;
    }
    const date = cells[dateAt] ?? "";
    const close = cells[closeAt] ?? "";
    const skip: SkipCode | null = close === "" ? "close-empty" : close === "null" ? "close-null" : null;
    const dateValid = isCivilDate(date);
    if (!dateValid) reasons.push({ code: "date-invalid", line });
    if (skip === null && !isCloseText(close)) reasons.push({ code: "close-invalid", line });
    if (dateValid) {
      if (seen.has(date)) reasons.push({ code: "date-duplicate", line });
      seen.add(date);
    }
    // A line with an invalid date is never counted as skipped.
    if (skip !== null && dateValid) {
      skipped.push({ line, code: skip });
      return;
    }
    remaining += 1;
    if (skip === null && dateValid && isCloseText(close)) rows.push({ line, date, value: close });
  });
  if (remaining === 0) reasons.push({ code: "no-rows", line: null });
  if (reasons.length > 0) return rejected(reasons);
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { kind: "parsed", rows, skipped };
}
