import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

/**
 * AC10's checker. It reads source text as tokens, so comments and the contents of
 * string, template and regular-expression literals are never mistaken for code; the
 * expressions inside a template's `${…}` are code and are read as such. A name is read
 * as the language reads it: Unicode letters, and each `\uXXXX` or `\u{…}` escape read as
 * its character, so an escaped name is compared by what it spells. `++` and `--` are read
 * only from two adjacent characters.
 *
 * A `/` is settled one way only where the token before it settles it. It starts a regular
 * expression at the start of the file; after punctuation or an operator, such as `(`, `[`,
 * `{`, `,`, `;`, `:`, `?`, `=`, `=>` or `+`, other than those named below; after the `)`
 * that closes the condition of `if`, `while`, `for` or `with`; after a reserved word
 * that comes before an expression (KEYWORDS) when no `.` or `#` makes it a property; and
 * after a prefix `!`, `++` or `--`. It divides after a regular expression, and after a
 * number, a string or template, a `]` or any other `)` on the same line. Every other `/`
 * is read both ways (ruling 14): after any other name, `of`, `yield`, `await`, `void` and
 * properties included; after a `}`; after a `>` other than the one in `=>`, since it may
 * close type arguments; after a `!`, `++` or `--` that follows what may end an operand;
 * and after a number, a string or template, a `]` or a `)` on an earlier line, since a
 * TypeScript type may end there and the next statement start with a regular expression.
 *
 * A reading is the source lexed with one choice at each `/` read both ways. Every reading
 * is lexed and checked, so a forbidden name or load found under any reading fails, named
 * with the choices that reading made. A reading that cannot be lexed (an unterminated
 * regular expression, say) is dropped, and a file none of whose readings can be lexed
 * fails. Readings that reach the same place with the same recent tokens and the same open
 * brackets read the rest of the file alike, so they merge; more than MAX_READINGS at
 * once fail the file, so the work stays within a fixed multiple of one lexing.
 *
 * Reading both ways can reject what a parser would allow: a regular expression after a
 * block's `}`, after a name such as `of`, or after a type that ends the line before,
 * whose text, read as code, holds a forbidden name or load; and a file whose readings
 * do not meet often enough, such as ten divisions nested in brackets, which passes the
 * cap.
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

interface Lexeme {
  kind: Kind;
  /** For a name, the name it spells, with its escapes read. */
  text: string;
  /** On a `)`: it closes the condition of `if`, `while`, `for` or `with`. */
  condition?: boolean;
}

interface Token extends Lexeme {
  /** The token may end an operand, so a `!`, `++` or `--` after it may be a postfix one and a `/` may divide. */
  operand: boolean;
}

/** A token of a reading, linked to the one before it, so readings share what they read before they part. */
interface Cell {
  token: Token;
  previous: Cell | null;
  /** How many forks had been made when the token was read. */
  forks: number;
}

/** The file, or a template's `${…}`, with the brackets open in it. */
interface Frame {
  /** The `{` open in this frame. */
  depth: number;
  /** One entry per open `(`: whether it opens a condition. */
  conditions: boolean[];
  /** The frame is a template's `${…}`, which its `}` at depth 0 closes. */
  template: boolean;
}

/** The choice a reading made at a `/` read both ways. */
interface Choice {
  fork: number;
  regex: boolean;
  /** As `the / at 3:14 as a division`. */
  text: string;
}

/** One reading of the source: where it is, what it has read, and what it has found. */
interface Reading {
  index: number;
  frames: Frame[];
  last: Cell | null;
  size: number;
  /** A line terminator since the last token. */
  newline: boolean;
  /** How the `/` at `index` reads, once a fork has chosen. */
  slash: "regex" | "division" | null;
  choices: Choice[];
  found: Set<string>;
  loads: Set<string>;
}

