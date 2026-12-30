import { loadTerms, nextDate, type NextResult, type Terms } from "@keel/core";
import { describe, expect, test } from "vitest";
import { addDaysIso, addMonthsIso, compareIso, parseIso, serialFromCivil } from "./dates.ts";
import { evaluateNote } from "./index.ts";
import { calendar, goldenIds, readGolden, repoRoot } from "./test-support/access.test.ts";

// packages/plugin-mln keeps `types` empty, so the node builtin has no declarations.
// @ts-expect-error TS2591
import { readFileSync as readText } from "node:fs";

const readFileSync = readText as (path: string, encoding: "utf8") => string;

// S92's rule against the payoff engine, in three ways: a walk over the golden notes, the order of the dates on
// made-up notes, and the call status on made-up notes.

const nyse = calendar();
// packages/plugin-mln keeps `types` empty, so the console has no declarations.
const print = (text: string): void => (globalThis as unknown as { console: { log(text: string): void } }).console.log(text);

function ruleOn(terms: Terms, today: string): Extract<NextResult, { ok: true }> {
  const answer = nextDate(terms, nyse, today);
  if (!answer.ok) throw new Error(`the rule gave no answer on ${today}`);
  return answer;
}

// ---- The golden notes, each from its trade date to its maturity date.

const GOLDEN = [
  "g01-called-first",
  "g02-called-second",
  "g03-live",
  "g04-final-above-call",
  "g05-final-fixed-par",
  "g06-final-below-boundary",
  "g07-final-deep",
  "g08-unknown-missing",
  "g09-unknown-conflict",
  "g10-truncate-provisional",
  "g11-estimated-stop",
  "g12-listed-after-final",
  "g13-year-10000-slot",
];

interface Walk {
  notes: string[];
  days: number;
  engineNames: number;
  sameDate: number;
  observedToday: number;
  live: number;
  unknown: number;
  refused: number;
  refusedBy: Set<string>;
  notCalled: number;
}

const walk: Walk = {
  notes: [],
  days: 0,
  engineNames: 0,
  sameDate: 0,
  observedToday: 0,
  live: 0,
  unknown: 0,
  refused: 0,
  refusedBy: new Set(),
  notCalled: 0,
};

function singleDay(terms: Terms, key: "trade" | "maturity"): string {
  const term = terms.dates[key];
  if (term.status === "unknown" || term.status === "conflict") throw new Error(`${key} is not one day`);
  return term.value;
}

function walkGolden(id: string): void {
  const golden = readGolden(id);
  const loaded = loadTerms(golden.yaml, "terms.yaml");
  if (!loaded.ok) throw new Error(`${id} did not load`);
  const terms = loaded.terms;
  const last = singleDay(terms, "maturity");
  walk.notes.push(id);
  let day = singleDay(terms, "trade");
  if (compareIso(day, last) !== -1) throw new Error(`${id}: the trade date is not before the maturity date`);
  // The walk counts its days up to maturity, because g13 ends with the year 9999 and has no day after it.
  for (;;) {
    walk.days += 1;
    const rule = ruleOn(terms, day);

    const withCloses = evaluateNote(terms, nyse, golden.input.closes, day);
    if (withCloses.kind === "evaluated" && withCloses.next !== null && withCloses.next.date !== null) {
      walk.engineNames += 1;
      if (rule.next.kind !== "settled") throw new Error(`${id} ${day}: the engine names ${withCloses.next.date}, and the rule names no date`);
      if (rule.next.date === withCloses.next.date) walk.sameDate += 1;
      else {
        // The only difference allowed: today is an observation whose closes are in, so the engine has moved on.
        const today = day;
        const observed = withCloses.rows.some((row) => row.date === today);
        if (rule.next.date !== day || !observed) {
          throw new Error(`${id} ${day}: the engine names ${withCloses.next.date}, and the rule names ${rule.next.date}`);
        }
        walk.observedToday += 1;
      }
    }

    const withoutCloses = evaluateNote(terms, nyse, [], day);
    const live = withoutCloses.kind === "evaluated" && withoutCloses.status === "live";
    if (withoutCloses.kind === "evaluated") {
      if (live) walk.live += 1;
      else if (withoutCloses.status === "unknown") walk.unknown += 1;
      else throw new Error(`${id} ${day}: the engine says ${withoutCloses.status} without closes`);
    } else {
      walk.refused += 1;
      walk.refusedBy.add(id);
      if (rule.next.kind !== "clash") throw new Error(`${id} ${day}: the engine refuses the note, and the rule finds no clash`);
    }
    const notCalled = rule.call.status === "not-called";
    if (notCalled !== live) throw new Error(`${id} ${day}: NOT CALLED is ${notCalled}, and the engine's live is ${live}`);
    if (notCalled) walk.notCalled += 1;

    if (day === last) break;
    const following = addDaysIso(day, 1);
    if (following === null) throw new Error(`${id}: no day after ${day}`);
    day = following;
  }
}

