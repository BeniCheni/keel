import { accessSync, constants, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, isAbsolute, join } from "node:path";
import { expect, test } from "vitest";
import { NESTED_RUN_TIMEOUT_MS, repoRoot, run } from "./helpers.mjs";

const SHELL_TIMEOUT_MS = 10_000;
const sentinel = "reached";
const stubMktemp = 'mktemp() { printf "%s\n" "$TEST_MKTEMP_DIR"; return "$TEST_MKTEMP_STATUS"; }';
const recordMktempTemplate = [
  "mktemp() {",
  '  test "${TMPDIR+x}" != x && test "$#" -eq 2 && test "$1" = -d || return 1',
  '  printf "%s\\n" "$2" > "$TEST_MKTEMP_TEMPLATE" || return',
  '  mkdir "$TEST_MKTEMP_DIR" || return',
  '  printf "%s\\n" "$TEST_MKTEMP_DIR"',
  "}",
].join("\n");
const observeLsEnvironment = [
  "export KEEL_DATA_DIR=synthetic",
  'ls() { command env > "$TEST_LS_ENV" || return; command ls "$@"; }',
].join("\n");
const cases = [
  { name: "rejects a failed mktemp naming an existing directory", stubStatus: "1", status: 1 },
  { name: "preserves a failed mktemp status even for an empty directory", stubStatus: "1", stubDir: "empty", status: 1 },
  { name: "rejects a successful mktemp naming a nonempty directory", stubStatus: "0", status: 1 },
  {
    name: "rejects a directory whose only entry is named by a newline",
    stubStatus: "0",
    entryName: "\n",
    status: 1,
  },
  { name: "rejects a directory containing only a dot file", stubStatus: "0", entryName: ".hidden", status: 1 },
  { name: "rejects a writable relative TMPDIR", parent: "relative", status: 1 },
  { name: "rejects a missing TMPDIR directory", parent: "missing", status: 1 },
  { name: "uses the /tmp template when TMPDIR is unset", unsetTmpdir: true, stubDir: "fallback", status: 0 },
  { name: "exports an absolute, empty directory on success", status: 0 },
  { name: "keeps the new path unexported during the listing", checkExport: true, status: 0 },
];

function hasZsh() {
  return (process.env.PATH ?? "").split(delimiter).some((directory) => {
    try {
      accessSync(join(directory, "zsh"), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

function readGuard() {
  const skill = readFileSync(join(repoRoot, ".claude/skills/keel-pr-review/SKILL.md"), "utf8");
  const guard = /^3\. Point the app's data folder[^\n]*\n[ \t]+\x60([^\x60\n]+)\x60[ \t]*$/m.exec(skill)?.[1];
  if (!guard) throw new Error("The code span after setup step 3 is missing");
  return guard;
}

const zshInstalled = hasZsh();
for (const shell of ["bash", "zsh"]) {
  for (const scenario of cases) {
    test.skipIf(shell === "zsh" && !zshInstalled)(shell + " setup step 3 " + scenario.name, () => {
      const root = mkdtempSync(join(tmpdir(), "keel-review-guard-"));
      try {
        const full = join(root, "full");
        mkdirSync(full);
        writeFileSync(join(full, scenario.entryName ?? "synthetic"), "");
        mkdirSync(join(root, "empty"));
        mkdirSync(join(root, "relative"));
        let setup = ":";
        if (scenario.unsetTmpdir) setup = recordMktempTemplate;
        else if (scenario.stubStatus !== undefined) setup = stubMktemp;
        const mktempTemplate = join(root, "mktemp-template");
        const tempParent = scenario.parent === "relative" ? "relative" : join(root, scenario.parent ?? "");
        const lsEnvironment = join(root, "ls-env");
        const script = [
          setup,
          scenario.checkExport ? observeLsEnvironment : ":",
          readGuard(),
          'printf "%s\n" reached',
          "printenv KEEL_DATA_DIR",
        ].join("\n");
        const startupFlags = shell === "bash" ? ["--noprofile", "--norc"] : ["-f"];
        const result = run(shell, [...startupFlags, "-c", script], {
          cwd: root,
          env: {
            PATH: process.env.PATH,
            ...(scenario.unsetTmpdir ? {} : { TMPDIR: tempParent }),
            TEST_MKTEMP_DIR: join(root, scenario.stubDir ?? "full"),
            TEST_MKTEMP_STATUS: scenario.stubStatus ?? "",
            TEST_MKTEMP_TEMPLATE: mktempTemplate,
            TEST_LS_ENV: lsEnvironment,
          },
          timeout: SHELL_TIMEOUT_MS,
        });
        expect(result.status, result.stderr).toBe(scenario.status);
        if (scenario.unsetTmpdir) {
          expect(readFileSync(mktempTemplate, "utf8")).toBe("/tmp/keel-data.XXXXXX\n");
        }
        if (scenario.checkExport) {
          const lsDataDir = /^KEEL_DATA_DIR=(.*)$/m.exec(readFileSync(lsEnvironment, "utf8"))?.[1];
          expect(isAbsolute(lsDataDir ?? "")).toBe(false);
        }
        if (scenario.status === 0) {
          const [marker, dataDir] = result.stdout.trimEnd().split("\n");
          expect(marker).toBe(sentinel);
          expect(isAbsolute(dataDir)).toBe(true);
          expect(dirname(dataDir)).toBe(root);
          expect(readdirSync(dataDir)).toEqual([]);
        } else {
          expect(result.stdout.split("\n")).not.toContain(sentinel);
        }
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    }, NESTED_RUN_TIMEOUT_MS);
  }
}