export interface Scan {
  /** What AC10 forbids, each with the choices of the reading that found it, if it made any. */
  found: string[];
  /** Every module a reading loads, as written; `<computed>` when not one string literal. */
  loads: string[];
  /** How many times a `/` was read both ways. */
  forks: number;
  /** The most readings at once. */
  peak: number;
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
/**
 * Reserved words that come before an expression and never end an operand: after one that no
 * `.` or `#` makes a property, a `/` starts a regular expression and a `!`, `++` or `--` is
 * a prefix one. `of`, `yield` and `await` may be bindings and `void` may end a type, so a
 * `/` after them is read both ways, as after any other name.
 */
const KEYWORDS = new Set(["return", "typeof", "instanceof", "in", "new", "delete", "throw", "case", "do", "else"]);
const SIMPLE_ESCAPES: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "0": "\0" };
/** The words whose condition in `(…)` a statement follows, so a `/` after its `)` starts a regular expression. */
const CONDITION_HEADS = new Set(["if", "while", "for", "with"]);
/** An escape in a name: `\uXXXX` or `\u{…}`. */
const NAME_ESCAPE = /\\u(?:\{([0-9A-Fa-f]+)\}|([0-9A-Fa-f]{4}))/y;
/** Line terminators: each ends a `//` comment, and one between a token and a `/` lets a statement start there. */
const LINE = /[\n\r\u2028\u2029]/;
/** The most readings kept at once. */
const MAX_READINGS = 32;
/** The tokens a reading's next steps depend on: three to settle a `/` or a condition, six to check a load. */
const WINDOW = 6;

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

function isPunct(token: Lexeme | undefined, text: string): boolean {
  return token?.kind === "punct" && token.text === text;
}

/** Whether `token` is a word in KEYWORDS that no `.` or `#` before it makes a property. */
function isKeyword(token: Lexeme | undefined, before: Lexeme | undefined): boolean {
  return token?.kind === "name" && KEYWORDS.has(token.text) && !isPunct(before, ".") && !isPunct(before, "#");
}

/** Whether `token`, read after `previous`, may end an operand. */
function endsOperand(token: Lexeme, previous: Token | undefined): boolean {
  if (token.kind === "name") return !isKeyword(token, previous);
  if (token.kind !== "punct") return true;
  if (token.text === "]" || token.text === "}") return true;
  if (token.text === ")") return token.condition !== true;
  // After what may end an operand, a `!`, `++` or `--` may be a postfix one (TypeScript's non-null `!`).
  if (token.text === "!" || token.text === "++" || token.text === "--") return previous?.operand === true;
  // A `>` may close type arguments, as in `x as Readonly<number>`; the one in `=>` does not.
  if (token.text === ">") return !isPunct(previous, "=");
  return false;
}

/** The last `count` cells of `reading`, oldest first; undefined before its first token. */
function recent(reading: Reading, count: number): (Cell | undefined)[] {
  const out: (Cell | undefined)[] = [];
  for (let at = 0; at < count; at += 1) out.push(undefined);
  let cell = reading.last;
  for (let at = count - 1; at >= 0 && cell !== null; at -= 1) {
    out[at] = cell;
    cell = cell.previous;
  }
  return out;
}

/** Whether a `(` read next opens the condition of `if`, `while`, `for` (`for await` too) or `with`. */
function opensCondition(reading: Reading): boolean {
  const [third, second, last] = recent(reading, 3).map((cell) => cell?.token);
  const forAwait = last?.kind === "name" && last.text === "await" && second?.kind === "name" && second.text === "for";
  const head = forAwait ? second : last;
  const before = forAwait ? third : second;
  // A property or private name spelled like the word (`a.if(…)`, `this.#for(…)`) heads no condition.
  return head?.kind === "name" && CONDITION_HEADS.has(head.text) && !isPunct(before, ".") && !isPunct(before, "#");
}

/** How a `/` read next reads: settled as a regular expression or a division, or both. */
function slashWay(reading: Reading): "regex" | "division" | "both" {
  const previous = reading.last?.token;
  if (previous === undefined) return "regex";
  if (previous.kind === "regex") return "division";
  if (previous.kind === "name") return isKeyword(previous, reading.last?.previous?.token) ? "regex" : "both";
  // On the same line a number, string, template, `]` or `)` ends an operand; on the line before, it may end a type.
  const afterOperand = reading.newline ? "both" : "division";
  if (previous.kind !== "punct") return afterOperand;
  switch (previous.text) {
    case ")":
      return previous.condition === true ? "regex" : afterOperand;
    case "]":
      return afterOperand;
    case "}":
      return "both";
    case "!":
    case "++":
    case "--":
    case ">":
      return previous.operand ? "both" : "regex";
    default:
      return "regex";
  }
}

