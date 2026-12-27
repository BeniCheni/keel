#!/usr/bin/env node
/**
 * replay.mjs [--mutants]
 *
 * Feeds made-up reviews through the pinned elenchus package's own `status` and `check` code with
 * keel's `.elenchus.json`, offline, and compares each result with the one the spec expects
 * (docs/specs/s00.3-seat-records.md, Replay cases). Before it runs a case it sets the cases as
 * they are built against a list of what the spec requires, written apart from them
 * (replay-required.mjs), and afterwards it sets the lines it judged against the same list: a case,
 * a read-back mark, a preflight stop, a record or a part of a result that is missing, extra or
 * weaker is a difference. That list, and all else that says what a review holds, reads the review's
 * own events, while `check` and `status` read the comments that the made-up GitHub serves, so one
 * line of every run holds the two together: each record is served as the comment its event holds,
 * with a json block that says what the record says. It replays the read-back and preflight cases
 * one record at a time, runs the validator's cases (AC6), and checks that the pinned command
 * itself prints the same and that validate.mjs, run as a command, refuses what its cases refuse.
 * It prints one line per case and part and exits 1 on any difference.
 *
 * With --mutants it repeats the run under each configuration mutant of the spec's Mutation floor,
 * and the validator's cases with each condition dropped in turn, then with each condition that
 * needs no Git skipped wherever another field has one value, and then with each part of the
 * validator changed in turn (replay-parts.mjs), the cases with one thing taken out or made
 * weaker in turn, set against the spec's list, the cases with one part of what they expect made
 * wrong in turn, each judged, and the run with one step left out. Each has to make a difference:
 * it prints "killed" for each and exits 1 if one survives. A line that differs because the run
 * threw is no such difference: it says so in a field of its own, a mutant that only such lines
 * catch prints "THREW", and the run then exits 1 as well. One kind of configuration mutant is held
 * to more: for each ordered pair of two different values that `.elenchus.json` lists for one
 * vendor's models or efforts, a request of the first observed as the second is accepted. Those are
 * built from the configuration's own lists, a line of every run sets them against the pairs and
 * the count written apart from them (replay-required.mjs, PAIRS), and each is killed only where
 * the line of its own case differs and no other line does. The mutants run holds those checks too:
 * a line of its own sets the pairs whose mutants it holds against the same table and count, two
 * mutants that list a value no pair is written for are killed only by the line of the pairs, that
 * line is given what it reads with one thing wrong at a time, and two controls ask the rule for a
 * pair's mutant and the rule for a mutant that lists a value, each with lines that must not kill
 * it and with lines that differ only because the run threw. One more line of every run holds keel's own
 * configuration, as written, to this: a seat that asks for a listed model or effort may report
 * that value and no other. No case reports a value that no list holds for a listed request, so
 * that line is what shows such a value accepted, and the mutants run gives it the configuration
 * with one such thing wrong at a time, and then with one list cut to one value, where no edit may
 * leave the configuration as it was. The line that holds the comments served is given, for each
 * record, a comment that says something else than its record, or that is not the one its event
 * holds, one at a time. A mutant's difference counts only if
 * the same run under keel's own configuration shows none. Every run, and so every mutant, builds
 * its cases anew, so none reads a case that another has touched, and a line of the plain run walks
 * two builds and names any object that both hold and that can be changed in place. That is every
 * object but a frozen plain object and a frozen list: a frozen Map or Set can still be changed,
 * and a second line shows that the walk names one. The temporary repository is shared, so two
 * controls repeat the plain run, one after the validator's cases and one after every mutant: a
 * line that differs there is state that one run left for the next, and the command exits 1.
 *
 * The made-up commits' authors and the one login that posts records are written in the replay
 * (made-up-review.mjs), not read from `.elenchus.json`, and two lines hold the configuration under
 * test to them.
 *
 * Run it by hand when `.elenchus.json` or the pin changes. It makes no request.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IDENTITIES, POSTED_BY } from "./made-up-review.mjs";
import { makeRepo } from "./made-up-repo.mjs";
import { parseConfig, repoRoot } from "./pinned.mjs";
import { buildCases } from "./replay-cases.mjs";
import { crossCheck, crossCheckConfig, crossCheckLinked, crossCheckValidator } from "./replay-command.mjs";
import { frozenLine, isolationLine, spoil } from "./replay-isolation.mjs";
import { judgeCase, judgeReadBack, judgeStops } from "./replay-judge.mjs";
import { configMutants, listedPairs } from "./replay-mutants.mjs";
import { PARTS, changed as changedValidator, changedText } from "./replay-parts.mjs";
import { caseEdits, deliveredEdits, deliveredLine, deliveredOnceLine, judgedLine, observedEdits, observedLine, pairCase, pairsEdits, pairsLine, requiredLine, stepsLeftOut, wrongEdits } from "./replay-required.mjs";
import { GIT_LOCAL_NAMES, GIT_NAMES_LET_THROUGH, GIT_NAMES_SET, GOOD_VALUES, PLANTED, judgeValidator, pairs, sequences, validatorCases } from "./replay-validator.mjs";
import { CONDITIONS, validate } from "./validator.mjs";

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--mutants")) {
  console.error("usage: node tools/elenchus/replay.mjs [--mutants]");
  process.exit(2);
}

const raw = JSON.parse(readFileSync(join(repoRoot, ".elenchus.json"), "utf8"));
const config = parseConfig(structuredClone(raw));
// The mutants of keel's own configuration, the ones for the pairs of its listed values among them.
const CONFIG_MUTANTS = configMutants(raw);
const repo = makeRepo();
// The made-up reviews and comments are what seats post under keel's rules, whichever configuration
// is under test: nothing in them is read from it. Each run builds its own, so that no run reads a
// case that an earlier run, or an earlier mutant, has touched.
// What the last run built, kept only so that the mutants run can spoil it and show that no later run reads it.
const built = { cases: [], comments: [] };
const comments = () => (built.comments = validatorCases(config, repo));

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

/**
 * What the replay itself holds to be keel's, compared with the configuration under test: who may
 * post a record, on every pass, and who writes each vendor's commits. The made-up reviews use
 * these and no others, so a login or an author that a configuration adds would otherwise meet no case.
 */
