import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

/**
 * AC10's checker. It reads source text as tokens, so comments and the contents of
 * string, template and regular-expression literals are never mistaken for code; the
 * expressions inside a template's `${…}` are code and are read as such. A name is read
 * as the language reads it: Unicode letters, and each `\uXXXX` or `\u{…}` escape read as
 * its character, so an escaped name is compared by what it spells. A `/` after the `)`
 * that closes the condition of `if`, `while`, `for` or `with` starts a regular expression.
 * A `/` divides after TypeScript's non-null `!` or a postfix `++` or `--` that follows an
 * operand (`++` and `--` are read only from two adjacent characters), and after a word that comes before an expression when it is a property or
 * private name (`a.of`, `this.#in`); after a prefix `!`, `++` or `--` it starts one.
 *
 * In every file, a load whose specifier the checker cannot read as plain text fails:
 * one computed at run time, a template, or a string holding any backslash escape.
 * Outside sqlite.ts, a file also fails when it loads node:sqlite or a module that runs
 * code, names a loader that takes a module's name at run time (or a way to reach one),
 * or holds a string or template that, with its escapes read, names node:sqlite or such
 * a loader. location.ts, csv.ts and split.ts load only each other and use no forbidden
 * identifier. What a check of tokens cannot see is a name put together at run time from
 * pieces, such as `f["con" + "structor"]`.
 */

type Kind = "name" | "string" | "template" | "regex" | "number" | "punct";

interface Token {
  kind: Kind;
  /** For a name, the name it spells, with its escapes read. */
  text: string;
  /** On a `)`: it closes the condition of `if`, `while`, `for` or `with`. */
  condition?: boolean;
}

interface Load {
  /** The specifier as written, or `<computed>` when the argument is not one string literal. */
  specifier: string;
  /** The index of the specifier's token; -1 when computed. */
  at: number;
}

const SOURCE = new URL("./", import.meta.url);
const SQLITE = "node:sqlite";
const COMPUTED = "<computed>";
const PURE = ["location.ts", "csv.ts", "split.ts"];
const FORBIDDEN = new Set(["process", "Date", "Math", "fetch", "require", "globalThis"]);
/** Loaders that take a module's name at run time, and the names that reach them without naming them. */
const LOADERS = new Set(["require", "createRequire", "getBuiltinModule", "eval", "Function", "constructor", "process", "globalThis"]);
/** Modules that load or run code named at run time. */
const RUNS_CODE = new Set(["module", "vm", "worker_threads", "child_process", "process"].flatMap((name) => [name, `node:${name}`]));
/** After these words a `/` starts a regular expression, not a division. */
const BEFORE_REGEX = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);
const SIMPLE_ESCAPES: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "0": "\0" };
/** The words whose condition in `(…)` a statement follows, so a `/` after its `)` starts a regular expression. */
const CONDITION_HEADS = new Set(["if", "while", "for", "with"]);
/** An escape in a name: `\uXXXX` or `\u{…}`. */
const NAME_ESCAPE = /\\u(?:\{([0-9A-Fa-f]+)\}|([0-9A-Fa-f]{4}))/y;

function isNameStart(char: string): boolean {
  return /^[\p{ID_Start}_$]$/u.test(char);
}

function isNamePart(char: string): boolean {
  // U+200C and U+200D, the two joiners, may also continue a name.
  return /^[\p{ID_Continue}_$]$/u.test(char) || char.codePointAt(0) === 0x200c || char.codePointAt(0) === 0x200d;
}

/** The whole character at `index`, an astral one included. */
function charAt(source: string, index: number): string {
  const point = source.codePointAt(index);
  return point === undefined ? "" : String.fromCodePoint(point);
}

/** The escape `\uXXXX` or `\u{…}` at `index`, read: its character and the index after it; null when there is none. */
function nameEscape(source: string, index: number): { char: string; end: number } | null {
  NAME_ESCAPE.lastIndex = index;
  const match = NAME_ESCAPE.exec(source);
  if (match === null) return null;
  const point = Number.parseInt(match[1] ?? match[2] ?? "", 16);
  if (!(point <= 0x10ffff)) return null;
  return { char: String.fromCodePoint(point), end: NAME_ESCAPE.lastIndex };
}

/** The name from `start`, with each escape read as its character: the name the language sees. */
function readName(source: string, start: number): { text: string; end: number } {
  let text = "";
  let index = start;
  while (index < source.length) {
    const escape = nameEscape(source, index);
    if (escape !== null) {
      text += escape.char;
      index = escape.end;
      continue;
    }
    const char = charAt(source, index);
    if (!(text === "" ? isNameStart(char) : isNamePart(char))) break;
    text += char;
    index += char.length;
  }
  return { text, end: index };
}

