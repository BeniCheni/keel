import { expect, test } from "vitest";
import { type CsvReasonCode, isCivilDate, parseClosesCsv } from "./csv.ts";
import { fixtureNames, payloadText } from "./test-support/fixtures.test.ts";

const reason = (code: CsvReasonCode, line: number | null) => ({ code, line });

const REJECTS: [string, ReturnType<typeof reason>[]][] = [
  ["reject-quoted-field.csv", [reason("quoted-field", 4)]],
  ["reject-no-rows.csv", [reason("no-rows", null)]],
  ["reject-date-column-missing.csv", [reason("date-column-missing", 1)]],
  ["reject-close-column-missing.csv", [reason("close-column-missing", 1)]],
  ["reject-header-duplicate.csv", [reason("header-duplicate", 1)]],
  ["reject-row-width.csv", [reason("row-width", 4)]],
  ["reject-date-invalid.csv", [reason("date-invalid", 4)]],
  ["reject-close-invalid.csv", [reason("close-invalid", 4)]],
  ["reject-date-duplicate.csv", [reason("date-duplicate", 4)]],
];

const ALL_CODES: CsvReasonCode[] = [
  "quoted-field",
  "no-rows",
  "date-column-missing",
  "close-column-missing",
  "header-duplicate",
  "row-width",
  "date-invalid",
  "close-invalid",
  "date-duplicate",
];

test("there is one reject file per rejection reason", () => {
  expect(REJECTS.map(([, reasons]) => reasons[0]?.code).sort()).toEqual([...ALL_CODES].sort());
  expect(fixtureNames().filter((name) => name.startsWith("reject-")).sort()).toEqual(REJECTS.map(([name]) => name).sort());
});

test("each reject file gives exactly its reason and line", () => {
  for (const [name, reasons] of REJECTS) {
    expect(parseClosesCsv(payloadText(name)), name).toEqual({ kind: "rejected", reasons });
  }
});

test("skip-null.csv skips empty and null closes and the blank line, and keeps the rest", () => {
  expect(parseClosesCsv(payloadText("skip-null.csv"))).toEqual({
    kind: "parsed",
    rows: [
      { line: 2, date: "2026-03-02", value: "100.00" },
      { line: 6, date: "2026-03-05", value: "101.50" },
    ],
    skipped: [
      { line: 3, code: "close-empty" },
      { line: 4, code: "line-blank" },
      { line: 5, code: "close-null" },
    ],
  });
});

test("bom-crlf.csv parses with one byte-order mark removed and CRLF endings", () => {
  expect(payloadText("bom-crlf.csv").startsWith("﻿")).toBe(true);
  expect(parseClosesCsv(payloadText("bom-crlf.csv"))).toEqual({
    kind: "parsed",
    rows: [
      { line: 2, date: "2026-03-02", value: "100.00" },
      { line: 3, date: "2026-03-03", value: "100.50" },
    ],
    skipped: [],
  });
});

test("bom-twice.csv keeps its second byte-order mark in the first header cell: date-column-missing at line 1", () => {
  expect(payloadText("bom-twice.csv").startsWith("﻿﻿")).toBe(true);
  expect(parseClosesCsv(payloadText("bom-twice.csv"))).toEqual({ kind: "rejected", reasons: [reason("date-column-missing", 1)] });
});

test("descending.csv comes back in ascending date order, each row with its own line", () => {
  expect(parseClosesCsv(payloadText("descending.csv"))).toEqual({
    kind: "parsed",
    rows: [
      { line: 4, date: "2026-03-03", value: "101.00" },
      { line: 3, date: "2026-03-04", value: "102.00" },
      { line: 2, date: "2026-03-05", value: "103.00" },
    ],
    skipped: [],
  });
});

