/**
 * The cross-checks, each a command run as a seat runs it.
 *
 * The pinned command itself (`check` and `status` only) has to print what the in-process run
 * printed. The command finds no real `gh`: its PATH holds one folder with a stand-in, a shell
 * script of builtins that prints the answers the made-up GitHub gave and fails on anything else.
 *
 * `validate.mjs` itself, given each validator comment as a file, has to exit 0 or 1 and name the
 * reasons the in-process run named. Its Git is the temporary repository's: it runs with that
 * repository's environment, so it reads neither the clone's repository nor the machine's
 * configuration. The few cases whose Git the replay makes fail are left out here: the command
 * starts the real Git, which does not fail on request.
 *
 * `validate.mjs` named through a symlinked folder has to do the same. A clone under a temporary
 * folder that is a symlink is named that way, and a script that takes itself for an imported
 * module there would check nothing and exit 0.
 *
 * `validate.mjs` in a copy of the repository whose `.elenchus.json` is missing or cannot be parsed
 * has to exit 2 with one line, as for arguments it cannot use: exit 1 is for a refused record,
 * and no record was checked. The same copy with keel's own configuration has to accept a good
 * comment, so that the exit 2 is the configuration's doing and not the copy's.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO } from "./made-up-review.mjs";
import { cliPath, repoRoot } from "./pinned.mjs";
import { runCheck, runStatus } from "./replay-run.mjs";
import { argumentCases } from "./replay-validator.mjs";
import { CONDITIONS } from "./validator.mjs";

const validatorPath = join(repoRoot, "tools", "elenchus", "validate.mjs");
const guard = () => (process.env.NODE_OPTIONS ? { NODE_OPTIONS: process.env.NODE_OPTIONS } : {});
const sorted = (values) => [...new Set(values)].sort();

const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;

function standIn(dir, seen) {
  const answers = new Map();
  for (const { path, paginate, value } of seen) {
    // The command asks for pages with `--paginate --slurp`, six arguments in all, and for one answer with four.
    answers.set(`${paginate ? 6 : 4}:${path}`, JSON.stringify(paginate ? [value] : value));
  }
  const script = [
    "#!/bin/sh",
    "for last do :; done",
    'case "$#:$last" in',
    ...[...answers].map(([key, answer]) => `${quote(key)}) printf '%s\\n' ${quote(answer)} ;;`),
    "*) printf '%s\\n' \"the stand-in gh has no answer for $*\" >&2; exit 1 ;;",
    "esac",
    "",
  ].join("\n");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "gh"), script);
  chmodSync(join(dir, "gh"), 0o755);
}

/** Returns what differs between the command and the in-process run for one case, as text lines. */
export async function crossCheck(item, { config, repo }, index) {
  const point = item.review.at();
  const wrong = [];
  for (const [command, run] of [["check", runCheck], ["status", runStatus]]) {
    const seen = [];
    const inProcess = await run(config, point, seen);
    const dir = join(repo.root, `gh-${index}-${command}`);
    standIn(dir, seen);
    const ran = spawnSync(process.execPath, [cliPath, command, `${REPO}#${item.review.pr}`, "--config", join(repoRoot, ".elenchus.json")], {
      cwd: repo.root,
      env: { PATH: dir, ...guard() },
      encoding: "utf8",
    });
    if (ran.error) wrong.push(`${command}: ${ran.error.message}`);
    else if (ran.status !== inProcess.exit) wrong.push(`${command} exits ${ran.status}, not ${inProcess.exit}: ${ran.stderr.trim()}`);
    else if (ran.stdout !== inProcess.text) wrong.push(`${command} prints something else:\n${ran.stdout}`);
  }
  return wrong;
}

/** Returns what differs between `validate.mjs` run as a command and the in-process run, as text lines. */
export function crossCheckValidator(cases, repo) {
  const wrong = [];
  const dir = join(repo.root, "comments");
  mkdirSync(dir, { recursive: true });
  const command = (argv) => spawnSync(process.execPath, [validatorPath, ...argv], { cwd: repo.root, env: { ...repo.env, ...guard() }, encoding: "utf8" });
  const save = (name, text) => {
    const path = join(dir, `${name}.md`);
    writeFileSync(path, text);
    return path;
  };
  for (const [index, { label, input, prepare, run, after, inProcess }] of cases.entries()) {
    // A case whose Git is made to fail has no command to give: the command starts the real Git.
    if (inProcess) continue;
    const argv = [save(`${index}-comment`, input.text), String(input.pr), input.pass, input.head];
    if (input.first === undefined && input.vendor !== undefined) {
      wrong.push(`${label}: the command cannot be given <vendor> without <first>`);
      continue;
    }
    // Without <first> and <vendor> the command has no place for earlier comments, so it gets none.
    if (input.first !== undefined && input.vendor === undefined) argv.push(input.first);
    else if (input.first !== undefined) argv.push(input.first, input.vendor, ...(input.earlier ?? []).map(({ text }, at) => save(`${index}-earlier-${at + 1}`, text)));
    const named = sorted(run(CONDITIONS).reasons.map(({ id }) => id));
    prepare();
    const ran = command(argv);
    const refused = sorted(ran.stdout?.split("\n").filter((line) => line.startsWith("refused ")).map((line) => line.slice("refused ".length, line.indexOf(":"))) ?? []);
    const exit = named.length ? 1 : 0;
    if (ran.error) wrong.push(`${label}: ${ran.error.message}`);
    else if (ran.status !== exit) wrong.push(`${label}: exits ${ran.status}, not ${exit}: ${ran.stderr.trim()}`);
    else if (refused.join(" ") !== named.join(" ")) wrong.push(`${label}: names ${refused.join(", ") || "no reason"}, not ${named.join(", ") || "none"}`);
    else if (exit === 0 && ran.stdout !== `ok: Pass ${input.pass} record of PR ${input.pr} at ${input.head}\n`) wrong.push(`${label}: prints something else:\n${ran.stdout}`);
    for (const text of after ? after() : []) wrong.push(`${label}: ${text}`);
  }
  // The last case leaves its stray thing behind. Nothing after this loop should meet it.
  repo.setStray(null);
  // Each misuse of the arguments, beside files that are there to read, so that the arguments alone stop the command.
  const [file, earlier] = [save("usage", cases[0].input.text), save("usage-earlier", cases[0].input.text)];
  for (const { what, argv } of argumentCases(cases).filter(({ taken }) => !taken)) {
    const ran = command(argv(file, earlier));
    if (ran.error) wrong.push(`${what}: ${ran.error.message}`);
    else if (ran.status !== 2 || !ran.stderr.includes("usage: ")) wrong.push(`${what}: exits ${ran.status}, not 2 with the usage line`);
    else if (ran.stdout !== "") wrong.push(`${what}: exits 2 but prints ${ran.stdout.trim()}`);
  }
  return wrong;
}

