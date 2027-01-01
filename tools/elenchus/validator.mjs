/**
 * The validator's rules: what a seat-record comment must hold before it is posted, as a list of
 * named conditions (docs/specs/s00.3-seat-records.md, Scope 3), and how the command's arguments
 * are read. `validate.mjs` is the command that seats run; the replay imports this module to run
 * the same rules on its made-up comments, to drop each condition in turn, and to change this
 * file's text one part at a time (replay-parts.mjs).
 *
 * It reads a comment with the pinned elenchus package's own extractor and schema, reads
 * `.elenchus.json`, and asks Git which commits a Pass 1.7 record owes. It makes no request, and
 * neither does the Git it starts.
 *
 * The repository it asks is the one of the clone this file sits in, named to Git by its path, and
 * no other: not the one of the folder the command is run from, not one that a variable in the
 * caller's environment names, and not one around a folder that holds none of its own, which is
 * refused. It believes that repository's commits and its one ref `refs/remotes/origin/main`, the
 * commit that the ref itself holds and never what another ref of a like name holds. It believes
 * nothing that stands in for them: Git's replacement objects, grafts and commit-graph files are
 * not read, and a shallow clone is refused, since its Git cannot list every commit. No name of
 * the caller's environment that starts with `GIT_` reaches that Git but two, named below with
 * their reasons, so none says where the refs or the objects are, or what Git reads in their place.
 *
 * That is what it guarantees, and no more. The other names of the caller's environment reach that
 * Git, and it trusts what they lead to without a check: `PATH`, which says which `git` runs, and
 * `HOME` and `XDG_CONFIG_HOME`, which say where the seat's own Git settings are. So it trusts
 * that `git`; those settings, and the system-wide ones unless `GIT_CONFIG_NOSYSTEM` is set to a
 * true value, such as `1`, but for the few that every call here sets itself (GIT_OPTIONS);
 * `origin/main` as last fetched; and the clone's own objects as Git reads them. A program named
 * `git` that stands before the real one on `PATH` answers in its place, and a setting that Git
 * cannot read makes every call fail.
 */
import { spawnSync } from "node:child_process";
import { devNull } from "node:os";
import { join } from "node:path";
import {
  extractRecord,
  hasUnreadJsonFence,
  readConfig,
  repoRoot,
  requiredFields,
  validateSeatRecord,
  vendorForRuntime,
} from "./pinned.mjs";

export const POSTED_BY = "BeniCheni";
export const BRIEF_PASSES = ["0", "1.5"];
export const REWORK_PASS = "1.7";
export const BRIEF_VERDICT = "brief delivered";
const RECOMMENDED_BY = ["AGENTS.md", "PM", null];
const CONFIRMED_BY = ["Beni", null];
const BRIEF_EXTRAS = ["posted_by", "reread"];
const FINDING_ID = /^F[1-9][0-9]*$/;
const FULL_SHA = /^[0-9a-f]{40}$/i;
const PR_NUMBER = /^[1-9][0-9]*$/;

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function show(value) {
  return value === undefined ? "absent" : JSON.stringify(value);
}

function sameSha(left, right) {
  return typeof left === "string" && typeof right === "string" && left.toLowerCase() === right.toLowerCase();
}

function sameRange(left, right) {
  return sameSha(left.input_sha, right.input_sha) && sameSha(left.output_sha, right.output_sha);
}

/** What a comment holds: its record, and what is wrong with its block or with the record's shape. */
export function readComment(text) {
  const raw = extractRecord(text);
  if (raw === null) return { record: null, block: "holds no json block at its end", shape: null };
  const block = hasUnreadJsonFence(text) ? "holds another json block besides the one that ends it" : null;
  let value;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    return { record: null, block, shape: `block is not JSON: ${error.message}` };
  }
  if (!isObject(value)) return { record: null, block, shape: "block is not a JSON object" };
  if (value.schema_version !== "1.2") {
    return { record: value, block, shape: `schema_version is ${show(value.schema_version)}, not "1.2"` };
  }
  const result = validateSeatRecord(value);
  return { record: value, block, shape: result.ok ? null : result.reason };
}

