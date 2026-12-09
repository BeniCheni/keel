import { expect, test } from "vitest";
import coreConfig from "../../tsconfig.json" with { type: "json" };
import { nyseRulesCalendar } from "../schedule/calendar.ts";
import { sameTwice } from "../schedule/test-support/same-twice.ts";
import type { ExchangeCalendar } from "../schedule/types.ts";
import { evaluateAlerts } from "./evaluate.ts";
import { inWindow, tradingDaysAfter } from "./trading.ts";
import {
  buildTerms,
  buildView,
  called,
  closeMissing,
  closesThrough,
  conflict,
  documented,
  inputOf,
  notCalled,
  unknownTerm,
  without,
} from "./types.test.ts";
import type { AlertResult, AlertState } from "./types.ts";

// On the pattern of schedule/schedule.purity.test.ts, part for part: the discovery of the sources,
// the checker's negative and positive snippets, the counted runtime stubs, and the repeat
// comparison on each public function.

interface ListedDirent {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}

// packages/core keeps `types` empty, so the node builtin has no declarations. The call is the recursive listing.
// @ts-expect-error TS2591
import { readdirSync as readDirectory } from "node:fs";

const readdirSync = readDirectory as (path: string, options: { withFileTypes: true }) => ListedDirent[];

declare const performance: { now: () => number };
declare const crypto: { getRandomValues: (value: unknown) => unknown; randomUUID: () => string };
declare const console: Record<string, (...args: unknown[]) => unknown>;

const PURE_NAMES = [
  "Array",
  "Boolean",
  "Error",
  "Infinity",
  "JSON",
  "Map",
  "Math",
  "NaN",
  "Number",
  "Object",
  "RangeError",
  "Set",
  "String",
  "TypeError",
  "isFinite",
  "isNaN",
  "parseFloat",
  "parseInt",
  "undefined",
] as const;

const sources = import.meta.glob("./**/*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
});

function ambientNames(): string[] {
  const pure = new Set<string>(PURE_NAMES);
  return Object.getOwnPropertyNames(globalThis).filter((name) => !pure.has(name));
}

function wholeWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9_$])${escaped}(?![A-Za-z0-9_$])`).test(text);
}

const LINE_END = /[\n\r\u2028\u2029]/;

/** Skips what JavaScript allows between two tokens: any whitespace or line terminator it accepts (`\s` is that set), and comments. */
function skipGap(text: string, index: number): number {
  let cursor = index;
  while (cursor < text.length) {
    const ch = text[cursor] ?? "";
    if (/\s/.test(ch)) {
      cursor += 1;
      continue;
    }
    if (ch === "/" && text[cursor + 1] === "/") {
      cursor += 2;
      while (cursor < text.length && !LINE_END.test(text[cursor] ?? "")) cursor += 1;
      continue;
    }
    if (ch === "/" && text[cursor + 1] === "*") {
      cursor += 2;
      while (cursor < text.length && !(text[cursor] === "*" && text[cursor + 1] === "/")) cursor += 1;
      if (cursor < text.length) cursor += 2;
      continue;
    }
    break;
  }
  return cursor;
}

function importPunctuation(text: string): boolean {
  for (const match of text.matchAll(/(?<![A-Za-z0-9_$])import/g)) {
    const at = match.index;
    if (at === undefined) continue;
    const next = text[skipGap(text, at + "import".length)];
    if (next === "(" || next === ".") return true;
  }
  return false;
}

/** Every string that follows the word `from` or `import`, whatever stands before the word and across any gap after it. */
function specifiers(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/(?<![A-Za-z0-9_$])(?:from|import)(?![A-Za-z0-9_$])/g)) {
    const at = match.index;
    if (at === undefined) continue;
    const open = skipGap(text, at + match[0].length);
    const quote = text[open];
    if (quote !== '"' && quote !== "'") continue;
    const close = text.indexOf(quote, open + 1);
    found.push(close === -1 ? text.slice(open + 1) : text.slice(open + 1, close));
  }
  return found;
}

function mathMisuse(text: string): boolean {
  return /(?<![A-Za-z0-9_$])Math(?![A-Za-z0-9_$])(?!\.(?:floor|ceil|min|max|abs|trunc)(?![A-Za-z0-9_$]))/.test(text);
}

/**
 * Names a browser, a worker or another runtime puts in scope, whether or not Node does. The list is
 * written out here, so what the check refuses does not depend on the host the test happens to run on.
 */
const HOST_NAMES = [
  "Audio",
  "Bun",
  "Deno",
  "FileReader",
  "Image",
  "Notification",
  "SharedWorker",
  "Worker",
  "XMLHttpRequest",
  "alert",
  "caches",
  "confirm",
  "cookieStore",
  "crossOriginIsolated",
  "devicePixelRatio",
  "document",
  "event",
  "external",
  "frameElement",
  "frames",
  "getComputedStyle",
  "getSelection",
  "history",
  "importScripts",
  "indexedDB",
  "innerHeight",
  "innerWidth",
  "isSecureContext",
  "length",
  "localStorage",
  "location",
  "matchMedia",
  "name",
  "navigator",
  "opener",
  "origin",
  "outerHeight",
  "outerWidth",
  "pageXOffset",
  "pageYOffset",
  "parent",
  "performance",
  "postMessage",
  "prompt",
  "requestAnimationFrame",
  "requestIdleCallback",
  "screen",
  "screenLeft",
  "screenTop",
  "screenX",
  "screenY",
  "scrollX",
  "scrollY",
  "self",
  "sessionStorage",
  "speechSynthesis",
  "visualViewport",
  "window",
] as const;

/**
 * Host names the alert sources also use for bindings of their own (`close`, `closed`, `status`,
 * `top`). The source check cannot tell a free read of one from the binding without a parser, so
 * these are counted when read at run time instead: see `installStubs`.
 */
const BOUND_HOST_NAMES = ["close", "closed", "status", "top"] as const;

/** After one of these a `/` opens a regular expression; after anything else it divides. */
const BEFORE_REGEX = "(,=:[!&|?{};+-*%<>~^";
const WORDS_BEFORE_REGEX = ["return", "typeof", "case", "in", "of", "void", "delete", "do", "else", "throw", "new", "instanceof"];

function regexFollows(code: string): boolean {
  const before = code.trimEnd();
  if (before === "") return true;
  const last = before[before.length - 1] ?? "";
  if (BEFORE_REGEX.includes(last)) return true;
  const word = /[A-Za-z_$][A-Za-z0-9_$]*$/.exec(before);
  return word !== null && WORDS_BEFORE_REGEX.includes(word[0]);
}

/**
 * A source with every comment, string, template text and regular expression taken out, so what is
 * left is code; the code inside a template's `${}` is kept. `closed` is false when the text ends
 * inside one of them or with a brace open: the reading went wrong, and the check must not pass on it.
 */
function codeOnly(text: string): { code: string; closed: boolean } {
  let code = "";
  let at = 0;
  let depth = 0;
  let closed = true;
  /** The brace depth each open `${` comes back to. */
  const holes: number[] = [];
  const templateText = (from: number): number => {
    let cursor = from;
    while (cursor < text.length) {
      const ch = text[cursor];
      if (ch === "\\") cursor += 2;
      else if (ch === "`") return cursor + 1;
      else if (ch === "$" && text[cursor + 1] === "{") {
        holes.push(depth);
        depth += 1;
        return cursor + 2;
      } else cursor += 1;
    }
    closed = false;
    return cursor;
  };
  while (at < text.length) {
    const ch = text[at] ?? "";
    const next = text[at + 1];
    if (ch === "/" && next === "/") {
      while (at < text.length && !LINE_END.test(text[at] ?? "")) at += 1;
      code += " ";
    } else if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", at + 2);
      if (end === -1) closed = false;
      at = end === -1 ? text.length : end + 2;
      code += " ";
    } else if (ch === '"' || ch === "'") {
      at += 1;
      while (at < text.length && text[at] !== ch && !LINE_END.test(text[at] ?? "")) at += text[at] === "\\" ? 2 : 1;
      if (text[at] !== ch) closed = false;
      at += 1;
      code += '""';
    } else if (ch === "`") {
      at = templateText(at + 1);
      code += '"" ';
    } else if (ch === "/" && regexFollows(code)) {
      let inClass = false;
      at += 1;
      while (at < text.length && !LINE_END.test(text[at] ?? "")) {
        const here = text[at];
        if (here === "\\") {
          at += 2;
          continue;
        }
        if (here === "[") inClass = true;
        else if (here === "]") inClass = false;
        else if (here === "/" && !inClass) break;
        at += 1;
      }
      if (text[at] !== "/") closed = false;
      at += 1;
      while (at < text.length && /[a-z]/.test(text[at] ?? "")) at += 1;
      code += '""';
    } else if (ch === "}" && holes.length > 0 && holes[holes.length - 1] === depth - 1) {
      holes.pop();
      depth -= 1;
      at = templateText(at + 1);
      code += " ";
    } else {
      if (ch === "{") depth += 1;
      if (ch === "}") depth -= 1;
      code += ch;
      at += 1;
    }
  }
  return { code, closed: closed && depth === 0 && holes.length === 0 };
}