/** Whether a `(` after `list` opens the condition of `if`, `while`, `for` (`for await` too) or `with`. */
function opensCondition(list: readonly Token[]): boolean {
  const last = list.length - 1;
  const forAwait = list[last]?.kind === "name" && list[last]?.text === "await" && list[last - 1]?.kind === "name" && list[last - 1]?.text === "for";
  const head = list[forAwait ? last - 1 : last];
  const before = list[forAwait ? last - 2 : last - 1];
  // A property or private name spelled like the word (`a.if(…)`, `this.#for(…)`) heads no condition.
  const property = before?.kind === "punct" && (before.text === "." || before.text === "#");
  return head?.kind === "name" && CONDITION_HEADS.has(head.text) && !property;
}

/**
 * Whether `token` ends an operand: a name other than a word in BEFORE_REGEX, a number, a
 * string or template, a `]`, or a `)` that closes no condition.
 */
function endsOperand(token: Token | undefined): boolean {
  if (token === undefined) return false;
  if (token.kind === "name") return !BEFORE_REGEX.has(token.text);
  if (token.kind === "number" || token.kind === "string" || token.kind === "template") return true;
  return token.kind === "punct" && (token.text === "]" || (token.text === ")" && token.condition !== true));
}

/** Whether a `/` after the tokens in `list` starts a regular expression, not a division. */
function regexAllowed(list: readonly Token[]): boolean {
  const last = list.length - 1;
  const previous = list[last];
  if (previous === undefined) return true;
  if (previous.kind === "name") {
    // A word in BEFORE_REGEX used as a property or private name (`a.of`, `a?.of`, `this.#of`) ends an operand.
    const before = list[last - 1];
    const property = before?.kind === "punct" && (before.text === "." || before.text === "#");
    return BEFORE_REGEX.has(previous.text) && !property;
  }
  if (previous.kind === "punct") {
    // TypeScript's non-null `!` after an operand ends it; a prefix `!`, after an operator, an
    // opening bracket, a word in BEFORE_REGEX or nothing, comes before an expression.
    if (previous.text === "!") return !endsOperand(list[last - 1]);
    // So do a postfix `++` and `--`, each lexed from two adjacent characters.
    if (previous.text === "++" || previous.text === "--") return !endsOperand(list[last - 1]);
    return previous.condition === true || ![")", "]", "}"].includes(previous.text);
  }
  return false;
}