/** The Pass 1.7 records that stand, oldest first: of two with the same two SHAs the later counts. */
function chainOf(ctx) {
  if (ctx.chain) return ctx.chain;
  const usable = (record) =>
    isObject(record) && typeof record.input_sha === "string" && typeof record.output_sha === "string" && Array.isArray(record.commits);
  const earlier = ctx.earlier.map((item, index) => ({
    label: `earlier comment ${index + 1} (${item.name})`,
    ...readComment(item.text),
  }));
  const all = earlier.filter(({ record }) => usable(record)).map(({ label, record }) => ({ label, record }));
  if (usable(ctx.record)) all.push({ label: "this comment", record: ctx.record, own: true });
  const standing = all
    .filter((entry, index) => !all.slice(index + 1).some((later) => sameRange(later.record, entry.record)))
    .map((entry) => ({ ...entry, replaced: all.filter((other) => other !== entry && sameRange(other.record, entry.record)) }));
  ctx.chain = { earlier, standing, owed: new Map() };
  return ctx.chain;
}

/**
 * What every Git call here carries, whatever the caller's environment and the clone's
 * configuration hold. Replacement objects and grafts are local, and each gives a commit other
 * parents, so that Git prints fewer commits than the branch holds. Git is told to ignore the
 * first. No option turns the second off, but `GIT_GRAFT_FILE` names the one grafts file Git
 * reads, in the repository or anywhere else, so it names an empty one here. A commit-graph file
 * holds each commit's parents a second time, and Git reads them there without comparing them
 * with the commit, so it is told to read none. A clone's configuration can name the encoding
 * that `git log` writes in, and one that writes a letter another way would give an author another
 * name, so the encoding is named here. `GIT_NO_LAZY_FETCH` keeps a clone with a promisor remote
 * from fetching a commit it lacks: Git 2.45 and later know it, and an older Git would fetch.
 */
const GIT_OPTIONS = ["--no-replace-objects", "-c", "core.commitGraph=false", "-c", "i18n.logOutputEncoding=UTF-8", "-c", "log.showSignature=false", "-c", "advice.graftFileDeprecated=false"];
const GIT_ENVIRONMENT = { GIT_GRAFT_FILE: devNull, GIT_NO_LAZY_FETCH: "1" };

/**
 * Of the names in the caller's environment that start with `GIT_`, the ones that reach the Git
 * started here, each with its reason. No other does, in capital letters or small. Git reads many
 * such names, and some send it to another repository, to another store of objects or of refs, or
 * to other configuration than the clone's own: `GIT_DIR`, `GIT_COMMON_DIR`,
 * `GIT_OBJECT_DIRECTORY`, `GIT_CONFIG_COUNT` with its numbered pairs, `GIT_REFERENCE_BACKEND`,
 * which says where the refs are, and `GIT_TEST_COMMIT_GRAPH`, which makes Git read a commit-graph
 * file whatever its configuration says. `git rev-parse --local-env-vars` lists some of them and
 * not the last two (Git 2.54), and a later Git can read a name that none knows today, so a name
 * is kept out unless it is named here.
 *
 * - `GIT_CONFIG_NOSYSTEM` keeps Git from reading the machine's system-wide configuration file
 *   and does nothing else. The replay sets it, so that no machine's configuration decides a case.
 * - `GIT_TRACE2_EVENT` says where Git writes a trace of what it starts, and changes nothing that
 *   Git answers. The replay counts by it the fetches that Git starts.
 */
const GIT_NAMES_LET_THROUGH = ["GIT_CONFIG_NOSYSTEM", "GIT_TRACE2_EVENT"];

function ownEnvironment(env) {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !name.toUpperCase().startsWith("GIT_") || GIT_NAMES_LET_THROUGH.includes(name)));
}

const saidBy = (result) => {
  const detail = (result.error?.message ?? result.stderr ?? "").trim().split("\n")[0];
  return detail ? `: ${detail}` : "";
};

/**
 * One Git call. `ctx.git` says in which clone: by default the one this script sits in, with the
 * caller's environment less every name that starts with `GIT_` but the two above. What is left of
 * it is trusted: `PATH` finds the `git` that runs, and `HOME` and `XDG_CONFIG_HOME` its settings. The repository
 * is the one that the clone's own `.git` holds or names, as in a linked worktree, and Git is
 * given its path, so it looks for no other: where the folder has no `.git`, the call fails.
 */
