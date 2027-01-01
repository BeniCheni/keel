/**
 * The validator's own cases (the spec's AC6): one good comment for each pass and for a records
 * PR's cold read, one bad comment for each condition of Scope 3, the Pass 1.7 conditions on
 * made-up commits in a temporary Git repository with `main` merged in, for a Claude build and a
 * Codex build, and every sequence of up to three Pass 1.7 records over those commits.
 *
 * Beyond one per condition, each part of a condition has its own: a bad comment that differs from
 * a good one in one field, pass or value, a good comment for each value the part has to accept,
 * and the command's arguments, each misuse and each form it takes. `replay-parts.mjs` changes the
 * validator one part at a time, and these cases have to notice each change.
 *
 * Two things hold for the rules, and each has its own cases. A rule that reads a list finds the
 * bad item wherever it stands. Among four records each rule that reads them finds it at each of
 * the four places, and among three at each of the three. Among the commits that Git prints for
 * one record, `chain-authors` finds the other vendor's at each of four places and at each of
 * three. `chain-commits` reads three lists for one record, and is held at every place of each
 * where the record owes one, two, three or four commits: each owed commit left out alone, a
 * commit that is not owed listed at each place, and the record's first commit listed again at
 * each later place. One record owes none and lists `main`'s own, alone. Each of the three links between four records and each of three earlier
 * comments is held alone, and among the findings or fields of one record the bad one is first,
 * in the middle and last.
 * And a rule about one field does not depend on the value of another: every comment that needs no
 * Git is judged again with one other field moved to another good value (GOOD_VALUES), and has to
 * be judged as it was. The comments on made-up commits are not judged again that way: for them
 * the model and the effort have cases of their own, each side wrong alone with the other field
 * reported and not, as every pass has. The Pass 1.7 record under check also has the other vendor's
 * value on one side alone, with one of the builder's own on the other: a model on either build, and
 * on a Codex build the effort that only Claude lists.
 *
 * A result is held to more than its reasons: its `ok`, which is all the command reads before it
 * prints `ok`, is true where it names no reason and nowhere else, for every comment.
 */
import { join } from "node:path";
import { MadeUpReview, MODELS, OTHER_LOGIN, POSTED_BY, commentBody } from "./made-up-review.mjs";
import { CONDITIONS, conditions, readArguments, validate } from "./validator.mjs";

// The validator as it ships. A case runs under another one only where the replay hands it one:
// the same file with one part changed (replay-parts.mjs).
const shipped = { CONDITIONS, conditions, readArguments, validate };

const { FABLE, OPUS, SONNET, ASTRA, SOL } = MODELS;
const REWORK = "1.7";
const unique = (values) => [...new Set(values)].sort();
const same = (left, right) => left.length === right.length && left.every((value, index) => value === right[index]);
const fixed = (id) => ({ [id]: { status: "fixed" } });
const seatOf = (vendor) => (vendor === "codex" ? { runtime: "Codex", model: SOL, effort: "high" } : { runtime: "Claude Code", model: OPUS, effort: "xhigh" });
const seen = (value) => ({ requested: value, observed: value, source: "session" });
/** A route for the next pass, as a record may propose it: good as it stands, and bent in one field by `change`. */
const nextRoute = (change = {}) => ({ runtime: "Claude Code", model: FABLE, effort: "high", recommended_by: "AGENTS.md", confirmed_by: null, ...change });

/**
 * The good values: each moves one field of a record to another value that the validator accepts
 * there. `paths` are the fields it writes. A comment is not judged again with a value that writes
 * a field its own case changed, since that would undo or redo what the case is about, nor where
 * `leftOut` gives a reason.
 */
const notReported = (...fields) => (record) => {
  for (const field of fields) Object.assign(record[field], { observed: null, source: "not reported" });
};
const BRIEFS = ["0", "1.5"];
export const GOOD_VALUES = [
  { name: "the model not reported", paths: ["model.observed", "model.source"], move: notReported("model") },
  { name: "the effort not reported", paths: ["effort.observed", "effort.source"], move: notReported("effort") },
  { name: "the model and the effort not reported", paths: ["model.observed", "model.source", "effort.observed", "effort.source"], move: notReported("model", "effort") },
  // Each value the route's two fields may take. A made-up record starts from "AGENTS.md" and null, so those two move nothing.
  ...["PM", null].map((value) => ({
    name: `route.recommended_by ${value === null ? "null" : value}`, paths: ["route.recommended_by"], move: (record) => { record.route.recommended_by = value; },
  })),
  { name: "route.confirmed_by Beni", paths: ["route.confirmed_by"], move: (record) => { record.route.confirmed_by = "Beni"; } },
  {
    name: "no findings",
    paths: ["findings"],
    move: (record) => { record.findings = []; },
    // Where a case is refused for its findings as they stand, taking them away takes the reason away.
    leftOut: ({ expect }) => (expect.includes("brief-findings") || expect.includes("finding-ids") ? "the case is about the findings themselves" : null),
  },
  { name: "reread the other way", paths: ["reread"], move: (record) => { record.reread = !record.reread; } },
  {
    name: "a next_route that .elenchus.json lists",
    paths: ["next_route"],
    move: (record) => { record.next_route = nextRoute(); },
    // A brief holds no next_route, so there it is not a good value.
    leftOut: ({ pass }) => (BRIEFS.includes(pass) ? "a brief may not hold a next_route" : null),
  },
  { name: "Cowork in place of Claude Code", paths: ["runtime"], move: (record) => { if (record.runtime === "Claude Code") record.runtime = "Cowork"; } },
];

/** The fields in which two records differ, each as a path, down to the first value that is not an object. */
function differing(left, right, path = "") {
  const plain = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  if (!plain(left) || !plain(right)) return JSON.stringify(left) === JSON.stringify(right) ? [] : [path];
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap((key) => differing(left[key], right[key], path ? `${path}.${key}` : key));
}
const within = (one, other) => one === other || one.startsWith(`${other}.`) || other.startsWith(`${one}.`);

/** A comment like the one posted, with its record changed in one way. */
function bent(event, change = () => {}) {
  const record = structuredClone(event.record);
  change(record);
  return commentBody(event.pass, record);
}

/**
 * Two rounds of rework with `main` merged in during the first:
 * first Pass 1 at `first`; then f1, the merge of `main`, and round one's record; then f2, f3 and
 * round two's record; then one more commit that no record has. Each of the four commits can be
 * given to the other vendor, the merge among them.
 */
function rounds(build, { otherFix = false, otherFirstFix = false, otherMerge = false, otherMiddleFix = false, otherSeat = false, fixBy, committedBy } = {}) {
  const name = `validator, ${build} build${otherFix ? ", a fix by the other vendor" : ""}${otherFirstFix ? ", a first fix by the other vendor" : ""}${otherMerge ? ", a merge of main by the other vendor" : ""}${otherMiddleFix ? ", a middle fix by the other vendor" : ""}${
    otherSeat ? ", a record by the other vendor" : ""}${fixBy ? `, a fix by ${fixBy}` : ""}${committedBy ? `, a fix committed by ${committedBy}` : ""}`;
  const review = new MadeUpReview({ name, build });
  review.commit();
  review.post("0");
  const read = review.post("1", { open: { F1: "should-fix" } });
  review.post("1.5");
  const stale = review.main;
  review.mainMoves();
  const f1 = review.commit(otherFirstFix ? review.other : build);
  const merge = review.mergeMain(otherMerge ? review.other : build);
  const one = review.post(REWORK, { set: fixed("F1") });
  review.post("2", { open: { F2: "should-fix" } });
  const f2 = review.commit(otherMiddleFix ? review.other : build);
  const f3 = review.commit(otherFix ? review.other : build, { ...(fixBy ? { author: fixBy } : {}), ...(committedBy ? { committer: committedBy } : {}) });
  const two = review.post(REWORK, { set: fixed("F2"), ...(otherSeat ? { seat: seatOf(review.other) } : {}) });
  const later = review.commit();
  return { review, build, first: read.record.output_sha, stale, f1, merge, f2, f3, one, two, later };
}

/** The names that `git rev-parse --local-env-vars` lists (Git 2.54): each says where a repository is or how it is configured. */
export const GIT_LOCAL_NAMES = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_CONFIG",
  "GIT_CONFIG_PARAMETERS",
  "GIT_CONFIG_COUNT",
  "GIT_OBJECT_DIRECTORY",
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_GRAFT_FILE",
  "GIT_INDEX_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE",
  "GIT_PREFIX",
  "GIT_SHALLOW_FILE",
  "GIT_COMMON_DIR",
];
/**
 * What the validator's Git is given of the names that start with `GIT_`, whatever the caller's
 * environment holds: the two names it sets itself, and of the caller's the two it lets through.
 * Written here and not read from `validator.mjs`, so that a name let through there is a difference.
 */
export const GIT_NAMES_SET = ["GIT_GRAFT_FILE", "GIT_NO_LAZY_FETCH"];
export const GIT_NAMES_LET_THROUGH = ["GIT_CONFIG_NOSYSTEM", "GIT_TRACE2_EVENT"];

