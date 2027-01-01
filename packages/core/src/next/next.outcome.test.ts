import { describe, expect, test } from "vitest";
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { loadMinimal } from "../schedule/samples.ts";
import { observationSchedule } from "../schedule/schedule.ts";
import type { Terms } from "../terms/types.ts";
import { nextDate } from "./next.ts";
import { tryNote } from "./test-support/load.ts";
import type { DateSpec, Day, NoteEdit, Sourced } from "./test-support/note.ts";
import { happensOn, plainNext, setsOf, somethingObserved, type DateSet, type Outcome, type Shape } from "./test-support/sets.ts";
import type { CandidateDay, ChainRef, DaySource, InPlay, NextResult, NoteDay } from "./types.ts";

// The outcome test. It samples no outcomes. For each made-up note it goes through every set of single dates that
// the note allows: every candidate of a date in conflict, and every day of a window for a date that the note does
// not give. It keeps the sets that pass the plain order check of test-support/sets.ts, which imports nothing, and
// compares what the rule says on a day with the plain earliest date of each set. What may stay open, whose source
// the day carries and which state each date has are worked out here from the note and its sets, never from the
// answer that is checked.

const calendar = nyseRulesCalendar();
// packages/core keeps `types` empty, so the console has no declarations.
const print = (text: string): void => (globalThis as unknown as { console: { log(text: string): void } }).console.log(text);
const SEED = 9201;
const NOTES = 2000;
const PER_CASE = 40;

const MILLIS = 86400000;

function serial(isoDay: string): number {
  return Date.UTC(Number(isoDay.slice(0, 4)), Number(isoDay.slice(5, 7)) - 1, Number(isoDay.slice(8, 10))) / MILLIS;
}

function iso(day: number): string {
  return new Date(day * MILLIS).toISOString().slice(0, 10);
}

const BASE = serial("2026-03-02");

// ---- The made-up notes.

type Random = () => number;

function seeded(seed: number): Random {
  let state = (seed % 2147483646) + 1;
  const draw = (): number => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  for (let warm = 0; warm < 8; warm += 1) draw();
  return draw;
}

function int(random: Random, low: number, high: number): number {
  return low + Math.floor(random() * (high - low + 1));
}

type Given =
  | { kind: "day"; day: number; status: Sourced }
  | { kind: "conflict"; days: { day: number; status: Sourced }[] }
  | { kind: "missing" };

interface Model {
  list: boolean;
  trade: Given;
  settlement: Given;
  first: Given;
  listed: Given[];
  final: Given;
  /** The document has no final valuation term at all. Otherwise a missing one is marked unknown. */
  finalAbsent: boolean;
  maturity: Given;
  frequency: "monthly" | "quarterly" | null;
  shape: "drawn" | "estimate-on-maturity" | "last-in-conflict";
}

function statusOf(random: Random, mayBePlan: boolean): Sourced {
  const roll = random();
  if (roll < 0.55) return "primary";
  if (roll < 0.67) return "document";
  if (roll < 0.79) return "advisor";
  if (roll < 0.88) return "user";
  if (!mayBePlan) return "primary";
  return roll < 0.96 ? "estimate" : "assumed";
}

function sourcesOf(random: Random): Sourced[] {
  const pool: Sourced[] = ["primary", "primary-b", "document", "advisor", "user"];
  for (let at = pool.length - 1; at > 0; at -= 1) {
    const other = int(random, 0, at);
    const held = pool[at] as Sourced;
    pool[at] = pool[other] as Sourced;
    pool[other] = held;
  }
  return pool;
}

interface Draw {
  mayBePlan: boolean;
  mayMiss: boolean;
  reach: number;
}

function drawn(random: Random, day: number, draw: Draw): Given {
  const roll = random();
  if (draw.mayMiss && roll < 0.09) return { kind: "missing" };
  if (roll < 0.3) {
    const sources = sourcesOf(random);
    const sameDay = random() < 0.18;
    const count = random() < 0.7 ? 2 : 3;
    const days = [{ day, status: sources[0] as Sourced }];
    for (let at = 1; at < count; at += 1) {
      const shift = sameDay ? 0 : int(random, 1, random() < 0.6 ? 6 : draw.reach) * (random() < 0.5 ? -1 : 1);
      days.push({ day: day + shift, status: sources[at] as Sourced });
    }
    return { kind: "conflict", days };
  }
  const jitter = random() < 0.06 ? int(random, 1, 3) * (random() < 0.5 ? -1 : 1) : 0;
  return { kind: "day", day: day + jitter, status: statusOf(random, draw.mayBePlan) };
}

function drawnFinal(random: Random, day: number, reach: number): { final: Given; absent: boolean } {
  const roll = random();
  if (roll < 0.25) return { final: { kind: "missing" }, absent: true };
  if (roll < 0.33) return { final: { kind: "missing" }, absent: false };
  return { final: drawn(random, day, { mayBePlan: true, mayMiss: false, reach }), absent: false };
}

function plainDay(day: number): Given {
  return { kind: "day", day, status: "primary" };
}

/** At most two dates of a note are missing, so that the sets stay few. The ones past that become single days. */
function capMissing(model: Model, base: { trade: number; settlement: number; first: number; listed: number[]; maturity: number }): void {
  let missing = model.final.kind === "missing" ? 1 : 0;
  const keep = (given: Given, day: number): Given => {
    if (given.kind !== "missing") return given;
    missing += 1;
    return missing > 2 ? plainDay(day) : given;
  };
  model.first = keep(model.first, base.first);
  model.listed = model.listed.map((given, at) => keep(given, base.listed[at] as number));
  model.maturity = keep(model.maturity, base.maturity);
  model.settlement = keep(model.settlement, base.settlement);
  model.trade = keep(model.trade, base.trade);
  // Without a list, a missing first observation and a missing maturity at once would ask for one schedule per pair.
  if (!model.list && model.first.kind === "missing" && model.maturity.kind === "missing") model.maturity = plainDay(base.maturity);
}

