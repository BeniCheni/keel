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
// with a stand-in `gh` that records every call and answers from job lists made here. No test
// makes a request.

const WORKFLOW = `${repoRoot}/.github/workflows/retry-missing-runner.yml`;
const text = () => readFileSync(WORKFLOW, "utf8");

const CONDITION =
  "${{ github.event.workflow_run.conclusion == 'failure' && github.event.workflow_run.run_attempt < 6 && github.event.workflow_run.head_repository.full_name == github.repository }}";

// The file from its first character to the line that opens the script. The comment is held
// too, so nothing in it can hide a line from this comparison.
const HEAD = [
  "# Asks GitHub to try again, by itself, when a `verify` run is red only because a job never got a",
  "# runner (issue #99). GitHub starts this workflow from `main` each time an attempt of a `verify`",
  "# run finishes. The job starts only for a red attempt below the sixth of a run of this repository,",
  "# never of a fork. Its one step reads the jobs of that one attempt. When every job but `verify`",
  "# either succeeded or never got a runner, and at least one never got a runner, it asks once for",
  "# the failed jobs to run again, which keeps the successes. A job never got a runner when it was",
  "# cancelled with no runner and no steps at least 840 seconds after it was created. Anything else",
  "# stops it: it cancels nothing, runs nothing else again and never makes `verify` pass. A read",
  "# that fails, an answer that holds no job list and a refused request each fail the step.",
  "# It checks out nothing and uses no action. The token can write to Actions and to nothing else,",
  "# and the script takes its three values from the environment, never from text a contributor wrote.",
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

// The two addresses the script names, as it writes them.
const READ_ADDRESS = "repos/$REPO/actions/runs/$RUN_ID/attempts/$RUN_ATTEMPT/jobs?per_page=100";
const POST_ADDRESS = "repos/$REPO/actions/runs/$RUN_ID/rerun-failed-jobs";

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
  expect(keys(4)).toEqual(["workflows", "types", "name", "if", "runs-on", "timeout-minutes", "permissions", "steps"]);
  expect(keys(6)).toEqual(["actions", "name"]);
  expect(keys(8)).toEqual(["env", "run"]);
  expect(keys(10)).toEqual(["GH_TOKEN", "REPO", "RUN_ID", "RUN_ATTEMPT"]);
  expect(HEAD).toContain("\npermissions: {}\n");
  expect(HEAD).toContain("\n    permissions:\n      actions: write\n    steps:\n");
  expect(HEAD).toContain("\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n");
  // It uses no action and reads no secret, and no expression is inside the script: the five
  // that the file has are the condition and the four values of the environment.
  expect(source).not.toMatch(/uses:/);
  expect(source).not.toMatch(/secrets\./);
  expect(source).not.toMatch(/checkout/);
  expect(source.split("${{").length - 1).toBe(5);
  expect(script).not.toContain("${{");
  // No loop and no sleep: each finished attempt starts the workflow afresh.
  expect(script).not.toMatch(/\b(?:while|until|for|sleep)\b/);
  // The stand-in `gh` of the tests below sees only what the script starts by a bare name, so
  // the script names no program by its path. Its only slashes are in the two addresses and in
  // `/dev/null`. It has no word that changes how a name is found or that runs text as code,
  // and no `$'`, which could spell a slash. A script that built a path out of pieces of other
  // values would pass this: that is left to the reader of the diff.
  let bare = script;
  for (const known of [READ_ADDRESS, POST_ADDRESS, ">/dev/null"]) {
    expect(bare.split(known).length, known).toBe(2);
    bare = bare.replace(known, () => "");
  }
  expect(bare).not.toContain("/");
  expect(script).not.toMatch(/\b(?:command|exec|eval|source|builtin|enable|hash|PATH)\b|\$'/);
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
  const verify = readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8");
  const source = text();
  const name = /^name: (.+)\n/.exec(verify)[1];
  expect(name).toBe("verify");
  expect(source).toContain(`\non:\n  workflow_run:\n    workflows: [${name}]\n    types: [completed]\n\npermissions: {}\n\njobs:\n`);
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
// of clause that the condition has and throws on any other. A value that is not there is
// null. `==` between two strings ignores case. Between other kinds, and for `<`, each side
// becomes a number first: null is 0, and a string that is not a number is NaN, which equals
// nothing and is below nothing.
function starts(condition, github) {
  const whole = /^\$\{\{ (.+) \}\}$/.exec(condition);
  if (!whole) throw new Error("condition: not one expression");
  const value = (path) => {
    if (!path.startsWith("github.")) throw new Error(`condition: unknown value: ${path}`);
    return path.split(".").reduce((at, key) => (at !== null && typeof at === "object" && key in at ? at[key] : null), { github });
  };
  const number = (item) => {
    if (item === null) return 0;
    if (typeof item === "number") return item;
    if (typeof item === "boolean") return Number(item);
    if (typeof item === "string") return item === "" ? 0 : Number(item);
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
  // so a name or a conclusion in another case is the same one. A value that is not there is
  // null, which is 0 in a comparison, so a run with no attempt number is below the sixth:
  // the script then makes no call, since it has no attempt (the test of the three values).
  expect(starts(condition, finished({ head_repository: { full_name: REPO.toUpperCase() } }))).toBe(true);
  expect(starts(condition, finished({}, "Example-Owner/Example-Repo"))).toBe(true);
  expect(starts(condition, finished({ conclusion: "FAILURE" }))).toBe(true);
  expect(starts(condition, finished({ conclusion: "Failure", run_attempt: 6 }))).toBe(false);
  expect(starts(condition, finished({ run_attempt: null }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: "5" }))).toBe(true);
  expect(starts(condition, finished({ run_attempt: "6" }))).toBe(false);
  expect(starts(condition, finished({ run_attempt: "five" }))).toBe(false);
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
// recorded too, and exits 97. It makes no request.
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
  '/bin/cat "$GH_STAND_IN/answer-$n.out"',
  '/bin/cat "$GH_STAND_IN/answer-$n.err" >&2',
  'read -r status < "$GH_STAND_IN/answer-$n.status"',
  'exit "$status"',
  "",
].join("\n");

// A place to run the step's script: the script as the workflow has it, in a file, and a PATH
// that holds the stand-in `gh` and `jq` and nothing else. A program that the script names by
// a bare name is one of those two or is not found. One that it named by its path would start
// and the stand-in would not see it, so the second test holds that the script names none so.
// The text before the script is not looked at here: the tests above hold it. GitHub runs a
// step that names no shell as `bash -e <file>`. `answers` are the stand-in's, in the order of
// the calls. The environment is made here: nothing of the test's own environment reaches the
// script but TMPDIR. The last test holds each of these for the bench itself.
function bench(onTestFinished, source = text()) {
  const root = mkdtempSync(join(tmpdir(), "keel-retry-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const bash = onPath("bash");
  const bin = join(root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "gh"), STAND_IN);
  chmodSync(join(bin, "gh"), 0o755);
  symlinkSync(onPath("jq"), join(bin, "jq"));
  const script = join(root, "step.sh");
  writeFileSync(script, scriptOf(source));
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
    const temp = process.env.TMPDIR === undefined ? {} : { TMPDIR: process.env.TMPDIR };
    const result = run(bash, ["-e", script], { cwd: dir, env: { ...temp, ...given, PATH: bin, GH_STAND_IN: dir } });
    const count = readdirSync(dir).filter((name) => name.startsWith("call-")).length;
    const calls = Array.from({ length: count }, (_, index) => readFileSync(join(dir, `call-${index}`), "utf8").split("\0").slice(0, -1));
    return { ...result, calls };
  };
}

// The two calls the script may make, each in full: the jobs of that one attempt, read with no
// method named, which is a GET, and one POST that runs the failed jobs of the run again.
const read = (attempt = "1", repo = REPO, id = RUN_ID) => ["api", `repos/${repo}/actions/runs/${id}/attempts/${attempt}/jobs?per_page=100`];
const post = (repo = REPO, id = RUN_ID) => ["api", "--method", "POST", `repos/${repo}/actions/runs/${id}/rerun-failed-jobs`];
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
// A job that waited for a runner until GitHub ended it: cancelled, runner 0, no steps.
const noRunner = (name, more = {}) =>
  record(name, "cancelled", { runner_id: 0, runner_name: "", steps: [], started_at: at(0), completed_at: at(902), ...more });
const redVerify = record("verify", "failure", { created_at: at(902), started_at: at(905), completed_at: at(911) });
const list = (jobs, more = {}) => ({ out: JSON.stringify({ total_count: jobs.length, jobs, ...more }) });
// The three jobs that `verify` needs, all green but the one given, then a red `verify`.
const withOne = (job) => {
  expect(NEEDED).toContain(job.name);
  return [...NEEDED.map((name) => (name === job.name ? job : green(name))), redVerify];
};
const posted = { out: "{}" };

const said = (attempt, decision) => `retry-missing-runner: attempt ${attempt} of run ${RUN_ID}: ${decision}\n`;
const retried = (missed, of, attempt = "1") => ({
  status: 0,
  stdout: said(attempt, `retry, ${missed} of ${of} jobs besides verify never got a runner and the rest succeeded`),
  stderr: "",
  calls: [read(attempt), POST],
});
const stopped = (reason, attempt = "1") => ({ status: 0, stdout: said(attempt, `stop, ${reason}`), stderr: "", calls: [read(attempt)] });
const others = (count, of) => `${count} of ${of} jobs besides verify neither succeeded nor went without a runner`;
const NONE_MISSED = "no job besides verify went without a runner";

test("it asks once for the failed jobs when every job but verify succeeded or never got a runner", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // `macos` without a runner and the rest green: one read and one request, and nothing else.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), posted])).toEqual(retried(1, 3));
  // A cell without a runner, either of them.
  expect(step([list([noRunner(UBUNTU_24), green(UBUNTU_26), green("macos"), redVerify]), posted])).toEqual(retried(1, 3));
  expect(step([list([green(UBUNTU_24), noRunner(UBUNTU_26), green("macos"), redVerify]), posted])).toEqual(retried(1, 3));
  // `macos` and a cell, and all three.
  expect(step([list([noRunner(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), posted])).toEqual(retried(2, 3));
  expect(step([list([noRunner(UBUNTU_24), noRunner(UBUNTU_26), noRunner("macos"), redVerify]), posted])).toEqual(retried(3, 3));
  // Wherever `verify` is in the list, and whatever it did: it is left out.
  expect(step([list([redVerify, noRunner("macos"), green(UBUNTU_26), green(UBUNTU_24)]), posted])).toEqual(retried(1, 3));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), noRunner("verify")]), posted])).toEqual(retried(1, 3));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record("verify", "skipped")]), posted])).toEqual(retried(1, 3));
  // Another repository, another run and another attempt: the line and both addresses take
  // all three from the environment.
  const elsewhere = { REPO: "another-owner/another-repo", RUN_ID: "77", RUN_ATTEMPT: "3" };
  expect(step([list(withOne(noRunner("macos"))), posted], { env: elsewhere })).toEqual({
    status: 0,
    stdout: "retry-missing-runner: attempt 3 of run 77: retry, 1 of 3 jobs besides verify never got a runner and the rest succeeded\n",
    stderr: "",
    calls: [read("3", elsewhere.REPO, "77"), post(elsewhere.REPO, "77")],
  });
  // No runner is a `runner_id` of 0, of null, or none at all, on each of the three jobs.
  for (const name of NEEDED) {
    const bare = noRunner(name);
    delete bare.runner_id;
    expect("runner_id" in bare).toBe(false);
    expect(step([list(withOne(noRunner(name, { runner_id: 0 }))), posted]), name).toEqual(retried(1, 3));
    expect(step([list(withOne(noRunner(name, { runner_id: null }))), posted]), name).toEqual(retried(1, 3));
    expect(step([list(withOne(bare)), posted]), name).toEqual(retried(1, 3));
  }
  // More jobs than `verify` needs today: the count of jobs without a runner has no upper end,
  // and every job of a list longer than ten is read, the last ones too.
  const extra = Array.from({ length: 9 }, (_, index) => `extra ${index + 1}`);
  expect(step([list([...NEEDED.map((name) => noRunner(name)), noRunner("extra 1"), redVerify]), posted])).toEqual(retried(4, 4));
  expect(step([list([...extra.map((name) => noRunner(name)), noRunner("macos"), redVerify]), posted])).toEqual(retried(10, 10));
  expect(step([list([...extra.map((name) => green(name)), green(UBUNTU_24), noRunner("macos"), redVerify]), posted])).toEqual(retried(1, 11));
  const twelfth = [...extra.map((name) => green(name)), green(UBUNTU_24), noRunner("macos"), record("extra 10", "failure"), redVerify];
  expect(twelfth.length).toBe(13);
  expect(step([list(twelfth), posted])).toEqual(stopped(others(1, 12)));
  // A job's name is text that a contributor to this repository can write. The script compares
  // it with `verify` and never prints or runs it: the line and the calls are what they are
  // without it, whether the jobs of those names succeeded or failed.
  const written = ["$(echo injected)", "`echo injected`", "'; echo injected; '", '"; echo injected; "', "::error::injected", "a\nretry, b", "--method DELETE", "*"];
  const count = written.length + 1;
  expect(step([list([...written.map((name) => green(name)), noRunner("macos"), redVerify]), posted])).toEqual(retried(1, count));
  expect(step([list([...written.map((name) => record(name, "failure")), noRunner("macos"), redVerify]), posted])).toEqual(stopped(others(count - 1, count)));
  // What the request prints is not shown: the step's one line is all of its output.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]), { out: '{"shown":"nowhere"}' }])).toEqual(retried(1, 3));
}, NESTED_RUN_TIMEOUT_MS);

