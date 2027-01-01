/**
 * The cross-checks, each a command run as a seat runs it.
 *
 * The pinned command itself (`check` and `status` only) has to print what the in-process run
 * printed. The command finds no real `gh`: its PATH holds one folder with a stand-in, a shell
 * script of builtins that prints the answers the made-up GitHub gave and fails on anything else.
 *
 * `validate.mjs`, given each validator comment as a file, has to exit 0 or 1 and name the reasons
 * the in-process run named. Where it refuses, every line it prints has to be a refusal, and a run
 * that exits 1 and writes to its error stream is one that died. The command asks the repository of the clone it sits in and takes no
 * other, so the one that is run is a copy, byte for byte, in the temporary clone
 * (made-up-repo.mjs), whose `.git` names the made-up repository. Every run starts in another
 * folder, a clone of the second repository, and under an environment with nothing of the
 * machine's Git configuration and no name that says where a repository is, but for the names a
 * case sets itself. A few cases run another copy: one in a linked worktree of the made-up
 * repository, and one in a folder of that other clone which holds no repository of its own. The few cases whose Git the replay makes fail are left out here: the
 * command starts the real Git, which does not fail on request. Of the comments that are judged
 * again with one other field moved to another good value, two go through the command for each
 * such value, one that is accepted and one that is refused: the command prints `ok` and exits 0
 * by the result's `ok` alone, so its exit code is held on those comments too.
 *
 * `validate.mjs` itself, named through a symlinked folder, has to do the same on a comment that
 * needs no Git. A clone under a temporary folder that is a symlink is named that way, and a
 * script that takes itself for an imported module there would check nothing and exit 0.
 *
 * `validate.mjs` in a copy of the repository whose `.elenchus.json` is missing or cannot be parsed
 * has to exit 2 with one line, as for arguments it cannot use: exit 1 is for a refused record,
 * and no record was checked. The same copy with keel's own configuration has to accept a good
 * comment, so that the exit 2 is the configuration's doing and not the copy's.
 *
 * Each of the four counts its comparisons where it makes them, by what the comparison holds, into
 * the `counts` it is given (`tallied`). The plain run prints those counts in the four lines, so a
 * comparison that is no longer made, or made for fewer runs, changes its line.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO } from "./made-up-review.mjs";
import { cliPath, repoRoot } from "./pinned.mjs";
import { runCheck, runStatus } from "./replay-run.mjs";
import { GOOD_VALUES, argumentCases } from "./replay-validator.mjs";
import { CONDITIONS } from "./validator.mjs";

const source = join(repoRoot, "tools", "elenchus");
const guard = () => (process.env.NODE_OPTIONS ? { NODE_OPTIONS: process.env.NODE_OPTIONS } : {});
const sorted = (values) => [...new Set(values)].sort();
/** Counts a comparison where it is made: one more under `what` in `counts`, and whether it held. */
export const tallied = (counts) => (what, held) => {
  counts[what] = (counts[what] ?? 0) + 1;
  return held;
};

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
export async function crossCheck(item, { config, repo }, index, counts = {}) {
  const held = tallied(counts);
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
    else if (!held(`${command}: its exit code`, ran.status === inProcess.exit)) wrong.push(`${command} exits ${ran.status}, not ${inProcess.exit}: ${ran.stderr.trim()}`);
    else if (!held(`${command}: what it prints`, ran.stdout === inProcess.text)) wrong.push(`${command} prints something else:\n${ran.stdout}`);
  }
  return wrong;
}

/**
 * A copy of the tool in a folder that stands for a clone: `validate.mjs` and the two modules it
 * imports, the pinned package by a link, and beside them what the case gives of a configuration,
 * a `.git` that names a repository, and another text for `validator.mjs`. Returns the copy of
 * `validate.mjs`.
 */