test("adj-close-only.csv has no Close column, and Adj Close is never read in its place", () => {
  expect(parseClosesCsv(payloadText("adj-close-only.csv"))).toEqual({ kind: "rejected", reasons: [reason("close-column-missing", 1)] });
  expect(parseClosesCsv("Date,Adj Close,Close\n2026-03-02,98.00,100.00\n")).toEqual({
    kind: "parsed",
    rows: [{ line: 2, date: "2026-03-02", value: "100.00" }],
    skipped: [],
  });
});

test("each walk file parses to its Close column, never its Adj Close column", () => {
  for (const name of ["walk-alfa.csv", "walk-brvo.csv", "walk-chrl.csv", "walk-dlta.csv"]) {
    const lines = payloadText(name).split("\n").filter((line) => line !== "");
    const parsed = parseClosesCsv(payloadText(name));
    if (parsed.kind !== "parsed") throw new Error(`${name} did not parse`);
    expect(parsed.rows.length, name).toBe(lines.length - 1);
    for (const row of parsed.rows) {
      const cells = (lines[row.line - 1] ?? "").split(",");
      expect(row.value).toBe(cells[4]);
      expect(row.value).not.toBe(cells[5]);
    }
  }
});

test("the frozen dates: five invalid, two valid", () => {
  for (const date of ["2026-02-29", "2100-02-29", "2026-13-01", "2026-04-31", "2026-4-01"]) {
    expect(isCivilDate(date), date).toBe(false);
    expect(parseClosesCsv(`Date,Close\n${date},1\n`), date).toEqual({ kind: "rejected", reasons: [reason("date-invalid", 2)] });
  }
  for (const date of ["2028-02-29", "2000-02-29"]) {
    expect(isCivilDate(date), date).toBe(true);
    expect(parseClosesCsv(`Date,Close\n${date},1\n`), date).toEqual({
      kind: "parsed",
      rows: [{ line: 2, date, value: "1" }],
      skipped: [],
    });
  }
});

test("a file with three defects gives every reason, in the stated order, not only the first", () => {
  const text = ["Date,Close", "2026-03-02,1", "2026-03-03,1,2", "2026-03-04,abc", "2026-03-02,5"].join("\n");
  expect(parseClosesCsv(text)).toEqual({
    kind: "rejected",
    reasons: [reason("row-width", 3), reason("close-invalid", 4), reason("date-duplicate", 5)],
  });
});

test("a line with both an invalid date and an invalid close gives date-invalid then close-invalid", () => {
  expect(parseClosesCsv("Date,Close\n2026-01-02,1\n2026-02-30,abc\n")).toEqual({
    kind: "rejected",
    reasons: [reason("date-invalid", 3), reason("close-invalid", 3)],
  });
});

test("reasons with line null come first, and a date-invalid line is never counted as skipped", () => {
  expect(parseClosesCsv("Date,Close\n2026-03-02,\n2026-03-02,null\n")).toEqual({
    kind: "rejected",
    reasons: [reason("no-rows", null), reason("date-duplicate", 3)],
  });
  expect(parseClosesCsv("Date,Close\n2026-02-30,\n")).toEqual({ kind: "rejected", reasons: [reason("date-invalid", 2)] });
});

test("a valid date on two data lines is date-duplicate at the second, whether or not either is skipped", () => {
  expect(parseClosesCsv("Date,Close\n2026-03-02,\n2026-03-02,5\n")).toEqual({ kind: "rejected", reasons: [reason("date-duplicate", 3)] });
  expect(parseClosesCsv("Date,Close\n2026-03-02,5\n2026-03-02,5\n")).toEqual({ kind: "rejected", reasons: [reason("date-duplicate", 3)] });
});

test("any double quote rejects the file at each line holding one, and no other rule runs", () => {
  expect(parseClosesCsv('"Date",Close\n2026-13-01,1\n2026-03-02,"1"\n')).toEqual({
    kind: "rejected",
    reasons: [reason("quoted-field", 1), reason("quoted-field", 3)],
  });
});