test("840 seconds without a runner is a missing runner, and 839 is not", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  expect(at(840)).toBe("2026-01-05T12:14:00Z");
  expect(at(839)).toBe("2026-01-05T12:13:59Z");
  // Each of the three jobs is held to it, with the other two green.
  for (const name of NEEDED) {
    const waited = (seconds) => withOne(noRunner(name, { completed_at: at(seconds) }));
    for (const seconds of [840, 841, 902, 3600, 86400]) expect(step([list(waited(seconds)), posted]), `${name}, ${seconds} s`).toEqual(retried(1, 3));
    // Below 840 seconds it is not a retry, whoever ended the job. A wait below zero is what a
    // job has that is carried over from an earlier attempt: its end lies before its new
    // `created_at` (the last test but one).
    for (const seconds of [839, 838, 600, 30, 1, 0, -902]) expect(step([list(waited(seconds)), posted]), `${name}, ${seconds} s`).toEqual(stopped(others(1, 3)));
    // The wait is counted from `created_at`, not from `started_at`.
    const lateStart = noRunner(name, { started_at: at(100), completed_at: at(840) });
    const earlyStart = noRunner(name, { created_at: at(100), started_at: at(0), completed_at: at(939) });
    expect(step([list(withOne(lateStart)), posted]), name).toEqual(retried(1, 3));
    expect(step([list(withOne(earlyStart)), posted]), name).toEqual(stopped(others(1, 3)));
    // A time that cannot be read is not 840 seconds.
    for (const time of [null, "", "soon", "12:15:02", 1767615302, true, [], {}]) {
      const label = `${name}, ${JSON.stringify(time)}`;
      expect(step([list(withOne(noRunner(name, { completed_at: time }))), posted]), label).toEqual(stopped(others(1, 3)));
      expect(step([list(withOne(noRunner(name, { created_at: time }))), posted]), label).toEqual(stopped(others(1, 3)));
    }
    const timeless = noRunner(name);
    delete timeless.completed_at;
    expect(step([list(withOne(timeless)), posted]), name).toEqual(stopped(others(1, 3)));
  }
  // Each job is held to it alone: one at 840 does not carry one at 839, whichever two they are.
  for (const [short, long] of [[UBUNTU_24, "macos"], ["macos", UBUNTU_26], [UBUNTU_26, UBUNTU_24]]) {
    const pair = NEEDED.map((name) => (name === short ? noRunner(name, { completed_at: at(839) }) : name === long ? noRunner(name, { completed_at: at(840) }) : green(name)));
    expect(step([list([...pair, redVerify]), posted]), `${short} at 839 s`).toEqual(stopped(others(1, 3)));
  }
}, NESTED_RUN_TIMEOUT_MS);

