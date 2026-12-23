#!/usr/bin/env node
/**
 * replay.mjs [--mutants]
 *
 * Feeds made-up reviews through the pinned elenchus package's own `status` and `check` code with
 * keel's `.elenchus.json`, offline, and compares each result with the one the spec expects
 * (docs/specs/s00.3-seat-records.md, Replay cases). It replays the read-back and preflight cases
 * one record at a time, runs the validator's cases (AC6), and checks that the pinned command
 * itself prints the same and that validate.mjs, run as a command, refuses what its cases refuse.
 * It prints one line per case and part and exits 1 on any difference.
 *
 * With --mutants it repeats the run under each configuration mutant of the spec's Mutation floor,
 * and the validator's cases with each condition dropped in turn, and then with each part of the
 * validator changed in turn (replay-parts.mjs). Each has to make a difference:
 * it prints "killed" for each and exits 1 if one survives. A mutant's difference counts only if
 * the same run under keel's own configuration shows none, so two controls repeat that run, one
 * after the validator's cases and one after every mutant: a line that differs there is state
 * that one run left for the next, and the command exits 1.
 *
 * Run it by hand when `.elenchus.json` or the pin changes. It makes no request.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { makeRepo } from "./made-up-repo.mjs";
import { parseConfig, repoRoot } from "./pinned.mjs";
import { buildCases } from "./replay-cases.mjs";
import { crossCheck, crossCheckConfig, crossCheckLinked, crossCheckValidator } from "./replay-command.mjs";
import { judgeCase, judgeReadBack, judgeStops } from "./replay-judge.mjs";
import { CONFIG_MUTANTS } from "./replay-mutants.mjs";
import { PARTS, changed as changedValidator } from "./replay-parts.mjs";
import { PLANTED, judgeValidator, sequences, validatorCases } from "./replay-validator.mjs";
import { CONDITIONS } from "./validator.mjs";

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--mutants")) {
  console.error("usage: node tools/elenchus/replay.mjs [--mutants]");
  process.exit(2);
}

const raw = JSON.parse(readFileSync(join(repoRoot, ".elenchus.json"), "utf8"));
const config = parseConfig(structuredClone(raw));
const repo = makeRepo();
// The made-up reviews are what seats post under keel's own configuration, whichever one is under test.
const cases = buildCases(config);
const comments = validatorCases(config, repo);

function show(line) {
  if (line.ok) {
    console.log(`ok    ${line.label} -> ${line.expected}`);
    return;
  }
  console.log(`DIFF  ${line.label}`);
  console.log(`      expected: ${line.expected}`);
  console.log(`      got: ${line.got}`);
  for (const text of line.output.split("\n").filter(Boolean)) console.log(`      | ${text}`);
}

async function reviews(using) {
  // Every review run starts from a repository with nothing stray in it.
  repo.setStray(null);
  const context = { config: using, repo };
  const parts = { cases: [], readBack: [], stops: [] };
  for (const item of cases) parts.cases.push(...(await judgeCase(item, context)));
  for (const item of cases.filter(({ readBack }) => readBack)) parts.readBack.push(...(await judgeReadBack(item, context)));
  for (const item of cases) parts.stops.push(...(await judgeStops(item, context)));
  return parts;
}

/** The exhaustive run of AC6 for both builds, as lines, with and without the planted fault. */
function exhaustive() {
  const lines = [];
  for (const build of ["claude", "codex"]) {
    const name = build === "claude" ? "Claude" : "Codex";
    const plain = sequences(config, repo, build);
    const span = `every sequence of up to three Pass 1.7 records over ${plain.nodes} commits (${plain.shapes} records, ${plain.tried} sequences)`;
    lines.push({
      ok: plain.passed > 0 && plain.leftOut.length === 0,
      label: `validator: ${span}, on a ${name} build`,
      expected: `${plain.passed} pass, and none of them leaves a commit in no record that stands`,
      got: plain.passed === 0 ? "no sequence passes" : `${plain.leftOut.length} passing sequences leave a commit out`,
      output: "",
    });
    const planted = sequences(config, repo, build, PLANTED);
    lines.push({
      ok: planted.leftOut.length > 0,
      label: `validator: the same run with one fault planted, a validator that also counts a replaced record's commits, on a ${name} build`,
      expected: `reports commits left out (${planted.leftOut.length} of the ${planted.passed} sequences it passes)`,
      got: "it reports none",
      output: "",
    });
  }
  return lines;
}

async function command() {
  const context = { config, repo };
  const wrong = [];
  for (const [index, item] of cases.entries()) {
    for (const text of await crossCheck(item, context, index)) wrong.push(`case ${item.id}: ${text}`);
  }
  const refused = crossCheckValidator(comments, repo);
  const linked = crossCheckLinked(comments, repo);
  const unusable = crossCheckConfig(comments, repo);
  return [{
    ok: wrong.length === 0,
    label: `command: the pinned command itself, with a stand-in gh, at the end of all ${cases.length} cases and parts`,
    expected: "check and status print what the replay's own run printed, with the same exit code",
    got: `${wrong.length} differ`,
    output: wrong.join("\n"),
  }, {
    ok: refused.length === 0,
    label: `command: validate.mjs itself, given each of the ${comments.length} validator comments as a file`,
    expected: "exits 0 or 1 and names the reasons the replay's own run named; exits 2 with its usage line when misused",
    got: `${refused.length} differ`,
    output: refused.join("\n"),
  }, {
    ok: linked.length === 0,
    label: "command: validate.mjs named through a symlinked folder, on a bad comment and on a good one",
    expected: "exits 1 with the reason one-block, and exits 0 with its ok line",
    got: `${linked.length} differ`,
    output: linked.join("\n"),
  }, {
    ok: unusable.length === 0,
    label: "command: validate.mjs in a copy of the repository, with keel's .elenchus.json and with one that is missing, is not JSON or lacks its passes",
    expected: "exits 0 with its ok line, and exits 2 with one line and no record checked",
    got: `${unusable.length} differ`,
    output: unusable.join("\n"),
  }];
}

