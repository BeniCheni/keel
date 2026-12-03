import { expect, test } from "vitest";
import { parseClosesCsv } from "./csv.ts";
import { closesFor, connectionOf, importCloses, sourceIdFor } from "./store.ts";
import { payload, payloadText } from "./test-support/fixtures.test.ts";
import {
  bytes,
  counts,
  imported,
  importFixture,
  importText,
  NOW,
  openIn,
  rows,
  sha256,
} from "./test-support/store.test.ts";

const WALKS: [string, string][] = [
  ["walk-alfa.csv", "ALFA"],
  ["walk-brvo.csv", "BRVO"],
  ["walk-chrl.csv", "CHRL"],
  ["walk-dlta.csv", "DLTA"],
];

function dataLines(text: string): string[] {
  return text.split("\n").filter((line) => line !== "").slice(1);
}

/** walk-alfa.csv's payload with the Close cell of the data line at `index` set to `value`. */
function walkCopy(index: number, value: string): { text: string; date: string; was: string } {
  const lines = payloadText("walk-alfa.csv").split("\n");
  const cells = (lines[index + 1] ?? "").split(",");
  const date = cells[0] ?? "";
  const was = cells[4] ?? "";
  cells[4] = value;
  lines[index + 1] = cells.join(",");
  return { text: lines.join("\n"), date, was };
}

test("the four walk files give added equal to their data-line counts", () => {
  const store = openIn();
  for (const [name, ticker] of WALKS) {
    const lines = dataLines(payloadText(name));
    const result = imported(importFixture(store, ticker, name));
    expect(lines.length, name).toBe(502);
    expect(result, name).toEqual({
      kind: "imported",
      sourceId: sourceIdFor(sha256(payload(name)), ticker),
      sha256: sha256(payload(name)),
      rows: lines.length,
      added: lines.length,
      duplicates: 0,
      skipped: [],
      conflicts: [],
      flags: [],
      previous: { reason: "no-earlier-close" },
    });
  }
  expect(counts(store)).toEqual({ documents: 4, sources: 4, observations: 4 * 502, observation_flags: 0 });
});

test("a second import of the same bytes adds nothing, stores no flag and leaves the flag count", () => {
  const store = openIn();
  for (const [name, ticker, flagCount] of [
    ["walk-alfa.csv", "ALFA", 0],
    ["split-half.csv", "BRVO", 1],
  ] as const) {
    const first = imported(importFixture(store, ticker, name));
    expect(first.flags.length, name).toBe(flagCount);
    const before = counts(store);
    const again = imported(importFixture(store, ticker, name));
    expect(again, name).toEqual({ ...first, added: 0, duplicates: first.rows, flags: [] });
    expect(counts(store), name).toEqual(before);
  }
  expect(counts(store)["observation_flags"]).toBe(1);
});

test("a one-row file with a different value on a stored date gives added 1 and that one conflict", () => {
  const store = openIn();
  imported(importFixture(store, "ALFA", "walk-alfa.csv"));
  const [date, , , , close] = (dataLines(payloadText("walk-alfa.csv"))[10] ?? "").split(",");
  const result = imported(importText(store, "ALFA", `Date,Close\n${date},999.99\n`));
  expect(result).toMatchObject({ rows: 1, added: 1, duplicates: 0, conflicts: [{ date, values: [close, "999.99"] }] });
});

test("a copy of walk-alfa.csv with one Close changed adds every row, and only that date is a conflict", () => {
  const store = openIn();
  imported(importFixture(store, "ALFA", "walk-alfa.csv"));
  const copy = walkCopy(200, "999.99");
  const result = imported(importText(store, "ALFA", copy.text, "walk-alfa-copy.csv"));
  expect(result).toMatchObject({ rows: 502, added: 502, duplicates: 0 });
  expect(result.conflicts).toEqual([{ date: copy.date, values: [copy.was, "999.99"] }]);
});