test("it asks for nothing when a job failed, had a runner or had steps", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // `macos` failed on a runner.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), record("macos", "failure"), redVerify]), posted])).toEqual(stopped(others(1, 3)));
  // `macos` without a runner beside a cell that failed: every job, not any.
  expect(step([list([record(UBUNTU_24, "failure"), green(UBUNTU_26), noRunner("macos"), redVerify]), posted])).toEqual(stopped(others(1, 3)));
  expect(step([list([green(UBUNTU_24), record(UBUNTU_26, "failure"), noRunner("macos"), redVerify]), posted])).toEqual(stopped(others(1, 3)));
  expect(step([list([noRunner(UBUNTU_24), noRunner(UBUNTU_26), record("macos", "failure"), redVerify]), posted])).toEqual(stopped(others(1, 3)));
  expect(step([list([record(UBUNTU_24, "failure"), record(UBUNTU_26, "failure"), noRunner("macos"), redVerify]), posted])).toEqual(stopped(others(2, 3)));
  // The same with the failed job first and last in the list.
  expect(step([list([redVerify, noRunner("macos"), green(UBUNTU_26), record(UBUNTU_24, "failure")]), posted])).toEqual(stopped(others(1, 3)));
  // Only a job named `verify`, to the letter, is left out: a job of a like name that failed stops it.
  for (const name of ["Verify", "VERIFY", "verify ", " verify", "verify (again)", "not verify", "verify2", ""]) {
    const jobs = [green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), record(name, "failure"), redVerify];
    expect(step([list(jobs), posted]), `a job named "${name}"`).toEqual(stopped(others(1, 4)));
  }
  // On each of the three jobs, with the other two green:
  const second = { ...steps("cancelled")[0], name: "Run the checks", number: 2 };
  for (const name of NEEDED) {
    // A cancelled job that had a runner, with nothing else unlike a job that had none.
    for (const runner of [1, 1000000001, -1, "0", "", false, [], {}]) {
      expect(step([list(withOne(noRunner(name, { runner_id: runner }))), posted]), `${name}, runner_id ${JSON.stringify(runner)}`).toEqual(stopped(others(1, 3)));
    }
    // A cancelled job that had steps, one, two or three, or whose steps are not a list at all.
    const absent = noRunner(name);
    delete absent.steps;
    for (const had of [steps("cancelled"), steps("success"), [...steps("cancelled"), second], [...steps("cancelled"), second, { ...second, number: 3 }], [{}], [null], [[]], null, 0, "", {}]) {
      expect(step([list(withOne(noRunner(name, { steps: had }))), posted]), `${name}, steps ${JSON.stringify(had)}`).toEqual(stopped(others(1, 3)));
    }
    expect(step([list(withOne(absent)), posted]), name).toEqual(stopped(others(1, 3)));
    // A job that someone cancelled while it ran: a runner, steps and a short time, all three.
    expect(step([list(withOne(record(name, "cancelled", { completed_at: at(45) }))), posted]), name).toEqual(stopped(others(1, 3)));
  }
  // A job that has not ended has no conclusion, and stops it whatever its status says: on a
  // runner beside a job without one, and when it is otherwise like a job without a runner.
  for (const status of ["queued", "in_progress", "waiting", "pending", "requested"]) {
    const running = record(UBUNTU_24, null, { status, completed_at: null });
    expect(step([list([running, green(UBUNTU_26), noRunner("macos"), redVerify]), posted]), status).toEqual(stopped(others(1, 3)));
    expect(step([list(withOne(noRunner("macos", { status, conclusion: null }))), posted]), status).toEqual(stopped(others(1, 3)));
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
    expect(step([list([green(UBUNTU_24), green(UBUNTU_26), like, redVerify]), posted]), label).toEqual(stopped(others(1, 3)));
    // A job on a runner with that conclusion, beside one that never got a runner.
    const beside = [record(UBUNTU_24, conclusion), green(UBUNTU_26), noRunner("macos"), redVerify];
    expect(step([list(beside), posted]), label).toEqual(stopped(others(1, 3)));
  }
  // A job with no conclusion at all, and a conclusion in another case or of another kind.
  const none = noRunner("macos");
  delete none.conclusion;
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), none, redVerify]), posted])).toEqual(stopped(others(1, 3)));
  for (const conclusion of ["Cancelled", "CANCELLED", "canceled", " cancelled", "cancelled ", 0, true, ["cancelled"]]) {
    const like = noRunner("macos", { conclusion });
    expect(step([list([green(UBUNTU_24), green(UBUNTU_26), like, redVerify]), posted])).toEqual(stopped(others(1, 3)));
  }
}, NESTED_RUN_TIMEOUT_MS);