function listModel(random: Random, special: boolean): Model {
  const trade = BASE + int(random, 0, 300);
  const settlement = trade + int(random, 0, 2);
  const first = settlement + int(random, 1, 4);
  const listed: number[] = [first + int(random, 0, 2)];
  const count = int(random, 2, 4);
  for (let at = 1; at < count; at += 1) listed.push((listed[at - 1] as number) + int(random, 1, 5));
  const final = (listed[count - 1] as number) + int(random, 0, 3);
  const maturity = final + int(random, 0, 3);
  const withFinal = drawnFinal(random, final, 6);
  const model: Model = {
    list: true,
    trade: drawn(random, trade, { mayBePlan: false, mayMiss: random() < 0.4, reach: 6 }),
    settlement: drawn(random, settlement, { mayBePlan: false, mayMiss: random() < 0.4, reach: 6 }),
    first: drawn(random, first, { mayBePlan: true, mayMiss: true, reach: 6 }),
    listed: listed.map((day) => drawn(random, day, { mayBePlan: true, mayMiss: true, reach: 6 })),
    final: withFinal.final,
    finalAbsent: withFinal.absent,
    maturity: drawn(random, maturity, { mayBePlan: true, mayMiss: true, reach: 6 }),
    frequency: "quarterly",
    shape: "drawn",
  };
  if (special) {
    // No final valuation date, and a last observation in conflict that may have passed already.
    const last = listed[count - 1] as number;
    const sources = sourcesOf(random);
    model.listed[count - 1] = {
      kind: "conflict",
      days: [
        { day: last, status: sources[0] as Sourced },
        { day: last + int(random, 2, 5), status: sources[1] as Sourced },
      ],
    };
    model.final = { kind: "missing" };
    model.finalAbsent = random() < 0.5;
    model.maturity = plainDay(last + int(random, 6, 9));
    model.shape = "last-in-conflict";
  }
  capMissing(model, { trade, settlement, first, listed, maturity });
  return model;
}

const scratch: Terms = loadMinimal();
const generatedCache = new Map<string, number[] | null>();

/** The later observations that keel's schedule works out from one first observation day and one maturity day. */
function generatedFrom(first: number, maturity: number, frequency: "monthly" | "quarterly"): number[] | null {
  const key = `${first} ${maturity} ${frequency}`;
  const held = generatedCache.get(key);
  if (held !== undefined) return held;
  scratch.dates.first_call_observation = { value: iso(first), status: "primary", source: "supplement" };
  scratch.dates.maturity = { value: iso(maturity), status: "primary", source: "supplement" };
  scratch.call.frequency = { value: frequency, status: "primary", source: "supplement" };
  const schedule = observationSchedule(scratch, calendar);
  const days = schedule.kind === "estimated" ? schedule.entries.slice(1).map((entry) => serial(entry.date)) : null;
  generatedCache.set(key, days);
  return days;
}

function plainModel(random: Random, special: boolean): Model {
  const trade = BASE + int(random, 0, 300);
  const settlement = trade + int(random, 0, 3);
  const first = settlement + int(random, 1, 30);
  const maturity = first + int(random, 45, 150);
  const final = maturity - int(random, 0, 12);
  const roll = random();
  const frequency = roll < 0.6 ? "monthly" : roll < 0.85 ? "quarterly" : null;
  if (special) {
    // No final valuation date, and an estimated observation on the maturity day.
    const later = generatedFrom(first, first + 200, "monthly");
    if (later === null) throw new Error("no schedule for the special shape");
    return {
      list: false,
      trade: plainDay(trade),
      settlement: plainDay(settlement),
      first: { kind: "day", day: first, status: statusOf(random, true) },
      listed: [],
      final: { kind: "missing" },
      finalAbsent: random() < 0.5,
      maturity: plainDay(later[int(random, 1, 3)] as number),
      frequency: "monthly",
      shape: "estimate-on-maturity",
    };
  }
  const withFinal = drawnFinal(random, final, 40);
  const model: Model = {
    list: false,
    trade: drawn(random, trade, { mayBePlan: false, mayMiss: random() < 0.3, reach: 6 }),
    settlement: drawn(random, settlement, { mayBePlan: false, mayMiss: random() < 0.3, reach: 6 }),
    first: drawn(random, first, { mayBePlan: true, mayMiss: random() < 0.6, reach: 40 }),
    listed: [],
    final: withFinal.final,
    finalAbsent: withFinal.absent,
    maturity: drawn(random, maturity, { mayBePlan: true, mayMiss: random() < 0.6, reach: 40 }),
    frequency,
    shape: "drawn",
  };
  capMissing(model, { trade, settlement, first, listed: [], maturity });
  return model;
}

function specOf(given: Given): DateSpec {
  const dayOf = (item: { day: number; status: Sourced }): Day => (item.status === "primary" ? iso(item.day) : { day: iso(item.day), status: item.status });
  if (given.kind === "missing") return null;
  if (given.kind === "day") return dayOf(given);
  return { conflict: given.days.map(dayOf) };
}

function editOf(model: Model): NoteEdit {
  const edit: NoteEdit = {
    trade: specOf(model.trade),
    settlement: specOf(model.settlement),
    first: specOf(model.first),
    maturity: specOf(model.maturity),
    frequency: model.frequency,
  };
  if (model.list) edit.listed = model.listed.map(specOf);
  if (!model.finalAbsent) edit.final = specOf(model.final);
  return edit;
}

// ---- The sets of a note.

type Stop = { code: "input-unknown" | "input-conflict"; path: "dates.first_call_observation" | "dates.maturity" | "call.frequency" };

/**
 * Where keel's schedule stops on a note without a list, read from the note and from nothing that the rule says.
 * The schedule needs the first observation field, the maturity and the call frequency. It stops at the first of
 * them that is not one plain day: a date that the note does not give, and a date in conflict, also when its
 * candidates all give one day. `null` means that the schedule can be worked out.
 */
function scheduleStop(model: Model): Stop | null {
  const codeOf = (given: Given): Stop["code"] | null => (given.kind === "missing" ? "input-unknown" : given.kind === "conflict" ? "input-conflict" : null);
  const first = codeOf(model.first);
  if (first !== null) return { code: first, path: "dates.first_call_observation" };
  const maturity = codeOf(model.maturity);
  if (maturity !== null) return { code: maturity, path: "dates.maturity" };
  if (model.frequency === null) return { code: "input-unknown", path: "call.frequency" };
  return null;
}

function distinctDays(given: Given): number[] {
  if (given.kind === "missing") return [];
  const days = given.kind === "day" ? [given.day] : given.days.map((item) => item.day);
  return [...new Set(days)].sort((left, right) => left - right);
}

/** A date with one single day. Candidates that all give the same day count as that one day. */
function single(given: Given): boolean {
  return distinctDays(given).length === 1;
}

/** From least to most certain. Written out here and not read from the rule. */
const CERTAINTY: readonly DaySource[] = ["estimate", "assumed", "user", "advisor", "document", "primary"];

function leastCertainOf(sources: readonly DaySource[]): DaySource | null {
  for (const source of CERTAINTY) if (sources.includes(source)) return source;
  return null;
}

/** The source of a date with one single day: the least certain of the sources that give it. A second primary source is primary. */
function sourceOf(given: Given): DaySource | null {
  if (given.kind === "missing" || !single(given)) return null;
  const statuses = given.kind === "day" ? [given.status] : given.days.map((item) => item.status);
  return leastCertainOf(statuses.map((status) => (status === "primary-b" ? "primary" : status)));
}