test("header cells are not trimmed, and a header reason stops the data lines from being checked", () => {
  expect(parseClosesCsv("Date, Close\n2026-03-02,1\n")).toEqual({ kind: "rejected", reasons: [reason("close-column-missing", 1)] });
  expect(parseClosesCsv("Day,Last\n2026-13-01,abc\n")).toEqual({
    kind: "rejected",
    reasons: [reason("date-column-missing", 1), reason("close-column-missing", 1)],
  });
  expect(parseClosesCsv("Date,Date,Close\n2026-03-02,2026-03-02,1\n")).toEqual({
    kind: "rejected",
    reasons: [reason("header-duplicate", 1)],
  });
  expect(parseClosesCsv("Date,B,Close,A,B,A,A\n")).toEqual({
    kind: "rejected",
    reasons: [reason("header-duplicate", 1), reason("header-duplicate", 1)],
  });
});

test("blank lines are skipped as line-blank, except the one after a final newline", () => {
  expect(parseClosesCsv("\n\nDate,Close\n2026-03-02,1\n")).toEqual({
    kind: "parsed",
    rows: [{ line: 4, date: "2026-03-02", value: "1" }],
    skipped: [
      { line: 1, code: "line-blank" },
      { line: 2, code: "line-blank" },
    ],
  });
  expect(parseClosesCsv("Date,Close\n2026-03-02,1")).toEqual(parseClosesCsv("Date,Close\n2026-03-02,1\n"));
  expect(parseClosesCsv("Date,Close\n2026-03-02,1\n\n")).toEqual({
    kind: "parsed",
    rows: [{ line: 2, date: "2026-03-02", value: "1" }],
    skipped: [{ line: 3, code: "line-blank" }],
  });
});

test("no non-blank line, or no data row left after the skips, is no-rows", () => {
  for (const text of ["", "\n", "\n\n", "Date,Close\n", "Date,Close\n2026-03-02,\n\n2026-03-03,null\n"]) {
    expect(parseClosesCsv(text), JSON.stringify(text)).toEqual({ kind: "rejected", reasons: [reason("no-rows", null)] });
  }
});

test("one carriage return at a line's end is removed, and only one", () => {
  expect(parseClosesCsv("Date,Close\r\n2026-03-02,1\r\n")).toEqual({
    kind: "parsed",
    rows: [{ line: 2, date: "2026-03-02", value: "1" }],
    skipped: [],
  });
  expect(parseClosesCsv("Date,Close\r\r\n2026-03-02,1\n")).toEqual({ kind: "rejected", reasons: [reason("close-column-missing", 1)] });
});

test("only one leading byte-order mark is removed", () => {
  expect(parseClosesCsv("﻿Date,Close\n2026-03-02,1\n").kind).toBe("parsed");
  expect(parseClosesCsv("﻿﻿Date,Close\n2026-03-02,1\n")).toEqual({ kind: "rejected", reasons: [reason("date-column-missing", 1)] });
});

test("a close is S03's grammar and greater than zero; exactly empty or exactly null is a skip", () => {
  for (const value of ["1", "0.000001", "95.1", "95.10", "9999999999.999999", "140.000001"]) {
    expect(parseClosesCsv(`Date,Close\n2026-03-02,${value}\n`).kind, value).toBe("parsed");
  }
  for (const value of ["0", "0.0", "0.000000", "01", "1.", ".5", "1.1234567", "12345678901", "1e3", "-1", "+1", " 1", "1 ", "NULL", "Null", "nan"]) {
    expect(parseClosesCsv(`Date,Close\n2026-03-01,1\n2026-03-02,${value}\n`), value).toEqual({
      kind: "rejected",
      reasons: [reason("close-invalid", 3)],
    });
  }
});

test("a data line of the wrong width is row-width, and its cells are not checked", () => {
  expect(parseClosesCsv("Date,Close\n2026-03-01,1\n2026-13-01,abc,x\n")).toEqual({ kind: "rejected", reasons: [reason("row-width", 3)] });
  expect(parseClosesCsv("Date,Close\n2026-03-01,1\n2026-03-02\n")).toEqual({ kind: "rejected", reasons: [reason("row-width", 3)] });
});
