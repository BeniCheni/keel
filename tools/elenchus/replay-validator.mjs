/**
 * The validator's own cases (the spec's AC6): one good comment for each pass and for a records
 * PR's cold read, one bad comment for each condition of Scope 3, the Pass 1.7 conditions on
 * made-up commits in a temporary Git repository with `main` merged in, for a Claude build and a
 * Codex build, and every sequence of up to three Pass 1.7 records over those commits.
 */
import { MadeUpReview, MODELS, OTHER_LOGIN, commentBody } from "./made-up-review.mjs";
import { CONDITIONS, conditions, validate } from "./validator.mjs";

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
function rounds(config, build, { otherFix = false, otherSeat = false } = {}) {
  const name = `validator, ${build} build${otherFix ? ", a fix by the other vendor" : ""}${otherSeat ? ", a record by the other vendor" : ""}`;
  const review = new MadeUpReview({ name, config, build });
  review.commit();
  review.post("0");
  const read = review.post("1", { open: { F1: "should-fix" } });
  review.post("1.5");
  const stale = review.main;
  review.mainMoves();
  const f1 = review.commit();
  const merge = review.mergeMain();
  const one = review.post(REWORK, { set: fixed("F1") });
  review.post("2", { open: { F2: "should-fix" } });
  const f2 = review.commit();
  const f3 = review.commit(otherFix ? review.other : build);
  const two = review.post(REWORK, { set: fixed("F2"), ...(otherSeat ? { seat: seatOf(review.other) } : {}) });
  const later = review.commit();
  return { review, build, first: read.record.output_sha, stale, f1, merge, f2, f3, one, two, later };
}

export function validatorCases(config, repo) {
  const cases = [];

  const review = new MadeUpReview({ name: "validator, one round", config });
  review.commit();
  const posted = {};
  for (const pass of ["0", "1", "1.5"]) posted[pass] = review.post(pass, pass === "1" ? { open: { F1: "should-fix" } } : {});
  review.commit();
  posted[REWORK] = review.post(REWORK, { set: fixed("F1") });
  for (const pass of ["2", "2.5", "3"]) posted[pass] = review.post(pass);
  const records = new MadeUpReview({ name: "validator, a records PR", config, pr: 8 });
  records.commit(undefined, { files: ["docs/reviews/made-up-record.md"] });
  const coldRead = records.post("1");

  // Each case keeps its `input` and what it needs of the repository (`prepare`), so that the
  // validator's command line can be given the same comment (replay-command.mjs).
  const single = (label, event, expect, { change, body, pass = event.pass, pr = event.record.pr, head = event.after.head } = {}) => {
    const input = { text: body ?? bent(event, change), pr, pass, head };
    cases.push({ label, expect, input, prepare: () => {}, run: (using) => validate(input, { config, conditions: using }) });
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

  for (const build of ["claude", "codex"]) {
    const g = rounds(config, build);
    const other = g.review.other;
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
        run: (using) => {
          prepare();
          return validate(input, { config, git: repo.git, conditions: using });
        },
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
    chain("a commit by the other vendor under the builder's record", rounds(config, build, { otherFix: true }), ["chain-authors"]);
    chain("a commit by the other vendor under its own runtime", rounds(config, build, { otherFix: true, otherSeat: true }), ["chain-authors", "chain-runtime"]);
    chain("the builder's commits under the other vendor's runtime", rounds(config, build, { otherSeat: true }), ["chain-runtime"]);
    // The builder's model is not one `.elenchus.json` lists for the other vendor's runtime, so this record breaks that rule too.
    chain("an earlier Pass 1.7 record under the other vendor's runtime", g, ["chain-runtime", "earlier-records"], { one: (record) => { record.runtime = seatOf(other).runtime; } });
    chain("an earlier Pass 1.7 record under the other vendor's runtime, model and effort", g, ["chain-runtime"], {
      one: (record) => Object.assign(record, { runtime: seatOf(other).runtime, model: seen(seatOf(other).model), effort: seen(seatOf(other).effort) }),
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
  }
  return cases;
}

/** Run the validator's cases under a list of conditions, and compare each with the reasons it has to name. */
export function judgeValidator(cases, using = CONDITIONS) {
  const lines = cases.map(({ label, expect, run, after }) => {
    const wanted = unique(expect);
    const expected = wanted.length ? `refused for ${wanted.join(", ")}` : "accepted";
    try {
      const result = run(using);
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
  const g = rounds(config, build);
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