describe("the rule and the engine on the 13 golden notes", () => {
  test("the test names every golden note", () => {
    expect(GOLDEN).toHaveLength(13);
    expect(goldenIds()).toEqual(GOLDEN);
  });

  for (const id of GOLDEN) {
    test(`${id}: every day from trade to maturity`, () => {
      walkGolden(id);
    });
  }

  test("the counts of the walk", () => {
    print(
      [
        `golden notes ${walk.notes.length}, days ${walk.days}`,
        `with closes: the engine names a next date on ${walk.engineNames} days, the rule the same date on ${walk.sameDate}, today's observation is in on ${walk.observedToday}`,
        `without closes: live ${walk.live}, unknown ${walk.unknown}, refused ${walk.refused} (${[...walk.refusedBy].join(" ")})`,
        `NOT CALLED on ${walk.notCalled} days`,
      ].join("\n"),
    );
    expect(walk.notes).toEqual(GOLDEN);
    expect(walk.days).toBe(22154);
    expect(walk.engineNames).toBe(10050);
    expect(walk.sameDate).toBe(9960);
    expect(walk.observedToday).toBe(90);
    expect(walk.live).toBe(2200);
    expect(walk.unknown).toBe(18126);
    expect(walk.refused).toBe(1828);
    expect([...walk.refusedBy]).toEqual(["g12-listed-after-final"]);
    expect(walk.notCalled).toBe(2200);
  });
});

// ---- Made-up notes. Each is the text of minimal.yaml with other dates, and each goes through the loader first.

const MINIMAL = readFileSync(`${repoRoot()}/fixtures/synthetic/terms/valid/minimal.yaml`, "utf8");

type Status = "primary" | "primary-b" | "document" | "advisor" | "user" | "estimate" | "assumed";

interface One {
  day: number;
  status: Status;
}

type Given = ({ kind: "day" } & One) | { kind: "conflict"; days: One[] } | { kind: "missing" };

interface Made {
  list: boolean;
  trade: Given;
  settlement: Given;
  first: Given;
  listed: Given[];
  final: Given;
  /** The document has no final valuation term at all. Otherwise a missing one is marked unknown. */
  finalAbsent: boolean;
  maturity: Given;
  frequency: "monthly" | "quarterly";
  /** Compound accrual, which the engine does not support. */
  compound: boolean;
  made: string;
}

function num(isoDay: string): number {
  const civil = parseIso(isoDay);
  if (civil === null) throw new Error(`${isoDay} is not a day`);
  return serialFromCivil(civil.year, civil.month, civil.day);
}

const ORIGIN = "2026-01-01";
const ORIGIN_NUM = num(ORIGIN);

function isoAt(day: number): string {
  const text = addDaysIso(ORIGIN, day - ORIGIN_NUM);
  if (text === null) throw new Error("no such day");
  return text;
}

function monthsAfter(day: number, months: number): number {
  const text = addMonthsIso(isoAt(day), months);
  if (text === null) throw new Error("no such month");
  return num(text);
}

function oneLines(item: One, pad: string): string[] {
  const value = `${pad}value: ${isoAt(item.day)}`;
  if (item.status === "primary") return [value, `${pad}status: primary`, `${pad}source: supplement`];
  if (item.status === "primary-b") return [value, `${pad}status: primary`, `${pad}source: supplement-b`];
  if (item.status === "document") return [value, `${pad}status: document`, `${pad}source: confirm-a`];
  if (item.status === "advisor") return [value, `${pad}status: advisor`, `${pad}source: email-b`];
  if (item.status === "user") return [value, `${pad}status: user`];
  if (item.status === "estimate") return [value, `${pad}status: estimate`, `${pad}rule: "Named planning rule."`];
  return [value, `${pad}status: assumed`, `${pad}note: "Recorded default."`];
}

function givenLines(given: Given, pad: string): string[] {
  if (given.kind === "missing") return [`${pad}value: null`, `${pad}status: unknown`];
  if (given.kind === "day") return oneLines(given, pad);
  const lines = [`${pad}status: conflict`, `${pad}candidates:`];
  for (const candidate of given.days) {
    const [head, ...rest] = oneLines(candidate, `${pad}    `);
    lines.push(`${pad}  - ${(head ?? "").trim()}`, ...rest);
  }
  return lines;
}

function textOf(made: Made): string {
  const lines = MINIMAL.split("\n");
  const start = lines.indexOf("dates:");
  const end = lines.indexOf("underlyings:");
  if (start < 0 || end < start) throw new Error("the dates block was not found");
  const dates = ["dates:"];
  const keyed = (key: string, given: Given): void => void dates.push(`  ${key}:`, ...givenLines(given, "    "));
  keyed("trade", made.trade);
  keyed("settlement", made.settlement);
  keyed("maturity", made.maturity);
  keyed("first_call_observation", made.first);
  if (!made.finalAbsent) keyed("final_valuation", made.final);
  if (made.list) {
    dates.push("  observation_schedule:");
    for (const item of made.listed) {
      const [head, ...rest] = givenLines(item, "      ");
      dates.push(`    - ${(head ?? "").trim()}`, ...rest);
    }
  }
  const out = [...lines.slice(0, start), ...dates, ...lines.slice(end)];
  if (!made.finalAbsent) {
    if (out[0] !== "schema: mln-terms/0.1") throw new Error("the schema line was not found");
    out[0] = "schema: mln-terms/0.2";
  }
  const swap = (from: string, to: string): void => {
    const at = out.indexOf(from);
    if (at < 0) throw new Error(`${from.trim()} was not found`);
    out[at] = to;
  };
  if (made.frequency !== "quarterly") swap('    value: "quarterly"', `    value: "${made.frequency}"`);
  if (made.compound) swap('    value: "simple"', '    value: "compound"');
  let last = out.length - 1;
  while (last >= 0 && out[last] === "") last -= 1;
  if (out[last] !== "    file: sources/supplement.pdf") throw new Error("the sources block was not found");
  out.splice(
    last + 1,
    0,
    "  supplement-b:",
    "    kind: primary",
    "    file: sources/supplement-b.pdf",
    "  confirm-a:",
    "    kind: document",
    "    file: sources/confirm-a.pdf",
    "  email-b:",
    "    kind: advisor",
    "    file: sources/email-b.txt",
  );
  return out.join("\n");
}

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

