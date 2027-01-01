import { accessSync, chmodSync, constants, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { expect, test } from "vitest";
import { expectedJobs } from "../../ci/matrix.mjs";
import { NESTED_RUN_TIMEOUT_MS, repoRoot, run } from "./helpers.mjs";

// `.github/workflows/retry-missing-runner.yml` asks GitHub to run the failed jobs of a `verify`
// run again when the run is red only because a job besides `verify` never got a runner (issue
// #99). GitHub runs it from `main` alone, so no pull request can show it at work. These tests hold it in two
// halves. What cannot be run here is held word for word: everything in the file up to the
// script of its one step. The script itself is taken from the file and run as GitHub runs it,
// with a stand-in `gh` that records every call and answers from job lists and runs made here.
// No test makes a request.

const WORKFLOW = `${repoRoot}/.github/workflows/retry-missing-runner.yml`;
const text = () => readFileSync(WORKFLOW, "utf8");

const CONDITION =
  "${{ github.event.workflow_run.conclusion == 'failure' && github.event.workflow_run.run_attempt < 6 && github.event.workflow_run.head_repository.full_name == github.repository }}";

// The file from its first character to the line that opens the script. The comment is held
// too, so nothing in it can hide a line from this comparison.
const HEAD = [
  "# Asks GitHub to try again, by itself, when a `verify` run is red only because one or more jobs",
  "# besides `verify` never got a runner (issue #99): up to six tries in all, tries by hand among",
  "# them, and GitHub may find no runner in any of them. One limit, accepted by R122.3: a try that",
  "# starts and fails between this job's last look at the run and its request is not counted, so a",
  "# seventh try is possible then (S00, Decision 9). GitHub takes this workflow from `main` and",
  "# starts it when an attempt of a `verify` run finishes. Whether it also does so after an attempt",
  "# that this job asked of it, its pages do not promise (S00, Decision 9). The job starts only at a",
  "# red attempt below the sixth of a run of this repository, never of a fork, and one `retry` job",
  "# at a time works on a run. Its one step reads the jobs of that one attempt. It asks when every",
  "# job but `verify` is completed and either succeeded or never got a runner, at least one never",
  "# got a runner, and the one job named `verify` failed at its step `Check needed jobs` and at no",
  "# other: each of its steps is completed and has a name, exactly one is named `Check needed jobs`",
  "# and that one failed, and every other one succeeded or was skipped. A job never got a runner",
  "# when it was cancelled with no runner id, no runner name and no steps at least 840 seconds",
  "# after it was created. Before it asks, it reads the run once more, and asks only if the answer",
  "# is this run, of `.github/workflows/verify.yml`, still at that attempt, completed and failed.",
  "# Then it asks once that the failed jobs run again, which keeps the successes. Anything else",
  "# stops it: it cancels nothing, runs nothing else again and never makes `verify` pass. A read",
  "# that fails, an answer that cannot be used and a refused request each fail the step. Every end",
  "# but a missing value prints one line, and the line of a retry only once GitHub took the request.",
  "# It checks out nothing and uses no action. The token can write to Actions and to nothing else.",
  "# No text that a contributor wrote becomes part of a command: the script takes its three values",
  "# from the environment, and the names of jobs and steps reach `jq` as data, which compares them",
  "# and prints none.",
  "name: retry-missing-runner",
  "",
  "on:",
  "  workflow_run:",
  "    workflows: [verify]",
  "    types: [completed]",
  "",
  "permissions: {}",
  "",
  "jobs:",
  "  retry:",
  "    name: retry",
  `    if: ${CONDITION}`,
  "    concurrency:",
  "      group: retry-missing-runner-${{ github.event.workflow_run.id }}",
  "      cancel-in-progress: false",
  "    runs-on: ubuntu-latest",
  "    timeout-minutes: 5",
  "    permissions:",
  "      actions: write",
  "    steps:",
  "      - name: Retry when a job never got a runner",
  "        env:",
  "          GH_TOKEN: ${{ github.token }}",
  "          REPO: ${{ github.repository }}",
  "          RUN_ID: ${{ github.event.workflow_run.id }}",
  "          RUN_ATTEMPT: ${{ github.event.workflow_run.run_attempt }}",
  "        run: |",
  "",
].join("\n");

// Reads the one shape this workflow has, and is not a YAML parser. The file is printable ASCII
// and newlines, so no other line break and no tab is in it. Everything after the line that
// opens the script is the script: its first line starts at ten spaces, every later line is
// empty or starts with ten spaces, and the file ends with one newline. A line with less than
// ten spaces would end the script and start another key, another step or another job, so the
// reader throws on it. It gives the script as YAML gives it to GitHub, ending in one newline.
const OPENS = "\n        run: |\n";

// The three addresses the script names, as it writes them: the jobs of the one attempt, the
// run itself, and the request.
const READ_ADDRESS = "repos/$REPO/actions/runs/$RUN_ID/attempts/$RUN_ATTEMPT/jobs?per_page=100";
const RUN_ADDRESS = "repos/$REPO/actions/runs/$RUN_ID";
const POST_ADDRESS = "repos/$REPO/actions/runs/$RUN_ID/rerun-failed-jobs";

// The step of `verify`'s own job that fails when a needed job did not succeed. The script
// holds the job named `verify` to this name, and a test below holds `verify.yml` to it.
const GATE_STEP = "Check needed jobs";

// The file of the workflow that this one waits for, as GitHub names it in a run's `path`. The
// script holds the second read's answer to it, and a test below holds that the file at this
// path is the one whose `name` the trigger names.
const VERIFY_PATH = ".github/workflows/verify.yml";

function scriptOf(source) {
  if (!/^[\n -~]*$/.test(source)) throw new Error("workflow: a character that is neither printable ASCII nor a newline");
  const opened = source.split(OPENS);
  if (opened.length !== 2) throw new Error("workflow: not one script");
  const rest = opened[1];
  if (!rest.endsWith("\n") || rest.endsWith("\n\n")) throw new Error("workflow: the file does not end with one newline");
  const lines = rest.slice(0, -1).split("\n");
  if (!/^ {10}[^ ]/.test(lines[0])) throw new Error("workflow: the script does not start at ten spaces");
  for (const line of lines) {
    if (line !== "" && !line.startsWith(" ".repeat(10))) throw new Error(`workflow: a line outside the script: ${line}`);
  }
  return `${lines.map((line) => line.slice(10)).join("\n")}\n`;
}

// The same, for a file that is also word for word HEAD up to its script.
function readScript(source) {
  const script = scriptOf(source);
  if (!source.startsWith(HEAD)) throw new Error("workflow: the text before the script is not the text held here");
  return script;
}

// The first place on PATH that holds this tool. A tool that is not there is an error, and the
// test that asked for it fails: none of these tests skips.
function onPath(name) {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    const path = join(dir, name);
    try {
      accessSync(path, constants.X_OK);
      if (statSync(path).isFile()) return path;
    } catch {
      // Not in this folder.
    }
  }
  throw new Error(`${name} is not on PATH`);
}

test("jq is installed, since the step's script cannot run without it", () => {
  const version = run(onPath("jq"), ["--version"]);
  expect(version.status).toBe(0);
  expect(version.stdout).toMatch(/^jq-\d/);
}, NESTED_RUN_TIMEOUT_MS);

test("the workflow is word for word the text held here, up to the script of its one step", () => {
  const source = text();
  expect(source.slice(0, HEAD.length)).toBe(HEAD);
  const script = readScript(source);
  expect(source).toBe(HEAD + script.replace(/^(?=.)/gm, " ".repeat(10)));
  // One trigger, the two permission blocks, one job and one step. The step has a name, its
  // environment and its script, and no other key.
  const keys = (indent) => HEAD.split("\n").flatMap((line) => (new RegExp(`^ {${indent}}(?:- )?([A-Za-z_-]+):`).exec(line) ?? []).slice(1));
  expect(keys(0)).toEqual(["name", "on", "permissions", "jobs"]);
  expect(keys(2)).toEqual(["workflow_run", "retry"]);
  expect(keys(4)).toEqual(["workflows", "types", "name", "if", "concurrency", "runs-on", "timeout-minutes", "permissions", "steps"]);
  expect(keys(6)).toEqual(["group", "cancel-in-progress", "actions", "name"]);
  expect(keys(8)).toEqual(["env", "run"]);
  expect(keys(10)).toEqual(["GH_TOKEN", "REPO", "RUN_ID", "RUN_ATTEMPT"]);
  expect(HEAD).toContain("\npermissions: {}\n");
  expect(HEAD).toContain("\n    permissions:\n      actions: write\n    steps:\n");
  expect(HEAD).toContain("\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n");
  // One `retry` job at a time works on a run: the job's group is named for the run and for
  // nothing else, so the jobs of two runs never wait for each other, and a job that waits is
  // not cancelled by one that works.
  expect(HEAD).toContain(`\n    if: ${CONDITION}\n    concurrency:\n      group: retry-missing-runner-\${{ github.event.workflow_run.id }}\n      cancel-in-progress: false\n    runs-on: ubuntu-latest\n`);
  expect(HEAD.split("concurrency").length).toBe(2);
  // It uses no action and reads no secret, and no expression is inside the script: the six
  // that the file has are the condition, the group and the four values of the environment.
  expect(source).not.toMatch(/uses:/);
  expect(source).not.toMatch(/secrets\./);
  expect(source).not.toMatch(/checkout/);
  expect(source.split("${{").length - 1).toBe(6);
  expect(script).not.toContain("${{");
  // No loop and no sleep: each finished attempt starts the workflow afresh.
  expect(script).not.toMatch(/\b(?:while|until|for|sleep)\b/);
  // The stand-in `gh` of the tests below sees only what the script starts by a bare name, so
  // the script names no program by its path. Its only slashes are in the three addresses and in
  // the path of `verify.yml`, each once and whole between its quotes, and in `/dev/null`. The
  // path is inside a `jq` program, where it is a text that is compared. It has no word that changes how a
  // name is found or that runs text as code, and no `$'`, which could spell a slash. A script
  // that built a path out of pieces of other values would pass this: that is left to the
  // reader of the diff.
  let bare = script;
  for (const known of [`"${READ_ADDRESS}"`, `"${RUN_ADDRESS}"`, `"${POST_ADDRESS}"`, `.path != "${VERIFY_PATH}"`, ">/dev/null"]) {
    expect(bare.split(known).length, known).toBe(2);
    bare = bare.replace(known, () => "");
  }
  expect(bare).not.toContain("/");
  expect(script).not.toMatch(/\b(?:command|exec|eval|source|builtin|enable|hash|PATH)\b|\$'/);
  // The script names the step of `verify` once, and in no other spelling.
  expect(script.split(`"${GATE_STEP}" as $step`).length).toBe(2);
  expect(script.split(/check needed jobs/i).length).toBe(3);
  expect(script.split("$step").length).toBe(4);
});

test("the reader refuses a character it would not see and a line that leaves the script", () => {
  const source = text();
  const script = readScript(source);
  expect(script.startsWith("set -euo pipefail\n")).toBe(true);
  expect(script.endsWith("\n")).toBe(true);
  expect(script.endsWith("\n\n")).toBe(false);
  // Any other line break, a tab and any character that is not ASCII, wherever they are.
  const lines = source.split("\n");
  for (const mark of ["\r", "\t", "\v", "\f", "\u0085", "\u00a0", "\u2028", "\u2029", "\ufeff", "\u00e9", "\u0000", "\u007f"]) {
    for (const index of [0, 12, 23, lines.length - 3]) {
      const changed = lines.map((line, at) => (at === index ? `${line}${mark}` : line)).join("\n");
      expect(() => readScript(changed)).toThrow("workflow: a character that is neither printable ASCII nor a newline");
    }
  }
  expect(() => readScript(source.replaceAll("\n", "\r\n"))).toThrow("workflow: a character that is neither printable ASCII nor a newline");
  // A changed number, a dropped clause, a moved permission and a comment that says something else.
  const before = "workflow: the text before the script is not the text held here";
  const swapped = (from, to) => {
    expect(source.split(from).length).toBe(2);
    return source.replace(from, to);
  };
  expect(() => readScript(swapped("run_attempt < 6", "run_attempt < 7"))).toThrow(before);
  expect(() => readScript(swapped("timeout-minutes: 5", "timeout-minutes: 50"))).toThrow(before);
  expect(() => readScript(swapped(" && github.event.workflow_run.head_repository.full_name == github.repository", ""))).toThrow(before);
  expect(() => readScript(swapped("permissions: {}\n", "permissions:\n  actions: write\n"))).toThrow(before);
  expect(() => readScript(swapped("    types: [completed]\n", "    types: [completed, requested]\n"))).toThrow(before);
  expect(() => readScript(swapped("        env:\n", "        continue-on-error: true\n        env:\n"))).toThrow(before);
  expect(() => readScript(swapped("at least 840 seconds", "at least 84 seconds"))).toThrow(before);
  // The group: not there, for every run at once, for each attempt apart, under the workflow
  // and not the job, and with the job that works cancelled by the next.
  const group = "    concurrency:\n      group: retry-missing-runner-${{ github.event.workflow_run.id }}\n      cancel-in-progress: false\n";
  expect(() => readScript(swapped(group, ""))).toThrow(before);
  expect(() => readScript(swapped("retry-missing-runner-${{ github.event.workflow_run.id }}", "retry-missing-runner"))).toThrow(before);
  expect(() => readScript(swapped("retry-missing-runner-${{ github.event.workflow_run.id }}", "retry-missing-runner-${{ github.event.workflow_run.id }}-${{ github.event.workflow_run.run_attempt }}"))).toThrow(before);
  expect(() => readScript(swapped("retry-missing-runner-${{ github.event.workflow_run.id }}", "retry-missing-runner-${{ github.run_id }}"))).toThrow(before);
  expect(() => readScript(swapped("cancel-in-progress: false", "cancel-in-progress: true"))).toThrow(before);
  expect(() => readScript(swapped(group, "").replace("\njobs:\n", `\n${group.replace(/^ {4}/gm, "")}\njobs:\n`))).toThrow(before);
  expect(() => readScript(`# one more line\n${source}`)).toThrow(before);
  // A key, a step or a job after the script, and a script whose first line is pushed in so
  // that YAML would end it at the next line.
  const outside = "workflow: a line outside the script";
  expect(() => readScript(`${source}        continue-on-error: true\n`)).toThrow(outside);
  expect(() => readScript(`${source}        shell: sh\n`)).toThrow(outside);
  expect(() => readScript(`${source}      - name: One more step\n        run: true\n`)).toThrow(outside);
  expect(() => readScript(`${source}  more:\n    runs-on: ubuntu-latest\n`)).toThrow(outside);
  expect(() => readScript(`${source}         true\n`)).toThrow(outside);
  expect(() => readScript(`${source} \n`)).toThrow(outside);
  expect(() => readScript(source.replace(`${HEAD}          set`, `${HEAD}            set`))).toThrow("workflow: the script does not start at ten spaces");
  // A second script, and none.
  expect(() => readScript(`${source}${OPENS.slice(1)}          true\n`)).toThrow("workflow: not one script");
  expect(() => readScript(source.replace(OPENS, "\n        run: >\n"))).toThrow("workflow: not one script");
  expect(() => readScript(`${source}\n`)).toThrow("workflow: the file does not end with one newline");
  expect(() => readScript(source.slice(0, -1))).toThrow("workflow: the file does not end with one newline");
  // A line inside the script is not refused: it is run, by the tests below.
  expect(readScript(`${source}          true\n`)).toBe(`${script}true\n`);
});

test("it waits for the workflow named verify, and its job has none of the names that verify's checks have", () => {
  const verify = readFileSync(`${repoRoot}/${VERIFY_PATH}`, "utf8");
  const source = text();
  const name = /^name: (.+)\n/.exec(verify)[1];
  expect(name).toBe("verify");
  expect(source).toContain(`\non:\n  workflow_run:\n    workflows: [${name}]\n    types: [completed]\n\npermissions: {}\n\njobs:\n`);
  // The script holds the run that it reads again to a path. It is the path, from the root of
  // the repository, of the file read here, whose `name` is the one the trigger waits for, and
  // no other file of the workflows has that name.
  expect(VERIFY_PATH).toBe(".github/workflows/verify.yml");
  expect(scriptOf(source).split(`.path != "${VERIFY_PATH}"`).length).toBe(2);
  const folder = `${repoRoot}/.github/workflows`;
  const named = readdirSync(folder).filter((file) => /^name: verify$/m.test(readFileSync(join(folder, file), "utf8")));
  expect(named).toEqual(["verify.yml"]);
  // This workflow's check appears on the newest commit of `main`, beside the checks of verify's
  // own run there. Its job's name is none of theirs, and its own name is not verify's.
  const job = /^ {4}name: (.+)$/m.exec(source)[1];
  expect(job).toBe("retry");
  expect(expectedJobs()).toEqual(["cell (ubuntu-latest, node 24)", "cell (ubuntu-latest, node 26)", "macos"]);
  expect([...expectedJobs(), "verify"]).not.toContain(job);
  expect(/^name: (.+)$/m.exec(source)[1]).toBe("retry-missing-runner");
  expect(/^name: (.+)$/m.exec(source)[1]).not.toBe(name);
});

// The job's condition, by the rules GitHub documents for expressions. This is a model of
// those rules and not GitHub: the condition itself runs only there. It knows the three kinds
// of clause that the condition has and throws on any other. A value that is not there is an
// empty string, as GitHub's page on contexts says, and a value that is there may be null.
// `==` between two strings ignores case. Between other kinds, and for `<`, each side becomes
// a number first: null and an empty string are 0, and any other string is a number only if
// it is one in JSON's own grammar. Otherwise it is NaN, which equals nothing and is below
// nothing.
const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
function starts(condition, github) {
  const whole = /^\$\{\{ (.+) \}\}$/.exec(condition);
  if (!whole) throw new Error("condition: not one expression");
  const value = (path) => {
    if (!path.startsWith("github.")) throw new Error(`condition: unknown value: ${path}`);
    return path.split(".").reduce((at, key) => (at !== null && typeof at === "object" && key in at ? at[key] : ""), { github });
  };
  const number = (item) => {
    if (item === null) return 0;
    if (typeof item === "number") return item;
    if (typeof item === "boolean") return Number(item);
    if (typeof item === "string") return item === "" ? 0 : JSON_NUMBER.test(item) ? Number(item) : Number.NaN;
    return Number.NaN;
  };
  const same = (left, right) => (typeof left === "string" && typeof right === "string" ? left.toLowerCase() === right.toLowerCase() : number(left) === number(right));
  const clauses = whole[1].split(" && ").map((clause) => {
    const word = /^([a-z_.]+) == '([^']*)'$/.exec(clause);
    if (word) return () => same(value(word[1]), word[2]);
    const below = /^([a-z_.]+) < (\d+)$/.exec(clause);
    if (below) return () => number(value(below[1])) < Number(below[2]);
    const equal = /^([a-z_.]+) == ([a-z_.]+)$/.exec(clause);
    if (equal) return () => same(value(equal[1]), value(equal[2]));
    throw new Error(`condition: unknown clause: ${clause}`);
  });
  return clauses.every((clause) => clause());
}