function allGiven(model: Model): Given[] {
  return [model.trade, model.settlement, model.first, ...model.listed, model.final, model.maturity];
}

interface Truth extends Outcome {
  set: DateSet;
  /** The call frequency is unknown, so later observations may fall on any day between the first one and the final valuation. */
  wild: boolean;
}

interface Slot {
  what: InPlay;
  index: number | null;
  given: Given;
  dayIn: (set: DateSet) => number;
  possible: Set<number>;
}

interface NoteCase {
  index: number;
  model: Model;
  terms: Terms;
  truths: Truth[];
  slots: Slot[];
  asked: number[];
  firstPossible: number[];
  /** The later observations of keel's schedule, where the note lets keel work it out. `held`: some set has it. */
  generated: { day: number; held: boolean }[];
}

interface Variant {
  /** Control: keep the sets that break the order too. */
  keepAll?: boolean;
  /** Control: leave out, for each missing date, the first day that the order allows for it. */
  dropFirstAllowed?: boolean;
  /** Control: a broken rule. */
  rule?: (note: NoteCase, today: string) => NextResult;
  /** Control: what each failing note broke. */
  messages?: string[];
}

function truthOf(model: Model, set: DateSet): Truth {
  if (set.listed !== null) return { set, observations: set.listed, final: set.final, maturity: set.maturity, wild: false };
  if (model.frequency === null) return { set, observations: [set.first], final: set.final, maturity: set.maturity, wild: true };
  const later = generatedFrom(set.first, set.maturity, model.frequency);
  if (later === null) {
    // Only a first observation after the maturity leaves no schedule, and only a control keeps such a set. The
    // check of the later observations leans on that: no made-up schedule leaves keel's calendar or collides.
    if (set.first <= set.maturity) throw new Error(`no schedule from ${iso(set.first)} to ${iso(set.maturity)}: it leaves the calendar or collides`);
    return { set, observations: [set.first], final: set.final, maturity: set.maturity, wild: false };
  }
  // An observation that keel's schedule worked out does not exist when it is later than the final valuation.
  const observations = [set.first, ...later.filter((day) => day <= set.final)];
  return { set, observations, final: set.final, maturity: set.maturity, wild: false };
}

function buildCase(index: number, model: Model, terms: Terms, variant: Variant): NoteCase {
  const given = allGiven(model);
  const known = given.flatMap(distinctDays);
  const missing = given.filter((item) => item.kind === "missing").length;
  // The window starts one day before the earliest date and ends far enough after the latest one for every
  // missing date to fall after it.
  const low = Math.min(...known) - 1;
  const high = Math.max(...known) + missing + 1;
  const window: number[] = [];
  for (let day = low; day <= high; day += 1) window.push(day);
  const daysOf = (item: Given): number[] => (item.kind === "missing" ? window : distinctDays(item));
  const shape: Shape = {
    trade: daysOf(model.trade),
    settlement: daysOf(model.settlement),
    first: daysOf(model.first),
    listed: model.list ? model.listed.map(daysOf) : null,
    final: daysOf(model.final),
    maturity: daysOf(model.maturity),
  };
  let sets = setsOf(shape, variant.keepAll === true);
  if (variant.dropFirstAllowed === true) {
    const readers: ((set: DateSet) => number)[] = [];
    if (model.trade.kind === "missing") readers.push((set) => set.trade);
    if (model.settlement.kind === "missing") readers.push((set) => set.settlement);
    if (model.first.kind === "missing") readers.push((set) => set.first);
    model.listed.forEach((item, at) => {
      if (item.kind === "missing") readers.push((set) => (set.listed as number[])[at] as number);
    });
    if (model.final.kind === "missing") readers.push((set) => set.final);
    if (model.maturity.kind === "missing") readers.push((set) => set.maturity);
    const firsts = readers.map((read) => Math.min(...sets.map(read)));
    sets = sets.filter((set) => readers.every((read, at) => read(set) !== firsts[at]));
  }
  const truths = sets.map((set) => truthOf(model, set));
  const slots: Slot[] = [];
  const slot = (what: InPlay, at: number | null, item: Given, dayIn: (set: DateSet) => number): void => {
    slots.push({ what, index: at, given: item, dayIn, possible: new Set(sets.map(dayIn)) });
  };
  if (model.list) model.listed.forEach((item, at) => slot("observation", at, item, (set) => (set.listed as number[])[at] as number));
  else slot("observation", 0, model.first, (set) => set.first);
  slot("final-valuation", null, model.final, (set) => set.final);
  slot("maturity", null, model.maturity, (set) => set.maturity);
  let asked: number[];
  if (model.list) asked = window;
  else {
    // A note without a list is asked on the day before, the day of and the day after its dates.
    const dates = new Set<number>(known);
    if (model.frequency !== null) {
      for (const first of distinctDays(model.first)) {
        for (const maturity of distinctDays(model.maturity)) {
          if (first > maturity) continue;
          const later = generatedFrom(first, maturity, model.frequency);
          if (later === null) throw new Error(`no schedule from ${iso(first)} to ${iso(maturity)}: it leaves the calendar or collides`);
          for (const day of later) dates.add(day);
        }
      }
    }
    const around = new Set<number>();
    for (const day of dates) for (const near of [day - 1, day, day + 1]) around.add(near);
    asked = [...around].sort((left, right) => left - right);
  }
  const firstPossible = [...new Set(sets.map((set) => set.first))];
  const generated = generatedOf(model).map((day) => ({ day, held: truths.some((truth) => truth.observations.indexOf(day) > 0) }));
  return { index, model, terms, truths, slots, asked, firstPossible, generated };
}

/**
 * The later observations that keel's schedule works out for a note without a list, whatever its final valuation
 * is. None when the schedule stops, and none when the first observation comes after the maturity.
 */
function generatedOf(model: Model): number[] {
  if (model.list || model.frequency === null || scheduleStop(model) !== null) return [];
  if (model.first.kind !== "day" || model.maturity.kind !== "day" || model.first.day > model.maturity.day) return [];
  return generatedFrom(model.first.day, model.maturity.day, model.frequency) ?? [];
}

// ---- The promises.