const differing = (lines) => lines.filter((line) => !line.ok);

async function replay() {
  const parts = await reviews(config);
  const validator = [...judgeValidator(comments), ...exhaustive()];
  const all = [...parts.cases, ...parts.readBack, ...parts.stops, ...validator, ...(await command())];
  for (const line of all) show(line);
  const differences = differing(all).length;
  console.log("");
  console.log(
    `${parts.cases.length} cases and parts of ${new Set(cases.map(({ id }) => Number.parseInt(id, 10))).size} cases; `
      + `${parts.readBack.length} replayed one record at a time; ${parts.stops.length} preflight stops; `
      + `${comments.length} validator comments; ${differences} differences`,
  );
  return differences === 0;
}

async function mutants() {
  const before = await reviews(config);
  const clean = [...before.cases, ...before.readBack, ...before.stops, ...judgeValidator(comments)];
  if (differing(clean).length) {
    for (const line of differing(clean)) show(line);
    console.log("the replay does not pass as it stands, so no mutant proves anything");
    return false;
  }
  // The control: with no mutant at all, a run that follows other runs differs on no line.
  let controls = 0;
  const control = async (when, validatorToo) => {
    const parts = await reviews(config);
    const lines = [...parts.cases, ...parts.readBack, ...parts.stops, ...(validatorToo ? judgeValidator(comments) : [])];
    const differences = differing(lines);
    if (differences.length) {
      for (const line of differences) show(line);
      console.log(`CONTROL FAILED  keel's own configuration, ${when}: ${differences.length} of ${lines.length} lines differ, so a run leaves state for the next and no mutant proves anything`);
      return false;
    }
    controls += 1;
    console.log(`control   keel's own configuration, ${when}: 0 of ${lines.length} lines differ`);
    return true;
  };
  if (!(await control("after the validator's cases", false))) return false;
  let survived = 0;
  const changed = new Set();
  const report = (name, lines) => {
    const differences = differing(lines);
    if (differences.length === 0) {
      survived += 1;
      console.log(`SURVIVED  ${name}`);
      return;
    }
    console.log(`killed    ${name}: ${differences.length} of ${lines.length} lines differ, first ${differences[0].label}`);
  };
  for (const { name, change } of CONFIG_MUTANTS) {
    const mutated = structuredClone(raw);
    change(mutated);
    if (JSON.stringify(mutated) === JSON.stringify(raw)) throw new Error(`mutant "${name}" changes nothing`);
    let using;
    try {
      using = parseConfig(mutated);
    } catch (error) {
      console.log(`killed    configuration, ${name}: elenchus refuses the configuration (${error.message})`);
      continue;
    }
    const parts = await reviews(using);
    const lines = [...parts.cases, ...parts.readBack, ...parts.stops];
    for (const line of differing(lines)) changed.add(line.label);
    report(`configuration, ${name}`, lines);
  }
  const unmoved = clean.slice(0, before.cases.length + before.readBack.length + before.stops.length).filter(({ label }) => !changed.has(label));
  for (const { label } of unmoved) console.log(`no configuration mutant changes: ${label}`);
  for (const { id } of CONDITIONS) {
    report(`validator, drop the condition ${id}`, judgeValidator(comments, CONDITIONS.filter((condition) => condition.id !== id)));
  }
  for (const [index, item] of PARTS.entries()) {
    report(`validator, one part changed, ${item.name}`, judgeValidator(comments, undefined, await changedValidator(join(repo.root, "parts"), index, item)));
  }
  for (const build of ["claude", "codex"]) {
    const planted = sequences(config, repo, build, PLANTED);
    const name = `validator, also count a replaced record's commits, on a ${build === "claude" ? "Claude" : "Codex"} build`;
    if (planted.leftOut.length === 0) {
      survived += 1;
      console.log(`SURVIVED  ${name}`);
    } else {
      console.log(`killed    ${name}: ${planted.leftOut.length} of the ${planted.passed} sequences it passes leave a commit in no record that stands`);
    }
  }
  if (!(await control("after every mutant, with the validator's cases", true))) return false;
  console.log("");
  console.log(`${CONFIG_MUTANTS.length} configuration mutants, ${CONDITIONS.length} validator conditions dropped, ${PARTS.length} validator parts changed, 1 planted fault; ${survived} survived; ${controls} controls, no line differs`);
  return survived === 0;
}

const passed = args.includes("--mutants") ? await mutants() : await replay();
process.exitCode = passed ? 0 : 1;