function sign(random: Random): number {
  return random() < 0.5 ? -1 : 1;
}

function sourcesOf(random: Random): Status[] {
  const pool: Status[] = ["primary", "primary-b", "document", "advisor", "user"];
  for (let at = pool.length - 1; at > 0; at -= 1) {
    const other = int(random, 0, at);
    const held = pool[at] as Status;
    pool[at] = pool[other] as Status;
    pool[other] = held;
  }
  return pool;
}

function evidence(random: Random): Status {
  const roll = random();
  if (roll < 0.55) return "primary";
  if (roll < 0.7) return "document";
  if (roll < 0.85) return "advisor";
  return "user";
}

function plain(day: number): Given {
  return { kind: "day", day, status: "primary" };
}

function daysOf(given: Given): number[] {
  if (given.kind === "missing") return [];
  const days = given.kind === "day" ? [given.day] : given.days.map((item) => item.day);
  return [...new Set(days)].sort((left, right) => left - right);
}

function slotsOf(made: Made): Given[] {
  return [made.trade, made.settlement, made.first, ...made.listed, made.final, made.maturity];
}

interface Drawn {
  made: Made;
  terms: Terms;
}

/** Draws from the note's own seed until the loader takes the note, and counts the draws and the refusals. */
function drawUntilLoaded(seed: number, make: (random: Random) => Made, counts: { drawn: number; refused: number }): Drawn {
  const random = seeded(seed);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const made = make(random);
    counts.drawn += 1;
    const loaded = loadTerms(textOf(made), "note.yaml");
    if (loaded.ok) return { made, terms: loaded.terms };
    counts.refused += 1;
  }
  throw new Error("no note loaded in 50 draws");
}

// ---- The order of the dates: the rule's clash against the engine's own checks, on every combination of candidates.

const ORDER_CODES = new Set([
  "settlement-before-trade",
  "first-call-before-settlement",
  "final-valuation-before-first-call",
  "final-valuation-after-maturity",
  "observation-before-first-call",
  "listed-after-maturity",
  "listed-after-final-valuation",
]);

const ORDER_NOTES = 2000;
const ORDER_PER_CASE = 50;

/** A date given by evidence: one day, or two or three candidates, of which some may be the same day. */
function evidenced(random: Random, day: number, reach: number): Given {
  if (random() < 0.12) {
    const sources = sourcesOf(random);
    const sameDay = random() < 0.15;
    const count = random() < 0.7 ? 2 : 3;
    const days: One[] = [{ day, status: sources[0] as Status }];
    for (let at = 1; at < count; at += 1) {
      const shift = sameDay ? 0 : int(random, 1, random() < 0.6 ? 6 : reach) * sign(random);
      days.push({ day: day + shift, status: sources[at] as Status });
    }
    return { kind: "conflict", days };
  }
  const jitter = random() < 0.08 ? int(random, 1, 4) * sign(random) : 0;
  return { kind: "day", day: day + jitter, status: evidence(random) };
}

function orderNote(random: Random, list: boolean): Made {
  const trade = ORIGIN_NUM + 60 + int(random, 0, 300);
  const settlement = trade + int(random, 0, 2);
  if (list) {
    const first = settlement + int(random, 1, 4);
    const listed: number[] = [first + int(random, 0, 2)];
    const count = int(random, 2, 4);
    for (let at = 1; at < count; at += 1) listed.push((listed[at - 1] as number) + int(random, 1, 5));
    const final = (listed[count - 1] as number) + int(random, 0, 3);
    return {
      list,
      trade: evidenced(random, trade, 6),
      settlement: evidenced(random, settlement, 6),
      first: evidenced(random, first, 6),
      listed: listed.map((day) => evidenced(random, day, 6)),
      final: evidenced(random, final, 6),
      finalAbsent: false,
      maturity: evidenced(random, final + int(random, 0, 3), 6),
      frequency: "quarterly",
      compound: false,
      made: "order",
    };
  }
  const first = settlement + int(random, 1, 30);
  const maturity = first + int(random, 0, 150);
  return {
    list,
    trade: evidenced(random, trade, 6),
    settlement: evidenced(random, settlement, 6),
    first: evidenced(random, first, 60),
    listed: [],
    final: evidenced(random, maturity - int(random, 0, Math.min(12, maturity - first)), 60),
    finalAbsent: false,
    maturity: evidenced(random, maturity, 60),
    frequency: random() < 0.5 ? "monthly" : "quarterly",
    compound: false,
    made: "order",
  };
}

/** Every way to take one candidate for each date, as notes whose dates are all single days. */
function combinations(made: Made): Made[] {
  let out: Made[] = [{ ...made, listed: [...made.listed] }];
  const spread = (read: (note: Made) => Given, write: (note: Made, given: Given) => void): void => {
    const grown: Made[] = [];
    for (const note of out) {
      const given = read(note);
      if (given.kind !== "conflict") {
        grown.push(note);
        continue;
      }
      for (const candidate of given.days) {
        const copy: Made = { ...note, listed: [...note.listed] };
        write(copy, { kind: "day", day: candidate.day, status: candidate.status });
        grown.push(copy);
      }
    }
    out = grown;
  };
  spread((note) => note.trade, (note, given) => void (note.trade = given));
  spread((note) => note.settlement, (note, given) => void (note.settlement = given));
  spread((note) => note.first, (note, given) => void (note.first = given));
  made.listed.forEach((_, at) => spread((note) => note.listed[at] as Given, (note, given) => void (note.listed[at] = given)));
  spread((note) => note.final, (note, given) => void (note.final = given));
  spread((note) => note.maturity, (note, given) => void (note.maturity = given));
  return out;
}

