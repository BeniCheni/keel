import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { assessFailure, assessSuccess } from "../../ci/evidence.mjs";
import { cellName, expectedCells, expectedJobs, macosJob } from "../../ci/matrix.mjs";
import { NESTED_RUN_TIMEOUT_MS, commitAll, git, repoRoot, run, tempGit, write } from "./helpers.mjs";

function needs(payload) {
  return run(process.execPath, ["tools/ci/needs-check.mjs", JSON.stringify(payload)]);
}

// The names GitHub reports for the jobs that `verify` needs. They are written out here, not
// taken from matrix.mjs, so that a name dropped there fails these tests.
const UBUNTU_24 = "cell (ubuntu-latest, node 24)";
const UBUNTU_26 = "cell (ubuntu-latest, node 26)";
const NEEDED_JOBS = [UBUNTU_24, UBUNTU_26, "macos"];

// A run's jobs: every needed job succeeded unless `conclusions` says otherwise. A conclusion of
// null is a job that has not finished.
function jobs(conclusions = {}, verifyConclusion = "success") {
  return [
    ...NEEDED_JOBS.map((name) => ({ name, conclusion: name in conclusions ? conclusions[name] : "success" })),
    { name: "verify", conclusion: verifyConclusion },
  ];
}

test("needs-check rejects failure, cancelled, and skipped", () => {
  for (const result of ["failure", "cancelled", "skipped"]) {
    const runResult = needs({ cells: { result } });
    expect(runResult.status).not.toBe(0);
    expect(runResult.stderr).toContain(result);
  }
}, NESTED_RUN_TIMEOUT_MS);

test("needs-check accepts only all-success and still checks later jobs", () => {
  expect(needs({ cells: { result: "success", outputs: {} } }).status).toBe(0);
  expect(needs({ cells: { result: "success" }, other: { result: "success" } }).status).toBe(0);
  const mixed = needs({ cells: { result: "success" }, other: { result: "failure" } });
  expect(mixed.status).not.toBe(0);
  expect(mixed.stderr).toContain("other");
}, NESTED_RUN_TIMEOUT_MS);

// What `verify` hands the checker: its two needed jobs, `cells` and `macos`, in the order of
// its `needs` line. Every result but `success` is refused, for either job and in either order,
// so a checker that reads only one of the two, or only some results, fails here. `abandoned` is
// a result GitHub has given `macos` in this repository, when no runner took the job.
const NEEDED_RESULTS = ["failure", "cancelled", "skipped", "abandoned", "", null];

test("needs-check accepts cells and macos only when both succeeded, in either order", () => {
  const ok = { result: "success" };
  for (const order of [["cells", "macos"], ["macos", "cells"]]) {
    const given = (bad, result) => Object.fromEntries(order.map((name) => [name, name === bad ? { result } : ok]));
    expect(needs(given())).toEqual({ status: 0, stdout: "", stderr: "" });
    for (const bad of order) {
      for (const result of NEEDED_RESULTS) {
        expect(needs(given(bad, result))).toEqual({ status: 1, stdout: "", stderr: `needs-check: ${bad} result is ${String(result)}\n` });
      }
    }
  }
}, NESTED_RUN_TIMEOUT_MS);

test("needs-check rejects invalid input", () => {
  expect(run(process.execPath, ["tools/ci/needs-check.mjs", "not-json"]).status).not.toBe(0);
  expect(run(process.execPath, ["tools/ci/needs-check.mjs"], { env: { ...process.env, NEEDS: "" } }).status).not.toBe(0);
}, NESTED_RUN_TIMEOUT_MS);

test("matrix.mjs names the two Ubuntu cells and the macos job", () => {
  expect(cellName("ubuntu-latest", "24")).toBe(UBUNTU_24);
  expect(expectedCells()).toEqual([UBUNTU_24, UBUNTU_26]);
  expect(macosJob).toBe("macos");
  expect(expectedJobs()).toEqual(NEEDED_JOBS);
});

// Every result but the one a run must show: GitHub's other conclusions, and none yet.
const NOT_SUCCESS = ["failure", "cancelled", "skipped", "timed_out", "neutral", "", null];
const NOT_FAILURE = ["success", "cancelled", "skipped", "timed_out", "neutral", "", null];
const without = (list, name) => list.filter((job) => job.name !== name);
const twice = (list, name) => [...list, ...list.filter((job) => job.name === name)];

