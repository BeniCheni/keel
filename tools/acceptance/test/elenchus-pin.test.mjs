import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

// One commit of elenchus is pinned in five places (docs/specs/s00.3-seat-records.md, Scope 8). The
// manifest and the lockfile are held to what is written here beyond that: elenchus is the one
// dependency, taken from that commit's tarball, and it runs on five packages, each at the version
// the spec's Dependencies section names, with the integrity pnpm recorded for it and the packages
// it needs of the others. Neither file has a field or a section that this test does not know.
// Some values it does not read. In the manifest: `name`, `private`, `description` and
// `packageManager`. In the lockfile: `lockfileVersion`, the values under `settings`, and what an
// entry of `packages` holds beside its `resolution`, such as elenchus's `version`, `engines` and
// `hasBin`. This test reads files only, so `pnpm verify` runs it without the pin installed.
//
// An address of elenchus names its ref only where its form holds one (REF_FORMS below). A query
// or a fragment is no part of that place, so the pinned commit in one of them does not make up for
// another ref in the address. An address in any other form is a problem, with the pinned commit in
// it or not: this test cannot say what such an address names. That includes the API's
// `/contents/<file>?ref=<commit>`, which holds its ref in the query and which no file uses.
//
// A browser and `curl` resolve a path before they ask for it: `/blob/<commit>/../main/x` is asked
// for as `/blob/main/x`. So an address whose path such a client would rewrite is a problem too,
// whatever stands where its form holds the ref: a `.` or `..` part, written out or as `%2e`, a
// backslash, or a character the client would encode. GitHub also serves the repository with more
// than one slash between the owner's name and its own, and a browser takes `/./` or `/%2e/`
// between the two for one slash, so each of those is read as an address of elenchus. Anything
// else written between the two names, such as `%2F`, a `..` part or a backslash, which a browser
// reads as a slash, is not, and neither is a name with a letter written as a code, as in
// `%42eniCheni` or `&#66;eniCheni`: this test does not see such an address at all.
//
// This test stops reading an address at a comma, a quote or a closing bracket, and a browser reads
// on to the next space. So the text from there to the next space is read for what would rewrite
// the path, as far as the path goes: a `.` or `..` part in it makes the address a problem, and so
// does `&` in the path before or after that stop, since Markdown reads `&#46;` in a link as a dot
// and `&#47;` as a slash. A query or a fragment is no path, so neither is read for those, on
// either side of the stop. A comma, a quote, `]` or `}` right after the ref, with more of the
// address after it, is a problem as well: a browser reads it into the ref's name, and no such ref
// exists. "More" is a letter from a to z in either case, a digit, a slash, a backslash, `%`, `_`,
// `~` or `-`, or a dot with one of those or another dot after it (JOINED below). Any other
// character there is not read as more of the address, a query or a fragment among them:
// `/tree/<commit>,+x`, `/tree/<commit>'?x=1` and `/tree/<commit>]#x` are no problem, though no
// such ref exists either. Nor is anything read after an archive's name, which does not end with
// its ref: `/archive/<commit>.zip,x`. The price of the rule is a right address that is a problem:
// `/tree/<commit>'s tree`. What follows the next space is not read. A quote with `/>` right
// after it joins nothing where it closes the value of an attribute in a tag, as that reading of
// tags below finds it, and nowhere else.
//
// In an HTML link a browser reads the whole value of `href` or `src`, stops at none of those
// characters, and drops every tab and line break in it: `/blob/<commit>/<tab>../main/x` opens
// main. So each such value is also read whole and by itself, without its tabs and line breaks,
// with the characters this test stops at elsewhere written as their codes, and with nothing cut
// off its end: a full stop that ends a value is a part of the address. A value is one that a tag
// holds as HTML reads a tag (attributes below): from `<` and a letter, attribute by attribute,
// each a name with at most one value, in double quotes, in single quotes or bare up to HTML's own
// white space or `>`. An attribute is `href` or `src` by its whole name, so `href=` inside
// another attribute's value opens none, and neither does `data-href`. Markdown and a browser do
// not always agree on where a tag ends, so a tag is read from every `<` with a letter after it,
// one that stands inside an earlier tag included. The text is still read as it is written, that
// value included: a value can hold a second address, and `href=` in a path or in a sentence
// opens none.
//
// The two names are read twice, and what either reading finds is read: with nothing but slashes
// between them, as this test read them before it knew the dot parts, and with one dot part or
// more between them. An address of one kind in the query of the other is so read by itself.
const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const FILES = {
  manifest: "tools/elenchus/package.json",
  lockfile: "tools/elenchus/pnpm-lock.yaml",
  readme: "tools/elenchus/README.md",
  glossary: "GLOSSARY.md",
  skill: ".claude/skills/keel-pr-review/SKILL.md",
};
const FULL_SHA = /^[0-9a-f]{40}$/;
// An address of the elenchus repository: the host before it where that host reads the rest in its own way (raw
// files, the API), and whatever follows the repository's name up to the address's end.
// GitHub reads the owner's and the repository's names in any case, and with one slash or more between them, so this does too.
const ADDRESS = /(raw\.githubusercontent\.com\/|api\.github\.com\/repos\/)?BeniCheni\/+elenchus(?:\.git)?([^\s)`'"<>\]},]*)/gi;
// The same with one `.` part or more between the two names, written out or as `%2e`: a browser resolves each before it
// asks, so it is read as one slash. It is a pattern of its own, read beside the first, so that neither takes the text of
// an address that the other would find.
const DOTTED_ADDRESS = /(raw\.githubusercontent\.com\/|api\.github\.com\/repos\/)?BeniCheni\/+(?:(?:\.|%2e)\/+)+elenchus(?:\.git)?([^\s)`'"<>\]},]*)/gi;
// HTML's own white space: a tab, a line feed, a form feed, a carriage return and a space. JavaScript's `\s` holds more,
// a no-break space among them, and HTML reads each of those as a part of a name or of a value.
const HTML_SPACE = "\t\n\f\r ";
// What a browser reads the value of an `href` or a `src` as: without its tabs and line breaks, and without the spaces
// and control characters around it. The characters at which ADDRESS stops are then written as their codes, so that the
// value is read to its end.
const STOP = /[\s)`'"<>\]},]/g;
const coded = (stop) => (stop.charCodeAt(0) < 128 ? `%${stop.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}` : encodeURIComponent(stop));
const linked = (value) => value.replace(/[\t\n\r]/g, "").replace(/^[\0- ]+|[\0- ]+$/g, "").replace(STOP, coded);
// A comma, a quote, `]` or `}` with more of an address right after it: a letter, a digit, a slash, or another character
// of a path. A dot counts only with one of those after it, so a sentence's own full stop does not.
const JOINED = /^[,'"\]}](?:[0-9A-Za-z/\\%_~-]|\.[0-9A-Za-z/\\%_~.-])/;
// A quote with `/>` right after it joins no next word where it closes a tag that holds the address in a value. The two
// characters say that only of a quote that closes the value of an attribute in a tag, which the reading of tags is asked
// (closingQuotes below): in a Markdown link's `<…>`, between `<` and `>` alone and in plain text it is a part of the address.
const CLOSES_A_TAG = /^['"]\/>/;
// The path a browser asks for where this one is written: with its `.` and `..` parts resolved, a backslash read as
// a slash, and what it would encode encoded.
const asked = (path) => new URL(`https://host.invalid${path}`).pathname;
// A `.` or `..` part of a path, written out or as `%2e`, after a slash and before another slash or wherever the
// path may end: a query, a fragment, one more of the characters this reading stops at, or the text's end. A
// browser reads a backslash as a slash.
const DOT_PART = /[/\\](?:\.|%2e){1,2}(?=[/\\?#)`'"<>\]},]|$)/i;
// The forms that name a ref, each with the one place that holds it. First the forms that hold it right after the
// repository's name: after `#` in a dependency or a Git address, and after an at sign.
const REF_AFTER_NAME = /^[#@]([0-9A-Za-z._-]+)$/;
// Then the forms that hold it in the path, by the host: read with the query and the fragment cut off. Each says where in
// the path its ref stands (the `d` flag), since a file can be named as the ref is.
const REF_FORMS = {
  // github.com, codeload.github.com, or no host: a tarball, a blob, tree, raw, blame or history view, a commit,
  // an archive, and a commit of a pull request. The five files use the first two of these, and the form after `#`.
  site: [
    /^\/(?:tar\.gz|blob|tree|commit|raw|blame|commits)\/([0-9A-Za-z._-]+)(?:\/.*)?$/d,
    /^\/archive\/([0-9A-Za-z._-]+?)\.(?:tar\.gz|zip)$/d,
    /^\/pull\/[0-9]+\/commits\/([0-9A-Za-z._-]+)$/d,
  ],
  // raw.githubusercontent.com: the ref is the first part of the path, before the file's.
  raw: [/^\/([0-9A-Za-z._-]+)\/.+$/d],
  // api.github.com/repos: a tarball or a zipball.
  api: [/^\/(?:tarball|zipball)\/([0-9A-Za-z._-]+)$/d],
};
// An address of an issue or a pull request by its number, which names no ref.
const NO_REF_FORM = /^\/(?:issues|pull)\/[0-9]+$/;
// A commit written out by itself, in full or shortened: seven or more hex digits, in either case, with a numeral or without.
const BARE_COMMIT = /\b[0-9a-f]{7,}\b/gi;
// A commit written shorter than that: four to six hex digits, among them a letter and a numeral.
const SHORT_COMMIT = /\b(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{4,6}\b/gi;
// What follows the word "commit" as a value: hex digits of any length with a numeral, or six or more letters of them.
const AFTER_COMMIT = /\bcommits?\b[\s:=#`'"(-]{1,4}((?=[0-9a-f]*[0-9])[0-9a-f]+|[a-f]{6,})\b/gi;
// The same with one word between, as in "the commit is" or "commit SHA": four or more hex digits.
const AFTER_COMMIT_WORD = /\bcommits?\s+(?:is|sha|hash|id)\b[\s:=#`'"(-]{1,4}([0-9a-f]{4,})\b/gi;
// Any run of hex digits, to find the start of the pinned commit written short.
const HEX = /\b[0-9a-f]{4,}\b/gi;
// The address pnpm downloads elenchus from: the one form the lockfile's `resolution` and the importer's `version` may take.
const tarballOf = (commit) => `https://codeload.github.com/BeniCheni/elenchus/tar.gz/${commit}`;
const specOf = (commit) => `github:BeniCheni/elenchus#${commit}`;
// Every other package comes from the registry, held to its content by its integrity alone.
const REGISTRY_ENTRY = /^\{integrity: sha512-[0-9A-Za-z+/]+={0,2}\}$/;
// The packages elenchus runs on. The spec's Dependencies section names the five with their versions. The integrity
// of each is the one pnpm recorded, and `needs` is what each takes of the others. A lockfile with another version,
// another integrity, a package more or a package less installs something else, so each is a problem. A bump of the
// pin that changes one of them changes the spec's sentence and this list (tools/elenchus/README.md, Bumping the pin).
const RUNS_ON = {
  ajv: {
    version: "8.20.0",
    integrity: "sha512-Thbli+OlOj+iMPYFBVBfJ3OmCAnaSyNn4M1vz9T6Gka5Jt9ba/HIR56joy65tY6kx/FCF5VXNB819Y7/GUrBGA==",
    needs: ["fast-deep-equal", "fast-uri", "json-schema-traverse", "require-from-string"],
  },
  "fast-deep-equal": { version: "3.1.3", integrity: "sha512-f3qQ9oQy9j2AhBe/H9VC91wLmKBCCU/gDOnKNAYG5hswO7BLKj09Hc5HYNz9cGI++xlpDCIgDaitVs03ATR84Q==", needs: [] },
  "fast-uri": { version: "3.1.9", integrity: "sha512-hS/0Wt3Ya043oKXs0sIxrMpKQITXhMLIrVAKKXi4gozGC9v7YRWVnXIZzjNPTO02M9BdxLCWqK1yRXgNziVyJQ==", needs: [] },
  "json-schema-traverse": { version: "1.0.0", integrity: "sha512-NM8/P9n3XjXhIZn1lLhkFaACTOURQXjWhV4BA/RnOv8xvgqtqpAX9IO4mRQxSx1Rlo4tqzeqb0sOlruaOy3dug==", needs: [] },
  "require-from-string": { version: "2.0.2", integrity: "sha512-Xf0nWe6RseziFMu+Ap9biiUbmplq6S9/p+7w7YXP/JBHhrUDDUhwa+vANyubuqfZWTveU//DYVGsDG7RKL/vEw==", needs: [] },
};
// What elenchus itself takes of them.
const ELENCHUS_NEEDS = ["ajv"];
const keyOf = (name) => `${name}@${RUNS_ON[name].version}`;
// What the manifest and the lockfile hold today. Anything else in them is a problem until this check reads it:
// a field such as `overrides`, `patchedDependencies` or `scripts` changes what an install puts in place or runs.
const MANIFEST_FIELDS = ["name", "private", "description", "packageManager", "dependencies", "pnpm"];
const LOCKFILE_SECTIONS = ["lockfileVersion", "settings", "importers", "packages", "snapshots"];
// Files beside the manifest that change what pnpm installs from it.
const INSTALL_FILES = [".npmrc", ".pnpmfile.cjs", ".pnpmfile.mjs", "pnpm-workspace.yaml", "patches", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock"];

function refs(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => match[1] ?? match[0]);
}

/**
 * What each address of the elenchus repository in a text names. An address that stops at the
 * repository's name names nothing, and neither does one of an issue or a pull request by its
 * number. One of the known forms names the ref in the one place where that form holds it: a
 * query or a fragment after it is not read. Any other address names all that follows the
 * repository's name, which is never the pinned commit, so it is a problem whatever it holds.
 * So is an address whose path a browser would rewrite before asking for it, in a known form or
 * not. A sentence's closing punctuation is cut off the address, but never dots that are a part
 * of the path by themselves, as in `/tree/<commit>/..`. The address as read ends at a comma, a
 * quote or a closing bracket, and a browser's goes on to the next space: a `.` or `..` part in
 * the path's text between is a problem, and so is `&` in the path there. It is named up to that
 * part. A comma, a quote, `]` or `}` right after the ref with more of the address after it is a
 * problem too, named up to the next slash or the next such character, unless a quote there closes a
 * tag: `/>` follows it (CLOSES_A_TAG), and the reading of tags says that it closes the value of an
 * attribute (closingQuotes). Whether the address ends with its ref is asked of the place where the ref was
 * read, not of its text. With `asValue`, the text is the value of an HTML link, which a browser asks
 * for to its last character: nothing is cut off it. The addresses of both patterns are read, in the
 * order in which they stand.
 */
function readAddresses(text, asValue = false) {
  const matches = [...text.matchAll(ADDRESS), ...text.matchAll(DOTTED_ADDRESS)].sort((one, other) => one.index - other.index);
  // Where a quoted value of an attribute ends in this text, read once and only where an address asks.
  let closing;
  const closesAValue = (at) => (closing ??= closingQuotes(text)).has(at);
  return matches.flatMap((match) => {
    const [whole, host, found] = match;
    const end = match.index + whole.length;
    const beyond = text.slice(end).match(/^\S*/)[0];
    // The path goes on into that text only where the address as read holds no query or fragment yet, and only up to its own.
    const on = /[?#]/.test(found) ? "" : beyond.replace(/[?#].*$/, "");
    const dots = on.match(DOT_PART);
    if (dots) return [found + beyond.slice(0, dots.index + dots[0].length)];
    const entity = found.startsWith("/") ? on.indexOf("&") : -1;
    if (entity >= 0) return [found + beyond.slice(0, entity + 1)];
    const rest = asValue ? found : found.replace(/(?<![/.:;])[.:;]+$/, "");
    // What is taken into the ref's name where the address as read ends with its ref: that character, and what follows it
    // up to a slash, a query, a fragment or the next character at which this reading stops.
    const joined = (ref, ends) => (ends === found && JOINED.test(beyond) && !(CLOSES_A_TAG.test(beyond) && closesAValue(end)) ? found + beyond.match(/^.[^/\\?#)`'"<>\]},]*/)[0] : ref);
    const after = rest.match(REF_AFTER_NAME);
    if (after) return [joined(after[1], rest)];
    const path = /^[#@]/.test(rest) ? rest : rest.replace(/[?#].*$/, "");
    if (path.startsWith("/") && (asked(path) !== path || path.includes("&"))) return [path];
    if (path === "" || NO_REF_FORM.test(path)) return [];
    const forms = REF_FORMS[host === undefined ? "site" : host.toLowerCase().startsWith("raw.") ? "raw" : "api"];
    const known = forms.map((form) => path.match(form)).find(Boolean);
    return known ? [joined(known[1], known.indices[1][1] === path.length ? path : null)] : [rest];
  });
}

// The attributes whose value a browser asks for as an address.
const LINK_NAMES = ["href", "src"];

/**
 * Each attribute with a value that an HTML tag in a text holds: its name in lower case, where the value starts, the
 * value, and where the quote stands that closes it, or -1 for a value without quotes. A
 * tag is read as HTML reads one: `<` and a letter, the tag's name, then attribute by attribute up to `>`. An attribute
 * is a name, which ends at white space, a slash, `>` or `=`, and at most one value after `=`: in double quotes, in
 * single quotes, or bare up to white space or `>`, where a quote inside a bare value is a part of it. White space is
 * HTML's own (HTML_SPACE). A tag is read from every `<` with a letter after it, also where that stands inside an earlier
 * tag: Markdown takes for text what HTML takes for a tag's start, and the other way round. A quoted value whose quote has
 * no partner up to the text's end is none, and ends the tag: neither reads a link there.
 */
function attributes(text) {
  const found = new Map();
  for (const { index } of text.matchAll(/<[a-z]/gi)) {
    let at = index + 1;
    const upTo = (ends) => {
      const from = at;
      while (at < text.length && !ends.includes(text[at])) at += 1;
      return text.slice(from, at);
    };
    const past = (those) => {
      while (at < text.length && those.includes(text[at])) at += 1;
    };
    upTo(`${HTML_SPACE}/>`);
    while (at < text.length) {
      past(`${HTML_SPACE}/`);
      if (at >= text.length || text[at] === ">") break;
      // A name's first character is a part of it whatever it is, an `=` included.
      const from = at;
      at += 1;
      upTo(`${HTML_SPACE}/>=`);
      const name = text.slice(from, at).toLowerCase();
      past(HTML_SPACE);
      if (text[at] !== "=") continue;
      at += 1;
      past(HTML_SPACE);
      const start = at;
      const quote = text[at];
      // `=` with `>` right after it holds no value, and the tag ends there.
      if (quote === ">") continue;
      let value;
      let closes = -1;
      if (quote === '"' || quote === "'") {
        closes = text.indexOf(quote, at + 1);
        if (closes < 0) break;
        value = text.slice(at + 1, closes);
        at = closes + 1;
      } else {
        value = upTo(`${HTML_SPACE}>`);
      }
      // A value that one start of a tag reads as a link's stays one, whatever a later start reads its name as.
      if (!LINK_NAMES.includes(found.get(start)?.name)) found.set(start, { name, value, closes });
    }
  }
  return [...found].sort(([one], [other]) => one - other).map(([, attribute]) => attribute);
}

// The value of each `href` and each `src` that a tag in a text holds, in the order in which the values stand.
const linkValues = (text) => attributes(text).filter(({ name }) => LINK_NAMES.includes(name)).map(({ value }) => value);

// Where in a text a quote closes the value of an attribute of a tag, whatever the attribute's name.
const closingQuotes = (text) => new Set(attributes(text).map(({ closes }) => closes).filter((at) => at >= 0));

/**
 * What each address of the elenchus repository in a text names, as `readAddresses` reads it. The whole
 * text is read as it is written. The value of each `href` or `src` in a tag is then read a second
 * time by itself, as a browser reads it (`linked`), to its last character. What either reading names
 * is named: taking such a value out of the text would hide every address in it but the first.
 */
function addressed(text) {
  return [...readAddresses(text), ...linkValues(text).flatMap((value) => readAddresses(linked(value), true))];
}

/**
 * The `resolution` of each elenchus package in the lockfile's `packages` section, as written.
 * It is the field that says what pnpm downloads: the other lines that name the commit are keys and
 * versions, and a lockfile can keep those and still download something else.
 */
function resolutions(lockfile) {
  const found = [];
  let section = null;
  let elenchus = false;
  for (const line of lockfile.split("\n")) {
    if (/^\S/.test(line)) section = line.trim();
    else if (/^ {2}\S/.test(line)) elenchus = section === "packages:" && /^ {2}['"]?elenchus@/i.test(line);
    else if (elenchus && /^\s+resolution:/.test(line)) found.push(line.trim().replace(/^resolution:\s*/, ""));
  }
  return found;
}

/**
 * The lockfile as nested maps, read line by line as pnpm writes it: two spaces a level, `key:`
 * with lines under it or `key: value` on one line, a key in single quotes or bare. `unread`
 * lists each line that is not of that shape, sits where no line belongs, or repeats a key. YAML
 * has more ways to say a thing than these, and a lockfile that uses one of them is not read as
 * pnpm would read it, so each such line is a problem.
 */
function readLock(text) {
  const top = new Map();
  const unread = [];
  const open = [{ indent: -2, map: top }];
  for (const [index, line] of text.split("\n").entries()) {
    if (line.trim() === "") continue;
    const shape = line.match(/^((?: {2})*)(\S.*)$/);
    const [indent, body] = shape ? [shape[1].length, shape[2]] : [-1, ""];
    const at = body.indexOf(": ");
    const [written, value] = at >= 0 ? [body.slice(0, at), body.slice(at + 2).trim()] : body.endsWith(":") ? [body.slice(0, -1), null] : [null, null];
    while (open.length > 1 && open.at(-1).indent >= indent) open.pop();
    const parent = open.at(-1);
    const key = written?.replace(/^'(.*)'$/, "$1");
    if (written === null || indent !== parent.indent + 2 || parent.map === null || parent.map.has(key)) {
      unread.push(index + 1);
      continue;
    }
    const under = value === null || value === "{}" ? new Map() : null;
    parent.map.set(key, under ?? value);
    open.push({ indent, map: value === null ? under : null });
  }
  return { top, unread };
}

const keysOf = (value) => (value instanceof Map ? [...value.keys()] : null);
const listed = (keys) => (keys === null ? "no map" : keys.length ? keys.join(", ") : "nothing");
const only = (keys, wanted) => keys !== null && keys.length === wanted.length && wanted.every((key) => keys.includes(key));

/**
 * What the lockfile installs, field by field. The one importer has one dependency, elenchus, with
 * the manifest's `specifier` and the pinned tarball as its `version`. `packages` and `snapshots`
 * hold the same packages, elenchus once and under that address. Every other package is a registry
 * entry. Each dependency of a snapshot is another snapshot under its own name, so no name stands
 * for another package or for a folder. The packages beside elenchus are the five it runs on, each
 * at its version and with its integrity, and elenchus and each of the five need what `RUNS_ON`
 * says and nothing else. And the file has no section but the five pnpm wrote.
 */
function lockProblems(text, commit) {
  const problems = [];
  const say = (problem) => problems.push(`lockfile: ${problem}`);
  const { top, unread } = readLock(text);
  for (const line of unread) say(`line ${line} is not one this check reads`);
  for (const section of keysOf(top).filter((name) => !LOCKFILE_SECTIONS.includes(name))) say(`has a section ${section}, which this check does not read`);
  const [spec, tarball] = [specOf(commit), tarballOf(commit)];
  const entry = `elenchus@${tarball}`;

  const importers = top.get("importers");
  const importer = importers instanceof Map ? importers.get(".") : undefined;
  const dependencies = importer instanceof Map ? importer.get("dependencies") : undefined;
  const elenchus = dependencies instanceof Map ? dependencies.get("elenchus") : undefined;
  if (!only(keysOf(importers), ["."])) say(`importers holds ${listed(keysOf(importers))}, not the one importer .`);
  if (importer !== undefined && !only(keysOf(importer), ["dependencies"])) say(`the importer holds ${listed(keysOf(importer))}, not dependencies alone`);
  if (dependencies !== undefined && !only(keysOf(dependencies), ["elenchus"])) say(`the importer depends on ${listed(keysOf(dependencies))}, not on elenchus alone`);
  if (elenchus !== undefined) {
    if (!only(keysOf(elenchus), ["specifier", "version"])) say(`the importer's elenchus holds ${listed(keysOf(elenchus))}, not a specifier and a version`);
    if (elenchus instanceof Map && elenchus.has("specifier") && elenchus.get("specifier") !== spec) say(`the importer's elenchus specifier is ${elenchus.get("specifier")}, not ${spec}`);
    if (elenchus instanceof Map && elenchus.has("version") && elenchus.get("version") !== tarball) say(`the importer's elenchus version is ${elenchus.get("version")}, not ${tarball}`);
  }

  const [packages, snapshots] = [top.get("packages"), top.get("snapshots")];
  for (const [name, section] of [["packages", packages], ["snapshots", snapshots]]) {
    const ours = (keysOf(section) ?? []).filter((key) => /elenchus/i.test(key));
    if (!only(ours, [entry])) say(`${name} holds ${listed(keysOf(section) === null ? null : ours)} for elenchus, not ${entry} alone`);
  }
  for (const [name, fields] of packages instanceof Map ? packages : []) {
    if (/elenchus/i.test(name)) continue;
    const resolution = fields instanceof Map ? fields.get("resolution") : undefined;
    if (typeof resolution !== "string" || !REGISTRY_ENTRY.test(resolution)) say(`${name} resolves to ${resolution instanceof Map ? "a map" : resolution}, not to a registry entry with its integrity alone`);
  }
  if (packages instanceof Map && snapshots instanceof Map) {
    const [installed, described] = [keysOf(snapshots), keysOf(packages)];
    for (const name of installed.filter((key) => !described.includes(key))) say(`snapshots holds ${name}, which packages does not`);
    for (const name of described.filter((key) => !installed.includes(key))) say(`packages holds ${name}, which snapshots does not`);
  }
  for (const [name, fields] of snapshots instanceof Map ? snapshots : []) {
    if (!(fields instanceof Map)) {
      say(`the snapshot ${name} is ${fields}, not a map`);
      continue;
    }
    for (const field of keysOf(fields).filter((key) => key !== "dependencies")) say(`the snapshot ${name} holds ${field}, which this check does not read`);
    const needs = fields.get("dependencies");
    if (fields.has("dependencies") && !(needs instanceof Map)) say(`the snapshot ${name} has ${needs} for its dependencies, not a map`);
    for (const [dependency, version] of needs instanceof Map ? needs : []) {
      if (typeof version !== "string" || !snapshots.has(`${dependency}@${version}`)) say(`the snapshot ${name} takes ${version instanceof Map ? "a map" : version} for ${dependency}, which is no snapshot of ${dependency}`);
    }
  }

  // The five packages elenchus runs on, and no other: in both sections, each at its version.
  const wanted = Object.keys(RUNS_ON).map(keyOf);
  for (const [name, section] of [["packages", packages], ["snapshots", snapshots]].filter(([, held]) => held instanceof Map)) {
    const others = keysOf(section).filter((key) => !/elenchus/i.test(key));
    for (const key of wanted.filter((one) => !others.includes(one))) say(`${name} holds no ${key}, which elenchus runs on`);
    for (const key of others.filter((one) => !wanted.includes(one))) say(`${name} holds ${key}, which is not one of the five packages elenchus runs on`);
  }
  // Each with the integrity pnpm recorded for it.
  for (const [name, { integrity }] of Object.entries(RUNS_ON)) {
    const fields = packages instanceof Map ? packages.get(keyOf(name)) : undefined;
    if (fields === undefined) continue;
    const resolution = fields instanceof Map ? fields.get("resolution") : undefined;
    if (resolution !== `{integrity: ${integrity}}`) say(`${keyOf(name)} resolves to ${resolution instanceof Map ? "a map" : resolution}, not to the integrity recorded for it, ${integrity}`);
  }
  // And each snapshot, elenchus's too, needs what it needs today and nothing else.
  for (const [key, needs] of [[entry, ELENCHUS_NEEDS], ...Object.entries(RUNS_ON).map(([name, { needs: theirs }]) => [keyOf(name), theirs])]) {
    const fields = snapshots instanceof Map ? snapshots.get(key) : undefined;
    if (!(fields instanceof Map)) continue;
    const taken = fields.get("dependencies");
    const got = taken instanceof Map ? [...taken].map(([dependency, version]) => `${dependency}@${version instanceof Map ? "a map" : version}`) : [];
    if (!only(got, needs.map(keyOf))) say(`the snapshot ${key} needs ${listed(got)}, not ${listed(needs.map(keyOf))}`);
  }
  return problems;
}

/** What the manifest installs: elenchus is its one dependency, and no other field of it says otherwise. */
function manifestProblems(manifest) {
  const problems = [];
  const say = (problem) => problems.push(`manifest: ${problem}`);
  for (const field of Object.keys(manifest).filter((name) => !MANIFEST_FIELDS.includes(name))) say(`has a field ${field}, which this check does not read`);
  const dependencies = Object.keys(manifest.dependencies ?? {});
  if (!only(dependencies, ["elenchus"])) say(`depends on ${listed(dependencies)}, not on elenchus alone`);
  const settings = manifest.pnpm;
  if (settings === null || typeof settings !== "object" || Array.isArray(settings)) say("has no pnpm field that lets elenchus build");
  else {
    for (const field of Object.keys(settings).filter((name) => name !== "onlyBuiltDependencies")) say(`has a field pnpm.${field}, which this check does not read`);
    if (JSON.stringify(settings.onlyBuiltDependencies) !== JSON.stringify(["elenchus"])) say(`lets ${JSON.stringify(settings.onlyBuiltDependencies)} build, not elenchus alone`);
  }
  return problems;
}

/** The names in the pin's folder that change what pnpm installs there. */
function installFiles(names) {
  return names.filter((name) => INSTALL_FILES.includes(name)).map((name) => `tools/elenchus holds ${name}, which changes what pnpm installs`);
}

/**
 * Every commit the README states: seven or more hex digits in either case, four to six with a
 * letter and a numeral, a value after the word "commit" or one word later, what an address of
 * elenchus names, or the pinned commit's start.
 */
function stated(readme, commit) {
  const short = refs(readme, HEX).filter((digits) => digits.length < commit.length && commit.startsWith(digits.toLowerCase()));
  return [...refs(readme, BARE_COMMIT), ...refs(readme, SHORT_COMMIT), ...refs(readme, AFTER_COMMIT), ...refs(readme, AFTER_COMMIT_WORD), ...addressed(readme), ...short];
}

/** Everything wrong with the pin, given the text of the five files. An empty list means one commit is pinned everywhere. */
function pinProblems(texts) {
  const problems = [];
  let commit = null;
  let manifest = null;
  try {
    manifest = JSON.parse(texts.manifest);
    const spec = manifest.dependencies?.elenchus;
    const match = typeof spec === "string" ? spec.match(/^github:BeniCheni\/elenchus#(.+)$/) : null;
    if (!match) problems.push("manifest: dependencies.elenchus is not github:BeniCheni/elenchus#<commit>");
    else if (!FULL_SHA.test(match[1])) problems.push(`manifest: ${match[1]} is not a full 40-digit SHA`);
    else commit = match[1];
  } catch (error) {
    problems.push(`manifest: not JSON (${error.message})`);
  }
  if (commit === null) return problems;
  for (const other of new Set(addressed(texts.manifest).filter((ref) => ref !== commit))) problems.push(`manifest: names ${other}, not ${commit}`);
  problems.push(...manifestProblems(manifest));
  const named = {
    lockfile: addressed(texts.lockfile),
    readme: stated(texts.readme, commit),
    glossary: addressed(texts.glossary),
    skill: addressed(texts.skill),
  };
  for (const [file, found] of Object.entries(named)) {
    if (found.length === 0) problems.push(`${file}: names no elenchus commit`);
    for (const other of new Set(found.filter((ref) => ref !== commit))) problems.push(`${file}: names ${other}, not ${commit}`);
  }
  // A lockfile that names no commit at all is refused above, and has no more to say.
  if (named.lockfile.length === 0) return problems;
  const downloads = resolutions(texts.lockfile);
  const wanted = `{tarball: ${tarballOf(commit)}}`;
  if (downloads.length !== 1) problems.push(`lockfile: ${downloads.length} resolutions for elenchus, not one`);
  for (const other of downloads.filter((resolution) => resolution !== wanted)) problems.push(`lockfile: elenchus resolves to ${other}, not ${wanted}`);
  problems.push(...lockProblems(texts.lockfile, commit));
  return problems;
}

function read() {
  return Object.fromEntries(Object.entries(FILES).map(([name, path]) => [name, readFileSync(join(root, path), "utf8")]));
}

const pinned = () => JSON.parse(read().manifest).dependencies.elenchus.split("#")[1];
const OTHER = "0123456789abcdef0123456789abcdef01234567";
// Another commit, whose 40 digits are all letters.
const LETTERS = "abcdefabcdefabcdefabcdefabcdefabcdefabcd";
const changed = (name, to) => {
  const texts = read();
  return { ...texts, [name]: texts[name].replaceAll(pinned(), to) };
};
const filesNamed = (problems) => [...new Set(problems.map((problem) => problem.split(":")[0]))].sort();

test("one full commit of elenchus is pinned in the manifest, the lockfile, the README, the glossary and the skill", () => {
  expect(pinProblems(read())).toEqual([]);
  expect(pinned()).toMatch(FULL_SHA);
});

test("each of the five files names the commit, so each mutation below changes something", () => {
  const texts = read();
  for (const name of Object.keys(FILES)) expect(texts[name].includes(pinned()), name).toBe(true);
});

describe("the check fails when the commit changes in one file alone", () => {
  test("the manifest: the other four no longer match it", () => {
    expect(filesNamed(pinProblems(changed("manifest", OTHER)))).toEqual(["glossary", "lockfile", "readme", "skill"]);
  });
  test.each(["lockfile", "readme", "glossary", "skill"])("the %s", (name) => {
    const problems = pinProblems(changed(name, OTHER));
    expect(filesNamed(problems)).toEqual([name]);
    expect(problems.every((problem) => problem.includes(OTHER))).toBe(true);
  });
});

describe("the check fails when the commit is shortened", () => {
  test("in the manifest alone", () => {
    expect(pinProblems(changed("manifest", pinned().slice(0, 7)))).toEqual([`manifest: ${pinned().slice(0, 7)} is not a full 40-digit SHA`]);
  });
  test("in all five files at once", () => {
    const short = pinned().slice(0, 7);
    const texts = Object.fromEntries(Object.keys(FILES).map((name) => [name, changed(name, short)[name]]));
    expect(pinProblems(texts)).toEqual([`manifest: ${short} is not a full 40-digit SHA`]);
  });
  test.each(["lockfile", "readme", "glossary", "skill"])("in the %s alone", (name) => {
    expect(filesNamed(pinProblems(changed(name, pinned().slice(0, 7))))).toEqual([name]);
  });
});

test("the check fails when a file names no commit at all", () => {
  for (const name of ["lockfile", "readme", "glossary", "skill"]) {
    expect(pinProblems({ ...read(), [name]: "no commit here\n" })).toEqual([`${name}: names no elenchus commit`]);
  }
});

// The lockfile's `resolution` line is the address pnpm downloads. Each test below changes that line alone.
describe("the check fails when the lockfile's tarball address alone changes", () => {
  const resolution = () => `    resolution: {tarball: ${tarballOf(pinned())}}`;
  const withResolution = (to) => {
    const texts = read();
    expect(texts.lockfile.split(resolution()).length - 1, "the lockfile holds the resolution line once").toBe(1);
    return { ...texts, lockfile: texts.lockfile.replace(resolution(), to) };
  };
  const address = (owner, commit) => `    resolution: {tarball: https://codeload.github.com/${owner}/tar.gz/${commit}}`;
  test.each([
    ["a shortened commit of another, with the owner's name in lower case", address("benicheni/elenchus", "fcf7e74")],
    ["a shortened commit of another, with the owner's name as it is", address("BeniCheni/elenchus", "fcf7e74")],
    ["another full commit, with the owner's name in lower case", address("benicheni/elenchus", OTHER)],
    ["another full commit, with the owner's name as it is", address("BeniCheni/elenchus", OTHER)],
    ["another full commit, with the repository's name in upper case", address("BeniCheni/ELENCHUS", OTHER)],
  ])("to %s", (_, line) => {
    const problems = pinProblems(withResolution(line));
    expect(filesNamed(problems)).toEqual(["lockfile"]);
    expect(problems.some((problem) => problem.includes("names "))).toBe(true);
    expect(problems.some((problem) => problem.includes("resolves to "))).toBe(true);
  });
  test.each([
    ["the pinned commit under the owner's name in lower case", () => address("benicheni/elenchus", pinned())],
    ["the pinned commit of another repository", () => address("BeniCheni/another", pinned())],
    ["the pinned commit from another host", () => `    resolution: {tarball: https://example.invalid/BeniCheni/elenchus/tar.gz/${pinned()}}`],
    ["the pinned commit with something after it", () => `    resolution: {tarball: ${tarballOf(pinned())}?x}`],
    ["the pinned commit beside a second field", () => `    resolution: {tarball: ${tarballOf(pinned())}, integrity: made-up}`],
    ["a registry entry", () => "    resolution: {integrity: made-up}"],
    ["nothing", () => "    engines: {node: '>=24'}"],
    ["two resolutions", () => `${resolution()}\n${resolution()}`],
  ])("to %s", (_, line) => {
    const problems = pinProblems(withResolution(line()));
    expect(filesNamed(problems)).toEqual(["lockfile"]);
    expect(problems.some((problem) => /resolves to |resolutions for elenchus/.test(problem))).toBe(true);
  });
  test("a resolution of another package is not taken for elenchus's", () => {
    const texts = withResolution("    engines: {node: '>=24'}");
    const moved = { ...texts, lockfile: `${texts.lockfile}\n  another@1.0.0:\n${resolution()}\n` };
    expect(pinProblems(moved)).toContain("lockfile: 0 resolutions for elenchus, not one");
  });
});

// What the lockfile installs is more than its `resolution` line. Each test below changes one line of it alone, and
// has to find the problem that names that line's field.
describe("the check fails when one field of the lockfile that decides what is installed changes alone", () => {
  const lines = (...parts) => parts.join("\n");
  const withLine = (from, to) => {
    const texts = read();
    expect(texts.lockfile.split(from).length - 1, `the lockfile holds this once: ${from}`).toBe(1);
    return { ...texts, lockfile: texts.lockfile.replace(from, () => to) };
  };
  const tarball = () => tarballOf(pinned());
  const version = () => `        version: ${tarball()}`;
  const specifier = () => `        specifier: ${specOf(pinned())}`;
  const packagesKey = () => `packages:\n\n  ajv@8.20.0:`;
  const entryAfter = (section) => new RegExp(`(${section}:\\n[^]*?\\n  )elenchus@${tarball().replaceAll(".", "\\.")}:`);
  const withEntry = (section, to) => {
    const texts = read();
    expect(entryAfter(section).test(texts.lockfile), `${section} holds the elenchus entry`).toBe(true);
    return { ...texts, lockfile: texts.lockfile.replace(entryAfter(section), (_, before) => `${before}${to}:`) };
  };
  const found = (texts, fragment) => {
    const problems = pinProblems(texts);
    expect(filesNamed(problems)).toEqual(["lockfile"]);
    expect(problems.filter((problem) => problem.includes(fragment)), `one of: ${problems.join(" | ")}`).not.toEqual([]);
  };
  test("each line these tests change is in the lockfile as pnpm wrote it", () => {
    for (const line of [version(), specifier(), "      elenchus:", "  .:", "    dependencies:\n      elenchus:", "      ajv: 8.20.0", "snapshots:", "lockfileVersion: '9.0'"]) {
      expect(read().lockfile.split(line).length - 1, line).toBe(1);
    }
  });
  test.each([
    ["a folder beside the pin", "link:../another"],
    ["another package under elenchus's name", "fast-deep-equal@3.1.3"],
    ["a version number", "0.0.0"],
    ["another commit's tarball", tarballOf(OTHER)],
    ["the pinned commit's tarball from another owner", `https://codeload.github.com/another/elenchus/tar.gz/${"PIN"}`],
    ["the pinned commit by Git", `git+https://github.com/BeniCheni/elenchus.git#${"PIN"}`],
    ["a made-up address", "https://example.invalid/elenchus.tgz"],
  ])("the importer's version, to %s", (_, to) => {
    found(withLine(version(), `        version: ${to.replace("PIN", pinned())}`), "the importer's elenchus version is ");
  });
  test.each([
    ["another owner's repository", `github:another/elenchus#${"PIN"}`],
    ["a version range", "^1.0.0"],
    ["a folder beside the pin", "link:../another"],
    ["a branch", "github:BeniCheni/elenchus#main"],
  ])("the importer's specifier, to %s", (_, to) => {
    found(withLine(specifier(), `        specifier: ${to.replace("PIN", pinned())}`), "the importer's elenchus specifier is ");
  });
  test("the importer's dependency under another name", () => {
    found(withLine("      elenchus:\n        specifier:", "      another:\n        specifier:"), "the importer depends on another, not on elenchus alone");
  });
  test("a second dependency of the importer", () => {
    found(withLine(version(), lines(version(), "      fast-uri:", "        specifier: 3.1.9", "        version: 3.1.9")), "the importer depends on elenchus, fast-uri, not on elenchus alone");
  });
  test("a second kind of dependency of the importer", () => {
    found(withLine(version(), lines(version(), "    devDependencies:", "      fast-uri:", "        specifier: 3.1.9", "        version: 3.1.9")), "the importer holds dependencies, devDependencies, not dependencies alone");
  });
  test("a third field beside the importer's specifier and version", () => {
    found(withLine(version(), lines(version(), "        resolution: {directory: ../another}")), "the importer's elenchus holds specifier, version, resolution");
  });
  test("a second importer", () => {
    found(withLine("\npackages:", lines("", "  ../another:", "    dependencies:", "      fast-uri:", "        specifier: 3.1.9", "        version: 3.1.9", "", "packages:")), "importers holds ., ../another, not the one importer .");
  });
  test.each(["packages", "snapshots"])("the key of elenchus in %s, to another owner's tarball", (section) => {
    found(withEntry(section, `elenchus@https://codeload.github.com/another/elenchus/tar.gz/${pinned()}`), `${section} holds elenchus@https://codeload.github.com/another/elenchus/`);
  });
  test.each(["packages", "snapshots"])("the key of elenchus in %s, to a made-up address", (section) => {
    found(withEntry(section, "elenchus@https://example.invalid/elenchus.tgz"), `${section} holds elenchus@https://example.invalid/elenchus.tgz for elenchus`);
  });
  test.each(["packages", "snapshots"])("the key of elenchus in %s, to another package's name", (section) => {
    found(withEntry(section, "another@1.0.0"), `${section} holds nothing for elenchus`);
  });
  test("a second elenchus entry in packages", () => {
    found(withLine(packagesKey(), lines("packages:", "", "  elenchus@1.0.0:", "    resolution: {integrity: sha512-made+up/0==}", "", "  ajv@8.20.0:")), "packages holds elenchus@1.0.0, elenchus@https://");
  });
  test("no snapshots at all", () => {
    const texts = read();
    found({ ...texts, lockfile: texts.lockfile.slice(0, texts.lockfile.indexOf("\nsnapshots:")) }, "snapshots holds no map for elenchus");
  });
  test.each([
    ["a tarball", "{tarball: https://example.invalid/ajv.tgz}"],
    ["a tarball beside its integrity", "{integrity: sha512-made+up/0==, tarball: https://example.invalid/ajv.tgz}"],
    ["a folder", "{directory: ../another}"],
    ["an integrity of another kind", "{integrity: sha1-made+up/0=}"],
  ])("the resolution of another package, to %s", (_, to) => {
    const texts = read();
    const line = texts.lockfile.split("\n").find((one) => one.startsWith("    resolution: {integrity: "));
    found(withLine(`  ajv@8.20.0:\n${line}`, `  ajv@8.20.0:\n    resolution: ${to}`), `ajv@8.20.0 resolves to ${to}, not to a registry entry`);
  });
  test("the resolution of elenchus written over two lines", () => {
    found(withLine(`    resolution: {tarball: ${tarball()}}`, lines("    resolution:", `      tarball: ${tarball()}`)), "lockfile: elenchus resolves to , not {tarball: ");
  });
  test.each([
    ["another package under the dependency's name", "      ajv: fast-deep-equal@3.1.3", "the snapshot elenchus@"],
    ["a folder", "      ajv: link:../another", "the snapshot elenchus@"],
    ["a version that is not in the lockfile", "      ajv: 8.20.1", "takes 8.20.1 for ajv, which is no snapshot of ajv"],
  ])("a dependency of elenchus's snapshot, to %s", (_, to, fragment) => {
    found(withLine("      ajv: 8.20.0", to), fragment);
  });
  test("a second kind of dependency in a snapshot", () => {
    found(withLine("      ajv: 8.20.0", lines("      ajv: 8.20.0", "    optionalDependencies:", "      fast-uri: 3.1.9")), "holds optionalDependencies, which this check does not read");
  });
  test("a package in packages that snapshots does not hold, and the other way round", () => {
    found(withLine(packagesKey(), lines("packages:", "", "  another@1.0.0:", "    resolution: {integrity: sha512-made+up/0==}", "", "  ajv@8.20.0:")), "packages holds another@1.0.0, which snapshots does not");
    const texts = read();
    found({ ...texts, lockfile: `${texts.lockfile}\n  another@1.0.0: {}\n` }, "snapshots holds another@1.0.0, which packages does not");
  });
  test.each([
    ["overrides", lines("overrides:", "  elenchus: link:../another", "")],
    ["patchedDependencies", lines("patchedDependencies:", "  elenchus:", "    hash: made-up", "    path: patches/elenchus.patch", "")],
    ["pnpmfileChecksum", lines("pnpmfileChecksum: sha256-made+up/0=", "")],
    ["packageExtensionsChecksum", lines("packageExtensionsChecksum: sha256-made+up/0=", "")],
  ])("a section named %s", (name, section) => {
    found(withLine("\nimporters:", `\n${section}\nimporters:`), `has a section ${name}, which this check does not read`);
  });
  test.each([
    ["a key written twice", (text) => text.replace("    hasBin: true", "    hasBin: true\n    hasBin: true")],
    ["a line indented by a tab", (text) => text.replace("    hasBin: true", "\thasBin: true")],
    ["a line indented by three spaces", (text) => text.replace("    hasBin: true", "   hasBin: true")],
    ["a second document", (text) => `${text}---\nimporters: {}\n`],
    ["a comment", (text) => text.replace("importers:", "# importers\nimporters:")],
    ["lines under a value", (text) => text.replace(`${version()}\n`, `${version()}\n          more: of it\n`)],
    ["the importers written on one line", (text) => text.replace("importers:\n", "importers: {.: {dependencies: {elenchus: {specifier: a, version: link:../another}}}}\nwas:\n")],
  ])("a line that is not written as pnpm writes it: %s", (_, change) => {
    const texts = read();
    const lockfile = change(texts.lockfile);
    expect(lockfile).not.toBe(texts.lockfile);
    const problems = pinProblems({ ...texts, lockfile });
    expect(filesNamed(problems)).toEqual(["lockfile"]);
    expect(problems.some((problem) => / is not one this check reads$|importers holds no map|has a section was/.test(problem)), problems.join(" | ")).toBe(true);
  });
});

// The packages elenchus runs on (RUNS_ON). A lockfile can name another version of one, with that version's own
// integrity, in every place that names it: it agrees with itself, pnpm installs it, and elenchus then checks a
// record with another package than the one that was reviewed. Each test below changes the lockfile that way, or
// adds or drops a package, and has to find exactly the problems written beside it.
describe("the check fails when the packages elenchus runs on are not the five, each as it was recorded", () => {
  const NAMES = Object.keys(RUNS_ON);
  const LEAVES = NAMES.filter((name) => name !== "ajv");
  const elenchusKey = () => `elenchus@${tarballOf(pinned())}`;
  // The integrity that the registry gives for ajv 8.17.1, and the one for left-pad 1.3.0: each of the right form, for another package.
  const AJV_8_17_1 = "sha512-B/gBuNg5SiMTrPkC+A2+cW0RszwxYmn6VYxB/inlBStS5nx6xHIt/ehKRhIMhqusl7a8LjQoZnjCs5vhwxOQ1g==";
  const LEFT_PAD = "sha512-XI5MPzVNApjAyhQzphX8BkmKsKUxD4LdyK24iZeQGinBN9yTQT3bFlCBy/aVx2HrNcqQGsdot8ghrjyrvMCoEA==";
  const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const lines = (...parts) => parts.join("\n");
  const problemsOf = (change) => {
    const texts = read();
    const lockfile = change(texts.lockfile);
    expect(lockfile).not.toBe(texts.lockfile);
    return pinProblems({ ...texts, lockfile }).sort();
  };
  const sorted = (...problems) => problems.sort();
  const noSuch = (section, key) => `lockfile: ${section} holds no ${key}, which elenchus runs on`;
  const notOne = (section, key) => `lockfile: ${section} holds ${key}, which is not one of the five packages elenchus runs on`;
  const needsNot = (key, got, wanted) => `lockfile: the snapshot ${key} needs ${got.join(", ") || "nothing"}, not ${wanted.join(", ") || "nothing"}`;
  // Who needs a package, and what that snapshot needs as the lockfile lists it.
  const neededBy = (name) => (name === "ajv" ? [elenchusKey(), ELENCHUS_NEEDS] : [keyOf("ajv"), RUNS_ON.ajv.needs]);
  // Another version of a package in the three places that name it: its two entries and the line of the snapshot that needs it.
  const atVersion = (name, to, integrity = RUNS_ON[name].integrity) => (text) =>
    text.replaceAll(keyOf(name), `${name}@${to}`).replace(`      ${name}: ${RUNS_ON[name].version}\n`, `      ${name}: ${to}\n`).replace(RUNS_ON[name].integrity, integrity);
  // A package's two entries, with every line under them, and the line of the snapshot that needs it.
  const entries = (name) => new RegExp(`\\n {2}${escaped(keyOf(name))}:(?: \\{\\})?\\n(?: {4,}[^\\n]*\\n)*`, "g");
  const without = (name) => (text) => text.replace(entries(name), "").replace(`      ${name}: ${RUNS_ON[name].version}\n`, "");
  // A sixth package with entries of its own, which `under` takes as a dependency.
  const added = (under) => (text) =>
    text
      .replace(under, (line) => `${line}\n      left-pad: 1.3.0`)
      .replace("\nsnapshots:", `\n  left-pad@1.3.0:\n    resolution: {integrity: ${LEFT_PAD}}\n\nsnapshots:`)
      .concat("\n  left-pad@1.3.0: {}\n");

  test("the lockfile as pnpm wrote it names each of the five in three places: its two entries and the snapshot that needs it", () => {
    const { lockfile } = read();
    for (const name of NAMES) {
      expect(lockfile.split(`  ${keyOf(name)}:`).length - 1, name).toBe(2);
      expect(lockfile.split(`      ${name}: ${RUNS_ON[name].version}\n`).length - 1, name).toBe(1);
      expect(lockfile.split(`  ${keyOf(name)}:\n    resolution: {integrity: ${RUNS_ON[name].integrity}}\n`).length - 1, name).toBe(1);
      expect(lockfile.match(entries(name))?.length, name).toBe(2);
    }
    expect(without("fast-uri")(lockfile)).not.toContain("fast-uri");
  });

  test("ajv at 8.17.1 in all three places, with that version's own integrity", () => {
    expect(problemsOf(atVersion("ajv", "8.17.1", AJV_8_17_1))).toEqual(
      sorted(noSuch("packages", "ajv@8.20.0"), notOne("packages", "ajv@8.17.1"), noSuch("snapshots", "ajv@8.20.0"), notOne("snapshots", "ajv@8.17.1"), needsNot(elenchusKey(), ["ajv@8.17.1"], ["ajv@8.20.0"])),
    );
  });
  test.each(NAMES)("%s at another version in all three places, with the integrity as it was", (name) => {
    const [key, needs] = neededBy(name);
    expect(problemsOf(atVersion(name, "9.9.9"))).toEqual(
      sorted(
        noSuch("packages", keyOf(name)),
        notOne("packages", `${name}@9.9.9`),
        noSuch("snapshots", keyOf(name)),
        notOne("snapshots", `${name}@9.9.9`),
        needsNot(key, needs.map((one) => (one === name ? `${name}@9.9.9` : keyOf(one))), needs.map(keyOf)),
      ),
    );
  });
  test.each(NAMES)("the integrity of %s alone, to another of the right form", (name) => {
    expect(problemsOf((text) => text.replace(RUNS_ON[name].integrity, AJV_8_17_1))).toEqual([
      `lockfile: ${keyOf(name)} resolves to {integrity: ${AJV_8_17_1}}, not to the integrity recorded for it, ${RUNS_ON[name].integrity}`,
    ]);
  });

  test("a sixth package under elenchus's snapshot, with entries of its own", () => {
    expect(problemsOf(added("      ajv: 8.20.0"))).toEqual(
      sorted(notOne("packages", "left-pad@1.3.0"), notOne("snapshots", "left-pad@1.3.0"), needsNot(elenchusKey(), ["ajv@8.20.0", "left-pad@1.3.0"], ["ajv@8.20.0"])),
    );
  });
  test("a sixth package under ajv's snapshot, with entries of its own", () => {
    expect(problemsOf(added("      require-from-string: 2.0.2"))).toEqual(
      sorted(notOne("packages", "left-pad@1.3.0"), notOne("snapshots", "left-pad@1.3.0"), needsNot(keyOf("ajv"), [...RUNS_ON.ajv.needs.map(keyOf), "left-pad@1.3.0"], RUNS_ON.ajv.needs.map(keyOf))),
    );
  });
  test("a sixth package that nothing needs, with entries of its own", () => {
    const alone = (text) => text.replace("\nsnapshots:", `\n  left-pad@1.3.0:\n    resolution: {integrity: ${LEFT_PAD}}\n\nsnapshots:`).concat("\n  left-pad@1.3.0: {}\n");
    expect(problemsOf(alone)).toEqual(sorted(notOne("packages", "left-pad@1.3.0"), notOne("snapshots", "left-pad@1.3.0")));
  });

  test("ajv taken away from elenchus's snapshot, with its entries left", () => {
    expect(problemsOf((text) => text.replace("      ajv: 8.20.0\n", ""))).toEqual([needsNot(elenchusKey(), [], ["ajv@8.20.0"])]);
  });
  test("elenchus's snapshot written as one that needs nothing", () => {
    expect(problemsOf((text) => text.replace(`  ${elenchusKey()}:\n    dependencies:\n      ajv: 8.20.0\n`, `  ${elenchusKey()}: {}\n`))).toEqual([needsNot(elenchusKey(), [], ["ajv@8.20.0"])]);
  });
  test.each(LEAVES)("%s taken away from ajv's snapshot, with its entries left", (name) => {
    const left = RUNS_ON.ajv.needs.filter((one) => one !== name).map(keyOf);
    expect(problemsOf((text) => text.replace(`      ${name}: ${RUNS_ON[name].version}\n`, ""))).toEqual([needsNot(keyOf("ajv"), left, RUNS_ON.ajv.needs.map(keyOf))]);
  });
  test.each(NAMES)("%s dropped from all three places", (name) => {
    const [key, needs] = neededBy(name);
    expect(problemsOf(without(name))).toEqual(
      sorted(noSuch("packages", keyOf(name)), noSuch("snapshots", keyOf(name)), needsNot(key, needs.filter((one) => one !== name).map(keyOf), needs.map(keyOf))),
    );
  });
  test("one of the four that ajv needs, needed by elenchus as well", () => {
    expect(problemsOf((text) => text.replace("      ajv: 8.20.0\n", "      ajv: 8.20.0\n      fast-uri: 3.1.9\n"))).toEqual([needsNot(elenchusKey(), ["ajv@8.20.0", "fast-uri@3.1.9"], ["ajv@8.20.0"])]);
  });
  test("one of the four that needs another of them", () => {
    expect(problemsOf((text) => text.replace("  fast-uri@3.1.9: {}\n", lines("  fast-uri@3.1.9:", "    dependencies:", "      fast-deep-equal: 3.1.3", "")))).toEqual([needsNot("fast-uri@3.1.9", ["fast-deep-equal@3.1.3"], [])]);
  });
  // The older rule, that a snapshot's dependency is a snapshot under that dependency's own name, finds this beside the new one.
  test("another package under ajv's name in elenchus's snapshot is named twice: as no snapshot of ajv, and as not what elenchus needs", () => {
    expect(problemsOf((text) => text.replace("      ajv: 8.20.0\n", "      ajv: fast-deep-equal@3.1.3\n"))).toEqual(
      sorted(`lockfile: the snapshot ${elenchusKey()} takes fast-deep-equal@3.1.3 for ajv, which is no snapshot of ajv`, needsNot(elenchusKey(), ["ajv@fast-deep-equal@3.1.3"], ["ajv@8.20.0"])),
    );
  });
  test("the list holds the five packages and versions that the spec's Dependencies section names", () => {
    expect(NAMES.map((name) => `${name} ${RUNS_ON[name].version}`).sort()).toEqual(["ajv 8.20.0", "fast-deep-equal 3.1.3", "fast-uri 3.1.9", "json-schema-traverse 1.0.0", "require-from-string 2.0.2"]);
    for (const name of NAMES) expect(`{integrity: ${RUNS_ON[name].integrity}}`, name).toMatch(REGISTRY_ENTRY);
  });
});

describe("the check fails when the manifest installs something beside elenchus", () => {
  const withManifest = (change) => {
    const texts = read();
    const manifest = JSON.parse(texts.manifest);
    change(manifest);
    return { ...texts, manifest: JSON.stringify(manifest, null, 2) };
  };
  test.each([
    ["a second dependency", (manifest) => { manifest.dependencies.another = "1.0.0"; }, "manifest: depends on elenchus, another, not on elenchus alone"],
    ["a development dependency", (manifest) => { manifest.devDependencies = { another: "1.0.0" }; }, "manifest: has a field devDependencies, which this check does not read"],
    ["an optional dependency", (manifest) => { manifest.optionalDependencies = { another: "1.0.0" }; }, "manifest: has a field optionalDependencies, which this check does not read"],
    ["an override under pnpm", (manifest) => { manifest.pnpm.overrides = { elenchus: "link:../another" }; }, "manifest: has a field pnpm.overrides, which this check does not read"],
    ["a patch under pnpm", (manifest) => { manifest.pnpm.patchedDependencies = { elenchus: "patches/elenchus.patch" }; }, "manifest: has a field pnpm.patchedDependencies, which this check does not read"],
    ["an override as npm writes it", (manifest) => { manifest.overrides = { elenchus: "npm:another@1.0.0" }; }, "manifest: has a field overrides, which this check does not read"],
    ["an override as Yarn writes it", (manifest) => { manifest.resolutions = { elenchus: "npm:another@1.0.0" }; }, "manifest: has a field resolutions, which this check does not read"],
    ["a script that an install runs", (manifest) => { manifest.scripts = { postinstall: "node another.mjs" }; }, "manifest: has a field scripts, which this check does not read"],
    ["a second package that may run its build", (manifest) => { manifest.pnpm.onlyBuiltDependencies.push("another"); }, 'manifest: lets ["elenchus","another"] build, not elenchus alone'],
    ["no pnpm field", (manifest) => { delete manifest.pnpm; }, "manifest: has no pnpm field that lets elenchus build"],
  ])("%s", (_, change, problem) => {
    expect(pinProblems(withManifest(change))).toEqual([problem]);
  });
  test("the manifest written out again and changed in nothing passes", () => {
    expect(pinProblems(withManifest(() => {}))).toEqual([]);
  });
});

test("the pin's folder holds no file that changes what pnpm installs from the manifest", () => {
  expect(installFiles(readdirSync(join(root, "tools/elenchus")))).toEqual([]);
  expect(installFiles(["package.json", "pnpm-lock.yaml", "README.md", "node_modules"])).toEqual([]);
  const names = [".npmrc", ".pnpmfile.cjs", ".pnpmfile.mjs", "pnpm-workspace.yaml", "patches", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock"];
  for (const name of names) expect(installFiles(["package.json", name])).toEqual([`tools/elenchus holds ${name}, which changes what pnpm installs`]);
});

describe("the check fails when the README states a commit that is not the full pinned one", () => {
  const added = (line) => {
    const texts = read();
    return { ...texts, readme: `${texts.readme}\n${line}\n` };
  };
  test("the pinned commit's start, at every length from four digits to 39", () => {
    for (let length = 4; length < 40; length += 1) {
      const short = pinned().slice(0, length);
      expect(pinProblems(added(`Pinned elenchus commit: ${short}`)), `${length} digits`).toEqual([`readme: names ${short}, not ${pinned()}`]);
      expect(pinProblems(added(`Pinned at ${short}.`)), `${length} digits, with no word before it`).toEqual([`readme: names ${short}, not ${pinned()}`]);
    }
  });
  test.each([
    ["six digits of another commit", "Pinned elenchus commit: fcf7e7", "fcf7e7"],
    ["four digits of another commit, in backticks", "The commit `0a1b` is pinned.", "0a1b"],
    ["one digit", "commit=7", "7"],
    ["seven digits of another commit with no word before them", "Pinned at fcf7e74.", "fcf7e74"],
    ["41 digits", `Pinned at ${OTHER}0.`, `${OTHER}0`],
    ["a link to another commit under the owner's name in lower case", "See https://github.com/benicheni/elenchus/commit/v1 for it.", "v1"],
    // A commit can be of letters alone, and Git reads one in either case.
    ["another commit of letters only", `Pinned at ${LETTERS}.`, LETTERS],
    ["another commit of letters only, in upper case", `Pinned at ${LETTERS.toUpperCase()}.`, LETTERS.toUpperCase()],
    ["another commit of letters only, after the word commit", `Pinned elenchus commit: ${LETTERS}`, LETTERS],
    ["seven letters of another commit", "Pinned at abcdefa.", "abcdefa"],
    ["seven letters of another commit, in upper case", "Pinned at ABCDEFA.", "ABCDEFA"],
    ["six letters of another commit after the word commit", "Pinned elenchus commit: abcdef", "abcdef"],
    ["another commit with numerals, in upper case", `Pinned at ${OTHER.toUpperCase()}.`, OTHER.toUpperCase()],
    ["seven digits of another commit, in upper case", "Pinned at FCF7E74.", "FCF7E74"],
    ["six digits of another commit with no word before them", "The pin is fcf7e7.", "fcf7e7"],
    ["four digits of another commit with no word before them, in upper case", "The pin is 0A1B.", "0A1B"],
    ["six digits of another commit, two words after the word commit", "The commit SHA is fcf7e7.", "fcf7e7"],
    ["six numerals of another commit, one word after the word commit", "The commit is 012345.", "012345"],
    ["six numerals of another commit after the words commit SHA", "commit SHA 012345", "012345"],
    ["four numerals of another commit after the words commit hash", "Its commit hash: 0123", "0123"],
  ])("%s", (_, line, named) => {
    expect(pinProblems(added(line))).toEqual([`readme: names ${named}, not ${pinned()}`]);
  });
  test("the pinned commit in upper case, and its start in upper case at every length from four digits to 39", () => {
    const upper = pinned().toUpperCase();
    expect(upper).not.toBe(pinned());
    expect(pinProblems(added(`Pinned at ${upper}.`))).toEqual([`readme: names ${upper}, not ${pinned()}`]);
    for (let length = 4; length < 40; length += 1) {
      expect(pinProblems(added(`Pinned at ${upper.slice(0, length)}.`)), `${length} digits`).toEqual([`readme: names ${upper.slice(0, length)}, not ${pinned()}`]);
    }
  });
  test("the start of a pinned commit that begins with letters is found in either case", () => {
    // The pin as it is begins with a letter and a numeral, which another rule finds, so this one is tried on another pin.
    const texts = Object.fromEntries(Object.keys(FILES).map((name) => [name, changed(name, LETTERS)[name]]));
    expect(pinProblems(texts)).toEqual([]);
    for (const short of ["abcd", "ABCD", "Abcdef"]) {
      expect(pinProblems({ ...texts, readme: `${texts.readme}\nPinned at ${short}.\n` }), short).toEqual([`readme: names ${short}, not ${LETTERS}`]);
    }
  });
  test("numbers and words that are no commit pass: a version, a count, a year, a word of hex letters", () => {
    expect(pinProblems(added("Made with pnpm 10.28.2 in 2026, on 123456 lines; a decade of 40 digits, added and faced. A commit is 40 digits; the commit added 12 lines."))).toEqual([]);
  });
  test("the full pinned commit, stated again, passes", () => {
    expect(pinProblems(added(`Pinned elenchus commit: ${pinned()}`))).toEqual([]);
  });
});

describe("the check fails when the commit is one digit short or one digit long", () => {
  const everywhere = (to) => Object.fromEntries(Object.keys(FILES).map((name) => [name, changed(name, to)[name]]));
  test.each([
    ["39 digits", () => pinned().slice(0, 39)],
    ["41 digits", () => `${pinned()}0`],
  ])("%s in all five files at once: the manifest is refused", (_, make) => {
    expect(pinProblems(everywhere(make()))).toEqual([`manifest: ${make()} is not a full 40-digit SHA`]);
  });
  test.each(["lockfile", "readme", "glossary", "skill"].flatMap((name) => [[name, 39], [name, 41]]))("in the %s alone, %d digits", (name, length) => {
    const to = length === 39 ? pinned().slice(0, 39) : `${pinned()}0`;
    expect(filesNamed(pinProblems(changed(name, to)))).toEqual([name]);
  });
  test("the commit in upper case in the manifest is refused", () => {
    expect(pinProblems(changed("manifest", pinned().toUpperCase()))).toEqual([`manifest: ${pinned().toUpperCase()} is not a full 40-digit SHA`]);
  });
});

// An address of the elenchus repository names a ref in more forms than the five files use. Each is the full pinned
// commit or a problem, in every one of the five files.
describe("the check fails when an address of elenchus names another ref, whatever its form", () => {
  const withAddress = (name, address) => {
    const texts = read();
    // The manifest stays JSON, and the lockfile stays as pnpm writes one: the address goes in a field that neither rule reads.
    if (name === "manifest") return { ...texts, manifest: JSON.stringify({ ...JSON.parse(texts.manifest), description: address }) };
    if (name === "lockfile") return { ...texts, lockfile: texts.lockfile.replace("    hasBin: true\n", () => `    hasBin: true\n    homepage: ${address}\n`) };
    return { ...texts, [name]: `${texts[name]}\n${address}\n` };
  };
  const FORMS = [
    ["a raw view", (ref) => `https://github.com/BeniCheni/elenchus/raw/${ref}/GLOSSARY.md`],
    ["a raw file from the other host", (ref) => `https://raw.githubusercontent.com/BeniCheni/elenchus/${ref}/GLOSSARY.md`],
    ["an archive", (ref) => `https://github.com/BeniCheni/elenchus/archive/${ref}.tar.gz`],
    ["a blame view", (ref) => `https://github.com/BeniCheni/elenchus/blame/${ref}/GLOSSARY.md`],
    ["a history", (ref) => `https://github.com/BeniCheni/elenchus/commits/${ref}`],
    ["a tarball from the API", (ref) => `https://api.github.com/repos/BeniCheni/elenchus/tarball/${ref}`],
    ["a Git address with .git", (ref) => `git+https://github.com/BeniCheni/elenchus.git#${ref}`],
    ["an at sign", (ref) => `BeniCheni/elenchus@${ref}`],
    ["a commit of a pull request", (ref) => `https://github.com/BeniCheni/elenchus/pull/18/commits/${ref}`],
    ["a blob with two slashes between the owner's name and the repository's", (ref) => `https://github.com/BeniCheni//elenchus/blob/${ref}/GLOSSARY.md`],
    // A dot part between the two names, which a browser resolves before it asks.
    ["a blob with /./ between the two names", (ref) => `https://github.com/BeniCheni/./elenchus/blob/${ref}/GLOSSARY.md`],
    ["a tree with /%2e/ between the two names", (ref) => `https://github.com/BeniCheni/%2e/elenchus/tree/${ref}`],
    ["a tree with /%2E/ between the two names", (ref) => `https://github.com/BeniCheni/%2E/elenchus/tree/${ref}`],
    ["a tree with /././ between the two names", (ref) => `https://github.com/BeniCheni/././elenchus/tree/${ref}`],
    ["a raw file from the other host with //.// between the two names", (ref) => `https://raw.githubusercontent.com/BeniCheni//.//elenchus/${ref}/GLOSSARY.md`],
    ["a tarball from the API with /./ between the two names", (ref) => `https://api.github.com/repos/BeniCheni/./elenchus/tarball/${ref}`],
    ["a dependency with /./ between the two names", (ref) => `github:BeniCheni/./elenchus#${ref}`],
  ];
  test.each(FORMS.flatMap(([what, form]) => Object.keys(FILES).map((name) => [what, name, form])))("%s, in the %s", (_, name, form) => {
    for (const ref of [OTHER, LETTERS, pinned().toUpperCase(), pinned().slice(0, 12), "main"]) {
      const problems = pinProblems(withAddress(name, form(ref)));
      expect(filesNamed(problems), ref).toEqual([name]);
      expect(problems.every((problem) => problem.startsWith(`${name}: names `) && problem.includes(ref) && problem.endsWith(`, not ${pinned()}`)), problems.join(" | ")).toBe(true);
    }
    expect(pinProblems(withAddress(name, form(pinned()))), "the pinned commit in that form").toEqual([]);
  });
  test.each(Object.keys(FILES))("an address that names no ref passes, in the %s", (name) => {
    for (const address of ["https://github.com/BeniCheni/elenchus", "https://github.com/BeniCheni/elenchus.", "ssh://github.com/BeniCheni/elenchus.git", "https://github.com/BeniCheni/elenchus/issues/20", "https://github.com/BeniCheni/elenchus/pull/18"]) {
      expect(pinProblems(withAddress(name, address)), address).toEqual([]);
    }
  });
  test.each(Object.keys(FILES))("an address that goes on without the pinned commit is a problem, in the %s", (name) => {
    for (const rest of ["/releases/latest", "/issues/20/files", "-fork/blob/main/GLOSSARY.md"]) {
      expect(pinProblems(withAddress(name, `https://github.com/BeniCheni/elenchus${rest}`)), rest).toEqual([`${name}: names ${rest}, not ${pinned()}`]);
    }
  });

  // Another ref where the form holds its ref, and the pinned commit somewhere else in the address: in a query, in
  // the file's path, or beside the other ref in a form this check does not know. [what, the address, what it names].
  const SITE = "https://github.com/BeniCheni/elenchus";
  const API = "https://api.github.com/repos/BeniCheni/elenchus";
  const RAW = "https://raw.githubusercontent.com/BeniCheni/elenchus";
  const ELSEWHERE = [
    ["a tarball of main from the API, the pinned commit in its query", (pin) => `${API}/tarball/main?x=${pin}`, () => "main"],
    ["a file of main from the API, the pinned commit in another part of its query", (pin) => `${API}/contents/a.md?ref=main&x=${pin}`, (pin) => `/contents/a.md?ref=main&x=${pin}`],
    ["an archive of main, the pinned commit in its query", (pin) => `${SITE}/archive/main.tar.gz?x=${pin}`, () => "main"],
    ["a raw file of main from the other host, in a folder named as the pinned commit", (pin) => `${RAW}/main/${pin}/a.md`, () => "main"],
    ["a raw file of main from the other host, the pinned commit in its query", (pin) => `${RAW}/main/a.md?x=${pin}`, () => "main"],
    ["a comparison of main with the pinned commit", (pin) => `${SITE}/compare/main...${pin}`, (pin) => `/compare/main...${pin}`],
    ["a comparison of the pinned commit with main", (pin) => `${SITE}/compare/${pin}...main`, (pin) => `/compare/${pin}...main`],
    ["a history of main, after the pinned commit", (pin) => `${SITE}/commits/main?after=${pin}`, () => "main"],
    ["a blob of main, the pinned commit in its query", (pin) => `${SITE}/blob/main/GLOSSARY.md?x=${pin}`, () => "main"],
    ["a blob of main, the pinned commit as its fragment", (pin) => `${SITE}/blob/main/GLOSSARY.md#${pin}`, () => "main"],
    ["a tree of main, in a folder named as the pinned commit", (pin) => `${SITE}/tree/main/${pin}`, () => "main"],
    ["a dependency on main, the pinned commit in a query after it", (pin) => `github:BeniCheni/elenchus#main?x=${pin}`, (pin) => `#main?x=${pin}`],
    ["another repository whose name starts the same, at the pinned commit", (pin) => `${SITE}-fork/blob/${pin}/GLOSSARY.md`, (pin) => `-fork/blob/${pin}/GLOSSARY.md`],
    ["a file from the API with the pinned commit as its ref, a form this check does not read", (pin) => `${API}/contents/a.md?ref=${pin}`, (pin) => `/contents/a.md?ref=${pin}`],
    // The pinned commit where the form holds its ref, with more after it than the form allows: the commit before it,
    // a path after an archive's name, and the other host with no file. Each is a form this check does not know.
    ["a tree at the commit before the pinned one", (pin) => `${SITE}/tree/${pin}~1`, (pin) => `/tree/${pin}~1`],
    ["a tarball from the API at the commit before the pinned one", (pin) => `${API}/tarball/${pin}~1`, (pin) => `/tarball/${pin}~1`],
    ["an archive of the pinned commit with a path after it", (pin) => `${SITE}/archive/${pin}.zip/main`, (pin) => `/archive/${pin}.zip/main`],
    ["a commit of a pull request, the one before the pinned one", (pin) => `${SITE}/pull/18/commits/${pin}~1`, (pin) => `/pull/18/commits/${pin}~1`],
    ["the other host at the pinned commit with no file", (pin) => `${RAW}/${pin}`, (pin) => `/${pin}`],
    // The pinned commit where the form holds its ref, in a path that a browser resolves to another before it asks:
    // each is asked for as an address of main, or of the folder above the commit.
    ["a blob at the pinned commit, then up and into main", (pin) => `${SITE}/blob/${pin}/../main/GLOSSARY.md`, (pin) => `/blob/${pin}/../main/GLOSSARY.md`],
    ["a tree at the pinned commit, then up and into main", (pin) => `${SITE}/tree/${pin}/../main`, (pin) => `/tree/${pin}/../main`],
    ["a blob at the pinned commit, then up as %2e%2e and into main", (pin) => `${SITE}/blob/${pin}/%2e%2e/main/GLOSSARY.md`, (pin) => `/blob/${pin}/%2e%2e/main/GLOSSARY.md`],
    ["a raw file from the other host at the pinned commit, then up and into main", (pin) => `${RAW}/${pin}/../main/a.md`, (pin) => `/${pin}/../main/a.md`],
    ["a tarball at the pinned commit, then up and into main", (pin) => `https://codeload.github.com/BeniCheni/elenchus/tar.gz/${pin}/../main`, (pin) => `/tar.gz/${pin}/../main`],
    ["a commit at the pinned commit, then up twice and into a blob of main", (pin) => `${SITE}/commit/${pin}/../../blob/main/a.md`, (pin) => `/commit/${pin}/../../blob/main/a.md`],
    ["a tree at the pinned commit, then up, at the end of the address", (pin) => `${SITE}/tree/${pin}/..`, (pin) => `/tree/${pin}/..`],
  ];
  test.each(ELSEWHERE.flatMap(([what, address, names]) => Object.keys(FILES).map((name) => [what, name, address, names])))("%s, in the %s", (_, name, address, names) => {
    expect(pinProblems(withAddress(name, address(pinned())))).toEqual([`${name}: names ${names(pinned())}, not ${pinned()}`]);
  });
  // The pinned commit where the form holds its ref, and past a character at which this reading of the address
  // stops, a `.` or `..` part or an `&`: a browser reads on, and asks for main's file. Each is named up to that part.
  const STOPS = [["a comma", ","], ["a quote", "'"], ["a closing square bracket", "]"], ["a closing parenthesis", ")"], ["a closing brace", "}"], ["a backtick", "`"], ["a less-than sign", "<"], ["a greater-than sign", ">"]];
  const PAST_THE_STOP = [
    ...STOPS.map(([what, stop]) => [`a blob at the pinned commit, a folder with ${what} in its name, then up twice and into main`, (pin) => `${SITE}/blob/${pin}/a${stop}b/../../main/GLOSSARY.md`, (pin) => `/blob/${pin}/a${stop}b/..`]),
    ["a blob at the pinned commit with a comma right after it, then up and into main", (pin) => `${SITE}/blob/${pin},x/../main/GLOSSARY.md`, (pin) => `/blob/${pin},x/..`],
    ["a blob at the pinned commit, a folder with a comma in its name, then up twice as %2e%2e and into main", (pin) => `${SITE}/blob/${pin}/a,b/%2e%2e/%2E%2E/main/GLOSSARY.md`, (pin) => `/blob/${pin}/a,b/%2e%2e`],
    ["a raw file from the other host at the pinned commit, a folder with a comma in its name, then up twice and into main", (pin) => `${RAW}/${pin}/a,b/../../main/a.md`, (pin) => `/${pin}/a,b/..`],
    ["a tree at the pinned commit with a comma right after it, then up, at the end of the address", (pin) => `${SITE}/tree/${pin},x/..`, (pin) => `/tree/${pin},x/..`],
    ["a tree at the pinned commit with a comma right after it, then a dot part and a query", (pin) => `${SITE}/tree/${pin},x/.?y`, (pin) => `/tree/${pin},x/.`],
    ["a blob at the pinned commit, then two dots as &#46;&#46; and into main", (pin) => `${SITE}/blob/${pin}/&#46;&#46;/main/GLOSSARY.md`, (pin) => `/blob/${pin}/&`],
    ["a blob at the pinned commit, then two dots as &period;&period; and into main", (pin) => `${SITE}/blob/${pin}/&period;&period;/main/GLOSSARY.md`, (pin) => `/blob/${pin}/&period;&period;/main/GLOSSARY.md`],
    ["a blob at the pinned commit, a folder with a comma in its name, then up twice with each slash as &#47; and into main", (pin) => `${SITE}/blob/${pin}/a,b&#47;..&#47;..&#47;main/GLOSSARY.md`, (pin) => `/blob/${pin}/a,b&`],
  ];
  test.each(PAST_THE_STOP.flatMap(([what, address, names]) => Object.keys(FILES).map((name) => [what, name, address, names])))("%s, in the %s", (_, name, address, names) => {
    expect(pinProblems(withAddress(name, address(pinned())))).toEqual([`${name}: names ${names(pinned())}, not ${pinned()}`]);
  });
  // The manifest is JSON, where a backslash is written twice, so this one is tried in the other four.
  test.each(["lockfile", "readme", "glossary", "skill"])("a blob at the pinned commit, a folder with a comma in its name, then up twice with backslashes and into main, in the %s", (name) => {
    expect(pinProblems(withAddress(name, `${SITE}/blob/${pinned()}/a,b\\..\\..\\main\\GLOSSARY.md`))).toEqual([`${name}: names /blob/${pinned()}/a,b\\.., not ${pinned()}`]);
  });
  test.each(Object.keys(FILES))("what follows an address at the pinned commit past such a character is no problem without a dot part or an & in the path, in the %s", (name) => {
    for (const rest of [`/blob/${pinned()}/a,b/c.md`, `/blob/${pinned()}/GLOSSARY.md),`, `/tree/${pinned()}/a,x/.c/..d/...`, `/tree/${pinned()}/a'/a..b/c.`, `/blob/${pinned()}/a.md?x=1,2&y=3`, `/blob/${pinned()}/a.md,?x&y`, `/blob/${pinned()}/a.md]#&x`]) {
      expect(pinProblems(withAddress(name, `${SITE}${rest}`)), rest).toEqual([]);
    }
  });
  test.each(Object.keys(FILES))("a query or a fragment after an address at the pinned commit is not read, in the %s", (name) => {
    for (const rest of [`/blob/${pinned()}/GLOSSARY.md#seat-record`, `/blob/${pinned()}/GLOSSARY.md?plain=1`, `/tree/${pinned()}?x=main`, `/tree/${pinned()}?x=/../main`, `/archive/${pinned()}.zip`, "?tab=readme-ov-file"]) {
      expect(pinProblems(withAddress(name, `${SITE}${rest}`)), rest).toEqual([]);
    }
    expect(pinProblems(withAddress(name, `${API}/zipball/${pinned()}`))).toEqual([]);
    expect(pinProblems(withAddress(name, `${RAW}/${pinned()}/schema/seat-record-1.2.json?x=main`))).toEqual([]);
  });
  test.each(Object.keys(FILES))("a host written in capitals is read as that host, in the %s", (name) => {
    const raw = (ref) => `https://RAW.GITHUBUSERCONTENT.COM/BeniCheni/elenchus/${ref}/GLOSSARY.md`;
    expect(pinProblems(withAddress(name, raw(pinned())))).toEqual([]);
    expect(pinProblems(withAddress(name, raw("main")))).toEqual([`${name}: names main, not ${pinned()}`]);
  });

  // In an HTML link a browser reads the whole value of `href` or `src` and drops every tab and line break in it.
  // An HTML link can be written in each of the five files, but a tab or a line break inside its address cannot be in
  // two of them: the manifest is JSON, which writes each as a backslash and a letter, and a line break ends a line of
  // the lockfile. So the manifest has none of these, and the lockfile has the tab alone.
  const GAPS = { lockfile: ["\t"], readme: ["\t", "\n", "\r\n"], glossary: ["\t", "\n", "\r\n"], skill: ["\t", "\n", "\r\n"] };
  // The tags that can hold an address in a file: the manifest writes a double quote with a backslash, so it has the
  // single-quoted one alone, and a value cannot hold the quote it is written in.
  const tags = (name, address) => [
    ...(name === "manifest" || address.includes('"') ? [] : [`<a href="${address}">x</a>`, `<img src="${address}">`, `<a HREF = "${address}">x</a>`]),
    ...(address.includes("'") ? [] : [`<a href='${address}'>x</a>`]),
  ];
  // [where the tab or the line break is, the address, what it names, and what the text names as it is written, where
  // it names anything: there the address stops at the tab or the line break]. Each opens main in a browser.
  const GAPPED = [
    ["before a .. part", (pin, gap) => `${SITE}/blob/${pin}/${gap}../main/GLOSSARY.md`, (pin) => `/blob/${pin}/../main/GLOSSARY.md`],
    ["inside a dot written as %2e", (pin, gap) => `${SITE}/blob/${pin}/%2${gap}e%2e/main/GLOSSARY.md`, (pin) => `/blob/${pin}/%2e%2e/main/GLOSSARY.md`],
    ["right after the commit", (pin, gap) => `${SITE}/blob/${pin}${gap}/../main/GLOSSARY.md`, (pin) => `/blob/${pin}/../main/GLOSSARY.md`],
    ["between two plain dots", (pin, gap) => `${SITE}/blob/${pin}/.${gap}./main/GLOSSARY.md`, (pin) => `/blob/${pin}/../main/GLOSSARY.md`, (pin) => `/blob/${pin}/.`],
    ["in the repository's name", (pin, gap) => `https://github.com/BeniCheni/elen${gap}chus/tree/main`, () => "main"],
    ["right after the repository's name", (pin, gap) => `${SITE}${gap}/tree/main`, () => "main"],
    ["in the owner's name", (pin, gap) => `https://github.com/Beni${gap}Cheni/elenchus/tree/main`, () => "main"],
    ["between the two names", (pin, gap) => `https://github.com/BeniCheni/${gap}elenchus/blob/main/GLOSSARY.md`, () => "main"],
    ["in the word before the ref", (pin, gap) => `${SITE}/tr${gap}ee/main`, () => "main", () => "/tr"],
    ["in the ref", (pin, gap) => `${SITE}/tree/ma${gap}in`, () => "main", () => "ma"],
  ];
  test.each(GAPPED.flatMap(([what, address, names, written]) => Object.keys(GAPS).map((name) => [what, name, address, names, written])))("an HTML link with a tab or a line break %s, in the %s", (_, name, address, names, written) => {
    const named = [...(written ? [written(pinned())] : []), names(pinned())];
    for (const gap of GAPS[name]) {
      for (const tag of tags(name, address(pinned(), gap))) {
        expect(pinProblems(withAddress(name, tag)), JSON.stringify(tag)).toEqual(named.map((ref) => `${name}: names ${ref}, not ${pinned()}`));
      }
    }
  });
  test.each(Object.keys(GAPS))("an HTML link at the pinned commit with a tab or a line break that changes nothing passes, where the text as written names the commit or nothing, in the %s", (name) => {
    for (const gap of GAPS[name]) {
      for (const address of [`${SITE}/blob/${pinned()}/GLOSS${gap}ARY.md`, `https://github.com/BeniCheni/elen${gap}chus/tree/${pinned()}`, `${gap} ${SITE}/tree/${pinned()}${gap}`]) {
        for (const tag of tags(name, address)) expect(pinProblems(withAddress(name, tag)), JSON.stringify(tag)).toEqual([]);
      }
      // As it is written, this one stops at the tab or the line break, in a form this check does not know: a problem, as
      // it was before #109's F27, though a browser opens the pinned commit.
      for (const tag of tags(name, `${SITE}/tr${gap}ee/${pinned()}`)) expect(pinProblems(withAddress(name, tag)), JSON.stringify(tag)).toEqual([`${name}: names /tr, not ${pinned()}`]);
    }
  });
  test.each(Object.keys(FILES))("an HTML link at the pinned commit is read to its value's end by itself, and the text after it as it is written, in the %s", (name) => {
    for (const address of [`${SITE}/blob/${pinned()}/a b,c.md`, `${SITE}/blob/${pinned()}/GLOSSARY.md?x=a,b/../c`, `github:BeniCheni/elenchus#${pinned()}`]) {
      const written = tags(name, address);
      expect(written.length).toBeGreaterThan(0);
      for (const tag of written) expect(pinProblems(withAddress(name, tag.replace(">x</a>", ">a/../b</a>"))), tag).toEqual([]);
    }
    // A dot part in the link's own text, right after a ref and the closing quote with no space between, is a problem, as
    // it was before #109's F27: the text is read as it is written, and there the address goes on to the next space.
    const closed = tags(name, `${SITE}/tree/${pinned()}`);
    expect(closed.length).toBeGreaterThan(0);
    for (const tag of closed) {
      expect(pinProblems(withAddress(name, tag)), tag).toEqual([]);
      if (!tag.endsWith(">x</a>")) continue;
      const quote = tag.includes('"') ? '"' : "'";
      expect(pinProblems(withAddress(name, tag.replace(">x</a>", ">a/../b</a>"))), tag).toEqual([`${name}: names /tree/${pinned()}${quote}>a/.., not ${pinned()}`]);
    }
    for (const tag of tags(name, `${SITE}/tree/main`)) expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names main, not ${pinned()}`]);
  });

  // `href=` and `src=` fit where no HTML tag stands, and what is taken for a value can hold more than one address. The
  // text is read as it is written whatever is taken for a value, so an address after the first is read too. Each text
  // holds an address at the pinned commit first and then one at the ref it is given. The manifest writes a double
  // quote with a backslash, so it has the texts without one.
  const two = (ref) => [`${SITE}/blob/${pinned()}/GLOSSARY.md`, `${SITE}/tree/${ref}`];
  const TAKEN_FOR_A_VALUE = [
    ['`href="` in a code span, then two Markdown links and a quoted word', (first, second) => `The \`href="\` attribute holds a link: [the glossary](${first}) and [the tree](${second}), "read whole".`],
    ["`href='` in a code span, then two Markdown links and a quoted word", (first, second) => `The \`href='\` attribute holds a link: [the glossary](${first}) and [the tree](${second}), 'read whole'.`],
    ['`src="` in a sentence, then two addresses and a quoted word', (first, second) => `Write src=" before the address: ${first} and ${second}, "read whole".`],
    ["`src='` in a sentence, then two addresses and a quoted word", (first, second) => `Write src=' before the address: ${first} and ${second}, 'read whole'.`],
    ['two addresses with a space between in one `href="…"`', (first, second) => `<a href="${first} ${second}">x</a>`],
    ["two addresses with a space between in one `href='…'`", (first, second) => `<a href='${first} ${second}'>x</a>`],
    ['two addresses with a space between in one `src="…"`', (first, second) => `<img src="${first} ${second}">`],
    ["two addresses with a space between in one `data-href='…'`", (first, second) => `<a data-href='${first} ${second}'>x</a>`],
  ];
  const takenIn = (name) => TAKEN_FOR_A_VALUE.filter(([what]) => !(name === "manifest" && what.includes('"')));
  test.each(Object.keys(FILES).flatMap((name) => takenIn(name).map(([what, text]) => [what, name, text])))("%s: the second address is read, in the %s", (_, name, text) => {
    for (const ref of ["main", OTHER]) {
      expect(pinProblems(withAddress(name, text(...two(ref)))), ref).toEqual([`${name}: names ${ref}, not ${pinned()}`]);
    }
    expect(pinProblems(withAddress(name, text(...two(pinned())))), "both at the pinned commit").toEqual([]);
  });

  // `href=` and `src=` open a value only where they stand in a tag, and a value without quotes goes on to the next space or
  // the tag's end, a quote in it included. [what, the text, what it names]. Each opens main in a browser. The first two are
  // read as they are written alone. The last two are read both ways: as written, up to the dot part past the quote, and as
  // the value, with the quote as its code.
  const IN_NO_TAG_OR_NO_QUOTES = [
    ["`src=` in the path of a Markdown link", (pin) => `[x](${SITE}/blob/${pin}/src=a/../../main/a.md)`, (pin) => [`/blob/${pin}/src=a/../../main/a.md`]],
    ["`href=` in the path of a Markdown link", (pin) => `[x](${SITE}/blob/${pin}/href=a/../../main/a.md)`, (pin) => [`/blob/${pin}/href=a/../../main/a.md`]],
    ["a single quote in a value without quotes", (pin) => `<a href=${SITE}/blob/${pin}/a'b/../../main/a.md>x</a>`, (pin) => [`/blob/${pin}/a'b/..`, `/blob/${pin}/a%27b/../../main/a.md`]],
    ['a double quote in a value without quotes', (pin) => `<a href=${SITE}/blob/${pin}/a"b/../../main/a.md>x</a>`, (pin) => [`/blob/${pin}/a"b/..`, `/blob/${pin}/a%22b/../../main/a.md`]],
  ];
  const inNoTag = (name) => IN_NO_TAG_OR_NO_QUOTES.filter(([what]) => !(name === "manifest" && what.includes("double quote")));
  test.each(Object.keys(FILES).flatMap((name) => inNoTag(name).map(([what, text, names]) => [what, name, text, names])))("%s, then up twice and into main, in the %s", (_, name, text, names) => {
    expect(pinProblems(withAddress(name, text(pinned())))).toEqual(names(pinned()).map((ref) => `${name}: names ${ref}, not ${pinned()}`));
  });
  test.each(Object.keys(FILES))("`href=` or `src=` before an address at the pinned commit, where no tag holds it as an attribute, opens no value, in the %s", (name) => {
    const address = `${SITE}/tree/${pinned()}`;
    for (const text of [`(src=${address})`, `set href=${address}, then`, `\`src=${address}\``, `[src=${address}]`, `{src=${address}}`, `<a data-src='${address}, x'>x</a>`, `a < b, href=${address}, c > d`]) {
      expect(pinProblems(withAddress(name, text)), text).toEqual([]);
    }
  });
  test.each(Object.keys(FILES))("a value without quotes is read to the next space or the tag's end, in the %s", (name) => {
    for (const tag of [`<a href=${SITE}/tree/${pinned()}>x</a>`, `<a href=${SITE}/tree/${pinned()} title=x>x</a>`, `<img alt=x src=${SITE}/blob/${pinned()}/a.png>`, `<a title='x' href=${SITE}/tree/${pinned()}>x</a>`]) {
      expect(pinProblems(withAddress(name, tag)), tag).toEqual([]);
      expect(pinProblems(withAddress(name, tag.replace(pinned(), "main"))), tag).toEqual([`${name}: names main, not ${pinned()}`]);
    }
  });
  // A browser asks for a value to its last character, so what would end a sentence does not end a value. A tree with a dot
  // after its ref is another ref, and with a colon or a semicolon it is a form this check does not know.
  test.each(Object.keys(FILES))("a full stop, a colon or a semicolon at the end of an HTML link's value is a part of the address, and in a sentence it is not, in the %s", (name) => {
    for (const [end, names] of [[".", `${pinned()}.`], ["..", `${pinned()}..`], [":", `/tree/${pinned()}:`], [";", `/tree/${pinned()};`]]) {
      const written = tags(name, `${SITE}/tree/${pinned()}${end}`);
      expect(written.length).toBeGreaterThan(0);
      for (const tag of written) expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names ${names}, not ${pinned()}`]);
      expect(pinProblems(withAddress(name, `See ${SITE}/tree/${pinned()}${end}`)), end).toEqual([]);
    }
  });
  // A browser reads `<` and `>` inside a quoted value as a part of that value, so the tag goes on past them to the `href`.
  // Each address opens main, and as it is written it stops at its space, at the pinned commit: the value alone names it.
  test.each(Object.keys(FILES))("an HTML link after another attribute whose quoted value holds a less-than or a greater-than sign is read, in the %s", (name) => {
    const address = `${SITE}/blob/${pinned()}/a b/../../main/a.md`;
    const before = ["title='a>b'", "title='a<b'", "title='<b>' class='c>d'", "title='a>b'/", ...(name === "manifest" ? [] : ['title="a>b"', 'title="a<b"', 'title="it\'s > that"'])];
    for (const attribute of before) {
      for (const tag of [`<a ${attribute} href='${address}'>x</a>`, `<img ${attribute} src='${address}'>`, `<a ${attribute}href='${address}'>x</a>`]) {
        expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names /blob/${pinned()}/a%20b/../../main/a.md, not ${pinned()}`]);
        expect(pinProblems(withAddress(name, tag.replace("/a b/../../main/a.md", "/a b/c.md"))), tag).toEqual([]);
      }
    }
    // A quote with no partner before the name: the tag is still one, by the first way of reading it.
    const unpaired = `<a title=it's href='${address}'>x</a>`;
    expect(pinProblems(withAddress(name, unpaired)), unpaired).toEqual([`${name}: names /blob/${pinned()}/a%20b/../../main/a.md, not ${pinned()}`]);
    // Outside a tag such signs open none: the text is read as it is written alone, and stops at the space.
    for (const text of [`a > b, href='${address}'`, `"a>b" href='${address}'`, `<3 "a>b" href='${address}'`]) expect(pinProblems(withAddress(name, text)), text).toEqual([]);
  });
  test.each(Object.keys(FILES))("the spaces around an HTML link's value are no part of the address, in the %s", (name) => {
    const written = tags(name, `  ${SITE}/tree/${pinned()}  `);
    expect(written.length).toBeGreaterThan(0);
    for (const tag of written) {
      expect(pinProblems(withAddress(name, tag)), tag).toEqual([]);
      expect(pinProblems(withAddress(name, tag.replace(pinned(), "main"))), tag).toEqual([`${name}: names main, not ${pinned()}`]);
    }
  });

  // A comma, a quote, `]` or `}` right after the ref, with more of the address after it: a browser reads it into the
  // ref's name, and no such ref exists. The manifest is JSON, where a double quote is written with a backslash, so that
  // one is tried in the other four.
  const CLOSERS = [["a comma", ","], ["a single quote", "'"], ["a double quote", '"'], ["a closing square bracket", "]"], ["a closing brace", "}"]];
  const closersIn = (name) => CLOSERS.filter(([, closer]) => !(name === "manifest" && closer === '"'));
  // [the form, the address, what it names].
  const AFTER_THE_REF = [
    ["a tree, then more of a name", (pin, closer) => `${SITE}/tree/${pin}${closer}x/y`, (pin, closer) => `/tree/${pin}${closer}x`],
    ["a tree, then a slash", (pin, closer) => `${SITE}/tree/${pin}${closer}/y`, (pin, closer) => `/tree/${pin}${closer}`],
    ["a tree, then a dot and more", (pin, closer) => `${SITE}/tree/${pin}${closer}.x`, (pin, closer) => `/tree/${pin}${closer}.x`],
    ["a dependency", (pin, closer) => `github:BeniCheni/elenchus#${pin}${closer}x`, (pin, closer) => `#${pin}${closer}x`],
    ["an at sign", (pin, closer) => `BeniCheni/elenchus@${pin}${closer}x`, (pin, closer) => `@${pin}${closer}x`],
    ["a tarball from the API", (pin, closer) => `${API}/tarball/${pin}${closer}x`, (pin, closer) => `/tarball/${pin}${closer}x`],
    ["a commit of a pull request", (pin, closer) => `${SITE}/pull/18/commits/${pin}${closer}x`, (pin, closer) => `/pull/18/commits/${pin}${closer}x`],
    ["a blob", (pin, closer) => `${SITE}/blob/${pin}${closer}x/a.md`, (pin, closer) => `/blob/${pin}${closer}x`],
    ["a raw view", (pin, closer) => `${SITE}/raw/${pin}${closer}x/a.md`, (pin, closer) => `/raw/${pin}${closer}x`],
    ["a blame view", (pin, closer) => `${SITE}/blame/${pin}${closer}x/a.md`, (pin, closer) => `/blame/${pin}${closer}x`],
    ["a commit", (pin, closer) => `${SITE}/commit/${pin}${closer}x`, (pin, closer) => `/commit/${pin}${closer}x`],
    ["a history", (pin, closer) => `${SITE}/commits/${pin}${closer}x`, (pin, closer) => `/commits/${pin}${closer}x`],
    ["a tarball", (pin, closer) => `https://codeload.github.com/BeniCheni/elenchus/tar.gz/${pin}${closer}x`, (pin, closer) => `/tar.gz/${pin}${closer}x`],
    // The other host holds its ref before the file's path, so the address as read is that host with no file: a form this check does not know.
    ["a raw file from the other host", (pin, closer) => `${RAW}/${pin}${closer}x/a.md`, (pin) => `/${pin}`],
  ];
  // Each character that counts as more of the address, and each of them and a second dot after a dot. The others count as none.
  const MORE = ["0", "9", "a", "z", "A", "Z", "/", "\\", "%", "_", "~", "-"];
  const NOT_MORE = ["+x", "@x", "!x", "$x", "(x", "*x", "=x", ":x", ";x", ",x", "'x", "|x", "[x", "{x", "éx", "?x=1", "#x", ". x", ".)", ".+x"];
  test.each(Object.keys(FILES))("each character that counts as more of the address right after such a character, alone and after a dot, in the %s", (name) => {
    // The ref's name as it is given: up to the next slash or backslash.
    const cut = (text) => text.match(/^[^/\\]*/)[0];
    for (const [, closer] of closersIn(name)) {
      for (const more of [...MORE, ...[...MORE, "."].map((next) => `.${next}`)]) {
        expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()}${closer}${more}x`)), `${closer}${more}x`).toEqual([`${name}: names /tree/${pinned()}${closer}${cut(`${more}x`)}, not ${pinned()}`]);
      }
    }
  });
  test.each(Object.keys(FILES))("any other character right after such a character is not read as more of the address, a query and a fragment among them, in the %s", (name) => {
    for (const [, closer] of closersIn(name)) {
      for (const other of NOT_MORE) expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()}${closer}${other}`)), `${closer}${other}`).toEqual([]);
    }
  });
  // An archive's address does not end with its ref, so such a character after it is not read as more of the address.
  test.each(Object.keys(FILES))("such a character after an archive's name is not read, in the %s", (name) => {
    for (const [, closer] of closersIn(name)) expect(pinProblems(withAddress(name, `${SITE}/archive/${pinned()}.zip${closer}x`)), closer).toEqual([]);
  });
  test.each(AFTER_THE_REF.flatMap(([what, address, names]) => Object.keys(FILES).map((name) => [what, name, address, names])))("%s at the pinned commit with a comma, a quote or a closing bracket right after it and more after that, in the %s", (_, name, address, names) => {
    for (const [, closer] of closersIn(name)) {
      expect(pinProblems(withAddress(name, address(pinned(), closer))), closer).toEqual([`${name}: names ${names(pinned(), closer)}, not ${pinned()}`]);
    }
  });
  // The text as it is written names the ref with that character and what follows it up to the slash, and the value names all of it.
  test.each(Object.keys(FILES))("the same in an HTML link, by the text as it is written and by the value, where the character is read as its code, in the %s", (name) => {
    let tried = 0;
    for (const [, closer] of closersIn(name)) {
      for (const tag of tags(name, `${SITE}/tree/${pinned()}${closer}x/y`)) {
        tried += 1;
        const code = `%${closer.charCodeAt(0).toString(16).toUpperCase()}`;
        expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names /tree/${pinned()}${closer}x, not ${pinned()}`, `${name}: names /tree/${pinned()}${code}x/y, not ${pinned()}`]);
      }
    }
    expect(tried).toBeGreaterThan(0);
  });
  test.each(Object.keys(FILES))("such a character right after the pinned commit with no more of the address after it is no problem, in the %s", (name) => {
    for (const rest of [",", ", and", "',", "':", "'.", '"}', '"},"x":1', '".', "].", "],", "}", "},", "}."]) {
      if (name === "manifest" && rest.includes('"')) continue;
      expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()}${rest}`)), rest).toEqual([]);
      expect(pinProblems(withAddress(name, `github:BeniCheni/elenchus#${pinned()}${rest}`)), rest).toEqual([]);
    }
  });
  // These two were no problem before #109's F27: the comma and the quote stood right after the commit.
  test.each(Object.keys(FILES))("a comma or a quote right after the pinned commit, then parts that only look like dot parts, is a problem for the ref alone, in the %s", (name) => {
    expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()},x/.c/..d/...`))).toEqual([`${name}: names /tree/${pinned()},x, not ${pinned()}`]);
    expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()}'/a..b/c.`))).toEqual([`${name}: names /tree/${pinned()}', not ${pinned()}`]);
  });

  // A dot part past such a character counts only in the path: a query or a fragment is not resolved.
  test.each(Object.keys(FILES))("a dot part past such a character in a query or a fragment is not read, and in the path it is, in the %s", (name) => {
    for (const rest of [`/blob/${pinned()}/a.md?x=a,b/../c`, `/blob/${pinned()}/a.md#x,b/../c`, `/blob/${pinned()}/a.md?x=a'b/%2e%2e/c`, `/tree/${pinned()}?x=1]/./y`, `/blob/${pinned()}/a.md,b?x/../c`, `/blob/${pinned()}/a.md,b#x/..`]) {
      expect(pinProblems(withAddress(name, `${SITE}${rest}`)), rest).toEqual([]);
    }
    expect(pinProblems(withAddress(name, `${SITE}/blob/${pinned()}/a,b/..?x=1`))).toEqual([`${name}: names /blob/${pinned()}/a,b/.., not ${pinned()}`]);
    expect(pinProblems(withAddress(name, `${SITE}/blob/${pinned()}/a,b/%2e%2e#x`))).toEqual([`${name}: names /blob/${pinned()}/a,b/%2e%2e, not ${pinned()}`]);
  });

  // A tag is read as HTML reads one, attribute by attribute, and an attribute is `href` or `src` by its whole name. So
  // `href=` or `src=` inside another attribute's value opens none and hides none: the tag's own link is read. Each address
  // opens main, and as it is written it stops at its space, at the pinned commit: the value alone names it. The manifest
  // writes a double quote with a backslash, so it has the attributes without one.
  const HOLDS_A_NAME = (name) => [
    "title='try src='",
    "title='try href='",
    "title=href=",
    "data-x='src= href='",
    "title=it's class='a>b'",
    ...(name === "manifest" ? [] : ['title="try src="', 'title="try href="', 'alt="src=" title="href="', "title=\"it's href='\"", 'title=it\'s class="a>b"']),
  ];
  test.each(Object.keys(FILES))("an HTML link after another attribute whose value holds `href=` or `src=` is read, in the %s", (name) => {
    const address = `${SITE}/blob/${pinned()}/a b/../../main/a.md`;
    for (const attribute of HOLDS_A_NAME(name)) {
      for (const tag of [`<a ${attribute} href='${address}'>x</a>`, `<img ${attribute} src='${address}'>`]) {
        expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names /blob/${pinned()}/a%20b/../../main/a.md, not ${pinned()}`]);
        expect(pinProblems(withAddress(name, tag.replace("/a b/../../main/a.md", "/a b/c.md"))), tag).toEqual([]);
      }
    }
    // With a tab or a line break before the dot part, where the file can hold one, and the other attribute in double quotes.
    for (const gap of GAPS[name] ?? []) {
      const tag = `<a title="try src=" href="${SITE}/blob/${pinned()}/${gap}../main/GLOSSARY.md">x</a>`;
      expect(pinProblems(withAddress(name, tag)), JSON.stringify(tag)).toEqual([`${name}: names /blob/${pinned()}/../main/GLOSSARY.md, not ${pinned()}`]);
      expect(pinProblems(withAddress(name, tag.replace("../main/", ""))), JSON.stringify(tag)).toEqual([]);
    }
    // A tag is read from every `<` with a letter after it, one inside what HTML takes for an earlier tag's value included.
    const inside = `<b x='y <a href='${address}'>x</a>`;
    expect(pinProblems(withAddress(name, inside)), inside).toEqual([`${name}: names /blob/${pinned()}/a%20b/../../main/a.md, not ${pinned()}`]);
    expect(pinProblems(withAddress(name, inside.replace("/a b/../../main/a.md", "/a b/c.md"))), inside).toEqual([]);
  });
  test.each(Object.keys(FILES))("an address at the pinned commit after `href=` or `src=` inside another attribute's value is read as it is written alone, in the %s", (name) => {
    const address = `${SITE}/tree/${pinned()}`;
    const texts = [
      `<a title='see href=${address}, now' href='${address}'>x</a>`,
      `<img alt='src=${address}, x' src='${address}'>`,
      `<a title='href = ${address}, now' href='${address}'>x</a>`,
      ...(name === "manifest" ? [] : [`<a title="see href='${address}, now'" href="${address}">x</a>`, `<a title="see src='${address}, now'" href='${address}'>x</a>`, `<a title='see href="${address}, now"' href="${address}">x</a>`]),
    ];
    for (const text of texts) expect(pinProblems(withAddress(name, text)), text).toEqual([]);
  });

  // A quoted value whose quote has no partner up to the text's end is no value: neither HTML nor Markdown reads a link
  // there. It is tried where the text stands at the file's end, which is not so in the manifest and the lockfile.
  test.each(["readme", "glossary", "skill"])("a quoted value with no closing quote up to the text's end is read as it is written alone, in the %s", (name) => {
    const address = `${SITE}/blob/${pinned()}/a b/../../main/a.md`;
    for (const quote of ["'", '"']) {
      expect(pinProblems(withAddress(name, `<a href=${quote}${address}`)), quote).toEqual([]);
      expect(pinProblems(withAddress(name, `<a href=${quote}${address}${quote}>x</a>`)), quote).toEqual([`${name}: names /blob/${pinned()}/a%20b/../../main/a.md, not ${pinned()}`]);
    }
  });

  // HTML ends a value without quotes at its own white space alone: a tab, a line feed, a form feed, a carriage return or a
  // space. Any other space is a part of the value, and a browser asks for the address with it: each opens main. As it is
  // written the address stops there, at the pinned commit, so the value alone names it. A vertical tab and a form feed are
  // not tried in the manifest, which is JSON and writes each as a backslash and a letter, and a line separator is not
  // tried in the lockfile, where it ends a line.
  const NO_HTML_SPACE = [["a no-break space", "\u00A0"], ["an em space", "\u2003"], ["an ideographic space", "\u3000"], ["a line separator", "\u2028"], ["a byte order mark", "\uFEFF"], ["a vertical tab", "\v"]];
  test.each(Object.keys(FILES))("a space that is none of HTML's own does not end a value without quotes, in the %s", (name) => {
    for (const [what, space] of NO_HTML_SPACE) {
      if ((name === "manifest" && space === "\v") || (name === "lockfile" && space === "\u2028")) continue;
      const code = space === "\v" ? "%0B" : encodeURIComponent(space);
      for (const tag of [`<a href=${SITE}/blob/${pinned()}/a${space}b/../../main/GLOSSARY.md>x</a>`, `<img alt=x src=${SITE}/blob/${pinned()}/a${space}b/../../main/GLOSSARY.md>`]) {
        expect(pinProblems(withAddress(name, tag)), what).toEqual([`${name}: names /blob/${pinned()}/a${code}b/../../main/GLOSSARY.md, not ${pinned()}`]);
        expect(pinProblems(withAddress(name, tag.replace("/../../main/GLOSSARY.md", "/c.md"))), what).toEqual([]);
      }
    }
    // A form feed is HTML's own white space: it ends the value, and what follows it is another attribute.
    if (name !== "manifest") expect(pinProblems(withAddress(name, `<a href=${SITE}/tree/${pinned()}x/../../main>x</a>`))).toEqual([]);
  });

  // A quote with `/>` right after it closes the tag that holds the address: it is no part of a next word.
  test.each(Object.keys(FILES))("a quote and `/>` right after the pinned commit close a tag and join no next word, in the %s", (name) => {
    const closed = (address) => [
      `<img src='${address}'/>`,
      `<a href='${address}'/>`,
      `<img src='${address}'/>x/y`,
      ...(name === "manifest" ? [] : [`<img src="${address}"/>`, `<a href="${address}"/>`, `<img alt="x" src="${address}"/>x/y`]),
    ];
    for (const address of [`${SITE}/tree/${pinned()}`, `github:BeniCheni/elenchus#${pinned()}`, `${SITE}/commit/${pinned()}`]) {
      for (const tag of closed(address)) expect(pinProblems(withAddress(name, tag)), tag).toEqual([]);
    }
    for (const tag of closed(`${SITE}/tree/main`)) expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names main, not ${pinned()}`]);
    // The same quote with a slash and a letter after it is still read into the ref's name.
    expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()}'/x>`))).toEqual([`${name}: names /tree/${pinned()}', not ${pinned()}`]);
  });

  // The two characters after the quote say nothing by themselves: the quote joins no next word only where it closes the
  // value of an attribute of a tag. In a Markdown link's `<…>`, between `<` and `>` alone and in plain text, a browser
  // asks for the quote and the slash as a part of the ref's name. A double quote is not tried in the manifest.
  const QUOTES = (name) => (name === "manifest" ? ["'"] : ["'", '"']);
  test.each(Object.keys(FILES))("a quote and `/>` right after the pinned commit, where no attribute's value ends, are read into the ref's name, in the %s", (name) => {
    for (const quote of QUOTES(name)) {
      for (const [address, named] of [
        [`${SITE}/tree/${pinned()}`, `/tree/${pinned()}${quote}`],
        [`github:BeniCheni/elenchus#${pinned()}`, `#${pinned()}${quote}`],
        [`${SITE}/commit/${pinned()}`, `/commit/${pinned()}${quote}`],
      ]) {
        for (const text of [
          `[tree](<${address}${quote}/>)`,
          `<${address}${quote}/>`,
          `${address}${quote}/>`,
          `see ${address}${quote}/> and on`,
          // A tag before it, whose own value ends elsewhere, and a quote that opens no value.
          `<img alt=${quote}x${quote}> ${address}${quote}/>`,
          `<img alt=x ${address}${quote}/>`,
        ]) {
          expect(pinProblems(withAddress(name, text)), text).toEqual([`${name}: names ${named}, not ${pinned()}`]);
        }
      }
    }
  });

  // An address that stands after other words in an attribute's value ends with that value, and joins no next word either,
  // whatever the attribute's name: the quote closes a value there.
  test.each(Object.keys(FILES))("a quote and `/>` after an address that ends the value of any attribute join no next word, in the %s", (name) => {
    for (const quote of QUOTES(name)) {
      const inAValue = (address) => [
        `<img title=${quote}see ${address}${quote}/>`,
        `<a title=${quote}see ${address}${quote}/>x/y`,
        `<img alt=x data-from = ${quote}${address}${quote}/>`,
        `<img src=${quote}a.png${quote} title=${quote}from ${address}${quote}/>`,
      ];
      for (const address of [`${SITE}/tree/${pinned()}`, `github:BeniCheni/elenchus#${pinned()}`, `${SITE}/commit/${pinned()}`]) {
        for (const tag of inAValue(address)) expect(pinProblems(withAddress(name, tag)), tag).toEqual([]);
      }
      for (const tag of inAValue(`${SITE}/tree/main`)) expect(pinProblems(withAddress(name, tag)), tag).toEqual([`${name}: names main, not ${pinned()}`]);
    }
  });

  // Whether the address ends with its ref is asked of the place where the ref stands, so a file or a folder named as the
  // pinned commit is no ref: such a character after it is a part of a file's name, in a path at the pinned commit.
  test.each(Object.keys(FILES))("a file named as the pinned commit, then such a character and more, is no problem at the pinned commit, in the %s", (name) => {
    for (const [, closer] of closersIn(name)) {
      for (const address of [
        `${SITE}/tree/${pinned()}/${pinned()}${closer}x`,
        `${SITE}/blob/${pinned()}/a/${pinned()}${closer}x/y.md`,
        `${SITE}/raw/${pinned()}/${pinned()}${closer}x`,
        `${SITE}/commits/${pinned()}/${pinned()}${closer}x`,
        `https://codeload.github.com/BeniCheni/elenchus/tar.gz/${pinned()}/${pinned()}${closer}x`,
        `${RAW}/${pinned()}/${pinned()}${closer}x`,
        `${RAW}/${pinned()}/a/${pinned()}${closer}x`,
      ]) {
        expect(pinProblems(withAddress(name, address)), address).toEqual([]);
      }
      // Beside them: the ref itself with that character after it is a problem, and so is another ref with such a file under it.
      expect(pinProblems(withAddress(name, `${SITE}/tree/${pinned()}${closer}x`)), closer).toEqual([`${name}: names /tree/${pinned()}${closer}x, not ${pinned()}`]);
      expect(pinProblems(withAddress(name, `${SITE}/tree/main/${pinned()}${closer}x`)), closer).toEqual([`${name}: names main, not ${pinned()}`]);
    }
  });

  // The two names are read with slashes alone between them and with dot parts between them, each by itself. So an address
  // of one kind in the query or the fragment of the other is read too, as it was before this test knew the dot parts.
  test.each(Object.keys(FILES))("an address with a dot part between the two names and one without, one in the query or the fragment of the other, are both read, in the %s", (name) => {
    const plain = (ref) => `${SITE}/tree/${ref}`;
    for (const between of ["./", "%2e/", "%2E/", "././", ".//"]) {
      const dotted = (ref) => `https://github.com/BeniCheni/${between}elenchus/tree/${ref}`;
      for (const [outer, inner] of [[dotted, plain], [plain, dotted]]) {
        for (const start of ["?target=", "#", "?a=1&b="]) {
          const text = (first, second) => `${outer(first)}${start}${inner(second)}`;
          expect(pinProblems(withAddress(name, text(pinned(), "main"))), text("PIN", "main")).toEqual([`${name}: names main, not ${pinned()}`]);
          expect(pinProblems(withAddress(name, text("main", pinned()))), text("main", "PIN")).toEqual([`${name}: names main, not ${pinned()}`]);
          expect(pinProblems(withAddress(name, text(pinned(), pinned()))), text("PIN", "PIN")).toEqual([]);
        }
      }
    }
  });
});

test("a ref of elenchus is found under the owner's name in any case, in each of the five files", () => {
  const link = `https://github.com/benicheni/Elenchus/tree/${OTHER}`;
  for (const name of Object.keys(FILES)) {
    const texts = read();
    // The manifest stays JSON: the link goes in a field of its own.
    const text = name === "manifest" ? JSON.stringify({ ...JSON.parse(texts.manifest), homepage: link }) : `${texts[name]}\n${link}\n`;
    expect(pinProblems({ ...texts, [name]: text }), name).toContain(`${name}: names ${OTHER}, not ${pinned()}`);
  }
});
