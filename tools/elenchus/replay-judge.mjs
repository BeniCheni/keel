/**
 * Compares what the pinned package prints for each made-up review with what the spec expects.
 * Every function here returns lines: { ok, label, expected, got, output }. One line that is not
 * ok is a difference, and the replay exits nonzero.
 */
import { runCheck, runStatus } from "./replay-run.mjs";
import { validate } from "./validator.mjs";

const REWORK = "1.7";
const PREFLIGHT = ["2", "2.5"];

const unique = (values) => [...new Set(values)].sort();
const same = (left, right) => left.length === right.length && left.every((value, index) => value === right[index]);
const rulesOf = (items, severity) => unique(items.filter((item) => item.severity === severity).map((item) => item.rule));
const list = (rules, label) => (rules.length ? rules.map((rule) => `${label} ${rule}`).join(", ") : `no ${label}`);
const records = (review) => review.events.filter((event) => event.kind === "record");

/** The validator on the review's Pass 1.7 comments, as they stand at one moment, at that moment's head. */
export function validateRework(review, point, { config, repo, conditions }) {
  const posted = records(review).filter((event) => event.pass === REWORK && event.after.comments <= point.comments);
  if (posted.length === 0) return { ok: false, reasons: [{ id: "no-rework-comment", message: "the PR has no Pass 1.7 comment" }] };
  const first = records(review).find((event) => event.pass === "1").record.output_sha;
  // A review's repository holds nothing stray, whatever the validator's cases last left in it.
  repo.add(review);
  repo.setStray(null);
  repo.setMain(point.main);
  return validate(
    {
      text: posted.at(-1).comment.body,
      pr: review.pr,
      pass: REWORK,
      head: point.head,
      first,
      vendor: review.build,
      earlier: posted.slice(0, -1).map((event) => ({ name: `comment ${event.comment.id}`, text: event.comment.body })),
    },
    { config, git: repo.git, conditions },
  );
}

/** The validator on one record's own comment, as its seat runs it before posting. */
function validateOwn(review, event, context) {
  if (event.pass === REWORK) return validateRework(review, event.after, context);
  return validate(
    { text: event.comment.body, pr: review.pr, pass: event.pass, head: event.after.head },
    { config: context.config, conditions: context.conditions },
  );
}

const reasonIds = (result) => unique(result.reasons.map(({ id }) => id));

/**
 * The one FAIL that Read-back lets a preflight pass: `finding-carry` on a record of the pass about
 * to read, or of a later one, for a finding that no record before that one has.
 */
function allowedByReadBack(item, review, pass, config) {
  if (item.rule !== "finding-carry") return false;
  const all = records(review);
  const named = all.find((event) => event.url === item.comment);
  if (!named) return false;
  const position = (id) => config.passes.findIndex((entry) => entry.id === id);
  if (position(named.pass) < position(pass)) return false;
  return !all.slice(0, all.indexOf(named)).some((event) => (event.record.findings ?? []).some(({ id }) => id === item.finding));
}

/**
 * The two checks that run before anyone reads new commits, at the moment before one record. `ran` counts the
 * preflights: one more here, once both checks have answered, so that one that was not run is not counted.
 */
async function preflight(review, event, context, ran = { count: 0 }) {
  const point = review.at(event.before);
  const validator = validateRework(review, event.before, context);
  const check = await runCheck(context.config, point);
  const fails = check.items.filter((item) => item.severity === "fail");
  const allowed = fails.filter((item) => allowedByReadBack(item, review, event.pass, context.config));
  ran.count += 1;
  return { validator, check, allowed, stopping: fails.filter((item) => !allowed.includes(item)) };
}

function describe(expect, gap) {
  const parts = [];
  if (expect.passes) parts.push(gap ? "passes: gap" : "passes");
  if (expect.noFail) parts.push("no FAIL");
  if (expect.fail) parts.push(list(unique([...expect.fail, ...(expect.also ?? [])]), "FAIL"));
  if (expect.failOn) parts.push(`FAIL ${expect.failOn.rule} on comment ${expect.failOn.record.comment.id}, to the end`);
  for (const rule of expect.notice ?? []) parts.push(`NOTICE ${rule}`);
  for (const rule of expect.unverified ?? []) parts.push(`UNVERIFIED ${rule}`);
  if (expect.step) parts.push(`status names "${expect.step}" next`);
  for (const { record, fail } of expect.after ?? []) parts.push(`right after comment ${record.comment.id}: ${list(fail, "FAIL")}`);
  if (expect.refused) parts.push(`the validator refuses (${expect.refused.join(", ")})`);
  return parts.join("; ");
}