/**
 * The host names a source reads as free identifiers: a name in code that is not a property after a
 * dot. A name inside a string, a comment or a regular expression is not a read, and neither is
 * `x.document`. A binding of the same name counts as a read too, so no source can hide one behind it.
 */
function hostReads(text: string): string[] {
  const { code, closed } = codeOnly(text);
  if (!closed) return ["unreadable"];
  const hosts = new Set<string>(HOST_NAMES);
  const found = new Set<string>();
  for (const match of code.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)) {
    if (!hosts.has(match[0])) continue;
    const before = code.slice(0, match.index).trimEnd();
    const property = before.endsWith(".") && !before.endsWith("...");
    if (!property) found.add(match[0]);
  }
  return [...found].sort();
}

function purityHits(text: string): string[] {
  const hits: string[] = [];
  for (const spec of specifiers(text)) {
    if (!spec.startsWith("./") && !spec.startsWith("../")) hits.push(`specifier:${spec}`);
  }
  if (importPunctuation(text)) hits.push("import-punctuation");
  for (const word of ["constructor", "require", "__dirname", "__filename"]) {
    if (wholeWord(text, word)) hits.push(`word:${word}`);
  }
  if (/locale/i.test(text)) hits.push("locale");
  if (/stack/i.test(text)) hits.push("stack");
  if (mathMisuse(text)) hits.push("math");
  for (const name of ambientNames()) {
    if (wholeWord(text, name)) hits.push(`ambient:${name}`);
  }
  for (const name of hostReads(text)) hits.push(`host:${name}`);
  return hits;
}