test("a date of the copy that already held two differing values is listed with the changed one, in date order", () => {
  const store = openIn();
  imported(importFixture(store, "ALFA", "walk-alfa.csv"));
  const [held, , , , heldClose] = (dataLines(payloadText("walk-alfa.csv"))[300] ?? "").split(",");
  expect(imported(importText(store, "ALFA", `Date,Close\n${held},888.88\n`)).conflicts).toEqual([
    { date: held, values: [heldClose, "888.88"] },
  ]);
  const copy = walkCopy(200, "999.99");
  expect(copy.date < (held ?? "")).toBe(true);
  const result = imported(importText(store, "ALFA", copy.text, "walk-alfa-copy.csv"));
  expect(result.conflicts).toEqual([
    { date: copy.date, values: [copy.was, "999.99"] },
    { date: held, values: [heldClose, "888.88", heldClose] },
  ]);
});

test("95.10 from a second source on a date stored as 95.1 is added, is no conflict, and both texts come back", () => {
  const store = openIn();
  const first = imported(importText(store, "ALFA", "Date,Close\n2026-03-02,95.1\n"));
  const second = imported(importText(store, "ALFA", "Date,Close\n2026-03-02,95.10\n"));
  expect(second).toMatchObject({ added: 1, duplicates: 0, conflicts: [] });
  const expected = [
    { ticker: "ALFA", date: "2026-03-02", value: "95.1", source: first.sourceId },
    { ticker: "ALFA", date: "2026-03-02", value: "95.10", source: second.sourceId },
  ].sort((left, right) => (left.source < right.source ? -1 : 1));
  expect(closesFor(store, ["ALFA"], "2026-03-02")).toEqual(expected);
});

test("the raw payload of bom-twice.csv is rejected and stores nothing; bom-crlf.csv imports every row it parses to", () => {
  const store = openIn();
  imported(importFixture(store, "ALFA", "walk-alfa.csv"));
  const before = counts(store);
  expect(importFixture(store, "BRVO", "bom-twice.csv")).toEqual({
    kind: "rejected",
    reasons: [{ code: "date-column-missing", line: 1 }],
  });
  expect(counts(store)).toEqual(before);

  const parsed = parseClosesCsv(payloadText("bom-crlf.csv"));
  if (parsed.kind !== "parsed") throw new Error("bom-crlf.csv did not parse");
  const result = imported(importFixture(store, "CHRL", "bom-crlf.csv"));
  expect(result).toMatchObject({ rows: parsed.rows.length, added: parsed.rows.length });
  expect(closesFor(store, ["CHRL"], "2026-12-31")).toEqual(
    parsed.rows.map((row) => ({ ticker: "CHRL", date: row.date, value: row.value, source: result.sourceId })),
  );
});

test("the source ID is csv-, 48 hex digits of the hash, -, and the ticker in lower case with . written -", () => {
  const store = openIn();
  const text = "Date,Close\n2026-03-02,100\n";
  const digest = sha256(bytes(text));
  const result = imported(importText(store, "BRK.B", text));
  expect(result.sha256).toBe(digest);
  expect(result.sourceId).toBe(`csv-${digest.slice(0, 48)}-brk-b`);
  expect(sourceIdFor(digest, "ABCDEFGH.J")).toBe(`csv-${digest.slice(0, 48)}-abcdefgh-j`);
  expect(sourceIdFor(digest, "ABCDEFGH.J")).toHaveLength(63);
  expect(sourceIdFor(digest, "ABCDEFGH.J")).toMatch(/^[a-z0-9][a-z0-9-]{0,63}$/);
  expect(rows(store, "SELECT id, document_id, series_key, retrieved_at FROM sources")).toEqual([
    { id: result.sourceId, document_id: 1, series_key: "close:BRK.B", retrieved_at: NOW },
  ]);
  expect(rows(store, "SELECT kind, file_name, sha256, redacted FROM documents")).toEqual([
    { kind: "csv-closes", file_name: "closes.csv", sha256: digest, redacted: 0 },
  ]);
  expect(rows(store, "SELECT series_key, as_of_date, value, source_id, provenance, imported_at FROM observations")).toEqual([
    { series_key: "close:BRK.B", as_of_date: "2026-03-02", value: "100", source_id: result.sourceId, provenance: "imported-csv", imported_at: NOW },
  ]);
});