const REPO = "example-owner/example-repo";
const RUN_ID = "4242424242";

// What GitHub hands the workflow when an attempt of a `verify` run finishes.
const finished = (run = {}, repository = REPO) => ({
  repository,
  event: { workflow_run: { id: Number(RUN_ID), conclusion: "failure", run_attempt: 1, head_repository: { full_name: REPO }, ...run } },
});
// The same with one value of the run not there at all.
const lacking = (key, more = {}) => {
  const github = finished(more);
  expect(key in github.event.workflow_run).toBe(true);
  delete github.event.workflow_run[key];
  return github;
};

test("the job starts only for a red attempt below the sixth, of a run of this repository", () => {
  const condition = /^ {4}if: (.+)$/m.exec(text())[1];
  expect(condition).toBe(CONDITION);
  expect(condition.split(" && ").length).toBe(3);
  // Six tries in all, the first among them: after attempts 1 to 5 it may ask for one more,
  // and after the sixth it does not start, nor after any later one.
  for (const attempt of [1, 2, 3, 4, 5]) expect(starts(condition, finished({ run_attempt: attempt })), `attempt ${attempt}`).toBe(true);
  for (const attempt of [6, 7, 8, 60, 100]) expect(starts(condition, finished({ run_attempt: attempt })), `attempt ${attempt}`).toBe(false);
  // Only a run whose conclusion is `failure`. Every other conclusion, an empty one and none
  // do not start it. Which of them GitHub gives a run that someone cancelled is not held here.
  for (const conclusion of ["success", "cancelled", "skipped", "timed_out", "neutral", "action_required", "stale", "startup_failure", "", null]) {
    expect(starts(condition, finished({ conclusion })), `conclusion ${conclusion}`).toBe(false);
    expect(starts(condition, finished({ conclusion, run_attempt: 5 })), `conclusion ${conclusion}`).toBe(false);
  }
  // Never for a fork: the run's head repository is this repository.
  expect(starts(condition, finished({ head_repository: { full_name: "another-owner/example-repo" } }))).toBe(false);
  expect(starts(condition, finished({ head_repository: { full_name: "example-owner/another-repo" } }))).toBe(false);
  expect(starts(condition, finished({ head_repository: { full_name: `${REPO}-fork` } }))).toBe(false);
  expect(starts(condition, finished({ head_repository: null }))).toBe(false);
  expect(starts(condition, finished({ head_repository: {} }))).toBe(false);
  expect(starts(condition, finished({}, "example-owner/moved-repo"))).toBe(false);
  // The model's own rules, as GitHub documents them. `==` between two strings ignores case,
  // so a name or a conclusion in another case is the same one. A null is 0 in a comparison,
  // so a run whose attempt number is null is below the sixth: the script then makes no call,
  // since it has no attempt (the test of the three values).
  expect(starts(condition, finished({ head_repository: { full_name: REPO.toUpperCase() } }))).toBe(true);
  expect(starts(condition, finished({}, "Example-Owner/Example-Repo"))).toBe(true);
  expect(starts(condition, finished({ conclusion: "FAILURE" }))).toBe(true);
  expect(starts(condition, finished({ conclusion: "Failure", run_attempt: 6 }))).toBe(false);
  expect(starts(condition, finished({ run_attempt: null }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: "5" }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: "6" }))).toBe(false);
  expect(starts(condition, finished({ run_attempt: "five" }))).toBe(false);
  // A value that is not there at all is an empty string. An attempt that is not there is 0,
  // below the sixth, and the script again makes no call. A conclusion or a head repository
  // that is not there is no `failure` and no name of this repository.
  expect(starts(condition, lacking("run_attempt"))).toBe(true);
  expect(starts(condition, lacking("conclusion"))).toBe(false);
  expect(starts(condition, lacking("head_repository"))).toBe(false);
  expect(starts(condition, { repository: REPO, event: {} })).toBe(false);
  expect(starts(condition, { repository: REPO })).toBe(false);
  // An empty string and null part ways in one place: beside the text "0", two texts are
  // compared as texts, and null is compared as the number 0. So a head repository that is not
  // there is not a repository named "0", and one whose name is there and null is.
  const zero = (github) => ({ ...github, repository: "0" });
  expect(starts(condition, zero(lacking("head_repository")))).toBe(false);
  expect(starts(condition, zero(finished({ head_repository: {} })))).toBe(false);
  expect(starts(condition, zero(finished({ head_repository: { full_name: null } })))).toBe(true);
  // A text is a number only in JSON's own grammar: these spell five in other ways and are
  // none, so they are below nothing. The last three are JSON numbers.
  for (const attempt of ["0x5", "05", "+5", " 5", "5 ", "5.", ".5", "5,0", "Infinity", "NaN"]) {
    expect(starts(condition, finished({ run_attempt: attempt })), `attempt "${attempt}"`).toBe(false);
  }
  expect(starts(condition, finished({ run_attempt: "5.0" }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: "5e0" }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: "6e0" }))).toBe(false);
  // Each clause alone is not enough, at the last attempt that starts and at the first that does not.
  expect(starts(condition, finished({ run_attempt: 5 }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: 6 }))).toBe(false);
  expect(starts(condition, finished({ run_attempt: 5, head_repository: { full_name: "another-owner/example-repo" } }))).toBe(false);
  // The model throws on a clause it does not know, so a new clause fails here instead of being passed over.
  expect(() => starts(condition.replace(" < 6", " <= 6"), finished())).toThrow("condition: unknown clause");
  expect(() => starts(condition.replace("github.repository", "'example-owner/example-repo' || true"), finished())).toThrow("condition: unknown clause");
  expect(() => starts(condition.slice(4), finished())).toThrow("condition: not one expression");
});

// The stand-in for `gh`. It writes each call's arguments to a file of their own, the first call
// to `call-0`, and answers that call from `answer-0.out`, `answer-0.err` and `answer-0.status`:
// what it prints, what it says on stderr and how it exits. A call that has no answer is
// recorded too, and exits 97. It makes no request. It starts no program: it gives the two
// texts back with Bash's own `read` and `printf`, byte for byte, as long as they hold no NUL,
// and none of the answers made here does.
const STAND_IN = [
  "#!/bin/bash",
  "set -u",
  "n=0",
  'while [ -e "$GH_STAND_IN/call-$n" ]; do n=$((n + 1)); done',
  'if [ "$#" -gt 0 ]; then printf \'%s\\0\' "$@" > "$GH_STAND_IN/call-$n"; else : > "$GH_STAND_IN/call-$n"; fi',
  'if [ ! -e "$GH_STAND_IN/answer-$n.status" ]; then',
  '  echo "stand-in gh: no answer was made for call $n" >&2',
  "  exit 97",
  "fi",
  'IFS= read -r -d "" body < "$GH_STAND_IN/answer-$n.out" || :',
  'printf "%s" "$body"',
  'IFS= read -r -d "" err < "$GH_STAND_IN/answer-$n.err" || :',
  'printf "%s" "$err" >&2',
  'read -r status < "$GH_STAND_IN/answer-$n.status"',
  'exit "$status"',
  "",
].join("\n");

// The token that the bench gives the script, as GitHub gives it one. It is made up, and has
// the shape of no real token.
const TOKEN = "made-up-token-of-the-bench";

