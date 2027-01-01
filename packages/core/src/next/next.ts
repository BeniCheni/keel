import { observationSchedule } from "../schedule/schedule.ts";
import type { ExchangeCalendar, UnavailableReason } from "../schedule/types.ts";
import type { Terms } from "../terms/types.ts";
import { findClash, fitChain, leastCertain, readSlot, type Slot } from "./chain.ts";
import { isoOf, serialOf } from "./days.ts";
import type {
  CallStatus,
  CandidateDay,
  DaySource,
  DayState,
  InPlay,
  Next,
  NextResult,
  NoteDay,
  OpenFirst,
  SameDay,
  SettledNext,
} from "./types.ts";

/** One of the dates in play, as the rule reads it. Days are serial numbers. */
interface Play {
  what: InPlay;
  index: number | null;
  origin: NoteDay["origin"];
  given: "day" | "conflict" | "missing";
  /** The one single day, or null. */
  day: number | null;
  source: DaySource | null;
  /** Every different day that the terms give for a date in conflict, and those of them that fit. */
  days: number[];
  possible: number[];
  /** The earliest and latest day that the order leaves. */
  lo: number;
  hi: number;
  /** Worked out by keel's schedule, and never given by the terms. */
  generated: boolean;
  /** Later than the final valuation, so it does not exist. */
  leftOut: boolean;
  /** A first observation that the terms do not give, without a list: the later observations stand for it. */
  merged: boolean;
}

/** The later observations, when keel cannot work out the schedule: their possible days, both ends included. */
interface Later {
  reason: UnavailableReason;
  from: number;
  to: number;
}

interface OpenItem {
  /** 0, then 1 for a final valuation that the terms do not give, then 2 for such a maturity. */
  rank: number;
  earliest: number;
  /** 0 observation, 1 later observations, 2 final valuation, 3 maturity. */
  kind: number;
  index: number;
  first: OpenFirst;
}

const KIND_ORDER: Record<InPlay, number> = { observation: 0, "final-valuation": 2, maturity: 3 };
const NAME_ORDER: readonly InPlay[] = ["observation", "final-valuation", "maturity"];

function playOf(slot: Slot, what: InPlay, index: number | null, origin: NoteDay["origin"]): Play {
  return {
    what,
    index,
    origin,
    given: slot.given,
    day: slot.given === "day" ? (slot.days[0] ?? null) : null,
    source: slot.source,
    days: slot.days,
    possible: slot.possible,
    lo: slot.lo,
    hi: slot.hi,
    generated: false,
    leftOut: false,
    merged: false,
  };
}

function candidateDays(play: Play, today: number): CandidateDay[] {
  return play.days.map((day) => ({ date: isoOf(day), fits: play.possible.includes(day), passed: day < today }));
}

function compareOpen(left: OpenItem, right: OpenItem): number {
  if (left.rank !== right.rank) return left.rank - right.rank;
  if (left.earliest !== right.earliest) return left.earliest - right.earliest;
  if (left.kind !== right.kind) return left.kind - right.kind;
  return left.index - right.index;
}

/** Rule 10's two late places: a final valuation or a maturity that the terms do not give. */
function missingRank(what: InPlay): number {
  if (what === "final-valuation") return 1;
  if (what === "maturity") return 2;
  return 0;
}

/**
 * What keeps the next day open, in rule 10's order. `settled` is the next settled day, or null.
 * A possible day counts from today on and before the settled day. The settled day itself does not count.
 */
