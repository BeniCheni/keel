/**
 * The split flag (S04, "The split flag") and the exact fractions it and the store
 * compare closes by. Pure, and free of floats: every close is read as an exact
 * BigInt fraction, so `0.98 ÷ 0.7` is exactly `7/5`.
 */

export interface Fraction {
  p: bigint;
  q: bigint;
}

export interface Close {
  date: string;
  value: string;
}

export interface SplitFlag {
  date: string;
  from: string;
  fromValue: string;
  ratio: string;
}

const DECIMAL = /^([0-9]+)(?:\.([0-9]+))?$/;

/** A non-negative decimal close as an exact fraction, or null when the text is not one. */
export function fractionOf(text: string): Fraction | null {
  const match = DECIMAL.exec(text);
  if (match === null) return null;
  const whole = match[1] ?? "";
  const part = match[2] ?? "";
  return { p: BigInt(`${whole}${part}`), q: 10n ** BigInt(part.length) };
}

function exact(text: string): Fraction {
  const fraction = fractionOf(text);
  if (fraction === null) throw new Error(`not a close: ${text}`);
  return fraction;
}

/** Whether two closes are equal as exact fractions, so `95.1` and `95.10` are the same. */
export function sameValue(left: string, right: string): boolean {
  const a = exact(left);
  const b = exact(right);
  return a.p * b.q === b.p * a.q;
}

function gcd(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left;
  let b = right < 0n ? -right : right;
  while (b !== 0n) {
    const rest = a % b;
    a = b;
    b = rest;
  }
  return a;
}

/** The reduced fraction `p/q`. */
export function ratioText(fraction: Fraction): string {
  const divisor = gcd(fraction.p, fraction.q);
  return `${fraction.p / divisor}/${fraction.q / divisor}`;
}

/**
 * Flags the later close of each consecutive pair, in date order and with `previous`
 * first when given, whose ratio `later ÷ earlier` is above 7/5 or below 3/5. A move of
 * exactly 40% either way is not flagged, and a gap in days changes nothing.
 */
export function splitFlags(rows: readonly Close[], previous: Close | null): SplitFlag[] {
  const ordered = [...rows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const closes = previous === null ? ordered : [previous, ...ordered];
  const flags: SplitFlag[] = [];
  for (let index = 1; index < closes.length; index += 1) {
    const earlier = closes[index - 1];
    const later = closes[index];
    if (earlier === undefined || later === undefined) continue;
    const e = exact(earlier.value);
    const l = exact(later.value);
    // r = (l.p / l.q) / (e.p / e.q) = (l.p * e.q) / (l.q * e.p)
    const ratio = { p: l.p * e.q, q: l.q * e.p };
    const above = ratio.p * 5n > ratio.q * 7n;
    const below = ratio.p * 5n < ratio.q * 3n;
    if (above || below) flags.push({ date: later.date, from: earlier.date, fromValue: earlier.value, ratio: ratioText(ratio) });
  }
  return flags;
}
