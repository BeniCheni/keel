import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { nyseRulesCalendar, scheduleDateFlags } from "../../../packages/core/src/index.ts";

/**
 * The closes generator (S04). It owns fixtures/synthetic/closes. Every file starts
 * with the tripwire's synthetic marker line; what follows it is the payload a test
 * hands to importCloses. Every value is computed here from the seed or from S04's
 * frozen tables, so a regeneration is byte-identical. Prices are BigInt cents; each
 * draw divides a 32-bit integer by 2^32 and scales it to a whole range of at most
 * 900000 values, which a double holds exactly.
 */
export const name = "closes";
export const version = 1;
export const seed = "keel-s04-closes-1";
export const trees = ["fixtures/synthetic/closes"];

const MARKER = "# synthetic: true\n";
const WALK_HEADER = "Date,Open,High,Low,Close,Adj Close,Volume";
const WALK_FIRST = "2026-01-02";
const WALK_LAST = "2027-12-31";
const WALK_START_CENTS = 10000n;
const WALK_MIN_CENTS = 100n;
const WALK_MAX_CENTS = 1000000n;
const WALK_MAX_STEP_BP = 300;
const WALKS = [
  { file: "walk-alfa.csv", ticker: "ALFA" },
  { file: "walk-brvo.csv", ticker: "BRVO" },
  { file: "walk-chrl.csv", ticker: "CHRL" },
  { file: "walk-dlta.csv", ticker: "DLTA" },
];

/** S04's split table, one file per row, as two consecutive closes. */
const SPLITS = [
  { file: "split-at-7-5.csv", earlier: "100", later: "140" },
  { file: "split-above-7-5.csv", earlier: "100", later: "140.000001" },
  { file: "split-float-trap.csv", earlier: "0.7", later: "0.98" },
  { file: "split-at-3-5.csv", earlier: "100", later: "60" },
  { file: "split-below-3-5.csv", earlier: "100", later: "59.999999" },
  { file: "split-half.csv", earlier: "100.00", later: "50.00" },
  { file: "split-double.csv", earlier: "50", later: "100" },
  { file: "split-same-fraction.csv", earlier: "95.1", later: "95.10" },
];