/** One case or part, at the end of its review. */
export async function judgeCase(item, context) {
  const { review, expect } = item;
  const label = `case ${item.id}: ${item.title}`;
  try {
    const point = review.at();
    const check = await runCheck(context.config, point);
    const status = await runStatus(context.config, point);
    const fails = rulesOf(check.items, "fail");
    const notices = rulesOf(check.items, "notice");
    const unverified = rulesOf(check.items, "unverified");
    const clean = Boolean(expect.passes || expect.noFail);
    const wrong = [];

    const expectedFails = unique([...(expect.fail ?? []), ...(expect.also ?? [])]);
    if (!same(fails, expectedFails)) wrong.push(`check prints ${list(fails, "FAIL")}`);
    for (const [name, got, wanted] of [["NOTICE", notices, expect.notice ?? []], ["UNVERIFIED", unverified, expect.unverified ?? []]]) {
      const missing = wanted.filter((rule) => !got.includes(rule));
      if (missing.length) wrong.push(`check prints no ${name} ${missing.join(", ")}`);
      const extra = got.filter((rule) => !wanted.includes(rule));
      if (clean && extra.length) wrong.push(`check also prints ${name} ${extra.join(", ")}`);
    }
    const next = status.view.next;
    if (expect.passes && (next.step !== "authorize" || next.blocked !== "no gate configured")) {
      wrong.push(`status names "${next.step}" next, blocked: ${next.blocked}`);
    }
    if (expect.step && next.step !== expect.step) wrong.push(`status names "${next.step}" next`);

    if (expect.failOn) {
      const { rule, record } = expect.failOn;
      const from = review.events.indexOf(record);
      for (const event of review.events.slice(from)) {
        const then = await runCheck(context.config, review.at(event.after));
        if (!then.items.some((entry) => entry.severity === "fail" && entry.rule === rule && entry.comment === record.url)) {
          wrong.push(`no FAIL ${rule} names comment ${record.comment.id} after event ${review.events.indexOf(event) + 1} of ${review.events.length}`);
        }
      }
    }
    for (const { record, fail } of expect.after ?? []) {
      const then = await runCheck(context.config, review.at(record.after));
      const got = rulesOf(then.items, "fail");
      if (!same(got, unique(fail))) wrong.push(`right after comment ${record.comment.id} check prints ${list(got, "FAIL")}`);
      const naming = unique(then.items.filter((entry) => entry.severity === "fail" && entry.comment === record.url).map((entry) => entry.rule));
      if (!same(naming, unique(fail))) wrong.push(`right after comment ${record.comment.id}, ${list(naming, "FAIL")} names it`);
    }
    if (expect.refused) {
      const result = validateRework(review, point, context);
      if (!same(reasonIds(result), unique(expect.refused))) {
        wrong.push(result.ok ? "the validator accepts the Pass 1.7 comments" : `the validator refuses for ${reasonIds(result).join(", ")}`);
      }
    }
    return [{ ok: wrong.length === 0, label, expected: describe(expect, item.gap), got: wrong.join("; "), output: `${check.text}${status.text}` }];
  } catch (error) {
    // `threw` marks a line that differs only because the run threw. It is a field and not the text:
    // a right refusal can quote an "error:" of Git's own. Such a line shows no answer, so it kills no mutant.
    return [{ ok: false, label, expected: describe(expect, item.gap), got: `error: ${error.message}`, output: "", threw: true }];
  }
}

/**
 * A review the spec replays one record at a time. Each seat validates its comment, posts it and
 * reads back; Pass 2, Pass 2.5 and a redesign's fresh Pass 1 run the two preflight checks first.
 */