export function toolCopy(root, { configuration = readFileSync(join(repoRoot, ".elenchus.json"), "utf8"), gitDir = null, validator = null } = {}) {
  const folder = join(root, "tools", "elenchus");
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const name of ["validate.mjs", "validator.mjs", "pinned.mjs"]) copyFileSync(join(source, name), join(folder, name));
  if (validator !== null) writeFileSync(join(folder, "validator.mjs"), validator);
  symlinkSync(join(source, "node_modules"), join(folder, "node_modules"), "dir");
  if (configuration !== null) writeFileSync(join(root, ".elenchus.json"), configuration);
  if (gitDir !== null) writeFileSync(join(root, ".git"), `gitdir: ${gitDir}\n`);
  return join(folder, "validate.mjs");
}

/**
 * Returns what differs between `validate.mjs` run as a command and the in-process run, as text
 * lines (`wrong`), and how many of those lines are there because the command died (`died`): it
 * did not start, a signal ended it, it left with a code that is none of its three, or it left
 * with 1 and wrote anything at all to its error stream, white space included, which is how Node
 * ends a script that throws, whatever it printed before that. Where the command refuses a record,
 * every line it prints has to be a refusal. With `changed`, `{ root, validator }`, the copy that is
 * run is one in a clone of its own with that text for
 * `validator.mjs`, on the cases that need no second copy and only up to the first that differs,
 * and the misuses of the arguments are left out. Each comparison is counted in `counts`, under the
 * kind of run it is made for: a comment, one judged again and accepted, one judged again and
 * refused, and a misuse. The error stream is asked about, and counted, only for the runs that
 * exit 1.
 */