const NEGATIVES: Array<{ snippet: string; rule: string; label?: string }> = [
  { snippet: "import { readFileSync } from 'node:fs'", rule: "specifier:node:fs" },
  { snippet: 'import { readFileSync } from "node:fs"', rule: "specifier:node:fs" },
  { snippet: "import fs from 'fs'", rule: "specifier:fs" },
  { snippet: 'export * from "ajv"', rule: "specifier:ajv" },
  { snippet: "Date.UTC(2026, 0, 1)", rule: "ambient:Date" },
  { snippet: "new Date()", rule: "ambient:Date" },
  { snippet: "Date.now()", rule: "ambient:Date" },
  { snippet: "Intl.Collator()", rule: "ambient:Intl" },
  { snippet: "a.localeCompare(b)", rule: "locale" },
  { snippet: "performance.now()", rule: "ambient:performance" },
  { snippet: "process.env", rule: "ambient:process" },
  { snippet: "globalThis.x", rule: "ambient:globalThis" },
  { snippet: 'console.log("x")', rule: "ambient:console" },
  { snippet: 'fetch("x")', rule: "ambient:fetch" },
  { snippet: 'eval("1")', rule: "ambient:eval" },
  { snippet: 'new Function("return 1")', rule: "ambient:Function" },
  { snippet: "x.constructor", rule: "word:constructor" },
  { snippet: 'Reflect.get(a, "b")', rule: "ambient:Reflect" },
  { snippet: 'require("fs")', rule: "word:require" },
  { snippet: 'require("./x.ts")', rule: "word:require" },
  { snippet: "require(name)", rule: "word:require" },
  { snippet: 'import("fs")', rule: "import-punctuation" },
  { snippet: 'import("./x.ts")', rule: "import-punctuation" },
  { snippet: "Math.random()", rule: "math" },
  { snippet: 'Math["random"]()', rule: "math" },
  { snippet: "const m = Math", rule: "math" },
  { snippet: "crypto.getRandomValues(new Uint32Array(1))", rule: "ambient:crypto" },
  { snippet: '"i".toLocaleUpperCase()', rule: "locale" },
  { snippet: "x.toLocaleString()", rule: "locale" },
  { snippet: "setTimeout(f, 0)", rule: "ambient:setTimeout" },
  { snippet: "navigator.language", rule: "ambient:navigator" },
  { snippet: 'new WebSocket("x")', rule: "ambient:WebSocket" },
  { snippet: "RegExp.$1", rule: "ambient:RegExp" },
  { snippet: 'new Error("x").stack', rule: "stack" },
  { snippet: "Error.captureStackTrace(x)", rule: "stack" },
  { snippet: "import.meta.url", rule: "import-punctuation" },
  { snippet: "__dirname", rule: "word:__dirname" },
  { snippet: "__filename", rule: "word:__filename" },
  { snippet: "import /* module source */ .meta.url", rule: "import-punctuation" },
  { snippet: "BigInt(1)", rule: "ambient:BigInt" },
  { snippet: "Symbol(1)", rule: "ambient:Symbol" },
  { snippet: "new WeakMap()", rule: "ambient:WeakMap" },
  { snippet: "new WeakSet()", rule: "ambient:WeakSet" },
  // Forms found at Pass 1 of PR #30. AC10: "A form found later is added here as a new control".
  { snippet: 'import{readFileSync}from"node:fs"', rule: "specifier:node:fs" },
  { snippet: 'export*from"fs"', rule: "specifier:fs" },
  { snippet: 'export{x}from"fs"', rule: "specifier:fs" },
  { snippet: ';import"fs"', rule: "specifier:fs" },
  { snippet: 'import /* c */ "node:fs"', rule: "specifier:node:fs" },
  { snippet: 'import x from /* c */ "node:fs"', rule: "specifier:node:fs" },
  { snippet: 'import x from // c\n"node:fs"', rule: "specifier:node:fs", label: 'import x from, a line comment, "node:fs"' },
  { snippet: 'import\u00a0("fs")', rule: "import-punctuation", label: 'import, U+00A0, ("fs")' },
  { snippet: "import\u2028.meta.url", rule: "import-punctuation", label: "import, U+2028, .meta.url" },
  { snippet: "import\ufeff.meta.url", rule: "import-punctuation", label: "import, U+FEFF, .meta.url" },
  { snippet: 'import // c\r("fs")', rule: "import-punctuation", label: 'import, a line comment ended by U+000D, ("fs")' },
  // Found at Pass 1 of PR #83: a host global Node lacks, read as a free identifier. The first is the read as found.
  { snippet: 'if (typeof document !== "undefined" && document.hidden) return false;', rule: "host:document" },
  { snippet: "document.hidden", rule: "host:document" },
  { snippet: "window.innerWidth", rule: "host:window" },
  { snippet: "navigator.language", rule: "host:navigator" },
  { snippet: "location.href", rule: "host:location" },
  { snippet: "performance.now()", rule: "host:performance" },
  { snippet: "self.name", rule: "host:self" },
  { snippet: "localStorage.getItem(key)", rule: "host:localStorage" },
  { snippet: "history.length", rule: "host:history" },
  { snippet: "const wide = innerWidth > 600", rule: "host:innerWidth" },
  { snippet: "Deno.env", rule: "host:Deno" },
  { snippet: "return name", rule: "host:name" },
  { snippet: "return length", rule: "host:length" },
  { snippet: "[...frames]", rule: "host:frames" },
  // Found at Pass 2 of PR #83: a DOM name the list lacked. The first is the read as found.
  { snippet: 'if (typeof frameElement !== "undefined" && frameElement !== null) return false;', rule: "host:frameElement" },
  { snippet: "frameElement", rule: "host:frameElement" },
  { snippet: "ok ? document : null", rule: "host:document" },
  { snippet: "({ document })", rule: "host:document" },
  { snippet: "const { hidden } = document", rule: "host:document" },
  { snippet: "const document = 1", rule: "host:document" },
  { snippet: "`on ${location.href}`", rule: "host:location", label: "location.href inside a template's ${}" },
  { snippet: '"a" + window.name', rule: "host:window" },
  { snippet: "total / window.innerWidth / 2", rule: "host:window" },
  { snippet: "(total) / document.title.length / 2", rule: "host:document" },
  { snippet: "return /x/.test(document.title)", rule: "host:document" },
  { snippet: "const half = x / 2; document; const third = x / 3", rule: "host:document" },
  { snippet: "/* a comment */ window /* another */", rule: "host:window" },
  { snippet: "window // the window", rule: "host:window" },
  { snippet: "`an open template", rule: "host:unreadable" },
  { snippet: "/* an open comment", rule: "host:unreadable" },
  { snippet: 'const open = "a string', rule: "host:unreadable" },
  { snippet: "function open() {", rule: "host:unreadable" },
];

const POSITIVES = [
  'import { dayOfWeek } from "../terms/dates.ts"',
  "Math.floor(x / 4)",
  "Object.keys(x)",
  "Number.isInteger(x)",
  "new Map()",
  'new Error("x")',
  "/^(\\d{4})$/.exec(s)",
  "scheduleDateFlags",
  // A host name that is not a read: inside a string, a comment, a template's text or a regular
  // expression, or as a property after a dot.
  'term.status === "document"',
  'new Set(["primary", "document", "advisor", "user"])',
  "'window'",
  "`the window and the ${kind} document`",
  "x.document",
  "x?.location",
  "list.length - 1",
  "a\n  .history",
  "// window.location\nconst x = 1",
  "/* document */ const x = 1",
  "inWindow(day, run)",
  "/document|window/.test(s)",
  'entry.origin === "stated"',
  "const braces = `{` + '}' + /[{}]/.source",
];

