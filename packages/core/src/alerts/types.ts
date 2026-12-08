import type { Terms } from "../terms/types.ts";

/** A reduced fraction "p/q", as the payoff engine's output ratios. */
export type Ratio = string;
export type Severity = "info" | "notice" | "high" | "critical";
export type Band = "none" | "watch" | "elevated" | "below";
export type Rule = "A1" | "A3" | "A4" | "A8" | "A9" | "A10";
export type Outcome =
  | "called"
  | "not-called"
  | "final-above-call"
  | "final-at-or-above-barrier"
  | "final-below-barrier"
  | "unknown";

/** One payoff-engine row, copied. */
export interface RowView {
  kind: "call" | "final";
  scheduleIndex: number | null;
  date: string;
  outcome: Outcome;
  worst: { ticker: string; ratio: Ratio } | null;
  payoutCents: number | null;
}

/** The payoff engine's next event, copied. */
export interface NextView {
  kind: "call" | "final" | "observation" | "maturity";
  scheduleIndex: number | null;
  date: string | null;
  evidenced: boolean;
}

export interface NoteView {
  asOf: string;
  evaluation:
    | {
        kind: "evaluated";
        status: "live" | "called" | "final-fixed" | "matured" | "unknown";
        rows: RowView[];
        next: NextView | null;
      }
    /** The engine's reasons, passed through. */
    | { kind: "unavailable" | "unsupported"; reasons: unknown[] };
  metrics:
    | { kind: "metrics"; date: string; worst: { ticker: string; ratio: Ratio }; barrier: Ratio; unverified: string[] }
    | { kind: "unavailable"; reasons: unknown[] };
}

export interface AlertInput {
  terms: Terms;
  view: NoteView;
  /** The same closes the view was built from. Values are not needed. */
  closes: readonly { ticker: string; date: string }[];
  asOf: string;
}

export interface AlertState {
  version: 1;
  /** terms.id */
  note: string;
  /** calendar.id */
  calendar: string;
  asOf: string;
  /** Member tickers, in first-listed order, append-only. Member k's token is "m<k>". */
  members: string[];
  a1: { band: Band; lastFired: { band: Exclude<Band, "none">; date: string } | null };
  /** "<date>:t5", "<date>:t1", "<date>:result" */
  a3: string[];
  /** Observation dates. */
  a4: string[];
  /** stale: "m<k>"; missing: "<date>:m<k>" */
  a8: { stale: string[]; missing: string[] };
  a9: { lastNotice: string | null; high30: boolean; high7: boolean; snooze: { setOn: string; until: string } | null };
  /**
   * conflicts: path in fact form. schedule: the listed schedule last seen, in the terms' order with
   * equal entries kept.
   */
  a10: {
    fired: number;
    conflicts: { path: string; candidates: string[]; severity: "info" | "high" }[];
    schedule: string[][] | null;
  };
}

export interface AlertText {
  /** No amount, no identifier. */
  title: string;
  /** No amount, no identifier. */
  happened: string;
  /** May be empty. */
  notMeaning: string;
  /** May carry amounts; never in a notification body. */
  detail: string;
  /** The fixed footer. */
  footer: string;
}

export interface Firing {
  rule: Rule;
  /** Unique within the note's history. */
  key: string;
  /** Groups firings about one event. */
  thread: string;
  severity: Severity;
  text: AlertText;
}

export type SkipReason =
  | "not-a-trading-day"
  | "note-ended"
  | "evaluation-unavailable"
  | "evaluation-unsupported"
  | "metrics-unavailable"
  | "schedule-unavailable"
  | "counter-exhausted";

export type InvalidReason =
  | { code: "as-of-invalid" }
  | { code: "outside-calendar"; date: string }
  | { code: "view-as-of-mismatch" }
  | { code: "state-other-note" }
  | { code: "state-other-calendar" }
  | { code: "as-of-before-state"; stateAsOf: string }
  | { code: "state-invalid"; field: string };

export type SuppressReason = "stale" | "no-repeat" | "snoozed" | "folded";

export type AlertResult =
  | {
      kind: "alerts";
      asOf: string;
      firings: Firing[];
      state: AlertState;
      suppressed: { rule: Rule; key: string; reason: SuppressReason }[];
      skipped: { rule: Rule; reason: SkipReason }[];
    }
  | { kind: "invalid"; reasons: InvalidReason[] };