// A place to run the step's script: the script as the workflow has it, in a file, and a PATH
// that holds the stand-in `gh` and `jq` and nothing else. A program that the script names by
// a bare name is one of those two or is not found. One that it named by its path would start
// and the stand-in would not see it, so the second test holds that the script names none so.
// The text before the script is not looked at here: the tests above hold it. GitHub runs a
// step that names no shell as `bash -e <file>`. `answers` are the stand-in's, in the order of
// the calls. The environment is made here: the script gets its four values, the token among
// them, and nothing of the test's own environment reaches it. Its TMPDIR is a folder that the
// bench made for it, which Bash needs for the text it hands to `jq`. For the workflow's
// own script, every case also holds that the token's text is in no call and in nothing that
// the step prints. The bench's own test, the fifteenth, holds each of these for the bench itself.
function bench(onTestFinished, made) {
  const root = mkdtempSync(join(tmpdir(), "keel-retry-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const bash = onPath("bash");
  const bin = join(root, "bin");
  mkdirSync(bin);
  const temp = join(root, "tmp");
  mkdirSync(temp);
  writeFileSync(join(bin, "gh"), STAND_IN);
  chmodSync(join(bin, "gh"), 0o755);
  symlinkSync(onPath("jq"), join(bin, "jq"));
  const script = join(root, "step.sh");
  writeFileSync(script, scriptOf(made ?? text()));
  let cases = 0;
  return (answers, { attempt = "1", env } = {}) => {
    const dir = join(root, `case-${(cases += 1)}`);
    mkdirSync(dir);
    answers.forEach((answer, index) => {
      writeFileSync(join(dir, `answer-${index}.out`), answer.out ?? "");
      writeFileSync(join(dir, `answer-${index}.err`), answer.err ?? "");
      writeFileSync(join(dir, `answer-${index}.status`), `${answer.status ?? 0}\n`);
    });
    const given = env ?? { REPO, RUN_ID, RUN_ATTEMPT: attempt };
    const result = run(bash, ["-e", script], { cwd: dir, env: { GH_TOKEN: TOKEN, ...given, PATH: bin, GH_STAND_IN: dir, TMPDIR: temp } });
    const count = readdirSync(dir).filter((name) => name.startsWith("call-")).length;
    const calls = Array.from({ length: count }, (_, index) => readFileSync(join(dir, `call-${index}`), "utf8").split("\0").slice(0, -1));
    if (made === undefined) {
      expect(JSON.stringify(calls), "the token in a call").not.toContain(TOKEN);
      expect(result.stdout, "the token on stdout").not.toContain(TOKEN);
      expect(result.stderr, "the token on stderr").not.toContain(TOKEN);
    }
    return { ...result, calls };
  };
}

// The three calls the script may make, each in full: the jobs of that one attempt and the run
// itself, each read with no method named, which is a GET, and one POST that runs the failed
// jobs of the run again.
const read = (attempt = "1", repo = REPO, id = RUN_ID) => ["api", `repos/${repo}/actions/runs/${id}/attempts/${attempt}/jobs?per_page=100`];
const again = (repo = REPO, id = RUN_ID) => ["api", `repos/${repo}/actions/runs/${id}`];
const post = (repo = REPO, id = RUN_ID) => ["api", "--method", "POST", `repos/${repo}/actions/runs/${id}/rerun-failed-jobs`];
const AGAIN = again();
const POST = post();

// Job records as GitHub's API gives them, made here. No real run is copied.
const UBUNTU_24 = "cell (ubuntu-latest, node 24)";
const UBUNTU_26 = "cell (ubuntu-latest, node 26)";
const NEEDED = [UBUNTU_24, UBUNTU_26, "macos"];
const CREATED = Date.UTC(2026, 0, 5, 12, 0, 0);
const at = (seconds) => new Date(CREATED + seconds * 1000).toISOString().replace(".000Z", "Z");
const steps = (conclusion) => [{ name: "Set up job", status: "completed", conclusion, number: 1 }];
const record = (name, conclusion, more = {}) => ({
  name,
  status: "completed",
  conclusion,
  run_attempt: 1,
  created_at: at(0),
  started_at: at(4),
  completed_at: at(130),
  runner_id: 1000000001,
  runner_name: "GitHub Actions 1000000001",
  steps: steps(conclusion),
  ...more,
});
const green = (name, more) => record(name, "success", more);
// A job that waited for a runner until GitHub ended it: cancelled, runner 0, no runner's name,
// no steps.
const noRunner = (name, more = {}) =>
  record(name, "cancelled", { runner_id: 0, runner_name: "", steps: [], started_at: at(0), completed_at: at(902), ...more });
// A value of `undefined` leaves the key out of what is written, so it makes a record without it.
expect(JSON.stringify(noRunner("macos", { runner_id: undefined, runner_name: undefined }))).not.toMatch(/runner_id|runner_name/);
// The steps of `verify`'s own job when a needed job did not succeed: the three that
// `verify.yml` names, between the ones GitHub adds. The last of the three failed, and the
// step that would have cleaned up after Node was skipped. `change` gives a step another
// conclusion.
const GATE_STEPS = [
  ["Set up job", "success"],
  ["Checkout", "success"],
  ["Setup Node", "success"],
  [GATE_STEP, "failure"],
  ["Post Setup Node", "skipped"],
  ["Post Checkout", "success"],
  ["Complete job", "success"],
];
const gateSteps = (change = {}) => {
  for (const name of Object.keys(change)) expect(GATE_STEPS.map(([known]) => known)).toContain(name);
  return GATE_STEPS.map(([name, conclusion], index) => ({ name, status: "completed", conclusion: name in change ? change[name] : conclusion, number: index + 1 }));
};
const redVerify = record("verify", "failure", { created_at: at(902), started_at: at(905), completed_at: at(911), steps: gateSteps() });
const list = (jobs, more = {}) => ({ out: JSON.stringify({ total_count: jobs.length, jobs, ...more }) });
// The three jobs that `verify` needs, all green but the one given, then a red `verify`.
const withOne = (job) => {
  expect(NEEDED).toContain(job.name);
  return [...NEEDED.map((name) => (name === job.name ? job : green(name))), redVerify];
};
// The run as GitHub gives it when it is read once more and nothing has moved: this run, of
// `verify.yml`, still at that attempt, completed and failed.
const still = (attempt = "1", more = {}) => ({ out: JSON.stringify({ id: Number(RUN_ID), name: "verify", path: VERIFY_PATH, run_attempt: Number(attempt), status: "completed", conclusion: "failure", ...more }) });
const posted = { out: "{}" };
// The answers to the two calls after the job list, when nothing has moved.
const after = (attempt = "1") => [still(attempt), posted];

// The jobs of a later attempt. A job that ran again in it has its times in it. A success
// carried over from an earlier attempt has the new attempt's number and a new `created_at`,
// and its start and its end as they were: it ends before it was created. At the first attempt
// nothing is carried, and `carried` is a job that ran in it.
const inAttempt = (number) => {
  const begun = 3600 * (number - 1);
  const ran = { run_attempt: number, created_at: at(begun), started_at: at(begun + 4), completed_at: at(begun + 130) };
  const carried = (name) => green(name, number === 1 ? {} : { run_attempt: number, created_at: at(begun) });
  const missed = (name, more = {}) => noRunner(name, { run_attempt: number, created_at: at(begun), started_at: at(begun), completed_at: at(begun + 902), ...more });
  const verify = { ...redVerify, run_attempt: number, created_at: at(begun + 902), started_at: at(begun + 905), completed_at: at(begun + 911) };
  return { begun, ran, carried, missed, verify };
};

const said = (attempt, decision) => `retry-missing-runner: attempt ${attempt} of run ${RUN_ID}: ${decision}\n`;
// A retry is three calls in this order: the jobs, the run, the request.
const retried = (missed, of, attempt = "1") => ({
  status: 0,
  stdout: said(attempt, `retry, ${missed} of ${of} jobs besides verify never got a runner and the rest succeeded`),
  stderr: "",
  calls: [read(attempt), AGAIN, POST],
});
// A stop by the job list is one call.
const stopped = (reason, attempt = "1") => ({ status: 0, stdout: said(attempt, `stop, ${reason}`), stderr: "", calls: [read(attempt)] });
// A stop because the run has moved on is two.
const movedOn = (reason, attempt = "1") => ({ status: 0, stdout: said(attempt, `stop, ${reason}`), stderr: "", calls: [read(attempt), AGAIN] });
const others = (count, of) => `${count} of ${of} jobs besides verify neither succeeded nor went without a runner`;
const NONE_MISSED = "no job besides verify went without a runner";
const gates = (count) => `the list holds ${count} jobs named verify`;
const GATE_SHAPE = `verify did not fail at its step ${GATE_STEP} alone`;
// The fixed lines of a step that fails: they hold the attempt, the run and nothing of an answer.
const UNREAD = "fail, the job list could not be read";
const UNUSABLE = "fail, the job list cannot be used";
const RUN_UNREAD = "fail, the run could not be read";
const RUN_UNUSABLE = "fail, the run cannot be used";
const REFUSED = "fail, the request was refused";
// What `jq` says on stderr when the second read's answer is another run's or another workflow's.
const NOT_THIS_RUN = "the answer is not this run of verify";
const NO_RUN = "the answer holds no run";
// The exit statuses that a failed read or a refused request is given in these tests.
const EXITS = [1, 2, 4, 97, 255];
// A job's status, and a step's, when it is not `completed`: each other status GitHub has, an
// empty one, other cases, a space, and values that are no text or not there.
const NOT_COMPLETED = ["in_progress", "queued", "waiting", "pending", "requested", "", "Completed", "COMPLETED", "completed ", null, 0, true, undefined];
const NO_ENTRY = "the job list holds an entry that is no job with a name";

test("it asks once for the failed jobs when every job but verify succeeded or never got a runner", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // `macos` without a runner and the rest green: the two reads and one request, and nothing else.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()])).toEqual(retried(1, 3));
  // A cell without a runner, either of them.
  expect(step([list([noRunner(UBUNTU_24), green(UBUNTU_26), green("macos"), redVerify]), ...after()])).toEqual(retried(1, 3));
  expect(step([list([green(UBUNTU_24), noRunner(UBUNTU_26), green("macos"), redVerify]), ...after()])).toEqual(retried(1, 3));
  // `macos` and a cell, and all three.
  expect(step([list([noRunner(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()])).toEqual(retried(2, 3));
  expect(step([list([noRunner(UBUNTU_24), noRunner(UBUNTU_26), noRunner("macos"), redVerify]), ...after()])).toEqual(retried(3, 3));
  // Wherever `verify` is in the list, it is not counted among the jobs. What it did is held
  // since the first round of review: a `verify` that itself never got a runner, or that was
  // skipped, beside a job without a runner now stops it (the test of `verify`'s own job).
  expect(step([list([redVerify, noRunner("macos"), green(UBUNTU_26), green(UBUNTU_24)]), ...after()])).toEqual(retried(1, 3));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), noRunner("verify")]), ...after()])).toEqual(stopped(GATE_SHAPE));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record("verify", "skipped")]), ...after()])).toEqual(stopped(GATE_SHAPE));
  // Another repository, another run and another attempt: the line and all three addresses
  // take them from the environment.
  const elsewhere = { REPO: "another-owner/another-repo", RUN_ID: "77", RUN_ATTEMPT: "3" };
  expect(step([list(withOne(noRunner("macos"))), still("3", { id: 77 }), posted], { env: elsewhere })).toEqual({
    status: 0,
    stdout: "retry-missing-runner: attempt 3 of run 77: retry, 1 of 3 jobs besides verify never got a runner and the rest succeeded\n",
    stderr: "",
    calls: [read("3", elsewhere.REPO, "77"), again(elsewhere.REPO, "77"), post(elsewhere.REPO, "77")],
  });
  // No runner is a `runner_id` of 0, of null, or none at all, on each of the three jobs.
  for (const name of NEEDED) {
    const bare = noRunner(name);
    delete bare.runner_id;
    expect("runner_id" in bare).toBe(false);
    expect(step([list(withOne(noRunner(name, { runner_id: 0 }))), ...after()]), name).toEqual(retried(1, 3));
    expect(step([list(withOne(noRunner(name, { runner_id: null }))), ...after()]), name).toEqual(retried(1, 3));
    expect(step([list(withOne(bare)), ...after()]), name).toEqual(retried(1, 3));
  }
  // More jobs than `verify` needs today: the count of jobs without a runner has no upper end,
  // and every job of a list longer than ten is read, the last ones too.
  const extra = Array.from({ length: 9 }, (_, index) => `extra ${index + 1}`);
  expect(step([list([...NEEDED.map((name) => noRunner(name)), noRunner("extra 1"), redVerify]), ...after()])).toEqual(retried(4, 4));
  expect(step([list([...extra.map((name) => noRunner(name)), noRunner("macos"), redVerify]), ...after()])).toEqual(retried(10, 10));
  expect(step([list([...extra.map((name) => green(name)), green(UBUNTU_24), noRunner("macos"), redVerify]), ...after()])).toEqual(retried(1, 11));
  const twelfth = [...extra.map((name) => green(name)), green(UBUNTU_24), noRunner("macos"), record("extra 10", "failure"), redVerify];
  expect(twelfth.length).toBe(13);
  expect(step([list(twelfth), ...after()])).toEqual(stopped(others(1, 12)));
  // A job's name is text that a contributor to this repository can write. It reaches the
  // script as data: the script compares it with `verify` and never prints or runs it. The line
  // and the calls are what they are without it, whether the jobs of those names succeeded or
  // failed.
  const written = ["$(echo injected)", "`echo injected`", "'; echo injected; '", '"; echo injected; "', "::error::injected", "a\nretry, b", "--method DELETE", "*"];
  const count = written.length + 1;
  expect(step([list([...written.map((name) => green(name)), noRunner("macos"), redVerify]), ...after()])).toEqual(retried(1, count));
  expect(step([list([...written.map((name) => record(name, "failure")), noRunner("macos"), redVerify]), ...after()])).toEqual(stopped(others(count - 1, count)));
  // So is the name of a step of `verify`: it is compared and never printed.
  for (const name of written) {
    const named = { ...redVerify, steps: gateSteps().map((one) => (one.name === GATE_STEP ? { ...one, name } : one)) };
    expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), named]), ...after()]), name).toEqual(stopped(GATE_SHAPE));
  }
  // What the second read and the request print is not shown: the step's one line, printed
  // once GitHub took the request, is all of its output.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), still("1", { shown: "nowhere" }), { out: '{"shown":"nowhere"}' }])).toEqual(retried(1, 3));
}, NESTED_RUN_TIMEOUT_MS);

test("840 seconds without a runner is a missing runner, and 839 is not", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  expect(at(840)).toBe("2026-01-05T12:14:00Z");
  expect(at(839)).toBe("2026-01-05T12:13:59Z");
  // Each of the three jobs is held to it, with the other two green.
  for (const name of NEEDED) {
    const waited = (seconds) => withOne(noRunner(name, { completed_at: at(seconds) }));
    for (const seconds of [840, 841, 902, 3600, 86400]) expect(step([list(waited(seconds)), ...after()]), `${name}, ${seconds} s`).toEqual(retried(1, 3));
    // Below 840 seconds it is not a retry, whoever ended the job. A wait below zero is what a
    // job has that is carried over from an earlier attempt: its end lies before its new
    // `created_at` (the test of attempts 2 to 5).
    for (const seconds of [839, 838, 600, 30, 1, 0, -902]) expect(step([list(waited(seconds)), ...after()]), `${name}, ${seconds} s`).toEqual(stopped(others(1, 3)));
    // The wait is counted from `created_at`, not from `started_at`.
    const lateStart = noRunner(name, { started_at: at(100), completed_at: at(840) });
    const earlyStart = noRunner(name, { created_at: at(100), started_at: at(0), completed_at: at(939) });
    expect(step([list(withOne(lateStart)), ...after()]), name).toEqual(retried(1, 3));
    expect(step([list(withOne(earlyStart)), ...after()]), name).toEqual(stopped(others(1, 3)));
    // A time that cannot be read is not 840 seconds.
    for (const time of [null, "", "soon", "12:15:02", 1767615302, true, [], {}]) {
      const label = `${name}, ${JSON.stringify(time)}`;
      expect(step([list(withOne(noRunner(name, { completed_at: time }))), ...after()]), label).toEqual(stopped(others(1, 3)));
      expect(step([list(withOne(noRunner(name, { created_at: time }))), ...after()]), label).toEqual(stopped(others(1, 3)));
    }
    const timeless = noRunner(name);
    delete timeless.completed_at;
    expect(step([list(withOne(timeless)), ...after()]), name).toEqual(stopped(others(1, 3)));
    // A time counts only if it is the time it says: read and written again, it is the same
    // text. Each of these ends would be 840 seconds or more after the job was created if it
    // were read loosely: a sixtieth second, a day or an hour that its month or its day does
    // not have, another case, fewer digits, a space, a fraction and another zone.
    const ends = ["2026-01-05T12:13:60Z", "2026-02-31T12:00:00Z", "2026-01-32T12:00:00Z", "2026-01-05T24:00:00Z", "2026-13-05T12:14:00Z", "2026-01-05T12:14:00z", "2026-01-05t12:14:00Z", "2026-1-5T12:14:0Z", " 2026-01-05T12:14:00Z", "2026-01-05T12:14:00Z ", "2026-01-05T12:14:00.000Z", "2026-01-05T12:14:00+00:00", "2026-01-05 12:14:00Z", "2026-01-05T12:14Z"];
    for (const time of ends) expect(step([list(withOne(noRunner(name, { completed_at: time }))), ...after()]), `${name}, end ${time}`).toEqual(stopped(others(1, 3)));
    // And the same of the time the job was created, 902 seconds or more before its end.
    const begins = ["2026-01-05T11:59:60Z", "2025-12-36T12:00:00Z", "2025-11-31T12:00:00Z", "2026-01-04T24:00:00Z", "2026-01-05T12:00:00z", "2026-1-5T12:0:0Z", " 2026-01-05T12:00:00Z", "2026-01-05T12:00:00Z ", "2026-01-05T12:00:00.000Z", "2026-01-05T12:00:00+00:00"];
    for (const time of begins) expect(step([list(withOne(noRunner(name, { created_at: time }))), ...after()]), `${name}, begun ${time}`).toEqual(stopped(others(1, 3)));
  }
  // Each job is held to it alone: one at 840 does not carry one at 839, whichever two they are.
  for (const [short, long] of [[UBUNTU_24, "macos"], ["macos", UBUNTU_26], [UBUNTU_26, UBUNTU_24]]) {
    const pair = NEEDED.map((name) => (name === short ? noRunner(name, { completed_at: at(839) }) : name === long ? noRunner(name, { completed_at: at(840) }) : green(name)));
    expect(step([list([...pair, redVerify]), ...after()]), `${short} at 839 s`).toEqual(stopped(others(1, 3)));
  }
}, NESTED_RUN_TIMEOUT_MS);