const PROMISES = [
  "settled: every set gives that date",
  "no later date: no set gives one",
  "day marked: every set gives it, except those with an earlier final valuation",
  "only the observation marked: every set gives the day",
  "open: two sets give different next dates",
  "open, exempt: an open date has one possible day left, before every date with one single day",
  "open, exempt: later observations that keel cannot work out, up to their last possible day and before every date with one single day",
  "possible days: every candidate that fits",
  "possible days: the earliest day from today on",
  "named: it happens on that day in every set",
  "named: what happens on that day in every set has its name",
  "source: the least certain of what is named on that day",
  "source: the least certain of all on that day, when nothing is named",
  "named, a marked observation: in every set with a later final valuation",
  "same day: the named date falls on that day in some set",
  "same day: a date in conflict on that day in some sets has a sentence",
  "big line counts: each date is today or later, and a set holds it",
  "a day that no set holds does not fit",
  "clash: no set is left",
  "no clash: a set is left",
  "NOT CALLED: no set has an observation or a final valuation yet",
  "the dates: each has its day, its source and its state from the note",
  "the dates: one is next",
  "the dates: one from keel's schedule is left out",
  "the dates: a date without a single day has passed",
  "a place that a clash or the call status names is a place of the note",
] as const;

type Promise = (typeof PROMISES)[number];

interface Tally {
  drawn: number;
  refused: number;
  withList: number;
  withoutList: number;
  shapes: Record<Model["shape"], number>;
  conflicts: number;
  missing: number;
  twoSources: number;
  firstFieldVaried: number;
  days: number;
  sets: number;
  /** Notes without a list whose schedule keel can work out, and those on which it stops, by the input and the code. */
  workedOut: number;
  stops: Record<string, Set<number>>;
  promises: Record<Promise, { days: number; notes: Set<number> }>;
}

const STOPS = [
  "input-unknown dates.first_call_observation",
  "input-conflict dates.first_call_observation",
  "input-unknown dates.maturity",
  "input-conflict dates.maturity",
  "input-unknown call.frequency",
] as const;

function emptyTally(): Tally {
  const promises = {} as Record<Promise, { days: number; notes: Set<number> }>;
  for (const promise of PROMISES) promises[promise] = { days: 0, notes: new Set() };
  return {
    drawn: 0,
    refused: 0,
    withList: 0,
    withoutList: 0,
    shapes: { drawn: 0, "estimate-on-maturity": 0, "last-in-conflict": 0 },
    conflicts: 0,
    missing: 0,
    twoSources: 0,
    firstFieldVaried: 0,
    days: 0,
    sets: 0,
    workedOut: 0,
    stops: Object.fromEntries(STOPS.map((name) => [name, new Set<number>()])),
    promises,
  };
}

class Broken extends Error {}

const NAME_LISTS: readonly string[] = ["", "observation", "final-valuation", "maturity", "observation maturity", "final-valuation maturity"];

function checkDays(note: NoteCase, slot: Slot, days: readonly CandidateDay[], today: number): { unfit: boolean; passed: boolean } {
  const expected = distinctDays(slot.given);
  const given = days.map((item) => serial(item.date));
  if (given.join(" ") !== expected.join(" ")) throw new Broken("the days of a date in conflict are not its candidates");
  let unfit = false;
  let passed = false;
  for (const item of days) {
    const day = serial(item.date);
    if (item.fits !== slot.possible.has(day)) throw new Broken(`fits is wrong for ${item.date}`);
    if (item.passed !== day < today) throw new Broken(`passed is wrong for ${item.date}`);
    if (!item.fits) unfit = true;
    if (item.passed) passed = true;
  }
  return { unfit, passed };
}

function slotOf(note: NoteCase, what: InPlay, index: number | null): Slot {
  const found = note.slots.find((slot) => slot.what === what && slot.index === index);
  if (found === undefined) throw new Broken(`the answer names ${what} ${index}, which the note does not have`);
  return found;
}

/** True when a later observation that keel cannot work out could fall from `from` on and before `before`. */
function wildBetween(truth: Truth, from: number, before: number): boolean {
  if (!truth.wild) return false;
  const first = Math.max(from, truth.set.first + 1);
  const last = Math.min(before - 1, truth.final - 1);
  return first <= last;
}

/**
 * The earliest day, from today on, of a date in play with one single day: a date that the note gives as one day,
 * or an observation of keel's schedule that some set has. Infinity when none is left.
 */
function earliestSingle(note: NoteCase, today: number): number {
  let earliest = Infinity;
  for (const slot of note.slots) {
    if (!single(slot.given)) continue;
    const day = distinctDays(slot.given)[0] as number;
    if (day >= today && day < earliest) earliest = day;
  }
  for (const item of note.generated) if (item.held && item.day >= today && item.day < earliest) earliest = item.day;
  return earliest;
}

/**
 * The last possible day of the later observations that keel cannot work out, by rule 7: the day before the final
 * valuation's latest possible day, or the maturity's latest possible day when the note does not give the final
 * valuation. A maturity that the note does not give either has no latest day.
 */
function lastLater(note: NoteCase): number {
  if (note.model.final.kind !== "missing") return Math.max(...slotOf(note, "final-valuation", null).possible) - 1;
  if (note.model.maturity.kind === "missing") return Infinity;
  return Math.max(...slotOf(note, "maturity", null).possible);
}

function briefOf(item: Pick<NoteDay, "what" | "index" | "origin" | "given" | "date" | "source" | "state">): string {
  return `${item.what} ${item.index ?? "-"} ${item.origin} ${item.given} ${item.date ?? "-"} ${item.source ?? "-"} ${item.state}`;
}

/**
 * Every date of the note on a day, as the answer must list it: the observations in their order, the final
 * valuation, the maturity, each with its day, its source and its state. `settled` is the day of a settled next
 * date, which the caller has held against every set, or null. With a clash nothing is next and nothing is left out.
 */
function datesOf(note: NoteCase, today: number, settled: number | null): string[] {
  const clash = note.truths.length === 0;
  const dayState = (day: number): NoteDay["state"] => (day < today ? "passed" : !clash && day === settled ? "next" : "ahead");
  const lines: string[] = [];
  const line = (slot: Slot, origin: NoteDay["origin"]): void => {
    const day = single(slot.given) ? (distinctDays(slot.given)[0] as number) : null;
    let state: NoteDay["state"];
    if (day !== null) state = dayState(day);
    else state = !clash && Math.max(...slot.possible) < today ? "passed" : "open";
    const given = day !== null ? "day" : slot.given.kind === "missing" ? "missing" : "conflict";
    lines.push(briefOf({ what: slot.what, index: slot.index, origin, given, date: day === null ? null : iso(day), source: sourceOf(slot.given), state }));
  };
  for (const slot of note.slots) if (slot.what === "observation") line(slot, note.model.list ? "listed" : "stated");
  note.generated.forEach((item, at) => {
    const state = !clash && !item.held ? "left-out" : dayState(item.day);
    lines.push(briefOf({ what: "observation", index: at + 1, origin: "generated", given: "day", date: iso(item.day), source: "estimate", state }));
  });
  line(slotOf(note, "final-valuation", null), "term");
  line(slotOf(note, "maturity", null), "term");
  return lines;
}

