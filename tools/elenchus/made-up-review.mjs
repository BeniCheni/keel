/**
 * Made-up reviews for the replay: a commit graph, a `main` that can move, and the comments seats
 * post on one pull request, in order. Nothing here comes from a real review. Every SHA is the SHA
 * of a commit object built here for the test, so the same review can also be written into a
 * temporary Git repository (made-up-repo.mjs) for the validator.
 *
 * `madeUpGitHub` answers, from memory, the few GitHub reads the pinned package's `status` and
 * `check` make. It is the only `gh` the replay ever hands that code, and it has no way to make a
 * request: a read it does not know is an error.
 */
import { createHash } from "node:crypto";

export const REPO = "made-up/review";
export const BASE_REF = "main";
// Who posts every record, and who writes each vendor's commits (AGENTS.md, Hard rule 10). They are
// written here and never read from `.elenchus.json`: the replay holds the configuration to them,
// so a configuration that names someone else cannot bring the made-up reviews along with it.
export const POSTED_BY = "BeniCheni";
export const OTHER_LOGIN = "another-login";
export const IDENTITIES = Object.freeze({ claude: "Claude <noreply@anthropic.com>", codex: "Codex <noreply@openai.com>" });
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
const EPOCH = 1767225600;

const FABLE = "claude-fable-5-2";
const OPUS = "claude-opus-5-6";
const SONNET = "claude-sonnet-5-6";
const ASTRA = "gpt-6.3-astra";
const SOL = "gpt-6.2-sol";

const claude = (model, effort, runtime = "Claude Code") => ({ vendor: "claude", runtime, model, effort });
const codex = (model, effort) => ({ vendor: "codex", runtime: "Codex", model, effort });

/** The seats as `AGENTS.md` (Seats) pins them, by who builds and whether the PR is sensitive-path. */
export function seatsFor(build, { sensitive = false } = {}) {
  if (build === "claude") {
    return sensitive
      ? { pm: claude(OPUS, "xhigh"), builder: claude(FABLE, "high"), pass1: codex(ASTRA, "xhigh"), pass2: codex(SOL, "high"), synthesis: claude(OPUS, "xhigh") }
      : { pm: claude(OPUS, "high"), builder: claude(OPUS, "xhigh"), pass1: codex(SOL, "high"), pass2: codex(SOL, "high"), synthesis: claude(FABLE, "high") };
  }
  return sensitive
    ? { pm: claude(OPUS, "xhigh"), builder: codex(SOL, "high"), pass1: claude(FABLE, "xhigh"), pass2: claude(FABLE, "xhigh"), synthesis: claude(FABLE, "high") }
    : { pm: claude(OPUS, "high"), builder: codex(SOL, "high"), pass1: claude(OPUS, "high"), pass2: claude(OPUS, "high"), synthesis: claude(OPUS, "high") };
}

export const MODELS = { FABLE, OPUS, SONNET, ASTRA, SOL };

const SEAT_OF_PASS = { "0": "pm", "1": "pass1", "1.5": "pm", "1.7": "builder", "2": "pass2", "2.5": "synthesis", "3": "pm" };
const READ_ONLY_VERDICT = { "0": "brief delivered", "1.5": "brief delivered", "3": "merge" };

export class MadeUpReview {
  constructor({ name, build = "claude", sensitive = false, pr = 7 }) {
    this.name = name;
    this.pr = pr;
    this.build = build;
    this.other = build === "claude" ? "codex" : "claude";
    this.identities = IDENTITIES;
    this.seats = seatsFor(build, { sensitive });
    this.commits = new Map();
    this.order = [];
    this.ancestry = new Map();
    this.comments = [];
    this.events = [];
    this.findings = new Map();
    this.last = new Map();
    this.firstRead = null;
    this.main = this.newCommit("claude", [], []);
    this.head = this.main;
    this.start = { head: this.head, main: this.main, comments: 0 };
  }

  /** A commit object. Its committer is its author unless one is given: Git keeps the two apart, and so do a rebase and a merge on GitHub. */
  newCommit(vendor, parents, files, who = this.identities[vendor], committer = who) {
    const at = EPOCH + this.order.length;
    const body = [
      `tree ${EMPTY_TREE}`,
      ...parents.map((parent) => `parent ${parent}`),
      `author ${who} ${at} +0000`,
      `committer ${committer} ${at} +0000`,
      "",
      `made-up commit ${this.order.length} of ${this.name}`,
      "",
    ].join("\n");
    const sha = createHash("sha1").update(`commit ${Buffer.byteLength(body)}\0${body}`).digest("hex");
    this.commits.set(sha, { sha, parents, author: who, committer, files, body });
    this.order.push(sha);
    return sha;
  }