function askGit(ctx, args) {
  const { root = repoRoot, env = process.env, spawn = spawnSync } = ctx.git;
  return spawn("git", [`--git-dir=${join(root, ".git")}`, ...GIT_OPTIONS, ...args], { cwd: root, env: { ...ownEnvironment(env), ...GIT_ENVIRONMENT }, encoding: "utf8" });
}

/**
 * The ref that `git fetch origin` moves, by its full name. Git looks for a name it is given as a
 * revision in several places, in turn: `origin/main` is also a local branch or a tag of that
 * name, and where `refs/remotes/origin/main` is missing, that full name is also the branch
 * `refs/heads/refs/remotes/origin/main` and four more refs. So the ref is looked up by itself,
 * and Git is then given the commit it holds.
 */
const ORIGIN_MAIN = "refs/remotes/origin/main";

/**
 * Why the clone's Git cannot list what a record owes, or null. A shallow clone lacks the history
 * behind its cut, so a commit that reaches the head only through a merged side branch is not
 * printed there, and a record that leaves it out would look complete.
 */
function unreadable(ctx) {
  const chain = chainOf(ctx);
  if (chain.unreadable !== undefined) return chain.unreadable;
  const result = askGit(ctx, ["rev-parse", "--is-shallow-repository"]);
  const answer = result.error || result.status !== 0 ? null : result.stdout.trim();
  if (answer === "true") chain.unreadable = "this clone is shallow, so its Git cannot list every commit a record owes; run git fetch --unshallow origin";
  else if (answer !== "false") chain.unreadable = `git rev-parse --is-shallow-repository did not say whether this clone holds its whole history${saidBy(result)}`;
  else chain.unreadable = null;
  return chain.unreadable;
}

/** The commit that `refs/remotes/origin/main` holds, `{ sha }`, or `{ error }` where this clone has no such branch. */
function originMain(ctx) {
  const chain = chainOf(ctx);
  if (chain.main) return chain.main;
  // `for-each-ref` matches the name as it is written, or as a folder of refs, and never as a revision.
  const result = askGit(ctx, ["for-each-ref", "--format=%(refname)%09%(objectname)%09%(symref)", ORIGIN_MAIN]);
  if (result.error || result.status !== 0) {
    chain.main = { error: `git for-each-ref ${ORIGIN_MAIN} failed, so what is on main is not known` };
    return chain.main;
  }
  const found = result.stdout.split("\n").map((line) => line.split("\t")).find(([name]) => name === ORIGIN_MAIN);
  if (!found) chain.main = { error: `this clone has no ${ORIGIN_MAIN}, so what is on main is not known; run git fetch origin` };
  else if (found[2]) {
    chain.main = { error: `${ORIGIN_MAIN} is a symbolic ref to ${found[2]} here, not the branch that git fetch origin moves; delete it and run git fetch origin` };
  } else if (!FULL_SHA.test(found[1])) chain.main = { error: `${ORIGIN_MAIN} holds ${show(found[1])}, not a full SHA` };
  else chain.main = { sha: found[1] };
  return chain.main;
}

/** The commits `git log <input_sha>..<output_sha> --not origin/main` prints, with their authors. */
function owedBy(ctx, record) {
  const chain = chainOf(ctx);
  const key = `${record.input_sha}..${record.output_sha}`.toLowerCase();
  if (chain.owed.has(key)) return chain.owed.get(key);
  let answer;
  if (!FULL_SHA.test(record.input_sha) || !FULL_SHA.test(record.output_sha)) {
    answer = { commits: [], error: `${key} is not two full SHAs` };
  } else if (unreadable(ctx)) {
    answer = { commits: [], error: unreadable(ctx) };
  } else if (originMain(ctx).error) {
    answer = { commits: [], error: originMain(ctx).error };
  } else {
    const result = askGit(ctx, ["log", "--format=%H%x09%an <%ae>", key, "--not", originMain(ctx).sha]);
    if (result.error || result.status !== 0) {
      const detail = (result.error?.message ?? result.stderr ?? "").trim().split("\n")[0];
      answer = { commits: [], error: `git log ${key} --not origin/main failed${detail ? `: ${detail}` : ""}` };
    } else {
      const commits = result.stdout.split("\n").filter(Boolean).map((line) => {
        const tab = line.indexOf("\t");
        return { sha: line.slice(0, tab), author: line.slice(tab + 1) };
      });
      answer = { commits, error: null };
    }
  }
  chain.owed.set(key, answer);
  return answer;
}