/** A place that a clash or the call status names: an observation only with a place in the note's own list. */
function checkPlace(note: NoteCase, ref: ChainRef): void {
  if (ref.what !== "observation") {
    if (ref.index !== null) throw new Broken(`${ref.what} is named with a place`);
    return;
  }
  const places = note.model.list ? note.model.listed.length : 0;
  if (ref.index === null || !Number.isInteger(ref.index) || ref.index < 0 || ref.index >= places) {
    throw new Broken(`observation ${ref.index} is named, and the note lists ${places}`);
  }
}

function checkDay(note: NoteCase, today: number, variant: Variant, tally: Tally): void {
  const answer = variant.rule === undefined ? nextDate(note.terms, calendar, iso(today)) : variant.rule(note, iso(today));
  if (!answer.ok) throw new Broken("no answer");
  const hit = (promise: Promise): void => {
    tally.promises[promise].days += 1;
    tally.promises[promise].notes.add(note.index);
  };
  const next = answer.next;
  const truths = note.truths;
  tally.days += 1;

  // Every date of the note has its day, its source and its state, whatever the next date is.
  const checkDates = (settled: number | null): void => {
    const expected = datesOf(note, today, settled);
    const given = answer.dates.map(briefOf);
    for (let at = 0; at < Math.max(expected.length, given.length); at += 1) {
      if (given[at] !== expected[at]) throw new Broken(`date ${at} is "${given[at]}", and the note gives "${expected[at]}"`);
    }
    const leftOut = expected.filter((item) => item.endsWith(" left-out")).length;
    if (answer.leftOut !== leftOut) throw new Broken(`${answer.leftOut} dates are counted as left out, and the note leaves out ${leftOut}`);
    hit("the dates: each has its day, its source and its state from the note");
    if (expected.some((item) => item.endsWith(" next"))) hit("the dates: one is next");
    if (leftOut > 0) hit("the dates: one from keel's schedule is left out");
    if (expected.some((item) => item.endsWith(" - - passed"))) hit("the dates: a date without a single day has passed");
  };
  if (answer.call.status === "unknown" && answer.call.why === "unfit-passed") {
    checkPlace(note, { what: answer.call.what, index: answer.call.index });
    hit("a place that a clash or the call status names is a place of the note");
  }

  // The dates clash exactly when no set is left.
  if ((next.kind === "clash") !== (truths.length === 0)) throw new Broken(`clash is ${next.kind === "clash"}, and ${truths.length} sets are left`);
  if (next.kind === "clash") {
    hit("clash: no set is left");
    if (answer.call.status === "not-called") throw new Broken("NOT CALLED on dates that clash");
    if (next.clash.form !== "together") {
      checkPlace(note, next.clash.first);
      checkPlace(note, next.clash.second);
      hit("a place that a clash or the call status names is a place of the note");
    }
    checkDates(null);
    return;
  }
  hit("no clash: a set is left");

  if (next.kind === "settled") {
    const day = serial(next.date);
    if (day < today) throw new Broken("a settled date in the past");
    if (next.daysAway !== day - today) throw new Broken("the days away are wrong");
    if (next.observationMarked || next.dayMarked) {
      // Rule 8's mark excuses sets below, so the note decides whether it may stand: no list, no final valuation
      // date, and an observation from keel's schedule on that day in some set.
      if (note.model.list || note.model.final.kind !== "missing") throw new Broken("rule 8's mark on a note that has a list or gives its final valuation");
      if (!truths.some((truth) => truth.observations.indexOf(day) > 0)) throw new Broken("rule 8's mark, and no set has an observation from keel's schedule on that day");
    }
    let earlierFinal = 0;
    for (const truth of truths) {
      if (next.dayMarked && truth.final < day) {
        earlierFinal += 1;
        continue;
      }
      if (plainNext(truth, today) !== day) throw new Broken(`a set gives ${plainNext(truth, today)} and not the settled ${day}`);
      if (wildBetween(truth, today, day)) throw new Broken("a later observation could come before the settled date");
    }
    if (next.dayMarked) {
      if (!next.observationMarked) throw new Broken("the day is marked and the observation is not");
      if (earlierFinal === 0) throw new Broken("the day is marked, and no set has an earlier final valuation");
      hit("day marked: every set gives it, except those with an earlier final valuation");
    } else {
      hit("settled: every set gives that date");
      if (next.observationMarked) hit("only the observation marked: every set gives the day");
    }
    // The names stand in the order observation, final valuation, maturity, each once, and an observation on the
    // final valuation's own day is the final valuation: six lists in all, and the app has words for no other.
    if (!NAME_LISTS.includes(next.names.join(" "))) throw new Broken(`the names are "${next.names.join(" ")}", which is none of the six lists`);
    for (const name of next.names) {
      const marked = name === "observation" && next.observationMarked;
      for (const truth of truths) {
        const happens = happensOn(truth, day);
        if (marked) {
          if (truth.final > day && !happens.observation) throw new Broken("a marked observation is missing from a set with a later final valuation");
          continue;
        }
        const there = name === "observation" ? happens.observation : name === "final-valuation" ? happens.final : happens.maturity;
        if (!there) throw new Broken(`${name} is named and does not happen on that day in a set`);
      }
      hit(marked ? "named, a marked observation: in every set with a later final valuation" : "named: it happens on that day in every set");
    }
    // What happens on that day in every set has its name. A date in conflict or not given keeps out of the names,
    // also when the order leaves it only that day, so a name that such a date could carry is not asked for.
    for (const name of ["observation", "final-valuation", "maturity"] as const) {
      if (next.names.includes(name)) continue;
      if (note.slots.some((slot) => slot.what === name && !single(slot.given) && slot.possible.has(day))) continue;
      const inEvery = truths.every((truth) => {
        const happens = happensOn(truth, day);
        return name === "observation" ? happens.observation : name === "final-valuation" ? happens.final : happens.maturity;
      });
      if (inEvery) throw new Broken(`${name} happens on that day in every set and is not named`);
    }
    hit("named: what happens on that day in every set has its name");
    // The source is the least certain among the things that are named on that day, or among all things on it
    // when none is named. The things are the dates that the note gives as that one day, and an observation of
    // keel's schedule on it, which is an estimate.
    const onDay: { what: InPlay; source: DaySource }[] = [];
    for (const slot of note.slots) {
      const source = sourceOf(slot.given);
      if (source !== null && distinctDays(slot.given)[0] === day) onDay.push({ what: slot.what, source });
    }
    if (note.generated.some((item) => item.held && item.day === day)) onDay.push({ what: "observation", source: "estimate" });
    const counted = next.names.length > 0 ? onDay.filter((item) => next.names.includes(item.what)) : onDay;
    const source = leastCertainOf(counted.map((item) => item.source));
    if (source === null) throw new Broken("the settled day has nothing with one single day that could give its source");
    if (next.source !== source) throw new Broken(`the source is ${next.source}, and the least certain on that day is ${source}`);
    hit(next.names.length > 0 ? "source: the least certain of what is named on that day" : "source: the least certain of all on that day, when nothing is named");
    const same = next.sameDay;
    if (same !== null) {
      if (same.why === "conflict") {
        const slot = slotOf(note, same.what, same.index);
        if (!slot.possible.has(day)) throw new Broken("the same-day sentence names a date that no set puts on that day");
        if (checkDays(note, slot, same.days, today).unfit) hit("a day that no set holds does not fit");
      } else {
        if (note.model.final.kind !== "missing") throw new Broken("the same-day sentence says that the final valuation is missing");
        if (!truths.some((truth) => truth.final === day)) throw new Broken("no set puts the missing final valuation on that day");
      }
      hit("same day: the named date falls on that day in some set");
    }
    for (const slot of note.slots) {
      if (slot.given.kind !== "conflict" || single(slot.given)) continue;
      if (slot.possible.has(day) && slot.possible.size > 1) {
        if (same === null) throw new Broken("a date in conflict falls on the settled day in some sets, and no sentence says so");
        hit("same day: a date in conflict on that day in some sets has a sentence");
      }
    }
  } else if (next.kind === "none") {
    for (const truth of truths) {
      if (plainNext(truth, today) !== null) throw new Broken("no later date, and a set gives one");
      if (wildBetween(truth, today, truth.final)) throw new Broken("no later date, and a later observation could still come");
    }
    hit("no later date: no set gives one");
  } else {
    const first = next.first;
    if (first.what === "later-observations") {
      if (note.model.list) throw new Broken("later observations are open on a note with a list");
      // Whether keel can work out the later observations is decided from the note, never from the answer that
      // is checked here. With the first observation field, the maturity and the frequency each given as one
      // plain day, the schedule stands, and an open answer on the later observations is a broken promise.
      const stop = scheduleStop(note.model);
      if (stop === null) throw new Broken("later observations are open, and the note gives the first observation, the maturity and the frequency, each as one plain value");
      const reason = first.reason;
      if (reason.code !== stop.code || !("path" in reason) || reason.path !== stop.path) {
        throw new Broken(`later observations are open for ${JSON.stringify(reason)}, and the note stops the schedule at ${stop.code} ${stop.path}`);
      }
      (tally.stops[`${stop.code} ${stop.path}`] as Set<number>).add(note.index);
      const start = Math.min(...note.firstPossible) + (note.model.first.kind === "missing" ? 0 : 1);
      const earliest = Math.max(today, start);
      if (serial(first.earliest) !== earliest) throw new Broken("the earliest day of the later observations is wrong");
      // Rules 6 and 7, from the note and its sets: a later observation can still come, and it would come before
      // every date in play that has one single day. On such a day itself, and after their last day, nothing is open.
      if (earliest > lastLater(note)) throw new Broken("later observations are open after their last possible day");
      if (earliest >= earliestSingle(note, today)) throw new Broken("later observations are open, and a date with one single day comes first or on the same day");
      hit("open, exempt: later observations that keel cannot work out, up to their last possible day and before every date with one single day");
    } else {
      const slot = slotOf(note, first.what, first.index);
      if (first.why === "conflict") {
        if (slot.given.kind !== "conflict" || single(slot.given)) throw new Broken("a date with one day is open as a conflict");
        const flags = checkDays(note, slot, first.days, today);
        hit("possible days: every candidate that fits");
        if (flags.unfit) hit("a day that no set holds does not fit");
        if (!flags.unfit && !flags.passed) hit("big line counts: each date is today or later, and a set holds it");
      } else {
        if (slot.given.kind !== "missing") throw new Broken("a date that the note gives is open as missing");
        let earliest: number | null = null;
        for (const day of slot.possible) if (day >= today && (earliest === null || day < earliest)) earliest = day;
        if (earliest === null || serial(first.earliest) !== earliest) throw new Broken(`the earliest day is ${first.earliest}, and the sets give ${earliest}`);
        hit("possible days: the earliest day from today on");
      }
      // A note is exempt while any of its open dates has only one possible day left, and only while that day
      // comes before every date in play that has one single day: on such a day itself the next date is settled.
      const before = earliestSingle(note, today);
      const oneLeft = note.slots.filter((item) => !single(item.given) && item.possible.size === 1 && [...item.possible].every((day) => day >= today));
      if (oneLeft.some((item) => [...item.possible].every((day) => day < before))) {
        hit("open, exempt: an open date has one possible day left, before every date with one single day");
      } else {
        const different = new Set(truths.map((truth) => plainNext(truth, today)));
        if (different.size < 2) {
          if (oneLeft.length > 0) throw new Broken("the next date is open for a date with one possible day left, and a date with one single day comes first or on the same day");
          throw new Broken("the next date is open, and every set gives the same one");
        }
        hit("open: two sets give different next dates");
      }
    }
  }

  if (answer.call.status === "not-called") {
    for (const truth of truths) {
      if (somethingObserved(truth, today)) throw new Broken("NOT CALLED, and a set has an observation or a final valuation today or earlier");
    }
    hit("NOT CALLED: no set has an observation or a final valuation yet");
  }
  checkDates(next.kind === "settled" ? serial(next.date) : null);
}