/** True when the engine's own checks of the date order pass on a note whose dates are all single days. */
function engineOrderPasses(terms: Terms, asOf: string): boolean {
  const result = evaluateNote(terms, nyse, [], asOf);
  if (result.kind !== "unavailable") return true;
  for (const reason of result.reasons) {
    if (ORDER_CODES.has(reason.code)) return false;
    if (reason.code === "schedule-unavailable") {
      if (reason.reasons.some((inner) => inner.code === "anchor-after-maturity")) return false;
      throw new Error("the schedule is unavailable for another reason than the order");
    }
    if (reason.code === "input-unknown" || reason.code === "input-conflict" || reason.code === "input-unevidenced") {
      throw new Error(`the engine reports ${reason.code} before it looks at the order`);
    }
  }
  return true;
}

interface OrderCounts {
  notes: number;
  drawn: number;
  refused: number;
  withList: number;
  withoutList: number;
  inConflict: number;
  clash: number;
  fit: number;
  combinations: number;
  combinationsRefused: number;
  combinationsPassing: number;
}

const order: OrderCounts = {
  notes: 0,
  drawn: 0,
  refused: 0,
  withList: 0,
  withoutList: 0,
  inConflict: 0,
  clash: 0,
  fit: 0,
  combinations: 0,
  combinationsRefused: 0,
  combinationsPassing: 0,
};

function orderCase(index: number, counts: OrderCounts, rule: (terms: Terms, today: string) => boolean): void {
  const list = index % 2 === 0;
  const { made, terms } = drawUntilLoaded(5101 * 7919 + index * 104729, (random) => orderNote(random, list), counts);
  counts.notes += 1;
  if (list) counts.withList += 1;
  else counts.withoutList += 1;
  const slots = slotsOf(made);
  if (slots.some((given) => given.kind === "conflict")) counts.inConflict += 1;
  const asOf = isoAt(Math.min(...slots.flatMap(daysOf)));
  let passing = 0;
  for (const combination of combinations(made)) {
    counts.combinations += 1;
    // A combination whose listed dates do not rise is refused by the loader and counts as one that does not pass.
    const loaded = loadTerms(textOf(combination), "combination.yaml");
    if (!loaded.ok) {
      counts.combinationsRefused += 1;
      continue;
    }
    if (engineOrderPasses(loaded.terms, asOf)) passing += 1;
  }
  counts.combinationsPassing += passing;
  const clash = rule(terms, asOf);
  if (clash !== (passing === 0)) {
    throw new Error(`note ${index}: the rule's clash is ${clash}, and ${passing} combinations pass the engine's order checks\n${textOf(made)}`);
  }
  if (clash) counts.clash += 1;
  else counts.fit += 1;
}

const ruleClash = (terms: Terms, today: string): boolean => ruleOn(terms, today).next.kind === "clash";

describe("the rule's clash and the engine's own checks of the date order", () => {
  for (let from = 0; from < ORDER_NOTES; from += ORDER_PER_CASE) {
    test(`notes ${from} to ${from + ORDER_PER_CASE - 1}`, () => {
      for (let index = from; index < from + ORDER_PER_CASE; index += 1) orderCase(index, order, ruleClash);
    });
  }

  test("the counts", () => {
    print(
      [
        `order notes ${order.notes}: ${order.withList} with a list, ${order.withoutList} without, ${order.inConflict} with a date in conflict`,
        `drawn ${order.drawn}, refused by the loader ${order.refused}`,
        `the dates clash on ${order.clash} notes and fit on ${order.fit}`,
        `combinations ${order.combinations}: ${order.combinationsPassing} pass the engine's order checks, ${order.combinationsRefused} refused by the loader`,
      ].join("\n"),
    );
    expect(order.notes).toBe(ORDER_NOTES);
    expect(order.withList).toBe(ORDER_NOTES / 2);
    expect(order.withoutList).toBe(ORDER_NOTES / 2);
    expect(order.inConflict).toBeGreaterThan(0);
    expect(order.clash).toBeGreaterThan(0);
    expect(order.fit).toBeGreaterThan(0);
    expect(order.combinationsRefused).toBeGreaterThan(0);
    expect(order.clash + order.fit).toBe(ORDER_NOTES);
  });

  test("control: a rule that finds no clash fails, and so does one that finds one everywhere", () => {
    const fresh = (): OrderCounts => ({ ...order, notes: 0, drawn: 0, refused: 0, clash: 0, fit: 0, combinations: 0 });
    const failures = (rule: (terms: Terms, today: string) => boolean): number => {
      let failed = 0;
      for (let index = 0; index < 24; index += 1) {
        try {
          orderCase(index, fresh(), rule);
        } catch {
          failed += 1;
        }
      }
      return failed;
    };
    expect(failures(ruleClash)).toBe(0);
    expect(failures(() => false)).toBeGreaterThan(0);
    expect(failures(() => true)).toBeGreaterThan(0);
  });
});

// ---- The call status: NOT CALLED against the engine's live, without closes.

