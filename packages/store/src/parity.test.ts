import { nyseRulesCalendar } from "@keel/core";
import { type Close, evaluateNote } from "@keel/plugin-mln";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { closesFor } from "./store.ts";
import { imported, importText, openIn } from "./test-support/store.test.ts";

const CASE = new URL("../../../fixtures/golden/g03-live/input.json", import.meta.url);

interface GoldenInput {
  case: string;
  asOf: string;
  terms: Parameters<typeof evaluateNote>[0];
  closes: Close[];
}

/** `value` with every `sources` array taken out, and the arrays themselves, in document order. */
function withoutSources(value: unknown, sources: unknown[][]): unknown {
  if (Array.isArray(value)) return value.map((item) => withoutSources(item, sources));
  if (typeof value !== "object" || value === null) return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === "sources" && Array.isArray(item)) sources.push(item);
    else result[key] = withoutSources(item, sources);
  }
  return result;
}

test("g03-live's closes, imported as CSV and read back, give evaluateNote the same result", () => {
  const input = JSON.parse(new TextDecoder().decode(readFileSync(CASE))) as GoldenInput;
  expect(input.case).toBe("g03-live");
  const tickers = [...new Set(input.closes.map((close) => close.ticker))];
  expect(tickers).toEqual(["ALFA", "BRVO", "CHRL", "DLTA"]);

  const store = openIn();
  const sourceOf = new Map<string, string>();
  for (const ticker of tickers) {
    const lines = input.closes.filter((close) => close.ticker === ticker).map((close) => `${close.date},${close.value}`);
    const result = imported(importText(store, ticker, `Date,Close\n${lines.join("\n")}\n`, `g03-live-${ticker.toLowerCase()}.csv`));
    expect(result.added, ticker).toBe(lines.length);
    sourceOf.set(ticker, result.sourceId);
  }
  const stored = closesFor(store, tickers, input.asOf);
  if (!Array.isArray(stored)) throw new Error(`closesFor gave ${stored.code}`);
  expect(stored).toHaveLength(input.closes.filter((close) => close.date <= input.asOf).length);

  const calendar = nyseRulesCalendar();
  const expected = evaluateNote(input.terms, calendar, input.closes, input.asOf);
  const actual = evaluateNote(input.terms, calendar, stored, input.asOf);
  expect(actual).toMatchObject({ status: "live" });

  const expectedSources: unknown[][] = [];
  const actualSources: unknown[][] = [];
  expect(withoutSources(actual, actualSources)).toEqual(withoutSources(expected, expectedSources));
  expect(actualSources.length).toBeGreaterThan(0);
  expect(actualSources).toHaveLength(expectedSources.length);
  expect(expectedSources.flat().every((source) => source === "synthetic-close")).toBe(true);
  const storeSources = new Set(sourceOf.values());
  expect(actualSources.flat().every((source) => typeof source === "string" && storeSources.has(source))).toBe(true);
});