function openItems(plays: readonly Play[], later: Later | null, today: number, settled: number | null): OpenItem[] {
  const before = (day: number): boolean => settled === null || day < settled;
  const onSettled = plays.filter((play) => play.day !== null && play.day === settled && !play.leftOut);
  const generatedOnSettled = onSettled.some((play) => play.generated);
  const onlyGeneratedOnSettled = generatedOnSettled && onSettled.every((play) => play.generated);
  const items: OpenItem[] = [];
  for (const play of plays) {
    if (play.merged || play.leftOut) continue;
    const kind = KIND_ORDER[play.what];
    const index = play.index ?? 0;
    if (play.given === "conflict") {
      const earliest = play.possible.find((day) => day >= today);
      if (earliest === undefined) continue;
      // Rule 9: a possible day of the final valuation before a day that has only an observation from keel's
      // schedule. That observation exists only if a later candidate is right, also when the earlier one has passed.
      const removesTheObservation =
        play.what === "final-valuation" && settled !== null && onlyGeneratedOnSettled && play.lo < settled;
      if (!before(earliest) && !removesTheObservation) continue;
      const first: OpenFirst = { what: play.what, index: play.index, why: "conflict", days: candidateDays(play, today) };
      items.push({ rank: 0, earliest, kind, index, first });
    } else if (play.given === "missing") {
      const earliest = Math.max(play.lo, today);
      if (earliest > play.hi || !before(earliest)) continue;
      // Rule 8: an observation from keel's schedule still shows when the terms give no final valuation.
      if (play.what === "final-valuation" && generatedOnSettled) continue;
      const first: OpenFirst = { what: play.what, index: play.index, why: "missing", earliest: isoOf(earliest) };
      items.push({ rank: missingRank(play.what), earliest, kind, index, first });
    }
  }
  if (later !== null) {
    const earliest = Math.max(later.from, today);
    if (earliest <= later.to && before(earliest)) {
      const first: OpenFirst = { what: "later-observations", reason: later.reason, earliest: isoOf(earliest) };
      items.push({ rank: 0, earliest, kind: 1, index: 0, first });
    }
  }
  return items.sort(compareOpen);
}

function settledNext(plays: readonly Play[], today: number, settled: number, listLength: number | null): SettledNext {
  const finalPlay = plays.find((play) => play.what === "final-valuation");
  const finalOnDay = finalPlay !== undefined && finalPlay.day === settled;
  const finalMissing = finalPlay !== undefined && finalPlay.given === "missing";
  const finalMayBeOnDay = finalPlay !== undefined && finalPlay.given === "conflict" && finalPlay.possible.includes(settled);
  // An observation on the final valuation's own day is the final valuation.
  const things = plays.filter(
    (play) => play.day === settled && !play.leftOut && !(play.what === "observation" && finalOnDay),
  );
  const observation = things.find((play) => play.what === "observation");
  let keptFromItsName = false;
  if (observation !== undefined && finalMissing) {
    const lastListed = observation.origin === "listed" && listLength !== null && observation.index === listLength - 1;
    keptFromItsName = lastListed || observation.origin === "stated";
  }
  const observationCertain = observation !== undefined && !finalMayBeOnDay && !keptFromItsName;
  const named = things.filter((play) => play.what !== "observation" || observationCertain);
  const names = NAME_ORDER.filter((name) => named.some((play) => play.what === name));
  const sources: DaySource[] = [];
  for (const play of named.length > 0 ? named : things) {
    if (play.source !== null) sources.push(play.source);
  }
  const observationMarked = observation !== undefined && observation.generated && finalMissing;
  const maturityOnDay = things.some((play) => play.what === "maturity");
  let sameDay: SameDay | null = null;
  for (const play of plays) {
    if (play.given !== "conflict" || !play.possible.includes(settled)) continue;
    sameDay = { what: play.what, index: play.index, why: "conflict", days: candidateDays(play, today) };
    break;
  }
  if (sameDay === null && keptFromItsName) sameDay = { what: "final-valuation", index: null, why: "missing" };
  return {
    kind: "settled",
    date: isoOf(settled),
    daysAway: settled - today,
    names,
    source: leastCertain(sources) ?? "estimate",
    observationMarked,
    dayMarked: observationMarked && !(maturityOnDay && settled === today),
    sameDay,
  };
}

/**
 * NOT CALLED needs proof from the dates alone: the terms date the first observation on evidence, every day that
 * they give for an observation or the final valuation is after today, and the dates fit together.
 */
function callStatus(first: Slot, listed: readonly Slot[], final: Slot, fits: boolean, today: number, next: Next): CallStatus {
  if (!fits) return { status: "unknown", why: "no-closes" };
  const firstListed = listed[0];
  const dated = first.given !== "missing" || (firstListed !== undefined && firstListed.given !== "missing");
  const evidenced = first.evidenced || (firstListed !== undefined && firstListed.evidenced);
  const slots = [first, ...listed, final];
  const allAhead = slots.every((slot) => slot.days.every((day) => day > today));
  const fittingAhead = slots.every((slot) => slot.possible.every((day) => day > today));
  if (evidenced && allAhead) return { status: "not-called" };
  if (dated && !evidenced && fittingAhead) return { status: "unknown", why: "first-observation-unconfirmed" };
  if (evidenced && fittingAhead) {
    let found: { slot: Slot; day: number } | null = null;
    for (const slot of slots) {
      for (const day of slot.days) {
        if (day > today || slot.possible.includes(day)) continue;
        if (found === null || day < found.day) found = { slot, day };
      }
    }
    if (found !== null && found.slot.ref.what !== "trade" && found.slot.ref.what !== "settlement" && found.slot.ref.what !== "maturity") {
      return { status: "unknown", why: "unfit-passed", what: found.slot.ref.what, index: found.slot.ref.index, date: isoOf(found.day) };
    }
  }
  if (next.kind === "settled" && next.daysAway === 0 && next.names.includes("observation") && !next.observationMarked) {
    return { status: "unknown", why: "no-closes-today" };
  }
  return { status: "unknown", why: "no-closes" };
}