test("ambient names come from the running global object", () => {
  const names = ambientNames();
  expect(names).toContain("crypto");
  expect(names).toContain("setTimeout");
  expect(names).toContain("console");
  expect(names).toContain("Date");
  expect(names).not.toContain("Array");
  for (const name of ["BigInt", "Symbol", "WeakMap", "WeakSet"]) expect(names, name).toContain(name);
});

for (const item of NEGATIVES) {
  test(`purity rejects ${item.label ?? item.snippet}`, () => {
    expect(purityHits(item.snippet), item.snippet).toContain(item.rule);
  });
}

for (const snippet of POSITIVES) {
  test(`purity accepts ${snippet}`, () => {
    expect(purityHits(snippet), snippet).toEqual([]);
  });
}

test("the host names are a fixed list, whatever the running host defines", () => {
  expect([...HOST_NAMES]).toEqual([...HOST_NAMES].sort());
  expect(new Set<string>(HOST_NAMES).size).toBe(HOST_NAMES.length);
  for (const name of ["document", "window", "navigator", "location", "performance", "frameElement"]) expect(HOST_NAMES, name).toContain(name);
  // Node lacks most of them, which is why the names read from the running global object are not enough.
  for (const name of ["document", "window", "location"]) expect(ambientNames(), name).not.toContain(name);
  // No pure name is among them, and no name the sources bind for themselves.
  for (const name of [...PURE_NAMES, ...BOUND_HOST_NAMES]) expect(HOST_NAMES, name).not.toContain(name);
});

/**
 * The list above is written by hand, so it can lack a name. The typecheck is the wider net: core's
 * tsconfig names ES2022 as its only library and no ambient types, so a browser, worker or Node global
 * read anywhere in core is "Cannot find name" under `pnpm verify:typecheck`, listed here or not.
 */
test("core is typechecked with no host library: ES2022 alone, and no ambient types", () => {
  const options: { lib?: unknown; types?: unknown; target?: unknown } = coreConfig.compilerOptions;
  expect(options.lib).toEqual(["ES2022"]);
  expect(options.types).toEqual([]);
  expect(options.target).toBe("ES2022");
  expect(coreConfig.include).toEqual(["src"]);
  expect(Object.keys(coreConfig).sort()).toEqual(["compilerOptions", "include"]);
});

test("only code is read for host names: strings, comments, template text and regular expressions are taken out", () => {
  expect(codeOnly('a = "document"; // window\nb = `x ${c} y`; d = /self/g.test(e) /* name */')).toEqual({
    code: 'a = "";  \nb = "" c ; d = "".test(e)  ',
    closed: true,
  });
  expect(codeOnly("`a ${`b ${c} d`} e`").code).toBe('"" "" c  ');
  expect(codeOnly("x = { y: `${{ z: 1 }.z}` }")).toEqual({ code: 'x = { y: "" { z: 1 }.z  }', closed: true });
  expect(codeOnly("a = b / c / d").code).toBe("a = b / c / d");
  expect(codeOnly("{").closed).toBe(false);
  expect(codeOnly("}").closed).toBe(false);
});

function alertsRoot(): string {
  // Core is typechecked with no host library, so the type of the module URL is given here.
  const url = (import.meta as unknown as { url: string }).url;
  if (!url.startsWith("file://")) throw new Error("alerts purity test is not a file URL");
  const file = decodeURIComponent(url.slice("file://".length));
  const slash = file.lastIndexOf("/");
  if (slash < 0) throw new Error("alerts purity test has no directory");
  return file.slice(0, slash);
}

/** Non-test .ts files under alerts/, including folders below the first level. */
function listedProductSources(dir: string, prefix: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listedProductSources(`${dir}/${entry.name}`, rel));
    else if (entry.isFile() && rel.endsWith(".ts") && !rel.endsWith(".test.ts")) found.push(`./${rel}`);
  }
  return found;
}

const ALERT_SOURCES = ["./evaluate.ts", "./text.ts", "./trading.ts", "./types.ts"];