/** Reads `source` as AC10's checker reads `file`: every reading, and what each finds. */
export function scan(file: string, source: string): Scan {
  const own = file === "sqlite.ts";
  const pure = PURE.includes(file);
  const pureLoads = PURE.filter((name) => name !== file).map((name) => `./${name}`);
  const lineStarts = [0];
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === "\n" || char === "\u2028" || char === "\u2029" || (char === "\r" && source[index + 1] !== "\n")) lineStarts.push(index + 1);
  }
  let forks = 0;
  let peak = 1;

  /** `line:column` of `index`, each from 1. */
  function where(index: number): string {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if ((lineStarts[middle] ?? 0) <= index) low = middle;
      else high = middle - 1;
    }
    return `${low + 1}:${index - (lineStarts[low] ?? 0) + 1}`;
  }

  /** The choices `reading` had made when it read `cell`, as a finding names them. */
  function label(reading: Reading, cell: Cell): string {
    const made = reading.choices.filter((choice) => choice.fork < cell.forks);
    return made.length === 0 ? "" : ` (reading ${made.map((choice) => choice.text).join(", ")})`;
  }

  function addLoad(reading: Reading, specifier: string, suffix: string): void {
    reading.loads.add(specifier);
    if (specifier === COMPUTED || specifier.includes("\\")) reading.found.add(`loads ${specifier}, which is not plain text${suffix}`);
    else if (!own && (specifier === SQLITE || RUNS_CODE.has(specifier))) reading.found.add(`loads ${specifier}${suffix}`);
    if (pure && !pureLoads.includes(specifier)) reading.found.add(`a pure file loads ${specifier}${suffix}`);
  }

  /** Checks the token at `at` in `window`, six cells oldest first, which holds the two before it and the three after. */
  function check(reading: Reading, window: readonly (Cell | undefined)[], at: number): void {
    const cell = window[at];
    if (cell === undefined) return;
    const [twoBack, back, token, next, second, third] = [at - 2, at - 1, at, at + 1, at + 2, at + 3].map((i) => window[i]?.token);
    if (token === undefined) return;
    const suffix = label(reading, cell);
    if (token.kind === "name") {
      if ((token.text === "from" || token.text === "import") && next?.kind === "string") addLoad(reading, next.text, suffix);
      else if ((token.text === "import" || token.text === "require") && isPunct(next, "(")) {
        // Only a lone string literal is a known specifier; anything else is reported as computed.
        const lone = second !== undefined && second.kind === "string" && (isPunct(third, ")") || isPunct(third, ","));
        addLoad(reading, lone && second !== undefined ? second.text : COMPUTED, suffix);
      }
      if ((!own && LOADERS.has(token.text)) || (pure && FORBIDDEN.has(token.text))) reading.found.add(`uses ${token.text}${suffix}`);
    } else if (!own && (token.kind === "string" || token.kind === "template")) {
      const specifier =
        token.kind === "string" &&
        ((back?.kind === "name" && (back.text === "from" || back.text === "import")) ||
          (twoBack?.kind === "name" && (twoBack.text === "import" || twoBack.text === "require") && isPunct(back, "(") && (isPunct(next, ")") || isPunct(next, ","))));
      const text = decoded(token.text);
      if (!specifier && (text.includes(SQLITE) || LOADERS.has(text))) reading.found.add(`names ${text}${suffix}`);
    }
  }

  function push(reading: Reading, lexeme: Lexeme): void {
    const token: Token = { ...lexeme, operand: endsOperand(lexeme, reading.last?.token) };
    reading.last = { token, previous: reading.last, forks };
    reading.size += 1;
    reading.newline = false;
    // A token is checked once the three after it are read.
    if (reading.size >= 4) check(reading, recent(reading, WINDOW), 2);
  }

  /** Checks the last three tokens of a reading at its end. */
  function finish(reading: Reading): void {
    const window = recent(reading, WINDOW);
    for (let at = Math.max(3, WINDOW - reading.size); at < WINDOW; at += 1) check(reading, window, at);
  }

  function skip(reading: Reading): void {
    while (reading.index < source.length) {
      const char = source[reading.index] ?? "";
      const next = source[reading.index + 1] ?? "";
      if (/\s/.test(char)) {
        if (LINE.test(char)) reading.newline = true;
        reading.index += 1;
      } else if (char === "/" && next === "/") {
        while (reading.index < source.length && !LINE.test(source[reading.index] ?? "")) reading.index += 1;
      } else if (char === "/" && next === "*") {
        const end = source.indexOf("*/", reading.index + 2);
        if (end === -1) throw new Error(`unterminated comment at ${where(reading.index)}`);
        if (LINE.test(source.slice(reading.index, end))) reading.newline = true;
        reading.index = end + 2;
      } else {
        return;
      }
    }
  }

  /** Template text from `start`, just after a backtick or a `${…}`'s `}`, to the closing backtick or the next `${`. */
  function templateText(reading: Reading, start: number): void {
    let index = start;
    let chunk = "";
    while (index < source.length) {
      const char = source[index] ?? "";
      if (char === "\\") {
        chunk += source.slice(index, index + 2);
        index += 2;
      } else if (char === "`") {
        push(reading, { kind: "template", text: chunk });
        reading.index = index + 1;
        return;
      } else if (char === "$" && source[index + 1] === "{") {
        // The expression is code, read in a frame of its own as if in brackets.
        push(reading, { kind: "template", text: chunk });
        push(reading, { kind: "punct", text: "(" });
        reading.frames.push({ depth: 0, conditions: [], template: true });
        reading.index = index + 2;
        return;
      } else {
        chunk += char;
        index += 1;
      }
    }
    throw new Error(`unterminated template at ${where(start - 1)}`);
  }

  function regex(reading: Reading): void {
    const start = reading.index;
    let end = start + 1;
    let inClass = false;
    while (end < source.length) {
      const at = source[end] ?? "";
      if (LINE.test(at)) throw new Error(`unterminated regular expression at ${where(start)}`);
      if (at === "\\") {
        if (LINE.test(source[end + 1] ?? "")) throw new Error(`unterminated regular expression at ${where(start)}`);
        end += 2;
        continue;
      }
      if (at === "[") inClass = true;
      else if (at === "]") inClass = false;
      else if (at === "/" && !inClass) break;
      end += 1;
    }
    if (end >= source.length) throw new Error(`unterminated regular expression at ${where(start)}`);
    end += 1;
    while (end < source.length && /[a-z]/.test(source[end] ?? "")) end += 1;
    push(reading, { kind: "regex", text: source.slice(start, end) });
    reading.index = end;
  }

  function copy(reading: Reading): Reading {
    return {
      ...reading,
      frames: reading.frames.map((frame) => ({ ...frame, conditions: [...frame.conditions] })),
      choices: [...reading.choices],
      found: new Set(reading.found),
      loads: new Set(reading.loads),
    };
  }

  /** Reads one token of `reading`. Returns the readings that go on (two at a `/` read both ways), or null at its end. */
  function step(reading: Reading): Reading[] | null {
    skip(reading);
    const frame = reading.frames[reading.frames.length - 1];
    if (frame === undefined) throw new Error("no frame");
    if (reading.index >= source.length) {
      if (frame.template) throw new Error("unterminated template expression at the end");
      return null;
    }
    const index = reading.index;
    const char = source[index] ?? "";
    const next = source[index + 1] ?? "";
    if (char === '"' || char === "'") {
      let end = index + 1;
      while (end < source.length && source[end] !== char) {
        // An escape takes the character after it, a line break included (a line continuation).
        if (source[end] === "\\") end += source[end + 1] === "\r" && source[end + 2] === "\n" ? 3 : 2;
        else if (source[end] === "\n" || source[end] === "\r") throw new Error(`unterminated string at ${where(index)}`);
        else end += 1;
      }
      if (end >= source.length) throw new Error(`unterminated string at ${where(index)}`);
      push(reading, { kind: "string", text: source.slice(index + 1, end) });
      reading.index = end + 1;
    } else if (char === "`") {
      templateText(reading, index + 1);
    } else if (char === "/") {
      const way = reading.slash ?? slashWay(reading);
      reading.slash = null;
      if (way === "both") {
        const other = copy(reading);
        const at = where(index);
        reading.choices = [...reading.choices, { fork: forks, regex: false, text: `the / at ${at} as a division` }];
        reading.slash = "division";
        other.choices = [...other.choices, { fork: forks, regex: true, text: `the / at ${at} as a regular expression` }];
        other.slash = "regex";
        forks += 1;
        return [reading, other];
      }
      if (way === "regex") {
        regex(reading);
      } else {
        push(reading, { kind: "punct", text: "/" });
        reading.index = index + 1;
      }
    } else if (isNameStart(charAt(source, index)) || nameEscape(source, index) !== null) {
      const name = readName(source, index);
      push(reading, { kind: "name", text: name.text });
      reading.index = name.end;
    } else if (/[0-9]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[0-9A-Za-z_.]/.test(source[end] ?? "")) end += 1;
      push(reading, { kind: "number", text: source.slice(index, end) });
      reading.index = end;
    } else if ((char === "+" || char === "-") && next === char) {
      // `++` and `--` only from adjacent characters: a spaced `+ +` is two operators.
      push(reading, { kind: "punct", text: `${char}${char}` });
      reading.index = index + 2;
    } else if (char === "}" && frame.template && frame.depth === 0) {
      // The `}` that closes a template's `${…}`: the text after it is the template's again.
      reading.frames.pop();
      push(reading, { kind: "punct", text: ")" });
      templateText(reading, index + 1);
    } else {
      if (char === "{") frame.depth += 1;
      if (char === "}") frame.depth -= 1;
      if (char === "(") frame.conditions.push(opensCondition(reading));
      if (char === ")") push(reading, { kind: "punct", text: char, condition: frame.conditions.pop() === true });
      else push(reading, { kind: "punct", text: char });
      reading.index = index + 1;
    }
    return [reading];
  }

  /** What the rest of a reading depends on: readings with the same key read the rest of the file alike. */
  function key(reading: Reading): string {
    return JSON.stringify([reading.index, reading.slash, reading.newline, reading.frames, recent(reading, WINDOW).map((cell) => cell?.token ?? null)]);
  }

  /** Drops from each live reading the choices no other reading contradicts any more, since those forks are settled. */
  function settle(live: readonly Reading[], done: readonly Reading[]): void {
    const ways = new Map<number, Set<boolean>>();
    for (const reading of [...live, ...done]) {
      for (const choice of reading.choices) {
        const seen = ways.get(choice.fork) ?? new Set<boolean>();
        seen.add(choice.regex);
        ways.set(choice.fork, seen);
      }
    }
    for (const reading of live) reading.choices = reading.choices.filter((choice) => (ways.get(choice.fork)?.size ?? 0) > 1);
  }

  const live: Reading[] = [
    { index: 0, frames: [{ depth: 0, conditions: [], template: false }], last: null, size: 0, newline: false, slash: null, choices: [], found: new Set(), loads: new Set() },
  ];
  const done: Reading[] = [];
  let firstError = "";
  while (live.length > 0) {
    // Step the reading furthest behind, so readings meet where they can merge.
    let at = 0;
    for (let i = 1; i < live.length; i += 1) if ((live[i]?.index ?? 0) < (live[at]?.index ?? 0)) at = i;
    const [reading] = live.splice(at, 1);
    if (reading === undefined) break;
    let next: Reading[] | null;
    try {
      next = step(reading);
    } catch (error) {
      if (firstError === "") firstError = error instanceof Error ? error.message : String(error);
      settle(live, done);
      continue;
    }
    if (next === null) {
      finish(reading);
      done.push(reading);
      continue;
    }
    for (const stepped of next) {
      const mine = key(stepped);
      const twin = live.find((other) => other.index === stepped.index && key(other) === mine);
      if (twin === undefined) {
        live.push(stepped);
      } else {
        for (const text of stepped.found) twin.found.add(text);
        for (const load of stepped.loads) twin.loads.add(load);
        twin.choices = twin.choices.filter((choice) => stepped.choices.some((other) => other.fork === choice.fork && other.regex === choice.regex));
      }
    }
    peak = Math.max(peak, live.length);
    if (live.length > MAX_READINGS) return { found: [`more than ${MAX_READINGS} readings at ${where(reading.index)}`], loads: [], forks, peak };
  }
  if (done.length === 0) return { found: [`no reading of the file can be lexed: ${firstError}`], loads: [], forks, peak };
  const found = new Set<string>();
  const loads = new Set<string>();
  for (const reading of done) {
    for (const text of reading.found) found.add(text);
    for (const load of reading.loads) loads.add(load);
  }
  return { found: [...found].sort(), loads: [...loads].sort(), forks, peak };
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

