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
 */
import { join } from "node:path";
import { MadeUpReview, MODELS, OTHER_LOGIN, POSTED_BY, commentBody } from "./made-up-review.mjs";
import { CONDITIONS, GIT_LOCAL_NAMES, conditions, readArguments, validate } from "./validator.mjs";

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

/** A comment like the one posted, with its record changed in one way. */
function bent(event, change = () => {}) {
  const record = structuredClone(event.record);
  change(record);
  return commentBody(event.pass, record);
}

/**
 * Two rounds of rework with `main` merged in during the first:
 * first Pass 1 at `first`; then f1, the merge of `main`, and round one's record; then f2, f3 and
 * round two's record; then one more commit that no record has.
 */
function rounds(build, { otherFix = false, otherFirstFix = false, otherSeat = false, fixBy, committedBy } = {}) {
  const name = `validator, ${build} build${otherFix ? ", a fix by the other vendor" : ""}${otherFirstFix ? ", a first fix by the other vendor" : ""}${
    otherSeat ? ", a record by the other vendor" : ""}${fixBy ? `, a fix by ${fixBy}` : ""}${committedBy ? `, a fix committed by ${committedBy}` : ""}`;
  const review = new MadeUpReview({ name, build });
  review.commit();
  review.post("0");
  const read = review.post("1", { open: { F1: "should-fix" } });
  review.post("1.5");
  const stale = review.main;
  review.mainMoves();
  const f1 = review.commit(otherFirstFix ? review.other : build);
  const merge = review.mergeMain();
  const one = review.post(REWORK, { set: fixed("F1") });
  review.post("2", { open: { F2: "should-fix" } });
  const f2 = review.commit();
  const f3 = review.commit(otherFix ? review.other : build, { ...(fixBy ? { author: fixBy } : {}), ...(committedBy ? { committer: committedBy } : {}) });
  const two = review.post(REWORK, { set: fixed("F2"), ...(otherSeat ? { seat: seatOf(review.other) } : {}) });
  const later = review.commit();
  return { review, build, first: read.record.output_sha, stale, f1, merge, f2, f3, one, two, later };
}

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
  const single = (label, event, expect, { change, body, pass = event.pass, pr = event.record.pr, head = event.after.head } = {}) => {
    const input = { text: body ?? bent(event, change), pr, pass, head };
    cases.push({ label, expect, input, prepare: () => {}, run: (using, validator = shipped) => validator.validate(input, { config, conditions: using }) });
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
  single("a comment that goes on after its json block", two, ["one-block"], { body: `${two.comment.body}\nA line after the block.\n` });
  single("a comment with two json blocks", two, ["one-block"], { body: `\`\`\`json\n{}\n\`\`\`\n\n${two.comment.body}` });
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
      };
      cases.push({
        label: `${label}, on a ${build === "claude" ? "Claude" : "Codex"} build`,
        expect,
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
        ...(options.fails ? { inProcess: true } : {}),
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

/** Run the validator's cases under a list of conditions, and compare each with the reasons it has to name. */
export function judgeValidator(cases, using, validator = shipped, only = () => true) {
  // Another validator's conditions are its own: the shipped ones would run the shipped code.
  using ??= validator.CONDITIONS;
  // `only` picks the cases to run. The lines after them are about all the cases, whichever run.
  const lines = cases.filter(only).map(({ label, expect, run, after }) => {
    const wanted = unique(expect);
    const expected = wanted.length ? `refused for ${wanted.join(", ")}` : "accepted";
    try {
      const result = run(using, validator);
      const got = unique(result.reasons.map(({ id }) => id));
      const also = after ? after() : [];
      return {
        ok: same(got, wanted) && also.length === 0,
        label: `validator: ${label}`,
        expected,
        got: [got.length ? `refused for ${got.join(", ")}` : "accepted", ...also].join("; "),
        output: result.reasons.map(({ id, message }) => `refused ${id}: ${message}`).join("\n"),
      };
    } catch (error) {
      return { ok: false, label: `validator: ${label}`, expected, got: `error: ${error.message}`, output: "" };
    }
  });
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
      lines.push({ ok: false, label, expected, got: `error: ${error.message}`, output: "" });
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
    result.tried += 1;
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