test("alerts sources pass the purity checker", () => {
  const files = Object.entries(sources).filter(([file]) => !file.endsWith(".test.ts"));
  // Discovery fails when it finds none, and when the folder holds a source the glob did not see.
  expect(files.length).toBeGreaterThan(0);
  const listed = listedProductSources(alertsRoot(), "").sort();
  const globbed = files.map(([file]) => file).sort();
  expect(globbed).toEqual(listed);
  expect(listed).toEqual(ALERT_SOURCES);
  const joined = files.map(([, text]) => text).join("\n");
  expect(joined).toContain("export function evaluateAlerts");
  expect(joined).toContain("export function tradingDaysAfter");
  expect(joined).toContain("export function inWindow");
  expect(joined).toContain("export function formatAlert");
  let declarations = 0;
  for (const [file, text] of files) {
    expect(file.endsWith(".test.ts"), file).toBe(false);
    expect(purityHits(text), `${file} ${purityHits(text).join(" ")}`).toEqual([]);
    // Each source was read to its end as code, and every function it declares is still in that code.
    const read = codeOnly(text);
    expect(read.closed, file).toBe(true);
    for (const declared of text.matchAll(/^(?:export )?function ([A-Za-z0-9_$]+)/gm)) {
      expect(wholeWord(read.code, `function ${declared[1] ?? ""}`), `${file} ${declared[0]}`).toBe(true);
      declarations += 1;
    }
  }
  expect(declarations).toBeGreaterThan(50);
  // The names left to the counted stubs are the ones a source binds itself: as code, each is there.
  const code = codeOnly(joined).code;
  for (const name of BOUND_HOST_NAMES) expect(wholeWord(code, name), name).toBe(true);
});

test("the alerts sources import only relative files inside packages/core/src", () => {
  const files = Object.entries(sources).filter(([file]) => !file.endsWith(".test.ts"));
  const seen: string[] = [];
  for (const [file, text] of files) {
    for (const spec of specifiers(text)) {
      seen.push(spec);
      // "./x.ts" stays in alerts/; "../<folder>/x.ts" stays in src/. Nothing climbs out of src.
      expect(/^\.\/[a-z-]+\.ts$/.test(spec) || /^\.\.\/(schedule|terms)\/[a-z-]+\.ts$/.test(spec), `${file} imports ${spec}`).toBe(true);
    }
  }
  expect(seen).toContain("../schedule/civil.ts");
  expect(seen).toContain("./text.ts");
});

test("the repeat comparison rejects a lastIndex stand-in", () => {
  const pattern = /x/g;
  expect(
    sameTwice(() => {
      const found = pattern.exec("x");
      return found === null ? -1 : found.index;
    }),
  ).toBe(false);
});

function consoleMethods(): string[] {
  const names: string[] = [];
  for (const name of Object.getOwnPropertyNames(console)) {
    const desc = Object.getOwnPropertyDescriptor(console, name);
    if (desc !== undefined && "value" in desc && typeof desc.value === "function") names.push(name);
  }
  return names;
}

function replace(target: object, key: string, value: unknown): () => void {
  let owner: object | null = target;
  while (owner !== null) {
    const desc = Object.getOwnPropertyDescriptor(owner, key);
    if (desc !== undefined) {
      const saved = desc;
      const host = owner;
      Object.defineProperty(host, key, {
        configurable: true,
        enumerable: Boolean(desc.enumerable),
        writable: true,
        value,
      });
      return () => {
        Object.defineProperty(host, key, saved);
      };
    }
    owner = Object.getPrototypeOf(owner) as object | null;
  }
  throw new Error(`missing ${key}`);
}

function installStubs(): { counts: Map<string, number>; restore: () => void } {
  const counts = new Map<string, number>();
  const restores: Array<() => void> = [];
  const hook = (key: string, target: object, prop: string, fn: () => unknown) => {
    counts.set(key, 0);
    restores.push(
      replace(target, prop, () => {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        return fn();
      }),
    );
  };
  hook("Math.random", Math, "random", () => 0);
  hook("Date.now", Date, "now", () => 0);
  hook("performance.now", performance, "now", () => 0);
  hook("fetch", globalThis, "fetch", () => undefined);
  hook("crypto.getRandomValues", crypto, "getRandomValues", () => undefined);
  hook("crypto.randomUUID", crypto, "randomUUID", () => "");
  hook("String.prototype.toLocaleUpperCase", String.prototype, "toLocaleUpperCase", () => "");
  hook("String.prototype.toLocaleLowerCase", String.prototype, "toLocaleLowerCase", () => "");
  hook("String.prototype.localeCompare", String.prototype, "localeCompare", () => 0);
  hook("Number.prototype.toLocaleString", Number.prototype, "toLocaleString", () => "");
  for (const method of consoleMethods()) hook(`console.${method}`, console, method, () => undefined);
  // A host name the sources also bind: a free read of it finds this getter on the global object.
  for (const name of BOUND_HOST_NAMES) {
    const key = `host:${name}`;
    counts.set(key, 0);
    if (Object.getOwnPropertyDescriptor(globalThis, name) !== undefined) throw new Error(`the host defines ${name}`);
    Object.defineProperty(globalThis, name, {
      configurable: true,
      enumerable: false,
      get: () => {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        return undefined;
      },
    });
    restores.push(() => {
      Reflect.deleteProperty(globalThis, name);
    });
  }
  return {
    counts,
    restore: () => {
      for (const restore of restores.reverse()) restore();
    },
  };
}