export async function judgeReadBack(item, context) {
  const { review } = item;
  const label = `read-back ${item.id}: ${item.title}`;
  const wrong = [];
  const allowedAt = [];
  // The preflights that were run. `preflight` counts each one itself, and the review's records say how many are owed.
  const ran = { count: 0 };
  const takesOne = (event) => PREFLIGHT.includes(event.pass) || (event.pass === "1" && event.reread);
  // The records that went all the way: validated, posted and read back. Counted here, where each is, and not taken from the review.
  let replayed = 0;
  let threw = false;
  try {
    for (const event of records(review)) {
      const what = `Pass ${event.pass} (comment ${event.comment.id})`;
      if (takesOne(event)) {
        const before = await preflight(review, event, context, ran);
        if (!before.validator.ok) wrong.push(`before ${what} the validator refuses for ${reasonIds(before.validator).join(", ")}`);
        if (before.stopping.length) wrong.push(`before ${what} check prints ${list(unique(before.stopping.map(({ rule }) => rule)), "FAIL")}`);
        if (before.allowed.length) allowedAt.push(`before ${what}`);
      }
      const own = validateOwn(review, event, context);
      if (!own.ok) wrong.push(`the validator refuses ${what} for ${reasonIds(own).join(", ")}`);
      const after = await runCheck(context.config, review.at(event.after));
      const fails = after.items.filter((entry) => entry.severity === "fail");
      const naming = fails.filter((entry) => entry.comment === event.url);
      if (naming.length) wrong.push(`right after ${what}, ${list(unique(naming.map(({ rule }) => rule)), "FAIL")} names it`);
      if (event.pass === "2.5" && fails.length) wrong.push(`right after ${what} check prints ${list(unique(fails.map(({ rule }) => rule)), "FAIL")}`);
      replayed += 1;
    }
    if (Boolean(item.allowed) !== allowedAt.length > 0) {
      wrong.push(item.allowed ? "no preflight meets the FAIL that Read-back allows" : `the FAIL that Read-back allows turns up ${allowedAt.join(" and ")}`);
    }
  } catch (error) {
    // Marked only where nothing else is wrong: what was found before the run threw is an answer.
    threw = wrong.length === 0;
    wrong.push(`error: ${error.message}`);
  }
  const count = records(review).length;
  if (replayed !== count) wrong.push(`${replayed} of the review's ${count} records were validated and read back`);
  const owed = records(review).filter(takesOne).length;
  if (ran.count !== owed) wrong.push(`${ran.count} of the ${owed} preflights that the review's records take were run`);
  const expected = `${replayed} records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; ${ran.count} preflights, ${
    item.allowed ? `with the one FAIL that Read-back allows ${allowedAt.join(" and ")}` : "none with a FAIL"
  }`;
  return [{ ok: wrong.length === 0, label, expected, got: wrong.join("; "), output: "", ...(threw ? { threw } : {}) }];
}

/** The moments where the spec says the preflight stops a faulty review. */
export async function judgeStops(item, context) {
  const lines = [];
  for (const stop of item.stops ?? []) {
    const { before: event, rule, refused } = stop;
    const label = `preflight ${item.id}: stops before Pass ${event.pass}${event.reread ? " again" : ""} (comment ${event.comment.id})`;
    const expected = `FAIL ${rule}${refused ? `; the validator refuses (${refused.join(", ")})` : ""}`;
    const wrong = [];
    let output = "";
    let threw = false;
    try {
      const result = await preflight(item.review, event, context);
      output = result.check.text;
      if (!result.stopping.some((entry) => entry.rule === rule)) {
        wrong.push(`check prints ${list(unique(result.stopping.map((entry) => entry.rule)), "FAIL")} that stops it`);
      }
      if (refused && !same(reasonIds(result.validator), unique(refused))) {
        wrong.push(result.validator.ok ? "the validator accepts" : `the validator refuses for ${reasonIds(result.validator).join(", ")}`);
      }
    } catch (error) {
      threw = wrong.length === 0;
      wrong.push(`error: ${error.message}`);
    }
    // `stop` says which stop this line judged, as the things themselves and not as text: the line
    // that holds the run to the list reads it, since a count of a case's lines cannot tell one stop from another.
    lines.push({ ok: wrong.length === 0, label, expected, got: wrong.join("; "), output, stop: { id: item.id, review: item.review, before: event, rule, refused }, ...(threw ? { threw } : {}) });
  }
  return lines;
}