export function crossCheckValidator(cases, repo, changed = null, counts = {}) {
  const held = tallied(counts);
  const wrong = [];
  let died = 0;
  const dir = join(repo.root, "comments");
  mkdirSync(dir, { recursive: true });
  const copies = new Map();
  /** The copy in the temporary clone, or with `at` the one in another folder beside it, whose `.git` is as the replay left it. */
  const copyIn = (at) => {
    if (!copies.has(at)) {
      if (at) copies.set(at, toolCopy(join(repo.root, at)));
      else copies.set(at, changed ? toolCopy(changed.root, { gitDir: repo.dir, validator: changed.validator }) : toolCopy(repo.root));
    }
    return copies.get(at);
  };
  const command = (argv, at) => spawnSync(process.execPath, [copyIn(at), ...argv], { cwd: repo.elsewhere, env: { ...repo.env, ...guard() }, encoding: "utf8" });
  const save = (name, text) => {
    const path = join(dir, `${name}.md`);
    writeFileSync(path, text);
    return path;
  };
  /**
   * What a run of the command says other than the reasons named in process, as text lines: its exit code, the reasons it
   * prints, its `ok` line, and where it refuses, every line it prints, each of which is a refusal.
   */
  const told = (label, ran, named, input, of = "a comment") => {
    const printed = ran.stdout?.split("\n") ?? [];
    const refused = sorted(printed.filter((line) => line.startsWith("refused ")).map((line) => line.slice("refused ".length, line.indexOf(":"))));
    const exit = named.length ? 1 : 0;
    // The command writes to its error stream only where it exits 2. A run that exits 1 and wrote anything there, white space
    // included, is a script that threw, whatever it printed first: it died, and it is a difference even where the reasons it
    // got to print are the right ones.
    const threw = ran.status === 1 && ran.stderr !== "";
    if (ran.error || ![0, 1, 2].includes(ran.status) || threw) died += 1;
    if (ran.error) return [`${label}: ${ran.error.message}`];
    if (ran.status === 1 && !held(`${of}: an error stream with nothing on it where it exits 1`, !threw)) return [`${label}: exits 1 and writes to its error stream, as a script that throws does: ${ran.stderr.trim().split("\n")[0] || "white space alone"}`];
    if (!held(`${of}: its exit code`, ran.status === exit)) return [`${label}: exits ${ran.status}, not ${exit}: ${ran.stderr.trim()}`];
    if (!held(`${of}: the reasons it names`, refused.join(" ") === named.join(" "))) return [`${label}: names ${refused.join(", ") || "no reason"}, not ${named.join(", ") || "none"}`];
    // An `ok` line before the refusals or after them would tell a seat that reads one line that the record passed.
    const beside = printed.filter((line, index) => !line.startsWith("refused ") && !(line === "" && index === printed.length - 1));
    if (exit === 1 && !held(`${of}: no line but refusals where it refuses`, beside.length === 0)) return [`${label}: exits 1 and prints ${beside.length} lines that are no refusal, the first of them: ${beside[0] || "an empty line"}`];
    if (exit === 0 && !held(`${of}: its ok line and no other where it accepts`, ran.stdout === `ok: Pass ${input.pass} record of PR ${input.pr} at ${input.head}\n`)) return [`${label}: prints something else:\n${ran.stdout}`];
    return [];
  };
  for (const [index, { label, input, prepare, run, after, inProcess, at }] of cases.entries()) {
    // A case whose Git is made to fail has no command to give: the command starts the real Git.
    if (inProcess || (changed && at)) continue;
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
    wrong.push(...told(label, command(argv, at), named, input));
    // What the case itself looks at once the command has run, such as a file that its run must not leave.
    if (after) {
      const left = after();
      held("a comment: what its case looks at after the run", left.length === 0);
      for (const text of left) wrong.push(`${label}: ${text}`);
    }
    if (changed && wrong.length) break;
  }
  // The last case leaves its stray thing behind. Nothing after this loop should meet it.
  repo.setStray(null);
  if (changed) return { wrong, died };
  // The comments judged again with one other field moved: for each good value, the first that is accepted and the first that is refused.
  const crossed = cases.flatMap((item) => item.cross?.() ?? []);
  for (const [index, { name }] of GOOD_VALUES.entries()) {
    for (const [what, wanted] of [["accepted", (one) => one.expect.length === 0], ["refused", (one) => one.expect.length > 0]]) {
      const one = crossed.find((item) => item.value === name && wanted(item));
      if (!one) {
        wrong.push(`no comment judged again with ${name} is ${what}, so none went through the command`);
        continue;
      }
      const { label, input, run } = one;
      const named = sorted(run(CONDITIONS).reasons.map(({ id }) => id));
      wrong.push(...told(label, command([save(`crossed-${index}-${what}`, input.text), String(input.pr), input.pass, input.head]), named, input, `one judged again and ${what}`));
    }
  }
  // Each misuse of the arguments, beside files that are there to read, so that the arguments alone stop the command.
  const [file, earlier] = [save("usage", cases[0].input.text), save("usage-earlier", cases[0].input.text)];
  for (const { what, argv } of argumentCases(cases).filter(({ taken }) => !taken)) {
    const ran = command(argv(file, earlier));
    if (ran.error) wrong.push(`${what}: ${ran.error.message}`);
    else if (!held("a misuse: exit 2 with the usage line", ran.status === 2 && ran.stderr.includes("usage: "))) wrong.push(`${what}: exits ${ran.status}, not 2 with the usage line`);
    else if (!held("a misuse: nothing printed", ran.stdout === "")) wrong.push(`${what}: exits 2 but prints ${ran.stdout.trim()}`);
  }
  return { wrong, died };
}

/**
 * Returns what `validate.mjs` gets wrong when it is named through a symlinked folder, as text lines. Its refusal is held
 * to the rules of the run above: nothing at all on its error stream, and no line but refusals, each for the one reason.
 */