function hasChainArguments(ctx) {
  return ctx.args.first !== undefined && ctx.args.vendor !== undefined && Object.hasOwn(ctx.config.vendors, ctx.args.vendor);
}

const always = () => true;
const hasRecord = (ctx) => ctx.record !== null;
const isBrief = (ctx) => hasRecord(ctx) && BRIEF_PASSES.includes(ctx.args.pass);
const doesNotWrite = (ctx) => hasRecord(ctx) && (ctx.pass?.seat_kind === "read-only" || ctx.pass?.seat_kind === "none");
const isRework = (ctx) => hasRecord(ctx) && ctx.args.pass === REWORK_PASS;
const hasChain = (ctx) => isRework(ctx) && hasChainArguments(ctx);

/** The vendor whose runtime a record names, as `.elenchus.json` lists it, or null. */
function vendorOf(config, runtime) {
  return typeof runtime === "string" ? vendorForRuntime(config, runtime) : null;
}

/** The models or efforts `.elenchus.json` lists for a vendor, or for all of them where a runtime names none. */
function listedValues(config, vendor, field) {
  const tables = vendor ? [vendor.vendor[field]] : Object.values(config.vendors).map((entry) => entry[field]);
  return {
    requested: new Set(tables.flatMap((table) => Object.keys(table))),
    observed: new Set(tables.flatMap((table) => Object.values(table).flat())),
  };
}

function unlisted(ctx, field, table) {
  const value = ctx.record[field];
  if (!isObject(value)) return [`${field} is ${show(value)}`];
  const listed = listedValues(ctx.config, ctx.vendor, table);
  const whose = ctx.vendor ? `for ${ctx.record.runtime}` : "for any runtime";
  const reasons = [];
  if (!listed.requested.has(value.requested)) {
    reasons.push(`${field}.requested ${show(value.requested)} is not one .elenchus.json lists ${whose}`);
  }
  if (value.observed !== null && !listed.observed.has(value.observed)) {
    reasons.push(`${field}.observed ${show(value.observed)} is not one .elenchus.json lists ${whose}`);
  }
  return reasons;
}

function wrongSource(ctx, field) {
  const value = ctx.record[field];
  if (!isObject(value)) return [];
  const expected = value.observed === null ? "not reported" : "session";
  if (value.source === expected) return [];
  return [`${field}.source is ${show(value.source)}; with ${field}.observed ${show(value.observed)} it is "${expected}"`];
}

/** Who chose a route and who confirmed it: `route` and `next_route` are held to the same values. */
function wrongRecommendedBy(route, name) {
  const value = route?.recommended_by;
  return RECOMMENDED_BY.includes(value) ? [] : [`${name}.recommended_by is ${show(value)}, not "AGENTS.md", "PM" or null`];
}

function wrongConfirmedBy(route, name) {
  const value = route?.confirmed_by;
  return CONFIRMED_BY.includes(value) ? [] : [`${name}.confirmed_by is ${show(value)}, not "Beni" or null`];
}

/**
 * The rules that a record can break by itself, whatever its PR, its pass and its commits are.
 * The comment under check is held to each under the rule's own name. Every earlier Pass 1.7
 * record that stands is held to all of them too, under `earlier-records`: `ctx.record` and
 * `ctx.vendor` are then that record's.
 */