  newEvent(kind, extra = {}) {
    const after = { head: this.head, main: this.main, comments: this.comments.length };
    const before = this.events.at(-1)?.after ?? this.start;
    const event = { kind, before, after, ...extra };
    this.events.push(event);
    return event;
  }

  /** A commit on the PR branch, by the builder unless a vendor is named, or `author` gives a whole identity. `committer` gives another one for who committed it. */
  commit(vendor = this.build, { files, author, committer } = {}) {
    this.head = this.newCommit(vendor, [this.head], files ?? [`src/made-up-${this.order.length}.js`], author, committer);
    this.newEvent("commit");
    return this.head;
  }

  /** `main` moves by one commit that the branch does not have. */
  mainMoves() {
    this.main = this.newCommit("claude", [this.main], [`docs/main-${this.order.length}.md`]);
    this.newEvent("main");
    return this.main;
  }

  /** The builder merges `main` into the branch. */
  mergeMain(vendor = this.build) {
    this.head = this.newCommit(vendor, [this.head, this.main], []);
    this.newEvent("commit");
    return this.head;
  }

  /** For the validator's cases only: stand on an earlier commit, as another line of work would. */
  standOn(sha) {
    this.head = sha;
    this.newEvent("commit");
    return sha;
  }

  ancestors(sha) {
    const known = this.ancestry.get(sha);
    if (known) return known;
    const commit = this.commits.get(sha);
    if (!commit) return null;
    const set = new Set([sha]);
    for (const parent of commit.parents) for (const earlier of this.ancestors(parent)) set.add(earlier);
    this.ancestry.set(sha, set);
    return set;
  }

  /** The commits in `tip` that are in neither `from` nor `main`, oldest first: what a Pass 1.7 record owes. */
  owed(from, tip, main = this.main) {
    const [skip, base, all] = [this.ancestors(from), this.ancestors(main), this.ancestors(tip)];
    return this.order.filter((sha) => all.has(sha) && !skip.has(sha) && !base.has(sha));
  }

  /** The paths changed between `main` and `sha`: the manifest a coverage record counts. */
  manifest(sha, main = this.main) {
    const [base, all] = [this.ancestors(main), this.ancestors(sha)];
    return [...new Set(this.order.filter((item) => all.has(item) && !base.has(item)).flatMap((item) => this.commits.get(item).files))];
  }

  findingList(omit = []) {
    return [...this.findings].filter(([id]) => !omit.includes(id)).map(([id, finding]) => ({ id, ...finding }));
  }

  /**
   * Post a pass's comment. By default the record is the one keel's rules ask of that pass at the
   * current head. Options bend it, one thing at a time, for the faulty reviews:
   *   seat       fields of the seat to change (runtime, model, effort; observed and source, which
   *              are what the session reports of the model; observedEffort, the same of the effort)
   *   open       { F2: "should-fix" } findings this record opens
   *   set        { F1: { status: "fixed" } } findings this record changes
   *   omit       ids this record leaves out; findings replaces the whole list
   *   input, output, commits, reread, coverage, verdict
   *   correct    a Pass 1.7 correction: the SHAs of this pass's last record, and no `reread`
   *   extra      fields merged into the record; without removes fields
   *   login      the account that posts the comment
   *   body       the whole comment body, instead of the usual one
   */
  post(pass, options = {}) {
    const seat = { ...this.seats[SEAT_OF_PASS[pass]], ...options.seat };
    for (const [id, severity] of Object.entries(options.open ?? {})) this.findings.set(id, { severity, status: "open" });
    for (const [id, change] of Object.entries(options.set ?? {})) this.findings.set(id, { ...this.findings.get(id), ...change });
    const prior = this.last.get(pass);
    const writes = pass === "1.7";
    const again = options.correct ? prior : undefined;
    const input = options.input ?? again?.input_sha ?? (writes ? (prior?.output_sha ?? this.firstRead ?? this.head) : this.head);
    const output = options.output ?? again?.output_sha ?? this.head;
    const range = prior && prior.input_sha === input && prior.output_sha === output;
    const reread = options.reread ?? Boolean(prior && !range);
    const brief = pass === "0" || pass === "1.5";
    const record = {
      seat_record: 1,
      schema_version: "1.2",
      pr: this.pr,
      pass,
      ...(reread ? { reread: true } : {}),
      runtime: seat.runtime,
      model: observed(seat.model, seat.observed, seat.source),
      effort: observed(seat.effort, seat.observedEffort, undefined),
      route: { recommended_by: "AGENTS.md", confirmed_by: null },
      posted_by: POSTED_BY,
      input_sha: input,
      output_sha: output,
      commits: options.commits ?? (writes ? this.owed(input, output) : []),
      findings: brief ? [] : (options.findings ?? this.findingList(options.omit)),
      verdict: options.verdict ?? READ_ONLY_VERDICT[pass] ?? (this.findingList().some(({ status }) => status === "open") ? "mergeable after fixes" : "mergeable"),
    };
    const marked = pass === "1" || pass === "2.5";
    if (options.coverage !== null && (marked || options.coverage)) {
      const paths = this.manifest(input);
      record.coverage = options.coverage ?? { total: paths.length, reviewed: paths.length, skipped: [] };
    }
    Object.assign(record, options.extra);
    for (const field of options.without ?? []) delete record[field];
    if (pass === "1" && this.firstRead === null) this.firstRead = output;
    this.last.set(pass, record);
    const id = 1000 + this.comments.length;
    const comment = {
      id,
      created_at: new Date((EPOCH + 86400 + this.comments.length * 60) * 1000).toISOString(),
      html_url: `https://github.com/${REPO}/pull/${this.pr}#issuecomment-${id}`,
      user: { login: options.login ?? POSTED_BY },
      body: options.body ?? commentBody(pass, record),
    };
    this.comments.push(comment);
    const event = this.newEvent("record", { pass, reread, record, comment, url: comment.html_url });
    return event;
  }