function held(using) {
  const posters = using.passes
    .map((pass) => [pass.id, pass.record_authors ?? using.record_authors])
    .filter(([, logins]) => logins.length !== 1 || logins[0] !== POSTED_BY);
  const authors = [...new Set([...Object.keys(IDENTITIES), ...Object.keys(using.vendors)])]
    .map((vendor) => [vendor, using.vendors[vendor]?.authors ?? []])
    .filter(([vendor, listed]) => listed.length !== 1 || listed[0] !== IDENTITIES[vendor]);
  return [{
    ok: posters.length === 0,
    label: "configuration: the logins whose comments may carry a record",
    expected: `${POSTED_BY} alone, on every pass`,
    got: posters.map(([id, logins]) => `Pass ${id} takes ${logins.join(", ") || "no one"}`).join("; "),
    output: "",
  }, {
    ok: authors.length === 0,
    label: "configuration: each vendor's commit authors",
    expected: Object.entries(IDENTITIES).map(([vendor, identity]) => `${identity} alone for ${vendor}`).join(", "),
    got: authors.map(([vendor, listed]) => `${vendor} has ${listed.join(", ") || "no one"}`).join("; "),
    output: "",
  }];
}

/**
 * One run of the reviews under a configuration. The mutants run also uses it on cases of its
 * own making, up to the first comparison (`run: false`), and with one step left out for one
 * case (`leftOut`), so that what it then judges is this run's own comparison and count, not a
 * call beside them.
 */
async function reviews(using, { cases = buildCases(), run = true, leftOut = () => false, stopsOf = (item) => item } = {}) {
  // What the spec requires is compared first, with the cases as they are built and before any is run.
  const parts = { spec: [requiredLine(cases)], cases: [], readBack: [], stops: [], held: [], ids: new Set(cases.map(({ id }) => Number.parseInt(id, 10))).size };
  if (!run) return parts;
  // The pairs of listed values that the configuration under test gives, against the pairs written apart from it and each one's case.
  parts.spec.push(pairsLine(cases, listedPairs(using)));
  // What the made-up GitHub serves of each review, against the events that everything above reads: `check` and `status` read the first.
  parts.spec.push(await deliveredLine(cases));
  // Every review run starts from a repository with nothing stray in it, and from cases of its own.
  repo.setStray(null);
  built.cases = cases;
  const context = { config: using, repo };
  parts.held = held(using);
  for (const item of cases) if (!leftOut("case", item)) parts.cases.push(...(await judgeCase(item, context)));
  for (const item of cases.filter(({ readBack }) => readBack)) if (!leftOut("readBack", item)) parts.readBack.push(...(await judgeReadBack(item, context)));
  for (const item of cases) if (!leftOut("stops", item)) parts.stops.push(...(await judgeStops(stopsOf(item), context)));
  parts.spec.push(judgedLine(parts));
  return parts;
}
/** The lines that a configuration can move: every case, read-back and stop, and the two that hold it to the replay's logins and authors. */
const judgedOf = (parts) => [...parts.cases, ...parts.readBack, ...parts.stops, ...parts.held];
const linesOf = (parts) => [...parts.spec, ...judgedOf(parts)];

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

