import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

// One commit of elenchus is pinned in five places (docs/specs/s00.3-seat-records.md, Scope 8).
// This test reads files only, so `pnpm verify` runs it without the pin installed.
const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const FILES = {
  manifest: "tools/elenchus/package.json",
  lockfile: "tools/elenchus/pnpm-lock.yaml",
  readme: "tools/elenchus/README.md",
  glossary: "GLOSSARY.md",
  skill: ".claude/skills/keel-pr-review/SKILL.md",
};
const FULL_SHA = /^[0-9a-f]{40}$/;
// A ref of the elenchus repository: after `#` in a dependency, or in a tarball, blob, tree or commit address.
// GitHub reads the owner's and the repository's names in any case, so this does too.
const REF = /BeniCheni\/elenchus(?:#|\/tar\.gz\/|\/blob\/|\/tree\/|\/commit\/)([0-9A-Za-z._-]+)/gi;
// A commit written out by itself, in full or shortened: seven or more hex digits, one of them a number.
const BARE_COMMIT = /\b(?=[0-9a-f]*[0-9])[0-9a-f]{7,}\b/g;
// What follows the word "commit" as a value: hex digits of any length, one of them a number.
const AFTER_COMMIT = /\bcommits?\b[\s:=#`'"(-]{1,4}((?=[0-9a-f]*[0-9])[0-9a-f]+)\b/gi;
// Any run of hex digits, to find the start of the pinned commit written short.
const HEX = /\b[0-9a-f]{4,}\b/g;
// The address pnpm downloads elenchus from: the one form the lockfile's `resolution` may take.
const tarballOf = (commit) => `https://codeload.github.com/BeniCheni/elenchus/tar.gz/${commit}`;

function refs(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => match[1] ?? match[0]);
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

/** Every commit the README states: seven or more hex digits, a value after the word "commit", or the pinned commit's start. */
function stated(readme, commit) {
  const short = refs(readme, HEX).filter((digits) => digits.length < commit.length && commit.startsWith(digits));
  return [...refs(readme, BARE_COMMIT), ...refs(readme, AFTER_COMMIT), ...refs(readme, REF), ...short];
}

/** Everything wrong with the pin, given the text of the five files. An empty list means one commit is pinned everywhere. */
function pinProblems(texts) {
  const problems = [];
  let commit = null;
  try {
    const spec = JSON.parse(texts.manifest).dependencies?.elenchus;
    const match = typeof spec === "string" ? spec.match(/^github:BeniCheni\/elenchus#(.+)$/) : null;
    if (!match) problems.push("manifest: dependencies.elenchus is not github:BeniCheni/elenchus#<commit>");
    else if (!FULL_SHA.test(match[1])) problems.push(`manifest: ${match[1]} is not a full 40-digit SHA`);
    else commit = match[1];
  } catch (error) {
    problems.push(`manifest: not JSON (${error.message})`);
  }
  if (commit === null) return problems;
  for (const other of new Set(refs(texts.manifest, REF).filter((ref) => ref !== commit))) problems.push(`manifest: names ${other}, not ${commit}`);
  const named = {
    lockfile: refs(texts.lockfile, REF),
    readme: stated(texts.readme, commit),
    glossary: refs(texts.glossary, REF),
    skill: refs(texts.skill, REF),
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
  return problems;
}

function read() {
  return Object.fromEntries(Object.entries(FILES).map(([name, path]) => [name, readFileSync(join(root, path), "utf8")]));
}

const pinned = () => JSON.parse(read().manifest).dependencies.elenchus.split("#")[1];
const OTHER = "0123456789abcdef0123456789abcdef01234567";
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
  ])("%s", (_, line, named) => {
    expect(pinProblems(added(line))).toEqual([`readme: names ${named}, not ${pinned()}`]);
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

test("a ref of elenchus is found under the owner's name in any case, in each of the five files", () => {
  const link = `https://github.com/benicheni/Elenchus/tree/${OTHER}`;
  for (const name of Object.keys(FILES)) {
    const texts = read();
    // The manifest stays JSON: the link goes in a field of its own.
    const text = name === "manifest" ? JSON.stringify({ ...JSON.parse(texts.manifest), homepage: link }) : `${texts[name]}\n${link}\n`;
    expect(pinProblems({ ...texts, [name]: text }), name).toContain(`${name}: names ${OTHER}, not ${pinned()}`);
  }
});
