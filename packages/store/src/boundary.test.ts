import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

/**
 * AC10's checker. It reads source text as tokens, so comments and the contents of
 * string, template and regular-expression literals are never mistaken for code; the
 * expressions inside a template's `${…}` are code and are read as such.
 */

type Kind = "name" | "string" | "template" | "regex" | "number" | "punct";

interface Token {
  kind: Kind;
  text: string;
}

const SOURCE = new URL("./", import.meta.url);
const PURE = new Set(["location.ts", "csv.ts", "split.ts"]);
const FORBIDDEN = new Set(["process", "Date", "Math", "fetch", "require", "globalThis"]);
/** After these words a `/` starts a regular expression, not a division. */
const BEFORE_REGEX = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);

function isNameStart(char: string): boolean {
  return /[A-Za-z_$]/.test(char);
}

function isNamePart(char: string): boolean {
  return /[A-Za-z0-9_$]/.test(char);
}

function regexAllowed(previous: Token | undefined): boolean {
  if (previous === undefined) return true;
  if (previous.kind === "name") return BEFORE_REGEX.has(previous.text);
  if (previous.kind === "punct") return ![")", "]", "}"].includes(previous.text);
  return false;
}

/** Tokens of `source` from `start`; with `untilBrace`, stops at the `}` that closes a template's `${`. */
function lex(source: string, start: number, untilBrace: boolean, out: Token[]): number {
  let index = start;
  let depth = 0;
  while (index < source.length) {
    const char = source[index] ?? "";
    const next = source[index + 1] ?? "";
    if (/\s/.test(char)) {
      index += 1;
    } else if (char === "/" && next === "/") {
      while (index < source.length && source[index] !== "\n") index += 1;
    } else if (char === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      if (end === -1) throw new Error("unterminated comment");
      index = end + 2;
    } else if (char === '"' || char === "'") {
      let end = index + 1;
      while (end < source.length && source[end] !== char) {
        if (source[end] === "\\") end += 1;
        if (source[end] === "\n") throw new Error("unterminated string");
        end += 1;
      }
      if (end >= source.length) throw new Error("unterminated string");
      out.push({ kind: "string", text: source.slice(index + 1, end) });
      index = end + 1;
    } else if (char === "`") {
      index = template(source, index + 1, out);
    } else if (char === "/" && regexAllowed(out[out.length - 1])) {
      let end = index + 1;
      let inClass = false;
      while (end < source.length) {
        const at = source[end];
        if (at === "\\") end += 1;
        else if (at === "[") inClass = true;
        else if (at === "]") inClass = false;
        else if (at === "/" && !inClass) break;
        else if (at === "\n") throw new Error("unterminated regular expression");
        end += 1;
      }
      if (end >= source.length) throw new Error("unterminated regular expression");
      end += 1;
      while (end < source.length && /[a-z]/.test(source[end] ?? "")) end += 1;
      out.push({ kind: "regex", text: source.slice(index, end) });
      index = end;
    } else if (isNameStart(char)) {
      let end = index + 1;
      while (end < source.length && isNamePart(source[end] ?? "")) end += 1;
      out.push({ kind: "name", text: source.slice(index, end) });
      index = end;
    } else if (/[0-9]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[0-9A-Za-z_.]/.test(source[end] ?? "")) end += 1;
      out.push({ kind: "number", text: source.slice(index, end) });
      index = end;
    } else {
      if (char === "{") depth += 1;
      if (char === "}") {
        if (untilBrace && depth === 0) return index + 1;
        depth -= 1;
      }
      out.push({ kind: "punct", text: char });
      index += 1;
    }
  }
  if (untilBrace) throw new Error("unterminated template expression");
  return index;
}

/** A template literal from just after its opening backtick; returns the index after its closing one. */
function template(source: string, start: number, out: Token[]): number {
  let index = start;
  let chunk = "";
  while (index < source.length) {
    const char = source[index];
    if (char === "\\") {
      chunk += source.slice(index, index + 2);
      index += 2;
    } else if (char === "`") {
      out.push({ kind: "template", text: chunk });
      return index + 1;
    } else if (char === "$" && source[index + 1] === "{") {
      out.push({ kind: "template", text: chunk });
      chunk = "";
      index = lex(source, index + 2, true, out);
      out.push({ kind: "punct", text: ")" });
    } else {
      chunk += char;
      index += 1;
    }
  }
  throw new Error("unterminated template");
}

export function tokens(source: string): Token[] {
  const out: Token[] = [];
  lex(source, 0, false, out);
  return out;
}