function withStubs(run: () => void): Map<string, number> {
  const installed = installStubs();
  try {
    run();
  } finally {
    installed.restore();
  }
  return installed.counts;
}

function calls(): Array<{ key: string; run: () => void }> {
  const host = globalThis as unknown as { fetch: (input: string) => unknown };
  return [
    { key: "Math.random", run: () => void Math.random() },
    { key: "Date.now", run: () => void Date.now() },
    { key: "performance.now", run: () => void performance.now() },
    { key: "fetch", run: () => void host.fetch("x") },
    { key: "crypto.getRandomValues", run: () => void crypto.getRandomValues(undefined) },
    { key: "crypto.randomUUID", run: () => void crypto.randomUUID() },
    { key: "String.prototype.toLocaleUpperCase", run: () => void "a".toLocaleUpperCase() },
    { key: "String.prototype.toLocaleLowerCase", run: () => void "a".toLocaleLowerCase() },
    { key: "String.prototype.localeCompare", run: () => void "a".localeCompare("b") },
    { key: "Number.prototype.toLocaleString", run: () => void (1).toLocaleString() },
    ...consoleMethods().map((method) => ({
      key: `console.${method}`,
      run: () => {
        const fn = console[method];
        if (fn !== undefined) fn();
      },
    })),
    // Read as a free identifier, the way a source would read it.
    { key: "host:close", run: () => void freeRead("close") },
    { key: "host:closed", run: () => void freeRead("closed") },
    { key: "host:status", run: () => void freeRead("status") },
    { key: "host:top", run: () => void freeRead("top") },
  ];
}

/** Reads `name` once as a free identifier, in code built here: what a free read in a source does. */
function freeRead(name: string): unknown {
  return new Function(`return typeof ${name};`)();
}

test("the counted host names are restored: none is left on the global object", () => {
  expect(calls().map((item) => item.key)).toEqual(expect.arrayContaining(BOUND_HOST_NAMES.map((name) => `host:${name}`)));
  withStubs(() => undefined);
  for (const name of BOUND_HOST_NAMES) expect(Object.getOwnPropertyDescriptor(globalThis, name), name).toBeUndefined();
});

test("console methods include the printing methods", () => {
  expect(consoleMethods()).toEqual(expect.arrayContaining(["log", "info", "warn", "error", "debug"]));
});

test("each runtime stub counts only its own call", () => {
  for (const item of calls()) {
    const counts = withStubs(() => {
      item.run();
    });
    expect(counts.get(item.key), item.key).toBe(1);
    for (const [key, count] of counts) {
      if (key !== item.key) expect(count, `${item.key} vs ${key}`).toBe(0);
    }
  }
});

/** What one pass over the public functions returns: the trading-day answers, and each evaluator result. */
interface Exercise {
  days: unknown[];
  results: AlertResult[];
}