test("it asks for nothing when no job went without a runner, or when the list is empty or short", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  // Only `verify` is red, and all green.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), redVerify]), posted])).toEqual(stopped(NONE_MISSED));
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), green("verify")]), posted])).toEqual(stopped(NONE_MISSED));
  // `verify` is left out of the count too: without a runner itself, it is no reason to retry.
  expect(step([list([green(UBUNTU_24), green(UBUNTU_26), green("macos"), noRunner("verify")]), posted])).toEqual(stopped(NONE_MISSED));
  expect(step([list([redVerify]), posted])).toEqual(stopped(NONE_MISSED));
  // An empty list, whatever its count says.
  expect(step([list([]), posted])).toEqual(stopped("the job list is empty"));
  expect(step([list([], { total_count: 4 }), posted])).toEqual(stopped("the job list is empty"));
  // A list shorter than its count: a job that is not in it may have failed.
  const jobs = [green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify];
  expect(step([list(jobs), posted])).toEqual(retried(1, 3));
  expect(step([list(jobs, { total_count: 5 }), posted])).toEqual(stopped("the job list holds 4 of 5 jobs"));
  expect(step([list(jobs, { total_count: 101 }), posted])).toEqual(stopped("the job list holds 4 of 101 jobs"));
  expect(step([list(jobs.slice(1), { total_count: 4 }), posted])).toEqual(stopped("the job list holds 3 of 4 jobs"));
  // Nor is a list longer than its count the list that was asked for.
  expect(step([list(jobs, { total_count: 3 }), posted])).toEqual(stopped("the job list holds 4 of 3 jobs"));
  expect(step([list(jobs, { total_count: 0 }), posted])).toEqual(stopped("the job list holds 4 of 0 jobs"));
}, NESTED_RUN_TIMEOUT_MS);