/** Every module the tokens load, by import, export … from, import( or require(; `<computed>` when not a literal. */
export function loads(list: readonly Token[]): string[] {
  const found: string[] = [];
  list.forEach((token, index) => {
    const next = list[index + 1];
    if (token.kind !== "name") return;
    if (token.text === "from" && next?.kind === "string") found.push(next.text);
    else if (token.text === "import" && next?.kind === "string") found.push(next.text);
    else if ((token.text === "import" || token.text === "require") && next?.kind === "punct" && next.text === "(") {
      // Only a lone string literal is a known specifier; anything computed is reported as such.
      const argument = list[index + 2];
      const after = list[index + 3];
      const lone = argument?.kind === "string" && after?.kind === "punct" && (after.text === ")" || after.text === ",");
      found.push(lone ? argument.text : "<computed>");
    }
  });
  return found;
}

/** What AC10 forbids in `file`: node:sqlite outside sqlite.ts; in a pure file, any load not from ./ and any forbidden identifier. */
export function violations(file: string, source: string): string[] {
  const list = tokens(source);
  const found: string[] = [];
  for (const specifier of loads(list)) {
    if (file !== "sqlite.ts" && (specifier === "node:sqlite" || specifier === "<computed>")) found.push(`loads ${specifier}`);
    if (PURE.has(file) && !specifier.startsWith("./")) found.push(`loads ${specifier}`);
  }
  if (PURE.has(file)) {
    for (const token of list) if (token.kind === "name" && FORBIDDEN.has(token.text)) found.push(`uses ${token.text}`);
  }
  return found;
}

function sourceFiles(directory: URL, prefix = ""): string[] {
  const names: string[] = [];
  for (const name of readdirSync(directory).sort()) {
    const path = new URL(name, directory);
    if (statSync(decodeURIComponent(path.pathname)).isDirectory()) names.push(...sourceFiles(new URL(`${name}/`, directory), `${prefix}${name}/`));
    else if (name.endsWith(".ts") && !name.endsWith(".test.ts") && !name.endsWith(".d.ts")) names.push(`${prefix}${name}`);
  }
  return names;
}

function read(name: string): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(join(decodeURIComponent(SOURCE.pathname), name)));
}

test("the checker reads every source file that is neither a test nor a declaration, at least six", () => {
  const files = sourceFiles(SOURCE);
  expect(files.length).toBeGreaterThanOrEqual(6);
  for (const name of ["csv.ts", "index.ts", "location.ts", "split.ts", "sqlite.ts", "store.ts"]) expect(files).toContain(name);
});

test("only sqlite.ts loads node:sqlite, and the pure files load nothing but ./ files and use no forbidden identifier", () => {
  for (const file of sourceFiles(SOURCE)) expect(violations(file, read(file)), file).toEqual([]);
  expect(loads(tokens(read("sqlite.ts")))).toContain("node:sqlite");
  expect(loads(tokens(read("store.ts")))).toContain("./sqlite.ts");
});

test("controls: names in strings, comments and regular expressions pass", () => {
  for (const text of [
    'const a = "Date";',
    "const a = 'process.env';",
    "// Date\n",
    "/* Math.random() and globalThis */",
    "const r = /Date/;",
    "const r = /process|fetch/g.test(x);",
    "const t = `Date ${a} Math`;",
    'import { x } from "./other.ts";',
    'export type { Y } from "./other.ts";',
    "const half = a / b / c;",
  ]) {
    expect(violations("csv.ts", text), text).toEqual([]);
  }
});

test("controls: forbidden identifiers and loads in a pure file fail", () => {
  for (const text of [
    "const now = new Date();",
    "const now = Date.now();",
    "const home = process.env;",
    "const p = globalThis.process;",
    "const r = Math.random();",
    'const page = fetch("x");',
    'const fs = require("./x.ts");',
    "const t = `${Date.now()}`;",
    "const t = `a ${`b ${process.env} c`} d`;",
    'import x from "node:fs";',
    'import "@keel/core";',
    'export { y } from "node:path";',
    'const m = await import("./x.ts" + suffix);',
  ]) {
    expect(violations("location.ts", text), text).not.toEqual([]);
  }
});

test("controls: node:sqlite loaded by a second file fails, in every form", () => {
  for (const text of [
    'import "node:sqlite";',
    'import("node:sqlite");',
    'import { DatabaseSync } from "node:sqlite";',
    'import type { StatementSync } from "node:sqlite";',
    'export { DatabaseSync } from "node:sqlite";',
    'const sqlite = require("node:sqlite");',
  ]) {
    expect(violations("store.ts", text), text).toEqual(["loads node:sqlite"]);
    expect(violations("sqlite.ts", text), text).toEqual([]);
  }
});
