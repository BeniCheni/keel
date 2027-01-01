import type { UnavailableReason } from "../schedule/types.ts";

/** Where one single day comes from. The order in SOURCE_ORDER runs from least to most certain. */
export type DaySource = "estimate" | "assumed" | "user" | "advisor" | "document" | "primary";

/** The dates in play: an observation, the final valuation and the maturity. */
export type InPlay = "observation" | "final-valuation" | "maturity";

/** A place in the order that the dates must keep. An observation carries its schedule index, from 0. */
export interface ChainRef {
  what: "trade" | "settlement" | "first-observation" | InPlay;
  index: number | null;
}

/** One day that the terms give for a date in conflict. `fits` is false when no choice of the other dates allows it. */
export interface CandidateDay {
  date: string;
  fits: boolean;
  passed: boolean;
}

/** A date that may fall on the settled day as well. */
export type SameDay =
  | { what: InPlay; index: number | null; why: "conflict"; days: CandidateDay[] }
  | { what: "final-valuation"; index: null; why: "missing" };

export interface SettledNext {
  kind: "settled";
  date: string;
  /** Zero on the day itself. */
  daysAway: number;
  /** What is certain to happen on that day, in the order observation, final valuation, maturity. Empty when nothing has a certain name. */
  names: InPlay[];
  source: DaySource;
  /** The observation exists only if the final valuation, which the terms do not give, comes later. */
  observationMarked: boolean;
  /** An earlier final valuation could still give another next day. */
  dayMarked: boolean;
  sameDay: SameDay | null;
}

/** The first thing that keeps the next day open. */
export type OpenFirst =
  | { what: InPlay; index: number | null; why: "conflict"; days: CandidateDay[] }
  | { what: InPlay; index: number | null; why: "missing"; earliest: string }
  | { what: "later-observations"; reason: UnavailableReason; earliest: string };

export interface OpenNext {
  kind: "open";
  first: OpenFirst;
}

/**
 * Two dates that cannot both stand, or dates that fail only together.
 * `after`: the first comes before the second in the order and has the later day.
 * `same-day`: they share a day and the order asks for at least one day between them.
 * `pair`: one of them is in conflict, or the dates between them need more room.
 */
export type Clash =
  | { form: "after" | "same-day"; first: ChainRef; firstDay: string; second: ChainRef; secondDay: string }
  | { form: "pair"; first: ChainRef; second: ChainRef }
  | { form: "together" };

export interface ClashNext {
  kind: "clash";
  clash: Clash;
}

export interface NoLaterNext {
  kind: "none";
}

export type Next = SettledNext | OpenNext | ClashNext | NoLaterNext;

export type CallStatus =
  | { status: "not-called" }
  | { status: "unknown"; why: "no-closes" | "no-closes-today" | "first-observation-unconfirmed" }
  | {
      status: "unknown";
      why: "unfit-passed";
      what: "first-observation" | "observation" | "final-valuation";
      index: number | null;
      date: string;
    };

export type DayState = "passed" | "next" | "ahead" | "open" | "left-out";

/** One of the dates in play, with its state on the day asked. */
export interface NoteDay {
  what: InPlay;
  index: number | null;
  origin: "stated" | "generated" | "listed" | "term";
  /** `day`: one single day. `conflict`: candidates on different days. `missing`: the terms do not give it. */
  given: "day" | "conflict" | "missing";
  date: string | null;
  source: DaySource | null;
  state: DayState;
}

export interface NextAnswer {
  ok: true;
  today: string;
  next: Next;
  call: CallStatus;
  /** The observations in schedule order, then the final valuation, then the maturity. */
  dates: NoteDay[];
  /** How many observations from keel's schedule fall after the final valuation and are left out. */
  leftOut: number;
}

export interface NextUnavailable {
  ok: false;
  code: "today-invalid";
}

export type NextResult = NextAnswer | NextUnavailable;
