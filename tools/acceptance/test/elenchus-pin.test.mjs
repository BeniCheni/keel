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
const REF = /BeniCheni\/elenchus(?:#|\/tar\.gz\/|\/blob\/|\/tree\/|\/commit\/)([0-9A-Za-z._-]+)/g;
// A commit written out by itself, in full or shortened: seven or more hex digits, one of them a number.
const BARE_COMMIT = /\b(?=[0-9a-f]*[0-9])[0-9a-f]{7,}\b/g;

function refs(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => match[1] ?? match[0]);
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
  const named = {
    lockfile: refs(texts.lockfile, REF),
    readme: refs(texts.readme, BARE_COMMIT),
    glossary: refs(texts.glossary, REF),
    skill: refs(texts.skill, REF),
  };
  for (const [file, found] of Object.entries(named)) {
    if (found.length === 0) problems.push(`${file}: names no elenchus commit`);
    for (const other of new Set(found.filter((ref) => ref !== commit))) problems.push(`${file}: names ${other}, not ${commit}`);
  }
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
