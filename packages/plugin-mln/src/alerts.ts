import type { ExchangeCalendar, NoteView, Terms } from "@keel/core";
import { evaluateNote, noteMetrics } from "./engine.ts";
import { formatRatio, levelRatio } from "./fraction.ts";
import type { Close } from "./types.ts";

/**
 * What the alert rules need from the payoff engine, for one note on one day. It calls
 * `evaluateNote` and `noteMetrics` once each and copies their fields; it decides nothing.
 */
export function alertView(terms: Terms, closes: Close[], asOf: string, calendar: ExchangeCalendar): NoteView {
  const evaluation = evaluateNote(terms, calendar, closes, asOf);
  const metrics = noteMetrics(terms, closes, asOf);
  const view: NoteView = {
    asOf,
    evaluation:
      evaluation.kind === "evaluated"
        ? {
            kind: "evaluated",
            status: evaluation.status,
            rows: evaluation.rows.map((row) => ({
              kind: row.kind,
              scheduleIndex: row.scheduleIndex,
              date: row.date,
              outcome: row.outcome,
              worst: row.worst === null ? null : { ticker: row.worst.ticker, ratio: row.worst.ratio },
              payoutCents: row.payoutCents,
            })),
            next:
              evaluation.next === null
                ? null
                : {
                    kind: evaluation.next.kind,
                    scheduleIndex: evaluation.next.scheduleIndex,
                    date: evaluation.next.date,
                    evidenced: evaluation.next.evidenced,
                  },
          }
        : { kind: evaluation.kind, reasons: [...evaluation.reasons] },
    metrics: { kind: "unavailable", reasons: metrics.kind === "metrics" ? [] : [...metrics.reasons] },
  };
  if (metrics.kind === "metrics") {
    const level = terms.barrier.level;
    // The engine measures only when the barrier level has a value, so this cannot be reached.
    if (level.status === "unknown" || level.status === "conflict") throw new Error("metrics without a barrier level");
    view.metrics = {
      kind: "metrics",
      date: metrics.date,
      worst: { ticker: metrics.worst.ticker, ratio: metrics.worst.ratio },
      // The engine's metrics have no barrier field: this is the projection it compares against.
      barrier: formatRatio(levelRatio(level.value)),
      unverified: [...metrics.unverified],
    };
  }
  return view;
}