/**
 * What the Git that the validator starts is given of the names that start with `GIT_`. The
 * caller's environment here holds every name this machine's Git lists as saying where a
 * repository is or how it is configured, a numbered pair, two that Git reads and does not list,
 * the names of the machine's configuration files, a made-up name in capital letters and in small
 * ones, the two names the validator lets through and the two it sets itself. Only the two it lets
 * through arrive as the caller set them, beside its own two, whatever the caller gave those.
 */
function names(own) {
  repo.setStray(null);
  const ask = (args) => spawnSync("git", args, { cwd: repo.root, env: repo.env, encoding: "utf8" });
  const [listing, version] = [ask(["rev-parse", "--local-env-vars"]), ask(["--version"])];
  const listed = listing.status === 0 ? listing.stdout.split("\n").filter(Boolean) : [];
  const beside = ["GIT_CONFIG_KEY_0", "GIT_CONFIG_VALUE_0", "GIT_REFERENCE_BACKEND", "GIT_TEST_COMMIT_GRAPH", "GIT_CONFIG_GLOBAL", "GIT_CONFIG_SYSTEM", "GIT_NAMESPACE", "GIT_KEEL_MADE_UP_NAME", "git_keel_made_up_name"];
  const CALLER = "the caller's";
  const given = Object.fromEntries([...new Set([...listed, ...GIT_LOCAL_NAMES, ...beside, ...GIT_NAMES_SET, ...GIT_NAMES_LET_THROUGH])].map((name) => [name, CALLER]));
  // A good Pass 1.7 comment, for which the validator starts Git. The Git here is a stand-in that keeps what it was given and answers nothing.
  const item = own.find(({ git, expect }) => git && expect.length === 0);
  const seen = [];
  item.prepare();
  validate(item.input, {
    config,
    conditions: CONDITIONS,
    git: { root: repo.root, env: { ...repo.env, ...given }, spawn: (file, args, options) => (seen.push(options.env), { status: 128, stdout: "", stderr: "" }) },
  });
  const arrived = seen.flatMap((env) => Object.entries(env).filter(([name]) => name.toUpperCase().startsWith("GIT_")));
  const namesOf = (theirs) => [...new Set(arrived.filter(([, value]) => (value === CALLER) === theirs).map(([name]) => name))].sort().join(" and ") || "none";
  const said = (callers, its) => `${callers} as the caller set them, ${its} as it sets them itself, and no other`;
  return [{
    ok: listed.length > 0 && seen.length > 0 && said(namesOf(true), namesOf(false)) === said([...GIT_NAMES_LET_THROUGH].sort().join(" and "), [...GIT_NAMES_SET].sort().join(" and ")),
    label: `validator: of ${Object.keys(given).length} names that start with GIT_ in the caller's environment, the ${listed.length} that git rev-parse --local-env-vars prints here among them (${version.stdout?.trim() || "a Git that does not say its version"}), the ones that reach the Git it starts`,
    expected: said([...GIT_NAMES_LET_THROUGH].sort().join(" and "), [...GIT_NAMES_SET].sort().join(" and ")),
    got: !listed.length ? `Git printed no names: ${(listing.error?.message ?? listing.stderr ?? "").trim()}` : seen.length ? said(namesOf(true), namesOf(false)) : "it started no Git",
    output: "",
  }];
}