test("it asks for nothing when a job failed, had a runner or had steps", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // `macos` failed on a runner.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), record("macos", "failure"), redVerify]), ...after()])).toEqual(stopped(others(1, 3)));
  // `macos` without a runner beside a cell that failed: every job, not any.
  expect(step([list([record(UBUNTU_24, "failure"), green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()])).toEqual(stopped(others(1, 3)));
  expect(step([list([green(UBUNTU_24), record(UBUNTU_26, "failure"), noRunner("macos"), redVerify]), ...after()])).toEqual(stopped(others(1, 3)));
  expect(step([list([noRunner(UBUNTU_24), noRunner(UBUNTU_26), record("macos", "failure"), redVerify]), ...after()])).toEqual(stopped(others(1, 3)));
  expect(step([list([record(UBUNTU_24, "failure"), record(UBUNTU_26, "failure"), noRunner("macos"), redVerify]), ...after()])).toEqual(stopped(others(2, 3)));
  // The same with the failed job first and last in the list.
  expect(step([list([redVerify, noRunner("macos"), green(UBUNTU_26), record(UBUNTU_24, "failure")]), ...after()])).toEqual(stopped(others(1, 3)));
  // Only a job named `verify`, to the letter, is left out: a job of a like name that failed stops it.
  for (const name of ["Verify", "VERIFY", "verify ", " verify", "verify (again)", "not verify", "verify2"]) {
    const jobs = [green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record(name, "failure"), redVerify];
    expect(step([list(jobs), ...after()]), `a job named "${name}"`).toEqual(stopped(others(1, 4)));
  }
  // A job with an empty name is no job with a name: since the first round of review the step
  // fails on it, where it stopped before (the test of the answers that hold no job list).
  const unnamed = step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record("", "failure"), redVerify]), ...after()]);
  expect({ ...unnamed, stderr: "" }).toEqual({ status: 5, stdout: said("1", UNUSABLE), stderr: "", calls: [read()] });
  expect(unnamed.stderr).toContain(NO_ENTRY);
  // On each of the three jobs, with the other two green:
  const second = { ...steps("cancelled")[0], name: "Run the checks", number: 2 };
  for (const name of NEEDED) {
    // A cancelled job that had a runner, with nothing else unlike a job that had none.
    for (const runner of [1, 1000000001, -1, "0", "", false, [], {}]) {
      expect(step([list(withOne(noRunner(name, { runner_id: runner }))), ...after()]), `${name}, runner_id ${JSON.stringify(runner)}`).toEqual(stopped(others(1, 3)));
    }
    // A cancelled job whose runner has a name, with nothing else unlike a job that had none.
    for (const runner of ["GitHub Actions 1000000001", "assigned", " ", "0", "null", 0, 1, false, [], {}]) {
      expect(step([list(withOne(noRunner(name, { runner_name: runner }))), ...after()]), `${name}, runner_name ${JSON.stringify(runner)}`).toEqual(stopped(others(1, 3)));
    }
    // A cancelled job that had steps, one, two or three, or whose steps are not a list at all.
    const absent = noRunner(name);
    delete absent.steps;
    for (const had of [steps("cancelled"), steps("success"), [...steps("cancelled"), second], [...steps("cancelled"), second, { ...second, number: 3 }], [{}], [null], [[]], null, 0, "", {}]) {
      expect(step([list(withOne(noRunner(name, { steps: had }))), ...after()]), `${name}, steps ${JSON.stringify(had)}`).toEqual(stopped(others(1, 3)));
    }
    expect(step([list(withOne(absent)), ...after()]), name).toEqual(stopped(others(1, 3)));
    // A job that someone cancelled while it ran: a runner, steps and a short time, all three.
    expect(step([list(withOne(record(name, "cancelled", { completed_at: at(45) }))), ...after()]), name).toEqual(stopped(others(1, 3)));
    // A job counts as one without a runner, or as a success, only if its status is
    // `completed`: a record that says both that it ended so and that it has not ended stops
    // it. The success is beside a job without a runner, on the next of the three.
    const next = NEEDED[(NEEDED.indexOf(name) + 1) % NEEDED.length];
    for (const status of NOT_COMPLETED) {
      const label = `${name}, status ${JSON.stringify(status)}`;
      expect(step([list(withOne(noRunner(name, { status }))), ...after()]), label).toEqual(stopped(others(1, 3)));
      const beside = NEEDED.map((one) => (one === name ? green(one, { status }) : one === next ? noRunner(one) : green(one)));
      expect(step([list([...beside, redVerify]), ...after()]), label).toEqual(stopped(others(1, 3)));
    }
  }
  // A job that has not ended has no conclusion, and stops it whatever its status says: on a
  // runner beside a job without one, and when it is otherwise like a job without a runner.
  for (const status of ["queued", "in_progress", "waiting", "pending", "requested"]) {
    const running = record(UBUNTU_24, null, { status, completed_at: null });
    expect(step([list([running, green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()]), status).toEqual(stopped(others(1, 3)));
    expect(step([list(withOne(noRunner("macos", { status, conclusion: null }))), ...after()]), status).toEqual(stopped(others(1, 3)));
  }
}, NESTED_RUN_TIMEOUT_MS);

// Every conclusion a job can have but `success` and `cancelled`, an empty one, none, and two
// that the jobs API does not give a job today. `abandoned` is a result GitHub has given in
// `needs.<job>.result`, as the test of `tools/ci/needs-check.mjs` says, which is another
// place: for a job that no runner took, the jobs API has said `cancelled`.
const OTHER_CONCLUSIONS = ["failure", "skipped", "timed_out", "neutral", "action_required", "stale", "startup_failure", "", null, "abandoned", "no_runner"];

test("it asks for nothing on any other conclusion, one that GitHub may add later included", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  expect(OTHER_CONCLUSIONS.length).toBe(11);
  for (const conclusion of OTHER_CONCLUSIONS) {
    const label = `conclusion ${JSON.stringify(conclusion)}`;
    // A job that is like one without a runner in all but its conclusion.
    const like = noRunner("macos", { conclusion });
    expect(step([list([green(UBUNTU_24), green(UBUNTU_26), like, redVerify]), ...after()]), label).toEqual(stopped(others(1, 3)));
    // A job on a runner with that conclusion, beside one that never got a runner.
    const beside = [record(UBUNTU_24, conclusion), green(UBUNTU_26), noRunner("macos"), redVerify];
    expect(step([list(beside), ...after()]), label).toEqual(stopped(others(1, 3)));
  }
  // A job with no conclusion at all, and a conclusion in another case or of another kind.
  const none = noRunner("macos");
  delete none.conclusion;
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), none, redVerify]), ...after()])).toEqual(stopped(others(1, 3)));
  for (const conclusion of ["Cancelled", "CANCELLED", "canceled", " cancelled", "cancelled ", 0, true, ["cancelled"]]) {
    const like = noRunner("macos", { conclusion });
    expect(step([list([green(UBUNTU_24), green(UBUNTU_26), like, redVerify]), ...after()])).toEqual(stopped(others(1, 3)));
  }
}, NESTED_RUN_TIMEOUT_MS);

test("it asks for nothing when no job went without a runner, or when the list is empty or short", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // Only `verify` is red, and all green.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), redVerify]), ...after()])).toEqual(stopped(NONE_MISSED));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), green("verify")]), ...after()])).toEqual(stopped(NONE_MISSED));
  // `verify` is left out of the count too: without a runner itself, it is no reason to retry.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), noRunner("verify")]), ...after()])).toEqual(stopped(NONE_MISSED));
  expect(step([list([redVerify]), ...after()])).toEqual(stopped(NONE_MISSED));
  // An empty list, whatever its count says.
  expect(step([list([]), ...after()])).toEqual(stopped("the job list is empty"));
  expect(step([list([], { total_count: 4 }), ...after()])).toEqual(stopped("the job list is empty"));
  // A list shorter than its count: a job that is not in it may have failed.
  const jobs = [green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify];
  expect(step([list(jobs), ...after()])).toEqual(retried(1, 3));
  expect(step([list(jobs, { total_count: 5 }), ...after()])).toEqual(stopped("the job list holds 4 of 5 jobs"));
  expect(step([list(jobs, { total_count: 101 }), ...after()])).toEqual(stopped("the job list holds 4 of 101 jobs"));
  expect(step([list(jobs.slice(1), { total_count: 4 }), ...after()])).toEqual(stopped("the job list holds 3 of 4 jobs"));
  // Nor is a list longer than its count the list that was asked for.
  expect(step([list(jobs, { total_count: 3 }), ...after()])).toEqual(stopped("the job list holds 4 of 3 jobs"));
  expect(step([list(jobs, { total_count: 0 }), ...after()])).toEqual(stopped("the job list holds 4 of 0 jobs"));
}, NESTED_RUN_TIMEOUT_MS);

test("a read that fails, or an answer that holds no job list, fails the step and asks for nothing", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const retry = list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]);
  expect(step([retry, ...after()])).toEqual(retried(1, 3));
  // The read fails, as `gh api` does on an error: it prints GitHub's answer and exits 1. The
  // step prints its one line, with the attempt, the run and a fixed reason that holds nothing
  // of the answer, exits as the read did and makes no second call.
  const refused = { out: '{"message":"Not Found","status":"404"}', err: "gh: Not Found (HTTP 404)\n" };
  for (const status of EXITS) {
    expect(step([{ ...refused, status }, ...after()])).toEqual({ status, stdout: said("1", UNREAD), stderr: refused.err, calls: [read()] });
    // Even when the failed read printed a list that would be a retry.
    expect(step([{ ...retry, err: "gh: failed\n", status }, ...after()])).toEqual({ status, stdout: said("1", UNREAD), stderr: "gh: failed\n", calls: [read()] });
    expect(step([{ status }, ...after()])).toEqual({ status, stdout: said("1", UNREAD), stderr: "", calls: [read()] });
  }
  // The line names the attempt and the run that it was started for.
  const elsewhere = { REPO: "another-owner/another-repo", RUN_ID: "77", RUN_ATTEMPT: "3" };
  expect(step([{ ...refused, status: 1 }, ...after("3")], { env: elsewhere })).toEqual({
    status: 1,
    stdout: "retry-missing-runner: attempt 3 of run 77: fail, the job list could not be read\n",
    stderr: refused.err,
    calls: [read("3", elsewhere.REPO, "77")],
  });
  // The answer is not JSON, or is not one JSON document.
  // The step then prints its one line and exits as `jq` did. An error that the program raises,
  // or that `jq` meets while it runs it, is status 5. Text that `jq` cannot parse is 5 on the
  // builds seen here, and 2 is allowed for a build that calls it a problem of its input.
  const failed = (answer, because, statuses = [5]) => {
    const result = step([answer, ...after()]);
    expect(result.calls, answer.out).toEqual([read()]);
    expect(statuses, `${answer.out} exited ${result.status}`).toContain(result.status);
    expect(result.stdout, answer.out).toBe(said("1", UNUSABLE));
    expect(result.stderr, answer.out).toMatch(because);
  };
  for (const out of ["not json", "<html></html>", "{", '{"total_count":4,"jobs":[', `${retry.out} trailing`]) {
    failed({ out }, /Invalid (?:numeric )?literal|Unfinished JSON term/, [2, 5]);
  }
  for (const out of ["", "\n", `${retry.out}\n${retry.out}`, `${retry.out}{}`]) failed({ out }, "the answer is not one JSON document");
  // It is JSON and has no job list: no object, no list, or no count that is a whole number of
  // 0 or more.
  const jobs = JSON.parse(retry.out).jobs;
  const shapes = [
    {},
    { message: "Not Found" },
    { total_count: 4 },
    { jobs },
    { total_count: "4", jobs },
    { total_count: null, jobs },
    { total_count: true, jobs },
    { total_count: [4], jobs },
    { total_count: -1, jobs },
    { total_count: -4, jobs },
    { total_count: 4.5, jobs },
    { total_count: 3.999, jobs },
    { total_count: 0.5, jobs: [] },
    { total_count: -1, jobs: [] },
    { total_count: 4, jobs: null },
    { total_count: 4, jobs: {} },
    { total_count: 4, jobs: "none" },
    { total_count: 0, jobs: 0 },
    [],
    jobs,
    [{ total_count: 4, jobs }],
    null,
    true,
    4,
    "jobs",
  ];
  for (const shape of shapes) failed({ out: JSON.stringify(shape) }, "the answer holds no job list");
  // A list with an entry that is no job with a name fails the step too, whatever else the
  // list holds: an entry that is no record, and a record whose name is not there, is empty or
  // is no text. Before the first round of review null and an empty record stopped it, as a
  // job of no name and no conclusion.
  const beside = (entry) => list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify, entry]);
  const nameless = green("macos");
  delete nameless.name;
  for (const entry of [4, "macos", true, [], null, {}, nameless, green(""), green(null), green(4), green(true), green(["macos"]), green({})]) failed(beside(entry), NO_ENTRY);
  // The job without a runner itself has no name, or the only entry is no record.
  for (const name of [undefined, "", null, 0]) failed(list(withOne(noRunner("macos")).map((job) => (job.name === "macos" ? { ...job, name } : job))), NO_ENTRY);
  failed(list([null]), NO_ENTRY);
  // Also in a list that is shorter than its count, which would stop it.
  failed(list([green(UBUNTU_24), null], { total_count: 5 }), NO_ENTRY);
}, NESTED_RUN_TIMEOUT_MS);