/** The note with this number, drawn again from its own seed until the loader takes it. */
function noteAt(index: number, variant: Variant, tally: Tally): NoteCase {
  const random = seeded(SEED * 7919 + index * 104729);
  const special = index % 20 >= 18;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const model = index % 2 === 0 ? listModel(random, special) : plainModel(random, special);
    tally.drawn += 1;
    const loaded = tryNote(editOf(model));
    if (!loaded.ok) {
      tally.refused += 1;
      continue;
    }
    if (model.list) tally.withList += 1;
    else tally.withoutList += 1;
    tally.shapes[model.shape] += 1;
    const given = allGiven(model);
    if (given.some((item) => item.kind === "conflict" && !single(item))) tally.conflicts += 1;
    if (given.some((item) => item.kind === "missing")) tally.missing += 1;
    if (given.some((item) => item.kind === "conflict" && single(item))) tally.twoSources += 1;
    if (model.first.kind !== "day") tally.firstFieldVaried += 1;
    if (!model.list && scheduleStop(model) === null) {
      // The check of the later observations leans on this: with all three inputs given, keel's schedule stands
      // unless the first observation comes after the maturity, and then the dates clash.
      const schedule = observationSchedule(loaded.terms, calendar);
      const anchorLate = schedule.kind === "unavailable" && schedule.reasons.length === 1 && schedule.reasons[0]?.code === "anchor-after-maturity";
      if (schedule.kind !== "estimated" && !anchorLate) throw new Error(`note ${index}: the made-up schedule is ${JSON.stringify(schedule)}`);
      tally.workedOut += 1;
    }
    return buildCase(index, model, loaded.terms, variant);
  }
  throw new Error(`note ${index} did not load in 50 draws`);
}

