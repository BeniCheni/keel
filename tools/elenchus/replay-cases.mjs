/**
 * The replay cases of docs/specs/s00.3-seat-records.md, one made-up review per case and part,
 * each with the result the spec expects of the pinned package's `status` and `check`.
 *
 * `expect` holds what the spec's table says and nothing weaker:
 *   passes      `check` prints no FAIL line, and `status` names `authorize` next, "no gate configured"
 *   noFail      `check` prints no FAIL line
 *   fail        the FAIL rules the spec names; `also` lists any other FAIL rule the same review
 *               cannot help printing. `check` prints exactly these rules between them
 *   failOn      a FAIL of this rule names this record, from the moment it is posted to the end
 *   notice, unverified   a NOTICE or UNVERIFIED line of each rule is printed
 *   step        what `status` names next
 *   after       FAIL rules that `check` prints right after one record, before the review goes on
 *   refused     the validator refuses the review's Pass 1.7 comments, for these reasons
 * `readBack` marks a review the spec replays one record at a time. `stops` lists the records
 * before which the two preflight checks have to stop the review, and the FAIL rule that does it.
 *
 * What the spec requires is written a second time in replay-required.mjs, and the replay sets
 * these cases against that list before it runs them. A case, a mark, a stop, a record or a part
 * of a result that changes here has to change there too.
 */
import { MadeUpReview, MODELS, OTHER_LOGIN } from "./made-up-review.mjs";

const { FABLE, OPUS, SONNET, ASTRA, SOL } = MODELS;
// Each case has an expectation of its own: one that two cases held could be changed for both through either.
const passes = () => ({ passes: true });
const fixed = (...ids) => Object.fromEntries(ids.map((id) => [id, { status: "fixed" }]));
const codexSeat = { vendor: "codex", runtime: "Codex", model: SOL, effort: "high" };

