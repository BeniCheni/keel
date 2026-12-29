/**
 * The plain side of the outcome test. This file imports nothing, so nothing here can lean on the rule that the
 * test checks. A day is a whole number, and one more is the next day.
 *
 * A shape gives, for each date of a note, the days that it may take: one day, the candidates of a conflict, or
 * every day of a window for a date that the note does not give. A set takes one day for each date.
 */

export interface Shape {
  trade: readonly number[];
  settlement: readonly number[];
  first: readonly number[];
  /** `null` for a note without a list. */
  listed: readonly (readonly number[])[] | null;
  final: readonly number[];
  maturity: readonly number[];
}

export interface DateSet {
  trade: number;
  settlement: number;
  first: number;
  listed: number[] | null;
  final: number;
  maturity: number;
}

/**
 * The order that the dates must keep: trade, settlement, the first observation field, the listed observations,
 * final valuation, maturity. The first observation comes at least one day after the settlement, and each listed
 * observation at least one day after the one before it. Other neighbours may share a day.
 */
export function orderHolds(set: DateSet): boolean {
  if (set.settlement < set.trade) return false;
  if (set.first <= set.settlement) return false;
  let previous = set.first;
  if (set.listed !== null) {
    for (let at = 0; at < set.listed.length; at += 1) {
      const day = set.listed[at] as number;
      if (at === 0 && day < previous) return false;
      if (at > 0 && day <= previous) return false;
      previous = day;
    }
  }
  if (set.final < previous) return false;
  if (set.maturity < set.final) return false;
  return true;
}

/** Every set of the shape. With `keepAll` false, only the sets that keep the order. */
export function setsOf(shape: Shape, keepAll: boolean): DateSet[] {
  const listed = shape.listed;
  const lists: number[][] = [[]];
  if (listed !== null) {
    for (const days of listed) {
      const grown: number[][] = [];
      for (const head of lists) for (const day of days) grown.push([...head, day]);
      lists.length = 0;
      for (const item of grown) lists.push(item);
    }
  }
  const out: DateSet[] = [];
  for (const trade of shape.trade) {
    for (const settlement of shape.settlement) {
      for (const first of shape.first) {
        for (const list of lists) {
          for (const final of shape.final) {
            for (const maturity of shape.maturity) {
              const set: DateSet = { trade, settlement, first, listed: listed === null ? null : list, final, maturity };
              if (keepAll || orderHolds(set)) out.push(set);
            }
          }
        }
      }
    }
  }
  return out;
}

/** What one set makes of the dates in play: its observations in rising order, its final valuation, its maturity. */
export interface Outcome {
  observations: readonly number[];
  final: number;
  maturity: number;
}

/** The earliest date in play of this outcome that is today or later, or `null` when none is left. */
export function plainNext(outcome: Outcome, today: number): number | null {
  let best: number | null = null;
  for (const day of outcome.observations) {
    if (day >= today && (best === null || day < best)) best = day;
  }
  if (outcome.final >= today && (best === null || outcome.final < best)) best = outcome.final;
  if (outcome.maturity >= today && (best === null || outcome.maturity < best)) best = outcome.maturity;
  return best;
}

export interface Happens {
  observation: boolean;
  final: boolean;
  maturity: boolean;
}

/** What happens on a day in this outcome. An observation on the final valuation date is the final valuation. */
export function happensOn(outcome: Outcome, day: number): Happens {
  const final = outcome.final === day;
  let observation = false;
  if (!final) for (const item of outcome.observations) if (item === day) observation = true;
  return { observation, final, maturity: outcome.maturity === day };
}

/** True when an observation or the final valuation of this outcome is today or earlier. */
export function somethingObserved(outcome: Outcome, today: number): boolean {
  if (outcome.final <= today) return true;
  for (const day of outcome.observations) if (day <= today) return true;
  return false;
}