function exercise(calendar: ExchangeCalendar): Exercise {
  const days: unknown[] = [];
  const results: AlertResult[] = [];

  // The trading-day table's rows, and the window's.
  for (const [from, to] of [
    ["2027-01-14", "2027-01-22"],
    ["2027-01-15", "2027-01-19"],
    ["2027-01-22", "2027-01-14"],
    ["2025-12-31", "2026-01-02"],
    ["2027-02-30", "2027-03-01"],
    ["2060-12-29", "2061-01-03"],
  ] as const) {
    days.push(tradingDaysAfter(from, to, calendar), inWindow(from, to, calendar));
  }

  // A band entry, then a stale run on its state, with a reordered basket and shuffled closes.
  const terms = buildTerms();
  const first = evaluateAlerts(inputOf(terms, buildView("2027-01-05", { worst: "3/4" }), closesThrough(["TSTA", "TSTB"], "2027-01-05")), null, calendar);
  results.push(first);
  let state: AlertState | null = first.kind === "alerts" ? first.state : null;
  const reordered = buildTerms({ members: ["TSTB", "TSTC", "TSTA"] });
  const second = evaluateAlerts(
    inputOf(reordered, buildView("2027-01-14", { worst: "59/100" }), [...closesThrough(["TSTC", "TSTA"], "2027-01-14")].reverse()),
    state,
    calendar,
  );
  results.push(second);
  state = second.kind === "alerts" ? second.state : null;

  // Reminders, a result, a call and a missing close around one observation, on unverified terms.
  const OBS = "2027-01-22";
  const around = buildTerms({ maturity: "2027-03-01", schedule: ["2026-10-22", OBS], finalValuation: "2027-02-24" });
  around.dates.observation_schedule = [documented("2026-10-22"), documented(OBS)];
  around.premium.rate_per_year = documented(1000);
  around.dates.maturity = conflict("2027-03-01", "2027-03-02");
  around.call.frequency = unknownTerm();
  const earlier = notCalled(0, "2026-10-22");
  const views = [
    buildView("2027-01-21", { rows: [earlier], next: { kind: "call", scheduleIndex: 1, date: OBS, evidenced: true } }),
    buildView(OBS, { rows: [earlier, notCalled(1, OBS)], next: { kind: "final", scheduleIndex: null, date: "2027-02-24", evidenced: true } }),
    buildView(OBS, { status: "called", rows: [earlier, called(1, OBS, 105000)], next: null }),
    buildView(OBS, { status: "unknown", rows: [earlier, closeMissing(1, OBS)], next: null, worst: null }),
    buildView("2027-01-23", { worst: "1/2" }),
  ];
  let carried: AlertState | null = null;
  for (const view of views) {
    const closes = without(closesThrough(["TSTA", "TSTB"], view.asOf), "TSTB", OBS);
    const result = evaluateAlerts(inputOf(around, view, closes), carried, calendar);
    results.push(result);
    if (result.kind === "alerts") carried = result.state;
  }

  // Refused inputs.
  results.push(evaluateAlerts(inputOf(terms, buildView("2027-02-30"), []), null, calendar));
  results.push(evaluateAlerts({ terms, view: buildView("2061-01-05"), closes: [], asOf: "2061-01-04" }, carried, calendar));
  return { days, results };
}

/** The rules that fired in an exercise, read from its firings: a rule that was only skipped or suppressed is not one. */
function firedRules(reached: Exercise): string[] {
  const rules = new Set<string>();
  for (const result of reached.results) {
    if (result.kind !== "alerts") continue;
    for (const firing of result.firings) rules.add(firing.rule);
  }
  return [...rules].sort();
}

test("the rules an exercise reached are read from its firings, so a skipped or suppressed rule does not count", () => {
  const calendar = nyseRulesCalendar();
  const terms = buildTerms();
  // A day that is not a trading day: A1 is skipped by name and fires nothing.
  const weekend = evaluateAlerts(inputOf(terms, buildView("2027-01-16", { worst: "3/4" }), closesThrough(["TSTA", "TSTB"], "2027-01-15")), null, calendar);
  expect(JSON.stringify(weekend)).toContain('"rule":"A1"');
  expect(firedRules({ days: [], results: [weekend] })).not.toContain("A1");
  // The same level on a trading day fires it.
  const weekday = evaluateAlerts(inputOf(terms, buildView("2027-01-15", { worst: "3/4" }), closesThrough(["TSTA", "TSTB"], "2027-01-15")), null, calendar);
  expect(firedRules({ days: [], results: [weekday] })).toContain("A1");
});

test("public alert functions are stable and do not touch the stubs", () => {
  const nyse = nyseRulesCalendar();
  const narrow: ExchangeCalendar = { id: "test-2027", fromYear: 2027, toYear: 2027, closures: [] };
  // The exercise reaches a firing of every rule, so a stub a formatter or a rule called would count.
  const reached = exercise(nyse);
  expect(firedRules(reached)).toEqual(["A1", "A10", "A3", "A4", "A8", "A9"]);
  expect([...new Set(reached.results.map((result) => result.kind))].sort()).toEqual(["alerts", "invalid"]);
  expect(reached.days).toHaveLength(12);
  const installed = installStubs();
  let equal = false;
  try {
    equal = sameTwice(() => [exercise(nyse), exercise(narrow)]);
  } finally {
    installed.restore();
  }
  expect(equal).toBe(true);
  for (const [key, count] of installed.counts) expect(count, key).toBe(0);
});