const CALL_NOTES = 4000;
const CALL_PER_CASE = 80;

/** The reasons that the engine may give where NOT CALLED stands and the engine does not say live. */
const ALLOWED = [
  "input-conflict",
  "input-unknown",
  "input-unevidenced",
  "listed-off-cycle",
  "final-valuation-off-cycle",
  "non-call-months-mismatch",
  "date-unknown",
  "unsupported",
  "schedule-unavailable: outside-calendar",
  "schedule-unavailable: calendar-collision",
] as const;

type Allowed = (typeof ALLOWED)[number];

const EXCEPTIONS = [
  "the first observation date has come, and the first listed observation is still ahead",
  "a candidate of the final valuation that does not fit has passed",
  "a candidate of a listed observation that does not fit has passed",
  "the dates clash only through a final valuation in conflict",
  "the dates clash only through a listed observation in conflict",
] as const;

type Exception = (typeof EXCEPTIONS)[number];

interface CallCounts {
  notes: number;
  drawn: number;
  refused: number;
  days: number;
  /** The days that the notes give after their first observation, each of them asked. */
  laterDays: number;
  live: number;
  liveNotCalled: number;
  notCalled: number;
  notCalledNotLive: number;
  made: Record<string, number>;
  /** The notes that have a list of observations. */
  withList: number;
  exceptions: Record<Exception, { days: number; notes: Set<number> }>;
  reasons: Record<Allowed, number>;
}

function emptyCall(): CallCounts {
  const exceptions = {} as CallCounts["exceptions"];
  for (const name of EXCEPTIONS) exceptions[name] = { days: 0, notes: new Set() };
  const reasons = {} as CallCounts["reasons"];
  for (const name of ALLOWED) reasons[name] = 0;
  return { notes: 0, drawn: 0, refused: 0, days: 0, laterDays: 0, live: 0, liveNotCalled: 0, notCalled: 0, notCalledNotLive: 0, made: {}, withList: 0, exceptions, reasons };
}

/** A date as the note may give it: one day with any status, two candidates, or no date. */
function loose(random: Random, day: number, mayBePlan: boolean): Given {
  const roll = random();
  if (roll < 0.07) return { kind: "missing" };
  if (roll < 0.22) {
    const sources = sourcesOf(random);
    const far = random() < 0.5;
    const shift = (far ? int(random, 30, 400) : int(random, 1, 5)) * sign(random);
    return {
      kind: "conflict",
      days: [
        { day, status: sources[0] as Status },
        { day: random() < 0.1 ? day : day + shift, status: sources[1] as Status },
      ],
    };
  }
  const status = mayBePlan && random() < 0.15 ? (random() < 0.6 ? "estimate" : "assumed") : evidence(random);
  return { kind: "day", day, status };
}

interface Base {
  trade: number;
  settlement: number;
  first: number;
  listed: number[];
  final: number;
  maturity: number;
}

/** Dates on the cycle that the engine checks: six months to the first observation, then one every quarter. */
function cycleBase(random: Random, list: boolean): Base {
  const trade = ORIGIN_NUM + 60 + int(random, 0, 300);
  const settlement = trade + int(random, 0, 2);
  const first = monthsAfter(settlement, 6) + int(random, -2, 3);
  const count = int(random, 2, 4);
  const listed: number[] = [];
  if (list) for (let at = 0; at < count; at += 1) listed.push(monthsAfter(first, 3 * at) + int(random, 0, 3));
  let final: number;
  if (list && random() < 0.4) final = listed[count - 1] as number;
  else final = monthsAfter(first, 3 * count) - int(random, 0, 3);
  return { trade, settlement, first, listed, final, maturity: final + int(random, 0, 5) };
}

function cleanNote(base: Base, list: boolean, made: string): Made {
  return {
    list,
    trade: plain(base.trade),
    settlement: plain(base.settlement),
    first: plain(base.first),
    listed: base.listed.map(plain),
    final: plain(base.final),
    finalAbsent: false,
    maturity: plain(base.maturity),
    frequency: "quarterly",
    compound: false,
    made,
  };
}

function twoSources(random: Random, left: number, right: number): Given {
  const sources = sourcesOf(random);
  return {
    kind: "conflict",
    days: [
      { day: left, status: sources[0] as Status },
      { day: right, status: sources[1] as Status },
    ],
  };
}