const ALONE = {
  "posted-by": (ctx) => (ctx.record.posted_by === POSTED_BY ? [] : [`posted_by is ${show(ctx.record.posted_by)}, not "${POSTED_BY}"`]),
  "recommended-by": (ctx) => wrongRecommendedBy(ctx.record.route, "route"),
  "confirmed-by": (ctx) => wrongConfirmedBy(ctx.record.route, "route"),
  runtime: (ctx) => (ctx.vendor ? [] : [`runtime ${show(ctx.record.runtime)} is not one .elenchus.json lists`]),
  model: (ctx) => unlisted(ctx, "model", "models"),
  effort: (ctx) => unlisted(ctx, "effort", "efforts"),
  source: (ctx) => [...wrongSource(ctx, "model"), ...wrongSource(ctx, "effort")],
  "finding-ids": (ctx) => {
    const findings = Array.isArray(ctx.record.findings) ? ctx.record.findings : [];
    return findings
      .filter((finding) => typeof finding?.id !== "string" || !FINDING_ID.test(finding.id))
      .map((finding) => `finding id ${show(finding?.id)} is not F and a number`);
  },
  // The route a record proposes for the next pass is held to what a record says of its own.
  "next-route": (ctx) => {
    const next = ctx.record.next_route;
    if (next === undefined) return [];
    if (!isObject(next)) return [`next_route is ${show(next)}`];
    const vendor = vendorOf(ctx.config, next.runtime);
    const whose = vendor ? `for ${next.runtime}` : "for any runtime";
    const reasons = vendor ? [] : [`next_route.runtime ${show(next.runtime)} is not one .elenchus.json lists`];
    for (const [field, table] of [["model", "models"], ["effort", "efforts"]]) {
      if (listedValues(ctx.config, vendor, table).requested.has(next[field])) continue;
      reasons.push(`next_route.${field} ${show(next[field])} is not one .elenchus.json lists ${whose}`);
    }
    return [...reasons, ...wrongRecommendedBy(next, "next_route"), ...wrongConfirmedBy(next, "next_route")];
  },
};
const alone = (id) => ({ id, when: hasRecord, check: ALONE[id] });

/**
 * Every condition of Scope 3, in its order. `listed` is what a standing Pass 1.7 record counts
 * as listed: its own `commits`. The replay swaps it to plant a fault, and drops one condition at
 * a time, to show that its cases notice. `next-route` is part of the spec's "`runtime` and every
 * model and effort are ones `.elenchus.json` lists", for the route a record proposes.
 */