test("a refused re-run fails the step after exactly one request, with a line of its own and the request's exit status", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // The request comes first and the line after it: the line of a retry is printed only when
  // GitHub took the request. When it did not, the step prints one fixed line that begins with
  // "fail,", holds the attempt and the run and nothing of the answer, and exits as the request
  // did. It asks no second time. GitHub refuses with an answer and an error text, as when the
  // run is already running again, and the request fails without a word: at attempts 1 and 5
  // each with each exit status, and at attempts 2 to 4 each with one.
  const refusal = { out: '{"message":"This workflow is already running","status":"403"}', err: "gh: This workflow is already running (HTTP 403)\n" };
  let runs = 0;
  for (const attempt of ["1", "2", "3", "4", "5"]) {
    const { carried, missed, verify } = inAttempt(Number(attempt));
    const retry = list([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify]);
    const calls = [read(attempt), AGAIN, POST];
    expect(step([retry, still(attempt), posted], { attempt }), `attempt ${attempt}`).toEqual(retried(1, 3, attempt));
    for (const status of attempt === "1" || attempt === "5" ? [...EXITS, 22] : [Number(attempt) * 10]) {
      const label = `attempt ${attempt}, exit ${status}`;
      expect(step([retry, still(attempt), { ...refusal, status }, posted, posted], { attempt }), label).toEqual({ status, stdout: said(attempt, REFUSED), stderr: refusal.err, calls });
      expect(step([retry, still(attempt), { status }, posted, posted], { attempt }), label).toEqual({ status, stdout: said(attempt, REFUSED), stderr: "", calls });
      runs += 2;
    }
    // A refusal that prints what a taken request prints, and one that prints the line of a
    // retry itself: the step's line is still the fixed one.
    if (attempt !== "1" && attempt !== "5") continue;
    expect(step([retry, still(attempt), { ...posted, status: 1 }, posted], { attempt })).toEqual({ status: 1, stdout: said(attempt, REFUSED), stderr: "", calls });
    expect(step([retry, still(attempt), { out: retried(1, 3, attempt).stdout, err: retried(1, 3, attempt).stdout, status: 3 }, posted], { attempt })).toEqual({ status: 3, stdout: said(attempt, REFUSED), stderr: retried(1, 3, attempt).stdout, calls });
  }
  expect(runs).toBe(2 * 12 + 3 * 2);
  expect(said("1", REFUSED)).toBe(`retry-missing-runner: attempt 1 of run ${RUN_ID}: fail, the request was refused\n`);
  // When the stand-in has no answer for the request, the call is still counted, once.
  const retry = list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]);
  expect(step([retry, still()])).toEqual({ status: 97, stdout: said("1", REFUSED), stderr: "stand-in gh: no answer was made for call 2\n", calls: [read(), AGAIN, POST] });
  // Another repository and another run: the line names the run that it was started for.
  const elsewhere = { REPO: "another-owner/another-repo", RUN_ID: "77", RUN_ATTEMPT: "3" };
  expect(step([retry, still("3", { id: 77 }), { ...refusal, status: 1 }], { env: elsewhere })).toEqual({
    status: 1,
    stdout: "retry-missing-runner: attempt 3 of run 77: fail, the request was refused\n",
    stderr: refusal.err,
    calls: [read("3", elsewhere.REPO, "77"), again(elsewhere.REPO, "77"), post(elsewhere.REPO, "77")],
  });
}, NESTED_RUN_TIMEOUT_MS);

test("without the repository, the run or the attempt the script makes no call", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const retry = list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]);
  const all = { REPO, RUN_ID, RUN_ATTEMPT: "1" };
  expect(step([retry, ...after()], { env: all })).toEqual(retried(1, 3));
  for (const name of Object.keys(all)) {
    for (const value of [undefined, ""]) {
      const env = { ...all, [name]: value };
      if (value === undefined) delete env[name];
      const result = step([retry, ...after()], { env });
      expect(result.calls, name).toEqual([]);
      expect(result.status, name).not.toBe(0);
      expect(result.stdout, name).toBe("");
      expect(result.stderr, name).toContain(name);
    }
  }
}, NESTED_RUN_TIMEOUT_MS);

