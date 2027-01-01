/**
 * Builds the text of a made-up terms document from `minimal.yaml`, with other dates. It only edits text:
 * the caller loads the result, so that every made-up note goes through the loader first.
 */

export type Sourced = "primary" | "primary-b" | "document" | "advisor" | "user" | "estimate" | "assumed";

/** A day with its status. A bare string is a day from the primary source. */
export type Day = string | { day: string; status: Sourced };

/** One term: a day, candidates in conflict, or `null` for a term that the document marks unknown. */
export type DateSpec = Day | { conflict: Day[] } | null;

export interface NoteEdit {
  trade?: DateSpec;
  settlement?: DateSpec;
  maturity?: DateSpec;
  first?: DateSpec;
  /** Left out when undefined. Any other value marks the document `mln-terms/0.2`. */
  final?: DateSpec;
  listed?: DateSpec[];
  /** `null` marks the call frequency unknown. */
  frequency?: string | null;
}

const DEFAULTS = { trade: "2026-03-02", settlement: "2026-03-04", maturity: "2031-03-03", first: "2026-09-01" };

function dayLines(day: Day, pad: string): string[] {
  const value = typeof day === "string" ? day : day.day;
  const status = typeof day === "string" ? "primary" : day.status;
  if (status === "primary") return [`${pad}value: ${value}`, `${pad}status: primary`, `${pad}source: supplement`];
  if (status === "primary-b") return [`${pad}value: ${value}`, `${pad}status: primary`, `${pad}source: supplement-b`];
  if (status === "document") return [`${pad}value: ${value}`, `${pad}status: document`, `${pad}source: confirm-a`];
  if (status === "advisor") return [`${pad}value: ${value}`, `${pad}status: advisor`, `${pad}source: email-b`];
  if (status === "user") return [`${pad}value: ${value}`, `${pad}status: user`];
  if (status === "estimate") return [`${pad}value: ${value}`, `${pad}status: estimate`, `${pad}rule: "Named planning rule."`];
  return [`${pad}value: ${value}`, `${pad}status: assumed`, `${pad}note: "Recorded default."`];
}

function termLines(spec: DateSpec, pad: string): string[] {
  if (spec === null) return [`${pad}value: null`, `${pad}status: unknown`];
  if (typeof spec === "string" || "day" in spec) return dayLines(spec, pad);
  const lines = [`${pad}status: conflict`, `${pad}candidates:`];
  for (const candidate of spec.conflict) {
    const [head, ...rest] = dayLines(candidate, `${pad}    `);
    lines.push(`${pad}  - ${(head ?? "").trim()}`, ...rest);
  }
  return lines;
}

function keyed(key: string, spec: DateSpec): string[] {
  return [`  ${key}:`, ...termLines(spec, "    ")];
}

function datesBlock(edit: NoteEdit): string[] {
  const lines = ["dates:"];
  lines.push(...keyed("trade", edit.trade === undefined ? DEFAULTS.trade : edit.trade));
  lines.push(...keyed("settlement", edit.settlement === undefined ? DEFAULTS.settlement : edit.settlement));
  lines.push(...keyed("maturity", edit.maturity === undefined ? DEFAULTS.maturity : edit.maturity));
  lines.push(...keyed("first_call_observation", edit.first === undefined ? DEFAULTS.first : edit.first));
  if (edit.final !== undefined) lines.push(...keyed("final_valuation", edit.final));
  if (edit.listed !== undefined) {
    lines.push("  observation_schedule:");
    for (const item of edit.listed) {
      const [head, ...rest] = termLines(item, "      ");
      lines.push(`    - ${(head ?? "").trim()}`, ...rest);
    }
  }
  return lines;
}

const EXTRA_SOURCES = [
  "  supplement-b:",
  "    kind: primary",
  "    file: sources/supplement-b.pdf",
  "  confirm-a:",
  "    kind: document",
  "    file: sources/confirm-a.pdf",
  "  email-b:",
  "    kind: advisor",
  "    file: sources/email-b.txt",
];

/** The text of `minimal.yaml` with the edit applied. Throws when the text does not have the shape it edits. */
export function noteText(minimal: string, edit: NoteEdit): string {
  const lines = minimal.split("\n");
  const start = lines.indexOf("dates:");
  const end = lines.indexOf("underlyings:");
  if (start < 0 || end < start) throw new Error("the dates block was not found");
  const out = [...lines.slice(0, start), ...datesBlock(edit), ...lines.slice(end)];
  if (edit.final !== undefined) {
    if (out[0] !== "schema: mln-terms/0.1") throw new Error("the schema line was not found");
    out[0] = "schema: mln-terms/0.2";
  }
  if (edit.frequency !== undefined) {
    const at = out.indexOf("  frequency:");
    if (at < 0 || out[at + 1] !== '    value: "quarterly"') throw new Error("the call frequency was not found");
    if (edit.frequency === null) out.splice(at + 1, 3, "    value: null", "    status: unknown");
    else out[at + 1] = `    value: "${edit.frequency}"`;
  }
  let last = out.length - 1;
  while (last >= 0 && out[last] === "") last -= 1;
  if (out[last] !== "    file: sources/supplement.pdf") throw new Error("the sources block was not found");
  out.splice(last + 1, 0, ...EXTRA_SOURCES);
  return out.join("\n");
}