export function conditions({ listed = (entry) => entry.record.commits } = {}) {
  return [
    {
      id: "one-block",
      when: always,
      check: (ctx) => (ctx.comment.block ? [`the comment ${ctx.comment.block}`] : []),
    },
    {
      id: "schema",
      when: always,
      check: (ctx) => (ctx.comment.shape ? [`the record is not valid under schema v1.2: ${ctx.comment.shape}`] : []),
    },
    {
      id: "pr",
      when: hasRecord,
      check: (ctx) => (ctx.record.pr === ctx.args.pr ? [] : [`pr is ${show(ctx.record.pr)}; the PR given is ${ctx.args.pr}`]),
    },
    {
      id: "pass",
      when: hasRecord,
      check: (ctx) => (ctx.record.pass === ctx.args.pass ? [] : [`pass is ${show(ctx.record.pass)}; the pass given is "${ctx.args.pass}"`]),
    },
    {
      id: "pass-configured",
      when: hasRecord,
      check: (ctx) => (ctx.pass ? [] : [`pass "${ctx.args.pass}" is not in .elenchus.json`]),
    },
    {
      id: "output-sha",
      when: hasRecord,
      check: (ctx) =>
        sameSha(ctx.record.output_sha, ctx.args.head) ? [] : [`output_sha is ${show(ctx.record.output_sha)}; the head given is ${ctx.args.head}`],
    },
    alone("posted-by"),
    alone("recommended-by"),
    alone("confirmed-by"),
    alone("runtime"),
    alone("model"),
    alone("effort"),
    alone("source"),
    {
      id: "coverage",
      when: (ctx) => hasRecord(ctx) && Boolean(ctx.pass?.coverage),
      check: (ctx) => (isObject(ctx.record.coverage) ? [] : [`pass "${ctx.args.pass}" is marked for coverage and the record gives none`]),
    },
    {
      id: "no-commits",
      when: doesNotWrite,
      check: (ctx) => {
        const commits = ctx.record.commits;
        if (Array.isArray(commits) && commits.length === 0) return [];
        return [`pass "${ctx.args.pass}" does not write, and commits is ${show(commits)}`];
      },
    },
    {
      id: "same-sha",
      when: doesNotWrite,
      check: (ctx) =>
        sameSha(ctx.record.input_sha, ctx.record.output_sha)
          ? []
          : [`pass "${ctx.args.pass}" does not write, and input_sha ${show(ctx.record.input_sha)} is not output_sha ${show(ctx.record.output_sha)}`],
    },
    alone("finding-ids"),
    alone("next-route"),
    {
      id: "brief-findings",
      when: isBrief,
      check: (ctx) => {
        const findings = ctx.record.findings;
        if (Array.isArray(findings) && findings.length === 0) return [];
        return [`a Pass ${ctx.args.pass} record has no findings, and this one has ${Array.isArray(findings) ? findings.length : show(findings)}`];
      },
    },
    {
      id: "brief-verdict",
      when: isBrief,
      check: (ctx) =>
        ctx.record.verdict === BRIEF_VERDICT ? [] : [`a Pass ${ctx.args.pass} record's verdict is "${BRIEF_VERDICT}", not ${show(ctx.record.verdict)}`],
    },
    {
      id: "brief-fields",
      when: isBrief,
      check: (ctx) => {
        const allowed = new Set([...requiredFields, ...BRIEF_EXTRAS]);
        const extra = Object.keys(ctx.record).filter((key) => !allowed.has(key));
        if (extra.length === 0) return [];
        return [`a Pass ${ctx.args.pass} record holds only the schema's required fields, posted_by and reread; this one also has ${extra.join(", ")}`];
      },
    },
    {
      id: "chain-arguments",
      when: isRework,
      check: (ctx) => {
        if (ctx.args.first === undefined || ctx.args.vendor === undefined) {
          return ["a Pass 1.7 record is checked with <first>, the head the first Pass 1 read, and <vendor>, the builder's"];
        }
        if (Object.hasOwn(ctx.config.vendors, ctx.args.vendor)) return [];
        return [`vendor "${ctx.args.vendor}" is not in .elenchus.json (${Object.keys(ctx.config.vendors).join(", ")})`];
      },
    },
    {
      id: "earlier-records",
      when: hasChain,
      check: (ctx) => {
        const { earlier, standing } = chainOf(ctx);
        // Every earlier comment, replaced or not, is a v1.2 Pass 1.7 record of this PR in one block.
        const each = earlier.flatMap((entry) => {
          const reasons = [];
          if (entry.block) reasons.push(`${entry.label} ${entry.block}`);
          if (entry.shape) reasons.push(`${entry.label} is not valid under schema v1.2: ${entry.shape}`);
          if (entry.record && entry.record.pr !== ctx.args.pr) reasons.push(`${entry.label} is of PR ${show(entry.record.pr)}, not ${ctx.args.pr}`);
          if (entry.record && entry.record.pass !== REWORK_PASS) reasons.push(`${entry.label} is a pass ${show(entry.record.pass)} record, not "${REWORK_PASS}"`);
          return reasons;
        });
        // One that stands is also held to the rules a record can break by itself. One that a later
        // comment with the same two SHAs replaces is not, so that a correction clears it.
        const standingAlone = standing.filter(({ own }) => !own).flatMap(({ label, record }) => {
          const theirs = { ...ctx, record, vendor: vendorOf(ctx.config, record.runtime) };
          return Object.values(ALONE).flatMap((check) => check(theirs)).map((reason) => `${label}: ${reason}`);
        });
        return [...each, ...standingAlone];
      },
    },
    {
      id: "chain-start",
      when: hasChain,
      check: (ctx) => {
        const first = chainOf(ctx).standing[0];
        if (!first || sameSha(first.record.input_sha, ctx.args.first)) return [];
        return [`the first Pass 1.7 record, ${first.label}, starts at ${first.record.input_sha}, not at <first> ${ctx.args.first}`];
      },
    },
    {
      id: "chain-link",
      when: hasChain,
      check: (ctx) => {
        const { standing } = chainOf(ctx);
        return standing.slice(1).flatMap((entry, index) => {
          const before = standing[index];
          if (sameSha(entry.record.input_sha, before.record.output_sha)) return [];
          return [`${entry.label} starts at ${entry.record.input_sha}, not where ${before.label} ended, ${before.record.output_sha}`];
        });
      },
    },
    {
      id: "chain-end",
      when: hasChain,
      check: (ctx) => {
        const last = chainOf(ctx).standing.at(-1);
        if (!last || sameSha(last.record.output_sha, ctx.args.head)) return [];
        return [`the last Pass 1.7 record, ${last.label}, ends at ${last.record.output_sha}, not at <head> ${ctx.args.head}`];
      },
    },
    {
      id: "chain-commits",
      when: hasChain,
      check: (ctx) =>
        chainOf(ctx).standing.flatMap((entry) => {
          const owed = owedBy(ctx, entry.record);
          if (owed.error) return [`${entry.label}: ${owed.error}`];
          const counted = listed(entry).map((sha) => String(sha).toLowerCase());
          const expected = owed.commits.map(({ sha }) => sha.toLowerCase());
          const missing = expected.filter((sha) => !counted.includes(sha));
          const extra = [...new Set(counted.filter((sha) => !expected.includes(sha)))];
          const twice = [...new Set(counted.filter((sha, index) => counted.indexOf(sha) !== index))];
          const range = `git log ${entry.record.input_sha}..${entry.record.output_sha} --not origin/main`;
          const reasons = [];
          if (missing.length) reasons.push(`${entry.label} leaves out ${missing.join(", ")}, which ${range} prints`);
          if (extra.length) reasons.push(`${entry.label} lists ${extra.join(", ")}, which ${range} does not print`);
          if (twice.length) reasons.push(`${entry.label} lists ${twice.join(", ")} more than once`);
          return reasons;
        }),
    },
    {
      id: "chain-authors",
      when: hasChain,
      check: (ctx) => {
        const authors = ctx.config.vendors[ctx.args.vendor].authors;
        return chainOf(ctx).standing.flatMap((entry) =>
          owedBy(ctx, entry.record).commits
            .filter(({ author }) => !authors.includes(author))
            .map(({ sha, author }) => `${entry.label}: commit ${sha} is by "${author}", not an author .elenchus.json lists for ${ctx.args.vendor}`));
      },
    },
    {
      id: "chain-runtime",
      when: hasChain,
      check: (ctx) => {
        const runtimes = ctx.config.vendors[ctx.args.vendor].runtimes;
        return chainOf(ctx).standing
          .filter(({ record }) => !runtimes.includes(record.runtime))
          .map(({ label, record }) => `${label}: runtime ${show(record.runtime)} is not one of ${ctx.args.vendor}'s (${runtimes.join(", ")})`);
      },
    },
  ];
}