test("at attempts 2 to 5 it reads that attempt, with successes carried over as GitHub sends them, and asks or stops as at the first", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  for (const attempt of ["2", "3", "4", "5"]) {
    const number = Number(attempt);
    // A job that ran again in this attempt has its times in it. A success carried over from an
    // earlier attempt has the new attempt's number and a new `created_at`, and its start and
    // its end as they were: it ends before it was created.
    const { begun, ran, carried, missed, verify } = inAttempt(number);
    expect(Date.parse(carried("macos").completed_at)).toBeLessThan(Date.parse(carried("macos").created_at));
    const asks = (jobs, count) => expect(step([list(jobs), ...after(attempt)], { attempt }), `attempt ${attempt}`).toEqual(retried(count, 3, attempt));
    const stops = (jobs, reason, more) => expect(step([list(jobs, more), ...after(attempt)], { attempt }), `attempt ${attempt}`).toEqual(stopped(reason, attempt));
    // It asks: the address that is read names this attempt, up to the fifth, the last that the
    // job's condition starts.
    asks([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify], 1);
    asks([missed(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify], 2);
    asks([carried(UBUNTU_24), missed(UBUNTU_26, { completed_at: at(begun + 840) }), carried("macos"), verify], 1);
    // It stops, as at the first attempt: a job that failed on a runner, alone and beside a job
    // without one, 839 seconds, no job without a runner, an empty list and a short one.
    stops([carried(UBUNTU_24), carried(UBUNTU_26), record("macos", "failure", ran), verify], others(1, 3));
    stops([record(UBUNTU_24, "failure", ran), carried(UBUNTU_26), missed("macos"), verify], others(1, 3));
    stops([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos", { completed_at: at(begun + 839) }), verify], others(1, 3));
    stops([carried(UBUNTU_24), carried(UBUNTU_26), carried("macos"), verify], NONE_MISSED);
    stops([], "the job list is empty");
    stops([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify], "the job list holds 4 of 5 jobs", { total_count: 5 });
    // A limit of the rule. A job without a runner that is itself carried over, as when one of
    // two such jobs is run again by hand alone, would have that same shape: an end before its
    // new `created_at`, so a wait below zero. It stops the retry, though only a runner was
    // missing. GitHub has sent this shape for successes. For a job without a runner it is
    // made here by the same rule and has not been seen.
    const stale = noRunner(UBUNTU_24, { run_attempt: number, created_at: at(begun) });
    expect(Date.parse(stale.completed_at)).toBeLessThan(Date.parse(stale.created_at));
    stops([stale, carried(UBUNTU_26), missed("macos"), verify], others(1, 3));
  }
}, NESTED_RUN_TIMEOUT_MS);

test("the bench counts every call, stops at the first failed command and gives a script two programs and nothing of the test's own environment", ({ onTestFinished }) => {
  // Scripts made here, under the workflow's own text, run as the step's script is run above.
  const made = (...lines) => bench(onTestFinished, `${HEAD}${lines.map((line) => `          ${line}\n`).join("")}`);
  const fine = { out: "" };
  const quiet = { status: 0, stdout: "", stderr: "" };
  // Three calls are three, each with all of its arguments, in the order they were made.
  expect(made("gh api one", "gh two --method POST 'a b'", "gh")([fine, fine, fine])).toEqual({ ...quiet, calls: [["api", "one"], ["two", "--method", "POST", "a b"], []] });
  // `bash -e`: the script ends at the first command that fails, before the call after it.
  expect(made("false", "gh api one")([fine])).toEqual({ ...quiet, status: 1, calls: [] });
  expect(made("gh api one", "gh api two")([{ status: 3 }, fine])).toEqual({ ...quiet, status: 3, calls: [["api", "one"]] });
  // PATH holds `gh` and `jq`: any other program named by a bare name is not found.
  for (const program of ["cat", "ls", "curl", "touch", "env", "git", "sleep", "node"]) {
    const result = made(`${program} --version`, "gh api one")([fine]);
    expect(result.calls, program).toEqual([]);
    expect(result.status, program).toBe(127);
    expect(result.stdout, program).toBe("");
    expect(result.stderr, program).toContain(`${program}: command not found`);
  }
  expect(made("jq --version")([]).stdout).toMatch(/^jq-\d/);
  // The script's environment is the one made for it: its four values, the made-up token among
  // them, and of the test's own nothing. The test's own TMPDIR, set here to a text that is no
  // folder, is not the script's: the script's is a folder named `tmp` that the bench made.
  const before = process.env.TMPDIR;
  const folder = tmpdir();
  const restore = () => {
    if (before === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = before;
  };
  process.env.KEEL_RETRY_PROBE = "set by the test";
  onTestFinished(() => {
    delete process.env.KEEL_RETRY_PROBE;
    restore();
  });
  const own = made('echo "$TMPDIR"');
  process.env.TMPDIR = "/keel-retry-probe/the-test's-own";
  const told = own([]);
  restore();
  expect({ ...told, stdout: "" }).toEqual({ ...quiet, calls: [] });
  expect(told.stdout).toMatch(/\/keel-retry-[^/]+\/tmp\n$/);
  expect(told.stdout.startsWith(folder)).toBe(true);
  expect(told.stdout).not.toContain("keel-retry-probe");
  expect(statSync(told.stdout.slice(0, -1)).isDirectory()).toBe(true);
  const shown = 'echo "${KEEL_RETRY_PROBE-none} ${HOME-none} ${GH_TOKEN-none} ${REPO-none} ${RUN_ID-none} ${RUN_ATTEMPT-none}"';
  expect(made(shown)([], { attempt: "4" })).toEqual({ ...quiet, stdout: `none none ${TOKEN} ${REPO} ${RUN_ID} 4\n`, calls: [] });
  // Exactly those four: every name that the script's shell has to hand on is one of the four,
  // one of the three that the bench adds to find its programs, its answers and its folder for
  // temporary files, or one that the shell sets by itself.
  const names = made("export -p")([]);
  expect({ ...names, stdout: "" }).toEqual({ ...quiet, calls: [] });
  const exported = names.stdout.split("\n").filter((line) => line !== "").map((line) => /^declare -x ([A-Za-z_][A-Za-z0-9_]*)(?:=.*)?$/.exec(line)?.[1] ?? line);
  const shells = ["OLDPWD", "PWD", "SHLVL", "_"];
  const given = ["GH_STAND_IN", "GH_TOKEN", "PATH", "REPO", "RUN_ATTEMPT", "RUN_ID", "TMPDIR"];
  expect(exported.filter((name) => !shells.includes(name)).sort()).toEqual(given.sort());
  // And no value of the test's own environment is among the values handed on, whatever its name.
  const values = made("export -p")([]).stdout;
  expect(values).not.toContain("set by the test");
  expect(values).not.toContain("keel-retry-probe");
}, NESTED_RUN_TIMEOUT_MS);

test("verify.yml has one job named verify, and in it the one step named Check needed jobs is the one that runs the needs check", () => {
  // The script holds the job named `verify` to a failure at its step `Check needed jobs`. A
  // new name for the job or for the step in `verify.yml` would end every retry with a stop
  // and no word elsewhere, so it turns this test red. This reads the one shape `verify.yml`
  // has, and is not a YAML parser: the jobs start two spaces in under `jobs:`, a job's name
  // is four spaces in and its steps start six spaces in.
  const verify = readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8");
  const parts = verify.split("\njobs:\n");
  expect(parts.length).toBe(2);
  const jobs = parts[1].split(/^(?= {2}[A-Za-z_][A-Za-z0-9_-]*:\n)/m);
  expect(jobs.length).toBe(3);
  for (const job of jobs) expect(job.split(/^ {4}name: /m).length, job.split("\n")[0]).toBe(2);
  const named = jobs.filter((job) => /^ {4}name: verify$/m.test(job));
  expect(named.length).toBe(1);
  expect(named[0].startsWith("  verify:\n")).toBe(true);
  const stepsOf = named[0].split(/^(?= {6}- name: )/m).slice(1);
  // (`step` is the bench's name in the tests around this one, so these are `entry`.)
  expect(stepsOf.map((entry) => /^ {6}- name: (.+)\n/.exec(entry)[1])).toEqual(["Checkout", "Setup Node", GATE_STEP]);
  const gate = stepsOf.filter((entry) => entry.startsWith(`      - name: ${GATE_STEP}\n`));
  expect(gate.length).toBe(1);
  expect(gate[0]).toBe(`      - name: ${GATE_STEP}\n        env:\n          NEEDS: \${{ toJSON(needs) }}\n        run: node tools/ci/needs-check.mjs\n`);
  expect(verify.split("tools/ci/needs-check.mjs").length).toBe(2);
  // The steps that the made `verify` of these tests has are those three, in that order,
  // between the ones GitHub adds.
  expect(GATE_STEPS.map(([name]) => name)).toEqual(["Set up job", "Checkout", "Setup Node", GATE_STEP, "Post Setup Node", "Post Checkout", "Complete job"]);
});

// A run's status when it is not `completed`, and its conclusion when it is not `failure`.
const RUN_STATUSES = ["queued", "in_progress", "requested", "waiting", "pending", "", "Completed", "COMPLETED", "completed ", " completed"];
const RUN_CONCLUSIONS = ["success", "cancelled", "skipped", "timed_out", "neutral", "action_required", "stale", "startup_failure", "", null, "Failure", "FAILURE", "failure ", " failure"];

test("before it asks, it reads the run once more, and asks only if the answer is this run of verify.yml, still at that attempt, completed and failed", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const retry = list(withOne(noRunner("macos")));
  // A retry is three calls in this order: the jobs of the attempt, the run at its own address,
  // which gives it as it is now, and the request. A stop by the job list reads the run not at
  // all: every stop of the other tests is one call, and so is this one.
  expect(step([retry, still(), posted])).toEqual(retried(1, 3));
  expect(step([list(withOne(record("macos", "failure"))), still(), posted])).toEqual(stopped(others(1, 3)));
  for (const attempt of ["1", "2", "3", "4", "5"]) {
    const number = Number(attempt);
    const { carried, missed, verify } = inAttempt(number);
    const jobs = list([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify]);
    expect(step([jobs, still(attempt), posted], { attempt }), `attempt ${attempt}`).toEqual(retried(1, 3, attempt));
    // The run is at another attempt: the next, a later one, the sixth, and an earlier one.
    // It stops after two calls, with a reason of its own.
    for (const now of new Set([number + 1, number + 2, 6, 7, 60, number - 1, 0, number * 10, number * 10 + number, -number, number + 0.5])) {
      expect(now).not.toBe(number);
      expect(step([jobs, still(attempt, { run_attempt: now }), posted], { attempt }), `attempt ${attempt}, now ${now}`).toEqual(movedOn(`the run has moved on to attempt ${now}`, attempt));
    }
    // What was seen a moment after a request: the old attempt's number still, with the status
    // `queued` and no conclusion. And a run that is completed at that attempt and green.
    expect(step([jobs, still(attempt, { status: "queued", conclusion: null }), posted], { attempt })).toEqual(movedOn("the run is no longer completed", attempt));
    expect(step([jobs, still(attempt, { conclusion: "success" }), posted], { attempt })).toEqual(movedOn("the run no longer ends in failure", attempt));
    // All three are needed, and the first that is not so gives the reason.
    expect(step([jobs, still(attempt, { run_attempt: number + 1, status: "in_progress", conclusion: null }), posted], { attempt })).toEqual(movedOn(`the run has moved on to attempt ${number + 1}`, attempt));
    expect(step([jobs, still(attempt, { run_attempt: number + 1, conclusion: "success" }), posted], { attempt })).toEqual(movedOn(`the run has moved on to attempt ${number + 1}`, attempt));
    expect(step([jobs, still(attempt, { status: "in_progress", conclusion: "success" }), posted], { attempt })).toEqual(movedOn("the run is no longer completed", attempt));
    // At each attempt, each other status, beside either conclusion: the run is not completed.
    for (const status of RUN_STATUSES) {
      for (const conclusion of [null, "failure"]) {
        expect(step([jobs, still(attempt, { status, conclusion }), posted], { attempt }), `attempt ${attempt}, status ${status}`).toEqual(movedOn("the run is no longer completed", attempt));
      }
    }
    // At each attempt, the run is completed at it with each other conclusion, an empty one or
    // none.
    for (const conclusion of RUN_CONCLUSIONS) {
      expect(step([jobs, still(attempt, { conclusion }), posted], { attempt }), `attempt ${attempt}, conclusion ${conclusion}`).toEqual(movedOn("the run no longer ends in failure", attempt));
    }
    // At each attempt, an answer that is another run's, or another workflow's, cannot be used:
    // the step fails with its one line after two calls.
    for (const more of [{ id: Number(RUN_ID) + 1 }, { path: ".github/workflows/retry-missing-runner.yml" }]) {
      const result = step([jobs, still(attempt, more), posted], { attempt });
      expect({ ...result, stderr: "" }, `attempt ${attempt}, ${JSON.stringify(more)}`).toEqual({ status: 5, stdout: said(attempt, RUN_UNUSABLE), stderr: "", calls: [read(attempt), AGAIN] });
      expect(result.stderr).toContain(NOT_THIS_RUN);
    }
    // At each attempt, a run whose attempt is a text, and one with no conclusion at all.
    for (const shape of [{ run_attempt: attempt }, { conclusion: undefined }]) {
      const result = step([jobs, still(attempt, shape), posted], { attempt });
      expect({ ...result, stderr: "" }, `attempt ${attempt}, ${JSON.stringify(shape)}`).toEqual({ status: 5, stdout: said(attempt, RUN_UNUSABLE), stderr: "", calls: [read(attempt), AGAIN] });
      expect(result.stderr).toContain(NO_RUN);
    }
  }
  expect(RUN_STATUSES.length).toBe(10);
  expect(RUN_CONCLUSIONS.length).toBe(14);
  expect("conclusion" in JSON.parse(still("1", { conclusion: undefined }).out)).toBe(false);
  // Another repository and another run: the second address takes both from the environment.
  const elsewhere = { REPO: "another-owner/another-repo", RUN_ID: "77", RUN_ATTEMPT: "3" };
  expect(step([retry, still("4", { id: 77 }), posted], { env: elsewhere })).toEqual({
    status: 0,
    stdout: "retry-missing-runner: attempt 3 of run 77: stop, the run has moved on to attempt 4\n",
    stderr: "",
    calls: [read("3", elsewhere.REPO, "77"), again(elsewhere.REPO, "77")],
  });
  // The second read fails: the step prints its one line, exits as the read did and makes no
  // request, even when the failed read printed a run at which it would ask.
  const unread = (status, stderr) => ({ status, stdout: said("1", RUN_UNREAD), stderr, calls: [read(), AGAIN] });
  const refused = { out: '{"message":"Not Found","status":"404"}', err: "gh: Not Found (HTTP 404)\n" };
  for (const status of EXITS) {
    expect(step([retry, { ...refused, status }, posted])).toEqual(unread(status, refused.err));
    expect(step([retry, { ...still(), err: "gh: failed\n", status }, posted])).toEqual(unread(status, "gh: failed\n"));
    expect(step([retry, { status }, posted])).toEqual(unread(status, ""));
  }
  expect(step([retry])).toEqual(unread(97, "stand-in gh: no answer was made for call 1\n"));
  // The answer to the second read is not one JSON object that is this run of `verify.yml`, with
  // an attempt that is a number, a status that is a text and a conclusion that is a text or
  // null: the step prints its one line, exits as `jq` did and makes no request.
  const failed = (out, because, statuses = [5]) => {
    const result = step([retry, { out }, posted]);
    expect(result.calls, out).toEqual([read(), AGAIN]);
    expect(statuses, `${out} exited ${result.status}`).toContain(result.status);
    expect(result.stdout, out).toBe(said("1", RUN_UNUSABLE));
    expect(result.stderr, out).toMatch(because);
    return result;
  };
  for (const out of ["not json", "<html></html>", "{", '{"run_attempt":1,', `${still().out} trailing`]) failed(out, /Invalid (?:numeric )?literal|Unfinished JSON term/, [2, 5]);
  for (const out of ["", "\n", `${still().out}\n${still().out}`, `${still().out}{}`]) failed(out, "the answer is not one JSON document");
  const now = JSON.parse(still().out);
  const lacks = (key) => {
    const copy = { ...now };
    delete copy[key];
    return copy;
  };
  // No record at all.
  for (const shape of [[], [now], null, true, 1, "completed"]) failed(JSON.stringify(shape), NO_RUN);
  // A record that is this run of `verify.yml`, with a field that is not there or is of another kind.
  const shapes = [
    lacks("run_attempt"),
    lacks("status"),
    lacks("conclusion"),
    { ...now, run_attempt: "1" },
    { ...now, run_attempt: null },
    { ...now, run_attempt: true },
    { ...now, run_attempt: [1] },
    { ...now, status: null },
    { ...now, status: 4 },
    { ...now, status: true },
    { ...now, status: ["completed"] },
    { ...now, conclusion: 4 },
    { ...now, conclusion: false },
    { ...now, conclusion: ["failure"] },
    { ...now, conclusion: {} },
  ];
  for (const shape of shapes) failed(JSON.stringify(shape), NO_RUN);
  // A record that is not this run of `verify.yml`: its `id` is no number or another run's, or
  // its `path` is not to the letter the path of `verify.yml`. The step fails on it before it
  // looks at anything else in the answer. The id: the next run's, the one before, another, 0,
  // the same digits below zero, with one more digit and with one less, a half more, the id as a
  // text, null, none at all, and other kinds.
  const id = Number(RUN_ID);
  expect(now).toEqual({ id, name: "verify", path: VERIFY_PATH, run_attempt: 1, status: "completed", conclusion: "failure" });
  const another = (shape, label) => {
    const result = failed(JSON.stringify(shape), NOT_THIS_RUN);
    expect(result.status, label).toBe(5);
    expect(result.stderr, label).not.toContain(NO_RUN);
  };
  for (const other of [id + 1, id - 1, 77, 0, -id, id * 10, Math.floor(id / 10), id + 0.5, RUN_ID, "", null, true, [id]]) {
    another({ ...now, id: other }, `id ${JSON.stringify(other)}`);
  }
  another(lacks("id"), "no id");
  // The path: another workflow's, this workflow's own, another case, a branch after an `@`,
  // another ending, a part of it, more before it or after it, an empty one, null, none at all,
  // and other kinds.
  const paths = [
    ".github/workflows/retry-missing-runner.yml",
    ".github/workflows/other.yml",
    ".github/workflows/Verify.yml",
    ".GITHUB/WORKFLOWS/VERIFY.YML",
    ".github/workflows/verify.yml@main",
    ".github/workflows/verify.yml@refs/heads/main",
    ".github/workflows/verify.yaml",
    ".github/workflows/verify",
    "github/workflows/verify.yml",
    "./.github/workflows/verify.yml",
    "another/.github/workflows/verify.yml",
    "verify.yml",
    ".github/workflows/verify.yml ",
    " .github/workflows/verify.yml",
    "",
    null,
    true,
    [VERIFY_PATH],
  ];
  for (const path of paths) another({ ...now, path }, `path ${JSON.stringify(path)}`);
  another(lacks("path"), "no path");
  // Records with neither: an empty one, GitHub's answer to a run that is not there, and the
  // job list, where the run was asked for.
  for (const shape of [{}, { message: "Not Found" }, JSON.parse(retry.out), { run_attempt: 1, status: "completed", conclusion: "failure" }]) another(shape, JSON.stringify(shape).slice(0, 40));
  // Before it looks at anything else: another run's record fails the step whatever else it
  // says, where this run's would stop it or ask, and whatever else it lacks.
  for (const wrong of [{ id: id + 1 }, { path: ".github/workflows/other.yml" }, { id: id + 1, path: ".github/workflows/other.yml" }]) {
    for (const more of [{ run_attempt: 2 }, { status: "queued", conclusion: null }, { conclusion: "success" }, { run_attempt: "1" }, { conclusion: undefined }]) {
      another({ ...now, ...more, ...wrong }, `${JSON.stringify(wrong)} with ${JSON.stringify(more)}`);
    }
  }
  // The path and the id are what is held, not the run's `name`: a contributor can give another
  // workflow file the name `verify`, and not the path of this one.
  expect(step([retry, still("1", { name: "another name" }), posted])).toEqual(retried(1, 3));
  expect(step([retry, still("1", { name: undefined }), posted])).toEqual(retried(1, 3));
}, NESTED_RUN_TIMEOUT_MS);

test("it asks only when the one job named verify failed at its step Check needed jobs and at no other", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const beside = (...verifies) => list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), ...verifies]);
  const asks = (verifies, label) => expect(step([beside(...verifies), ...after()]), label).toEqual(retried(1, 3));
  const stops = (verifies, reason, label) => expect(step([beside(...verifies), ...after()]), label).toEqual(stopped(reason));
  asks([redVerify]);
  // No job named `verify`, and two or three of them, whatever each did and wherever they are.
  stops([], gates(0));
  stops([redVerify, redVerify], gates(2));
  stops([redVerify, green("verify")], gates(2));
  stops([green("verify"), redVerify], gates(2));
  stops([redVerify, noRunner("verify")], gates(2));
  stops([redVerify, redVerify, redVerify], gates(3));
  expect(step([list([redVerify, green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()])).toEqual(stopped(gates(2)));
  // The one `verify` did not fail: every other conclusion, with the steps of a failed one.
  for (const conclusion of ["success", "cancelled", "skipped", "timed_out", "neutral", "action_required", "stale", "startup_failure", "", null, undefined, "Failure", "FAILURE", "failure ", 0, true]) {
    stops([{ ...redVerify, conclusion }], GATE_SHAPE, `conclusion ${JSON.stringify(conclusion)}`);
  }
  // It never got a runner itself, or was skipped, as GitHub would give those.
  stops([noRunner("verify")], GATE_SHAPE);
  stops([record("verify", "skipped", { steps: [] })], GATE_SHAPE);
  // It says that it failed and that it has not ended.
  for (const status of NOT_COMPLETED) {
    stops([{ ...redVerify, status }], GATE_SHAPE, `status ${JSON.stringify(status)}`);
  }
  // Its steps. It asks when every step is completed and has a name, exactly one is named
  // `Check needed jobs` and that one failed, and every other one succeeded or was skipped: with
  // the steps GitHub adds, alone, and with the other steps skipped.
  const withSteps = (made) => ({ ...redVerify, steps: made });
  const renamed = (name) => gateSteps().map((one) => (one.name === GATE_STEP ? { ...one, name } : one));
  asks([withSteps(gateSteps())]);
  asks([withSteps([{ name: GATE_STEP, status: "completed", conclusion: "failure", number: 1 }])]);
  asks([withSteps(gateSteps({ "Post Checkout": "skipped", "Post Setup Node": "success" }))]);
  asks([withSteps(gateSteps({ "Set up job": "skipped", Checkout: "skipped", "Setup Node": "skipped", "Post Setup Node": "skipped", "Post Checkout": "skipped", "Complete job": "skipped" }))]);
  // That step ended in any other way than `failure`. Since the second round of review it
  // stops on each: before it, a step that was cancelled, timed out or had no conclusion asked.
  for (const conclusion of ["cancelled", "timed_out", null, "", "success", "skipped", "neutral", "action_required", "Failure", "FAILURE", "failure ", " failure", undefined, 0, true, ["failure"]]) {
    const made = gateSteps({ [GATE_STEP]: conclusion });
    expect("conclusion" in JSON.parse(JSON.stringify(made[3]))).toBe(conclusion !== undefined);
    stops([withSteps(made)], GATE_SHAPE, `the step ended ${JSON.stringify(conclusion)}`);
  }
  // Every step is completed. That step with each status that is not `completed` stops it, and
  // so does another step, the checkout, with each. A step that has not ended has no
  // conclusion: that step so, and the first step, the skipped one and the last so.
  const withStatus = (name, status, more = {}) => {
    const made = gateSteps().map((one) => (one.name === name ? { ...one, status, ...more } : one));
    expect(made.filter((one) => one.status !== "completed").length).toBe(1);
    return made;
  };
  for (const status of NOT_COMPLETED) {
    const label = `status ${JSON.stringify(status)}`;
    stops([withSteps(withStatus(GATE_STEP, status))], GATE_SHAPE, `${GATE_STEP}, ${label}`);
    stops([withSteps(withStatus("Checkout", status))], GATE_SHAPE, `Checkout, ${label}`);
  }
  for (const status of ["in_progress", "queued"]) {
    for (const name of [GATE_STEP, "Set up job", "Post Setup Node", "Complete job"]) {
      stops([withSteps(withStatus(name, status, { conclusion: null }))], GATE_SHAPE, `${name}, status ${status}, no conclusion`);
    }
  }
  // That step is there a second time, green, skipped and failed: before the first and after
  // it, and as the first and the last step of all.
  for (const conclusion of ["success", "skipped", "failure"]) {
    const second = { name: GATE_STEP, status: "completed", conclusion, number: 99 };
    const label = `a second ${GATE_STEP}, ${conclusion}`;
    stops([withSteps(gateSteps().flatMap((one) => (one.name === GATE_STEP ? [second, one] : [one])))], GATE_SHAPE, `${label}, before`);
    stops([withSteps(gateSteps().flatMap((one) => (one.name === GATE_STEP ? [one, second] : [one])))], GATE_SHAPE, `${label}, after`);
    if (conclusion !== "success") continue;
    stops([withSteps([second, ...gateSteps()])], GATE_SHAPE, `${label}, first`);
    stops([withSteps([...gateSteps(), second])], GATE_SHAPE, `${label}, last`);
  }
  // A step with no name, an empty one and one that is no text, each green, in the middle of
  // the steps. A step with no name and with an empty one also as the first step and the last,
  // and skipped.
  const unnamed = (name, conclusion, place) => {
    const made = gateSteps();
    made.splice(place, 0, { name, status: "completed", conclusion, number: 98 });
    expect(made.length).toBe(8);
    expect("name" in JSON.parse(JSON.stringify(made[place]))).toBe(name !== undefined);
    stops([withSteps(made)], GATE_SHAPE, `a step named ${JSON.stringify(name)}, ${conclusion}, in place ${place}`);
  };
  for (const name of [undefined, "", null, 4, true, ["Checkout"], {}]) unnamed(name, "success", 4);
  for (const name of [undefined, ""]) {
    unnamed(name, "success", 0);
    unnamed(name, "success", 7);
    unnamed(name, "skipped", 4);
  }
  // It stops when another step did not succeed, beside that one or without it: each of the
  // other six, in each way.
  for (const [name] of GATE_STEPS.filter(([name]) => name !== GATE_STEP)) {
    for (const conclusion of ["failure", "cancelled", "timed_out", null, "", "Success", "Skipped", "neutral"]) {
      const label = `${name} ended ${JSON.stringify(conclusion)}`;
      stops([withSteps(gateSteps({ [name]: conclusion }))], GATE_SHAPE, label);
      stops([withSteps(gateSteps({ [name]: conclusion, [GATE_STEP]: "skipped" }))], GATE_SHAPE, label);
      stops([withSteps(gateSteps({ [name]: conclusion, [GATE_STEP]: "success" }))], GATE_SHAPE, label);
    }
  }
  // A checkout that failed, as GitHub would give it: the steps after it skipped.
  stops([withSteps(gateSteps({ Checkout: "failure", "Setup Node": "skipped", [GATE_STEP]: "skipped" }))], GATE_SHAPE);
  // No step failed at all, though the job says it did.
  stops([withSteps(gateSteps({ [GATE_STEP]: "success" }))], GATE_SHAPE);
  stops([withSteps(gateSteps({ [GATE_STEP]: "skipped" }))], GATE_SHAPE);
  // The step that failed has another name, a like one included, or the name is there twice.
  for (const name of ["Checkout", "check needed jobs", "CHECK NEEDED JOBS", "Check needed jobs ", " Check needed jobs", "Check needed job", "Check needed jobs (again)", "", null, undefined, 4, ["Check needed jobs"]]) {
    stops([withSteps(renamed(name))], GATE_SHAPE, `a step named ${JSON.stringify(name)}`);
  }
  const twice = gateSteps().flatMap((one) => (one.name === GATE_STEP ? [one, { ...one, number: 99 }] : [one]));
  expect(twice.length).toBe(8);
  stops([withSteps(twice)], GATE_SHAPE);
  // Its steps are no list, an empty one, or hold an entry that is no step.
  for (const made of [[], null, undefined, 0, "", {}, "Check needed jobs", [null], [4], ["Check needed jobs"], [[]], [...gateSteps(), null], [...gateSteps(), "Complete job"], [{}]]) {
    stops([withSteps(made)], GATE_SHAPE, `steps ${JSON.stringify(made)}`);
  }
  // The other reasons come first: a job that failed and no job without a runner give theirs,
  // whatever `verify` looks like.
  expect(step([list([record(UBUNTU_24, "failure"), green(UBUNTU_26), noRunner("macos"), green("verify")]), ...after()])).toEqual(stopped(others(1, 3)));
  expect(step([list([record(UBUNTU_24, "failure"), green(UBUNTU_26), noRunner("macos")]), ...after()])).toEqual(stopped(others(1, 3)));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos")]), ...after()])).toEqual(stopped(NONE_MISSED));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), redVerify, redVerify]), ...after()])).toEqual(stopped(NONE_MISSED));
  // The same at the last attempt that starts, with the successes carried over. The test of
  // attempts 2 to 5 holds more of it at each of them.
  const { carried, missed, verify } = inAttempt(5);
  const fifth = (...verifies) => step([list([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), ...verifies]), ...after("5")], { attempt: "5" });
  expect(fifth(verify)).toEqual(retried(1, 3, "5"));
  expect(fifth()).toEqual(stopped(gates(0), "5"));
  expect(fifth(verify, verify)).toEqual(stopped(gates(2), "5"));
  expect(fifth({ ...verify, steps: gateSteps({ Checkout: "failure" }) })).toEqual(stopped(GATE_SHAPE, "5"));
}, NESTED_RUN_TIMEOUT_MS);