export function validatorCases(config, repo) {
  const cases = [];

  const review = new MadeUpReview({ name: "validator, one round" });
  review.commit();
  const posted = {};
  for (const pass of ["0", "1", "1.5"]) posted[pass] = review.post(pass, pass === "1" ? { open: { F1: "should-fix" } } : {});
  review.commit();
  posted[REWORK] = review.post(REWORK, { set: fixed("F1") });
  for (const pass of ["2", "2.5", "3"]) posted[pass] = review.post(pass);
  const records = new MadeUpReview({ name: "validator, a records PR", pr: 8 });
  records.commit(undefined, { files: ["docs/reviews/made-up-record.md"] });
  const coldRead = records.post("1");

  // Each case keeps its `input` and what it needs of the repository (`prepare`), so that the
  // validator's command line can be given the same comment (replay-command.mjs).
  // `wrap` puts text around the comment, and `body` is a comment that holds no record of the event's at all.
  const single = (label, event, reasons, { change = () => {}, wrap = (text) => text, body, pass = event.pass, pr = event.record.pr, head = event.after.head } = {}) => {
    // Each case has a list of its own, and so has each comment made from it below: one list held by two could be changed for both through either.
    const expect = [...reasons];
    const input = { text: body ?? wrap(bent(event, change)), pr, pass, head };
    const runOn = (given) => (using, validator = shipped) => validator.validate(given, { config, conditions: using });
    // The same comment with one other field moved to another good value, to be judged as this one is.
    let crossed = null;
    const cross = () => {
      if (crossed) return crossed;
      crossed = [];
      if (body !== undefined) return crossed;
      const record = structuredClone(event.record);
      change(record);
      const touched = differing(event.record, record);
      for (const value of GOOD_VALUES) {
        if (value.leftOut?.({ expect, pass }) || value.paths.some((path) => touched.some((other) => within(path, other)))) continue;
        const moved = structuredClone(record);
        value.move(moved);
        if (JSON.stringify(moved) === JSON.stringify(record)) continue;
        const given = { text: wrap(commentBody(event.pass, moved)), pr, pass, head };
        crossed.push({ label: `${label}, with ${value.name}`, value: value.name, expect: [...expect], input: given, run: runOn(given) });
      }
      return crossed;
    };
    cases.push({ label, expect, input, prepare: () => {}, run: runOn(input), cross });
  };
  const set = (path, value) => (record) => {
    const keys = path.split(".");
    const last = keys.pop();
    keys.reduce((at, key) => at[key], record)[last] = value;
  };
  const drop = (field) => (record) => {
    delete record[field];
  };

  for (const pass of ["0", "1", "1.5", "2", "2.5", "3"]) single(`a good Pass ${pass} comment`, posted[pass], []);
  single("a good cold read of a records PR", coldRead, []);

  const two = posted["2"];
  single("a comment that goes on after its json block", two, ["one-block"], { wrap: (text) => `${text}\nA line after the block.\n` });
  single("a comment with two json blocks", two, ["one-block"], { wrap: (text) => `\`\`\`json\n{}\n\`\`\`\n\n${text}` });
  single("a block that is not JSON", two, ["schema"], { body: "Made-up comment.\n\n```json\n{ not json\n```\n" });
  single("a record without a verdict", two, ["schema"], { change: drop("verdict") });
  single("a schema 1.1 record", two, ["schema"], { change: set("schema_version", "1.1") });
  single("another PR's number", two, ["pr"], { change: set("pr", two.record.pr + 1) });
  single("a Pass 2.5 record given as Pass 2's", posted["2.5"], ["pass"], { pass: "2" });
  single("a pass .elenchus.json does not have", posted["3"], ["pass-configured"], { change: set("pass", "4"), pass: "4" });
  single("a head that is not the record's", two, ["output-sha"], { head: posted["1"].after.head });
  single("posted_by another login", two, ["posted-by"], { change: set("posted_by", OTHER_LOGIN) });
  single("no posted_by", two, ["posted-by"], { change: drop("posted_by") });
  single("route.recommended_by naming Beni", two, ["recommended-by"], { change: set("route.recommended_by", "Beni") });
  single("route.confirmed_by naming the PM", two, ["confirmed-by"], { change: set("route.confirmed_by", "PM") });
  single("a runtime .elenchus.json does not list", two, ["runtime"], { change: set("runtime", "Claude Desktop") });
  single("a model .elenchus.json does not list", posted["2.5"], ["model"], {
    change: (record) => Object.assign(record.model, { requested: "claude-haiku-5-5", observed: "claude-haiku-5-5" }),
  });
  single("an observed model .elenchus.json does not list", posted["2.5"], ["model"], { change: set("model.observed", "claude-haiku-5-5") });
  single("a requested model .elenchus.json does not list, observed as one it lists", posted["2.5"], ["model"], { change: set("model.requested", "claude-haiku-5-5") });
  single("the other vendor's model under this runtime", posted["2.5"], ["model"], {
    change: (record) => Object.assign(record.model, { requested: SOL, observed: SOL }),
  });
  single("an effort .elenchus.json does not list", two, ["effort"], {
    change: (record) => Object.assign(record.effort, { requested: "low", observed: "low" }),
  });
  single("a requested effort .elenchus.json does not list, observed as one it lists", two, ["effort"], { change: set("effort.requested", "low") });
  single("an effort listed only for the other vendor", two, ["effort"], {
    change: (record) => Object.assign(record.effort, { requested: "medium", observed: "medium" }),
  });
  single("an unseen model with the source session", two, ["source"], { change: set("model.observed", null) });
  single("a seen model with the source not reported", two, ["source"], { change: set("model.source", "not reported") });
  single("an effort with another source", two, ["source"], { change: set("effort.source", "cli") });
  single("Pass 1 without coverage", posted["1"], ["coverage"], { change: drop("coverage") });
  single("Pass 2.5 without coverage", posted["2.5"], ["coverage"], { change: drop("coverage") });
  single("a records PR's cold read without coverage", coldRead, ["coverage"], { change: drop("coverage") });
  single("Pass 2 listing a commit", two, ["no-commits"], { change: set("commits", [two.record.output_sha]) });
  single("Pass 3 listing a commit", posted["3"], ["no-commits"], { change: set("commits", [two.record.output_sha]) });
  single("Pass 2 with two different SHAs", two, ["same-sha"], { change: set("input_sha", posted["1"].record.output_sha) });
  single("Pass 3 with two different SHAs", posted["3"], ["same-sha"], { change: set("input_sha", posted["1"].record.output_sha) });
  for (const id of ["H1", "F01", "f1", "F1a"]) {
    single(`the finding id ${id}`, two, ["finding-ids"], { change: (record) => Object.assign(record.findings[0], { id }) });
  }
  single("a Pass 0 record with a finding", posted["0"], ["brief-findings"], { change: set("findings", [{ id: "F1", severity: "note", status: "open" }]) });
  single("a Pass 1.5 record with a finding", posted["1.5"], ["brief-findings"], { change: set("findings", [{ id: "F1", severity: "note", status: "open" }]) });
  single("a Pass 1.5 record with another verdict", posted["1.5"], ["brief-verdict"], { change: set("verdict", "mergeable") });
  single("a Pass 0 record with another verdict", posted["0"], ["brief-verdict"], { change: set("verdict", "mergeable") });
  single("a Pass 0 record with a runtime_version", posted["0"], ["brief-fields"], { change: set("runtime_version", "made-up detail") });
  single("a Pass 1.5 record with coverage", posted["1.5"], ["brief-fields"], { change: set("coverage", { total: 0, reviewed: 0, skipped: [] }) });

  // Good records that a condition, bent a little, would refuse.
  single("a Pass 0 record marked reread", posted["0"], [], { change: set("reread", true) });
  single("a Pass 1.5 record marked reread", posted["1.5"], [], { change: set("reread", true) });
  single("route.recommended_by naming the PM", two, [], { change: set("route.recommended_by", "PM") });
  single("route.recommended_by null", two, [], { change: set("route.recommended_by", null) });
  single("route.confirmed_by naming Beni", two, [], { change: set("route.confirmed_by", "Beni") });
  single("a head given in upper case", two, [], { head: two.after.head.toUpperCase() });

  // One case for each part of each condition (Scope 3): a bad comment that differs from a good
  // one in that part alone, and a good comment for each value that the part has to accept.
  const [zero, read, brief, synthesis, ruling] = ["0", "1", "1.5", "2.5", "3"].map((pass) => posted[pass]);
  const unseen = (value, source = "not reported") => ({ requested: value, observed: null, source });
  const firstId = (id) => (record) => {
    record.findings[0].id = id;
  };
  // A model and an effort that no vendor's list holds, as the requested value alone or as the observed one alone,
  // and each of those with the other field not reported: [what, the reasons, the change].
  const NOT_LISTED = { model: "claude-haiku-5-5", effort: "low" };
  const oneSide = Object.entries(NOT_LISTED).flatMap(([field, value]) => {
    const other = field === "model" ? "effort" : "model";
    return ["requested", "observed"].flatMap((side) => {
      const wrong = set(`${field}.${side}`, value);
      const said = `${side === "requested" ? "a requested" : "an observed"} ${field} .elenchus.json does not list, ${side === "requested" ? "observed" : "requested"} as one it lists`;
      return [
        [said, [field], wrong],
        [`${said}, with the ${other} not reported`, [field], (record) => { wrong(record); notReported(other)(record); }],
      ];
    });
  });

  // one-block and schema
  single("a comment with no json block", two, ["one-block"], { body: "Made-up comment without a record.\n" });
  single("a block that is a JSON list", two, ["schema"], { body: "Made-up comment.\n\n```json\n[]\n```\n" });
  single("a record valid under schema v1.1, which gives no schema_version", two, ["schema"], { change: drop("schema_version") });

  // pass: the one given, to the letter, and one that .elenchus.json has; coverage on each pass marked for it and on no other
  single("a Pass 1 record given as Pass 2's", read, ["pass"], { pass: "2" });
  single("a Pass 2 record with coverage, given as Pass 2.5's", two, ["pass"], { pass: "2.5", change: set("coverage", read.record.coverage) });
  single("a Pass 2 record given as Pass 1.7's, with no more arguments", two, ["chain-arguments", "pass"], { pass: REWORK });
  // Which rules a record is held to follows the pass it is checked as, not the pass it names. The two are one in every
  // other case, so these give a record of each kind to a pass of another kind.
  single("a Pass 1.7 record given as Pass 2's", posted[REWORK], ["no-commits", "pass", "same-sha"], { pass: "2" });
  single("a Pass 1.7 record given as Pass 1's", posted[REWORK], ["coverage", "no-commits", "pass", "same-sha"], { pass: "1" });
  single("a Pass 1.7 record given as Pass 1.5's", posted[REWORK], ["brief-findings", "brief-verdict", "no-commits", "pass", "same-sha"], { pass: "1.5" });
  single("a Pass 1 record given as Pass 1.5's", read, ["brief-fields", "brief-findings", "brief-verdict", "pass"], { pass: "1.5" });
  single("a Pass 2 record given as Pass 0's", two, ["brief-findings", "brief-verdict", "pass"], { pass: "0" });
  single("a Pass 1.5 brief given as Pass 1's", posted["1.5"], ["coverage", "pass"], { pass: "1" });
  single("a Pass 1.5 brief given as Pass 2's", posted["1.5"], ["pass"], { pass: "2" });
  single("a Pass 0 brief given as Pass 1.7's, with no more arguments", posted["0"], ["chain-arguments", "pass"], { pass: REWORK });
  // `posted_by` is the login, and no other field stands in for it.
  single("posted_by another login, under a route that BeniCheni confirmed", two, ["confirmed-by", "posted-by"], {
    change: (record) => {
      record.posted_by = OTHER_LOGIN;
      record.route.confirmed_by = "BeniCheni";
    },
  });
  single("a pass written 2.50, which .elenchus.json does not have", synthesis, ["pass-configured"], { change: set("pass", "2.50"), pass: "2.50" });
  single("a pass written 01, which .elenchus.json does not have", read, ["pass-configured"], { change: set("pass", "01"), pass: "01" });
  for (const [name, event] of [["Pass 2", two], ["Pass 3", ruling]]) single(`${name} without coverage`, event, [], { change: drop("coverage") });

  // pr, posted_by and route: the number, the login and each value, exactly
  single("a smaller PR number", two, ["pr"], { change: set("pr", two.record.pr - 1) });
  single("posted_by in lower case", two, ["posted-by"], { change: set("posted_by", POSTED_BY.toLowerCase()) });
  single("posted_by with a space after it", two, ["posted-by"], { change: set("posted_by", `${POSTED_BY} `) });
  single("route.recommended_by naming AGENTS.md in lower case", two, ["recommended-by"], { change: set("route.recommended_by", "agents.md") });
  single("route.confirmed_by naming AGENTS.md", two, ["confirmed-by"], { change: set("route.confirmed_by", "AGENTS.md") });
  single("route.confirmed_by naming Beni in lower case", two, ["confirmed-by"], { change: set("route.confirmed_by", "beni") });

  // runtime: each one that is listed, and a listed one in another case
  single("a Pass 2.5 record in Cowork", synthesis, [], { change: set("runtime", "Cowork") });
  single("a Pass 0 record in Cowork", zero, [], { change: set("runtime", "Cowork") });
  single("a listed runtime in lower case", synthesis, ["runtime"], { change: set("runtime", "claude code") });

  // model and effort: each listed value under its vendor's runtime, and each side wrong alone
  for (const model of [FABLE, OPUS, SONNET]) single(`a Pass 2.5 record on ${model}`, synthesis, [], { change: set("model", seen(model)) });
  for (const model of [ASTRA, SOL]) single(`a Pass 2 record on ${model}`, two, [], { change: set("model", seen(model)) });
  for (const effort of ["medium", "high", "xhigh"]) single(`a Pass 2.5 record at the effort ${effort}`, synthesis, [], { change: set("effort", seen(effort)) });
  for (const effort of ["high", "xhigh"]) single(`a Pass 2 record at the effort ${effort}`, two, [], { change: set("effort", seen(effort)) });
  single("a model the session did not report", two, [], { change: set("model", unseen(SOL)) });
  single("an effort the session did not report", two, [], { change: set("effort", unseen("high")) });
  single("the other vendor's model requested, observed as one of this runtime's", synthesis, ["model"], { change: set("model.requested", SOL) });
  single("the other vendor's model observed, requested as one of this runtime's", synthesis, ["model"], { change: set("model.observed", SOL) });
  single("an observed effort .elenchus.json does not list, requested as one it lists", two, ["effort"], { change: set("effort.observed", "low") });
  single("an effort listed only for the other vendor requested, observed as one of this runtime's", two, ["effort"], { change: set("effort.requested", "medium") });
  single("an effort listed only for the other vendor observed, requested as one of this runtime's", two, ["effort"], { change: set("effort.observed", "medium") });
  single("an unlisted runtime with a model no runtime has", two, ["model", "runtime"], {
    change: (record) => Object.assign(record, { runtime: "Claude Desktop", model: seen("claude-haiku-5-5") }),
  });
  single("an unlisted runtime with an effort no runtime has", two, ["effort", "runtime"], {
    change: (record) => Object.assign(record, { runtime: "Claude Desktop", effort: seen("low") }),
  });

  // source: each of the two fields, each of the two states, and a field that gives none
  single("an unseen effort with the source session", two, ["source"], { change: set("effort.observed", null) });
  single("a seen effort with the source not reported", two, ["source"], { change: set("effort.source", "not reported") });
  single("a model with another source", two, ["source"], { change: set("model.source", "cli") });
  single("an unseen model with another source", two, ["source"], { change: set("model", unseen(SOL, "cli")) });
  single("an unseen effort with another source", two, ["source"], { change: set("effort", unseen("high", "cli")) });
  single("a seen model with no source", two, ["source"], { change: (record) => { delete record.model.source; } });
  single("a seen effort with no source", two, ["source"], { change: (record) => { delete record.effort.source; } });

  // no-commits and same-sha: every pass that does not write
  for (const [name, event] of [["Pass 0", zero], ["Pass 1", read], ["Pass 1.5", brief], ["Pass 2.5", synthesis], ["a records PR's cold read", coldRead]]) {
    const earlier = event === coldRead ? records.start.head : review.start.head;
    single(`${name} listing a commit`, event, ["no-commits"], { change: set("commits", [event.record.output_sha]) });
    single(`${name} with two different SHAs`, event, ["same-sha"], { change: set("input_sha", earlier) });
  }
  single("Pass 2 with its one SHA in upper case as input_sha", two, [], { change: set("input_sha", two.record.input_sha.toUpperCase()) });

  // finding ids: the form, at each place in the list, on each pass that has findings
  for (const id of ["xF1", " F1", "F1 ", "F1\n", "F0", "F"]) single(`the finding id ${JSON.stringify(id)}`, two, ["finding-ids"], { change: firstId(id) });
  for (const id of ["F9", "F10", "F12", "F100"]) single(`the finding id ${id}`, two, [], { change: firstId(id) });
  const another = (id) => ({ id, severity: "note", status: "open" });
  single("a bad finding id second, after a good one", two, ["finding-ids"], { change: (record) => { record.findings.push(another("H2")); } });
  single("a bad finding id third, after two good ones", two, ["finding-ids"], { change: (record) => { record.findings.push(another("F2"), another("H3")); } });
  for (const [name, event] of [["Pass 1", read], ["Pass 2.5", synthesis], ["Pass 3", ruling]]) {
    single(`the finding id H1 on ${name}`, event, ["finding-ids"], { change: firstId("H1") });
  }

  // briefs: the verdict to the letter, and each field the schema allows beyond the required ones
  single("a Pass 0 record with the verdict in another case", zero, ["brief-verdict"], { change: set("verdict", "Brief delivered") });
  single("a Pass 1.5 record with a full stop after the verdict", brief, ["brief-verdict"], { change: set("verdict", "brief delivered.") });
  const beyond = {
    runtime_version: "made-up detail",
    session: { id: "made-up", log: "made-up" },
    mode: { requested: "made-up", observed: "made-up", source: "session" },
    next_route: nextRoute(),
    coverage: { total: 0, reviewed: 0, skipped: [] },
    not_verified: [],
    retries: 0,
  };
  for (const [name, event] of [["Pass 0", zero], ["Pass 1.5", brief]]) {
    for (const [field, value] of Object.entries(beyond)) {
      // The two that the cases above already have keep their own labels there.
      if ((event === zero && field === "runtime_version") || (event === brief && field === "coverage")) continue;
      single(`a ${name} record with ${field}`, event, ["brief-fields"], { change: set(field, value) });
    }
  }

  // The route a record proposes for the next pass: each value it may hold, and each field bad alone.
  const routes = [
    ["as AGENTS.md pins Pass 2.5 after a sensitive-path Opus build", nextRoute()],
    ["in Cowork, chosen by the PM and confirmed by Beni", nextRoute({ runtime: "Cowork", model: OPUS, effort: "xhigh", recommended_by: "PM", confirmed_by: "Beni" })],
    ["on Sonnet Medium", nextRoute({ model: SONNET, effort: "medium" })],
    ["for Codex on Astra Extra High, chosen by no one", nextRoute({ runtime: "Codex", model: ASTRA, effort: "xhigh", recommended_by: null })],
    ["for Codex on Sol High", nextRoute({ runtime: "Codex", model: SOL, effort: "high" })],
  ];
  for (const [what, route] of routes) single(`a next_route ${what}`, two, [], { change: set("next_route", route) });
  const badRoutes = [
    ["with a runtime .elenchus.json does not list", { runtime: "Claude Desktop" }],
    ["with a listed runtime in another case", { runtime: "cowork" }],
    ["with a model .elenchus.json does not list", { model: "claude-haiku-5-5" }],
    ["with the other vendor's model", { model: SOL }],
    ["with an effort .elenchus.json does not list", { effort: "low" }],
    ["with an effort listed only for the other vendor", { runtime: "Codex", model: SOL, effort: "medium" }],
    ["with recommended_by naming Beni", { recommended_by: "Beni" }],
    ["with confirmed_by naming the PM", { confirmed_by: "PM" }],
    ["with confirmed_by naming AGENTS.md", { confirmed_by: "AGENTS.md" }],
  ];
  for (const [what, change] of badRoutes) single(`a next_route ${what}`, two, ["next-route"], { change: set("next_route", nextRoute(change)) });

  // Every pass: each rule that holds whatever the pass is, broken on each pass in turn, so that
  // a rule left out for one pass moves a case. Pass 1.7 has the same among the chains below.
  const given = { "0": "1.5", "1.5": "0", "1": "2.5", "2.5": "1", "2": "3", "3": "2" };
  const everyPass = [
    ["a second json block before the record's", ["one-block"], () => ({ wrap: (text) => `\`\`\`json\n{}\n\`\`\`\n\n${text}` })],
    ["a schema 1.1 record", ["schema"], () => ({ change: set("schema_version", "1.1") })],
    ["another PR's number", ["pr"], (event) => ({ change: set("pr", event.record.pr + 1) })],
    ["given as another pass's", ["pass"], (event) => ({ pass: given[event.pass] })],
    ["a head that is not the record's", ["output-sha"], (event) => ({ head: event.after.head === two.after.head ? read.after.head : two.after.head })],
    ["posted_by another login", ["posted-by"], () => ({ change: set("posted_by", OTHER_LOGIN) })],
    ["route.recommended_by naming Beni", ["recommended-by"], () => ({ change: set("route.recommended_by", "Beni") })],
    ["route.confirmed_by naming the PM", ["confirmed-by"], () => ({ change: set("route.confirmed_by", "PM") })],
    ["a runtime .elenchus.json does not list", ["runtime"], () => ({ change: set("runtime", "Claude Desktop") })],
    ["a model .elenchus.json does not list", ["model"], () => ({ change: set("model", seen("claude-haiku-5-5")) })],
    ["an effort .elenchus.json does not list", ["effort"], () => ({ change: set("effort", seen("low")) })],
    ["a seen model with the source not reported", ["source"], () => ({ change: set("model.source", "not reported") })],
  ];
  for (const pass of Object.keys(given)) {
    const isBrief = pass === "0" || pass === "1.5";
    for (const [what, expect, options] of everyPass) single(`Pass ${pass}: ${what}`, posted[pass], expect, options(posted[pass]));
    // A brief may hold neither a finding nor a next_route, so there each of these breaks two rules.
    single(`Pass ${pass}: a next_route with a model .elenchus.json does not list`, posted[pass], isBrief ? ["brief-fields", "next-route"] : ["next-route"], {
      change: set("next_route", nextRoute({ model: "claude-haiku-5-5" })),
    });
    if (isBrief) single(`Pass ${pass}: a finding whose id is H1`, posted[pass], ["brief-findings", "finding-ids"], { change: set("findings", [another("H1")]) });
  }
  // Pass 1.7 among them without Git: checked with no <first> and <vendor>, the comment is refused for
  // that and for its own fault, and the chains below have the same faults with those two given.
  for (const [what, expect, options] of everyPass) {
    if (expect[0] === "pass") continue;
    single(`Pass ${REWORK}, checked with no more arguments: ${what}`, posted[REWORK], ["chain-arguments", ...expect], options(posted[REWORK]));
  }
  // Every pass again: what was asked for and what the session reported, each wrong alone, for the
  // model and for the effort, and each once more with the other of the two fields not reported.
  // The cases of every pass above have both sides wrong at once, which a rule that reads one side sees too.
  for (const pass of [...Object.keys(given), REWORK]) {
    const name = pass === REWORK ? `Pass ${REWORK}, checked with no more arguments` : `Pass ${pass}`;
    for (const [what, expect, change] of oneSide) {
      single(`${name}: ${what}`, posted[pass], pass === REWORK ? ["chain-arguments", ...expect] : expect, { change });
    }
  }
  single(`Pass ${REWORK}, checked with no more arguments: a next_route with a model .elenchus.json does not list`, posted[REWORK], ["chain-arguments", "next-route"], {
    change: set("next_route", nextRoute({ model: "claude-haiku-5-5" })),
  });
  single(`Pass ${REWORK}, checked with no more arguments: the finding id H1`, posted[REWORK], ["chain-arguments", "finding-ids"], { change: firstId("H1") });
  // A brief that breaks two of its rules at once: neither rule waits for the other.
  for (const [name, event] of [["Pass 0", zero], ["Pass 1.5", brief]]) {
    single(`a ${name} record with a finding and a next_route`, event, ["brief-fields", "brief-findings"], {
      change: (record) => Object.assign(record, { findings: [another("F1")], next_route: nextRoute() }),
    });
    single(`a ${name} record with another verdict and a next_route`, event, ["brief-fields", "brief-verdict"], {
      change: (record) => Object.assign(record, { verdict: "mergeable", next_route: nextRoute() }),
    });
  }

  // Any place: a rule that reads a list finds the bad item first, in the middle and last.
  const withIds = (...ids) => (record) => { record.findings = ids.map(another); };
  single("three findings with good ids", two, [], { change: withIds("F1", "F2", "F3") });
  for (const [place, ids] of [["first", ["H1", "F2", "F3"]], ["in the middle", ["F1", "H2", "F3"]], ["last", ["F1", "F2", "H3"]]]) {
    single(`three findings, the bad id ${place}`, two, ["finding-ids"], { change: withIds(...ids) });
  }
  // A field that a brief may not hold, as the record's first field, in the middle of its fields, and as its last.
  const placed = (field, value, where) => (record) => {
    const fields = Object.entries(record);
    for (const [name] of fields) delete record[name];
    fields.splice(where(fields.length), 0, [field, value]);
    for (const [name, held] of fields) record[name] = held;
  };
  for (const [name, event] of [["Pass 0", zero], ["Pass 1.5", brief]]) {
    for (const [place, where] of [["first", () => 0], ["in the middle", (count) => Math.floor(count / 2)], ["last", (count) => count]]) {
      single(`a ${name} record with a field a brief may not hold, ${place} of its fields`, event, ["brief-fields"], { change: placed("retries", 0, where) });
    }
  }

  // What the schema refuses too. The record is refused either way, and the rule still says so
  // under its own name, so that a seat reads every reason at once.
  single("Pass 1 with a coverage of null", read, ["coverage", "schema"], { change: set("coverage", null) });
  single("a Pass 0 record with no findings list", zero, ["brief-findings", "schema"], { change: drop("findings") });
  single("a next_route of null", two, ["next-route", "schema"], { change: set("next_route", null) });
  single("a route without recommended_by", two, ["recommended-by", "schema"], { change: (record) => { delete record.route.recommended_by; } });
  single("a route without confirmed_by", two, ["confirmed-by", "schema"], { change: (record) => { delete record.route.confirmed_by; } });
  single("a record without a route", two, ["confirmed-by", "recommended-by", "schema"], { change: drop("route") });

  // Each value that is held to the letter, with a space before or after it.
  single("a record whose pass has a space before it", two, ["pass"], { change: set("pass", " 2") });
  single("a Pass 0 record with a space after the verdict", zero, ["brief-verdict"], { change: set("verdict", "brief delivered ") });
  single("a Pass 1.5 record with a space before the verdict", brief, ["brief-verdict"], { change: set("verdict", " brief delivered") });
  single("route.recommended_by naming the PM, with a space after it", two, ["recommended-by"], { change: set("route.recommended_by", "PM ") });
  single("route.confirmed_by naming Beni, with a space after it", two, ["confirmed-by"], { change: set("route.confirmed_by", "Beni ") });
  single("a listed runtime with a space after it", two, ["runtime"], { change: set("runtime", "Codex ") });
  single("a listed model requested with a space after it", two, ["model"], { change: set("model.requested", `${SOL} `) });
  single("a listed model observed with a space after it", two, ["model"], { change: set("model.observed", `${SOL} `) });
  single("a listed effort requested with a space after it", two, ["effort"], { change: set("effort.requested", "high ") });
  single("a listed effort observed with a space after it", two, ["effort"], { change: set("effort.observed", "high ") });
  single("a source with a space after it", two, ["source"], { change: set("model.source", "session ") });
  single("a next_route with a space after its model", two, ["next-route"], { change: set("next_route", nextRoute({ model: `${FABLE} ` })) });

  // And in another case, where the cases above do not have it already.
  single("a seen model with the source Session", two, ["source"], { change: set("model.source", "Session") });
  single("an unseen effort with the source Not reported", two, ["source"], { change: set("effort", unseen("high", "Not reported")) });
  single("a listed model requested in upper case", two, ["model"], { change: set("model.requested", SOL.toUpperCase()) });
  single("a listed model observed in upper case", two, ["model"], { change: set("model.observed", SOL.toUpperCase()) });
  single("a listed effort requested with a capital letter", two, ["effort"], { change: set("effort.requested", "High") });
  single("a listed effort observed with a capital letter", two, ["effort"], { change: set("effort.observed", "High") });
  single("a next_route with its model in upper case", two, ["next-route"], { change: set("next_route", nextRoute({ model: FABLE.toUpperCase() })) });

  // A record without a field that a rule reads. The schema refuses each, and the rule names it too.
  const without = [
    ["pr", two, ["pr", "schema"]],
    ["pass", two, ["pass", "schema"]],
    ["output_sha", two, ["output-sha", "same-sha", "schema"]],
    ["input_sha", two, ["same-sha", "schema"]],
    ["commits", two, ["no-commits", "schema"]],
    ["runtime", two, ["runtime", "schema"]],
    ["model", two, ["model", "schema"]],
    ["effort", two, ["effort", "schema"]],
    ["verdict", zero, ["brief-verdict", "schema"]],
  ];
  for (const [field, event, expect] of without) single(`a Pass ${event.pass} record without ${field}`, event, expect, { change: drop(field) });
  single("a finding without an id", two, ["finding-ids", "schema"], { change: (record) => { delete record.findings[0].id; } });
  single("a posted_by of null", two, ["posted-by", "schema"], { change: set("posted_by", null) });
  single("a pr written as text", two, ["pr", "schema"], { change: set("pr", String(two.record.pr)) });
  // A requested name is held to the list whether or not the session reported one, and a brief has no finding of any status.
  single("a requested model .elenchus.json does not list, which the session did not report", synthesis, ["model"], { change: set("model", unseen("claude-haiku-5-5")) });
  single("a requested effort .elenchus.json does not list, which the session did not report", two, ["effort"], { change: set("effort", unseen("low")) });
  single("a Pass 0 record with a finding that is fixed", zero, ["brief-findings"], { change: set("findings", [{ ...another("F1"), status: "fixed" }]) });
  single("a Pass 1.5 record with a finding that is fixed", brief, ["brief-findings"], { change: set("findings", [{ ...another("F1"), status: "fixed" }]) });
  // Another type where an object, a `null` or a text is asked for: the schema refuses each, and so does the rule.
  single("Pass 1 with a list for a coverage", coldRead, ["coverage", "schema"], { change: set("coverage", []) });
  single("a model with no observed value at all and the source not reported", two, ["model", "schema", "source"], { change: (record) => { delete record.model.observed; record.model.source = "not reported"; } });
  single("a record whose schema_version is the number 1.2", two, ["schema"], { change: set("schema_version", 1.2) });
  single("a Pass 2 record without input_sha and output_sha", two, ["output-sha", "same-sha", "schema"], { change: (record) => { delete record.input_sha; delete record.output_sha; } });
  single("an output_sha of the head's first seven digits", two, ["output-sha", "same-sha", "schema"], { change: set("output_sha", two.record.output_sha.slice(0, 7)) });

  for (const build of ["claude", "codex"]) {
    const g = rounds(build);
    const other = g.review.other;
    // The temporary clone, or with `at` another folder beside it: a linked worktree of its repository, or a folder
    // that holds no repository of its own. And its Git, or one whose call of `fails` exits as Git does when it cannot answer.
    const gitOf = (fails, at) => {
      const real = at ? { ...repo.git, root: join(repo.root, at) } : repo.git;
      if (!fails) return real;
      return { ...real, spawn: (file, args, opts) => (args.includes(fails) ? { status: 128, stdout: "", stderr: "fatal: made-up failure\n" } : real.spawn(file, args, opts)) };
    };
    const chain = (label, graph, expect, options = {}) => {
      const comments = options.comments ?? [bent(graph.one, options.one), bent(graph.two, options.two)];
      const main = options.main === undefined ? graph.review.main : options.main;
      const input = {
        text: comments.at(-1),
        pr: graph.review.pr,
        pass: REWORK,
        head: options.head ?? graph.f3,
        ...("first" in options ? (options.first ? { first: options.first } : {}) : { first: graph.first }),
        ...("vendor" in options ? (options.vendor ? { vendor: options.vendor } : {}) : { vendor: build }),
        earlier: comments.slice(0, -1).map((text, index) => ({ name: `comment ${index + 1}`, text })),
      };
      const prepare = () => {
        repo.add(graph.review);
        repo.setStray(null);
        repo.setMain(main);
        repo.setStray(options.stray ?? null);
        repo.traced();
        repo.reached();
      };
      cases.push({
        label: `${label}, on a ${build === "claude" ? "Claude" : "Codex"} build`,
        expect: [...expect],
        input,
        prepare,
        // Its commits are in the temporary repository, so the validator starts Git for it.
        git: true,
        run: (using, validator = shipped) => {
          prepare();
          return validator.validate(input, { config, git: gitOf(options.fails, options.at), conditions: using });
        },
        // Through the command, the copy of the tool that is run sits in that folder.
        ...(options.at ? { at: options.at } : {}),
        // A case whose Git fails by the replay's own doing is run here and not through the command, which starts the real Git.
        // So is a case that reads what the replay's own stand-in saw of a call.
        ...(options.fails || options.inProcess ? { inProcess: true } : {}),
        // What a case requires beyond its reasons, read right after a run or after the command: text for each thing wrong.
        ...(options.after ? { after: options.after } : {}),
      });
    };
    const commits = (...shas) => (record) => {
      record.commits = shas;
    };
    chain("good Pass 1.7 comments over two rounds", g, []);
    chain("a good first Pass 1.7 comment", g, [], { comments: [bent(g.one)], head: g.merge });
    chain("a Pass 1.7 record checked without <first> and <vendor>", g, ["chain-arguments"], { first: undefined, vendor: null });
    chain("a Pass 1.7 record checked for a vendor .elenchus.json does not have", g, ["chain-arguments"], { vendor: "another-vendor" });
    chain("an earlier Pass 1.7 comment of another PR", g, ["earlier-records"], { one: (record) => { record.pr += 1; } });
    chain("an earlier Pass 1.7 comment with two json blocks", g, ["earlier-records"], { comments: [`\`\`\`json\n{}\n\`\`\`\n\n${bent(g.one)}`, bent(g.two)] });
    chain("an earlier Pass 1.7 comment whose record is not valid", g, ["earlier-records"], { one: (record) => { delete record.verdict; } });
    chain("an earlier comment that is another pass's record", g, ["earlier-records"], { one: (record) => { record.pass = "2"; } });
    chain("a commit left out of the last round", g, ["chain-commits"], { two: commits(g.f2) });
    chain("the merge commit left out of round one, which round two hides", g, ["chain-commits"], { one: commits(g.f1) });
    chain("a commit listed twice in place of another", g, ["chain-commits"], { two: commits(g.f2, g.f2) });
    chain("every commit listed, and one of them twice", g, ["chain-commits"], { two: commits(g.f2, g.f3, g.f3) });
    chain("a commit of round one listed again in round two", g, ["chain-commits"], { two: commits(g.f2, g.f3, g.f1) });
    chain("a late start", g, ["chain-start"], { one: (record) => Object.assign(record, { input_sha: g.f1, commits: [g.merge] }) });
    chain("a round two that starts after a commit no record lists", g, ["chain-link"], { two: (record) => Object.assign(record, { input_sha: g.f2, commits: [g.f3] }) });
    chain("a redesign whose commits no record has", g, ["chain-start"], { comments: [bent(g.two)] });
    chain("a commit after the last record", g, ["chain-end", "output-sha"], { head: g.later });
    chain("a commit by the other vendor under the builder's record", rounds(build, { otherFix: true }), ["chain-authors"]);
    chain("a commit by the other vendor under its own runtime", rounds(build, { otherFix: true, otherSeat: true }), ["chain-authors", "chain-runtime"]);
    chain("the builder's commits under the other vendor's runtime", rounds(build, { otherSeat: true }), ["chain-runtime"]);
    // The builder's model is not one `.elenchus.json` lists for the other vendor's runtime, so this record breaks that rule too.
    chain("an earlier Pass 1.7 record under the other vendor's runtime", g, ["chain-runtime", "earlier-records"], { one: (record) => { record.runtime = seatOf(other).runtime; } });
    chain("an earlier Pass 1.7 record under the other vendor's runtime, model and effort", g, ["chain-runtime"], {
      one: (record) => Object.assign(record, { runtime: seatOf(other).runtime, model: seen(seatOf(other).model), effort: seen(seatOf(other).effort) }),
    });
    // The runtimes are those of the vendor the command is given, not of the vendor whose runtime the comment names:
    // with one record and no earlier one, nothing else in the chain is under the builder's runtime.
    chain("a first Pass 1.7 record under the other vendor's runtime, model and effort", g, ["chain-runtime"], {
      comments: [bent(g.one, (record) => Object.assign(record, { runtime: seatOf(other).runtime, model: seen(seatOf(other).model), effort: seen(seatOf(other).effort) }))],
      head: g.merge,
    });
    chain("two Pass 1.7 records, both under the other vendor's runtime, model and effort", g, ["chain-runtime"], {
      one: (record) => Object.assign(record, { runtime: seatOf(other).runtime, model: seen(seatOf(other).model), effort: seen(seatOf(other).effort) }),
      two: (record) => Object.assign(record, { runtime: seatOf(other).runtime, model: seen(seatOf(other).model), effort: seen(seatOf(other).effort) }),
    });
    // An earlier Pass 1.7 record that stands is held to each rule a record can break by itself.
    // The same change in the record under check is refused under the rule's own name, and one that
    // a later comment with the same two SHAs replaces is not held to it, so a correction clears it.
    const alone = [
      ["posted_by another login", "posted-by", set("posted_by", OTHER_LOGIN)],
      ["no posted_by", "posted-by", drop("posted_by")],
      ["route.recommended_by naming Beni", "recommended-by", set("route.recommended_by", "Beni")],
      ["route.confirmed_by naming the PM", "confirmed-by", set("route.confirmed_by", "PM")],
      ["a requested model .elenchus.json does not list", "model", set("model.requested", "claude-haiku-5-5")],
      ["an observed model .elenchus.json does not list", "model", set("model.observed", "claude-haiku-5-5")],
      ["the other vendor's model", "model", set("model", seen(seatOf(other).model))],
      ["a requested effort .elenchus.json does not list", "effort", set("effort.requested", "low")],
      ["an observed effort .elenchus.json does not list", "effort", set("effort.observed", "low")],
      // Each side wrong alone once more, with the other of the two fields not reported.
      ...oneSide.filter(([what]) => what.endsWith("not reported")).map(([what, [rule], change]) => [what, rule, change]),
      ["a seen model with the source not reported", "source", set("model.source", "not reported")],
      ["an effort with another source", "source", set("effort.source", "cli")],
      ["the finding id H1", "finding-ids", (record) => { record.findings[0].id = "H1"; }],
      ["a next_route with a model .elenchus.json does not list", "next-route", set("next_route", nextRoute({ model: "claude-haiku-5-5" }))],
    ];
    const corrected = new Set();
    for (const [what, rule, change] of alone) {
      chain(`an earlier Pass 1.7 record with ${what}`, g, ["earlier-records"], { one: change });
      chain(`the Pass 1.7 record under check with ${what}`, g, [rule], { two: change });
      if (corrected.has(rule)) continue;
      corrected.add(rule);
      chain(`an earlier Pass 1.7 record with ${what}, which a later comment with the same two SHAs corrects`, g, [], {
        comments: [bent(g.one, change), bent(g.one), bent(g.two)],
      });
    }
    chain("an earlier Pass 1.7 record with a runtime .elenchus.json does not list", g, ["chain-runtime", "earlier-records"], { one: set("runtime", "Claude Desktop") });
    chain("the first Pass 1.7 record with posted_by another login, corrected by the comment under check", g, [], {
      comments: [bent(g.one, set("posted_by", OTHER_LOGIN)), bent(g.one)], head: g.merge,
    });
    chain("an earlier Pass 1.7 record with a next_route .elenchus.json lists", g, [], { one: set("next_route", nextRoute()) });
    chain("the Pass 1.7 record under check with a next_route .elenchus.json lists", g, [], { two: set("next_route", nextRoute()) });
    chain("<first> given in upper case", g, [], { first: g.first.toUpperCase() });
    // Pass 1.7 among the rules of every pass: the ones the list above does not hold for the record under check.
    chain("the Pass 1.7 record under check with another PR's number", g, ["pr"], { two: (record) => { record.pr += 1; } });
    chain("the Pass 1.7 record under check with a runtime .elenchus.json does not list", g, ["chain-runtime", "runtime"], { two: set("runtime", "Claude Desktop") });
    chain("the Pass 1.7 record under check with the builder's runtime in lower case", g, ["chain-runtime", "runtime"], { two: (record) => { record.runtime = record.runtime.toLowerCase(); } });
    // The other vendor's value on one side alone. The cases above that give the record under check the other vendor's model
    // give it on both sides, and the ones with one side wrong alone use a value that no vendor lists. So a rule that, on
    // Pass 1.7, looked one side up among both vendors' lists would pass them all. Only Claude lists the effort medium,
    // so only a Codex build has an effort that is the other vendor's alone.
    chain("the Pass 1.7 record under check with the other vendor's model requested, observed as one of the builder's", g, ["model"], { two: set("model.requested", seatOf(other).model) });
    chain("the Pass 1.7 record under check with the other vendor's model observed, requested as one of the builder's", g, ["model"], { two: set("model.observed", seatOf(other).model) });
    if (build === "codex") {
      chain("the Pass 1.7 record under check with an effort listed only for the other vendor requested, observed as one of the builder's", g, ["effort"], { two: set("effort.requested", "medium") });
      chain("the Pass 1.7 record under check with an effort listed only for the other vendor observed, requested as one of the builder's", g, ["effort"], { two: set("effort.observed", "medium") });
    }
    chain("the Pass 1.7 comment under check with a second json block before its record's", g, ["one-block"], { comments: [bent(g.one), `\`\`\`json\n{}\n\`\`\`\n\n${bent(g.two)}`] });
    chain("the Pass 1.7 record under check written as a schema 1.1 record", g, ["schema"], { two: (record) => { record.schema_version = "1.1"; } });

    // One case for each part of the Pass 1.7 conditions.
    const span = (event, input, output, ...shas) => bent(event, (record) => Object.assign(record, { input_sha: input, output_sha: output, commits: shas }));
    const upper = (...fields) => (record) => {
      for (const field of fields) record[field] = record[field].toUpperCase();
    };
    chain("a Pass 1.7 record checked with <first> and no <vendor>", g, ["chain-arguments"], { vendor: null });
    for (const vendor of ["constructor", "toString"]) {
      chain(`a Pass 1.7 record checked for the vendor ${vendor}, a name every object has`, g, ["chain-arguments"], { vendor });
    }
    chain("an earlier Pass 1.7 comment of a PR with a smaller number", g, ["earlier-records"], { one: (record) => { record.pr -= 1; } });
    chain("an earlier comment with no json block", g, ["earlier-records"], { comments: ["Made-up comment without a record.\n", bent(g.one), bent(g.two)] });
    // Its record cannot be read, so round one's record is missing from the chain as well.
    chain("an earlier Pass 1.7 comment that goes on after its json block", g, ["chain-start", "earlier-records"], { comments: [`${bent(g.one)}\nA line after the block.\n`, bent(g.two)] });
    // Three records, so that a link, an author or a list in the middle is on its own.
    const three = [span(g.one, g.first, g.f1, g.f1), span(g.one, g.f1, g.merge, g.merge), bent(g.two)];
    chain("good Pass 1.7 comments in three records", g, [], { comments: three });
    chain("a third record that starts after a commit no record lists", g, ["chain-link"], { comments: [three[0], three[1], span(g.two, g.f2, g.f3, g.f3)] });
    chain("a second of three records that leaves out its commit", g, ["chain-commits"], { comments: [three[0], span(g.one, g.f1, g.merge), three[2]] });
    chain("one record that ends before the head", g, ["chain-end", "output-sha"], { comments: [bent(g.one)] });
    chain("a round two that starts at round one's end, written in upper case", g, [], { two: upper("input_sha") });
    chain("every commit listed, one of them in upper case", g, [], { two: commits(g.f2.toUpperCase(), g.f3) });
    chain("every commit listed, newest first", g, [], { two: commits(g.f3, g.f2) });
    chain("main's own commit listed beside round one's", g, ["chain-commits"], { one: commits(g.f1, g.merge, g.review.main) });
    // Of two records with the same two SHAs the later counts, whichever of them is right.
    chain("a record that leaves out a commit, corrected by the comment under check", g, [], { comments: [bent(g.one), bent(g.two, commits(g.f2)), bent(g.two)] });
    chain("a right record replaced by one that leaves out a commit", g, ["chain-commits"], { comments: [bent(g.one), bent(g.two), bent(g.two, commits(g.f2))] });
    chain("a record that leaves out a commit, corrected by a comment that writes the same two SHAs in upper case", g, [], {
      comments: [bent(g.one, commits(g.f1)), bent(g.one, upper("input_sha", "output_sha")), bent(g.two)],
    });
    // An author is the whole identity, name and address, and every round's commits are held to it.
    const [authorName, authorAddress] = g.review.identities[build].split(" <");
    chain("a commit under the builder's name with another address", rounds(build, { fixBy: `${authorName} <${authorAddress.replace("noreply", "someone")}` }), ["chain-authors"]);
    chain("a commit under the builder's address with another name", rounds(build, { fixBy: `Someone <${authorAddress}` }), ["chain-authors"]);
    chain("a commit by the other vendor in round one, under the builder's record", rounds(build, { otherFirstFix: true }), ["chain-authors"]);
    chain("a commit under the builder's identity written in lower case", rounds(build, { fixBy: g.review.identities[build].toLowerCase() }), ["chain-authors"]);
    // The chain ends at its last record that can be read, which is the comment under check in every other case.
    // Where that comment's own SHAs or list cannot be read, the chain is the earlier records alone, and they end short of the head.
    chain("a comment under check whose commits is not a list, after a good first record", g, ["chain-end", "schema"], { two: (record) => { record.commits = "none"; } });
    chain("a comment under check without an input_sha, after a good first record", g, ["chain-end", "schema"], { two: (record) => { delete record.input_sha; } });
    chain("a first comment under check whose commits is not a list", g, ["schema"], { comments: [bent(g.one, (record) => { record.commits = "none"; })], head: g.merge });
    // Who wrote a commit and who committed it are two things, and only the first is held to the vendor's authors.
    // In every other made-up commit the two are one identity, so these four are the ones that tell them apart.
    const [mine, theirs] = [g.review.identities[build], g.review.identities[build === "claude" ? "codex" : "claude"]];
    chain("a commit that the builder's vendor wrote and the other vendor committed", rounds(build, { committedBy: theirs }), []);
    chain("a commit that the builder's vendor wrote and someone under another name and address committed", rounds(build, { committedBy: `Someone <${authorAddress.replace("noreply", "someone")}` }), []);
    chain("a commit that the other vendor wrote and the builder's vendor committed", rounds(build, { otherFix: true, committedBy: mine }), ["chain-authors"]);
    chain("a commit that someone under another name and address wrote and the builder's vendor committed", rounds(build, { fixBy: `Someone <${authorAddress.replace("noreply", "someone")}`, committedBy: mine }), ["chain-authors"]);
    // The author is the one the commit holds, not one that a mailmap in the clone gives it.
    chain("a commit by the other vendor that a mailmap gives the builder's identity", rounds(build, { otherFix: true }), ["chain-authors"], { stray: { kind: "mailmap", from: theirs, to: mine } });
    chain("the builder's commits, which a mailmap gives the other vendor's identity", g, [], { stray: { kind: "mailmap", from: mine, to: theirs } });
    chain("a Pass 1.7 record checked for the builder's vendor with a capital letter", g, ["chain-arguments"], { vendor: build === "claude" ? "Claude" : "Codex" });
    // Three records again: every earlier comment is checked, and every record that stands, not only the first or the last.
    const also = (text, change) => text.replace(/```json\n([^]*?)\n```\n$/, (_, block) => {
      const record = JSON.parse(block);
      change(record);
      return `\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n`;
    });
    const nextPr = (record) => { record.pr += 1; };
    const otherLogin = set("posted_by", OTHER_LOGIN);
    chain("the first of two earlier comments of another PR", g, ["earlier-records"], { comments: [also(three[0], nextPr), three[1], three[2]] });
    chain("the second of two earlier comments of another PR", g, ["earlier-records"], { comments: [three[0], also(three[1], nextPr), three[2]] });
    chain("the first of two earlier records with posted_by another login", g, ["earlier-records"], { comments: [also(three[0], otherLogin), three[1], three[2]] });
    chain("the second of two earlier records with posted_by another login", g, ["earlier-records"], { comments: [three[0], also(three[1], otherLogin), three[2]] });
    // A later record replaces an earlier one only where both of its SHAs are the same.
    chain("a record with posted_by another login, and a later one that ends where it ends and starts elsewhere", g, ["chain-link", "earlier-records"], {
      comments: [bent(g.one, otherLogin), span(g.one, g.f1, g.merge, g.merge), bent(g.two)],
    });
    chain("a record with posted_by another login, and a later one that starts where it starts and ends elsewhere", g, ["chain-link", "earlier-records"], {
      comments: [bent(g.one, otherLogin), span(g.one, g.first, g.f1, g.f1), bent(g.two)],
    });
    // Any place. Four records, one for each commit, and one record of all four commits: a rule
    // that reads the records, the links between them, the earlier comments, or the commits of one
    // record finds the bad one wherever it stands. Each case below has one bad item and no other.
    const places = ["first", "second", "third", "last"];
    const quarters = (graph) => [
      span(graph.one, graph.first, graph.f1, graph.f1),
      span(graph.one, graph.f1, graph.merge, graph.merge),
      span(graph.two, graph.merge, graph.f2, graph.f2),
      span(graph.two, graph.f2, graph.f3, graph.f3),
    ];
    const whole = (graph, ...shas) => [span(graph.two, graph.first, graph.f3, ...shas)];
    const four = quarters(g);
    const put = (list, index, item) => list.map((one, at) => (at === index ? item : one));
    const otherSeat = (record) => Object.assign(record, { runtime: seatOf(other).runtime, model: seen(seatOf(other).model), effort: seen(seatOf(other).effort) });
    chain("good Pass 1.7 comments in four records", g, [], { comments: four });
    chain("good Pass 1.7 comments in one record of four commits", g, [], { comments: whole(g, g.f1, g.merge, g.f2, g.f3) });
    for (const [index, place] of places.entries()) {
      // chain-runtime and chain-commits, on each of the four records alone.
      chain(`four records, the ${place} under the other vendor's runtime, model and effort`, g, ["chain-runtime"], { comments: put(four, index, also(four[index], otherSeat)) });
      chain(`four records, the ${place} without its commit`, g, ["chain-commits"], { comments: put(four, index, also(four[index], commits())) });
      chain(`four records, the ${place} listing main's own commit beside its own`, g, ["chain-commits"], {
        comments: put(four, index, also(four[index], (record) => { record.commits.push(g.review.main); })),
      });
    }
    // chain-authors, on a commit of each record alone, and on each place among one record's commits.
    // Git prints a range newest first, so the last fix is the first commit a rule reads there.
    for (const [place, option, read] of [["first", "otherFirstFix", "last"], ["third", "otherMiddleFix", "in the middle"], ["last", "otherFix", "first"]]) {
      const graph = rounds(build, { [option]: true });
      chain(`four records, a commit by the other vendor under the ${place}`, graph, ["chain-authors"], { comments: quarters(graph) });
      chain(`one record of four commits, a commit by the other vendor ${read} of those Git prints`, graph, ["chain-authors"], {
        comments: whole(graph, graph.f1, graph.merge, graph.f2, graph.f3),
      });
    }
    // The fourth place: the merge of `main`, made by the other vendor. It is the one commit of the second of
    // the four records, and the third of the four that Git prints for one record.
    const merged = rounds(build, { otherMerge: true });
    chain("four records, the merge of main by the other vendor under the second", merged, ["chain-authors"], { comments: quarters(merged) });
    chain("one record of four commits, the merge of main by the other vendor third of those Git prints", merged, ["chain-authors"], {
      comments: whole(merged, merged.f1, merged.merge, merged.f2, merged.f3),
    });
    // Any place again, where the list has three items: three records of one commit each, which end one commit
    // before the others do, and one record of those three commits. A rule that held every place among four and
    // skipped one among three would pass every case above. Git prints the second fix first of the three.
    const thirds = (graph) => [
      span(graph.one, graph.first, graph.f1, graph.f1),
      span(graph.one, graph.f1, graph.merge, graph.merge),
      span(graph.two, graph.merge, graph.f2, graph.f2),
    ];
    const three3 = thirds(g);
    chain("good Pass 1.7 comments in three records of one commit each", g, [], { comments: three3, head: g.f2 });
    chain("good Pass 1.7 comments in one record of three commits", g, [], { comments: [span(g.two, g.first, g.f2, g.f1, g.merge, g.f2)], head: g.f2 });
    for (const [index, [place, option, read]] of [["first", "otherFirstFix", "last"], ["second", "otherMerge", "second"], ["last", "otherMiddleFix", "first"]].entries()) {
      chain(`three records, the ${place} under the other vendor's runtime, model and effort`, g, ["chain-runtime"], { comments: put(three3, index, also(three3[index], otherSeat)), head: g.f2 });
      chain(`three records, the ${place} without its commit`, g, ["chain-commits"], { comments: put(three3, index, also(three3[index], commits())), head: g.f2 });
      const graph = rounds(build, { [option]: true });
      chain(`three records, a commit by the other vendor under the ${place}`, graph, ["chain-authors"], { comments: thirds(graph), head: graph.f2 });
      chain(`one record of three commits, a commit by the other vendor ${read} of those Git prints`, graph, ["chain-authors"], {
        comments: [span(graph.two, graph.first, graph.f2, graph.f1, graph.merge, graph.f2)], head: graph.f2,
      });
    }
    // chain-commits within one record, at every place of the three lists it reads there: the commits the record
    // owes, the ones it lists and does not owe, and the ones it lists more than once. For a record that owes
    // one, two, three and four commits: each owed commit left out alone, main's own commit listed at each
    // place, and the record's first commit listed again at each later place. A rule that skipped one place
    // where a list has exactly that many items would pass the cases after these, which are for four alone.
    const line = [g.f1, g.merge, g.f2, g.f3];
    for (const count of [1, 2, 3, 4]) {
      const mine = line.slice(0, count);
      const record = (...shas) => ({ comments: [span(g.two, g.first, mine.at(-1), ...shas)], head: mine.at(-1) });
      const withOne = (sha, at) => record(...mine.slice(0, at), sha, ...mine.slice(at));
      if (count === 1) chain("good Pass 1.7 comments in one record of one commit", g, [], record(...mine));
      for (let at = 0; at < count; at += 1) chain(`one record of ${count}, without its commit ${at + 1}`, g, ["chain-commits"], record(...mine.filter((_, index) => index !== at)));
      for (let at = 0; at <= count; at += 1) chain(`one record of ${count}, main's own commit listed at place ${at + 1}`, g, ["chain-commits"], withOne(g.review.main, at));
      for (let at = 1; at <= count; at += 1) chain(`one record of ${count}, its first commit listed again at place ${at + 1}`, g, ["chain-commits"], withOne(g.f1, at));
    }
    // And a record that owes none: its two SHAs are one commit, and it lists main's own. Every case above owes a commit
    // or lists two, so a rule that passed over a commit that is not owed, where the record owes none or lists one
    // alone, would pass them all.
    chain("one record that owes no commit and lists main's own", g, ["chain-commits"], { comments: [span(g.one, g.first, g.first, g.review.main)], head: g.first });
    // The same for four commits, by the place of the commit among those Git prints, and main's own commit first, in the middle and last.
    const owed = [["f3", "first"], ["f2", "second"], ["merge", "third"], ["f1", "last"]];
    for (const [name, place] of owed) {
      chain(`one record of four commits that leaves out the ${place} of those Git prints`, g, ["chain-commits"], {
        comments: whole(g, ...[g.f1, g.merge, g.f2, g.f3].filter((sha) => sha !== g[name])),
      });
    }
    for (const [place, index] of [["first", 0], ["in the middle", 2], ["last", 4]]) {
      const listed = [g.f1, g.merge, g.f2, g.f3];
      listed.splice(index, 0, g.review.main);
      chain(`one record of four commits that also lists main's own commit, ${place}`, g, ["chain-commits"], { comments: whole(g, ...listed) });
    }
    // chain-link: of the three links between four records, each broken alone. The record after the break starts one commit early.
    const linked = [
      ["first", [span(g.one, g.first, g.merge, g.f1, g.merge), span(g.one, g.f1, g.f2, g.merge, g.f2), span(g.two, g.f2, g.f3, g.f3), span(g.two, g.f3, g.later, g.later)]],
      ["second", [span(g.one, g.first, g.f1, g.f1), span(g.one, g.f1, g.f2, g.merge, g.f2), span(g.two, g.merge, g.f3, g.f2, g.f3), span(g.two, g.f3, g.later, g.later)]],
      ["last", [span(g.one, g.first, g.f1, g.f1), span(g.one, g.f1, g.merge, g.merge), span(g.two, g.merge, g.f3, g.f2, g.f3), span(g.two, g.f2, g.later, g.f3, g.later)]],
    ];
    chain("good Pass 1.7 comments in four records that end one commit later", g, [], {
      comments: [four[0], four[1], span(g.two, g.merge, g.f3, g.f2, g.f3), span(g.two, g.f3, g.later, g.later)], head: g.later,
    });
    for (const [place, comments] of linked) chain(`four records, the ${place} link broken alone`, g, ["chain-link"], { comments, head: g.later });
    // earlier-records: of three earlier comments, each alone of another PR, and each alone with posted_by another login.
    for (const [index, place] of places.slice(0, 3).entries()) {
      const name = index === 2 ? "last" : place;
      chain(`the ${name} of three earlier comments of another PR`, g, ["earlier-records"], { comments: put(four, index, also(four[index], nextPr)) });
      chain(`the ${name} of three earlier records with posted_by another login`, g, ["earlier-records"], { comments: put(four, index, also(four[index], otherLogin)) });
    }
    // A record is replaced by any later comment with its two SHAs, not only by the next one or by the last.
    chain("a record that leaves out its commit, corrected two comments later by the comment under check", g, [], {
      comments: [span(g.one, g.f1, g.merge), four[0], four[1]], head: g.merge,
    });
    chain("a record that leaves out its commit, corrected three comments later by the comment under check", g, [], {
      comments: [also(four[3], commits()), four[0], four[1], four[2], four[3]],
    });
    chain("a record that leaves out its commit, corrected two comments later by a comment that is not the last", g, [], {
      comments: [also(four[1], commits()), four[0], four[1], four[2], four[3]],
    });
    // Only Claude has a second runtime.
    if (build === "claude") chain("Pass 1.7 records in Cowork, the vendor's other runtime", g, [], { one: set("runtime", "Cowork"), two: set("runtime", "Cowork") });
    // `main` in these reviews is Claude's, so a Codex build that counts main's commit also meets an author that is not its own.
    chain("an origin/main that was not fetched since main was merged in", g, other === "claude" ? ["chain-authors", "chain-commits"] : ["chain-commits"], { main: g.stale });
    chain("no origin/main at all", g, ["chain-commits"], { main: null });
    // Where `refs/remotes/origin/main` is missing, Git reads that name as any of the first five
    // of these refs, and the sixth is listed under it. Each is at the head here, so a validator
    // that took it for `origin/main` would see no commit to list.
    const standIns = [
      ...["refs/heads/", "refs/tags/", "refs/", "refs/remotes/"].map((folder) => `${folder}refs/remotes/origin/main`),
      "refs/remotes/refs/remotes/origin/main/HEAD",
      "refs/remotes/origin/main/sub",
    ];
    for (const name of standIns) {
      chain(`no origin/main, the ref ${name} at the head, and records that list nothing`, g, ["chain-commits"], {
        one: commits(), two: commits(), main: null, stray: { kind: "ref", name, sha: g.f3 },
      });
    }
    chain("an origin/main that is a symbolic ref to a local branch at the head, and records that list nothing", g, ["chain-commits"], {
      one: commits(), two: commits(), main: null, stray: { kind: "symref", sha: g.f3 },
    });
    // What makes a clone's Git print fewer commits than the branch holds. Each record here lists
    // exactly what that Git would print, so only a validator that sees past it refuses the record.
    chain("a local branch named origin/main at the head, and records that list nothing", g, ["chain-commits"], {
      one: commits(), two: commits(), stray: { kind: "branch", sha: g.f3 },
    });
    chain("a tag named origin/main at the head, and records that list nothing", g, ["chain-commits"], {
      one: commits(), two: commits(), stray: { kind: "tag", sha: g.f3 },
    });
    chain("a replacement object that hides a commit, which the record leaves out", g, ["chain-commits"], {
      two: commits(g.f3), stray: { kind: "replace", sha: g.f3, parent: g.merge },
    });
    chain("a grafts file that hides a commit, which the record leaves out", g, ["chain-commits"], {
      two: commits(g.f3), stray: { kind: "grafts", sha: g.f3, parent: g.merge },
    });
    chain("a shallow clone that lacks a merged commit, which the record leaves out", g, ["chain-commits"], {
      one: commits(g.merge), stray: { kind: "shallow", sha: g.merge },
    });
    // The same two files outside the repository, where an environment variable names them.
    for (const [what, file] of [["is plain", "edge"], ["ends with a space", "edge "], ["ends with a tab", "edge\t"], ["ends with a line break", "edge\n"], ["starts with a space", " edge"]]) {
      chain(`a grafts file that GIT_GRAFT_FILE names, whose name ${what}, hiding a commit that the record leaves out`, g, ["chain-commits"], {
        two: commits(g.f3), stray: { kind: "grafts", sha: g.f3, parent: g.merge, file },
      });
    }
    chain("a shallow mark in a file that GIT_SHALLOW_FILE names, cutting off a merged commit that the record leaves out", g, ["chain-commits"], {
      one: commits(g.merge), stray: { kind: "shallow", sha: g.merge, file: "cut" },
    });
    // A clone with a promisor remote fetches a commit it lacks, unless it is told not to. The
    // remote here is a folder that does not exist, and Git's own trace counts the fetches it starts.
    const noFetch = () => {
      const { calls, fetches } = repo.traced();
      if (calls === 0) return ["Git traced no call, so its fetches were not counted"];
      return fetches === 0 ? [] : [`Git started ${fetches} fetches`];
    };
    const absent = "a".repeat(40);
    chain("a head that a clone with a promisor remote lacks, with no fetch started", g, ["chain-commits"], {
      two: (record) => { record.output_sha = absent; }, head: absent, stray: { kind: "promisor" }, after: noFetch,
    });
    chain("good Pass 1.7 comments in a clone with a promisor remote, with no fetch started", g, [], { stray: { kind: "promisor" }, after: noFetch });
    // A commit-graph file holds each commit's parents a second time, and Git reads them there
    // first, but for a commit it is given by name. So the file here gives another parent to a
    // commit in the middle of one record's range, and the merge commit before it is hidden.
    const graph = { kind: "graph", sha: g.f2, parent: g.f1 };
    chain("a commit-graph file that hides a commit, which the record leaves out", g, ["chain-commits"], { comments: [span(g.one, g.first, g.f3, g.f1, g.f2, g.f3)], stray: graph });
    chain("good Pass 1.7 comments in a clone whose commit-graph file hides a commit", g, [], { stray: graph });
    // The validator asks the clone it sits in, whatever the caller's environment names. The second
    // repository holds the same commits. Its `origin/main` is at the head, and its store says that
    // the first one's `origin/main` commit has the head as one more parent, so a Git that reads
    // either its refs or its objects finds that nothing is owed.
    const second = (set) => ({ kind: "names", set, main: g.f3, forged: { sha: g.review.main, parent: g.f3 } });
    const SECOND = { GIT_DIR: "<second>", GIT_COMMON_DIR: "<second>", GIT_OBJECT_DIRECTORY: "<second>/objects" };
    for (const set of [...Object.entries(SECOND).map(([name, value]) => ({ [name]: value })), SECOND]) {
      const names = Object.keys(set).join(", ");
      chain(`${names} naming a second repository where nothing is owed, and records that list nothing`, g, ["chain-commits"], { one: commits(), two: commits(), stray: second(set) });
      chain(`${names} naming a second repository where nothing is owed, and good records`, g, [], { stray: second(set) });
    }
    chain("a head that the clone lacks, in a store that GIT_ALTERNATE_OBJECT_DIRECTORIES names", g, ["chain-commits"], {
      stray: { kind: "names", set: { GIT_ALTERNATE_OBJECT_DIRECTORIES: "<second>/objects" }, lacks: g.f3 },
    });
    // Two names that Git reads and does not list among those that say where a repository is. The first says where
    // the refs are: the second repository's `origin/main` is at the head, so a Git that reads its refs finds that
    // nothing is owed. The second makes Git read a commit-graph file whatever its configuration says.
    const refsOf = (path) => ({ kind: "names", set: { GIT_REFERENCE_BACKEND: `files://${path}` }, main: g.f3 });
    chain("GIT_REFERENCE_BACKEND naming a second repository's refs, where nothing is owed, and records that list nothing", g, ["chain-commits"], { one: commits(), two: commits(), stray: refsOf("<second>") });
    chain("GIT_REFERENCE_BACKEND naming a second repository's refs, where nothing is owed, and good records", g, [], { stray: refsOf("<second>") });
    chain("GIT_REFERENCE_BACKEND naming a store of refs that does not exist, and good records", g, [], { stray: refsOf("<second>/absent/path") });
    const graphRead = { ...graph, set: { GIT_TEST_COMMIT_GRAPH: "1" } };
    chain("GIT_TEST_COMMIT_GRAPH set, and a commit-graph file that hides a commit, which the record leaves out", g, ["chain-commits"], { comments: [span(g.one, g.first, g.f3, g.f1, g.f2, g.f3)], stray: graphRead });
    chain("good Pass 1.7 comments with GIT_TEST_COMMIT_GRAPH set, in a clone whose commit-graph file hides a commit", g, [], { stray: graphRead });
    // A name is kept out unless the validator names it: two that no Git knows, one of them in small letters, do not
    // reach the Git that is started, and neither does anything else of the caller's but what is let through.
    chain("two made-up names that start with GIT_ and git_, which do not reach Git, and good records", g, [], {
      stray: { kind: "names", set: { GIT_KEEL_MADE_UP_NAME: "1", git_keel_made_up_name: "1" } },
      inProcess: true,
      after: () => {
        const [got, wanted] = [repo.reached(), [...GIT_NAMES_SET, ...GIT_NAMES_LET_THROUGH.filter((name) => name in repo.env)].sort()];
        return same(got, wanted) ? [] : [`Git was given ${got.join(", ") || "no name that starts with GIT_"}, not ${wanted.join(", ")}`];
      },
    });
    // No name that Git lists as one that says where a repository is, or how it is configured, reaches the Git that is started.
    for (const name of GIT_LOCAL_NAMES) {
      chain(`${name} naming a path that does not exist, and good records`, g, [], { stray: { kind: "names", set: { [name]: "<second>/absent/path" } } });
    }
    chain("GIT_CONFIG_COUNT with a numbered key and value that turn the commit-graph on, and a commit-graph file that hides a commit, which the record leaves out", g, ["chain-commits"], {
      comments: [span(g.one, g.first, g.f3, g.f1, g.f2, g.f3)], stray: { ...graph, set: { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.commitGraph", GIT_CONFIG_VALUE_0: "true" } },
    });
    chain("good Pass 1.7 comments beside a shallow mark in a file that GIT_SHALLOW_FILE names", g, [], { stray: { kind: "shallow", sha: g.merge, file: "cut" } });
    // A folder that holds no repository of its own is not answered by the one around it: here a
    // clone of the second repository, whose `origin/main` is first at the head and then where the
    // first repository has it.
    chain("a folder with no repository of its own, inside another clone where nothing is owed, and records that list nothing", g, ["chain-commits"], {
      one: commits(), two: commits(), at: "elsewhere/inside", stray: { kind: "names", main: g.f3 },
    });
    chain("a folder with no repository of its own, inside another clone, and good records", g, ["chain-commits"], { at: "elsewhere/inside", stray: { kind: "names", main: g.review.main } });
    // A linked worktree is asked as a clone is: its `.git` names the repository by way of a folder inside it.
    chain("good Pass 1.7 comments in a linked worktree", g, [], { at: "worktree" });
    chain("a commit left out of the last round, in a linked worktree", g, ["chain-commits"], { at: "worktree", two: commits(g.f2) });
    // The author is the one the commit holds, in its own letters: not what an encoding without one of them makes of it.
    const wide = `\uFF23${g.review.identities[build].slice(1)}`;
    chain("a commit by an author whose name starts with a full-width letter, in a clone that writes its log in ASCII", rounds(build, { fixBy: wide }), ["chain-authors"], {
      stray: { kind: "encoding", value: "ASCII//TRANSLIT" },
    });
    // A Git call that fails never reads as an answer: each of the three calls, failing alone. The
    // records of the last list nothing, so that a log taken for an empty one would pass them.
    chain("a Git that does not say whether the clone is shallow", g, ["chain-commits"], { fails: "rev-parse" });
    chain("a Git that cannot list the refs", g, ["chain-commits"], { fails: "for-each-ref" });
    chain("a Git that cannot list the commits, and records that list nothing", g, ["chain-commits"], { one: commits(), two: commits(), fails: "log" });
    // Records that overlap, a commit listed twice with another between, a first record that ends at <first>, and a SHA that is not full.
    chain("a second record that starts where the first started and ends past it", g, ["chain-link"], {
      comments: [span(g.one, g.first, g.f1, g.f1), span(g.one, g.first, g.merge, ...g.one.record.commits), bent(g.two)],
    });
    chain("every commit listed, and one of them twice with another between", g, ["chain-commits"], { two: commits(g.f3, g.f2, g.f3) });
    chain("a first record that starts past <first> and ends at it, with no commits", g, ["chain-start"], { comments: [span(g.one, g.f1, g.first), bent(g.one), bent(g.two)] });
    chain("the Pass 1.7 record under check with an input_sha of seven digits", g, ["chain-commits", "chain-link", "schema"], { two: (record) => { record.input_sha = record.input_sha.slice(0, 7); } });
  }
  return cases;
}

/**
 * What the command can be given: each misuse, which it refuses with its usage line before it
 * checks anything, and each form it takes, with what it reads from it. `argv` builds the
 * arguments around a comment file and an earlier comment's file.
 */
export function argumentCases(cases) {
  const { input } = cases[0];
  const chained = cases.find((item) => item.input.first !== undefined && item.input.vendor !== undefined && item.input.earlier.length > 0).input;
  const plain = (file) => [file, String(input.pr), input.pass, input.head];
  const rework = (file, earlier) => [file, String(chained.pr), chained.pass, chained.head, chained.first, chained.vendor, earlier];
  const at = (argv, place, value) => argv.map((item, index) => (index === place ? value : item));
  const digits = (sha, count) => sha.slice(0, count).padEnd(count, "0");
  const misuse = (what, argv) => ({ what, argv, taken: null });
  const taken = (what, argv, read) => ({ what, argv, taken: read });
  return [
    misuse("no argument", () => []),
    misuse("three arguments", (file) => plain(file).slice(0, 3)),
    misuse("a PR that is not a number", (file) => at(plain(file), 1, "one")),
    misuse("the PR number 0", (file) => at(plain(file), 1, "0")),
    misuse("a PR number with a zero before it", (file) => at(plain(file), 1, `0${input.pr}`)),
    misuse("a PR number with a letter after it", (file) => at(plain(file), 1, `${input.pr}a`)),
    misuse("a PR number with a fraction", (file) => at(plain(file), 1, `${input.pr}.0`)),
    misuse("a shortened head", (file) => at(plain(file), 3, digits(input.head, 7))),
    misuse("a head of 39 digits", (file) => at(plain(file), 3, digits(input.head, 39))),
    misuse("a head of 41 digits", (file) => at(plain(file), 3, digits(input.head, 41))),
    misuse("a head with a letter that is no hex digit", (file) => at(plain(file), 3, `g${input.head.slice(1)}`)),
    misuse("<first> and <vendor> on a pass that is not 1.7", (file) => [...plain(file), input.head, "claude"]),
    misuse("a shortened <first>", (file, earlier) => at(rework(file, earlier), 4, digits(chained.first, 7))),
    misuse("a <first> of 39 digits", (file, earlier) => at(rework(file, earlier), 4, digits(chained.first, 39))),
    misuse("a <first> of 41 digits", (file, earlier) => at(rework(file, earlier), 4, digits(chained.first, 41))),
    taken("a comment file, a PR, a pass and a head", plain, (file) => ({ file, pr: input.pr, pass: input.pass, head: input.head, earlier: [] })),
    taken("a head in upper case", (file) => at(plain(file), 3, input.head.toUpperCase()), (file) => ({ file, pr: input.pr, pass: input.pass, head: input.head.toUpperCase(), earlier: [] })),
    taken("a Pass 1.7 record with <first>, <vendor> and an earlier comment file", rework, (file, earlier) => ({
      file, pr: chained.pr, pass: chained.pass, head: chained.head, first: chained.first, vendor: chained.vendor, earlier: [earlier],
    })),
    taken("a Pass 1.7 record with two earlier comment files", (file, earlier) => [...rework(file, earlier), earlier], (file, earlier) => ({
      file, pr: chained.pr, pass: chained.pass, head: chained.head, first: chained.first, vendor: chained.vendor, earlier: [earlier, earlier],
    })),
    taken("a Pass 1.7 record with <first> and no <vendor>", (file, earlier) => rework(file, earlier).slice(0, 5), (file) => ({
      file, pr: chained.pr, pass: chained.pass, head: chained.head, first: chained.first, earlier: [],
    })),
    taken("a Pass 1.7 record with a <first> in upper case", (file, earlier) => at(rework(file, earlier), 4, chained.first.toUpperCase()), (file, earlier) => ({
      file, pr: chained.pr, pass: chained.pass, head: chained.head, first: chained.first.toUpperCase(), vendor: chained.vendor, earlier: [earlier],
    })),
  ];
}

/**
 * One value that another field of a record, or the pass it is checked as, can have: `holds` says
 * whether a check's record has it. A rule about one field has to hold whichever of these is so.
 */
const observed = (field, reported) => (ctx) => (reported ? typeof ctx.record?.[field]?.observed === "string" : ctx.record?.[field]?.observed === null);
export function otherValues(config) {
  return [
    ["the model is not reported", observed("model", false)],
    ["the model is reported", observed("model", true)],
    ["the effort is not reported", observed("effort", false)],
    ["the effort is reported", observed("effort", true)],
    ...[null, "AGENTS.md", "PM"].map((value) => [`route.recommended_by is ${value ?? "null"}`, (ctx) => ctx.record?.route?.recommended_by === value]),
    ...[null, "Beni"].map((value) => [`route.confirmed_by is ${value ?? "null"}`, (ctx) => ctx.record?.route?.confirmed_by === value]),
    ["the record has no findings", (ctx) => ctx.record?.findings?.length === 0],
    ["the record has findings", (ctx) => ctx.record?.findings?.length > 0],
    ["the record has a next_route", (ctx) => Boolean(ctx.record) && ctx.record.next_route !== undefined],
    ["the record has no next_route", (ctx) => Boolean(ctx.record) && ctx.record.next_route === undefined],
    ["the record has a coverage", (ctx) => Boolean(ctx.record) && ctx.record.coverage !== undefined],
    ["the record has no coverage", (ctx) => Boolean(ctx.record) && ctx.record.coverage === undefined],
    ["the record is marked reread", (ctx) => ctx.record?.reread === true],
    ["the record is not marked reread", (ctx) => Boolean(ctx.record) && ctx.record.reread !== true],
    ...Object.values(config.vendors).flatMap(({ runtimes }) => runtimes).map((runtime) => [`the runtime is ${runtime}`, (ctx) => ctx.record?.runtime === runtime]),
    ...config.passes.map(({ id }) => [`the pass given is ${id}`, (ctx) => ctx.args.pass === id]),
  ];
}

/**
 * Why a condition cannot be broken where one of those values holds, or null. Such a pair proves
 * nothing either way, so the mutants run does not count it as killed; it does check that no case
 * moves under it, which would show the reason here to be wrong.
 */
function cannotApply(config, id, value) {
  const passes = (keep) => config.passes.filter(keep).map((pass) => `the pass given is ${pass.id}`);
  const runtimes = Object.values(config.vendors).flatMap((vendor) => vendor.runtimes).map((runtime) => `the runtime is ${runtime}`);
  const rules = [
    [["brief-findings", "brief-verdict", "brief-fields"], passes((pass) => !BRIEFS.includes(pass.id)), "a brief's rule is asked on Pass 0 and Pass 1.5 only"],
    [["coverage"], passes((pass) => !pass.coverage), "coverage is asked only on a pass that .elenchus.json marks for it"],
    [["no-commits", "same-sha"], passes((pass) => pass.seat_kind !== "read-only" && pass.seat_kind !== "none"), "the rule is asked only on a pass that does not write"],
    [["pass-configured"], passes(() => true), "the rule is broken only by a pass that .elenchus.json does not have"],
    [["brief-findings", "finding-ids"], ["the record has no findings"], "a record with no findings breaks neither rule"],
    [["next-route"], ["the record has no next_route"], "a record with no next_route does not break the rule"],
    [["runtime"], runtimes, "the rule is broken only by a runtime that .elenchus.json does not list"],
    [["recommended-by"], [null, "AGENTS.md", "PM"].map((name) => `route.recommended_by is ${name ?? "null"}`), "the rule is broken only by another value than these three"],
    [["confirmed-by"], [null, "Beni"].map((name) => `route.confirmed_by is ${name ?? "null"}`), "the rule is broken only by another value than these two"],
  ];
  return rules.find(([conditions, values]) => conditions.includes(id) && values.includes(value))?.[2] ?? null;
}

/**
 * Every pair of a condition that needs no Git with one value of another field: the validator's
 * conditions with that one skipped wherever the value holds. Each is { condition, value, name,
 * using, cannot }, and a case has to move under each whose `cannot` is null.
 */
export function pairs(config, all = CONDITIONS) {
  const noGit = all.filter(({ id }) => !id.startsWith("chain-") && id !== "earlier-records");
  return noGit.flatMap((condition) => otherValues(config).map(([value, holds]) => ({
    condition: condition.id,
    value,
    name: `${condition.id} skipped where ${value}`,
    using: all.map((one) => (one === condition ? { ...one, when: (ctx) => one.when(ctx) && !holds(ctx) } : one)),
    cannot: cannotApply(config, condition.id, value),
  })));
}

/**
 * What a result says in `ok` beside its reasons, as text for each thing wrong. The command prints
 * `ok` and exits 0 by that field alone, so it has to be true where no reason is named and nowhere else.
 */
const okBesideReasons = (result) => (result.ok === (result.reasons.length === 0) ? [] : [`ok is ${JSON.stringify(result.ok)} beside ${result.reasons.length} reasons`]);

/**
 * Run the validator's cases under a list of conditions, and compare each with the reasons it has
 * to name. Every result's `ok` is held to its reasons, for the comments judged again as well.
 */
export function judgeValidator(cases, using, validator = shipped, only = () => true, { untilFirst = false } = {}) {
  // Another validator's conditions are its own: the shipped ones would run the shipped code.
  using ??= validator.CONDITIONS;
  const judge = ({ label, expect, run, after }) => {
    const wanted = unique(expect);
    const expected = wanted.length ? `refused for ${wanted.join(", ")}` : "accepted";
    try {
      const result = run(using, validator);
      const got = unique(result.reasons.map(({ id }) => id));
      const also = [...(after ? after() : []), ...okBesideReasons(result)];
      return {
        ok: same(got, wanted) && also.length === 0,
        label: `validator: ${label}`,
        expected,
        got: [got.length ? `refused for ${got.join(", ")}` : "accepted", ...also].join("; "),
        output: result.reasons.map(({ id, message }) => `refused ${id}: ${message}`).join("\n"),
      };
    } catch (error) {
      // `threw` marks a line that differs only because the run threw: no answer, so no kill of a mutant (replay.mjs).
      return { ok: false, label: `validator: ${label}`, expected, got: `error: ${error.message}`, output: "", threw: true };
    }
  };
  // `only` picks the cases to run. The lines after them are about all the cases, whichever run.
  // With `untilFirst` the run stops at the first case that differs, which is all a mutant needs:
  // the plain replay never asks for it.
  const lines = [];
  for (const item of cases.filter(only)) {
    lines.push(judge(item));
    if (untilFirst && !lines.at(-1).ok && !lines.at(-1).threw) return lines;
  }
  // Each comment that needs no Git, judged again with one other field moved to another good value. They are counted as
  // each is judged: the line prints that count, and it differs where the count is not the number of comments to judge.
  const crossed = cases.filter(only).flatMap((item) => item.cross?.() ?? []);
  for (const { name } of cases.filter(only).some((item) => item.cross) ? GOOD_VALUES : []) {
    const moved = crossed.filter(({ value }) => value === name);
    const wrong = [];
    let thrown = 0;
    let judged = 0;
    for (const { label, expect, run } of moved) {
      const wanted = unique(expect);
      let got;
      let said = [];
      try {
        const result = run(using, validator);
        got = unique(result.reasons.map(({ id }) => id));
        said = okBesideReasons(result);
      } catch (error) {
        thrown += 1;
        wrong.push(`${label}: error: ${error.message}`);
        continue;
      } finally {
        // Once for each comment, whether its run returned or threw.
        judged += 1;
      }
      if (!same(got, wanted)) wrong.push(`${label}: ${got.length ? `refused for ${got.join(", ")}` : "accepted"}, not ${wanted.length ? `refused for ${wanted.join(", ")}` : "accepted"}`);
      for (const text of said) wrong.push(`${label}: ${text}`);
    }
    if (judged !== moved.length) wrong.push(`${judged} of the ${moved.length} comments that take this value were judged`);
    lines.push({
      ok: moved.length > 0 && wrong.length === 0,
      label: `validator: the comments that need no Git, each judged again with ${name}, where that moves a field its own case leaves alone`,
      expected: `${judged} comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason`,
      got: moved.length ? `${wrong.length} differ` : "no comment takes this value",
      output: wrong.join("\n"),
      // Marked only where every comment that differs does so because the run threw.
      ...(thrown > 0 && thrown === wrong.length ? { threw: true } : {}),
      judgedAgain: judged,
    });
  }
  for (const { what, argv, taken } of argumentCases(cases)) {
    const label = `validator: the command given ${what}`;
    const expected = taken ? "takes the arguments as they are" : "refuses the arguments";
    try {
      const read = validator.readArguments(argv("comment.md", "earlier.md"));
      const refused = typeof read.problem === "string";
      const same = !taken || JSON.stringify(read) === JSON.stringify(taken("comment.md", "earlier.md"));
      lines.push({
        ok: refused === !taken && same,
        label,
        expected,
        got: refused ? `refuses them${read.problem ? `: ${read.problem}` : ""}` : `takes them as ${JSON.stringify(read)}`,
        output: "",
      });
    } catch (error) {
      lines.push({ ok: false, label, expected, got: `error: ${error.message}`, output: "", threw: true });
    }
  }
  const named = new Set(cases.flatMap(({ expect }) => expect));
  for (const { id } of CONDITIONS) {
    lines.push({
      ok: named.has(id),
      label: `validator: condition ${id} has a bad comment that names it`,
      expected: "at least one",
      got: named.has(id) ? "" : "none",
      output: "",
    });
  }
  return lines;
}

/** The fault AC6 plants: a validator that also counts the commits of a replaced record. */
export const PLANTED = conditions({ listed: (entry) => [...entry.record.commits, ...entry.replaced.flatMap((other) => other.record.commits)] });

/**
 * Every sequence of up to three Pass 1.7 records over the commits from the first Pass 1's head to
 * the head under review, each from any of them to any other, listing all it owes or all but one.
 * For each sequence the validator accepts, what stands is worked out here, apart from the
 * validator: of two records with the same two SHAs, the later. Returns how many sequences were
 * tried, how many passed, and the passing ones that leave a commit in no record that stands.
 */
export function sequences(config, repo, build, using = CONDITIONS) {
  const g = rounds(build);
  const { review } = g;
  repo.add(review);
  repo.setStray(null);
  repo.setMain(review.main);
  const reachable = review.ancestors(g.f3);
  const since = review.ancestors(g.first);
  const nodes = review.order.filter((sha) => sha === g.first || (reachable.has(sha) && !since.has(sha) && !review.ancestors(review.main).has(sha)));
  const owedByAll = review.owed(g.first, g.f3);
  const shapes = [];
  for (const from of nodes) {
    for (const to of nodes) {
      if (from === to) continue;
      const owed = review.owed(from, to);
      for (const commits of [owed, ...owed.map((left) => owed.filter((sha) => sha !== left))]) {
        const record = { ...structuredClone(g.one.record), input_sha: from, output_sha: to, commits };
        shapes.push({ from, to, commits, text: commentBody(REWORK, record) });
      }
    }
  }
  const result = { nodes: nodes.length, shapes: shapes.length, tried: 0, passed: 0, leftOut: [] };
  const attempt = (sequence) => {
    const verdict = validate(
      {
        text: sequence.at(-1).text,
        pr: review.pr,
        pass: REWORK,
        head: g.f3,
        first: g.first,
        vendor: build,
        earlier: sequence.slice(0, -1).map(({ text }, index) => ({ name: `comment ${index + 1}`, text })),
      },
      { config, git: repo.git, conditions: using },
    );
    // Counted here, once the validator has answered: a sequence that it was not asked about is not one that was tried.
    result.tried += 1;
    if (!verdict.ok) return;
    result.passed += 1;
    const standing = sequence.filter((entry, index) => !sequence.slice(index + 1).some((later) => later.from === entry.from && later.to === entry.to));
    const recorded = new Set(standing.flatMap((entry) => entry.commits));
    const missing = owedByAll.filter((sha) => !recorded.has(sha));
    if (missing.length) result.leftOut.push({ sequence, missing });
  };
  for (const a of shapes) {
    attempt([a]);
    for (const b of shapes) {
      attempt([a, b]);
      for (const c of shapes) attempt([a, b, c]);
    }
  }
  return result;
}