test("source-id-collision, from a source the test stores first with the import's ID and another document", () => {
  const store = openIn();
  const text = "Date,Close\n2026-03-02,100\n";
  const id = sourceIdFor(sha256(bytes(text)), "ALFA");
  const connection = connectionOf(store);
  connection.run(
    "INSERT INTO documents (kind, file_name, sha256, redacted) VALUES ('csv-closes', 'other.csv', ?, 0)",
    "0".repeat(64),
  );
  connection.run(
    "INSERT INTO sources (id, kind, document_id, series_key, page, url, retrieved_at) VALUES (?, 'csv-closes', 1, 'close:ALFA', NULL, NULL, ?)",
    id,
    NOW,
  );
  const before = counts(store);
  expect(importText(store, "ALFA", text)).toEqual({ kind: "error", code: "source-id-collision" });
  expect(counts(store)).toEqual(before);
});

test("document-other-series, and each input error, leave the row counts of all four tables unchanged", () => {
  const store = openIn();
  const text = "Date,Close\n2026-03-02,100\n";
  imported(importText(store, "ALFA", text));
  const before = counts(store);
  const ok = { ticker: "BRVO", fileName: "closes.csv", bytes: bytes("Date,Close\n2026-03-03,100\n"), now: NOW };
  const cases: [string, Parameters<typeof importCloses>[1]][] = [
    ["document-other-series", { ...ok, bytes: bytes(text) }],
    ...["", "alfa", "1ALFA", "AL-FA", "ALFA ", "ABCDEFGHIJK"].map(
      (ticker): [string, Parameters<typeof importCloses>[1]] => ["ticker-invalid", { ...ok, ticker }],
    ),
    ...["", "a/b.csv", "a\\b.csv", "a\u0000b.csv", "a\nb.csv", "a\u007fb.csv", "a\u0085b.csv", "x".repeat(256)].map(
      (fileName): [string, Parameters<typeof importCloses>[1]] => ["file-name-invalid", { ...ok, fileName }],
    ),
    ["file-too-large", { ...ok, bytes: new Uint8Array(5_000_001).fill(0x41) }],
    ...[[0xff], [0x80], [0xc0, 0x80], [0xed, 0xa0, 0x80], [0x44, 0xe2, 0x82]].map(
      (data): [string, Parameters<typeof importCloses>[1]] => ["encoding-invalid", { ...ok, bytes: Uint8Array.from(data) }],
    ),
    ...[
      "2026-11-30T17:00:00Z",
      "2026-11-30T17:00:00.000+00:00",
      "2026-11-30 17:00:00.000Z",
      "2026-02-30T17:00:00.000Z",
      "2026-11-30T24:00:00.000Z",
      "2026-11-30T17:60:00.000Z",
      "2026-11-30T17:00:60.000Z",
      "",
    ].map((now): [string, Parameters<typeof importCloses>[1]] => ["now-invalid", { ...ok, now }]),
  ];
  for (const [code, input] of cases) {
    expect(importCloses(store, input), `${code} ${JSON.stringify(input.ticker)} ${JSON.stringify(input.fileName)} ${input.now}`).toEqual({
      kind: "error",
      code,
    });
    expect(counts(store), code).toEqual(before);
  }
});

test("the limits themselves are accepted: a 255-character name, 5,000,000 bytes, a one-letter ticker", () => {
  const store = openIn();
  const ok = { ticker: "A", fileName: "x".repeat(255), bytes: bytes("Date,Close\n2026-03-03,100\n"), now: NOW };
  expect(importCloses(store, ok).kind).toBe("imported");
  expect(importCloses(store, { ...ok, fileName: "é".repeat(255), bytes: bytes("Date,Close\n2026-03-04,100\n") }).kind).toBe("imported");
  expect(importCloses(store, { ...ok, bytes: new Uint8Array(5_000_000).fill(0x41) })).toEqual({
    kind: "rejected",
    reasons: [
      { code: "date-column-missing", line: 1 },
      { code: "close-column-missing", line: 1 },
    ],
  });
});