test("at each attempt from 1 to 5, on each job, with each form of no runner id and of no runner name, 840 seconds asks and 839 stops", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // No runner id is 0, null or none at all, and no runner name is empty, null or none at all.
  const NO_ID = [0, null, undefined];
  const NO_NAME = ["", null, undefined];
  const form = (value) => (value === undefined ? "absent" : JSON.stringify(value));
  let runs = 0;
  for (const attempt of ["1", "2", "3", "4", "5"]) {
    // At attempts 2 to 5 the other jobs are carried over as GitHub sends them.
    const { begun, carried, missed, verify } = inAttempt(Number(attempt));
    for (const name of NEEDED) {
      for (const id of NO_ID) {
        for (const runner of NO_NAME) {
          for (const seconds of [840, 839]) {
            const job = missed(name, { runner_id: id, runner_name: runner, completed_at: at(begun + seconds) });
            expect("runner_id" in JSON.parse(JSON.stringify(job))).toBe(id !== undefined);
            expect("runner_name" in JSON.parse(JSON.stringify(job))).toBe(runner !== undefined);
            const jobs = [...NEEDED.map((one) => (one === name ? job : carried(one))), verify];
            const label = `attempt ${attempt}, ${name}, runner_id ${form(id)}, runner_name ${form(runner)}, ${seconds} s`;
            expect(step([list(jobs), ...after(attempt)], { attempt }), label).toEqual(seconds === 840 ? retried(1, 3, attempt) : stopped(others(1, 3), attempt));
            runs += 1;
          }
        }
      }
    }
  }
  expect(runs).toBe(270);
  // At the first attempt, on each job and with each pair of those two forms, a list with one
  // step stops it, 902 seconds after the job was created.
  for (const name of NEEDED) {
    for (const id of NO_ID) {
      for (const runner of NO_NAME) {
        const job = noRunner(name, { runner_id: id, runner_name: runner, steps: steps("cancelled") });
        const label = `${name}, runner_id ${form(id)}, runner_name ${form(runner)}, one step`;
        expect(step([list(withOne(job)), ...after()]), label).toEqual(stopped(others(1, 3)));
        runs += 1;
      }
    }
  }
  expect(runs).toBe(297);
}, NESTED_RUN_TIMEOUT_MS);

// A list of exactly 100 entries, which is all that one page holds: one job without a runner,
// `verify`, and 98 others. Places are counted from 1. `made` gives the records of a later
// attempt, with its successes carried over.
const page = ({ miss = 41, gate = 71, failed = 0 } = {}, made = {}) => {
  const { passed = green, broke = (name) => record(name, "failure"), missed = noRunner, verify = redVerify } = made;
  const jobs = [];
  for (let place = 1; place <= 100; place += 1) {
    if (place === miss) jobs.push(missed("macos"));
    else if (place === gate) jobs.push(verify);
    else jobs.push(place === failed ? broke(`job ${place}`) : passed(`job ${place}`));
  }
  expect(jobs.length).toBe(100);
  expect(jobs.filter((job) => job.name === "macos" || job.name === "verify").length).toBe(2);
  return jobs;
};

test("a full page of 100 jobs is read to its last entry, and 100 jobs of 101 stop", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // One job without a runner and the rest green: it asks.
  expect(step([list(page()), ...after()])).toEqual(retried(1, 99));
  // The same with a job that failed first, in the middle, last but one and last: it stops.
  for (const failed of [1, 50, 99, 100]) {
    expect(page({ failed })[failed - 1].conclusion).toBe("failure");
    expect(step([list(page({ failed })), ...after()]), `a failed job in place ${failed}`).toEqual(stopped(others(1, 99)));
  }
  // The job without a runner is itself the last entry, or the first: it asks.
  expect(page({ miss: 100 })[99].name).toBe("macos");
  expect(step([list(page({ miss: 100 })), ...after()])).toEqual(retried(1, 99));
  expect(step([list(page({ miss: 1 })), ...after()])).toEqual(retried(1, 99));
  // `verify` is the last entry, or the first: it asks.
  expect(page({ gate: 100 })[99].name).toBe("verify");
  expect(step([list(page({ gate: 100 })), ...after()])).toEqual(retried(1, 99));
  expect(step([list(page({ gate: 1 })), ...after()])).toEqual(retried(1, 99));
  // 100 jobs of a count of 101: the run has a job that this page does not hold, and it stops.
  expect(step([list(page(), { total_count: 101 }), ...after()])).toEqual(stopped("the job list holds 100 of 101 jobs"));
  expect(step([list(page({ failed: 100 }), { total_count: 101 }), ...after()])).toEqual(stopped("the job list holds 100 of 101 jobs"));
  // 99 jobs of a count of 100, the last one not there.
  expect(step([list(page().slice(0, 99), { total_count: 100 }), ...after()])).toEqual(stopped("the job list holds 99 of 100 jobs"));
}, NESTED_RUN_TIMEOUT_MS);

test("beside a job that never got a runner, a job with any other conclusion, a failed job named retry and a second, failed job of a needed name each stop it", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const form = (value) => (value === undefined ? "absent" : JSON.stringify(value));
  // `macos` never got a runner. A cell beside it has each other conclusion, in every form of
  // `runner_id` that counts as none and with a runner: once as a job on a runner looks in all
  // but those two, and once as a job without a runner looks in all but those two.
  for (const conclusion of OTHER_CONCLUSIONS) {
    for (const id of [0, null, undefined, 1000000001]) {
      const label = `conclusion ${JSON.stringify(conclusion)}, runner_id ${form(id)}`;
      const onRunner = record(UBUNTU_24, conclusion, { runner_id: id });
      const unassigned = noRunner(UBUNTU_24, { conclusion, runner_id: id });
      for (const peer of [onRunner, unassigned]) {
        expect(step([list([peer, green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()]), label).toEqual(stopped(others(1, 3)));
      }
    }
  }
  // Only `verify` is left out of the count. A job with this workflow's own job's name is a
  // job like any other: failed, it stops it, and green, it is counted among the successes.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record("retry", "failure"), redVerify]), ...after()])).toEqual(stopped(others(1, 4)));
  expect(step([list([record("retry", "failure"), green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), ...after()])).toEqual(stopped(others(1, 4)));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), green("retry"), redVerify]), ...after()])).toEqual(retried(1, 4));
  // A second job with the name of one of the three, which failed: beside the first of that
  // name, green or without a runner, it stops it.
  for (const name of NEEDED) {
    const jobs = [green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record(name, "failure"), redVerify];
    expect(step([list(jobs), ...after()]), `a second, failed ${name}`).toEqual(stopped(others(1, 4)));
    expect(step([list([record(name, "failure"), ...jobs.filter((job) => job.conclusion !== "failure")]), ...after()]), `a first, failed ${name}`).toEqual(stopped(others(1, 4)));
  }
}, NESTED_RUN_TIMEOUT_MS);