function runNotes(from: number, to: number, variant: Variant, tally: Tally): number {
  let broken = 0;
  for (let index = from; index < to; index += 1) {
    const note = noteAt(index, variant, tally);
    tally.sets += note.truths.length;
    let asked = note.asked[0] as number;
    try {
      for (const today of note.asked) {
        asked = today;
        checkDay(note, today, variant, tally);
      }
    } catch (error) {
      if (!(error instanceof Broken)) throw error;
      if (variant.keepAll === undefined && variant.dropFirstAllowed === undefined && variant.rule === undefined) {
        throw new Error(`note ${index} on ${iso(asked)}: ${error.message}\n${JSON.stringify(editOf(note.model))}`);
      }
      variant.messages?.push(error.message);
      broken += 1;
    }
  }
  return broken;
}

describe("the outcome test: the rule against every set of single dates", () => {
  const tally = emptyTally();

  for (let from = 0; from < NOTES; from += PER_CASE) {
    test(`notes ${from} to ${from + PER_CASE - 1}`, () => {
      expect(runNotes(from, from + PER_CASE, {}, tally)).toBe(0);
    });
  }

  test("the counts: every promise was reached, on notes of every kind", () => {
    const lines = [
      `notes ${tally.withList + tally.withoutList}: ${tally.withList} with a list, ${tally.withoutList} without`,
      `drawn ${tally.drawn}, refused by the loader ${tally.refused}`,
      `with a date in conflict ${tally.conflicts}, with a missing date ${tally.missing}, with one day from two sources ${tally.twoSources}`,
      `first observation field in conflict, missing or from two sources ${tally.firstFieldVaried}`,
      `estimated observation on the maturity day ${tally.shapes["estimate-on-maturity"]}, last observation in conflict ${tally.shapes["last-in-conflict"]}`,
      `days asked ${tally.days}, sets kept ${tally.sets}`,
      `without a list, keel can work out the schedule of ${tally.workedOut} notes; later observations open by ${STOPS.map((name) => `${name} ${(tally.stops[name] as Set<number>).size}`).join(", ")}`,
      ...PROMISES.map((promise) => `${promise}: ${tally.promises[promise].notes.size} notes, ${tally.promises[promise].days} days`),
    ];
    print(lines.join("\n"));
    expect(tally.withList).toBe(NOTES / 2);
    expect(tally.withoutList).toBe(NOTES / 2);
    expect(tally.conflicts).toBeGreaterThan(0);
    expect(tally.missing).toBeGreaterThan(0);
    expect(tally.twoSources).toBeGreaterThan(0);
    expect(tally.firstFieldVaried).toBeGreaterThan(0);
    expect(tally.shapes["estimate-on-maturity"]).toBeGreaterThan(0);
    expect(tally.shapes["last-in-conflict"]).toBeGreaterThan(0);
    expect(tally.workedOut).toBeGreaterThan(0);
    for (const name of STOPS) expect((tally.stops[name] as Set<number>).size, name).toBeGreaterThan(0);
    for (const promise of PROMISES) {
      expect(tally.promises[promise].days, promise).toBeGreaterThan(0);
      expect(tally.promises[promise].notes.size, promise).toBeGreaterThan(0);
    }
  });
});