function callNote(random: Random, index: number): Made {
  const kind = index % 16;
  const list = kind === 0 || kind === 2 || kind === 4 ? true : index % 2 === 0;
  const base = cycleBase(random, list);
  if (kind === 0) {
    // The first observation field comes some days before the first listed observation.
    const note = cleanNote(base, true, "first field before the list");
    note.listed[0] = plain(base.first + int(random, 3, 9));
    return note;
  }
  if (kind === 1) {
    // One candidate of the final valuation lies before the first observation, so it does not fit.
    const note = cleanNote(base, list, "final valuation with a candidate that does not fit");
    note.final = twoSources(random, base.settlement + int(random, 1, 60), base.final);
    return note;
  }
  if (kind === 2) {
    // One candidate of the second listed observation lies before the first one, so it does not fit.
    const note = cleanNote(base, true, "listed observation with a candidate that does not fit");
    note.listed[1] = twoSources(random, base.settlement + int(random, 1, 60), base.listed[1] as number);
    return note;
  }
  if (kind === 3) {
    // No candidate of the final valuation fits: both lie before the first observation, or both after the maturity.
    const note = cleanNote(base, list, "final valuation with no candidate that fits");
    if (random() < 0.5) note.final = twoSources(random, base.settlement + int(random, 1, 40), base.settlement + int(random, 41, 90));
    else note.final = twoSources(random, base.maturity + int(random, 1, 10), base.maturity + int(random, 11, 40));
    return note;
  }
  if (kind === 4) {
    // No candidate of the last listed observation fits: both lie after the final valuation and the maturity.
    const note = cleanNote(base, true, "listed observation with no candidate that fits");
    const last = note.listed.length - 1;
    note.listed[last] = twoSources(random, base.maturity + int(random, 1, 10), base.maturity + int(random, 11, 40));
    return note;
  }
  if (kind === 5 && index % 32 === 5) {
    // A monthly schedule that runs past the last year of keel's calendar.
    const trade = num("2060-05-26") + int(random, 0, 2);
    const first = num("2060-11-28") + int(random, 0, 2);
    return {
      list: false,
      trade: plain(trade),
      settlement: plain(trade + 2),
      first: { kind: "day", day: first, status: evidence(random) },
      listed: [],
      final: { kind: "missing" },
      finalAbsent: true,
      maturity: plain(num("2061-01-31")),
      frequency: "monthly",
      compound: false,
      made: "schedule past the calendar",
    };
  }
  if (kind === 7) {
    // The first observation comes about seven months after settlement, not six, with the later dates moved along.
    const late = int(random, 30, 45);
    const note = cleanNote(base, list, "off the six months");
    note.first = plain(base.first + late);
    note.listed = base.listed.map((day) => plain(day + late));
    note.final = plain(base.final + late);
    note.maturity = plain(base.maturity + late);
    return note;
  }
  if (kind === 8 && list) {
    // The second listed observation, and the dates after it, come two months late, so they are off their quarter.
    const note = cleanNote(base, true, "off the quarter");
    note.listed = base.listed.map((day, at) => plain(at === 0 ? day : day + 60));
    note.final = plain(base.final + 60);
    note.maturity = plain(base.maturity + 60);
    return note;
  }
  const roll = random();
  const note: Made = {
    list,
    trade: random() < 0.9 ? { kind: "day", day: base.trade, status: evidence(random) } : loose(random, base.trade, true),
    settlement: random() < 0.9 ? { kind: "day", day: base.settlement, status: evidence(random) } : loose(random, base.settlement, true),
    first: loose(random, base.first, true),
    listed: base.listed.map((day) => loose(random, day, true)),
    final: roll < 0.2 ? { kind: "missing" } : loose(random, base.final, true),
    finalAbsent: roll < 0.12,
    maturity: random() < 0.85 ? { kind: "day", day: base.maturity, status: evidence(random) } : loose(random, base.maturity, true),
    frequency: "quarterly",
    compound: kind === 6,
    made: kind === 6 ? "compound accrual" : "drawn",
  };
  if (note.final.kind !== "missing") note.finalAbsent = false;
  return note;
}

// The plain side: which candidates fit, worked out here from the order alone, with nothing taken from the rule.

interface Link {
  days: number[];
  gap: number;
}

function linksOf(made: Made, without: "nothing" | "final" | "listed" | "both"): Link[] {
  const dropFinal = (without === "final" || without === "both") && daysOf(made.final).length > 1;
  const links: Link[] = [
    { days: daysOf(made.trade), gap: 0 },
    { days: daysOf(made.settlement), gap: 0 },
    { days: daysOf(made.first), gap: 1 },
  ];
  made.listed.forEach((given, at) => {
    const dropped = (without === "listed" || without === "both") && daysOf(given).length > 1;
    links.push({ days: dropped ? [] : daysOf(given), gap: at === 0 ? 0 : 1 });
  });
  links.push({ days: dropFinal ? [] : daysOf(made.final), gap: 0 });
  links.push({ days: daysOf(made.maturity), gap: 0 });
  return links;
}

/** True when some choice of candidates keeps the order. A date without a day takes the earliest day left for it. */
function someChoiceFits(links: Link[], pinned: { at: number; day: number } | null): boolean {
  const walk = (at: number, low: number): boolean => {
    if (at === links.length) return true;
    const link = links[at] as Link;
    const need = low + link.gap;
    if (link.days.length === 0) return walk(at + 1, need);
    for (const day of link.days) {
      if (pinned !== null && pinned.at === at && pinned.day !== day) continue;
      if (day >= need && walk(at + 1, day)) return true;
    }
    return false;
  };
  return walk(0, Number.NEGATIVE_INFINITY);
}

function exceptionsOn(made: Made, today: number): Exception[] {
  const found: Exception[] = [];
  const links = linksOf(made, "nothing");
  const fits = someChoiceFits(links, null);
  if (!fits) {
    // The dates clash. They clash only through a date in conflict when they fit once that date is set aside.
    const finalOnly = someChoiceFits(linksOf(made, "final"), null);
    const listedOnly = someChoiceFits(linksOf(made, "listed"), null);
    const both = someChoiceFits(linksOf(made, "both"), null);
    if (finalOnly || (both && !listedOnly)) found.push("the dates clash only through a final valuation in conflict");
    if (listedOnly || (both && !finalOnly)) found.push("the dates clash only through a listed observation in conflict");
    return found;
  }
  if (made.list) {
    const field = daysOf(made.first);
    const firstListed = daysOf(made.listed[0] as Given);
    if (field.some((day) => day <= today) && firstListed.length > 0 && firstListed.every((day) => day > today)) {
      found.push("the first observation date has come, and the first listed observation is still ahead");
    }
  }
  const finalAt = links.length - 2;
  if (made.final.kind === "conflict") {
    for (const day of daysOf(made.final)) {
      if (day <= today && !someChoiceFits(links, { at: finalAt, day })) found.push("a candidate of the final valuation that does not fit has passed");
    }
  }
  made.listed.forEach((given, at) => {
    if (given.kind !== "conflict") return;
    for (const day of daysOf(given)) {
      if (day <= today && !someChoiceFits(links, { at: 3 + at, day })) found.push("a candidate of a listed observation that does not fit has passed");
    }
  });
  return [...new Set(found)];
}