export const CONDITIONS = conditions();

/**
 * The command's arguments: `<comment file> <PR> <pass> <head> [<first> <vendor> <earlier comment
 * file>...]`. Returns what they name, or `{ problem }` where they cannot be used: a line that says
 * why, or an empty one where too few were given. The command then checks nothing and exits 2.
 */
export function readArguments(argv) {
  if (argv.length < 4) return { problem: "" };
  const [file, pr, pass, head, first, vendor, ...earlier] = argv;
  if (!PR_NUMBER.test(pr)) return { problem: `<PR> is the pull request's number, not ${pr}` };
  if (!FULL_SHA.test(head)) return { problem: `<head> is a full 40-digit SHA, not ${head}` };
  if (pass !== REWORK_PASS && argv.length > 4) return { problem: "only a Pass 1.7 record takes <first>, <vendor> and earlier comment files" };
  if (first !== undefined && !FULL_SHA.test(first)) return { problem: `<first> is a full 40-digit SHA, not ${first}` };
  return { file, pr: Number(pr), pass, head, first, vendor, earlier };
}

/**
 * input: { text, pr, pass, head, first?, vendor?, earlier?: [{ name, text }] }.
 * options: { config, conditions, git: { root, env, spawn } }, each with a default. `git` is for the
 * replay, whose made-up commits are in a temporary repository: the clone to ask, the caller's
 * environment, and what starts Git. What is asked of Git, with which options and under which
 * environment, is set above.
 * Returns { ok, reasons: [{ id, message }] }, every reason found.
 */
export function validate(input, options = {}) {
  const config = options.config ?? readConfig();
  const comment = readComment(input.text);
  const record = comment.record;
  const ctx = {
    comment,
    record,
    args: { pr: input.pr, pass: input.pass, head: input.head, first: input.first, vendor: input.vendor },
    earlier: input.earlier ?? [],
    config,
    git: options.git ?? {},
    pass: config.passes.find(({ id }) => id === input.pass) ?? null,
    vendor: record ? vendorOf(config, record.runtime) : null,
  };
  const reasons = [];
  for (const condition of options.conditions ?? CONDITIONS) {
    if (!condition.when(ctx)) continue;
    for (const message of condition.check(ctx)) reasons.push({ id: condition.id, message });
  }
  return { ok: reasons.length === 0, reasons };
}