async function command() {
  const context = { config, repo };
  const [cases, own] = [buildCases(), comments()];
  const wrong = [];
  for (const [index, item] of cases.entries()) {
    for (const text of await crossCheck(item, context, index)) wrong.push(`case ${item.id}: ${text}`);
  }
  const { wrong: refused } = crossCheckValidator(own, repo);
  const linked = crossCheckLinked(own, repo);
  const unusable = crossCheckConfig(own, repo);
  return [{
    ok: wrong.length === 0,
    label: `command: the pinned command itself, with a stand-in gh, at the end of all ${cases.length} cases and parts`,
    expected: "check and status print what the replay's own run printed, with the same exit code",
    got: `${wrong.length} differ`,
    output: wrong.join("\n"),
  }, {
    ok: refused.length === 0,
    label: `command: validate.mjs in a clone of its own, run from another clone's folder with no name in its environment that says where a repository is but the ones a case sets, given each of ${own.filter(({ inProcess }) => !inProcess).length} validator comments as a file, all but the ones whose Git the replay makes fail, and ${2 * GOOD_VALUES.length} of those judged again with one other field moved, one accepted and one refused for each of the ${GOOD_VALUES.length} good values`,
    expected: "exits 0 or 1 and names the reasons the replay's own run named, by its own clone's commits; exits 2 with its usage line when misused",
    got: `${refused.length} differ`,
    output: refused.join("\n"),
  }, {
    ok: linked.length === 0,
    label: "command: validate.mjs itself, named through a symlinked folder, on a bad comment and on a good one",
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
/**
 * Whether lines kill a mutant: one of them differs, and not because the run threw. A line that
 * differs because the run threw says so in a field of its own (`threw`), never by its text, and
 * shows no answer of the thing under test: a mutant that only such lines catch is not killed.
 */
const kills = (lines) => differing(lines).some((line) => !line.threw);
/** Two builds of the cases and of the validator's comments, walked for an object that both hold. Nothing is run on them. */
const isolation = () => [isolationLine(() => ({ cases: buildCases(), comments: validatorCases(config, repo) })), frozenLine()];

async function replay() {
  const parts = await reviews(config);
  const own = comments();
  const validator = [...judgeValidator(own), ...exhaustive(), ...names(own)];
  // The run made the line that holds the comments served. Then keel's own configuration, as written: each listed model and effort may be reported as itself alone.
  const all = [...linesOf(parts), deliveredOnceLine(linesOf(parts)), observedLine(raw), ...validator, ...(await command()), ...isolation()];
  for (const line of all) show(line);
  const differences = differing(all).length;
  console.log("");
  console.log(
    `${parts.cases.length} cases and parts of ${parts.ids} cases; `
      + `${parts.readBack.length} replayed one record at a time; ${parts.stops.length} preflight stops; `
      + `${own.length} validator comments, and ${own.flatMap((one) => one.cross?.() ?? []).length} more with one other field moved to another good value; ${differences} differences`,
  );
  return differences === 0;
}

async function mutants() {
  const before = await reviews(config);
  // The pairs whose mutants this run holds, against the same table and count: the line of every run reads the configuration's lists, not the mutants.
  const heldPairs = CONFIG_MUTANTS.flatMap(({ pair }) => (pair ? [pair] : []));
  const clean = [...linesOf(before), deliveredOnceLine(linesOf(before)), pairsLine(buildCases(), heldPairs, { mutants: true }), observedLine(raw), ...judgeValidator(comments()), ...isolation()];
  if (differing(clean).length) {
    for (const line of differing(clean)) show(line);
    console.log("the replay does not pass as it stands, so no mutant proves anything");
    return false;
  }
  // The control: with no mutant at all, a run that follows other runs differs on no line.
  let controls = 0;
  const control = async (when, validatorToo) => {
    const lines = [...linesOf(await reviews(config)), ...(validatorToo ? judgeValidator(comments()) : [])];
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
  // Mutants that only a run that threw catches. Each prints THREW and not killed, and the run then exits 1.
  let threw = 0;
  let thrownControls = 0;
  let pairControls = 0;
  let listControls = 0;
  let cutControls = 0;
  const changed = new Set();
  const thrown = (name, lines) => {
    const differences = differing(lines);
    threw += 1;
    console.log(`THREW     ${name}: ${differences.length} of ${lines.length} lines differ, each because the run threw, so nothing judged it; first ${differences[0].label}: ${differences[0].got}`);
  };
  // What a run's lines say of a mutant: "killed" or "survived", each with its reason, or "threw". One line that differs kills.
  const plainVerdict = (lines) => {
    const differences = differing(lines);
    if (differences.length === 0) return { verdict: "survived" };
    if (!kills(lines)) return { verdict: "threw" };
    return { verdict: "killed", why: `${differences.length} of ${lines.length} lines differ, first ${differences.find((line) => !line.threw).label}` };
  };
  const settle = (name, { verdict, why }, lines) => {
    if (verdict === "threw") return thrown(name, lines);
    if (verdict === "killed") {
      console.log(`killed    ${name}: ${why}`);
      return;
    }
    survived += 1;
    console.log(`SURVIVED  ${name}${why ? `: ${why}` : ""}`);
  };
  const report = (name, lines) => settle(name, plainVerdict(lines), lines);
  // The control of that: a validator that throws for every comment, and cases whose review throws
  // when asked for its state. Every line that differs has to say that the run threw, and so none kills.
  const throws = () => {
    throw new Error("a made-up failure");
  };
  for (const [what, lines] of [
    ["a validator that throws for every comment", judgeValidator(comments(), undefined, { CONDITIONS, readArguments: throws, validate: throws })],
    ["cases whose review throws when asked for its state", linesOf(await reviews(config, { cases: buildCases().map((item) => ({ ...item, review: Object.create(item.review, { at: { value: throws } }) })) }))],
  ]) {
    const differences = differing(lines);
    if (differences.length === 0 || kills(lines)) {
      console.log(`CONTROL FAILED  ${what}: ${differences.length} of ${lines.length} lines differ, ${differences.filter((line) => !line.threw).length} of them not marked as a run that threw, so a run that throws would count as a kill`);
      return false;
    }
    thrownControls += 1;
    console.log(`control   ${what}: ${differences.length} of ${lines.length} lines differ, each marked as a run that threw, so it kills nothing`);
  }
  // A mutant that accepts one listed value observed as another has a case of its own (replay-required.mjs, PAIRS).
  // It is killed only where that case's line differs and no other line does, so no two such mutants rest on one case.
  const pairVerdict = (pair, lines) => {
    const own = pairCase(pair);
    const differences = differing(lines);
    const mine = (line) => own !== undefined && line.label.startsWith(`case ${own}:`);
    if (differences.length && differences.every((line) => line.threw)) return { verdict: "threw" };
    if (differences.length === 1 && mine(differences[0])) return { verdict: "killed", why: `1 of ${lines.length} lines differs, its own case and no other, ${differences[0].label}` };
    return {
      verdict: "survived",
      why: own === undefined
        ? "the pairs written in replay-required.mjs name no case for it"
        : !differences.some(mine)
          ? `the line of its own case ${own} does not differ`
          : `${differences.length - 1} lines differ beside its own case ${own}, first ${differences.find((line) => !mine(line)).label}`,
    };
  };
  // A mutant that lists a value no pair is written for moves no case. It is killed only where the line that holds the pairs differs.
  const listsVerdict = (lines) => {
    const differences = differing(lines);
    if (differences.length && differences.every((line) => line.threw)) return { verdict: "threw" };
    if (differences.some((line) => line.pairs && !line.threw)) return { verdict: "killed", why: `${differences.length} of ${lines.length} lines differ, the line that holds the pairs of listed values among them` };
    return { verdict: "survived", why: "the line that holds the pairs of listed values does not differ" };
  };
  // The one place that says which of the three a configuration mutant is held to. The controls after the mutants ask it too.
  const verdictOf = ({ pair, lists }, lines) => (pair ? pairVerdict(pair, lines) : lists ? listsVerdict(lines) : plainVerdict(lines));
  // The lines of each pair's mutant, and of each mutant that lists a value, kept for those controls.
  const underPair = [];
  const underLists = [];
  for (const mutant of CONFIG_MUTANTS) {
    const { name, change, pair } = mutant;
    const mutated = structuredClone(raw);
    change(mutated);
    if (JSON.stringify(mutated) === JSON.stringify(raw)) throw new Error(`mutant "${name}" changes nothing`);
    let using;
    try {
      using = parseConfig(mutated);
    } catch (error) {
      // elenchus refuses a configuration by throwing a plain Error that names the field of `config` at fault.
      // That is its answer, and the kill. Anything else thrown here is no answer.
      if (pair || mutant.lists) {
        // Such a mutant is killed by one line alone, its own case's or the pairs', and a configuration that is not read runs neither.
        survived += 1;
        console.log(`SURVIVED  configuration, ${name}: the configuration could not be read (${error.message}), so the line it is held to judged nothing`);
      } else if (error.constructor === Error && error.message.startsWith("config.")) console.log(`killed    configuration, ${name}: elenchus refuses the configuration (${error.message})`);
      else {
        threw += 1;
        console.log(`THREW     configuration, ${name}: reading the configuration threw, so nothing judged it (${error.message})`);
      }
      continue;
    }
    const lines = linesOf(await reviews(using));
    for (const line of differing(lines)) changed.add(line.label);
    if (pair) underPair.push({ mutant, lines });
    else if (mutant.lists) underLists.push({ mutant, lines });
    settle(`configuration, ${name}`, verdictOf(mutant, lines), lines);
  }
  // The control of the pairs' rule, asked where the mutants were judged. For each pair, three sets of lines that must not kill
  // its mutant: the lines of the mutant of the same two values the other way round, in which another case differs and its own
  // does not; its own lines with that other case's line beside them, as under a mutant that accepts both; and lines of which
  // none differs. And a fourth that has to count as a run that threw, which is no kill either: its own lines, with the one
  // line that differs, its own case's, marked as differing because the run threw.
  {
    const wrongly = [];
    const unmarked = [];
    let asked = 0;
    for (const { mutant, lines } of underPair) {
      const { pair } = mutant;
      const turned = underPair.find(({ mutant: { pair: other } }) => other.vendor === pair.vendor && other.field === pair.field && other.requested === pair.observed && other.observed === pair.requested);
      if (!turned || turned.lines.length !== lines.length || turned.lines.some((line, index) => line.label !== lines[index].label)) throw new Error(`the mutant "${mutant.name}" has no mutant the other way round with the same lines`);
      const both = lines.map((line, index) => (turned.lines[index].ok ? line : turned.lines[index]));
      for (const [what, given] of [["the lines of the pair the other way round", turned.lines], ["its own lines with that pair's beside them", both], ["lines of which none differs", linesOf(before)]]) {
        asked += 1;
        if (verdictOf(mutant, given).verdict === "killed") wrongly.push(`${mutant.name}, given ${what}`);
      }
      asked += 1;
      const own = lines.filter((line) => !line.ok);
      if (own.length !== 1 || !own[0].label.startsWith(`case ${pairCase(pair)}:`)) unmarked.push(`${mutant.name}, whose lines do not differ on its own case alone, so no such lines can be given`);
      else {
        const { verdict } = verdictOf(mutant, lines.map((line) => (line === own[0] ? { ...line, threw: true } : line)));
        if (verdict !== "threw") unmarked.push(`${mutant.name}, which then counts as ${verdict}`);
      }
    }
    if (wrongly.length || unmarked.length || asked !== 4 * heldPairs.length) {
      console.log(`CONTROL FAILED  the rule for a pair's mutant, asked ${asked} times, 4 for each of ${heldPairs.length} pairs: ${wrongly.length} sets of lines that must not kill it count as killed, and ${unmarked.length} of its own lines with its own case's line marked as a run that threw do not count as a run that threw, so a pair's mutant could rest on another pair's case, or on a run that threw${wrongly.length || unmarked.length ? `; first ${[...wrongly, ...unmarked][0]}` : ""}`);
      return false;
    }
    pairControls = asked;
    console.log(`control   the rule for a pair's mutant, given the lines of the pair the other way round, its own lines with that pair's beside them, and lines of which none differs: 0 of ${3 * heldPairs.length} count as killed; given its own lines with its own case's line marked as a run that threw: ${heldPairs.length} of ${heldPairs.length} count as a run that threw`);
  }
  // The control of the rule for a mutant that lists a value no pair is written for, asked the same way. For each, two sets of
  // lines that must not kill it: the lines of a pair's mutant, in which a case's line differs and the line of the pairs does
  // not, and lines of which none differs. And one that has to count as a run that threw: its own lines, with the one line that
  // differs, the line of the pairs, marked so.
  {
    const wrongly = [];
    const unmarked = [];
    const listing = CONFIG_MUTANTS.filter(({ lists }) => lists).length;
    const beside = underPair[0]?.lines;
    let asked = 0;
    if (listing && (!beside || !beside.some((line) => !line.ok) || beside.some((line) => !line.ok && line.pairs))) {
      console.log("CONTROL FAILED  the rule for a mutant that lists a value no pair is written for: no pair's mutant gives lines in which a case's line differs and the line of the pairs does not, so the rule cannot be asked");
      return false;
    }
    for (const { mutant, lines } of underLists) {
      for (const [what, given] of [["the lines of a pair's mutant", beside], ["lines of which none differs", linesOf(before)]]) {
        asked += 1;
        if (verdictOf(mutant, given).verdict === "killed") wrongly.push(`${mutant.name}, given ${what}`);
      }
      asked += 1;
      const own = lines.filter((line) => !line.ok);
      if (own.length !== 1 || !own[0].pairs) unmarked.push(`${mutant.name}, whose lines do not differ on the line of the pairs alone, so no such lines can be given`);
      else {
        const { verdict } = verdictOf(mutant, lines.map((line) => (line === own[0] ? { ...line, threw: true } : line)));
        if (verdict !== "threw") unmarked.push(`${mutant.name}, which then counts as ${verdict}`);
      }
    }
    if (wrongly.length || unmarked.length || asked !== 3 * listing) {
      console.log(`CONTROL FAILED  the rule for a mutant that lists a value no pair is written for, asked ${asked} times, 3 for each of ${listing} such mutants: ${wrongly.length} sets of lines that must not kill it count as killed, and ${unmarked.length} of its own lines with the line of the pairs marked as a run that threw do not count as a run that threw, so such a mutant could rest on a case, or on a run that threw${wrongly.length || unmarked.length ? `; first ${[...wrongly, ...unmarked][0]}` : ""}`);
      return false;
    }
    listControls = asked;
    console.log(`control   the rule for a mutant that lists a value no pair is written for, given the lines of a pair's mutant, in which a case's line differs and the line of the pairs does not, and lines of which none differs: 0 of ${2 * listing} count as killed; given its own lines with the line of the pairs marked as a run that threw: ${listing} of ${listing} count as a run that threw`);
  }
  const unmoved = judgedOf(before).filter(({ label }) => !changed.has(label));
  for (const { label } of unmoved) console.log(`no configuration mutant changes: ${label}`);
  // One case that moves is enough to kill a mutant of the validator. The comments that need no Git
  // are judged first, all of them, and the ones on made-up commits, which are slower, only where
  // none of those moves, and then up to the first that moves.
  const noGit = (one) => !one.git;
  const moved = (own, using, validator) => {
    const quick = judgeValidator(own, using, validator, noGit);
    return kills(quick) ? quick : judgeValidator(own, using, validator, undefined, { untilFirst: true });
  };
  for (const { id } of CONDITIONS) {
    report(`validator, drop the condition ${id}`, moved(comments(), CONDITIONS.filter((condition) => condition.id !== id)));
  }
  // Any good value: each condition that needs no Git, skipped wherever another field has one
  // value. A pair that cannot apply is not a kill: no record can break that condition there, so
  // it is run only to show that no case moves under it, which would prove its reason wrong.
  const paired = pairs(config);
  const tally = new Map();
  let cannot = 0;
  for (const pair of paired) {
    const own = comments();
    const [killed, tried] = tally.get(pair.condition) ?? [0, 0];
    if (pair.cannot) {
      cannot += 1;
      if (differing(judgeValidator(own, pair.using, undefined, noGit)).length === 0) continue;
      survived += 1;
      console.log(`SURVIVED  validator, ${pair.name}: a case moves, though the pair is listed as one that cannot apply (${pair.cannot})`);
      continue;
    }
    const lines = moved(own, pair.using);
    const kill = kills(lines);
    tally.set(pair.condition, [killed + (kill ? 1 : 0), tried + 1]);
    if (kill) continue;
    if (differing(lines).length) {
      thrown(`validator, ${pair.name}`, lines);
      continue;
    }
    survived += 1;
    console.log(`SURVIVED  validator, ${pair.name}`);
  }
  for (const [condition, [killed, tried]] of tally) {
    const left = paired.filter((pair) => pair.condition === condition && pair.cannot);
    if (killed) console.log(`killed    validator, the condition ${condition} skipped where another field has one value: ${killed} of ${tried} such pairs move a case${left.length ? `; ${left.length} more cannot apply` : ""}`);
  }
  for (const reason of new Set(paired.filter((pair) => pair.cannot).map((pair) => pair.cannot))) {
    const these = paired.filter((pair) => pair.cannot === reason);
    console.log(`left out  validator, ${these.length} pairs that cannot apply, since ${reason}: ${[...new Set(these.map((pair) => pair.condition))].join(", ")}, each skipped where ${[...new Set(these.map((pair) => pair.value))].join(", or where ")}; no case moves under any`);
  }
  for (const [index, item] of PARTS.entries()) {
    const validator = await changedValidator(join(repo.root, "parts"), index, item);
    const own = comments();
    let lines = moved(own, undefined, validator);
    if (!kills(lines)) {
      // No case in process notices it. Some parts decide only what the command does, so the cases on made-up commits run through it too.
      const onCommits = own.filter((one) => one.git);
      const { wrong, died } = crossCheckValidator(onCommits, repo, { root: join(repo.root, "parts", `clone-${index}`), validator: changedText(item) });
      lines = [...lines, {
        ok: wrong.length === 0,
        ...(died > 0 && died === wrong.length ? { threw: true } : {}),
        label: `command: validate.mjs with this part changed, in a clone of its own, on the ${onCommits.filter(({ inProcess, at }) => !inProcess && !at).length} comments on made-up commits, up to the first that differs`,
        expected: "names the reasons the replay's own run named",
        got: "one differs",
        output: wrong.join("\n"),
      }];
    }
    report(`validator, one part changed, ${item.name}`, lines);
  }
  // The cases with one thing taken out or made weaker, set against the spec's list. Nothing is run:
  // the comparison that every run of the reviews makes first has to name each, so each edit goes
  // through that run and no further.
  const tallied = async (edits, judged, said, of = "cases") => {
    const kinds = new Map();
    for (const edit of edits) {
      const lines = await judged(edit);
      const found = kills(lines);
      const [killed, tried] = kinds.get(edit.kind) ?? [0, 0];
      kinds.set(edit.kind, [killed + (found ? 1 : 0), tried + 1]);
      if (found) continue;
      if (differing(lines).length) {
        thrown(`${of}, ${edit.kind}: ${edit.name}`, lines);
        continue;
      }
      survived += 1;
      console.log(`SURVIVED  ${of}, ${edit.kind}: ${edit.name}`);
    }
    for (const [kind, [killed, tried]] of kinds) if (killed) console.log(`killed    ${of}, ${kind}: ${killed} of ${tried} such edits ${said}`);
  };
  const edits = caseEdits(buildCases());
  await tallied(edits, async (edit) => (await reviews(config, { cases: edit.cases, run: false })).spec, "are differences against the spec's list");
  // What the line that holds the pairs of listed values reads, with one thing wrong at a time: the pairs given, the table, the count, the list and the cases.
  const ofPairs = pairsEdits(buildCases(), listedPairs(raw));
  await tallied(ofPairs, (edit) => [pairsLine(edit.cases, edit.listed, edit.against)], "are differences on the line that holds the pairs", "pairs");
  // What the line that holds the comments served reads, with one thing wrong at a time: a comment that says something else than its record, or is not the one its event holds.
  const ofDelivered = deliveredEdits(buildCases());
  await tallied(ofDelivered, async (edit) => [await deliveredLine(edit.cases)], "are differences on the line that holds the comments served", "comments served");
  // Keel's configuration with one thing wrong in what a seat may report for one listed value: the line that holds each to itself alone has to differ.
  const ofObserved = observedEdits(raw);
  await tallied(ofObserved, (edit) => [observedLine(edit.config)], "are differences on the line that holds what a seat may report", "reported values");
  // The control of those edits: the same edits, built for keel's configuration with one list cut to its first value, each list
  // in turn. A list of one value holds no other to put in its place, and an edit that left the configuration as it was would
  // show nothing. Each edit has to change it, and to be a difference on the line, which the cut configuration itself is not.
  {
    const idle = [];
    const unseen = [];
    let tried = 0;
    for (const [vendor, lists] of Object.entries(raw.vendors ?? {})) {
      for (const field of ["models", "efforts"]) {
        const [first, ...rest] = Object.keys(lists[field] ?? {});
        if (first === undefined) continue;
        const cut = structuredClone(raw);
        for (const value of rest) delete cut.vendors[vendor][field][value];
        const here = `${vendor}'s ${field} cut to ${first}`;
        cutControls += 1;
        if (!observedLine(cut).ok) unseen.push(`${here}: the line differs before any edit`);
        for (const edit of observedEdits(cut)) {
          tried += 1;
          if (JSON.stringify(edit.config) === JSON.stringify(cut)) idle.push(`${here}: ${edit.kind}, ${edit.name}`);
          else if (observedLine(edit.config).ok) unseen.push(`${here}: ${edit.kind}, ${edit.name}`);
        }
      }
    }
    if (idle.length || unseen.length || cutControls === 0) {
      console.log(`CONTROL FAILED  the edits of what a seat may report, built for keel's configuration with one list cut to its first value, ${cutControls} lists in turn: ${idle.length} of ${tried} leave the configuration as it was, and ${unseen.length} are no difference on the line${idle.length || unseen.length ? `; first ${[...idle, ...unseen][0]}` : ""}`);
      return false;
    }
    console.log(`control   the edits of what a seat may report, built for keel's configuration with one list cut to its first value, ${cutControls} lists in turn: 0 of ${tried} leave the configuration as it was, and each is a difference on the line`);
  }
  // The cases with one part of what they expect made wrong. Each is judged, by the judge every
  // run uses, and has to differ: a part of a result that the judge did not read would not.
  const judges = { case: judgeCase, stops: judgeStops, readBack: judgeReadBack };
  const wrong = wrongEdits(buildCases());
  repo.setStray(null);
  await tallied(wrong, (edit) => judges[edit.how](edit.item, { config, repo }), "differ when the case is judged");
  // The run with one step left out for one case, or with one stop judged twice in place of another: the line that holds what it judged to the list has to name it.
  const steps = stepsLeftOut(buildCases());
  for (const { name, leftOut, stopsOf } of steps) report(`run, ${name}`, linesOf(await reviews(config, { leftOut, stopsOf })));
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
  // No run may read what another built. The last run's own cases and comments are spoiled here,
  // first inside each expectation and then the expectation itself, each given a result that
  // nothing produces, and the control that follows has to differ on no line.
  spoil(built.cases, built.comments);
  if (!(await control("after every mutant and with the last run's own cases spoiled, inside each expectation and as a whole, with the validator's cases", true))) return false;
  console.log("");
  console.log(`${CONFIG_MUTANTS.length} configuration mutants, ${heldPairs.length} of them one for each pair of listed values and ${CONFIG_MUTANTS.filter(({ lists }) => lists).length} that list a value no pair is written for, ${CONDITIONS.length} validator conditions dropped, ${paired.length - cannot} pairs of a condition and another field's value, ${PARTS.length} validator parts changed, ${edits.length} edits of the cases, ${ofPairs.length} edits of what the pairs' line reads, ${ofDelivered.length} edits of the comments served, ${ofObserved.length} edits of what a seat may report, ${wrong.length} expected results made wrong, ${steps.length} steps of the run left out, 1 planted fault; ${survived} survived; ${threw} caught only by a run that threw; ${controls} controls, no line differs; ${thrownControls} controls of a run that throws, each line marked; 1 control of the rule for a pair's mutant, asked ${pairControls} times; 1 control of the rule for a mutant that lists a value, asked ${listControls} times; 1 control of the edits of what a seat may report, on ${cutControls} lists cut to one value`);
  return survived === 0 && threw === 0;
}

const passed = args.includes("--mutants") ? await mutants() : await replay();
process.exitCode = passed ? 0 : 1;