/** The engine's reasons where it does not say live, as names from ALLOWED. Anything else throws. */
function engineReasons(result: ReturnType<typeof evaluateNote>): Allowed[] {
  if (result.kind === "unsupported") return ["unsupported"];
  const names: Allowed[] = [];
  for (const reason of result.reasons) {
    if (reason.code === "schedule-unavailable") {
      for (const inner of reason.reasons) {
        if (inner.code === "outside-calendar") names.push("schedule-unavailable: outside-calendar");
        else if (inner.code === "calendar-collision") names.push("schedule-unavailable: calendar-collision");
        else throw new Error(`schedule-unavailable with ${inner.code}`);
      }
      continue;
    }
    const known = ALLOWED.find((name) => name === reason.code);
    if (known === undefined) throw new Error(`the engine's reason is ${reason.code}`);
    names.push(known);
  }
  if (names.length === 0) throw new Error("the engine is not live and gives no reason");
  return names;
}

function askedDays(made: Made): number[] {
  const early = [...daysOf(made.trade), ...daysOf(made.settlement), ...daysOf(made.first), ...(made.list ? daysOf(made.listed[0] as Given) : [])];
  const limit = Math.max(...early);
  const all = slotsOf(made).flatMap(daysOf);
  const asked = new Set<number>();
  // The day before, the day of and the day after every date up to the first observation, and of every earlier candidate.
  for (const day of all) if (day <= limit) for (const near of [day - 1, day, day + 1]) asked.add(near);
  // Some days in between, and the days of the later dates.
  const low = Math.min(...early);
  for (let step = 1; step <= 6; step += 1) asked.add(low + Math.floor(((limit - low) * step) / 7));
  for (const day of all) if (day > limit) asked.add(day);
  return [...asked].sort((left, right) => left - right);
}

type CallRule = (terms: Terms, today: string) => boolean;

/** Call note `index`, the same note at every call. */
function callDraw(index: number, counts: { drawn: number; refused: number }): Drawn {
  return drawUntilLoaded(6203 * 7919 + index * 104729, (random) => callNote(random, index), counts);
}

function callCase(index: number, counts: CallCounts, notCalledBy: CallRule): void {
  const { made, terms } = callDraw(index, counts);
  counts.notes += 1;
  counts.made[made.made] = (counts.made[made.made] ?? 0) + 1;
  if (made.list) counts.withList += 1;
  const asked = askedDays(made);
  // Every day that the note gives after the first observation is asked itself, the maturity included: the days
  // of the later listed observations, of the final valuation and of the maturity, with every candidate.
  const firstDays = [...daysOf(made.trade), ...daysOf(made.settlement), ...daysOf(made.first), ...(made.list ? daysOf(made.listed[0] as Given) : [])];
  const lastFirstDay = Math.max(...firstDays);
  for (const given of [made.trade, made.settlement, made.first, ...made.listed, made.final, made.maturity]) {
    for (const day of daysOf(given)) {
      if (day > lastFirstDay && !asked.includes(day)) throw new Error(`note ${index}: ${isoAt(day)} is a day of the note after its first observation, and it is not asked`);
      if (day > lastFirstDay) counts.laterDays += 1;
    }
  }
  for (const today of asked) {
    const day = isoAt(today);
    counts.days += 1;
    const engine = evaluateNote(terms, nyse, [], day);
    const live = engine.kind === "evaluated" && engine.status === "live";
    const notCalled = notCalledBy(terms, day);
    if (notCalled) counts.notCalled += 1;
    if (live) {
      counts.live += 1;
      if (notCalled) {
        counts.liveNotCalled += 1;
        continue;
      }
      const exceptions = exceptionsOn(made, today);
      if (exceptions.length === 0) throw new Error(`note ${index} on ${day}: the engine says live, the rule does not say NOT CALLED, and no exception holds\n${textOf(made)}`);
      for (const name of exceptions) {
        counts.exceptions[name].days += 1;
        counts.exceptions[name].notes.add(index);
      }
      continue;
    }
    if (!notCalled) continue;
    counts.notCalledNotLive += 1;
    if (engine.kind === "evaluated" && engine.status !== "unknown") throw new Error(`note ${index} on ${day}: NOT CALLED, and the engine says ${engine.status}`);
    let names: Allowed[];
    try {
      names = engineReasons(engine);
    } catch (error) {
      throw new Error(`note ${index} on ${day}: NOT CALLED, and ${(error as Error).message}\n${textOf(made)}`);
    }
    for (const name of new Set(names)) counts.reasons[name] += 1;
  }
}

const ruleNotCalled: CallRule = (terms, today) => ruleOn(terms, today).call.status === "not-called";