function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seedValue) {
  let state = seedValue >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function pickInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function rngFor(label) {
  return mulberry32(hashSeed(`${seed}:${label}`));
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function leap(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function nextDay(iso) {
  let year = Number(iso.slice(0, 4));
  let month = Number(iso.slice(5, 7));
  let day = Number(iso.slice(8, 10)) + 1;
  const length = month === 2 && leap(year) ? 29 : MONTH_DAYS[month - 1];
  if (day > length) {
    day = 1;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function openDays(first, last, calendar) {
  const days = [];
  for (let day = first; day <= last; day = nextDay(day)) {
    if (scheduleDateFlags(day, calendar).length === 0) days.push(day);
  }
  return days;
}

/** Half-up division of non-negative BigInts. */
function divHalfUp(numerator, denominator) {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

function cents(value) {
  const whole = value / 100n;
  const part = value % 100n;
  return `${whole}.${String(part).padStart(2, "0")}`;
}

/**
 * The next close: a seeded move within ±3%, rounded half-up to the cent and clamped to
 * [1.00, 10000.00]. A draw whose rounding would carry the move past 3% either way is
 * drawn again, so every close is a half-up rounding and every move stays within ±3%.
 */
function step(rng, close, label) {
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const stepBp = BigInt(pickInt(rng, -WALK_MAX_STEP_BP, WALK_MAX_STEP_BP));
    let next = divHalfUp(close * (10000n + stepBp), 10000n);
    if (next < WALK_MIN_CENTS) next = WALK_MIN_CENTS;
    if (next > WALK_MAX_CENTS) next = WALK_MAX_CENTS;
    if (next * 10000n <= close * 10300n && next * 10000n >= close * 9700n) return next;
  }
  throw new Error(`${label}: no move within 3% after 64 draws`);
}

function walk(ticker, days) {
  const rng = rngFor(`walk:${ticker}`);
  const lines = [WALK_HEADER];
  let close = WALK_START_CENTS;
  for (let index = 0; index < days.length; index += 1) {
    if (index > 0) close = step(rng, close, `${ticker} ${days[index]}`);
    const text = cents(close);
    const adjusted = cents(divHalfUp(close * 98n, 100n));
    const volume = pickInt(rng, 100000, 999999);
    lines.push(`${days[index]},${text},${text},${text},${text},${adjusted},${volume}`);
  }
  return { lines, last: { date: days[days.length - 1], cents: close } };
}

/** Three halves of a close in cents, written with at most 3 decimals. */
function threeHalves(closeCents) {
  const thousandths = closeCents * 15n;
  const whole = thousandths / 1000n;
  const part = String(thousandths % 1000n).padStart(3, "0").replace(/0+$/, "");
  return part === "" ? `${whole}` : `${whole}.${part}`;
}

function text(lines) {
  return `${lines.join("\n")}\n`;
}

const DATE_CLOSE = "Date,Close";

/** Each reject file holds one defect. A defect on a data line follows two valid data lines. */
const REJECTS = [
  { file: "reject-quoted-field.csv", lines: [DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,101.00", '2026-03-04,"102.00"'] },
  { file: "reject-no-rows.csv", lines: [DATE_CLOSE, "2026-03-02,", "2026-03-03,null"] },
  { file: "reject-date-column-missing.csv", lines: ["Day,Close", "2026-03-02,100.00", "2026-03-03,101.00"] },
  { file: "reject-close-column-missing.csv", lines: ["Date,Last", "2026-03-02,100.00", "2026-03-03,101.00"] },
  { file: "reject-header-duplicate.csv", lines: ["Date,Open,Close,Open", "2026-03-02,100.00,100.00,100.00"] },
  { file: "reject-row-width.csv", lines: [DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,101.00", "2026-03-04,102.00,9"] },
  { file: "reject-date-invalid.csv", lines: [DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,101.00", "2026-02-30,102.00"] },
  { file: "reject-close-invalid.csv", lines: [DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,101.00", "2026-03-04,01.00"] },
  { file: "reject-date-duplicate.csv", lines: [DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,101.00", "2026-03-03,103.00"] },
];

const BOM = "﻿";

const SHAPES = [
  {
    file: "skip-null.csv",
    payload: text([DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,", "", "2026-03-04,null", "2026-03-05,101.50"]),
  },
  { file: "bom-crlf.csv", payload: `${BOM}${[DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,100.50"].join("\r\n")}\r\n` },
  { file: "bom-twice.csv", payload: `${BOM}${BOM}${text([DATE_CLOSE, "2026-03-02,100.00", "2026-03-03,100.50"])}` },
  { file: "descending.csv", payload: text([DATE_CLOSE, "2026-03-05,103.00", "2026-03-04,102.00", "2026-03-03,101.00"]) },
  { file: "adj-close-only.csv", payload: text(["Date,Adj Close", "2026-03-02,98.00", "2026-03-03,99.00"]) },
];

export function files() {
  const calendar = nyseRulesCalendar();
  const days = openDays(WALK_FIRST, WALK_LAST, calendar);
  const out = [];
  let alfa = null;
  for (const item of WALKS) {
    const result = walk(item.ticker, days);
    if (item.ticker === "ALFA") alfa = result.last;
    out.push({ file: item.file, payload: text(result.lines) });
  }
  for (const item of SPLITS) {
    out.push({ file: item.file, payload: text([DATE_CLOSE, `2026-03-02,${item.earlier}`, `2026-03-03,${item.later}`]) });
  }
  const after = openDays(nextDay(alfa.date), "2028-01-31", calendar).slice(0, 2);
  const boundary = threeHalves(alfa.cents);
  out.push({ file: "split-boundary.csv", payload: text([DATE_CLOSE, `${after[0]},${boundary}`, `${after[1]},${boundary}`]) });
  for (const item of REJECTS) out.push({ file: item.file, payload: text(item.lines) });
  for (const item of SHAPES) out.push({ file: item.file, payload: item.payload });
  return out;
}

export function regen(root) {
  const dir = join(root, ...trees[0].split("/"));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const item of files()) writeFileSync(join(dir, item.file), `${MARKER}${item.payload}`);
}