test("a read that fails, or an answer that holds no job list, fails the step and asks for nothing", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const retry = list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]);
  expect(step([retry, posted])).toEqual(retried(1, 3));
  // The read fails, as `gh api` does on an error: it prints GitHub's answer and exits 1. The
  // step exits as the read did, says nothing of its own and makes no second call.
  const refused = { out: '{"message":"Not Found","status":"404"}', err: "gh: Not Found (HTTP 404)\n" };
  for (const status of [1, 2, 4, 97, 255]) {
    expect(step([{ ...refused, status }, posted])).toEqual({ status, stdout: "", stderr: refused.err, calls: [read()] });
    // Even when the failed read printed a list that would be a retry.
    expect(step([{ ...retry, err: "gh: failed\n", status }, posted])).toEqual({ status, stdout: "", stderr: "gh: failed\n", calls: [read()] });
    expect(step([{ status }, posted])).toEqual({ status, stdout: "", stderr: "", calls: [read()] });
  }
  // The answer is not JSON, or is not one JSON document.
  // The step then exits as `jq` did. An error that the program raises, or that `jq` meets
  // while it runs it, is status 5. Text that `jq` cannot parse is 5 on the builds seen here,
  // and 2 is allowed for a build that calls it a problem of its input.
  const failed = (answer, because, statuses = [5]) => {
    const result = step([answer, posted]);
    expect(result.calls, answer.out).toEqual([read()]);
    expect(statuses, `${answer.out} exited ${result.status}`).toContain(result.status);
    expect(result.stdout, answer.out).toBe("");
    expect(result.stderr, answer.out).toMatch(because);
  };
  for (const out of ["not json", "<html></html>", "{", '{"total_count":4,"jobs":[', `${retry.out} trailing`]) {
    failed({ out }, /Invalid (?:numeric )?literal|Unfinished JSON term/, [2, 5]);
  }
  for (const out of ["", "\n", `${retry.out}\n${retry.out}`, `${retry.out}{}`]) failed({ out }, "the answer is not one JSON document");
  // It is JSON and has no job list: no object, no list, or no count that is a number.
  const jobs = JSON.parse(retry.out).jobs;
  const shapes = [
    {},
    { message: "Not Found" },
    { total_count: 4 },
    { jobs },
    { total_count: "4", jobs },
    { total_count: null, jobs },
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
  // A list with an entry that is no job record asks for nothing. An entry that has no name to
  // read fails the step. null and an empty record read as a job of no name and no conclusion,
  // which is neither a success nor a job without a runner, and stop it.
  const beside = (entry) => list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), entry]);
  for (const entry of [4, "macos", true, []]) failed(beside(entry), /Cannot index/);
  for (const entry of [null, {}]) expect(step([beside(entry), posted]), JSON.stringify(entry)).toEqual(stopped(others(1, 4)));
}, NESTED_RUN_TIMEOUT_MS);