test("at exactly 840 seconds, at each attempt from 1 to 5 and on each job, one thing wrong alone stops it", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // A job that is like one that never got a runner, created exactly 840 seconds before its
  // end, with one thing alone unlike it: a runner id above 0, a runner's name, one step, a
  // status that says it has not ended, and two other conclusions.
  const WRONG = [
    ["a runner_id above 0", { runner_id: 1 }],
    ["a runner_name", { runner_name: "assigned" }],
    ["one step", { steps: steps("cancelled") }],
    ["the status in_progress", { status: "in_progress" }],
    ["the conclusion failure", { conclusion: "failure" }],
    ["the conclusion skipped", { conclusion: "skipped" }],
  ];
  let runs = 0;
  for (const attempt of ["1", "2", "3", "4", "5"]) {
    // At attempts 2 to 5 the other jobs are carried over as GitHub sends them.
    const { begun, carried, missed, verify } = inAttempt(Number(attempt));
    for (const name of NEEDED) {
      const jobs = (more) => {
        const job = missed(name, { completed_at: at(begun + 840), ...more });
        expect(Date.parse(job.completed_at) - Date.parse(job.created_at)).toBe(840000);
        return list([...NEEDED.map((one) => (one === name ? job : carried(one))), verify]);
      };
      // With nothing wrong it asks.
      expect(step([jobs({}), ...after(attempt)], { attempt }), `attempt ${attempt}, ${name}`).toEqual(retried(1, 3, attempt));
      for (const [what, more] of WRONG) {
        expect(step([jobs(more), ...after(attempt)], { attempt }), `attempt ${attempt}, ${name}, ${what}`).toEqual(stopped(others(1, 3), attempt));
        runs += 1;
      }
      // Whichever of the three jobs it is that got no runner: a `verify` whose step was
      // cancelled and a second job named `verify` each stop it after one call, and a run that is
      // green at the second read after two.
      const cancelled = { ...verify, steps: gateSteps({ [GATE_STEP]: "cancelled" }) };
      const beside = (...verifies) => list([...NEEDED.map((one) => (one === name ? missed(one, { completed_at: at(begun + 840) }) : carried(one))), ...verifies]);
      expect(step([beside(cancelled), ...after(attempt)], { attempt }), `attempt ${attempt}, ${name}, verify's step cancelled`).toEqual(stopped(GATE_SHAPE, attempt));
      expect(step([beside(verify, verify), ...after(attempt)], { attempt }), `attempt ${attempt}, ${name}, verify twice`).toEqual(stopped(gates(2), attempt));
      // And each other check of the list and of `verify`, whichever job it is: a `verify` that
      // was cancelled, one with a step that has not ended, one with another step cancelled, the
      // next of the three jobs failed, a list one job short of its count, and an entry that is
      // no job, which fails the step.
      const label = `attempt ${attempt}, ${name}`;
      const next = NEEDED[(NEEDED.indexOf(name) + 1) % NEEDED.length];
      const with840 = (one) => (one === name ? missed(one, { completed_at: at(begun + 840) }) : carried(one));
      expect(step([beside({ ...verify, conclusion: "cancelled" }), ...after(attempt)], { attempt }), `${label}, verify cancelled`).toEqual(stopped(GATE_SHAPE, attempt));
      expect(step([beside({ ...verify, steps: gateSteps().map((one) => (one.name === "Checkout" ? { ...one, status: "in_progress" } : one)) }), ...after(attempt)], { attempt }), `${label}, a step not ended`).toEqual(stopped(GATE_SHAPE, attempt));
      expect(step([beside({ ...verify, steps: gateSteps({ "Post Checkout": "cancelled" }) }), ...after(attempt)], { attempt }), `${label}, another step cancelled`).toEqual(stopped(GATE_SHAPE, attempt));
      expect(step([list([...NEEDED.map((one) => (one === next ? { ...carried(one), conclusion: "failure" } : with840(one))), verify]), ...after(attempt)], { attempt }), `${label}, the next job failed`).toEqual(stopped(others(1, 3), attempt));
      expect(step([list([...NEEDED.map(with840), verify], { total_count: 5 }), ...after(attempt)], { attempt }), `${label}, a short list`).toEqual(stopped("the job list holds 4 of 5 jobs", attempt));
      const broken = step([beside(verify, null), ...after(attempt)], { attempt });
      expect({ ...broken, stderr: "" }, `${label}, an entry that is no job`).toEqual({ status: 5, stdout: said(attempt, UNUSABLE), stderr: "", calls: [read(attempt)] });
      expect(broken.stderr, `${label}, an entry that is no job`).toMatch(NO_ENTRY);
      expect(step([jobs({}), still(attempt, { conclusion: "success" }), posted], { attempt }), `attempt ${attempt}, ${name}, the run green`).toEqual(movedOn("the run no longer ends in failure", attempt));
    }
  }
  expect(runs).toBe(90);
}, NESTED_RUN_TIMEOUT_MS);

test("at each attempt from 2 to 5, a read that fails, an answer that cannot be used, verify's own job and a full page decide as at the first", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  let reads = 0;
  for (const attempt of ["2", "3", "4", "5"]) {
    const { ran, carried, missed, verify } = inAttempt(Number(attempt));
    const beside = (...verifies) => list([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), ...verifies]);
    const retry = beside(verify);
    const now = still(attempt);
    const label = `attempt ${attempt}`;
    expect(step([retry, now, posted], { attempt }), label).toEqual(retried(1, 3, attempt));
    // A read that fails, the first and the second, with the answer at which it would ask and
    // with none, each with two exit statuses: the step keeps the read's exit status, prints the
    // line of that read and makes no further call.
    for (const status of [2, 255]) {
      const first = { status, stdout: said(attempt, UNREAD), calls: [read(attempt)] };
      expect(step([{ ...retry, err: "gh: failed\n", status }, now, posted], { attempt }), `${label}, exit ${status}`).toEqual({ ...first, stderr: "gh: failed\n" });
      expect(step([{ status }, now, posted], { attempt }), `${label}, exit ${status}`).toEqual({ ...first, stderr: "" });
      const second = { status, stdout: said(attempt, RUN_UNREAD), calls: [read(attempt), AGAIN] };
      expect(step([retry, { ...now, err: "gh: failed\n", status }, posted], { attempt }), `${label}, exit ${status}`).toEqual({ ...second, stderr: "gh: failed\n" });
      expect(step([retry, { status }, posted], { attempt }), `${label}, exit ${status}`).toEqual({ ...second, stderr: "" });
      reads += 4;
    }
    // An answer that cannot be used. At the first read: text that is no JSON, and a list with
    // an entry that is no job. At the second: an answer that is no record, and an empty record,
    // which is not this run.
    const unusable = (answers, line, calls, because, statuses = [5]) => {
      const result = step(answers, { attempt });
      expect(result.calls, `${label}, ${because}`).toEqual(calls);
      expect(statuses, `${label}, ${because} exited ${result.status}`).toContain(result.status);
      expect(result.stdout, `${label}, ${because}`).toBe(said(attempt, line));
      expect(result.stderr, `${label}, ${because}`).toMatch(because);
    };
    unusable([{ out: "not json" }, now, posted], UNUSABLE, [read(attempt)], /Invalid (?:numeric )?literal/, [2, 5]);
    unusable([beside(verify, null), now, posted], UNUSABLE, [read(attempt)], NO_ENTRY);
    unusable([retry, { out: "[]" }, posted], RUN_UNUSABLE, [read(attempt), AGAIN], NO_RUN);
    unusable([retry, { out: "{}" }, posted], RUN_UNUSABLE, [read(attempt), AGAIN], NOT_THIS_RUN);
    // `verify`'s own job: not there, there twice, failed at its checkout as GitHub would give
    // that, and with its step cancelled, not ended, and there a second time.
    const stops = (verifies, reason, what) => expect(step([beside(...verifies), now, posted], { attempt }), `${label}, ${what}`).toEqual(stopped(reason, attempt));
    const withSteps = (made) => ({ ...verify, steps: made });
    const changed = (name, change) => gateSteps().map((one) => (one.name === name ? { ...one, ...change } : one));
    stops([], gates(0), "no verify");
    stops([verify, verify], gates(2), "verify twice");
    stops([withSteps(gateSteps({ Checkout: "failure", "Setup Node": "skipped", [GATE_STEP]: "skipped" }))], GATE_SHAPE, "failed at its checkout");
    stops([withSteps(gateSteps({ [GATE_STEP]: "cancelled" }))], GATE_SHAPE, "its step cancelled");
    stops([withSteps(changed(GATE_STEP, { status: "in_progress", conclusion: null }))], GATE_SHAPE, "its step not ended");
    stops([withSteps(gateSteps().flatMap((one) => (one.name === GATE_STEP ? [one, { ...one, conclusion: "success", number: 99 }] : [one])))], GATE_SHAPE, "its step twice");
    // And another step not ended, another step cancelled, a step without a name, and a job that
    // did not fail.
    stops([withSteps(changed("Checkout", { status: "in_progress" }))], GATE_SHAPE, "another step not ended");
    stops([withSteps(gateSteps({ "Post Checkout": "cancelled" }))], GATE_SHAPE, "another step cancelled");
    stops([withSteps([...gateSteps(), { status: "completed", conclusion: "success", number: 98 }])], GATE_SHAPE, "a step without a name");
    stops([{ ...verify, conclusion: "cancelled" }], GATE_SHAPE, "verify cancelled");
    stops([{ ...verify, status: "in_progress" }], GATE_SHAPE, "verify not ended");
    // A carried success that says it has not ended, beside the job without a runner.
    expect(step([list([{ ...carried(UBUNTU_24), status: "in_progress" }, carried(UBUNTU_26), missed("macos"), verify]), now, posted], { attempt }), `${label}, a success not ended`).toEqual(stopped(others(1, 3), attempt));
    // A full page of 100 jobs, the successes carried over. It asks with one job without a
    // runner, in its place and in the last place. It stops with a job that failed in the last
    // place, and with a count of 101.
    const made = { passed: carried, broke: (name) => record(name, "failure", ran), missed, verify };
    const full = (places, more) => step([list(page(places, made), more), now, posted], { attempt });
    expect(page({ failed: 100 }, made)[99].conclusion).toBe("failure");
    expect(page({ miss: 100 }, made)[99].name).toBe("macos");
    expect(full({}), label).toEqual(retried(1, 99, attempt));
    expect(full({ miss: 100 }), label).toEqual(retried(1, 99, attempt));
    expect(full({ failed: 100 }), label).toEqual(stopped(others(1, 99), attempt));
    expect(full({}, { total_count: 101 }), label).toEqual(stopped("the job list holds 100 of 101 jobs", attempt));
  }
  expect(reads).toBe(32);
}, NESTED_RUN_TIMEOUT_MS);

test("the script names the attempt in four places, no job that verify needs, each time of a job once, and no number but the ones held here", () => {
  // This test runs nothing. The tests above run the script at each attempt, on each job and at
  // 840 seconds, for the cases they list. This one holds, by the script's text, that it has no
  // way in plain sight to treat an attempt, a job or a number apart in a case that they do not
  // list. It cannot see a rule that gets at a value without writing its name, as through
  // `to_entries` or a name put together from pieces, or a number written without a digit: such
  // a rule could still work out the attempt from the times of the jobs.
  const script = readScript(text());
  // The script has four single quotes, around its two `jq` programs. The first program is
  // given no value from outside, and the second is given the run's id, the attempt and the
  // line of a retry.
  const parts = script.split("'");
  expect(parts.length).toBe(5);
  const [before, first, between, second, after] = parts;
  expect(before.endsWith('\ndecision="$(jq -rs ')).toBe(true);
  expect(between.startsWith(' <<<"$answer")" || fail "$?" "the job list cannot be used"\n')).toBe(true);
  expect(between.endsWith('\n    decision="$(jq -rs --arg id "$RUN_ID" --arg attempt "$RUN_ATTEMPT" --arg retry "$decision" ')).toBe(true);
  expect(after.startsWith(' <<<"$run")" || fail "$?" "the run cannot be used"\n')).toBe(true);
  expect(script.match(/\bjq\b/g).length).toBe(2);
  const dollars = (program) => [...new Set(program.match(/\$[A-Za-z_][A-Za-z0-9_]*/g))].sort();
  const outside = /\benv\b|ENV|\binputs?\b|\$__|\bgetpath\b|\bto_entries\b|\bkeys\b/;
  // `RUN_ATTEMPT` stands in four places alone: the check that it is there, the line, the
  // address of the first read and the value given to the second `jq` program.
  expect(script.split("RUN_ATTEMPT").length - 1).toBe(4);
  const places = [
    ': "${REPO:?}" "${RUN_ID:?}" "${RUN_ATTEMPT:?}"\n',
    'say() { echo "retry-missing-runner: attempt $RUN_ATTEMPT of run $RUN_ID: $1"; }\n',
    `answer="$(gh api "${READ_ADDRESS}")" || fail "$?" "the job list could not be read"\n`,
    '--arg attempt "$RUN_ATTEMPT" ',
  ];
  for (const place of places) expect(script.split(place).length, place).toBe(2);
  expect(READ_ADDRESS.split("RUN_ATTEMPT").length).toBe(2);
  expect(first + second).not.toContain("RUN_ATTEMPT");
  // The first program names no attempt in any way: the word is not in it, it reads nothing of
  // the environment, and every `$` name in it is one that it binds itself.
  expect(first).not.toMatch(/attempt/i);
  expect(first).not.toMatch(outside);
  expect(dollars(first)).toEqual(["$count", "$gates", "$kinds", "$missed", "$other", "$step"]);
  for (const name of dollars(first)) expect(first.split(` as ${name}\n`).length, name).toBe(2);
  // `run_attempt`, the run's own, stands in the second program alone, three times: its kind,
  // the one comparison with the attempt that was given, and the reason that names it.
  expect(script.split("run_attempt").length - 1).toBe(3);
  expect(second.split("run_attempt").length - 1).toBe(3);
  expect(second.split("(.run_attempt | type) != \"number\"").length).toBe(2);
  expect(second.split("if (.run_attempt | tostring) != $attempt then \"stop, the run has moved on to attempt \\(.run_attempt)\"\n").length).toBe(2);
  expect(second.split("$attempt").length - 1).toBe(1);
  expect(second.split("$id").length - 1).toBe(1);
  expect(second).not.toMatch(outside);
  expect(dollars(second)).toEqual(["$attempt", "$id", "$retry"]);
  expect(script.match(/attempt/gi).length).toBe(4 + 3 + 5);
  // No name of a job that `verify` needs, and no word of one, stands in the script. The only
  // name of a job in it is `verify`, and a name is compared in six places: with nothing and
  // with the step's name in the rule of `verify`'s own job, and with nothing and `verify` twice
  // in the list. Its kind is asked twice.
  for (const name of expectedJobs()) expect(script, name).not.toContain(name);
  expect(script).not.toMatch(/\b(?:macos|ubuntu|cell|node|windows|linux)\b/i);
  expect([...script.matchAll(/\.name ([!=]= (?:"[^"]*"|\$[a-z]+))/g)].map((found) => found[1])).toEqual(['!= ""', "== $step", "!= $step", '== ""', '!= "verify"', '== "verify"']);
  expect(script.split("(.name | type)").length - 1).toBe(2);
  expect(script.split(".name").length - 1).toBe(8);
  expect(script.match(/\bname\b/g).length).toBe(8 + 1);
  expect(script.split("the job list holds an entry that is no job with a name").length).toBe(2);
  // Each time of a job is named once, in the one place that counts the wait.
  expect(script.split("(try (((.completed_at | seconds) - (.created_at | seconds)) >= 840) catch false)").length).toBe(2);
  expect(script.split("completed_at").length - 1).toBe(1);
  expect(script.split("created_at").length - 1).toBe(1);
  expect(script).not.toMatch(/started_at|updated_at|\bnow\b|\bdate\b|mktime|strftime|strptime/);
  // Its numbers, in the order they stand: the arguments of its two functions, the length of a
  // page, the three names of `jq`'s readers of a time, and then one, none, the first of a
  // list and the 840 seconds, which stand once.
  const numbers = script.match(/\d+/g);
  expect(numbers).toEqual(["1", "2", "1", "100", "8601", "8601", "8601", "1", "0", "0", "0", "0", "840", "0", "0", "1", "0", "1", "0"]);
  expect(numbers.filter((number) => number === "840").length).toBe(1);
  expect(numbers.filter((number) => number === "100").length).toBe(1);
  expect(script.split("fromdateiso8601").length + script.split("todateiso8601").length - 2).toBe(3);
});