/** Returns what `validate.mjs` gets wrong when it is named through a symlinked folder, as text lines. */
export function crossCheckLinked(cases, repo) {
  const wrong = [];
  const dir = join(repo.root, "comments");
  mkdirSync(dir, { recursive: true });
  const linked = join(repo.root, "linked");
  symlinkSync(join(repoRoot, "tools", "elenchus"), linked, "dir");
  const bad = cases.find(({ expect }) => expect.length === 1 && expect[0] === "one-block");
  const good = cases.find(({ expect }) => expect.length === 0);
  for (const [what, { input }, exit] of [["a bad comment", bad, 1], ["a good comment", good, 0]]) {
    const file = join(dir, `linked-${exit}.md`);
    writeFileSync(file, input.text);
    const ran = spawnSync(process.execPath, [join(linked, "validate.mjs"), file, String(input.pr), input.pass, input.head], {
      cwd: repo.root,
      env: { ...repo.env, ...guard() },
      encoding: "utf8",
    });
    const printed = exit === 1 ? ran.stdout?.startsWith("refused one-block: ") : ran.stdout === `ok: Pass ${input.pass} record of PR ${input.pr} at ${input.head}\n`;
    if (ran.error) wrong.push(`${what}: ${ran.error.message}`);
    else if (ran.status !== exit) wrong.push(`${what}: exits ${ran.status}, not ${exit}, and prints ${ran.stdout ? ran.stdout.trim() : "nothing"}`);
    else if (!printed) wrong.push(`${what}: exits ${exit} but prints ${ran.stdout ? ran.stdout.trim() : "nothing"}`);
  }
  return wrong;
}

/** Returns what `validate.mjs` gets wrong when `.elenchus.json` cannot be used, as text lines. */
export function crossCheckConfig(cases, repo) {
  const wrong = [];
  const dir = join(repo.root, "comments");
  mkdirSync(dir, { recursive: true });
  const { input } = cases.find(({ expect }) => expect.length === 0);
  const file = join(dir, "configuration.md");
  writeFileSync(file, input.text);
  const source = join(repoRoot, "tools", "elenchus");
  const copies = [
    ["keel's own .elenchus.json", readFileSync(join(repoRoot, ".elenchus.json"), "utf8"), 0],
    ["no .elenchus.json", null, 2],
    ["an .elenchus.json that is not JSON", "{ nope\n", 2],
    ["an .elenchus.json without its passes", "{}\n", 2],
  ];
  for (const [index, [what, text, exit]] of copies.entries()) {
    const root = join(repo.root, `copy-${index}`);
    const folder = join(root, "tools", "elenchus");
    mkdirSync(folder, { recursive: true });
    for (const name of ["validate.mjs", "validator.mjs", "pinned.mjs"]) copyFileSync(join(source, name), join(folder, name));
    symlinkSync(join(source, "node_modules"), join(folder, "node_modules"), "dir");
    if (text !== null) writeFileSync(join(root, ".elenchus.json"), text);
    const ran = spawnSync(process.execPath, [join(folder, "validate.mjs"), file, String(input.pr), input.pass, input.head], {
      cwd: repo.root,
      env: { ...repo.env, ...guard() },
      encoding: "utf8",
    });
    const said = (ran.stderr ?? "").trim().split("\n");
    if (ran.error) wrong.push(`${what}: ${ran.error.message}`);
    else if (ran.status !== exit) wrong.push(`${what}: exits ${ran.status}, not ${exit}: ${said[0]}`);
    else if (exit === 0 && ran.stdout !== `ok: Pass ${input.pass} record of PR ${input.pr} at ${input.head}\n`) wrong.push(`${what}: prints something else:\n${ran.stdout}`);
    else if (exit === 2 && ran.stdout !== "") wrong.push(`${what}: exits 2 but prints ${ran.stdout.trim()}`);
    else if (exit === 2 && (said.length !== 1 || !said[0].startsWith("cannot use .elenchus.json, so nothing was checked: "))) {
      wrong.push(`${what}: exits 2 with ${said.length} lines, the first of them: ${said[0]}`);
    }
  }
  return wrong;
}
