import type { Term } from "../terms/types.ts";
import { isoOf, serialOf } from "./days.ts";
import type { ChainRef, Clash, DaySource } from "./types.ts";

/** From least to most certain. */
export const SOURCE_ORDER: readonly DaySource[] = ["estimate", "assumed", "user", "advisor", "document", "primary"];

export function leastCertain(sources: readonly DaySource[]): DaySource | null {
  for (const source of SOURCE_ORDER) {
    if (sources.includes(source)) return source;
  }
  return null;
}

/**
 * One place in the order trade, settlement, first observation field, listed observations, final valuation, maturity.
 * `gap` is the least number of days after the place before it. `lo`, `hi` and `possible` are set by `fitChain`.
 */
export interface Slot {
  ref: ChainRef;
  gap: number;
  given: "day" | "conflict" | "missing";
  /** Every different day that the terms give here, ascending. One day for `day`, none for `missing`. */
  days: number[];
  source: DaySource | null;
  /** The terms give a day here on evidence: a primary source, a document, an advisor or the user's own entry. */
  evidenced: boolean;
  /** The earliest and the latest day that the order leaves. Unbounded ends are infinite. */
  lo: number;
  hi: number;
  /** The given days that fit with some choice of the other dates. */
  possible: number[];
}

function ascending(left: number, right: number): number {
  return left - right;
}

function distinct(days: readonly number[]): number[] {
  const seen = new Set<number>();
  for (const day of days) seen.add(day);
  return [...seen].sort(ascending);
}

function slot(ref: ChainRef, gap: number, days: number[], source: DaySource | null, evidenced: boolean): Slot {
  const given = days.length === 0 ? "missing" : days.length === 1 ? "day" : "conflict";
  return {
    ref,
    gap,
    given,
    days,
    source: given === "day" ? source : null,
    evidenced: given !== "missing" && evidenced,
    lo: -Infinity,
    hi: Infinity,
    possible: [],
  };
}

/**
 * Reads one term into its place. Candidates that all give the same day count as that one day, with the least certain
 * of their sources. A value that is no real day is read as a day that the terms do not give.
 */
export function readSlot(term: Term<string> | undefined, ref: ChainRef, gap: number): Slot {
  if (term === undefined || term.status === "unknown") return slot(ref, gap, [], null, false);
  if (term.status === "conflict") {
    const days: number[] = [];
    const sources: DaySource[] = [];
    for (const candidate of term.candidates) {
      const day = serialOf(candidate.value);
      if (day === null) continue;
      days.push(day);
      sources.push(candidate.status);
    }
    return slot(ref, gap, distinct(days), leastCertain(sources), true);
  }
  const day = serialOf(term.value);
  if (day === null) return slot(ref, gap, [], null, false);
  const evidenced = term.status !== "estimate" && term.status !== "assumed";
  return slot(ref, gap, [day], term.status, evidenced);
}

/**
 * Works out, for each place, the days that fit the order with some choice of the other dates.
 * Returns false when no choice of the dates and candidates fits, and then sets nothing.
 */
export function fitChain(chain: readonly Slot[]): boolean {
  const least: number[] = [];
  let before = -Infinity;
  for (const place of chain) {
    const floor = before + place.gap;
    least.push(floor);
    if (place.given === "missing") {
      before = floor;
      continue;
    }
    const first = place.days.find((day) => day >= floor);
    if (first === undefined) return false;
    before = first;
  }
  let after = Infinity;
  let gapAfter = 0;
  for (let index = chain.length - 1; index >= 0; index -= 1) {
    const place = chain[index];
    const floor = least[index];
    if (place === undefined || floor === undefined) continue;
    const ceiling = after - gapAfter;
    if (place.given === "missing") {
      place.lo = floor;
      place.hi = ceiling;
      place.possible = [];
    } else {
      place.possible = place.days.filter((day) => day >= floor && day <= ceiling);
      place.lo = Math.min(...place.possible);
      place.hi = Math.max(...place.possible);
    }
    after = place.hi;
    gapAfter = place.gap;
  }
  return true;
}

/**
 * Names what clashes when `fitChain` fails: the earliest place in the order that cannot stand, with the nearest
 * place before it that it clashes with. Two places clash when no choice of their own days leaves the room that
 * the order asks for between them. When no two places clash, the dates fail only together.
 */
export function findClash(chain: readonly Slot[]): Clash {
  for (let later = 1; later < chain.length; later += 1) {
    const second = chain[later];
    if (second === undefined || second.given === "missing") continue;
    let room = 0;
    for (let earlier = later - 1; earlier >= 0; earlier -= 1) {
      room += chain[earlier + 1]?.gap ?? 0;
      const first = chain[earlier];
      if (first === undefined || first.given === "missing") continue;
      const firstDay = Math.min(...first.days);
      const secondDay = Math.max(...second.days);
      if (secondDay - firstDay >= room) continue;
      if (first.given === "day" && second.given === "day") {
        if (firstDay > secondDay) {
          return { form: "after", first: first.ref, firstDay: isoOf(firstDay), second: second.ref, secondDay: isoOf(secondDay) };
        }
        if (firstDay === secondDay) {
          return { form: "same-day", first: first.ref, firstDay: isoOf(firstDay), second: second.ref, secondDay: isoOf(secondDay) };
        }
      }
      return { form: "pair", first: first.ref, second: second.ref };
    }
  }
  return { form: "together" };
}