describe("NOT CALLED and the engine's live, without closes", () => {
  const call = emptyCall();

  for (let from = 0; from < CALL_NOTES; from += CALL_PER_CASE) {
    test(`notes ${from} to ${from + CALL_PER_CASE - 1}`, () => {
      for (let index = from; index < from + CALL_PER_CASE; index += 1) callCase(index, call, ruleNotCalled);
    });
  }

  test("the counts", () => {
    print(
      [
        `call notes ${call.notes}, drawn ${call.drawn}, refused by the loader ${call.refused}, days asked ${call.days}`,
        `days that the notes give after their first observation, each one asked: ${call.laterDays}`,
        `made: ${Object.entries(call.made)
          .map(([name, count]) => `${name} ${count}`)
          .join(", ")}`,
        `the engine says live on ${call.live} days, and NOT CALLED stands on ${call.liveNotCalled} of them`,
        ...EXCEPTIONS.map((name) => `exception, ${name}: ${call.exceptions[name].notes.size} notes, ${call.exceptions[name].days} days`),
        `NOT CALLED stands on ${call.notCalled} days, on ${call.notCalledNotLive} of them the engine does not say live`,
        ...ALLOWED.map((name) => `engine's reason ${name}: ${call.reasons[name]} days`),
      ].join("\n"),
    );
    expect(call.notes).toBe(CALL_NOTES);
    expect(call.laterDays).toBeGreaterThan(0);
    expect(call.live).toBeGreaterThan(0);
    expect(call.liveNotCalled).toBeGreaterThan(0);
    expect(call.notCalledNotLive).toBeGreaterThan(0);
    for (const name of EXCEPTIONS) {
      expect(call.exceptions[name].days, name).toBeGreaterThan(0);
      expect(call.exceptions[name].notes.size, name).toBeGreaterThan(0);
    }
    // The reasons that notes were made for. No note has a calendar collision: keel's own calendar gives none.
    for (const name of ALLOWED) {
      if (name !== "schedule-unavailable: calendar-collision") expect(call.reasons[name], name).toBeGreaterThan(0);
    }
  });

  test("control: a rule that says NOT CALLED wherever the engine says nothing against it fails", () => {
    const CONTROL_NOTES = 48;
    /** The notes among the first 48 that fail under a rule. */
    const failing = (rule: CallRule): number[] => {
      const failed: number[] = [];
      for (let index = 0; index < CONTROL_NOTES; index += 1) {
        try {
          callCase(index, emptyCall(), rule);
        } catch {
          failed.push(index);
        }
      }
      return failed;
    };
    expect(failing(ruleNotCalled)).toEqual([]);
    // NOT CALLED on every day: after the first observation the engine gives reasons that are not allowed.
    expect(failing(() => true).length).toBeGreaterThan(0);
    // NOT CALLED on no day: the engine says live where none of the three exceptions holds. That is so in every note
    // with a day on which the rule says NOT CALLED and the engine says live, and in no other note. An exception that
    // held on such a day would swallow a difference that it does not name, and the note would pass.
    const provenLive: number[] = [];
    let withList = 0;
    let withoutList = 0;
    for (let index = 0; index < CONTROL_NOTES; index += 1) {
      const counts = emptyCall();
      callCase(index, counts, ruleNotCalled);
      if (counts.liveNotCalled === 0) continue;
      provenLive.push(index);
      if (counts.withList > 0) withList += 1;
      else withoutList += 1;
    }
    print(`control: of the first ${CONTROL_NOTES} call notes, ${provenLive.length} have a day with NOT CALLED and live, ${withList} with a list and ${withoutList} without`);
    expect(withList).toBeGreaterThan(0);
    expect(withoutList).toBeGreaterThan(0);
    expect(failing(() => false)).toEqual(provenLive);
  });

  test("control: a rule that is silent on the day before the first observation field fails", () => {
    // The first exception excuses a day only from the first observation field's own day on. The control above
    // compares whole notes, so a day that is wrongly excused could hide behind the other days of its note. Here the
    // rule differs on one day only: the day before the field's day, where it does not say NOT CALLED. It must fail in
    // exactly the notes where the engine says live on that day and the rule itself says NOT CALLED.
    const CONTROL_NOTES = 48;
    const expected: number[] = [];
    const failed: number[] = [];
    let listStillAhead = 0;
    for (let index = 0; index < CONTROL_NOTES; index += 1) {
      const { made, terms } = callDraw(index, emptyCall());
      const field = daysOf(made.first);
      const fieldDay = field.length === 1 ? (field[0] as number) : null;
      const before = fieldDay === null ? null : isoAt(fieldDay - 1);
      if (fieldDay !== null && before !== null) {
        const engine = evaluateNote(terms, nyse, [], before);
        const live = engine.kind === "evaluated" && engine.status === "live";
        if (live && ruleNotCalled(terms, before)) {
          expected.push(index);
          // The notes in which an exception that began one day early would excuse that day.
          const firstListed = made.list ? daysOf(made.listed[0] as Given) : [];
          if (firstListed.length > 0 && firstListed.every((day) => day >= fieldDay)) listStillAhead += 1;
        }
      }
      const silent: CallRule = (note, today) => today !== before && ruleNotCalled(note, today);
      try {
        callCase(index, emptyCall(), silent);
      } catch {
        failed.push(index);
      }
    }
    print(`control, the day before the first observation field: ${expected.length} of the first ${CONTROL_NOTES} call notes fail, ${listStillAhead} of them with the first listed observation still ahead`);
    expect(listStillAhead).toBeGreaterThan(0);
    expect(failed).toEqual(expected);
  });
});
