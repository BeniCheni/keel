/**
 * The validator with one part changed. Each entry is one exact edit of `validator.mjs` as it
 * ships: a value it accepts taken away or one it refuses let in, a field or a pass left out, a
 * comparison loosened, or one of two facts read in place of the other where most made-up records
 * and commits hold the two as one value (the twin facts, near the end), or a list read at its
 * ends alone where a rule has to read all of it (any place, near the end), or with one place
 * skipped where the list has four, or three, items, or where one record owes one to four commits
 * (every place, at the end). The last parts
 * leave one side of a model or an effort unchecked on one pass at a time, and make the result's
 * `ok` say something else than its reasons. The replay loads the edited text as a module and runs
 * the validator's own cases on it (replay-validator.mjs); a part that no case holds prints
 * `SURVIVED`.
 *
 * Some changes are left out, each because no case can tell it from the validator as it ships:
 * - nothing a caller sees moves: `<first>` without `<vendor>` is refused under chain-arguments
 *   either way, since no vendor is named `undefined`; three arguments are refused either way,
 *   since the head is then missing; and the command cannot be given `<vendor>` without `<first>`;
 * - nothing moves under keel's configuration: an observed model or effort looked up among the
 *   requested names, which `.elenchus.json` lists as the same names; coverage asked only where a
 *   pass says `required`, the one word it uses; and the read-only rules asked of every pass that
 *   is not `writing`, where it has no fourth kind;
 * - the record is refused under the same condition either way: a `for-each-ref` that fails read
 *   as one that found no ref, and a `schema_version` written as the number 1.2 read as the text;
 * - the made-up commits are not signed, so `log.showSignature` left on changes no answer;
 * - Git reads nothing else for it: of the names kept out of its environment, `GIT_DIR` let
 *   through, since the repository is named on the command line, which Git takes first;
 *   `GIT_GRAFT_FILE`, which is set anew on every call, and `GIT_NO_REPLACE_OBJECTS`, which the
 *   option on every call sets; `GIT_REPLACE_REF_BASE`, which is read only with replacement
 *   objects; `GIT_CONFIG`, `GIT_INDEX_FILE`, `GIT_PREFIX` and `GIT_IMPLICIT_WORK_TREE`, which none
 *   of the three calls reads; the numbered `GIT_CONFIG_KEY_` and `GIT_CONFIG_VALUE_` names, which
 *   Git reads only up to a count that is kept out; and any other name, one by one, since no case
 *   sets it: only the nine below, whose arrival a case notices, have a part of their own.
 *
 * A part that no case in process notices is tried once more through the command, on a copy of the
 * tool with that part changed (replay.mjs), since some parts decide only what the command does.
 *
 * An edit's `from` text has to be in `validator.mjs` exactly once. When that file changes, an edit
 * that no longer fits stops the run, so this list cannot fall behind it unnoticed.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SOURCE = fileURLToPath(new URL("./validator.mjs", import.meta.url));
const PINNED = new URL("./pinned.mjs", import.meta.url).href;

function part(condition, what, from, to) {
  return { name: `${condition}: ${what}`, from, to };
}

// The same line serves several edits below.
const OBSERVED = "if (value.observed !== null && !listed.observed.has(value.observed)) {";
const REQUESTED = "if (!listed.requested.has(value.requested)) {";
const SOURCE_IS = "  if (value.source === expected) return [];";
const EXTRA = "filter((key) => !allowed.has(key))";
const FINDING = "/^F[1-9][0-9]*$/";
const SHA = "/^[0-9a-f]{40}$/i";
const RECOMMENDED = 'const RECOMMENDED_BY = ["AGENTS.md", "PM", null];';
const CONFIRMED = 'const CONFIRMED_BY = ["Beni", null];';
const COVERAGE = "hasRecord(ctx) && Boolean(ctx.pass?.coverage),";
const NO_COMMITS = "if (Array.isArray(commits) && commits.length === 0) return [];";
const SAME_SHA = "sameSha(ctx.record.input_sha, ctx.record.output_sha)\n";
const ALONE_EACH = "return Object.values(ALONE).flatMap((check) => check(theirs))";
const AUTHOR = "!authors.includes(author)";
const NEXT_FIELDS = 'for (const [field, table] of [["model", "models"], ["effort", "efforts"]]) {';
// A list read at its two ends only: what a rule that reads a list must not be.
const ENDS = ".filter((item, index, all) => index === 0 || index === all.length - 1)";
const EACH_EARLIER = "const each = earlier.flatMap((entry) => {";
const EACH_STANDING = "const standingAlone = standing.filter(({ own }) => !own).flatMap(";
const AUTHORS_OF = "return chainOf(ctx).standing.flatMap((entry) =>\n          owedBy";
const COMMITS_OF = "owedBy(ctx, entry.record).commits\n            .filter(";
const RUNTIME_OF = ".filter(({ record }) => !runtimes";
const MISSING = "const missing = expected.filter(";
const LISTED_EXTRA = "counted.filter((sha) => !expected.includes(sha))";
const LISTED_TWICE = "counted.filter((sha, index) => counted.indexOf(sha) !== index)";
const REPLACED_BY = "!all.slice(index + 1).some";
const FINDINGS = ".filter((finding) => typeof finding?.id";
const FIELDS = "const extra = Object.keys(ctx.record).filter(";
const GIT_ENV = 'const GIT_ENVIRONMENT = { GIT_GRAFT_FILE: devNull, GIT_NO_LAZY_FETCH: "1" };';
// The names that start with `GIT_` and reach Git, and the rule that keeps every other out.
const LET_THROUGH = 'const GIT_NAMES_LET_THROUGH = ["GIT_CONFIG_NOSYSTEM", "GIT_TRACE2_EVENT"];';
const KEPT_OUT = '!name.toUpperCase().startsWith("GIT_") || GIT_NAMES_LET_THROUGH.includes(name)';
// The names whose arrival at Git a case notices. The others are among the changes left out (the header).
const NAMES_HELD = ["GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_OBJECT_DIRECTORY", "GIT_WORK_TREE", "GIT_SHALLOW_FILE", "GIT_COMMON_DIR", "GIT_REFERENCE_BACKEND", "GIT_TEST_COMMIT_GRAPH"];
// The rule as it was: only the names that `git rev-parse --local-env-vars` lists are kept out (Git 2.54), and the numbered pairs.
const LISTED_ONLY = '!["GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_OBJECT_DIRECTORY", "GIT_DIR", "GIT_WORK_TREE", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE", "GIT_INDEX_FILE", "GIT_NO_REPLACE_OBJECTS", "GIT_REPLACE_REF_BASE", "GIT_PREFIX", "GIT_SHALLOW_FILE", "GIT_COMMON_DIR"].includes(name) && !/^GIT_CONFIG_(?:KEY|VALUE)_[0-9]+$/.test(name)';
const BRIEF_OPTIONAL = ["runtime_version", "session", "mode", "next_route", "coverage", "not_verified", "retries"];
const NOT_WRITING = [["Pass 0", '"0"'], ["Pass 1", '"1"'], ["Pass 1.5", '"1.5"'], ["Pass 2", '"2"'], ["Pass 2.5", '"2.5"'], ["Pass 3", '"3"']];
const ALONE_RULES = ["posted-by", "recommended-by", "confirmed-by", "runtime", "model", "effort", "source", "finding-ids", "next-route"];
const ALONE_WHEN = "const alone = (id) => ({ id, when: hasRecord, check: ALONE[id] });";
const EVERY_PASS = [...NOT_WRITING, ["Pass 1.7", '"1.7"']];
// The three rules of every pass that are written out among the conditions: the comparison each makes.
const OWN_CHECK = [["pr", "ctx.record.pr === ctx.args.pr ?"], ["pass", "ctx.record.pass === ctx.args.pass ?"], ["output-sha", "sameSha(ctx.record.output_sha, ctx.args.head) ?"]];
const RECOMMENDED_IS = "return RECOMMENDED_BY.includes(value) ? []";
const CONFIRMED_IS = "return CONFIRMED_BY.includes(value) ? []";
const trimmed = "(typeof value === \"string\" ? value.trim() : value)";
// The lines that the twin-fact edits below share.
const LOG_FORMAT = '"--format=%H%x09%an <%ae>"';
const LOG_CALL = 'askGit(ctx, ["log", "--format=%H%x09%an <%ae>", key,';
const RANGE = "const key = `${record.input_sha}..${record.output_sha}`.toLowerCase();";
const EARLIER_AS = "const theirs = { ...ctx, record, vendor: vendorOf(ctx.config, record.runtime) };";
const DOES_NOT_WRITE = 'const doesNotWrite = (ctx) => hasRecord(ctx) && (ctx.pass?.seat_kind === "read-only" || ctx.pass?.seat_kind === "none");';
const CHAIN_START = "if (!first || sameSha(first.record.input_sha, ctx.args.first)) return [];";
const CHAIN_LINK = "if (sameSha(entry.record.input_sha, before.record.output_sha)) return [];";
const CHAIN_END = "if (!last || sameSha(last.record.output_sha, ctx.args.head)) return [];";
const NEXT_LISTED = "if (listedValues(ctx.config, vendor, table).requested.has(next[field])) continue;";
const SOURCES = '...wrongSource(ctx, "model"), ...wrongSource(ctx, "effort")],';
// One place of a list skipped, where the list has that many items: what the edits of every place put in.
const skipped = (count, index) => `.filter((item, index, all) => !(all.length === ${count} && index === ${index}))`;
const NTH = ["first", "second", "third", "last"];
const EACH_OF = (count) => Array.from({ length: count }, (_, index) => index);
const COMMITS_EACH = "chainOf(ctx).standing.flatMap((entry) => {";
const LINKS_EACH = "return standing.slice(1).flatMap((entry, index) => {";
const AUTHOR_OF = ".filter(({ author }) => !authors.includes(author))";
const RESULT = "return { ok: reasons.length === 0, reasons };";
// One side of a model or of an effort left unchecked on one pass, with `more` for what else has to hold.
const unchecked = (line, field, id, more = "") => line.replace("if (", `if (!(field === "${field}" && ctx.args.pass === ${id}${more}) && `);

export const PARTS = [
  // The comment's block and the record's shape.
  part("one-block", "a comment that does not end with its block is read as having no record to refuse", 'block: "holds no json block at its end"', "block: null"),
  part("one-block", "a second json block is let through", 'hasUnreadJsonFence(text) ? "holds another json block besides the one that ends it" : null', "null"),
  part("schema", "a block that is not JSON is let through", "shape: `block is not JSON: ${error.message}`", "shape: null"),
  part("schema", "a block that is no JSON object is let through", 'shape: "block is not a JSON object"', "shape: null"),
  part("schema", "the version is not asked for", 'if (value.schema_version !== "1.2") {', "if (false) {"),
  part("schema", "the pinned schema's verdict is not asked for", "shape: result.ok ? null : result.reason", "shape: null"),

  // The arguments given and the record's own fields.
  part("pass", "a pass that starts with the one given passes", "ctx.record.pass === ctx.args.pass ?", "String(ctx.record.pass).startsWith(ctx.args.pass) ?"),
  part("pass", "a pass that the one given starts with passes", "ctx.record.pass === ctx.args.pass ?", "ctx.args.pass.startsWith(String(ctx.record.pass)) ?"),
  part("pass-configured", "a pass with the same number as a listed one passes", "ctx.pass ? [] : [`pass", "(ctx.pass || ctx.config.passes.some((pass) => Number(pass.id) === Number(ctx.args.pass))) ? [] : [`pass"),
  part("pr", "a larger number passes", "ctx.record.pr === ctx.args.pr ?", "ctx.record.pr >= ctx.args.pr ?"),
  part("pr", "a smaller number passes", "ctx.record.pr === ctx.args.pr ?", "ctx.record.pr <= ctx.args.pr ?"),
  part("output-sha", "the head's case counts", "sameSha(ctx.record.output_sha, ctx.args.head) ?", "ctx.record.output_sha === ctx.args.head ?"),
  part("output-sha", "input_sha is compared with the head", "sameSha(ctx.record.output_sha, ctx.args.head) ?", "sameSha(ctx.record.input_sha, ctx.args.head) ?"),
  part("posted-by", "the login in any case", "ctx.record.posted_by === POSTED_BY ?", "String(ctx.record.posted_by).toLowerCase() === POSTED_BY.toLowerCase() ?"),
  part("posted-by", "spaces around the login pass", "ctx.record.posted_by === POSTED_BY ?", "String(ctx.record.posted_by).trim() === POSTED_BY ?"),
  part("posted-by", "a record without it passes", "ctx.record.posted_by === POSTED_BY ?", "(ctx.record.posted_by ?? POSTED_BY) === POSTED_BY ?"),
  part("recommended-by", "AGENTS.md is refused", RECOMMENDED, 'const RECOMMENDED_BY = ["PM", null];'),
  part("recommended-by", "PM is refused", RECOMMENDED, 'const RECOMMENDED_BY = ["AGENTS.md", null];'),
  part("recommended-by", "null is refused", RECOMMENDED, 'const RECOMMENDED_BY = ["AGENTS.md", "PM"];'),
  part("recommended-by", "Beni is let through", RECOMMENDED, 'const RECOMMENDED_BY = ["AGENTS.md", "PM", null, "Beni"];'),
  part("recommended-by", "AGENTS.md in lower case is let through", RECOMMENDED, 'const RECOMMENDED_BY = ["AGENTS.md", "PM", null, "agents.md"];'),
  part("confirmed-by", "Beni is refused", CONFIRMED, "const CONFIRMED_BY = [null];"),
  part("confirmed-by", "null is refused", CONFIRMED, 'const CONFIRMED_BY = ["Beni"];'),
  part("confirmed-by", "PM is let through", CONFIRMED, 'const CONFIRMED_BY = ["Beni", null, "PM"];'),
  part("confirmed-by", "AGENTS.md is let through", CONFIRMED, 'const CONFIRMED_BY = ["Beni", null, "AGENTS.md"];'),
  part("confirmed-by", "Beni in lower case is let through", CONFIRMED, 'const CONFIRMED_BY = ["Beni", null, "beni"];'),
  part("runtime", "a listed runtime in any case", "return typeof runtime === \"string\" ? vendorForRuntime(config, runtime) : null;",
    "return typeof runtime === \"string\" ? vendorForRuntime(config, Object.values(config.vendors).flatMap((vendor) => vendor.runtimes).find((listed) => listed.toLowerCase() === runtime.toLowerCase()) ?? runtime) : null;"),
  part("runtime", "Cowork is refused", "return typeof runtime === \"string\" ? vendorForRuntime(config, runtime) : null;",
    "return typeof runtime === \"string\" && runtime !== \"Cowork\" ? vendorForRuntime(config, runtime) : null;"),

  // Models and efforts: each side, each field, and whose list.
  part("model", "the requested model is not checked", REQUESTED, REQUESTED.replace("(!", '(field !== "model" && !')),
  part("model", "the observed model is not checked", OBSERVED, OBSERVED.replace("(value", '(field !== "model" && value')),
  part("effort", "the requested effort is not checked", REQUESTED, REQUESTED.replace("(!", '(field !== "effort" && !')),
  part("effort", "the observed effort is not checked", OBSERVED, OBSERVED.replace("(value", '(field !== "effort" && value')),
  part("model and effort", "an observed value is not checked where the requested one is listed", OBSERVED, OBSERVED.replace("(value", "(reasons.length > 0 && value")),
  part("model and effort", "any vendor's list will do", "const listed = listedValues(ctx.config, ctx.vendor, table);", "const listed = listedValues(ctx.config, null, table);"),
  part("model and effort", "with a runtime no vendor has, nothing is checked", "const listed = listedValues(ctx.config, ctx.vendor, table);", "if (!ctx.vendor) return [];\n  const listed = listedValues(ctx.config, ctx.vendor, table);"),
  part("model and effort", "an observed value that the session did not report is refused", "if (value.observed !== null && !listed", "if (!listed"),
  part("source", "the model's source is not checked", SOURCE_IS, '  if (field === "model" || value.source === expected) return [];'),
  part("source", "the effort's source is not checked", SOURCE_IS, '  if (field === "effort" || value.source === expected) return [];'),
  part("source", "an unseen model takes any source", SOURCE_IS, '  if ((field === "model" && value.observed === null) || value.source === expected) return [];'),
  part("source", "an unseen effort takes any source", SOURCE_IS, '  if ((field === "effort" && value.observed === null) || value.source === expected) return [];'),
  part("source", "a seen model takes not reported", SOURCE_IS, '  if ((field === "model" && value.observed !== null && value.source === "not reported") || value.source === expected) return [];'),
  part("source", "a seen effort takes not reported", SOURCE_IS, '  if ((field === "effort" && value.observed !== null && value.source === "not reported") || value.source === expected) return [];'),
  part("source", "a seen value takes any source but not reported", SOURCE_IS, '  if ((value.observed !== null && value.source !== "not reported") || value.source === expected) return [];'),
  part("source", "a seen value may give no source", SOURCE_IS, "  if ((value.observed !== null && value.source === undefined) || value.source === expected) return [];"),
  part("source", "an unseen value may say session", SOURCE_IS, '  if (value.source === expected || value.source === "session") return [];'),

  // Coverage, and the passes that do not write.
  part("coverage", "a pass marked for coverage may give none", 'isObject(ctx.record.coverage) ? [] : [`pass', 'true ? [] : [`pass'),
  part("coverage", "Pass 1 may give none", COVERAGE, COVERAGE.replace("&&", '&& ctx.args.pass !== "1" &&')),
  part("coverage", "Pass 2.5 may give none", COVERAGE, COVERAGE.replace("&&", '&& ctx.args.pass !== "2.5" &&')),
  part("coverage", "every pass has to give it", COVERAGE, "hasRecord(ctx),"),
  ...NOT_WRITING.map(([name, id]) => part("no-commits", `${name} may list commits`, NO_COMMITS, `if (ctx.args.pass === ${id} || (Array.isArray(commits) && commits.length === 0)) return [];`)),
  ...NOT_WRITING.map(([name, id]) => part("same-sha", `${name} may give two SHAs`, SAME_SHA, `ctx.args.pass === ${id} || ${SAME_SHA}`)),
  part("no-commits and same-sha", "the owner's pass, which has no seat kind to write with, is left out", ' || ctx.pass?.seat_kind === "none")', ")"),
  part("no-commits and same-sha", "a read-only pass is left out", '(ctx.pass?.seat_kind === "read-only" || ', "("),
  part("same-sha", "the two SHAs' case counts", SAME_SHA, "ctx.record.input_sha === ctx.record.output_sha\n"),

  // Finding ids.
  part("finding-ids", "one digit at most", FINDING, "/^F[1-9]$/"),
  part("finding-ids", "two digits at most", FINDING, "/^F[1-9][0-9]?$/"),
  part("finding-ids", "not anchored at the start", FINDING, "/F[1-9][0-9]*$/"),
  part("finding-ids", "not anchored at the end", FINDING, "/^F[1-9][0-9]*/"),
  part("finding-ids", "a line break may follow", FINDING, "/^F[1-9][0-9]*\\n?$/"),
  part("finding-ids", "a number may start with 0", FINDING, "/^F[0-9]+$/"),
  part("finding-ids", "F alone will do", FINDING, "/^F([1-9][0-9]*)?$/"),
  part("finding-ids", "another letter will do", FINDING, "/^[A-Z][1-9][0-9]*$/"),
  part("finding-ids", "a small f will do", FINDING, "/^F[1-9][0-9]*$/i"),
  part("finding-ids", "only the first finding is checked", ".filter((finding) => typeof finding?.id", ".slice(0, 1).filter((finding) => typeof finding?.id"),
  part("finding-ids", "only the first two findings are checked", ".filter((finding) => typeof finding?.id", ".slice(0, 2).filter((finding) => typeof finding?.id"),
  part("finding-ids", "only the last finding is checked", ".filter((finding) => typeof finding?.id", ".slice(-1).filter((finding) => typeof finding?.id"),

  // Briefs.
  part("briefs", "Pass 0 is not held to the brief rules", 'export const BRIEF_PASSES = ["0", "1.5"];', 'export const BRIEF_PASSES = ["1.5"];'),
  part("briefs", "Pass 1.5 is not held to the brief rules", 'export const BRIEF_PASSES = ["0", "1.5"];', 'export const BRIEF_PASSES = ["0"];'),
  part("brief-verdict", "the verdict in any case", "ctx.record.verdict === BRIEF_VERDICT ?", "String(ctx.record.verdict).toLowerCase() === BRIEF_VERDICT ?"),
  part("brief-verdict", "the verdict may go on", "ctx.record.verdict === BRIEF_VERDICT ?", "String(ctx.record.verdict).startsWith(BRIEF_VERDICT) ?"),
  ...BRIEF_OPTIONAL.map((field) => part("brief-fields", `${field} is let through`, EXTRA, `filter((key) => !allowed.has(key) && key !== "${field}")`)),
  part("brief-fields", "reread is refused", 'const BRIEF_EXTRAS = ["posted_by", "reread"];', 'const BRIEF_EXTRAS = ["posted_by"];'),
  part("brief-fields", "posted_by is refused", 'const BRIEF_EXTRAS = ["posted_by", "reread"];', 'const BRIEF_EXTRAS = ["reread"];'),

  // The route a record proposes.
  part("next-route", "its runtime is not checked", "const reasons = vendor ? [] : [`next_route.runtime", "const reasons = true ? [] : [`next_route.runtime"),
  part("next-route", "its model is not checked", NEXT_FIELDS, 'for (const [field, table] of [["effort", "efforts"]]) {'),
  part("next-route", "its effort is not checked", NEXT_FIELDS, 'for (const [field, table] of [["model", "models"]]) {'),
  part("next-route", "any vendor's list will do", "if (listedValues(ctx.config, vendor, table).requested.has(next[field])) continue;", "if (listedValues(ctx.config, null, table).requested.has(next[field])) continue;"),
  part("next-route", "its recommended_by is not checked", '...wrongRecommendedBy(next, "next_route"), ', ""),
  part("next-route", "its confirmed_by is not checked", ', ...wrongConfirmedBy(next, "next_route")]', "]"),

  // Pass 1.7: the arguments, the earlier comments and the chain.
  part("chain-arguments", "a name every object has passes for a vendor", "if (Object.hasOwn(ctx.config.vendors, ctx.args.vendor)) return [];", "if (ctx.args.vendor in ctx.config.vendors) return [];"),
  part("earlier-records", "an earlier comment's block is not checked", "if (entry.block) reasons", "if (false) reasons"),
  part("earlier-records", "an earlier record's shape is not checked", "if (entry.shape) reasons", "if (false) reasons"),
  part("earlier-records", "an earlier record of a PR with a smaller number passes", "entry.record.pr !== ctx.args.pr)", "entry.record.pr > ctx.args.pr)"),
  part("earlier-records", "an earlier record of a PR with a larger number passes", "entry.record.pr !== ctx.args.pr)", "entry.record.pr < ctx.args.pr)"),
  part("earlier-records", "an earlier record of another pass passes", "entry.record.pass !== REWORK_PASS)", "false)"),
  part("earlier-records", "a standing record is not held to the rules a record can break by itself", "return [...each, ...standingAlone];", "return each;"),
  part("earlier-records", "a replaced record is held to them too", "standing.filter(({ own }) => !own).flatMap(({ label, record }) => {", "chainOf(ctx).earlier.filter(({ record }) => record).flatMap(({ label, record }) => {"),
  ...ALONE_RULES.map((id) => part("earlier-records", `a standing record is not held to ${id}`, ALONE_EACH, `return Object.entries(ALONE).filter(([id]) => id !== "${id}").flatMap(([, check]) => check(theirs))`)),
  part("standing", "of two records with the same two SHAs the earlier counts", "!all.slice(index + 1).some", "!all.slice(0, index).some"),
  part("standing", "the two SHAs' case counts", "return typeof left === \"string\" && typeof right === \"string\" && left.toLowerCase() === right.toLowerCase();", "return typeof left === \"string\" && left === right;"),
  part("chain-start", "only where one record stands", "if (!first ||", "if (!first || chainOf(ctx).standing.length > 1 ||"),
  part("chain-start", "only where several records stand", "if (!first ||", "if (!first || chainOf(ctx).standing.length === 1 ||"),
  part("chain-link", "only the first link", "return standing.slice(1).flatMap", "return standing.slice(1, 2).flatMap"),
  part("chain-link", "only the last link", "return standing.slice(1).flatMap((entry, index) => {\n          const before = standing[index];", "return standing.slice(-1).flatMap((entry) => {\n          const before = standing.at(-2) ?? entry;"),
  part("chain-end", "only where several records stand", "if (!last ||", "if (!last || chainOf(ctx).standing.length === 1 ||"),
  part("chain-end", "only where one record stands", "if (!last ||", "if (!last || chainOf(ctx).standing.length > 1 ||"),
  part("chain-commits", "only the last record", "chainOf(ctx).standing.flatMap((entry) => {\n          const owed", "chainOf(ctx).standing.slice(-1).flatMap((entry) => {\n          const owed"),
  part("chain-commits", "only the first record", "chainOf(ctx).standing.flatMap((entry) => {\n          const owed", "chainOf(ctx).standing.slice(0, 1).flatMap((entry) => {\n          const owed"),
  part("chain-commits", "only the first and the last record", "chainOf(ctx).standing.flatMap((entry) => {\n          const owed", "chainOf(ctx).standing.filter((entry, index, all) => index === 0 || index === all.length - 1).flatMap((entry) => {\n          const owed"),
  part("chain-commits", "a commit left out is let through", "if (missing.length) reasons", "if (false) reasons"),
  part("chain-commits", "a commit that is not owed is let through", "if (extra.length) reasons", "if (false) reasons"),
  part("chain-commits", "a commit listed twice is let through", "if (twice.length) reasons", "if (false) reasons"),
  part("chain-commits", "a listed SHA's case counts", "String(sha).toLowerCase()", "String(sha)"),
  part("chain-commits", "a failed Git call reads as nothing owed", "if (owed.error) return [`${entry.label}: ${owed.error}`];", ""),
  part("chain-authors", "only the last record", "return chainOf(ctx).standing.flatMap((entry) =>\n          owedBy", "return chainOf(ctx).standing.slice(-1).flatMap((entry) =>\n          owedBy"),
  part("chain-authors", "only the first record", "return chainOf(ctx).standing.flatMap((entry) =>\n          owedBy", "return chainOf(ctx).standing.slice(0, 1).flatMap((entry) =>\n          owedBy"),
  part("chain-authors", "the name alone decides", AUTHOR, '!authors.some((listed) => listed.split(" <")[0] === author.split(" <")[0])'),
  part("chain-authors", "the address alone decides", AUTHOR, '!authors.some((listed) => listed.split(" <")[1] === author.split(" <")[1])'),
  part("chain-authors", "any vendor's author will do", AUTHOR, "!Object.values(ctx.config.vendors).some((vendor) => vendor.authors.includes(author))"),
  part("chain-runtime", "only the last record", ".filter(({ record }) => !runtimes", ".slice(-1).filter(({ record }) => !runtimes"),
  part("chain-runtime", "only the first record", ".filter(({ record }) => !runtimes", ".slice(0, 1).filter(({ record }) => !runtimes"),
  part("chain-runtime", "only the vendor's first runtime will do", "!runtimes.includes(record.runtime)", "runtimes[0] !== record.runtime"),

  // What is asked of Git.
  part("git", "a grafts file is read", GIT_ENV, 'const GIT_ENVIRONMENT = { GIT_NO_LAZY_FETCH: "1" };'),
  part("git", "a commit the clone lacks is fetched", GIT_ENV, "const GIT_ENVIRONMENT = { GIT_GRAFT_FILE: devNull };"),
  part("git", "replacement objects are read", 'const GIT_OPTIONS = ["--no-replace-objects", ', "const GIT_OPTIONS = ["),
  part("git", "a commit-graph file is read", '"-c", "core.commitGraph=false", ', ""),
  part("git", "the log is written in the encoding the clone's configuration names", '"-c", "i18n.logOutputEncoding=UTF-8", ', ""),
  // Which repository is asked, and under which environment.
  part("git", "the repository is not named, so Git looks for one from the clone's folder upward", '[`--git-dir=${join(root, ".git")}`, ...GIT_OPTIONS, ...args]', "[...GIT_OPTIONS, ...args]"),
  part("git", "the caller's environment reaches Git whole", "env: { ...ownEnvironment(env), ...GIT_ENVIRONMENT }", "env: { ...env, ...GIT_ENVIRONMENT }"),
  ...NAMES_HELD.map((name) => part("git", `${name} reaches Git`, LET_THROUGH, LET_THROUGH.replace("];", `, "${name}"];`))),
  part("git", "a name that starts with GIT_ reaches Git unless Git lists it among those that say where a repository is", KEPT_OUT, LISTED_ONLY),
  part("git", "a name in small letters reaches Git", 'name.toUpperCase().startsWith("GIT_")', 'name.startsWith("GIT_")'),
  part("git", "GIT_CONFIG_NOSYSTEM does not reach Git, so the machine's system-wide configuration is read", LET_THROUGH, 'const GIT_NAMES_LET_THROUGH = ["GIT_TRACE2_EVENT"];'),
  part("git", "GIT_TRACE2_EVENT does not reach Git, so no fetch can be counted", LET_THROUGH, 'const GIT_NAMES_LET_THROUGH = ["GIT_CONFIG_NOSYSTEM"];'),
  // No case in process notices this one: there the replay always says which clone. The command's cases do (replay.mjs).
  part("git", "the folder the command is run from is asked, not the clone the script sits in", "const { root = repoRoot, env = process.env", "const { root = process.cwd(), env = process.env"),
  part("git", "a shallow clone is taken for a whole one", "const answer = result.error || result.status !== 0 ? null : result.stdout.trim();", 'const answer = result.error || result.status !== 0 ? null : result.stdout.trim().replace("true", "false");'),
  part("git", "a clone with no origin/main is asked for the name all the same",
    '  } else if (originMain(ctx).error) {\n    answer = { commits: [], error: originMain(ctx).error };\n  } else {\n    const result = askGit(ctx, ["log", "--format=%H%x09%an <%ae>", key, "--not", originMain(ctx).sha]);',
    '  } else {\n    const result = askGit(ctx, ["log", "--format=%H%x09%an <%ae>", key, "--not", ORIGIN_MAIN]);'),
  part("git", "a symbolic origin/main is taken as it is", "else if (found[2]) {", "else if (false) {"),
  part("git", "a ref under origin/main is taken for it", ".find(([name]) => name === ORIGIN_MAIN)", ".find(([name]) => name.startsWith(ORIGIN_MAIN))"),
  part("git", "what is on main is not left out", '"--not", originMain(ctx).sha]', "]"),

  // The command's arguments.
  part("arguments", "a full SHA has 39 or 40 digits", SHA, "/^[0-9a-f]{39,40}$/i"),
  part("arguments", "a full SHA has 40 or 41 digits", SHA, "/^[0-9a-f]{40,41}$/i"),
  part("arguments", "a full SHA is written in lower case only", SHA, "/^[0-9a-f]{40}$/"),
  part("arguments", "a full SHA may hold any letter", SHA, "/^[0-9a-z]{40}$/i"),
  part("arguments", "a PR number may start with 0", "const PR_NUMBER = /^[1-9][0-9]*$/;", "const PR_NUMBER = /^[0-9]+$/;"),
  part("arguments", "a PR number may go on", "const PR_NUMBER = /^[1-9][0-9]*$/;", "const PR_NUMBER = /^[1-9][0-9]*/;"),
  part("arguments", "<head> is not checked", "if (!FULL_SHA.test(head)) return", "if (false) return"),
  part("arguments", "<first> is not checked", "if (first !== undefined && !FULL_SHA.test(first)) return", "if (false) return"),
  part("arguments", "any pass takes <first> and <vendor>", "if (pass !== REWORK_PASS && argv.length > 4) return", "if (false) return"),
  part("arguments", "the PR is passed on as text", "pr: Number(pr),", "pr,"),

  // Each rule of every pass, left out for one pass at a time.
  ...EVERY_PASS.flatMap(([name, id]) => [
    ...OWN_CHECK.map(([rule, check]) => part(rule, `not asked on ${name}`, check, `(ctx.args.pass === ${id} || ${check.slice(0, -2)}) ?`)),
    ...ALONE_RULES.map((rule) => part(rule, `not asked on ${name}`, ALONE_WHEN, `const alone = (id) => ({ id, when: (ctx) => hasRecord(ctx) && !(id === "${rule}" && ctx.args.pass === ${id}), check: ALONE[id] });`)),
  ]),

  // What the schema refuses too: the rule still names it.
  part("coverage", "anything but an absent coverage will do", "isObject(ctx.record.coverage) ? [] : [`pass", "ctx.record.coverage !== undefined ? [] : [`pass"),
  part("brief-findings", "a brief with no findings list passes", "if (Array.isArray(findings) && findings.length === 0) return [];", "if (!Array.isArray(findings) || findings.length === 0) return [];"),
  part("next-route", "a next_route of null passes", "if (next === undefined) return [];", "if (next == null) return [];"),
  part("recommended-by", "a route without it passes", RECOMMENDED_IS, "return value === undefined || RECOMMENDED_BY.includes(value) ? []"),
  part("confirmed-by", "a route without it passes", CONFIRMED_IS, "return value === undefined || CONFIRMED_BY.includes(value) ? []"),

  // Each value that is held to the letter: spaces around it.
  part("pass", "spaces around the record's pass", "ctx.record.pass === ctx.args.pass ?", "String(ctx.record.pass).trim() === ctx.args.pass ?"),
  part("brief-verdict", "spaces around the verdict", "ctx.record.verdict === BRIEF_VERDICT ?", "String(ctx.record.verdict).trim() === BRIEF_VERDICT ?"),
  part("recommended-by", "spaces around the value", RECOMMENDED_IS, `return RECOMMENDED_BY.includes(${trimmed}) ? []`),
  part("confirmed-by", "spaces around the value", CONFIRMED_IS, `return CONFIRMED_BY.includes(${trimmed}) ? []`),
  part("runtime", "spaces around a listed runtime", "vendorForRuntime(config, runtime) : null", "vendorForRuntime(config, runtime.trim()) : null"),
  part("model", "spaces around a requested model or effort", REQUESTED, REQUESTED.replace("value.requested)", "String(value.requested).trim())")),
  part("model", "spaces around an observed model or effort", OBSERVED, OBSERVED.replace("has(value.observed)", "has(String(value.observed).trim())")),
  part("source", "spaces around the source", SOURCE_IS, "  if (String(value.source).trim() === expected) return [];"),
  part("next-route", "spaces around its model or effort", "requested.has(next[field])) continue;", "requested.has(String(next[field]).trim())) continue;"),
  part("chain-runtime", "the builder's runtime in any case", "!runtimes.includes(record.runtime)", "!runtimes.map((name) => name.toLowerCase()).includes(String(record.runtime).toLowerCase())"),

  // A record without a field that a rule reads, or with it in another type: the rule still names it.
  part("pr", "a record without it passes", "ctx.record.pr === ctx.args.pr ?", "(ctx.record.pr === undefined || ctx.record.pr === ctx.args.pr) ?"),
  part("pr", "text that reads as the number passes", "ctx.record.pr === ctx.args.pr ?", "ctx.record.pr == ctx.args.pr ?"),
  part("pass", "a record without it passes", "ctx.record.pass === ctx.args.pass ?", "(ctx.record.pass === undefined || ctx.record.pass === ctx.args.pass) ?"),
  part("output-sha", "a record without it passes", "sameSha(ctx.record.output_sha, ctx.args.head) ?", "(ctx.record.output_sha === undefined || sameSha(ctx.record.output_sha, ctx.args.head)) ?"),
  part("output-sha", "a start of the head passes", "sameSha(ctx.record.output_sha, ctx.args.head) ?", '(typeof ctx.record.output_sha === "string" && ctx.record.output_sha !== "" && ctx.args.head.toLowerCase().startsWith(ctx.record.output_sha.toLowerCase())) ?'),
  part("posted-by", "a posted_by of null passes", "ctx.record.posted_by === POSTED_BY ? []", "(ctx.record.posted_by === null || ctx.record.posted_by === POSTED_BY) ? []"),
  part("runtime", "a record without it passes", "runtime: (ctx) => (ctx.vendor ? []", "runtime: (ctx) => (ctx.vendor || ctx.record.runtime === undefined ? []"),
  part("model", "a record without a model or an effort passes", "if (!isObject(value)) return [`${field} is ${show(value)}`];", "if (!isObject(value)) return [];"),
  part("no-commits", "a record without commits passes", NO_COMMITS, "if (commits === undefined || (Array.isArray(commits) && commits.length === 0)) return [];"),
  part("same-sha", "a record without input_sha passes", SAME_SHA, `ctx.record.input_sha === undefined || ${SAME_SHA}`),
  part("brief-verdict", "a brief without a verdict passes", "ctx.record.verdict === BRIEF_VERDICT ?", "(ctx.record.verdict === undefined || ctx.record.verdict === BRIEF_VERDICT) ?"),
  part("finding-ids", "a finding without an id passes", 'typeof finding?.id !== "string" || !FINDING_ID.test(finding.id)', 'typeof finding?.id === "string" && !FINDING_ID.test(finding.id)'),

  // Another case, where a value is held to the letter.
  part("source", "the source in any case", SOURCE_IS, "  if (String(value.source).toLowerCase() === expected) return [];"),
  part("model", "a requested model or effort in any case", REQUESTED, "if (![...listed.requested].some((name) => name.toLowerCase() === String(value.requested).toLowerCase())) {"),
  part("model", "an observed model or effort in any case", OBSERVED, "if (value.observed !== null && ![...listed.observed].some((name) => name.toLowerCase() === String(value.observed).toLowerCase())) {"),
  part("next-route", "its model or effort in any case", "requested.has(next[field])) continue;", "requested.has(String(next[field]).toLowerCase())) continue;"),
  part("chain-authors", "an author in any case", AUTHOR, "!authors.some((listed) => listed.toLowerCase() === author.toLowerCase())"),
  part("chain-arguments", "a vendor in any case passes the check", "if (Object.hasOwn(ctx.config.vendors, ctx.args.vendor)) return [];", "if (Object.hasOwn(ctx.config.vendors, String(ctx.args.vendor).toLowerCase())) return [];"),

  // Every earlier comment and every record that stands, and what replaces a record.
  part("earlier-records", "only the first earlier comment is checked", "const each = earlier.flatMap((entry) => {", "const each = earlier.slice(0, 1).flatMap((entry) => {"),
  part("earlier-records", "only the last earlier comment is checked", "const each = earlier.flatMap((entry) => {", "const each = earlier.slice(-1).flatMap((entry) => {"),
  part("earlier-records", "only the last standing record is held to the rules a record can break by itself", "const standingAlone = standing.filter(({ own }) => !own).flatMap(", "const standingAlone = standing.filter(({ own }) => !own).slice(-1).flatMap("),
  part("earlier-records", "only the first standing record is held to the rules a record can break by itself", "const standingAlone = standing.filter(({ own }) => !own).flatMap(", "const standingAlone = standing.filter(({ own }) => !own).slice(0, 1).flatMap("),
  part("standing", "a later record with the same output_sha alone replaces one", "return sameSha(left.input_sha, right.input_sha) && sameSha(left.output_sha, right.output_sha);", "return sameSha(left.output_sha, right.output_sha);"),
  part("standing", "a later record with the same input_sha alone replaces one", "return sameSha(left.input_sha, right.input_sha) && sameSha(left.output_sha, right.output_sha);", "return sameSha(left.input_sha, right.input_sha);"),

  // Records that overlap, a commit listed twice, a first record that ends at <first>, and what the command passes on.
  part("chain-link", "a record may start where the one before it started", "if (sameSha(entry.record.input_sha, before.record.output_sha)) return [];", "if (sameSha(entry.record.input_sha, before.record.output_sha) || sameSha(entry.record.input_sha, before.record.input_sha)) return [];"),
  part("chain-commits", "a commit listed twice is found only where the two stand side by side", LISTED_TWICE, "counted.filter((sha, index) => index > 0 && counted[index - 1] === sha)"),
  part("chain-start", "the first record's end will do for <first> where it lists nothing", "if (!first || sameSha(first.record.input_sha, ctx.args.first)) return [];", "if (!first || sameSha(first.record.input_sha, ctx.args.first) || (first.record.commits.length === 0 && sameSha(first.record.output_sha, ctx.args.first))) return [];"),
  part("same-sha", "two SHAs that are both left out count as the same", 'return typeof left === "string" && typeof right === "string" && left.toLowerCase() === right.toLowerCase();', "return String(left).toLowerCase() === String(right).toLowerCase();"),
  part("model", "a requested model or effort is not checked where none was observed", REQUESTED, REQUESTED.replace("(!", "(value.observed !== null && !")),
  part("brief-findings", "a brief may hold a finding that is not open", "if (Array.isArray(findings) && findings.length === 0) return [];", 'if (Array.isArray(findings) && findings.every((finding) => finding?.status !== "open")) return [];'),
  part("coverage", "a list will do for a coverage", "isObject(ctx.record.coverage) ? [] : [`pass", "(isObject(ctx.record.coverage) || Array.isArray(ctx.record.coverage)) ? [] : [`pass"),
  part("source", "an observed value that is left out counts as unseen", 'const expected = value.observed === null ? "not reported" : "session";', 'const expected = value.observed == null ? "not reported" : "session";'),
  // Twin facts: two things that hold one value in most made-up records and commits, so that a validator which
  // reads the wrong one of the two is told from this one only by the cases that pull them apart.
  // Who wrote a commit and who committed it; the author as the commit holds it and as a mailmap gives it.
  part("chain-authors", "the committer is read in place of the author", LOG_FORMAT, '"--format=%H%x09%cn <%ce>"'),
  part("chain-authors", "the author's name is read with the committer's address", LOG_FORMAT, '"--format=%H%x09%an <%ce>"'),
  part("chain-authors", "the committer's name is read with the author's address", LOG_FORMAT, '"--format=%H%x09%cn <%ae>"'),
  part("chain-authors", "the author is read as a mailmap gives it", LOG_FORMAT, '"--format=%H%x09%aN <%aE>"'),
  // The vendor the command is given, the vendor whose runtime the comment under check names, and the vendor of each record's own runtime.
  part("chain-runtime", "held to the runtimes of the vendor that the comment under check names", "const runtimes = ctx.config.vendors[ctx.args.vendor].runtimes;", "const runtimes = ctx.vendor?.vendor.runtimes ?? [];"),
  part("chain-authors", "held to the authors of the vendor that the comment under check names", "const authors = ctx.config.vendors[ctx.args.vendor].authors;", "const authors = ctx.vendor?.vendor.authors ?? [];"),
  part("earlier-records", "an earlier record's model and effort are held to the vendor that the comment under check names", EARLIER_AS, "const theirs = { ...ctx, record };"),
  part("earlier-records", "the comment under check is held to the rules again in place of each earlier record", EARLIER_AS, "const theirs = { ...ctx };"),
  part("model and effort", "held to the vendor the command is given, where it is given one", "vendor: record ? vendorOf(config, record.runtime) : null,",
    "vendor: record ? (input.vendor && Object.hasOwn(config.vendors, input.vendor) ? { name: input.vendor, vendor: config.vendors[input.vendor] } : vendorOf(config, record.runtime)) : null,"),
  part("chain-authors", "the authors of every vendor are taken", "const authors = ctx.config.vendors[ctx.args.vendor].authors;", "const authors = Object.values(ctx.config.vendors).flatMap((entry) => entry.authors);"),
  part("chain-runtime", "the runtimes of every vendor are taken", "const runtimes = ctx.config.vendors[ctx.args.vendor].runtimes;", "const runtimes = Object.values(ctx.config.vendors).flatMap((entry) => entry.runtimes);"),
  part("briefs", "a brief is told by a pass whose seat kind is none", "const isBrief = (ctx) => hasRecord(ctx) && BRIEF_PASSES.includes(ctx.args.pass);", 'const isBrief = (ctx) => hasRecord(ctx) && ctx.pass?.seat_kind === "none";'),
  // The pass a record is checked as and the pass it names.
  part("pass", "the pass's configuration is looked up by the pass the record names", "pass: config.passes.find(({ id }) => id === input.pass) ?? null,", "pass: config.passes.find(({ id }) => id === (record?.pass ?? input.pass)) ?? null,"),
  part("briefs", "a brief is told by the pass the record names", "const isBrief = (ctx) => hasRecord(ctx) && BRIEF_PASSES.includes(ctx.args.pass);", "const isBrief = (ctx) => hasRecord(ctx) && BRIEF_PASSES.includes(ctx.record.pass);"),
  part("chain-arguments", "a Pass 1.7 record is told by the pass the record names", "const isRework = (ctx) => hasRecord(ctx) && ctx.args.pass === REWORK_PASS;", "const isRework = (ctx) => hasRecord(ctx) && ctx.record.pass === REWORK_PASS;"),
  part("no-commits and same-sha", "not asked of a record that names Pass 1.7", DOES_NOT_WRITE, DOES_NOT_WRITE.replace("hasRecord(ctx) &&", "hasRecord(ctx) && ctx.record.pass !== REWORK_PASS &&")),
  // The order the earlier comments are given in, which is the order they were posted in.
  part("standing", "the earlier comments are read last first", "const earlier = ctx.earlier.map((item, index) => ({", "const earlier = [...ctx.earlier].reverse().map((item, index) => ({"),
  // The PR given and the PR that the comment under check names.
  part("earlier-records", "an earlier comment's PR is compared with the record's pr, not with the PR given", "if (entry.record && entry.record.pr !== ctx.args.pr)", "if (entry.record && entry.record.pr !== ctx.record.pr)"),
  // A record's two SHAs, the head, <first>, and the other records' SHAs.
  part("output-sha", "output_sha is compared with <first> where one is given", "sameSha(ctx.record.output_sha, ctx.args.head) ? [] : [`output_sha", "sameSha(ctx.record.output_sha, ctx.args.first ?? ctx.args.head) ? [] : [`output_sha"),
  part("same-sha", "input_sha is compared with the head, not with output_sha", "sameSha(ctx.record.input_sha, ctx.record.output_sha)\n          ? []", "sameSha(ctx.record.input_sha, ctx.args.head)\n          ? []"),
  part("chain-start", "the first record's output_sha is compared", CHAIN_START, "if (!first || sameSha(first.record.output_sha, ctx.args.first)) return [];"),
  part("chain-start", "compared with the head, not with <first>", CHAIN_START, "if (!first || sameSha(first.record.input_sha, ctx.args.head)) return [];"),
  part("chain-start", "the last record is taken as the first", "const first = chainOf(ctx).standing[0];", "const first = chainOf(ctx).standing.at(-1);"),
  part("chain-link", "compared with where the record before started", CHAIN_LINK, "if (sameSha(entry.record.input_sha, before.record.input_sha)) return [];"),
  part("chain-link", "the record's own end is compared", CHAIN_LINK, "if (sameSha(entry.record.output_sha, before.record.output_sha)) return [];"),
  part("chain-link", "each record is compared with the first, not with the one before", "const before = standing[index];", "const before = standing[0];"),
  part("chain-end", "the last record's input_sha is compared", CHAIN_END, "if (!last || sameSha(last.record.input_sha, ctx.args.head)) return [];"),
  part("chain-end", "the first record is taken as the last", "const last = chainOf(ctx).standing.at(-1);", "const last = chainOf(ctx).standing[0];"),
  part("chain-end", "the head is compared with where the comment under check ends, whichever record is last", CHAIN_END, "if (!last || sameSha(ctx.record.output_sha, ctx.args.head)) return [];"),
  part("chain-start", "<first> is compared with where the comment under check starts", CHAIN_START, "if (!first || sameSha(ctx.record.input_sha, ctx.args.first)) return [];"),
  part("chain-commits", "three dots in the range, which also print what the start has and the end lacks", LOG_CALL, LOG_CALL.replace("key,", 'key.replace("..", "..."),')),
  part("chain-commits", "every record's range starts at <first>", RANGE, "const key = `${ctx.args.first}..${record.output_sha}`.toLowerCase();"),
  part("chain-commits", "every record's range ends at <head>", RANGE, "const key = `${record.input_sha}..${ctx.args.head}`.toLowerCase();"),
  part("chain-commits", "what is on main is what <first> holds, not origin/main", 'key, "--not", originMain(ctx).sha]);', 'key, "--not", ctx.args.first]);'),
  part("chain-commits", "only first parents are followed", LOG_CALL, LOG_CALL.replace('"log",', '"log", "--first-parent",')),
  part("chain-commits", "merges are not counted", LOG_CALL, LOG_CALL.replace('"log",', '"log", "--no-merges",')),
  part("chain-commits", "every earlier record is held to the list of the comment under check", "const counted = listed(entry).map(", "const counted = (entry.own ? listed(entry) : ctx.record.commits).map("),
  part("chain-commits", "every record is held to the range of the comment under check", "const owed = owedBy(ctx, entry.record);\n          if (owed.error)", "const owed = owedBy(ctx, ctx.record);\n          if (owed.error)"),
  part("chain-authors", "every record's authors are read from the range of the comment under check", "owedBy(ctx, entry.record).commits\n            .filter(({ author })", "owedBy(ctx, ctx.record).commits\n            .filter(({ author })"),
  // A record's own route and the route it proposes; the record's runtime, model and effort and the proposed route's.
  part("next-route", "its runtime is read from the record", "const vendor = vendorOf(ctx.config, next.runtime);", "const vendor = vendorOf(ctx.config, ctx.record.runtime);"),
  part("next-route", "its model and effort are held to the record's vendor", NEXT_LISTED, "if (listedValues(ctx.config, ctx.vendor, table).requested.has(next[field])) continue;"),
  part("next-route", "the record's requested model and effort are read in its place", NEXT_LISTED, "if (listedValues(ctx.config, vendor, table).requested.has(ctx.record[field]?.requested)) continue;"),
  part("next-route", "the route's recommended_by is read in its place", '...wrongRecommendedBy(next, "next_route"),', '...wrongRecommendedBy(ctx.record.route, "next_route"),'),
  part("next-route", "the route's confirmed_by is read in its place", '...wrongConfirmedBy(next, "next_route")];', '...wrongConfirmedBy(ctx.record.route, "next_route")];'),
  part("recommended-by", "next_route's is read in place of the route's", '"recommended-by": (ctx) => wrongRecommendedBy(ctx.record.route, "route"),', '"recommended-by": (ctx) => wrongRecommendedBy(ctx.record.next_route ?? ctx.record.route, "route"),'),
  part("confirmed-by", "next_route's is read in place of the route's", '"confirmed-by": (ctx) => wrongConfirmedBy(ctx.record.route, "route"),', '"confirmed-by": (ctx) => wrongConfirmedBy(ctx.record.next_route ?? ctx.record.route, "route"),'),
  part("posted-by", "a route that BeniCheni confirmed stands in for it", "ctx.record.posted_by === POSTED_BY ? []", "(ctx.record.posted_by === POSTED_BY || ctx.record.route?.confirmed_by === POSTED_BY) ? []"),
  // What was asked for and what the session reported; a model and an effort.
  part("model and effort", "the requested value is read where the observed one is checked", OBSERVED, "if (value.observed !== null && !listed.observed.has(value.requested)) {"),
  part("model and effort", "the observed value is read where the requested one is checked", REQUESTED, "if (!listed.requested.has(value.observed ?? value.requested)) {"),
  part("effort", "the model's lists are read for it", 'effort: (ctx) => unlisted(ctx, "effort", "efforts"),', 'effort: (ctx) => unlisted(ctx, "effort", "models"),'),
  part("effort", "the model is read in its place", 'effort: (ctx) => unlisted(ctx, "effort", "efforts"),', 'effort: (ctx) => unlisted(ctx, "model", "models"),'),
  part("source", "the effort's source is read from the model", SOURCES, '...wrongSource(ctx, "model"), ...wrongSource(ctx, "model")],'),
  part("source", "the model's source is read from the effort", SOURCES, '...wrongSource(ctx, "effort"), ...wrongSource(ctx, "effort")],'),
  part("source", "told by the requested value, not the observed one", 'const expected = value.observed === null ? "not reported" : "session";', 'const expected = value.requested === null ? "not reported" : "session";'),
  // Whether a clone is shallow, and another fact about it that Git answers with the same two words.
  part("git", "the clone is asked whether it has a work tree, not whether it is shallow", '["rev-parse", "--is-shallow-repository"]', '["rev-parse", "--is-inside-work-tree"]'),
  part("arguments", "only the first earlier comment file is taken", "const [file, pr, pass, head, first, vendor, ...earlier] = argv;", "const [file, pr, pass, head, first, vendor, ...rest] = argv;\n  const earlier = rest.slice(0, 1);"),

  // Any place. A rule that reads a list reads all of it: each edit here reads the two ends alone,
  // or one end, or leaves one end out, and a case with the bad item in the middle, first or last
  // has to move. The lists are the records that stand, the links between them, the earlier
  // comments, one record's commits as Git prints them and as the record lists them, a record's
  // findings, and a brief's fields.
  part("chain-authors", "only the first and the last record", AUTHORS_OF, AUTHORS_OF.replace(".standing.flatMap", `.standing${ENDS}.flatMap`)),
  part("chain-runtime", "only the first and the last record", RUNTIME_OF, `${ENDS}${RUNTIME_OF}`),
  part("chain-authors", "only the first and the last commit of a record", COMMITS_OF, COMMITS_OF.replace(".commits\n", `.commits${ENDS}\n`)),
  part("chain-authors", "only the first commit of a record", COMMITS_OF, COMMITS_OF.replace(".commits\n", ".commits.slice(0, 1)\n")),
  part("chain-authors", "only the last commit of a record", COMMITS_OF, COMMITS_OF.replace(".commits\n", ".commits.slice(-1)\n")),
  part("chain-commits", "a commit left out is found only at the two ends of what Git prints", MISSING, `const missing = expected${ENDS}.filter(`),
  part("chain-commits", "a commit left out is not found where it is the first Git prints", MISSING, "const missing = expected.slice(1).filter("),
  part("chain-commits", "a commit left out is not found where it is the last Git prints", MISSING, "const missing = expected.slice(0, -1).filter("),
  part("chain-commits", "a commit that is not owed is found only at the two ends of the list", LISTED_EXTRA, `counted${ENDS}.filter((sha) => !expected.includes(sha))`),
  part("chain-commits", "a commit that is not owed is not found where it is listed first", LISTED_EXTRA, "counted.slice(1).filter((sha) => !expected.includes(sha))"),
  part("chain-commits", "a commit that is not owed is not found where it is listed last", LISTED_EXTRA, "counted.slice(0, -1).filter((sha) => !expected.includes(sha))"),
  part("chain-link", "only the first and the last link", "const before = standing[index];", "const before = standing[index];\n          if (index !== 0 && index !== standing.length - 2) return [];"),
  part("chain-link", "every link but the first", "return standing.slice(1).flatMap((entry, index) => {\n          const before = standing[index];", "return standing.slice(2).flatMap((entry, index) => {\n          const before = standing[index + 1];"),
  part("earlier-records", "only the first and the last earlier comment are checked", EACH_EARLIER, `const each = earlier${ENDS}.flatMap((entry) => {`),
  part("earlier-records", "only the first and the last standing record are held to the rules a record can break by itself", EACH_STANDING, `const standingAlone = standing.filter(({ own }) => !own)${ENDS}.flatMap(`),
  part("standing", "only the very next comment replaces a record", REPLACED_BY, "!all.slice(index + 1, index + 2).some"),
  part("standing", "only the last comment replaces a record", REPLACED_BY, "!all.slice(Math.max(index + 1, all.length - 1)).some"),
  part("finding-ids", "only the first and the last finding are checked", FINDINGS, `${ENDS}${FINDINGS}`),
  part("finding-ids", "every finding but the first is checked", FINDINGS, `.slice(1)${FINDINGS}`),
  part("brief-fields", "only the record's first and last field are checked", FIELDS, `const extra = Object.keys(ctx.record)${ENDS}.filter(`),
  part("brief-fields", "only the record's last field is checked", FIELDS, "const extra = Object.keys(ctx.record).slice(-1).filter("),
  part("brief-fields", "every field of the record but its last is checked", FIELDS, "const extra = Object.keys(ctx.record).slice(0, -1).filter("),

  // A Git call that fails, and SHAs that are not full.
  part("git", "two SHAs that are not full are handed to Git as they are", "if (!FULL_SHA.test(record.input_sha) || !FULL_SHA.test(record.output_sha)) {", "if (false) {"),
  part("git", "a Git that does not say whether the clone is shallow is taken for a whole clone", 'else if (answer !== "false") chain.unreadable =', "else if (false) chain.unreadable ="),
  part("git", "a git log that fails reads as no commits", 'originMain(ctx).sha]);\n    if (result.error || result.status !== 0) {', 'originMain(ctx).sha]);\n    if (false) {'),

  // Every place. Where four records stand, each rule that reads them reads each of the four: an
  // edit here skips one record alone, one of the three links between them, one of the three
  // earlier comments, or one of the four commits that Git prints for one record. An edit that
  // skips a place only where the list has three items is a part of its own, after these.
  ...NTH.flatMap((nth, index) => [
    part("chain-authors", `the ${nth} of four records is skipped`, AUTHORS_OF, AUTHORS_OF.replace(".flatMap", `${skipped(4, index)}.flatMap`)),
    part("chain-runtime", `the ${nth} of four records is skipped`, RUNTIME_OF, `${skipped(4, index)}${RUNTIME_OF}`),
    part("chain-commits", `the ${nth} of four records is skipped`, COMMITS_EACH, COMMITS_EACH.replace(".flatMap", `${skipped(4, index)}.flatMap`)),
    part("chain-authors", `the ${nth} of the four commits that Git prints for one record is skipped`, AUTHOR_OF, `${skipped(4, index)}${AUTHOR_OF}`),
  ]),
  // The same where three records stand, and where Git prints three commits for one record.
  ...["first", "second", "last"].flatMap((nth, index) => [
    part("chain-authors", `the ${nth} of three records is skipped`, AUTHORS_OF, AUTHORS_OF.replace(".flatMap", `${skipped(3, index)}.flatMap`)),
    part("chain-runtime", `the ${nth} of three records is skipped`, RUNTIME_OF, `${skipped(3, index)}${RUNTIME_OF}`),
    part("chain-commits", `the ${nth} of three records is skipped`, COMMITS_EACH, COMMITS_EACH.replace(".flatMap", `${skipped(3, index)}.flatMap`)),
    part("chain-authors", `the ${nth} of the three commits that Git prints for one record is skipped`, AUTHOR_OF, `${skipped(3, index)}${AUTHOR_OF}`),
  ]),
  ...["first", "second", "last"].flatMap((nth, index) => [
    part("chain-link", `the ${nth} of three links is skipped`, LINKS_EACH, `${LINKS_EACH} if (standing.length === 4 && index === ${index}) return [];`),
    part("earlier-records", `the ${nth} of three earlier comments is skipped`, EACH_EARLIER, `const each = earlier.flatMap((entry, index) => { if (earlier.length === 3 && index === ${index}) return [];`),
    part("earlier-records", `the ${nth} of three earlier records that stand is not held to the rules a record can break by itself`, EACH_STANDING, EACH_STANDING.replace(".flatMap(", `${skipped(3, index)}.flatMap(`)),
  ]),
  // chain-commits reads three lists for one record: the commits it owes, as Git prints them, the ones it lists
  // and does not owe, and the ones it lists more than once. An edit here skips one place of one of the three,
  // only where the list has exactly that many items: one to four commits owed, and two to five listed, where the
  // record lists one commit more than it owes. The second listing of a commit is never at the first place.
  ...[1, 2, 3, 4].flatMap((count) => [
    ...EACH_OF(count).map((index) => part("chain-commits", `a commit left out is not found where it is commit ${index + 1} of the ${count} that Git prints for one record`, MISSING, `const missing = expected${skipped(count, index)}.filter(`)),
    ...EACH_OF(count + 1).map((index) => part("chain-commits", `a commit that is not owed is not found at place ${index + 1} of a list of ${count + 1}`, LISTED_EXTRA, `counted${skipped(count + 1, index)}.filter((sha) => !expected.includes(sha))`)),
    ...EACH_OF(count + 1).slice(1).map((index) => part("chain-commits", `a commit listed twice is not found where its second listing is at place ${index + 1} of a list of ${count + 1}`, LISTED_TWICE, LISTED_TWICE.replace("=> counted", `=> !(counted.length === ${count + 1} && index === ${index}) && counted`))),
  ]),

  // Every pass, each side. What was asked for and what the session reported are each checked on
  // every pass, for the model and for the effort, whether or not the other of the two is reported.
  ...EVERY_PASS.flatMap(([name, id]) => [["model", "effort"], ["effort", "model"]].flatMap(([field, other]) => [
    part(field, `the requested ${field} is not checked on ${name}`, REQUESTED, unchecked(REQUESTED, field, id)),
    part(field, `the observed ${field} is not checked on ${name}`, OBSERVED, unchecked(OBSERVED, field, id)),
    part(field, `the requested ${field} is not checked on ${name} where the ${other} is not reported`, REQUESTED, unchecked(REQUESTED, field, id, ` && ctx.record.${other}?.observed === null`)),
    part(field, `the observed ${field} is not checked on ${name} where the ${other} is not reported`, OBSERVED, unchecked(OBSERVED, field, id, ` && ctx.record.${other}?.observed === null`)),
  ])),

  // The result's `ok`, which is all the command reads before it prints `ok` and exits 0.
  part("ok", "a Pass 2 comment that reports neither its model nor its effort is refused with no reason", RESULT,
    'return { ok: reasons.length === 0 && !(input.pass === "2" && record?.model?.observed === null && record?.effort?.observed === null), reasons };'),
  part("ok", "every comment is accepted, whatever reasons are named", RESULT, "return { ok: true, reasons };"),
];

/** The text of `validator.mjs` with one part changed. */
export function changedText({ name, from, to }) {
  const text = readFileSync(SOURCE, "utf8");
  const places = text.split(from).length - 1;
  if (places !== 1) throw new Error(`the edit "${name}" fits ${places} places in validator.mjs, not one`);
  return text.replace(from, () => to);
}

/** The validator module with one part changed, written under `folder` and loaded from there. */
export async function changed(folder, index, item) {
  const text = changedText(item);
  const imports = text.split('"./pinned.mjs"').length - 1;
  if (imports !== 1) throw new Error(`validator.mjs imports ./pinned.mjs ${imports} times, not once`);
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `validator-${index}.mjs`);
  writeFileSync(file, text.replace('"./pinned.mjs"', () => JSON.stringify(PINNED)));
  return import(pathToFileURL(file).href);
}