test("evidence accepts a green run and a run with a single red job", () => {
  expect(assessSuccess(jobs())).toEqual([]);
  expect(assessFailure(jobs())).toEqual(["failed job count 0", "verify did not fail"]);
  // A red verify alone is not a failure run: exactly one needed job failed, no fewer.
  expect(assessFailure(jobs({}, "failure"))).toEqual(["failed job count 0"]);
  for (const name of NEEDED_JOBS) {
    const red = jobs({ [name]: "failure" }, "failure");
    expect(assessFailure(red)).toEqual([]);
    expect(assessSuccess(red)).toEqual([`${name} is failure`, "verify is failure"]);
    // verify itself failed, and ran once.
    for (const conclusion of NOT_FAILURE) {
      expect(assessFailure(jobs({ [name]: "failure" }, conclusion))).toEqual(["verify did not fail"]);
    }
    expect(assessFailure(without(red, "verify"))).toEqual(["verify did not fail"]);
    expect(assessFailure(twice(red, "verify"))).toEqual(["verify did not fail"]);
    // The other two needed jobs succeeded: not failed too, and not anything else.
    for (const other of NEEDED_JOBS.filter((item) => item !== name)) {
      expect(assessFailure(jobs({ [name]: "failure", [other]: "failure" }, "failure"))).toEqual(["failed job count 2"]);
      for (const conclusion of NOT_SUCCESS.filter((item) => item !== "failure")) {
        expect(assessFailure(jobs({ [name]: "failure", [other]: conclusion }, "failure"))).toEqual(["another job was not success"]);
      }
    }
  }
  // Nor is a run in which all three failed.
  const allRed = jobs(Object.fromEntries(NEEDED_JOBS.map((name) => [name, "failure"])), "failure");
  expect(assessFailure(allRed)).toEqual(["failed job count 3"]);
  // In a success run verify succeeded, and ran once.
  for (const conclusion of NOT_SUCCESS) {
    expect(assessSuccess(jobs({}, conclusion))).toEqual([`verify is ${conclusion}`]);
  }
  expect(assessSuccess(without(jobs(), "verify"))).toEqual(["verify count 0"]);
  expect(assessSuccess(twice(jobs(), "verify"))).toEqual(["verify count 2"]);
});

test("evidence rejects a run where a needed job is missing or has any result but success", () => {
  for (const name of NEEDED_JOBS) {
    for (const conclusion of NOT_SUCCESS) {
      expect(assessSuccess(jobs({ [name]: conclusion }))).toEqual([`${name} is ${conclusion}`]);
    }
    expect(assessSuccess(without(jobs(), name))).toEqual([`missing ${name}`]);
    const other = NEEDED_JOBS.find((item) => item !== name);
    expect(assessFailure(without(jobs({ [other]: "failure" }, "failure"), name))).toEqual(["missing job"]);
  }
});

// A needed job's name is in a run once. The second job of that name is put first and put last:
// reading only the first match would pass whichever of the two it did not reach.
test("evidence refuses a run that shows a needed job more than once", () => {
  const also = { success: [], failure: ["failed job count 2"], skipped: ["another job was not success"] };
  for (const name of NEEDED_JOBS) {
    for (const conclusion of Object.keys(also)) {
      const extra = { name, conclusion };
      const green = jobs();
      expect(assessSuccess([...green, extra])).toEqual([`${name} count 2`]);
      expect(assessSuccess([extra, ...green])).toEqual([`${name} count 2`]);
      expect(assessSuccess([extra, ...green, extra])).toEqual([`${name} count 3`]);
      for (const failedName of NEEDED_JOBS) {
        const red = jobs({ [failedName]: "failure" }, "failure");
        expect(assessFailure([...red, extra])).toEqual([`${name} count 2`, ...also[conclusion]]);
        expect(assessFailure([extra, ...red])).toEqual([`${name} count 2`, ...also[conclusion]]);
      }
    }
  }
});

// Reads the one shape that verify.yml uses: jobs at two spaces, a job's own keys at four, its
// steps at six. It is not a YAML parser. It throws on a line it does not know and on a repeated
// key, so that a new shape fails the tests below instead of slipping past them.
// A blank line holds nothing but spaces. JavaScript's `trim` also empties a line of spaces and
// one of 20 other characters, so such a line after a command was passed over here. By Ruby's
// YAML parser, 17 of the 20 are text that is folded into the command: U+00A0, U+1680, U+2000 to
// U+200A, U+202F, U+205F, U+3000 and U+FEFF. A tab leaves the command as it is, and a vertical
// tab or a form feed is a parse error. None of the 20 makes a blank line for this reader.
const isBlank = (line) => /^ *$/.test(line);