  /** A comment that carries no record, such as a remediation check. */
  note(text = "Made-up comment without a record.") {
    const id = 1000 + this.comments.length;
    this.comments.push({
      id,
      created_at: new Date((EPOCH + 86400 + this.comments.length * 60) * 1000).toISOString(),
      html_url: `https://github.com/${REPO}/pull/${this.pr}#issuecomment-${id}`,
      user: { login: POSTED_BY },
      body: text,
    });
    return this.newEvent("note");
  }

  /** The review as GitHub would show it after an event, or at its end. */
  at(point = this.events.at(-1)?.after ?? this.start) {
    return { review: this, ...point };
  }
}

function observed(requested, seen, source) {
  const value = seen === undefined ? requested : seen;
  return { requested, observed: value, source: source ?? (value === null ? "not reported" : "session") };
}

export function commentBody(pass, record) {
  return `Made-up Pass ${pass} comment for the replay.\n\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n`;
}

function compare(review, base, tip) {
  const [before, after] = [review.ancestors(base), review.ancestors(tip)];
  if (!before || !after) throw new Error("Not Found (HTTP 404)");
  const status = base === tip ? "identical" : after.has(base) ? "ahead" : before.has(tip) ? "behind" : "diverged";
  const commits = review.order.filter((sha) => after.has(sha) && !before.has(sha)).map((sha) => review.commits.get(sha));
  const shared = review.order.filter((sha) => after.has(sha) && before.has(sha)).at(-1);
  const identity = /^(.*) <(.*)>$/;
  return {
    status,
    total_commits: commits.length,
    base_commit: { sha: base },
    merge_base_commit: { sha: shared },
    commits: commits.map((commit) => ({
      sha: commit.sha,
      parents: commit.parents.map((sha) => ({ sha })),
      // As GitHub gives a commit: who wrote it and who committed it, each as a name and an address.
      commit: {
        author: { name: commit.author.match(identity)[1], email: commit.author.match(identity)[2] },
        committer: { name: commit.committer.match(identity)[1], email: commit.committer.match(identity)[2] },
      },
    })),
    files: [...new Set(commits.flatMap((commit) => commit.files))].map((filename) => ({ filename, status: "modified" })),
  };
}

/**
 * The `gh` object for one moment of a made-up review. `seen`, when given, collects each read and
 * its answer, so the same answers can be served to the pinned command itself.
 */
export function madeUpGitHub({ review, head, main, comments }, seen) {
  const prefix = `/repos/${REPO}`;
  const answer = (path) => {
    if (path === `${prefix}/pulls/${review.pr}`) {
      return { number: review.pr, head: { sha: head }, base: { ref: BASE_REF, sha: review.start.main }, merged: false, merge_commit_sha: null };
    }
    if (path === `${prefix}/commits/${encodeURIComponent(`heads/${BASE_REF}`)}`) return { sha: main };
    if (path === `${prefix}/issues/${review.pr}/comments?per_page=100`) return review.comments.slice(0, comments);
    const range = path.match(/^\/repos\/made-up\/review\/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})(\?per_page=100)?$/);
    if (range) return compare(review, range[1], range[2]);
    throw new Error(`the made-up GitHub has no answer for ${path}`);
  };
  return {
    async get(path, options) {
      const value = answer(path);
      seen?.push({ path, paginate: options?.paginate === true, value });
      return value;
    },
  };
}