/** The cases, built anew at each call, so that no run reads a review that another run has touched. */
export function buildCases() {
  const cases = [];
  const add = (id, title, review, expect, more = {}) => cases.push({ id, title, review, expect, ...more });
  const review = (name, options = {}) => new MadeUpReview({ name: `case ${name}`, ...options });

  /** A build, then Passes 0, 1 and 1.5. Pass 1 opens the findings given. */
  const opened = (name, { findings = { F1: "should-fix" }, ...options } = {}) => {
    const r = review(name, options);
    r.commit();
    r.post("0");
    r.post("1", { open: findings });
    r.post("1.5");
    return r;
  };
  /** One fix commit and its Pass 1.7 record. */
  const rework = (r, ...ids) => {
    r.commit();
    return r.post("1.7", { set: fixed(...ids) });
  };
  /** Passes 2, 2.5 and 3 at the current head. */
  const finish = (r, from = "2") => {
    for (const pass of ["2", "2.5", "3"].slice(["2", "2.5", "3"].indexOf(from))) r.post(pass);
    return r;
  };
  /** One round, start to end. */
  const oneRound = (name, options) => {
    const r = opened(name, options);
    rework(r, "F1");
    return finish(r);
  };

  add("1", "one round: 0, 1, 1.5, 1.7, 2, 2.5, 3", oneRound("1"), passes(), { readBack: true });

  {
    const r = opened("2", { findings: {} });
    r.post("1.7");
    add("2", "no finding, and an empty 1.7", finish(r), passes(), { readBack: true });
  }
  {
    const r = opened("3");
    rework(r, "F1");
    r.post("2", { open: { F2: "should-fix" } });
    rework(r, "F2");
    add("3", "second round sent by Pass 2", finish(r), passes(), { readBack: true });
  }
  {
    const r = opened("4");
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { open: { F2: "should-fix" } });
    rework(r, "F2");
    add("4", "second round sent by Pass 2.5", finish(r), passes(), { readBack: true });
  }
  {
    const r = opened("5", { findings: { F1: "blocking" } });
    rework(r, "F1");
    r.post("1", { open: { F2: "should-fix" } });
    rework(r, "F2");
    add("5", "redesign: round one, fresh Pass 1, round two", finish(r), passes(), { readBack: true });
  }
  {
    const r = opened("6", { build: "codex" });
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { open: { F2: "should-fix" } });
    rework(r, "F2");
    r.post("2.5");
    r.post("3");
    add("6", "Codex builds, Claude reviews, Pass 2.5 sends one round back", r, passes(), { readBack: true });
  }
  {
    const r = opened("7");
    r.mainMoves();
    r.commit();
    r.mergeMain();
    r.post("1.7", { set: fixed("F1") });
    add("7", "main merged in during round one, and listed", finish(r), passes(), { readBack: true });
  }
  {
    const r = opened("8");
    rework(r, "F1");
    r.post("2", { seat: { observed: null } });
    add("8", "a Codex Pass 2 that cannot see its model", finish(r, "2.5"), { passes: true, unverified: ["route"] }, { readBack: true });
  }
  {
    const r = opened("9");
    rework(r);
    r.post("1.7", { correct: true, set: fixed("F1") });
    add("9", "a 1.7 record corrected at the same SHAs", finish(r), { noFail: true, notice: ["record replacement"] });
  }
  {
    const r = opened("10");
    r.commit();
    r.post("2", { set: fixed("F1") });
    add("10", "1.7 missing in round one", finish(r, "2.5"), { fail: ["sequence", "sha-chain"], step: "1.7" });
  }
  {
    const r = opened("11a");
    r.commit();
    const second = r.commit();
    r.post("1.7", { commits: [second], set: fixed("F1") });
    add("11a", "1.7 leaves out a fix commit", finish(r), { fail: ["commits"] });
  }
  {
    const r = opened("11b");
    r.mainMoves();
    const fix = r.commit();
    r.mergeMain();
    r.post("1.7", { commits: [fix], set: fixed("F1") });
    add("11b", "1.7 leaves out the merge commit", finish(r), { fail: ["commits"] });
  }
  {
    const r = opened("12a");
    r.commit();
    r.post("1.7", { set: fixed("F1"), omit: ["F1"] });
    add("12a", "1.7 leaves out a finding", finish(r), { fail: ["finding-carry"] });
  }
  {
    const r = opened("12b");
    rework(r, "F1");
    r.post("2", { open: { F2: "note" } });
    r.post("2.5", { omit: ["F2"] });
    r.post("3");
    add("12b", "2.5 leaves out a finding that Pass 2 opened", r, { fail: ["finding-carry"] });
  }
  {
    const r = opened("12c");
    rework(r, "F1");
    r.post("2", { omit: ["F1"] });
    add("12c", "Pass 2 leaves out a finding", finish(r, "2.5"), { fail: ["finding-carry"] });
  }
  {
    const r = opened("12d");
    rework(r, "F1");
    r.post("2");
    r.post("2.5");
    r.post("3", { omit: ["F1"] });
    add("12d", "Pass 3 leaves out a finding", r, { fail: ["finding-carry"] });
  }
  {
    const r = opened("13");
    r.commit("codex");
    r.post("1.7", { set: fixed("F1") });
    add("13", "Codex's commit under a Claude 1.7 record", finish(r), { fail: ["authors"] });
  }
  // Who wrote a commit and who committed it are two things. Elenchus and the validator both hold the first to the vendor's authors.
  {
    const r = opened("13b");
    r.commit("claude", { committer: r.identities.codex });
    r.post("1.7", { set: fixed("F1") });
    add("13b", "a commit Claude wrote and Codex committed, under a Claude 1.7 record", finish(r), passes(), { readBack: true });
  }
  {
    const r = opened("13c");
    r.commit("codex", { committer: r.identities.claude });
    r.post("1.7", { set: fixed("F1") });
    add("13c", "a commit Codex wrote and Claude committed, under a Claude 1.7 record", finish(r), { fail: ["authors"], refused: ["chain-authors"] });
  }
  {
    // A pass that does not write pushes a commit and lists it. The commit is by that pass's vendor.
    const pushes = (r, pass, vendor, options = {}) => {
      const input = r.head;
      const output = r.commit(vendor);
      return r.post(pass, { input, output, commits: [output], ...options });
    };
    {
      const r = review("14a");
      r.commit();
      pushes(r, "0", "claude");
      r.post("1", { open: { F1: "should-fix" } });
      r.post("1.5");
      rework(r, "F1");
      add("14a", "Pass 0 pushes a commit and lists it", finish(r), { fail: ["commits"] });
    }
    {
      const r = review("14b");
      r.commit();
      r.post("0");
      pushes(r, "1", "codex", { open: { F1: "should-fix" } });
      r.post("1.5");
      rework(r, "F1");
      add("14b", "Pass 1 pushes a commit and lists it", finish(r), { fail: ["commits"] });
    }
    {
      const r = review("14c");
      r.commit();
      r.post("0");
      r.post("1", { open: { F1: "should-fix" } });
      pushes(r, "1.5", "claude");
      r.commit();
      r.post("1.7", { input: r.last.get("1.5").output_sha, set: fixed("F1") });
      add("14c", "Pass 1.5 pushes a commit and lists it", finish(r), { fail: ["commits"] });
    }
    {
      const r = opened("14d");
      rework(r, "F1");
      pushes(r, "2", "codex");
      add("14d", "Pass 2 pushes a commit and lists it", finish(r, "2.5"), { fail: ["commits"] });
    }
    {
      const r = opened("14e");
      rework(r, "F1");
      r.post("2");
      pushes(r, "2.5", "claude");
      r.post("3");
      add("14e", "Pass 2.5 pushes a commit and lists it", r, { fail: ["commits"] });
    }
    {
      const r = opened("14f");
      const fix = rework(r, "F1").record.output_sha;
      r.post("2", { commits: [fix] });
      add("14f", "Pass 2 lists commits it only read", finish(r, "2.5"), { fail: ["commits"] });
    }
  }
  {
    const r = review("15a");
    r.commit();
    r.post("0");
    r.post("1", { open: { F1: "should-fix" }, coverage: null });
    r.post("1.5");
    rework(r, "F1");
    add("15a", "Pass 1 without coverage", finish(r), { fail: ["coverage"] });
  }
  {
    const r = opened("15b");
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { coverage: null });
    r.post("3");
    add("15b", "Pass 2.5 without coverage", r, { fail: ["coverage"] });
  }
  for (const [part, pass] of [["a", "0"], ["b", "1.5"], ["c", "2.5"], ["d", "3"]]) {
    const r = review(`16${part}`);
    r.commit();
    for (const each of ["0", "1", "1.5"]) r.post(each, { ...(each === pass ? { seat: codexSeat } : {}), ...(each === "1" ? { open: { F1: "should-fix" } } : {}) });
    rework(r, "F1");
    for (const each of ["2", "2.5", "3"]) r.post(each, each === pass ? { seat: codexSeat } : {});
    add(`16${part}`, `Codex posts Pass ${pass}`, r, { fail: ["route"] });
  }
  {
    // An ordinary Codex build, where Pass 2.5 is pinned to Opus High: on a Claude build it never runs on the builder's model.
    const r = opened("17a", { build: "codex" });
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { seat: { observed: SONNET } });
    r.post("3");
    add("17a", "the observed model is not the requested one: Pass 2.5 on a Codex build asks for Opus and reports Sonnet", r, { fail: ["route"] });
  }
  {
    const r = review("17b");
    r.commit();
    r.post("0", { seat: { model: "claude-haiku-5-5" } });
    r.post("1", { open: { F1: "should-fix" } });
    r.post("1.5");
    rework(r, "F1");
    add("17b", "a model the configuration does not list", finish(r), { fail: ["route"] });
  }
  {
    // Row 17 again, once for each other ordered pair of two different values that `.elenchus.json`
    // lists for one vendor's models or for one vendor's efforts (17a, above, is Opus reported as Sonnet).
    // Each review is one round under the seats that AGENTS.md pins for its build, and one record of
    // it asks for what its seat is pinned to and reports the other value of the pair. The pass is
    // one that the vendor may hold, so the mismatch is the only thing wrong. replay-required.mjs
    // names the case of each pair (PAIRS), and the mutants run holds each pair's mutant to it.
    const pm = (effort) => ({ pm: { vendor: "claude", runtime: "Claude Code", model: SONNET, effort } });
    const mismatches = [
      ["c", "Pass 2.5 asks for Fable and reports Opus", {}, "2.5", { observed: OPUS }],
      ["d", "Claude's Pass 1 on a sensitive-path Codex build asks for Fable and reports Sonnet", { build: "codex", sensitive: true }, "1", { observed: SONNET }],
      ["e", "Pass 0 asks for Opus and reports Fable", {}, "0", { observed: FABLE }],
      ["f", "Pass 1.5, with the PM on Sonnet High, asks for Sonnet and reports Fable", { seats: pm("high") }, "1.5", { observed: FABLE }],
      ["g", "Pass 3, with the PM on Sonnet High, asks for Sonnet and reports Opus", { seats: pm("high") }, "3", { observed: OPUS }],
      ["h", "Pass 0, with the PM on Sonnet Medium, asks for Medium and reports High", { seats: pm("medium") }, "0", { observedEffort: "high" }],
      ["i", "Pass 1.5, with the PM on Sonnet Medium, asks for Medium and reports Extra High", { seats: pm("medium") }, "1.5", { observedEffort: "xhigh" }],
      ["j", "Claude's Pass 2 on a Codex build asks for High and reports Medium", { build: "codex" }, "2", { observedEffort: "medium" }],
      ["k", "Pass 2.5 asks for High and reports Extra High", {}, "2.5", { observedEffort: "xhigh" }],
      ["l", "Claude's Pass 1.7 asks for Extra High and reports Medium", {}, "1.7", { observedEffort: "medium" }],
      ["m", "Pass 3 on a sensitive-path Claude build asks for Extra High and reports High", { sensitive: true }, "3", { observedEffort: "high" }],
      ["n", "Codex's Pass 1 on a sensitive-path Claude build asks for Astra and reports Sol", { sensitive: true }, "1", { observed: SOL }],
      ["o", "Codex's Pass 2 asks for Sol and reports Astra", {}, "2", { observed: ASTRA }],
      ["p", "Codex's Pass 1.7 on a Codex build asks for High and reports Extra High", { build: "codex" }, "1.7", { observedEffort: "xhigh" }],
      ["q", "Codex's Pass 1 on a sensitive-path Claude build asks for Extra High and reports High", { sensitive: true }, "1", { observedEffort: "high" }],
    ];
    for (const [part, title, { seats, ...options }, pass, seat] of mismatches) {
      const r = review(`17${part}`, options);
      r.seats = { ...r.seats, ...seats };
      const bent = (each) => (each === pass ? { seat } : {});
      r.commit();
      r.post("0", bent("0"));
      r.post("1", { open: { F1: "should-fix" }, ...bent("1") });
      r.post("1.5", bent("1.5"));
      r.commit();
      r.post("1.7", { set: fixed("F1"), ...bent("1.7") });
      for (const each of ["2", "2.5", "3"]) r.post(each, bent(each));
      add(`17${part}`, `the observed value is not the requested one: ${title}`, r, { fail: ["route"] });
    }
  }
  {
    const r = review("18");
    r.commit();
    r.post("0", { login: OTHER_LOGIN });
    add("18", "a record posted by another login", r, { notice: ["record_authors"], step: "0" });
  }
  {
    // The other way round: the login is the one that may post, and the record's own `posted_by` names another.
    const r = review("18b");
    r.commit();
    r.post("0", { extra: { posted_by: OTHER_LOGIN } });
    r.post("1", { open: { F1: "should-fix" } });
    r.post("1.5");
    rework(r, "F1");
    add("18b", "a record whose posted_by names another login, posted by the login that may post", finish(r), { fail: ["posted_by"] });
  }
  {
    const r = opened("19a");
    rework(r, "F1");
    r.post("2");
    r.post("2.5");
    r.commit();
    add("19a", "a commit pushed after Pass 2.5", r, { fail: ["head"] });
  }
  {
    const r = oneRound("19b");
    r.commit();
    add("19b", "a commit pushed after Pass 3", r, { fail: ["head"] });
  }
  {
    // A High that stays open through Pass 2.5.
    const openHigh = (name) => {
      const r = opened(name, { findings: { F1: "blocking" } });
      rework(r);
      r.post("2");
      r.post("2.5");
      return r;
    };
    {
      const r = openHigh("20");
      r.post("3", { set: { F1: { severity: "should-fix" } } });
      add("20", "a High still open at Pass 2.5, lowered only at Pass 3", r, { step: "3" });
    }
    {
      const r = openHigh("21");
      r.post("2.5", { set: { F1: { severity: "should-fix" } } });
      r.post("3");
      add("21", "that High lowered by a corrected 2.5 record first", r, { passes: true, notice: ["record replacement"] });
    }
    {
      const r = openHigh("27a");
      r.post("3", { set: { F1: { severity: "should-fix" } } });
      r.post("2.5");
      add("27a", "a High still open at 2.5: 2.5's correction comes after 3's record", r, { fail: ["schema"], step: "3" });
    }
    {
      const r = openHigh("27b");
      r.post("3", { set: fixed("F1") });
      add("27b", "a High still open at 2.5: Pass 3 gives it fixed", r, passes(), { readBack: true });
    }
  }
  {
    const r = opened("22a");
    rework(r, "F1");
    r.post("2", { open: { F2: "should-fix" } });
    r.commit();
    r.post("2", { set: fixed("F2") });
    add("22a", "round two's 1.7 missing", finish(r, "2.5"), { passes: true, refused: ["chain-end", "output-sha"] }, { gap: true });
  }
  {
    const r = opened("22b");
    rework(r, "F1");
    r.post("2", { open: { F2: "should-fix" } });
    rework(r, "F2");
    add("22b", "round two's Pass 2 re-read missing", finish(r, "2.5"), passes(), { gap: true });
  }
  {
    const r = opened("22c");
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { open: { F2: "should-fix" } });
    r.commit();
    r.post("2.5", { set: fixed("F2") });
    r.post("3");
    add("22c", "round two's 1.7 and Pass 2 re-read both missing, once 2.5 has recorded", r, { passes: true, refused: ["chain-end", "output-sha"] }, { gap: true });
  }
  {
    const r = opened("22d", { build: "codex" });
    rework(r, "F1");
    r.post("2", { open: { F2: "blocking" } });
    rework(r, "F2");
    r.post("1");
    add("22d", "a Codex build's Pass 2 does not record again after a redesign that opens no id it lacks", finish(r, "2.5"), passes(), { gap: true });
  }
  {
    const r = opened("23");
    rework(r, "F1");
    r.post("2", { open: { F2: "should-fix" } });
    r.commit();
    r.post("2.5", { set: fixed("F2") });
    r.post("3");
    add("23", "round two's 1.7 and Pass 2 re-read both missing before 2.5's first record", r, { fail: ["sha-chain"] });
  }
  {
    // Round two after Pass 2 opens F2, recorded as keel's rules ask.
    const roundTwo = (r) => {
      rework(r, "F2");
      r.post("2");
      return finish(r, "2.5");
    };
    {
      const r = opened("24a");
      r.commit();
      const first = r.post("1.7", { commits: [], set: fixed("F1") });
      const second = r.post("2", { open: { F2: "should-fix" } });
      add("24a", "round one's 1.7 leaves out its commit, and round two's is right", roundTwo(r),
        { passes: true, after: [{ record: first, fail: ["commits"] }], refused: ["chain-commits"] },
        { gap: true, stops: [{ before: second, rule: "commits", refused: ["chain-commits"] }] });
    }
    {
      const r = opened("24b");
      r.commit("codex");
      const first = r.post("1.7", { set: fixed("F1") });
      r.post("2", { open: { F2: "should-fix" } });
      add("24b", "round one's 1.7 covers a commit by the other vendor, and round two's is right", roundTwo(r),
        { passes: true, after: [{ record: first, fail: ["authors"] }], refused: ["chain-authors"] }, { gap: true });
    }
    {
      const r = opened("24c");
      rework(r, "F1");
      r.post("2", { open: { F2: "should-fix" } });
      const unlisted = r.commit();
      r.commit();
      const late = r.post("1.7", { input: unlisted, set: fixed("F2") });
      r.post("2");
      add("24c", "round two's 1.7 starts after a commit that no record lists", finish(r, "2.5"),
        { passes: true, after: [{ record: late, fail: [] }], refused: ["chain-link"] }, { gap: true });
    }
    {
      const r = opened("24d");
      r.commit("codex");
      const first = r.post("1.7", { seat: codexSeat, set: fixed("F1") });
      add("24d", "the other vendor wrote every fix, under a 1.7 that names its runtime", finish(r),
        { passes: true, after: [{ record: first, fail: [] }], refused: ["chain-authors", "chain-runtime"] }, { gap: true });
    }
    for (const [part, build] of [["e", "claude"], ["f", "codex"]]) {
      const r = opened(`24${part}`, { build, findings: { F1: "blocking" } });
      const redesign = r.commit();
      r.post("1", { set: fixed("F1"), open: { F2: "should-fix" } });
      r.commit();
      const only = r.post("1.7", { input: redesign, set: fixed("F2") });
      add(`24${part}`, `a redesign's commit is in no record, and the fix after its fresh Pass 1 is, on a ${build === "claude" ? "Claude" : "Codex"} build`, finish(r),
        { passes: true, after: [{ record: only, fail: [] }], refused: ["chain-start"] }, { gap: true });
    }
  }
  {
    const r = opened("25a");
    rework(r, "F1");
    r.post("2", { open: { F2: "blocking" } });
    r.note();
    r.post("2", { set: fixed("F2") });
    add("25a", "a High in the PR body closed with no commit: Pass 2 corrects its record before 2.5's", finish(r, "2.5"),
      { passes: true, notice: ["record replacement"] }, { readBack: true });
  }
  {
    const r = opened("25b");
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { open: { F2: "blocking" } });
    r.note();
    r.post("2.5", { set: fixed("F2") });
    r.post("3");
    add("25b", "a High in the PR body closed with no commit: 2.5 corrects its own record before 3's", r,
      { passes: true, notice: ["record replacement"] }, { readBack: true });
  }
  {
    const r = opened("26a");
    rework(r, "F1");
    r.post("2", { open: { F2: "blocking" } });
    r.post("1.7", { input: r.head, set: fixed("F2") });
    add("26a", "that High answered by a second 1.7 at the same head", finish(r, "2.5"), { fail: ["schema"] });
  }
  {
    const r = opened("26b");
    rework(r, "F1");
    r.post("2");
    r.post("2.5", { open: { F2: "blocking" } });
    r.post("2", { set: fixed("F2") });
    r.post("3");
    add("26b", "that High answered by a Pass 2 record after 2.5's", r, { fail: ["schema"] });
  }
  {
    const r = review("28a");
    r.commit();
    r.post("0");
    r.post("1", { open: { F1: "should-fix" } });
    r.commit("claude");
    r.post("1.5");
    rework(r, "F1");
    add("28a", "a brief committed between Passes 1 and 1.5", finish(r), { fail: ["sha-chain"] });
  }
  {
    const r = review("28b");
    r.commit();
    r.commit("claude");
    r.post("0");
    r.post("1", { open: { F1: "should-fix" } });
    r.post("1.5");
    rework(r, "F1");
    add("28b", "a brief committed before Pass 0's record", finish(r), passes(), { readBack: true });
  }
  {
    const r = review("29a");
    r.commit();
    r.post("0");
    const paths = r.manifest(r.head);
    r.post("1", { open: { F1: "should-fix" }, coverage: { total: paths.length, reviewed: 0, skipped: paths.map((path) => ({ path, reason: "made-up reason" })) } });
    r.post("1.5");
    rework(r, "F1");
    add("29a", "Pass 1 skips every file, with reasons", finish(r), passes(), { gap: true });
  }
  {
    const r = review("29b");
    const own = { vendor: "claude", runtime: "Claude Code", model: OPUS, effort: "high" };
    r.seats = { ...r.seats, pass1: own, pass2: own, synthesis: r.seats.builder };
    r.commit();
    r.post("0");
    r.post("1", { open: { F1: "should-fix" } });
    r.post("1.5");
    rework(r, "F1");
    add("29b", "Claude reviews Claude's build, with 2.5 on the builder's model", finish(r), passes(), { gap: true });
  }
  for (const [part, times, step] of [["a", 2, "0"], ["b", 3, "escalate to Beni"]]) {
    const r = review(`30${part}`);
    r.commit();
    for (let attempt = 0; attempt < times; attempt += 1) r.post("0", { without: ["verdict"] });
    add(`30${part}`, `Pass 0's record refused ${times === 2 ? "twice" : "a third time"}`, r, { fail: ["retries"], step });
  }
  {
    const pinned = [
      ["a", "an ordinary Claude build", { build: "claude" }],
      ["b", "a sensitive-path Claude build", { build: "claude", sensitive: true }],
      ["c", "an ordinary Codex build", { build: "codex" }],
      ["d", "a sensitive-path Codex build", { build: "codex", sensitive: true }],
      ["e", "the PM on Sonnet Medium", { build: "claude", seats: { pm: { vendor: "claude", runtime: "Claude Code", model: SONNET, effort: "medium" } } }],
      ["f", "the PM and Pass 2.5 in Cowork", { build: "claude", seats: { pm: { vendor: "claude", runtime: "Cowork", model: OPUS, effort: "high" }, synthesis: { vendor: "claude", runtime: "Cowork", model: FABLE, effort: "high" } } }],
    ];
    for (const [part, title, { seats, ...options }] of pinned) {
      const r = review(`31${part}`, options);
      r.seats = { ...r.seats, ...seats };
      r.commit();
      r.post("0");
      r.post("1", { open: { F1: "should-fix" } });
      r.post("1.5");
      rework(r, "F1");
      add(`31${part}`, `the seats as AGENTS.md pins them: ${title}`, finish(r), passes(), { readBack: true });
    }
  }
  {
    /**
     * Round two is a redesign whose fresh Pass 1 needs no commit. `sentBy` is the pass that sent
     * it. Returns the review just after the fresh Pass 1's record.
     */
    const redesign = (name, { build = "claude", sentBy, opens = { F3: "should-fix" } }) => {
      const r = opened(name, { build });
      rework(r, "F1");
      const firstTwo = r.post("2", sentBy === "2" ? { open: { F2: "blocking" } } : {});
      if (sentBy === "2.5") r.post("2.5", { open: { F2: "blocking" } });
      rework(r, "F2");
      const fresh = r.post("1", { open: opens });
      return { r, firstTwo, fresh };
    };
    const recordAgain = (r, sentBy) => {
      r.post("2");
      r.post("2.5");
      r.post("3");
      return r;
    };
    const withNotice = () => ({ passes: true, notice: ["record replacement"] });
    {
      const { r } = redesign("32a", { sentBy: "2" });
      r.post("1.7", { correct: true });
      add("32a", "a redesign sent by Pass 2 on a Claude build opens a finding and needs no commit", recordAgain(r), withNotice(), { readBack: true, allowed: true });
    }
    {
      const { r } = redesign("32b", { sentBy: "2.5" });
      r.post("1.7", { correct: true });
      add("32b", "a redesign sent by 2.5 on a Claude build opens a finding and needs no commit", recordAgain(r), withNotice(), { readBack: true, allowed: true });
    }
    {
      const { r } = redesign("32c", { build: "codex", sentBy: "2.5" });
      r.post("1.7", { correct: true });
      add("32c", "a redesign sent by 2.5 on a Codex build opens a finding and needs no commit", recordAgain(r), withNotice(), { readBack: true, allowed: true });
    }
    {
      const { r } = redesign("32d", { build: "codex", sentBy: "2.5", opens: {} });
      // The fresh Pass 1 repeats the id that Pass 2.5 opened, which Pass 2's record predates, so Pass 2's preflight meets the allowed FAIL here too.
      add("32d", "a redesign sent by 2.5 on a Codex build opens no finding, so 1.7 needs no correction", recordAgain(r), passes(), { readBack: true, allowed: true });
    }
    {
      const { r } = redesign("33a", { sentBy: "2" });
      r.post("1.7", { correct: true });
      const synthesis = r.post("2.5");
      r.post("3");
      add("33a", "the redesign of 32, but Pass 2 does not record again", r, { fail: ["finding-carry"] }, { stops: [{ before: synthesis, rule: "finding-carry" }] });
    }
    {
      const { r } = redesign("33b", { sentBy: "2" });
      r.post("1.7", { correct: true, reread: true });
      add("33b", "the redesign of 32, but the 1.7 correction is marked reread", recordAgain(r), { fail: ["schema"], also: ["finding-carry"] });
    }
  }
  {
    // The brief routes no rework, so the 1.7 that is owed is empty and the head stays where it was.
    const r = opened("34a", { findings: {} });
    const early = r.post("2");
    r.post("1.7");
    const again = r.post("2");
    add("34a", "Pass 2 records before 1.7 does, then corrects its record at the same head", finish(r, "2.5"),
      { fail: ["sequence"], failOn: { rule: "sequence", record: early }, notice: ["record replacement"] }, { stops: [{ before: again, rule: "sequence" }] });
  }
  {
    const r = opened("34b", { findings: {} });
    const early = r.post("2", { open: { F2: "should-fix" } });
    r.post("1.7");
    rework(r, "F2");
    const again = r.post("2");
    add("34b", "Pass 2 records before 1.7 does, then records again at a later head", finish(r, "2.5"),
      { fail: ["sequence"], failOn: { rule: "sequence", record: early } }, { stops: [{ before: again, rule: "sequence" }] });
  }
  {
    const r = opened("35");
    rework(r, "F1");
    r.post("2", { open: { F2: "blocking" } });
    r.commit();
    r.post("1", { set: fixed("F2"), open: { F3: "should-fix" } });
    r.commit();
    const late = r.post("1.7", { set: fixed("F3") });
    const again = r.post("2");
    add("35", "a redesign's commit is recorded only after its fresh Pass 1 read it, in one 1.7 with the fix that followed", finish(r, "2.5"),
      { fail: ["sha-chain"], failOn: { rule: "sha-chain", record: late } }, { stops: [{ before: again, rule: "sha-chain" }] });
  }
  {
    const r = opened("36", { findings: { F1: "blocking", F2: "should-fix" } });
    rework(r, "F2");
    const first = r.post("2", { omit: ["F2"] });
    rework(r, "F1");
    const fresh = r.post("1");
    const again = r.post("2");
    add("36", "Pass 2 leaves out a finding and does not correct it, then records again after a redesign", finish(r, "2.5"),
      { fail: ["finding-carry"], failOn: { rule: "finding-carry", record: first } },
      { stops: [{ before: fresh, rule: "finding-carry" }, { before: again, rule: "finding-carry" }] });
  }

  const order = (id) => [Number.parseInt(id, 10), id];
  return cases.sort((a, b) => order(a.id)[0] - order(b.id)[0] || order(a.id)[1].localeCompare(order(b.id)[1]));
}