/** Tokens of `source` from `start`; with `untilBrace`, stops at the `}` that closes a template's `${`. */
function lex(source: string, start: number, untilBrace: boolean, out: Token[]): number {
  let index = start;
  let depth = 0;
  /** One entry per open `(`: whether it opens a condition. */
  const conditions: boolean[] = [];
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
        // An escape takes the character after it, a line break included (a line continuation).
        if (source[end] === "\\") end += source[end + 1] === "\r" && source[end + 2] === "\n" ? 3 : 2;
        else if (source[end] === "\n") throw new Error("unterminated string");
        else end += 1;
      }
      if (end >= source.length) throw new Error("unterminated string");
      out.push({ kind: "string", text: source.slice(index + 1, end) });
      index = end + 1;
    } else if (char === "`") {
      index = template(source, index + 1, out);
    } else if (char === "/" && regexAllowed(out)) {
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
    } else if (isNameStart(charAt(source, index)) || nameEscape(source, index) !== null) {
      const name = readName(source, index);
      out.push({ kind: "name", text: name.text });
      index = name.end;
    } else if (/[0-9]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[0-9A-Za-z_.]/.test(source[end] ?? "")) end += 1;
      out.push({ kind: "number", text: source.slice(index, end) });
      index = end;
    } else if ((char === "+" || char === "-") && next === char) {
      // `++` and `--` only from adjacent characters: a spaced `+ +` is two operators.
      out.push({ kind: "punct", text: `${char}${char}` });
      index += 2;
    } else {
      if (char === "{") depth += 1;
      if (char === "}") {
        if (untilBrace && depth === 0) return index + 1;
        depth -= 1;
      }
      if (char === "(") conditions.push(opensCondition(out));
      if (char === ")") out.push({ kind: "punct", text: char, condition: conditions.pop() === true });
      else out.push({ kind: "punct", text: char });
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

/** A string's or template's text with its escapes read, as the language reads them. */
export function decoded(raw: string): string {
  return raw.replace(
    /\\(?:u\{([0-9A-Fa-f]+)\}|u([0-9A-Fa-f]{4})|x([0-9A-Fa-f]{2})|(\r\n|[\n\r\u2028\u2029])|([\s\S]))/g,
    (_match: string, braced?: string, four?: string, two?: string, lineBreak?: string, other?: string) => {
      const hex = braced ?? four ?? two;
      if (hex !== undefined) return String.fromCodePoint(Number.parseInt(hex, 16));
      if (lineBreak !== undefined) return "";
      return SIMPLE_ESCAPES[other ?? ""] ?? other ?? "";
    },
  );
}

/** Every load in the tokens, by import, export … from, import( or require(. */
function loadSites(list: readonly Token[]): Load[] {
  const found: Load[] = [];
  list.forEach((token, index) => {
    const next = list[index + 1];
    if (token.kind !== "name") return;
    if ((token.text === "from" || token.text === "import") && next?.kind === "string") found.push({ specifier: next.text, at: index + 1 });
    else if ((token.text === "import" || token.text === "require") && next?.kind === "punct" && next.text === "(") {
      // Only a lone string literal is a known specifier; anything else is reported as computed.
      const argument = list[index + 2];
      const after = list[index + 3];
      const lone = argument?.kind === "string" && after?.kind === "punct" && (after.text === ")" || after.text === ",");
      found.push(lone ? { specifier: argument.text, at: index + 2 } : { specifier: COMPUTED, at: -1 });
    }
  });
  return found;
}

/** Every module the tokens load, as written; `<computed>` when not a literal. */
export function loads(list: readonly Token[]): string[] {
  return loadSites(list).map((load) => load.specifier);
}

/** What AC10 forbids in `file`. */
export function violations(file: string, source: string): string[] {
  const list = tokens(source);
  const sites = loadSites(list);
  const own = file === "sqlite.ts";
  const pure = PURE.includes(file);
  const pureLoads = PURE.filter((name) => name !== file).map((name) => `./${name}`);
  const found: string[] = [];
  for (const { specifier } of sites) {
    if (specifier === COMPUTED || specifier.includes("\\")) found.push(`loads ${specifier}, which is not plain text`);
    else if (!own && (specifier === SQLITE || RUNS_CODE.has(specifier))) found.push(`loads ${specifier}`);
    if (pure && !pureLoads.includes(specifier)) found.push(`a pure file loads ${specifier}`);
  }
  const specifiers = new Set(sites.map((site) => site.at));
  list.forEach((token, index) => {
    if (token.kind === "name" && ((!own && LOADERS.has(token.text)) || (pure && FORBIDDEN.has(token.text)))) found.push(`uses ${token.text}`);
    if (!own && (token.kind === "string" || token.kind === "template") && !specifiers.has(index)) {
      const text = decoded(token.text);
      if (text.includes(SQLITE) || LOADERS.has(text)) found.push(`names ${text}`);
    }
  });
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

/** The six plain forms of a load of node:sqlite. */
const PLAIN_SQLITE_LOADS = [
  'import "node:sqlite";',
  'import("node:sqlite");',
  'import { DatabaseSync } from "node:sqlite";',
  'import type { StatementSync } from "node:sqlite";',
  'export { DatabaseSync } from "node:sqlite";',
  'const sqlite = require("node:sqlite");',
];

test("the checker reads every source file that is neither a test nor a declaration, at least six", () => {
  const files = sourceFiles(SOURCE);
  expect(files.length).toBeGreaterThanOrEqual(6);
  for (const name of ["csv.ts", "index.ts", "location.ts", "split.ts", "sqlite.ts", "store.ts"]) expect(files).toContain(name);
});

test("only sqlite.ts loads node:sqlite, every specifier reads as plain text, and the pure files load only each other and use no forbidden identifier", () => {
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
    'import { x } from "./split.ts";',
    'export type { Y } from "./location.ts";',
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

test("controls: a pure file loads only the other two pure files", () => {
  expect(violations("split.ts", 'import { parseClosesCsv } from "./csv.ts";')).toEqual([]);
  expect(violations("location.ts", 'export type { CsvRow } from "./csv.ts";')).toEqual([]);
  expect(violations("csv.ts", 'import { splitFlags } from "./split.ts";')).toEqual([]);
  expect(violations("csv.ts", 'import { storePath } from "./location.ts";')).toEqual([]);
  for (const file of PURE) {
    for (const text of [
      'import "./sqlite.ts";',
      'import { openStore } from "./store.ts";',
      'import type { Store } from "./store.ts";',
      'export { storePath } from "./index.ts";',
      'import "./other.ts";',
      'import "../csv.ts";',
      'import "./csv.ts/../sqlite.ts";',
      `import "./${file}";`,
    ]) {
      expect(violations(file, text), `${file}: ${text}`).not.toEqual([]);
    }
  }
});

test("controls: a load whose specifier is not plain text fails in every file, sqlite.ts included", () => {
  for (const text of [
    'import("node:\\u0073qlite");',
    'import "node:\\x73qlite";',
    'import { DatabaseSync } from "node:\\u{73}qlite";',
    'export * from "node:sqlit\\u0065";',
    'const sqlite = require("node:\\u0073qlite");',
    'import "node:\\\nsqlite";',
    'import "node:\\u0066s";',
    "const sqlite = await import(`node:sqlite`);",
    'const sqlite = await import("node:" + "sqlite");',
    "const sqlite = await import(name);",
  ]) {
    for (const file of ["store.ts", "index.ts", "sqlite.ts", "csv.ts"]) expect(violations(file, text), `${file}: ${text}`).not.toEqual([]);
  }
});

test("controls: node:sqlite loaded by a second file fails in every plain form, and sqlite.ts may load it", () => {
  for (const text of PLAIN_SQLITE_LOADS) {
    expect(violations("store.ts", text), text).toContain("loads node:sqlite");
    expect(violations("sqlite.ts", text), text).toEqual([]);
  }
});

test("controls: outside sqlite.ts, every other form that could load node:sqlite fails", () => {
  for (const text of [
    'const sqlite = process.getBuiltinModule("node:sqlite");',
    "const sqlite = process.getBuiltinModule(name);",
    "const load = createRequire(import.meta.url);",
    'const id = "node:\\u0073qlite";',
    "const id = `node:sqlite`;",
    'const pick = loader["getBuiltinModule"];',
    'const run = globalThis["eval"];',
    "const run = eval;",
    "const make = Function;",
    "const make = (async () => {}).constructor;",
    'import { runInThisContext } from "node:vm";',
    'import { Worker } from "node:worker_threads";',
    'import { spawnSync } from "child_process";',
    'import { register } from "node:module";',
    'import process from "node:process";',
  ]) {
    for (const file of ["store.ts", "index.ts"]) expect(violations(file, text), `${file}: ${text}`).not.toEqual([]);
  }
});

test("controls: outside sqlite.ts, ordinary loads and names that only resemble node:sqlite pass", () => {
  for (const text of [
    'import { createHash } from "node:crypto";',
    'import { type Connection, openConnection } from "./sqlite.ts";',
    'const FILE_NAME = "keel.sqlite";',
    'const schema = "SELECT name FROM sqlite_schema";',
    "// node:sqlite, eval and process in a comment\n",
    "/* getBuiltinModule */",
  ]) {
    expect(violations("store.ts", text), text).toEqual([]);
  }
});

test("controls: escapes are read as the language reads them", () => {
  expect(decoded("node:\\u0073qlite")).toBe("node:sqlite");
  expect(decoded("node:\\x73qlite")).toBe("node:sqlite");
  expect(decoded("node:\\u{73}qlite")).toBe("node:sqlite");
  expect(decoded("node:\\\nsqlite")).toBe("node:sqlite");
  expect(decoded("node:\\\r\nsqlite")).toBe("node:sqlite");
  expect(decoded("a\\tb\\\\c\\'d")).toBe("a\tb\\c'd");
});

test("controls: a name is read as the language reads it, its escapes and Unicode letters included", () => {
  expect(violations("csv.ts", "void D\\u0061te;")).toEqual(["uses Date"]);
  expect(violations("csv.ts", "void \\u{44}ate;")).toEqual(["uses Date"]);
  for (const [file, text, found] of [
    ["split.ts", "const env = \\u0070rocess.env;", "uses process"],
    ["location.ts", "const r = M\\u{61}th.random();", "uses Math"],
    ["location.ts", "const g = glob\\u{000061}l\\u0054his;", "uses globalThis"],
    ["store.ts", 'const sqlite = requir\\u0065("node:sqlite");', "loads node:sqlite"],
    ["index.ts", "const make = \\u{46}unction;", "uses Function"],
  ] as const) {
    expect(violations(file, text), `${file}: ${text}`).toContain(found);
  }
  for (const text of ["const D\\u0061ta = 1;", "const xD\\u0061te = 1;", "const Dateé = 1;", "const ünï = Dated;"]) {
    expect(violations("csv.ts", text), text).toEqual([]);
  }
});

test("controls: after the ) of an if, while, for or with condition a / starts a regular expression; after any other ) it divides", () => {
  for (const text of [
    'if (false) /Date/.test("synthetic");',
    'while (false) /Date/.test("synthetic");',
    'for (;;) /Date/.test("synthetic");',
    "for await (const line of lines) /Date/.test(line);",
    'with (scope) /Date/.test("synthetic");',
    'if (f(a)) /Date/.test("synthetic");',
    'if (a) b(); else if (c) /Math/.test("synthetic");',
  ]) {
    expect(violations("csv.ts", text), text).toEqual([]);
  }
  for (const text of [
    "const x = f(a) / Date.now() / 2;",
    "const x = a.if(b) / Date.now() / 2;",
    "const x = a?.for(b) / Math.random() / 2;",
    "const x = this.#while(b) / Date.now() / 2;",
    "if (a) x = f(b) / Date.now() / 2;",
  ]) {
    expect(violations("csv.ts", text), text).not.toEqual([]);
  }
});

test("controls: after a non-null !, a postfix ++ or --, or a property spelled like a word before an expression a / divides; after a prefix ! it starts a regular expression", () => {
  // Pass 2.5's three forms (F13), each planted at the end of the file it was found in.
  for (const [file, text, found] of [
    ["split.ts", "export const mutant = [1][0]! / Math.max(1, 2); // synthetic\n", "uses Math"],
    ["csv.ts", "let mutantCount = 0;\nexport const mutant = mutantCount++ / Date.now() / 2;\n", "uses Date"],
    ["store.ts", 'export async function mutant(n: number | undefined): Promise<number> {\n  return n! / Object.keys(await import("node:sqlite")).length; // synthetic\n}\n', "loads node:sqlite"],
  ] as const) {
    expect(violations(file, `${read(file)}\n${text}`), `${file}: ${text}`).toContain(found);
  }
  for (const [text, found] of [
    ["const x = count-- / Date.now() / 2;", "uses Date"],
    ["const x = f(a)! / Date.now() / 2;", "uses Date"],
    ["const x = `t`! / Math.random() / 2;", "uses Math"],
    ["const x = a.of / Date.now() / 2;", "uses Date"],
    ["const x = a?.in / Math.random() / 2;", "uses Math"],
    ["const x = this.#of / Date.now() / 2;", "uses Date"],
    ["const x = a.return / Math.random() / 2;", "uses Math"],
  ] as const) {
    expect(violations("csv.ts", text), text).toContain(found);
  }
  // The mirrors: after a prefix ! a regular expression is still read as one, and a property
  // spelled like such a word is still followed by a division.
  for (const text of ["if (!/Date/.test(s)) x();", "const y = !/Math/.test(s);", "return !/Date/.test(s);", "const z = !!/Date/.test(s);", "if (a) !/Date/.test(s);"]) {
    expect(violations("csv.ts", text), text).toEqual([]);
    expect(tokens(text).filter((token) => token.kind === "regex").length, text).toBe(1);
  }
  for (const text of ["const x = a.of / b / c;", "const x = a! / b / c;", "const x = i++ / b / c;"]) {
    expect(violations("csv.ts", text), text).toEqual([]);
    expect(tokens(text).filter((token) => token.kind === "regex"), text).toEqual([]);
  }
});

test("controls: ++ and -- are read only from adjacent characters, so after a spaced + + or - - a / starts a regular expression", () => {
  // Codex's form (F19), planted at the end of csv.ts.
  const planted = `${read("csv.ts")}\nexport const reviewValue = 1 + +/Date/.source.length;\n`;
  expect(violations("csv.ts", planted)).toEqual([]);
  for (const text of ["const n = 1 + +/Date/.source.length;", "const n = 1 - -/Date/.source.length;", "const n = a + +/Math/.source.length;"]) {
    expect(violations("csv.ts", text), text).toEqual([]);
    expect(tokens(text).filter((token) => token.kind === "regex").length, text).toBe(1);
  }
  // Adjacent, they are still a postfix ++ or -- after an operand.
  for (const text of ["const x = i++ / b / c;", "const x = i-- / b / c;"]) {
    expect(tokens(text).filter((token) => token.kind === "regex"), text).toEqual([]);
  }
});