function readWorkflow(text) {
  // YAML can also end a line at each of these four characters. This reader splits on "\n" alone,
  // so one of them inside a comment would hide the rest of that line from the tests below.
  if (/[\r\u0085\u2028\u2029]/.test(text)) throw new Error("workflow: a line break that is not a newline");
  const marker = "\njobs:\n";
  const at = text.indexOf(marker);
  if (at === -1) throw new Error("workflow: no jobs");
  const pieces = text.slice(at + marker.length).split(/^ {2}([a-z][a-z0-9_-]*):\n/m);
  if (!pieces[0].split("\n").every(isBlank)) throw new Error("workflow: text before the first job");
  const found = {};
  for (let index = 1; index < pieces.length; index += 2) {
    const id = pieces[index];
    const parts = pieces[index + 1].split(/^ {4}steps:\n/m);
    if (id in found || parts.length !== 2) throw new Error(`workflow: cannot read job ${id}`);
    found[id] = { head: parts[0], steps: readSteps(parts[1]) };
  }
  return { top: text.slice(0, at + 1), jobs: found };
}

function readSteps(text) {
  const steps = [];
  let step = null;
  let open = null;
  const set = (target, key, value) => {
    if (key in target) throw new Error(`workflow: repeated key ${key}`);
    target[key] = value;
  };
  const close = () => {
    if (open && open.lines) set(step, open.key, open.lines.join("\n"));
    open = null;
  };
  for (const line of text.split("\n")) {
    const blank = isBlank(line);
    if (open && !blank && line.startsWith(" ".repeat(10))) {
      if (open.lines) {
        open.lines.push(line.slice(10));
        continue;
      }
      const entry = /^ {10}([A-Za-z_][\w-]*): (.+)$/.exec(line);
      if (!entry) throw new Error(`workflow: unknown line: ${line}`);
      set(open.map, entry[1], entry[2]);
      continue;
    }
    close();
    if (blank || /^ *#/.test(line)) continue;
    const first = /^ {6}- ([A-Za-z_][\w-]*): (.+)$/.exec(line);
    const more = /^ {8}([A-Za-z_][\w-]*):(?: (.+))?$/.exec(line);
    if (first) {
      step = {};
      steps.push(step);
      set(step, first[1], first[2]);
    } else if (more && step) {
      if (more[2] === undefined) {
        open = { map: {} };
        set(step, more[1], open.map);
      } else if (more[2] === "|") {
        open = { key: more[1], lines: [] };
      } else {
        set(step, more[1], more[2]);
      }
    } else {
      throw new Error(`workflow: unknown line: ${line}`);
    }
  }
  close();
  return steps;
}

function workflow() {
  return readWorkflow(readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8"));
}

const checkout = { name: "Checkout", uses: "actions/checkout@v4", with: { "fetch-depth": "0" } };
const fetchMain = { name: "Fetch origin/main", run: "git fetch origin main:refs/remotes/origin/main" };

// A step that starts unless the run was cancelled, once the step with this id has succeeded.
const after = (id) => `\${{ !cancelled() && steps.${id}.outcome == 'success' }}`;

// What ends a Node part: the checkout is as the job was given it. It is on the commit in
// GITHUB_SHA, no tracked file is changed and no untracked file is added. An unset GITHUB_SHA, a
// failed `git rev-parse` and a failed `git status` each fail the step; none reads as unchanged.
// The script says which of the two it found, a moved commit or a changed file, and puts nothing
// back.
const unchanged = (node) =>
  [
    'if [ -z "${GITHUB_SHA:-}" ]; then',
    '  echo "checkout-unchanged: GITHUB_SHA is not set, so the commit this job was given is not known" >&2',
    "  exit 1",
    "fi",
    'commit="$(git rev-parse --verify HEAD)"',
    'changed="$(git status --porcelain --untracked-files=all)"',
    'if [ "$commit" != "$GITHUB_SHA" ]; then',
    `  echo "checkout-unchanged: after pnpm verify on Node ${node} the checkout is on commit $commit, not on $GITHUB_SHA, the commit this job was given" >&2`,
    "fi",
    'if [ -n "$changed" ]; then',
    `  echo "checkout-unchanged: pnpm verify on Node ${node} left the checkout changed" >&2`,
    "  printf '%s\\n' \"$changed\" >&2",
    "fi",
    'if [ "$commit" != "$GITHUB_SHA" ] || [ -n "$changed" ]; then',
    "  exit 1",
    "fi",
    'echo "checkout-unchanged: on $GITHUB_SHA, with nothing changed"',
  ].join("\n");

// One Node part of the macos job: its own Node, an emptied checkout, its own install, the
// version line, `pnpm verify` with the iOS controls required, then the check of the checkout.
// The check has the condition `pnpm verify` has, so it runs whether that passed or failed.
const nodePart = (node) => [
  {
    name: `Setup Node ${node}`,
    id: `node_${node}`,
    if: after("pnpm"),
    uses: "actions/setup-node@v4",
    with: { "node-version": node, cache: "pnpm" },
  },
  { name: `Clean checkout (node ${node})`, id: `clean_${node}`, if: after(`node_${node}`), run: "git clean -ffdx" },
  { name: `Install (node ${node})`, id: `install_${node}`, if: after(`clean_${node}`), run: "pnpm install --frozen-lockfile" },
  { name: `Node version (node ${node})`, id: `version_${node}`, if: after(`install_${node}`), run: "node --version" },
  { name: `Verify (node ${node})`, if: after(`version_${node}`), env: { KEEL_IOS_CONTROLS: "required" }, run: "pnpm verify" },
  { name: `Checkout unchanged (node ${node})`, if: after(`version_${node}`), run: unchanged(node) },
];

// The Swift part, on the Node 24 part's install: its first step waits for that install and for
// nothing after it. Each command is the one the swift job ran.
const swiftPart = [
  {
    name: "iOS SDK",
    id: "sdk",
    if: after("install_24"),
    run: [
      'sdk="$(xcrun --sdk iphoneos --show-sdk-version)"',
      'major="${sdk%%.*}"',
      'if [ "$major" -lt 27 ]; then',
      '  echo "ios-sdk: selected Xcode iOS SDK is older than 27.0" >&2',
      "  exit 1",
      "fi",
      'echo "ios-sdk $sdk"',
    ].join("\n"),
  },
  { name: "Swift tests", id: "swift", if: after("sdk"), run: "swift test --package-path apps/ios/KeelCoreHost" },
  {
    name: "Binary controls",
    id: "controls",
    if: after("swift"),
    env: { KEEL_IOS_CONTROLS: "required" },
    // In two pieces: test-contract.test.mjs refuses a string here that ends in a test file's name.
    run: "pnpm exec vitest run --config tools/vitest.config.mjs tools/ios/test/binary-check" + ".test.mjs",
  },
  {
    name: "Unsigned app",
    if: after("controls"),
    run: [
      "set -euo pipefail",
      'work="$(mktemp -d)"',
      "trap 'rm -rf \"$work\"' EXIT",
      "for configuration in Release Verification; do",
      "  xcodebuild build \\",
      "    -project apps/ios/Keel.xcodeproj \\",
      "    -scheme Keel \\",
      '    -configuration "$configuration" \\',
      "    -destination 'generic/platform=iOS' \\",
      '    -derivedDataPath "$work/derived" \\',
      "    CODE_SIGNING_ALLOWED=NO",
      '  app="$work/derived/Build/Products/$configuration-iphoneos/Keel.app"',
      '  cmp -s "$app/core.js" apps/ios/Keel/Resources/core.js',
      '  node tools/ios/binary-check.mjs "$app/Keel"',
      "done",
      "node tools/ios/allowlist-usage.mjs \\",
      '  "$work/derived/Build/Products/Release-iphoneos/Keel.app/Keel" \\',
      '  "$work/derived/Build/Products/Verification-iphoneos/Keel.app/Keel"',
    ].join("\n"),
  },
];

const macosSetup = [checkout, fetchMain, { name: "Setup pnpm", id: "pnpm", uses: "pnpm/action-setup@v4" }];
const macosSteps = [...macosSetup, ...nodePart("26"), ...nodePart("24"), ...swiftPart];
const names = (steps) => steps.map((step) => step.name);

test("the workflow reader refuses a line break that it would not see", () => {
  const text = readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8");
  const step = "      - name: Verify in a network namespace\n";
  expect(text.split(step).length).toBe(2);
  expect(() => readWorkflow(text)).not.toThrow();
  // Behind any of the four, a comment line can carry a condition that only YAML reads.
  for (const mark of ["\r", "\u0085", "\u2028", "\u2029"]) {
    const hidden = text.replace(step, `${step}        # note${mark}        if: false\n`);
    expect(() => readWorkflow(hidden)).toThrow("workflow: a line break that is not a newline");
  }
  expect(() => readWorkflow(text.replaceAll("\n", "\r\n"))).toThrow("workflow: a line break that is not a newline");
});

// Every character but the space that JavaScript's `trim` drops and this reader does not already
// refuse as a line break: tab, vertical tab, form feed, U+00A0, U+1680, U+2000 to U+200A,
// U+202F, U+205F, U+3000 and U+FEFF.
const TRIMMED = [
  "\t",
  "\v",
  "\f",
  "\u00a0",
  "\u1680",
  ...Array.from({ length: 11 }, (_, index) => String.fromCharCode(0x2000 + index)),
  "\u202f",
  "\u205f",
  "\u3000",
  "\ufeff",
];

test("the workflow reader takes a line as blank only when it holds nothing but spaces", () => {
  const text = readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8");
  const lines = text.split("\n");
  const clean = readWorkflow(text);
  expect(TRIMMED.length).toBe(20);
  expect(TRIMMED.every((mark) => mark.length === 1 && mark.trim() === "")).toBe(true);
  // A line of spaces changes nothing, wherever it is put.
  const withLine = (index, line) => [...lines.slice(0, index + 1), line, ...lines.slice(index + 1)].join("\n");
  expect(readWorkflow(withLine(lines.indexOf("jobs:"), "  "))).toEqual(clean);
  expect(readWorkflow(withLine(lines.lastIndexOf("        run: git clean -ffdx"), " ".repeat(10)))).toEqual(clean);
  // A line of ten spaces and one of the 20 is seen after every line of the file: the reader
  // throws, or what it reads is no longer what it read before.
  const seen = (changed) => {
    try {
      expect(readWorkflow(changed)).not.toEqual(clean);
    } catch (error) {
      if (!String(error.message).startsWith("workflow: ")) throw error;
    }
  };
  for (const mark of TRIMMED) {
    for (let index = 0; index < lines.length - 1; index += 1) seen(withLine(index, " ".repeat(10) + mark));
  }
  // After a command that is written on its `run:` line, YAML would fold such a line into the
  // command for 17 of the 20: `git clean -ffdx` would gain an argument, and remove nothing. The
  // reader refuses the line for all 20.
  const commands = lines.flatMap((line, index) => (/^ {8}run: [^|]/.test(line) ? [index] : []));
  expect(commands.map((index) => lines[index].trim())).toEqual([
    "run: git fetch origin main:refs/remotes/origin/main",
    "run: pnpm install --frozen-lockfile",
    "run: node --version",
    "run: bash tools/ci/verify-netns.sh",
    "run: git fetch origin main:refs/remotes/origin/main",
    "run: git clean -ffdx",
    "run: pnpm install --frozen-lockfile",
    "run: node --version",
    "run: pnpm verify",
    "run: git clean -ffdx",
    "run: pnpm install --frozen-lockfile",
    "run: node --version",
    "run: pnpm verify",
    "run: swift test --package-path apps/ios/KeelCoreHost",
    "run: pnpm exec vitest run --config tools/vitest.config.mjs tools/ios/test/binary-check" + ".test.mjs",
    "run: node tools/ci/needs-check.mjs",
  ]);
  for (const mark of TRIMMED) {
    for (const index of commands) {
      for (const indent of [9, 10, 12]) {
        expect(() => readWorkflow(withLine(index, " ".repeat(indent) + mark))).toThrow("workflow: unknown line");
      }
    }
    // The same line between `jobs:` and the first job.
    expect(() => readWorkflow(withLine(lines.indexOf("jobs:"), `  ${mark}`))).toThrow("workflow: text before the first job");
  }
});

test("the workflow runs on every pull request and every push to main, read-only, as three jobs", () => {
  const { top, jobs: found } = workflow();
  expect(top).toBe(
    ["name: verify", "", "on:", "  pull_request:", "  push:", "    branches:", "      - main", "", "permissions:", "  contents: read", "", ""].join("\n"),
  );
  expect(Object.keys(found)).toEqual(["cells", "macos", "verify"]);
});

test("cells runs on Ubuntu only, on both Nodes, and always verifies inside the network namespace", () => {
  const { cells } = workflow().jobs;
  const netns = readFileSync(`${repoRoot}/tools/ci/verify-netns.sh`, "utf8");
  expect(cells.head).toBe(
    [
      "    name: cell (${{ matrix.os }}, node ${{ matrix.node }})",
      "    runs-on: ${{ matrix.os }}",
      "    timeout-minutes: 20",
      "    strategy:",
      "      fail-fast: false",
      "      matrix:",
      "        os: [ubuntu-latest]",
      "        node: [24, 26]",
      "",
    ].join("\n"),
  );
  // No step has a condition: a cell that could not enter the namespace fails, it does not skip.
  expect(cells.steps).toEqual([
    checkout,
    fetchMain,
    { name: "Setup pnpm", uses: "pnpm/action-setup@v4" },
    { name: "Setup Node", uses: "actions/setup-node@v4", with: { "node-version": "${{ matrix.node }}", cache: "pnpm" } },
    { name: "Install", run: "pnpm install --frozen-lockfile" },
    { name: "Node version", run: "node --version" },
    { name: "Verify in a network namespace", run: "bash tools/ci/verify-netns.sh" },
  ]);
  expect(netns).toContain("unshare");
  expect(netns).toContain("--net");
  // The names matrix.mjs expects are the names this matrix gives its cells.
  const list = (key) => new RegExp(`^        ${key}: \\[(.+)\\]$`, "m").exec(cells.head)[1].split(", ");
  expect(list("os").flatMap((os) => list("node").map((node) => cellName(os, node)))).toEqual(expectedCells());
});

test("macos is one job on xcode-27 with three parts in order: Node 26, Node 24, then Swift", () => {
  const text = readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8");
  const { macos } = workflow().jobs;
  expect(macos.head).toBe(["    name: macos", "    runs-on: xcode-27", "    timeout-minutes: 40", ""].join("\n"));
  expect(macos.head).toContain(`name: ${macosJob}\n`);
  expect(names(macos.steps)).toEqual([
    "Checkout",
    "Fetch origin/main",
    "Setup pnpm",
    "Setup Node 26",
    "Clean checkout (node 26)",
    "Install (node 26)",
    "Node version (node 26)",
    "Verify (node 26)",
    "Checkout unchanged (node 26)",
    "Setup Node 24",
    "Clean checkout (node 24)",
    "Install (node 24)",
    "Node version (node 24)",
    "Verify (node 24)",
    "Checkout unchanged (node 24)",
    "iOS SDK",
    "Swift tests",
    "Binary controls",
    "Unsigned app",
  ]);
  expect(macos.steps.slice(0, 3)).toEqual(macosSetup);
  // No other runner does macOS work, in this job or in any other.
  expect(text).not.toContain("macos-latest");
  expect(text.match(/runs-on: .*/g)).toEqual(["runs-on: ${{ matrix.os }}", "runs-on: xcode-27", "runs-on: ubuntu-latest"]);
});

test("each Node part of macos starts from an emptied checkout, installs for itself and requires the iOS controls", () => {
  const { steps } = workflow().jobs.macos;
  expect(steps.slice(3, 9)).toEqual(nodePart("26"));
  expect(steps.slice(9, 15)).toEqual(nodePart("24"));
});

test("the checkout check of each Node part passes an unchanged checkout and fails a changed one", ({ onTestFinished }) => {
  const { steps } = workflow().jobs.macos;
  for (const node of ["26", "24"]) {
    const step = steps.find((item) => item.name === `Checkout unchanged (node ${node})`);
    const repo = tempGit();
    onTestFinished(repo.cleanup);
    write(repo.root, "tracked.txt", "one\n");
    write(repo.root, ".gitignore", "ignored/\n");
    commitAll(repo.root, "init");
    const head = () => git(repo.root, ["rev-parse", "HEAD"]).stdout.trim();
    const given = head();
    expect(given).toMatch(/^[0-9a-f]{40}$/);
    // `bash -e` is the shell GitHub gives a `run` step that names none. GITHUB_SHA is the commit
    // the job was given, and null leaves it unset. The one this test itself runs under, if any,
    // is never passed on.
    const check = (cwd, sha = given) => {
      const env = { ...process.env };
      delete env.GITHUB_SHA;
      if (sha !== null) env.GITHUB_SHA = sha;
      return run("bash", ["-e", "-c", step.run], { cwd, env });
    };
    const same = { status: 0, stdout: `checkout-unchanged: on ${given}, with nothing changed\n`, stderr: "" };
    const moved = (commit, sha) =>
      `checkout-unchanged: after pnpm verify on Node ${node} the checkout is on commit ${commit}, not on ${sha}, the commit this job was given`;
    const changed = (lines) => [`checkout-unchanged: pnpm verify on Node ${node} left the checkout changed`, ...lines];
    const said = (lines) => ({ status: 1, stdout: "", stderr: [...lines, ""].join("\n") });
    // An ignored file is not a change: node_modules is one.
    write(repo.root, "ignored/file.txt", "x\n");
    expect(check(repo.root)).toEqual(same);
    // A tracked file changed, staged or not.
    write(repo.root, "tracked.txt", "two\n");
    expect(check(repo.root)).toEqual(said(changed([" M tracked.txt"])));
    // It puts nothing back: the change is still there, and a second run says the same.
    expect(readFileSync(join(repo.root, "tracked.txt"), "utf8")).toBe("two\n");
    expect(check(repo.root)).toEqual(said(changed([" M tracked.txt"])));
    expect(git(repo.root, ["add", "tracked.txt"]).status).toBe(0);
    expect(check(repo.root)).toEqual(said(changed(["M  tracked.txt"])));
    expect(git(repo.root, ["reset", "--hard", "HEAD"]).status).toBe(0);
    expect(check(repo.root)).toEqual(same);
    // An untracked file added, named by its own path.
    write(repo.root, "added/file.txt", "x\n");
    expect(check(repo.root)).toEqual(said(changed(["?? added/file.txt"])));
    expect(readFileSync(join(repo.root, "added/file.txt"), "utf8")).toBe("x\n");
    // Both kinds at once, each path on its own line.
    write(repo.root, "tracked.txt", "two\n");
    expect(check(repo.root)).toEqual(said(changed([" M tracked.txt", "?? added/file.txt"])));
    // No commit to compare with is a failure, whether GITHUB_SHA is unset or empty, and it is
    // said before anything else is looked at.
    const unknown = said(["checkout-unchanged: GITHUB_SHA is not set, so the commit this job was given is not known"]);
    expect(check(repo.root, null)).toEqual(unknown);
    expect(check(repo.root, "")).toEqual(unknown);
    expect(git(repo.root, ["reset", "--hard", "HEAD"]).status).toBe(0);
    expect(git(repo.root, ["clean", "-fd"]).status).toBe(0);
    expect(check(repo.root, null)).toEqual(unknown);
    expect(check(repo.root)).toEqual(same);
    // A clean checkout on another commit is not the checkout the job was given: `git status`
    // has nothing to say about it, since it compares with whatever HEAD is now.
    write(repo.root, "tracked.txt", "three\n");
    commitAll(repo.root, "later");
    const later = head();
    expect(later).not.toBe(given);
    expect(git(repo.root, ["status", "--porcelain", "--untracked-files=all"]).stdout).toBe("");
    expect(check(repo.root)).toEqual(said([moved(later, given)]));
    // The same when the checkout went back to an earlier commit, or to a detached one.
    expect(git(repo.root, ["checkout", "--detach", given]).status).toBe(0);
    expect(check(repo.root, later)).toEqual(said([moved(given, later)]));
    expect(check(repo.root)).toEqual(same);
    // A name for the commit is not the commit: only the full id that GitHub gives passes.
    expect(check(repo.root, given.slice(0, 12))).toEqual(said([moved(given, given.slice(0, 12))]));
    // Moved and changed at once: it says both.
    write(repo.root, "added/file.txt", "x\n");
    expect(check(repo.root, later)).toEqual(said([moved(given, later), ...changed(["?? added/file.txt"])]));
    // A Git command that fails is a failure, not an unchanged checkout and not a moved one.
    // Outside a repository both commands fail. Where there is no commit yet `git rev-parse`
    // fails alone, and with a broken index `git status` fails alone.
    const plain = mkdtempSync(join(tmpdir(), "keel-nogit-"));
    onTestFinished(() => rmSync(plain, { recursive: true, force: true }));
    const unborn = tempGit();
    onTestFinished(unborn.cleanup);
    expect(git(unborn.root, ["status", "--porcelain", "--untracked-files=all"])).toEqual({ status: 0, stdout: "", stderr: "" });
    expect(git(unborn.root, ["rev-parse", "--verify", "HEAD"]).status).not.toBe(0);
    write(repo.root, ".git/index", "not an index\n");
    expect(git(repo.root, ["rev-parse", "--verify", "HEAD"]).stdout.trim()).toBe(given);
    expect(git(repo.root, ["status", "--porcelain", "--untracked-files=all"]).status).not.toBe(0);
    for (const cwd of [plain, unborn.root, repo.root]) {
      const failed = check(cwd);
      expect(failed.status).not.toBe(0);
      expect(failed.stdout).toBe("");
      expect(failed.stderr).not.toBe("");
      expect(failed.stderr).not.toContain("checkout-unchanged");
    }
  }
}, NESTED_RUN_TIMEOUT_MS);

test("the Swift part of macos keeps the four Swift steps and their commands", () => {
  expect(workflow().jobs.macos.steps.slice(15)).toEqual(swiftPart);
});

// Which steps of a job start, as GitHub decides it for the two conditions the macos job uses.
// A step with no `if` starts when every step so far succeeded and the run is not cancelled.
// The other condition starts a step unless the run is cancelled, once the named step succeeded.
function started(steps, { fail, cancelAfter } = {}) {
  const outcome = {};
  const list = [];
  let failed = false;
  let cancelled = false;
  for (const step of steps) {
    if ("continue-on-error" in step) throw new Error(`workflow: ${step.name} hides its failure`);
    let starts = !failed && !cancelled;
    if (step.if !== undefined) {
      const condition = /^\$\{\{ !cancelled\(\) && steps\.([a-z0-9_]+)\.outcome == 'success' \}\}$/.exec(step.if);
      if (!condition || !(condition[1] in outcome)) throw new Error(`workflow: unknown condition on ${step.name}: ${step.if}`);
      starts = !cancelled && outcome[condition[1]] === "success";
    }
    const result = !starts ? "skipped" : step.name === fail ? "failure" : "success";
    if (starts) list.push(step.name);
    if (result === "failure") failed = true;
    if (step.id !== undefined) {
      if (step.id in outcome) throw new Error(`workflow: repeated id ${step.id}`);
      outcome[step.id] = result;
    }
    if (step.name === cancelAfter) cancelled = true;
  }
  return list;
}

test("a failed part of macos does not stop a later part, a cancellation stops them all, and no step hides a failure", () => {
  const text = readFileSync(`${repoRoot}/.github/workflows/verify.yml`, "utf8");
  const { steps } = workflow().jobs.macos;
  const all = names(steps);
  const [setup, node26, node24, swift] = [all.slice(0, 3), all.slice(3, 9), all.slice(9, 15), all.slice(15)];
  const upTo = (part, name) => part.slice(0, part.indexOf(name) + 1);
  // What starts in a Node part when one of its steps fails: the steps up to that one, and the
  // check of the checkout too when the step that failed is `pnpm verify`.
  const failedAt = (part, name) => (name.startsWith("Verify (") ? part : upTo(part, name));

  expect(started(steps)).toEqual(all);
  // A failure before the parts leaves nothing to run them on.
  for (const name of setup) expect(started(steps, { fail: name })).toEqual(upTo(setup, name));
  // A failure in the Node 26 part ends that part only.
  for (const name of node26) {
    expect(started(steps, { fail: name })).toEqual([...setup, ...failedAt(node26, name), ...node24, ...swift]);
  }
  expect(failedAt(node26, "Verify (node 26)").at(-1)).toBe("Checkout unchanged (node 26)");
  expect(failedAt(node26, "Node version (node 26)").at(-1)).toBe("Node version (node 26)");
  // The Swift part runs on the Node 24 part's install. It starts once that install succeeded,
  // whatever the version line, `pnpm verify` and the check of the checkout did after it, and it
  // does not start when that install was never made.
  expect(node24.slice(0, 3)).toEqual(["Setup Node 24", "Clean checkout (node 24)", "Install (node 24)"]);
  for (const name of node24.slice(0, 3)) {
    expect(started(steps, { fail: name })).toEqual([...setup, ...node26, ...upTo(node24, name)]);
  }
  expect(started(steps, { fail: "Node version (node 24)" })).toEqual([...setup, ...node26, ...upTo(node24, "Node version (node 24)"), ...swift]);
  expect(started(steps, { fail: "Verify (node 24)" })).toEqual(all);
  expect(started(steps, { fail: "Checkout unchanged (node 24)" })).toEqual(all);
  // Inside the Swift part a failure stops the Swift steps after it, as it did in the swift job.
  for (const name of swift) {
    expect(started(steps, { fail: name })).toEqual([...setup, ...node26, ...node24, ...upTo(swift, name)]);
  }
  // After a cancellation no step starts, whether or not a step had failed before it.
  const afterFailedInstall = [...setup, ...upTo(node26, "Install (node 26)"), ...node24, ...swift];
  for (const name of all) {
    expect(started(steps, { cancelAfter: name })).toEqual(upTo(all, name));
    expect(started(steps, { fail: "Install (node 26)", cancelAfter: name })).toEqual(
      afterFailedInstall.filter((item) => all.indexOf(item) <= all.indexOf(name)),
    );
  }
  // A failed step fails its job unless something says otherwise, and nothing here does.
  expect(text).not.toContain("continue-on-error");
});

test("verify needs cells and macos, runs whatever they did, and checks their results", () => {
  const { verify } = workflow().jobs;
  expect(verify.head).toBe(
    ["    name: verify", "    if: always()", "    needs: [cells, macos]", "    runs-on: ubuntu-latest", "    timeout-minutes: 10", ""].join("\n"),
  );
  expect(verify.steps).toEqual([
    checkout,
    { name: "Setup Node", uses: "actions/setup-node@v4", with: { "node-version": "24" } },
    { name: "Check needed jobs", env: { NEEDS: "${{ toJSON(needs) }}" }, run: "node tools/ci/needs-check.mjs" },
  ]);
});