test("a refused re-run fails the step after exactly one request", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const retry = list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]);
  const line = retried(1, 3).stdout;
  // GitHub refuses, as when the run is already running again. The step exits as the request
  // did, after its one line, and asks no second time.
  const refusal = { out: '{"message":"This workflow is already running","status":"403"}', err: "gh: This workflow is already running (HTTP 403)\n" };
  for (const status of [1, 2, 22, 255]) {
    expect(step([retry, { ...refusal, status }, posted, posted])).toEqual({ status, stdout: line, stderr: refusal.err, calls: [read(), POST] });
  }
  // The same at a later attempt, and when the request fails without a word.
  expect(step([retry, { status: 1 }, posted], { attempt: "5" })).toEqual({ status: 1, stdout: retried(1, 3, "5").stdout, stderr: "", calls: [read("5"), POST] });
  // When the stand-in has no answer for the request, the call is still counted, once.
  expect(step([retry])).toEqual({ status: 97, stdout: line, stderr: "stand-in gh: no answer was made for call 1\n", calls: [read(), POST] });
}, NESTED_RUN_TIMEOUT_MS);

test("without the repository, the run or the attempt the script makes no call", ({ onTestFinished }) => {
  const step = bench(onTestFinished);
  const retry = list([green(UBUNTU_24), green(UBUNTU_26), noRunner("macos"), redVerify]);
  const all = { REPO, RUN_ID, RUN_ATTEMPT: "1" };
  expect(step([retry, posted], { env: all })).toEqual(retried(1, 3));
  for (const name of Object.keys(all)) {
    for (const value of [undefined, ""]) {
      const env = { ...all, [name]: value };
      if (value === undefined) delete env[name];
      const result = step([retry, posted], { env });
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
    const begun = 3600 * (number - 1);
    // A job that ran again in this attempt has its times in it. A success carried over from an
    // earlier attempt has the new attempt's number and a new `created_at`, and its start and
    // its end as they were: it ends before it was created.
    const again = { run_attempt: number, created_at: at(begun), started_at: at(begun + 4), completed_at: at(begun + 130) };
    const carried = (name) => green(name, { run_attempt: number, created_at: at(begun) });
    const missed = (name, more = {}) => noRunner(name, { run_attempt: number, created_at: at(begun), started_at: at(begun), completed_at: at(begun + 902), ...more });
    const verify = record("verify", "failure", { run_attempt: number, created_at: at(begun + 902), started_at: at(begun + 905), completed_at: at(begun + 911) });
    expect(Date.parse(carried("macos").completed_at)).toBeLessThan(Date.parse(carried("macos").created_at));
    const asks = (jobs, count) => expect(step([list(jobs), posted], { attempt }), `attempt ${attempt}`).toEqual(retried(count, 3, attempt));
    const stops = (jobs, reason, more) => expect(step([list(jobs, more), posted], { attempt }), `attempt ${attempt}`).toEqual(stopped(reason, attempt));
    // It asks: the address that is read names this attempt, up to the fifth, the last that the
    // job's condition starts.
    asks([carried(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify], 1);
    asks([missed(UBUNTU_24), carried(UBUNTU_26), missed("macos"), verify], 2);
    asks([carried(UBUNTU_24), missed(UBUNTU_26, { completed_at: at(begun + 840) }), carried("macos"), verify], 1);
    // It stops, as at the first attempt: a job that failed on a runner, alone and beside a job
    // without one, 839 seconds, no job without a runner, an empty list and a short one.
    stops([carried(UBUNTU_24), carried(UBUNTU_26), record("macos", "failure", again), verify], others(1, 3));
    stops([record(UBUNTU_24, "failure", again), carried(UBUNTU_26), missed("macos"), verify], others(1, 3));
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
  // The script's environment is the one made for it: its three values and none of the test's.
  process.env.KEEL_RETRY_PROBE = "set by the test";
  onTestFinished(() => {
    delete process.env.KEEL_RETRY_PROBE;
  });
  const shown = 'echo "${KEEL_RETRY_PROBE-none} ${HOME-none} ${GH_TOKEN-none} ${REPO-none} ${RUN_ID-none} ${RUN_ATTEMPT-none}"';
  expect(made(shown)([], { attempt: "4" })).toEqual({ ...quiet, stdout: `none none none ${REPO} ${RUN_ID} 4\n`, calls: [] });
}, NESTED_RUN_TIMEOUT_MS);