describe("the outcome test fails when it is given something wrong", () => {
  const CONTROL = 120;

  test("the same notes pass as they are", () => {
    expect(runNotes(0, CONTROL, {}, emptyTally())).toBe(0);
  });

  test("control: sets that break the order are kept too", () => {
    const broken = runNotes(0, CONTROL, { keepAll: true }, emptyTally());
    print(`control, sets that break the order kept: ${broken} of ${CONTROL} notes fail`);
    expect(broken).toBeGreaterThan(0);
  });

  test("control: the first day that the order allows for each missing date is left out", () => {
    const broken = runNotes(0, CONTROL, { dropFirstAllowed: true }, emptyTally());
    print(`control, first allowed day of each missing date left out: ${broken} of ${CONTROL} notes fail`);
    expect(broken).toBeGreaterThan(0);
  });

  test("control: a broken rule counts one day from two sources as two days", () => {
    const twoDays = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled") return answer;
      const date = answer.next.date;
      const slot = note.slots.find((item) => item.given.kind === "conflict" && single(item.given) && iso(distinctDays(item.given)[0] as number) === date);
      if (slot === undefined) return answer;
      const day: CandidateDay = { date, fits: true, passed: false };
      return { ...answer, next: { kind: "open", first: { what: slot.what, index: slot.index, why: "conflict", days: [day, day] } } };
    };
    const broken = runNotes(0, CONTROL, { rule: twoDays }, emptyTally());
    print(`control, one day from two sources counted as two: ${broken} of ${CONTROL} notes fail`);
    expect(broken).toBeGreaterThan(0);
  });

  test("control: a broken rule says that keel cannot work out a monthly observation that falls today", () => {
    // The note gives the first observation, the maturity and a monthly frequency, so keel's schedule stands, and
    // today is one of its observations. The broken rule calls the later observations open all the same. The check
    // must not take that from the answer: it decides from the note whether the schedule can be worked out.
    let changed = 0;
    const laterOpen = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled") return answer;
      const next = answer.next;
      if (next.daysAway !== 0 || next.observationMarked || !next.names.includes("observation")) return answer;
      if (note.model.frequency !== "monthly" || !answer.dates.some((item) => item.origin === "generated" && item.date === next.date)) return answer;
      changed += 1;
      return { ...answer, next: { kind: "open", first: { what: "later-observations", earliest: today, reason: { code: "calendar-collision", date: today } } } };
    };
    const broken = runNotes(0, CONTROL, { rule: laterOpen }, emptyTally());
    print(`control, a monthly observation today called open: ${broken} of ${CONTROL} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBeGreaterThan(0);
  });

  // The three controls below change the answer only on the day itself of a date with one single day. Each keeps
  // the rest of the answer in step, so that only the promise named in its last line can catch it.
  const WIDE = 600;
  const noneNext = (answer: NextResult & { ok: true }): NoteDay[] => answer.dates.map((item) => (item.state === "next" ? { ...item, state: "ahead" } : item));

  test("control: a broken rule keeps the later observations open on the maturity day, after their last possible day", () => {
    // The call frequency is unknown, the note gives the final valuation, and today is the maturity day. The
    // later observations ended the day before the final valuation's latest possible day. The broken rule gives
    // the true reason and the right earliest day, and nothing in its answer shows that the days have run out.
    let changed = 0;
    const messages: string[] = [];
    const openTooLate = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.daysAway !== 0 || !answer.next.names.includes("maturity")) return answer;
      const stop = note.model.list ? null : scheduleStop(note.model);
      if (stop === null || stop.path !== "call.frequency" || note.model.final.kind === "missing") return answer;
      changed += 1;
      return { ...answer, next: { kind: "open", first: { what: "later-observations", earliest: today, reason: stop } }, dates: noneNext(answer) };
    };
    const broken = runNotes(0, WIDE, { rule: openTooLate, messages }, emptyTally());
    print(`control, later observations open on the maturity day after their last possible day: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBe(changed);
    expect(new Set(messages)).toEqual(new Set(["later observations are open after their last possible day"]));
  });

  test("control: a broken rule keeps the later observations open on the maturity day itself, when the note gives no final valuation", () => {
    // Without a final valuation the later observations run up to the maturity's latest possible day. On the
    // maturity day itself that day is settled, and the settled day does not count.
    let changed = 0;
    const messages: string[] = [];
    const openOnTheDay = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.daysAway !== 0 || !answer.next.names.includes("maturity")) return answer;
      const stop = note.model.list ? null : scheduleStop(note.model);
      if (stop === null || note.model.final.kind !== "missing") return answer;
      changed += 1;
      return { ...answer, next: { kind: "open", first: { what: "later-observations", earliest: today, reason: stop } }, dates: noneNext(answer) };
    };
    const broken = runNotes(0, WIDE, { rule: openOnTheDay, messages }, emptyTally());
    print(`control, later observations open on the maturity day itself: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBe(changed);
    expect(new Set(messages)).toEqual(new Set(["later observations are open, and a date with one single day comes first or on the same day"]));
  });

  test("control: a broken rule opens a date in conflict with one candidate that fits, on the settled day itself", () => {
    // Rule 12 keeps such a date open, and the test excuses it from the two different next dates. The excuse
    // ends where a date with one single day stands on that day or before it: there every set gives one next date.
    let changed = 0;
    const messages: string[] = [];
    const openOnTheDay = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.daysAway !== 0) return answer;
      const now = serial(today);
      const slot = note.slots.find((item) => item.given.kind === "conflict" && !single(item.given) && item.possible.size === 1 && item.possible.has(now));
      if (slot === undefined) return answer;
      changed += 1;
      const days = distinctDays(slot.given).map((day) => ({ date: iso(day), fits: slot.possible.has(day), passed: day < now }));
      return { ...answer, next: { kind: "open", first: { what: slot.what, index: slot.index, why: "conflict", days } }, dates: noneNext(answer) };
    };
    const broken = runNotes(0, WIDE, { rule: openOnTheDay, messages }, emptyTally());
    print(`control, a date in conflict with one candidate that fits opened on the settled day: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBe(changed);
    expect(new Set(messages)).toEqual(new Set(["the next date is open for a date with one possible day left, and a date with one single day comes first or on the same day"]));
  });

  // The three controls below leave the next date as it is, and change one thing that the answer says about it.
  test("control: a broken rule gives the source of the first thing on the day, when the day is today", () => {
    // Two things with one single day each stand on today, from two sources. The rule gives the least certain
    // source among those that are named. The broken rule gives the source of the one that comes first.
    let changed = 0;
    const messages: string[] = [];
    const firstSource = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.daysAway !== 0) return answer;
      const date = answer.next.date;
      const first = answer.dates.find((item) => item.date === date && item.state === "next" && item.source !== null);
      if (first === undefined || first.source === null || first.source === answer.next.source) return answer;
      changed += 1;
      return { ...answer, next: { ...answer.next, source: first.source } };
    };
    const broken = runNotes(0, WIDE, { rule: firstSource, messages }, emptyTally());
    print(`control, the source of the first thing on the day when it is today: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBe(changed);
    expect(messages.filter((message) => !message.startsWith("the source is "))).toEqual([]);
  });

  test("control: a broken rule takes the maturity's name away on its own day", () => {
    let changed = 0;
    const messages: string[] = [];
    const unnamed = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.daysAway !== 0 || !answer.next.names.includes("maturity")) return answer;
      changed += 1;
      return { ...answer, next: { ...answer.next, names: answer.next.names.filter((name) => name !== "maturity") } };
    };
    const broken = runNotes(0, WIDE, { rule: unnamed, messages }, emptyTally());
    print(`control, the maturity without its name on its own day: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBe(changed);
    expect(new Set(messages)).toEqual(new Set(["maturity happens on that day in every set and is not named"]));
  });

  test("control: a broken rule names the maturity before what shares its day", () => {
    let changed = 0;
    const messages: string[] = [];
    const turned = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.names.length !== 2) return answer;
      changed += 1;
      return { ...answer, next: { ...answer.next, names: [...answer.next.names].reverse() } };
    };
    const broken = runNotes(0, WIDE, { rule: turned, messages }, emptyTally());
    print(`control, the maturity named before what shares its day: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBeGreaterThan(0);
    expect(messages.filter((message) => !message.startsWith('the names are "maturity '))).toEqual([]);
  });

  test("control: a broken rule reads a maturity that is today as still ahead", () => {
    let changed = 0;
    const messages: string[] = [];
    const ahead = (note: NoteCase, today: string): NextResult => {
      const answer = nextDate(note.terms, calendar, today);
      if (!answer.ok || answer.next.kind !== "settled" || answer.next.daysAway !== 0) return answer;
      if (!answer.dates.some((item) => item.what === "maturity" && item.state === "next")) return answer;
      changed += 1;
      return { ...answer, dates: answer.dates.map((item) => (item.what === "maturity" && item.state === "next" ? { ...item, state: "ahead" } : item)) };
    };
    const broken = runNotes(0, WIDE, { rule: ahead, messages }, emptyTally());
    print(`control, a maturity that is today read as ahead: ${broken} of ${WIDE} notes fail, and the broken rule changed ${changed} answers`);
    expect(changed).toBeGreaterThan(0);
    expect(broken).toBe(changed);
    expect(messages.filter((message) => !/^date \d+ is "/.test(message))).toEqual([]);
  });
});