function stateOf(play: Play, fits: boolean, today: number, settled: number | null): DayState {
  if (play.leftOut) return "left-out";
  if (play.day !== null) {
    if (play.day < today) return "passed";
    return settled !== null && play.day === settled ? "next" : "ahead";
  }
  if (!fits) return "open";
  return play.hi < today ? "passed" : "open";
}

/**
 * The next date of a note on the day `today`, from its terms alone. It reads no clock and no closes.
 * It never picks a candidate and never fills in a date that the terms do not give.
 */
export function nextDate(terms: Terms, calendar: ExchangeCalendar, today: string): NextResult {
  const now = serialOf(today);
  if (now === null) return { ok: false, code: "today-invalid" };
  const list = terms.dates.observation_schedule;
  const trade = readSlot(terms.dates.trade, { what: "trade", index: null }, 0);
  const settlement = readSlot(terms.dates.settlement, { what: "settlement", index: null }, 0);
  const first = readSlot(terms.dates.first_call_observation, { what: "first-observation", index: null }, 1);
  const listed = (list ?? []).map((term, index) => readSlot(term, { what: "observation", index }, index === 0 ? 0 : 1));
  const final = readSlot(terms.dates.final_valuation, { what: "final-valuation", index: null }, 0);
  const maturity = readSlot(terms.dates.maturity, { what: "maturity", index: null }, 0);
  const chain = [trade, settlement, first, ...listed, final, maturity];
  const fits = fitChain(chain);

  const plays: Play[] = [];
  let later: Later | null = null;
  if (list !== undefined) {
    listed.forEach((slot, index) => plays.push(playOf(slot, "observation", index, "listed")));
  } else {
    const stated = playOf(first, "observation", 0, "stated");
    plays.push(stated);
    const schedule = observationSchedule(terms, calendar);
    if (schedule.kind === "estimated") {
      // An observation from keel's schedule does not exist after the final valuation's latest possible day.
      const limit = fits ? final.hi : Infinity;
      for (const entry of schedule.entries) {
        if (entry.origin !== "generated") continue;
        const day = serialOf(entry.date);
        if (day === null) continue;
        plays.push({
          what: "observation",
          index: entry.index,
          origin: "generated",
          given: "day",
          day,
          source: "estimate",
          days: [day],
          possible: [day],
          lo: day,
          hi: day,
          generated: true,
          leftOut: day > limit,
          merged: false,
        });
      }
    } else if (schedule.kind === "unavailable" && fits) {
      const reason = schedule.reasons[0];
      if (reason !== undefined) {
        stated.merged = first.given === "missing";
        later = {
          reason,
          from: first.given === "missing" ? first.lo : first.lo + 1,
          to: final.given === "missing" ? maturity.hi : final.hi - 1,
        };
      }
    }
  }
  plays.push(playOf(final, "final-valuation", null, "term"));
  plays.push(playOf(maturity, "maturity", null, "term"));

  let settled: number | null = null;
  let next: Next;
  if (!fits) {
    next = { kind: "clash", clash: findClash(chain) };
  } else {
    for (const play of plays) {
      if (play.day === null || play.leftOut || play.day < now) continue;
      if (settled === null || play.day < settled) settled = play.day;
    }
    const open = openItems(plays, later, now, settled)[0];
    if (open !== undefined) {
      settled = null;
      next = { kind: "open", first: open.first };
    } else if (settled === null) {
      next = { kind: "none" };
    } else {
      next = settledNext(plays, now, settled, list === undefined ? null : list.length);
    }
  }

  const dates: NoteDay[] = plays.map((play) => ({
    what: play.what,
    index: play.index,
    origin: play.origin,
    given: play.given,
    date: play.day === null ? null : isoOf(play.day),
    source: play.source,
    state: stateOf(play, fits, now, settled),
  }));
  return {
    ok: true,
    today,
    next,
    call: callStatus(first, listed, final, fits, now, next),
    dates,
    leftOut: plays.filter((play) => play.leftOut).length,
  };
}
