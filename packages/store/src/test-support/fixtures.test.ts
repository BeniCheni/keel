import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

/**
 * Test support for @keel/store. Fixtures come only from the closes generator
 * (`pnpm fixtures:regen`); every file starts with the tripwire's synthetic marker,
 * and what follows it is the payload a test hands to importCloses.
 */

const MARKER = "# synthetic: true\n";
const FIXTURES = new URL("../../../../fixtures/synthetic/closes/", import.meta.url);

export function fixtureNames(): string[] {
  return readdirSync(FIXTURES).sort();
}

/** The bytes after the marker line. Fails on a file whose first 18 bytes are not exactly that line. */
export function payloadOf(bytes: Uint8Array, name: string): Uint8Array {
  if (bytes.length < MARKER.length) throw new Error(`${name}: no synthetic marker`);
  for (let index = 0; index < MARKER.length; index += 1) {
    if (bytes[index] !== MARKER.charCodeAt(index)) throw new Error(`${name}: no synthetic marker`);
  }
  return bytes.subarray(MARKER.length);
}

export function payload(name: string): Uint8Array {
  return payloadOf(readFileSync(new URL(name, FIXTURES)), name);
}

/** Decodes as importCloses does: fatal on bad UTF-8, and no byte-order mark stripped. */
export function decoded(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

export function payloadText(name: string): string {
  return decoded(payload(name));
}

function bytesOf(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

test("payload requires the exact marker line and returns the rest", () => {
  expect(MARKER.length).toBe(18);
  expect(decoded(payloadOf(bytesOf(`${MARKER}Date,Close\n`), "probe"))).toBe("Date,Close\n");
  expect(() => payloadOf(bytesOf("Date,Close\n"), "probe")).toThrow(/no synthetic marker/);
  expect(() => payloadOf(bytesOf("# synthetic: true\r\nDate,Close\n"), "probe")).toThrow(/no synthetic marker/);
  expect(() => payloadOf(bytesOf("# synthetic: tru"), "probe")).toThrow(/no synthetic marker/);
  expect(payload("bom-crlf.csv")[0]).toBe(0xef);
});