/** What AC10 forbids in `file`, under any reading. */
export function violations(file: string, source: string): string[] {
  return scan(file, source).found;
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
  expect(scan("sqlite.ts", read("sqlite.ts")).loads).toContain("node:sqlite");
  expect(scan("store.ts", read("store.ts")).loads).toContain("./sqlite.ts");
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
  // A line continuation is part of the string, so its load fails as not plain text, not as a file that cannot be lexed.
  for (const end of ["\n", "\r\n"]) {
    const text = `import "node:\\${end}sqlite";`;
    for (const file of ["store.ts", "index.ts", "sqlite.ts", "csv.ts"]) {
      expect(violations(file, text), `${file}: ${JSON.stringify(text)}`).toContain(`loads node:\\${end}sqlite, which is not plain text`);
    }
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

test("controls: after the ) of an if, while, for or with condition a / starts a regular expression; after any other ) on the same line it divides", () => {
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

/** Whether `found` holds `what` under a reading that made a choice, so the finding names the reading. */
function underReading(found: readonly string[], what: string): boolean {
  return found.some((text) => text.startsWith(`${what} (reading the / at `));
}

test("planted: a / the tokens cannot settle is read both ways, and a name or load hidden under either reading fails, named with that reading", () => {
  for (const [file, text, what] of [
    // Codex's two forms (F13, Pass 2's fifth re-read).
    ["csv.ts", "const of = 4;\nexport const reviewValue = of / Math.max(1, 2) / 2;\n", "uses Math"],
    ["csv.ts", "export const reviewValue = ({ of: 4 }).of! / Math.max(1, 2) / 2;\n", "uses Math"],
    // Pass 2.5's three forms.
    ["split.ts", "export const mutant = [1][0]! / Math.max(1, 2); // synthetic\n", "uses Math"],
    ["csv.ts", "let mutantCount = 0;\nexport const mutant = mutantCount++ / Date.now() / 2;\n", "uses Date"],
    ["store.ts", 'export async function mutant(n: number | undefined): Promise<number> {\n  return n! / Object.keys(await import("node:sqlite")).length; // synthetic\n}\n', "loads node:sqlite"],
    // A binding named `of` before a / in split.ts and store.ts.
    ["split.ts", "const of = 2;\nexport const mutant = of / Math.max(1, 2) / 2;\n", "uses Math"],
    ["store.ts", 'const of = 2;\nexport async function mutant(): Promise<number> {\n  return of / Object.keys(await import("node:sqlite")).length / 2;\n}\n', "loads node:sqlite"],
    // A > that closes type arguments.
    ["csv.ts", "export const mutant = 2 as Readonly<number> / Math.max(1, 2) / 2;\n", "uses Math"],
    // Where the regular expression is what TypeScript reads: after the word of, after a block's },
    // and after a type that ends the line before; read as a division, /* would open a comment.
    ["csv.ts", 'for (const c of /[/*]/.exec("") ?? []) void c; Math.max(1, 2); /[*/]/.test("");\n', "uses Math"],
    ["csv.ts", 'const mutantS: string = "";\nif (mutantS) {} /[/*]/.test(mutantS); Math.max(1, 2); /[*/]/.test(mutantS);\n', "uses Math"],
    ["csv.ts", 'type MutantT = (number)\n/[/*]/.test(""); Math.max(1, 2); /[*/]/.test("");\n', "uses Math"],
  ] as const) {
    const found = violations(file, `${read(file)}\n${text}`);
    expect(underReading(found, what), `${file}: ${text} found ${JSON.stringify(found)}`).toBe(true);
  }
  // Round 6's property and decrement forms.
  for (const [text, what] of [
    ["const x = count-- / Date.now() / 2;", "uses Date"],
    ["const x = f(a)! / Date.now() / 2;", "uses Date"],
    ["const x = `t`! / Math.random() / 2;", "uses Math"],
    ["const x = a.of / Date.now() / 2;", "uses Date"],
    ["const x = a?.in / Math.random() / 2;", "uses Math"],
    ["const x = this.#of / Date.now() / 2;", "uses Date"],
    ["const x = a.return / Math.random() / 2;", "uses Math"],
  ] as const) {
    const found = violations("csv.ts", text);
    expect(underReading(found, what), `${text} found ${JSON.stringify(found)}`).toBe(true);
  }
});

test("controls: a / the token before it settles reads one way, and a / read both ways with no forbidden name under either reading passes", () => {
  // Codex's F19 form, planted at the end of csv.ts.
  expect(scan("csv.ts", `${read("csv.ts")}\nexport const reviewValue = 1 + +/Date/.source.length;\n`).found).toEqual([]);
  // A regular expression holding Date after =, (, return and a spaced + + or - -, and after
  // a prefix ! (round 6's forms): each settled, with no fork.
  for (const text of [
    "const r = /Date/;",
    "f(/Date/);",
    "return /Date/.test(s);",
    "const n = 1 + +/Date/.source.length;",
    "const n = 1 - -/Date/.source.length;",
    "const n = a + +/Math/.source.length;",
    "if (!/Date/.test(s)) x();",
    "const y = !/Math/.test(s);",
    "return !/Date/.test(s);",
    "const z = !!/Date/.test(s);",
    "if (a) !/Date/.test(s);",
  ]) {
    expect(scan("csv.ts", text), text).toMatchObject({ found: [], forks: 0 });
  }
  // Read both ways, with nothing forbidden under either reading.
  for (const text of ["const x = a / b / c;", "const x = a.of / b / c;", "const x = a! / b / c;", "const x = i++ / b / c;", "const x = i-- / b / c;"]) {
    const result = scan("csv.ts", text);
    expect(result.found, text).toEqual([]);
    expect(result.forks, text).toBeGreaterThan(0);
  }
});

test("controls: a reading that cannot be lexed is dropped, and a file with no reading that can be lexed fails", () => {
  // As a regular expression, each / runs to the end of its line, so only the division is left.
  expect(scan("csv.ts", "const x = a / b;\nconst y = c / Date;\n")).toMatchObject({ found: ["uses Date"], forks: 2 });
  for (const text of ['const s = "open;', "const t = `open ${a};", "const r = a / [/;"]) {
    expect(violations("csv.ts", text), text).toEqual([expect.stringMatching(/^no reading of the file can be lexed: unterminated /)]);
  }
});

test("controls: readings that meet merge, so they stay few, and more than 32 at once fail the file", () => {
  const lines = "const x = a / b / c / d;\nconst y = e.of / f, z = g! / h;\n".repeat(400);
  const result = scan("csv.ts", lines);
  expect(result.found).toEqual([]);
  // Six forks for each pair of lines, and never more than five readings at once.
  expect(result.forks).toBe(2400);
  expect(result.peak).toBeLessThanOrEqual(5);
  // Each regular-expression reading skips one more ( than the division beside it, so none meet.
  const nested = `const x = ${"a / (".repeat(40)}1${")".repeat(40)} / 2 / 3;\n`;
  expect(violations("csv.ts", nested)).toEqual([expect.stringMatching(/^more than 32 readings at /)]);
});

test("controls: a reading that merges into another keeps what it found", () => {
  // The division reading finds Math, then meets the regular-expression reading a few tokens on and merges into it.
  const result = scan("csv.ts", "const of = 4;\nconst x = of / Math.max(1, 2) / 2;\nconst y = [1, 2, 3, 4, 5, 6];\n");
  expect(result.found).toEqual(["uses Math (reading the / at 2:14 as a division)"]);
  expect(result.forks).toBe(1);
});