export function crossCheckLinked(cases, repo, counts = {}) {
  const held = tallied(counts);
  const wrong = [];
  const dir = join(repo.root, "comments");
  mkdirSync(dir, { recursive: true });
  const linked = join(repo.root, "linked");
  symlinkSync(source, linked, "dir");
  const bad = cases.find(({ expect }) => expect.length === 1 && expect[0] === "one-block");
  const good = cases.find(({ expect }) => expect.length === 0);
  for (const [what, { input }, exit] of [["a bad comment", bad, 1], ["a good comment", good, 0]]) {
    const file = join(dir, `linked-${exit}.md`);
    writeFileSync(file, input.text);
    const ran = spawnSync(process.execPath, [join(linked, "validate.mjs"), file, String(input.pr), input.pass, input.head], {
      cwd: repo.elsewhere,
      env: { ...repo.env, ...guard() },
      encoding: "utf8",
    });
    const lines = (ran.stdout ?? "").split("\n").filter((line, index, all) => !(line === "" && index === all.length - 1));
    const printed = exit === 1 ? lines.length > 0 && lines.every((line) => line.startsWith("refused one-block: ")) : ran.stdout === `ok: Pass ${input.pass} record of PR ${input.pr} at ${input.head}\n`;
    if (ran.error) wrong.push(`${what}: ${ran.error.message}`);
    else if (ran.status === 1 && !held(`${what}: an error stream with nothing on it where it exits 1`, ran.stderr === "")) wrong.push(`${what}: exits 1 and writes to its error stream, as a script that throws does: ${ran.stderr.trim().split("\n")[0] || "white space alone"}`);
    else if (!held(`${what}: its exit code`, ran.status === exit)) wrong.push(`${what}: exits ${ran.status}, not ${exit}, and prints ${ran.stdout ? ran.stdout.trim() : "nothing"}`);
    else if (!held(`${what}: what it prints`, Boolean(printed))) wrong.push(`${what}: exits ${exit} but prints ${ran.stdout ? ran.stdout.trim() : "nothing"}`);
  }
  return wrong;
}

/** Returns what `validate.mjs` gets wrong when `.elenchus.json` cannot be used, as text lines. */
export function crossCheckConfig(cases, repo, counts = {}) {
  const held = tallied(counts);
  const wrong = [];
  const dir = join(repo.root, "comments");
  mkdirSync(dir, { recursive: true });
  const { input } = cases.find(({ expect }) => expect.length === 0);
  const file = join(dir, "configuration.md");
  writeFileSync(file, input.text);
  const copies = [
    ["keel's own .elenchus.json", readFileSync(join(repoRoot, ".elenchus.json"), "utf8"), 0],
    ["no .elenchus.json", null, 2],
    ["an .elenchus.json that is not JSON", "{ nope\n", 2],
    ["an .elenchus.json without its passes", "{}\n", 2],
  ];
  for (const [index, [what, text, exit]] of copies.entries()) {
    const copy = toolCopy(join(repo.root, `copy-${index}`), { configuration: text });
    const ran = spawnSync(process.execPath, [copy, file, String(input.pr), input.pass, input.head], {
      cwd: repo.elsewhere,
      env: { ...repo.env, ...guard() },
      encoding: "utf8",
    });
    const said = (ran.stderr ?? "").trim().split("\n");
    if (ran.error) wrong.push(`${what}: ${ran.error.message}`);
    else if (!held(`${what}: its exit code`, ran.status === exit)) wrong.push(`${what}: exits ${ran.status}, not ${exit}: ${said[0]}`);
    else if (exit === 0 && !held(`${what}: its ok line and no other`, ran.stdout === `ok: Pass ${input.pass} record of PR ${input.pr} at ${input.head}\n`)) wrong.push(`${what}: prints something else:\n${ran.stdout}`);
    else if (exit === 2 && !held(`${what}: nothing printed`, ran.stdout === "")) wrong.push(`${what}: exits 2 but prints ${ran.stdout.trim()}`);
    else if (exit === 2 && !held(`${what}: one line that says nothing was checked`, said.length === 1 && said[0].startsWith("cannot use .elenchus.json, so nothing was checked: "))) {
      wrong.push(`${what}: exits 2 with ${said.length} lines, the first of them: ${said[0]}`);
    }
  }
  return wrong;
}
