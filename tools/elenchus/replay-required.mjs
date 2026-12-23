/**
 * What docs/specs/s00.3-seat-records.md requires of the replay, written apart from the cases.
 *
 * replay-cases.mjs builds the reviews and says what each expects. A case that loses its stop, its
 * read-back mark or half of its expectation there, or goes away, would leave a replay that still
 * passes on what is left. So the spec's Replay cases table and its read-back and preflight
 * paragraph are written here a second time, as one list, and the replay sets the cases against it
 * before it runs them: a case, a mark, a stop, a record or a part of a result that one has and the
 * other has not is a difference.
 *
 * One entry is: the case or part; its review's records in the order they are posted, by pass,
 * with `r` after a re-read; the result the spec's table gives it; and then its marks.
 *   passes, passes: gap, no FAIL        as the table says
 *   FAIL a, b                            `check` prints exactly these rules, with any after `also`
 *   FAIL a on 2#1 to the end             a FAIL of that rule names the first record of Pass 2 from
 *                                        the moment it is posted to the end
 *   NOTICE a, UNVERIFIED a               such a line is printed
 *   status: 1.7                          what `status` names next
 *   after 1.7#1: FAIL a                  what `check` prints right after the first Pass 1.7 record
 *   refused: a, b                        the validator refuses the Pass 1.7 comments for these reasons
 *   readBack                             replayed one record at a time; `allowed` where a preflight
 *                                        meets the one FAIL that Read-back allows
 *   stops                                the records before which the preflight has to stop, each
 *                                        with its FAIL rule and what the validator refuses for
 * The table's 36 rows are here as 78 cases and parts. Case 13b is replayed one record at a time
 * though the spec's paragraph does not name it: it is a review that passes, added beside case 13.
 */
const ROUND = "0 1 1.5 1.7 2 2.5 3";
const READ = { readBack: true };
const ALLOWED = { readBack: true, allowed: true };

const LIST = [
  ["1", ROUND, "passes", READ],
  ["2", ROUND, "passes", READ],
  ["3", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes", READ],
  ["4", "0 1 1.5 1.7 2 2.5 1.7r 2r 2.5r 3", "passes", READ],
  ["5", "0 1 1.5 1.7 1r 1.7r 2 2.5 3", "passes", READ],
  ["6", "0 1 1.5 1.7 2 2.5 1.7r 2.5r 3", "passes", READ],
  ["7", ROUND, "passes", READ],
  ["8", ROUND, "passes; UNVERIFIED route", READ],
  ["9", "0 1 1.5 1.7 1.7 2 2.5 3", "no FAIL; NOTICE record replacement"],
  ["10", "0 1 1.5 2 2.5 3", "FAIL sequence, sha-chain; status: 1.7"],
  ["11a", ROUND, "FAIL commits"],
  ["11b", ROUND, "FAIL commits"],
  ["12a", ROUND, "FAIL finding-carry"],
  ["12b", ROUND, "FAIL finding-carry"],
  ["12c", ROUND, "FAIL finding-carry"],
  ["12d", ROUND, "FAIL finding-carry"],
  ["13", ROUND, "FAIL authors"],
  ["13b", ROUND, "passes", READ],
  ["13c", ROUND, "FAIL authors; refused: chain-authors"],
  ["14a", ROUND, "FAIL commits"],
  ["14b", ROUND, "FAIL commits"],
  ["14c", ROUND, "FAIL commits"],
  ["14d", ROUND, "FAIL commits"],
  ["14e", ROUND, "FAIL commits"],
  ["14f", ROUND, "FAIL commits"],
  ["15a", ROUND, "FAIL coverage"],
  ["15b", ROUND, "FAIL coverage"],
  ["16a", ROUND, "FAIL route"],
  ["16b", ROUND, "FAIL route"],
  ["16c", ROUND, "FAIL route"],
  ["16d", ROUND, "FAIL route"],
  ["17a", ROUND, "FAIL route"],
  ["17b", ROUND, "FAIL route"],
  ["18", "0", "NOTICE record_authors; status: 0"],
  ["18b", ROUND, "FAIL posted_by"],
  ["19a", "0 1 1.5 1.7 2 2.5", "FAIL head"],
  ["19b", ROUND, "FAIL head"],
  ["20", ROUND, "status: 3"],
  ["21", "0 1 1.5 1.7 2 2.5 2.5 3", "passes; NOTICE record replacement"],
  ["22a", "0 1 1.5 1.7 2 2r 2.5 3", "passes: gap; refused: chain-end, output-sha"],
  ["22b", "0 1 1.5 1.7 2 1.7r 2.5 3", "passes: gap"],
  ["22c", "0 1 1.5 1.7 2 2.5 2.5r 3", "passes: gap; refused: chain-end, output-sha"],
  ["22d", "0 1 1.5 1.7 2 1.7r 1r 2.5 3", "passes: gap"],
  ["23", ROUND, "FAIL sha-chain"],
  ["24a", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes: gap; after 1.7#1: FAIL commits; refused: chain-commits", { stops: [["2#1", "commits", "chain-commits"]] }],
  ["24b", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes: gap; after 1.7#1: FAIL authors; refused: chain-authors"],
  ["24c", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes: gap; after 1.7#2: no FAIL; refused: chain-link"],
  ["24d", ROUND, "passes: gap; after 1.7#1: no FAIL; refused: chain-authors, chain-runtime"],
  ["24e", "0 1 1.5 1r 1.7 2 2.5 3", "passes: gap; after 1.7#1: no FAIL; refused: chain-start"],
  ["24f", "0 1 1.5 1r 1.7 2 2.5 3", "passes: gap; after 1.7#1: no FAIL; refused: chain-start"],
  ["25a", "0 1 1.5 1.7 2 2 2.5 3", "passes; NOTICE record replacement", READ],
  ["25b", "0 1 1.5 1.7 2 2.5 2.5 3", "passes; NOTICE record replacement", READ],
  ["26a", "0 1 1.5 1.7 2 1.7r 2.5 3", "FAIL schema"],
  ["26b", "0 1 1.5 1.7 2 2.5 2 3", "FAIL schema"],
  ["27a", "0 1 1.5 1.7 2 2.5 3 2.5", "FAIL schema; status: 3"],
  ["27b", ROUND, "passes", READ],
  ["28a", ROUND, "FAIL sha-chain"],
  ["28b", ROUND, "passes", READ],
  ["29a", ROUND, "passes: gap"],
  ["29b", ROUND, "passes: gap"],
  ["30a", "0 0", "FAIL retries; status: 0"],
  ["30b", "0 0 0", "FAIL retries; status: escalate to Beni"],
  ["31a", ROUND, "passes", READ],
  ["31b", ROUND, "passes", READ],
  ["31c", ROUND, "passes", READ],
  ["31d", ROUND, "passes", READ],
  ["31e", ROUND, "passes", READ],
  ["31f", ROUND, "passes", READ],
  ["32a", "0 1 1.5 1.7 2 1.7r 1r 1.7 2r 2.5 3", "passes; NOTICE record replacement", ALLOWED],
  ["32b", "0 1 1.5 1.7 2 2.5 1.7r 1r 1.7 2r 2.5r 3", "passes; NOTICE record replacement", ALLOWED],
  ["32c", "0 1 1.5 1.7 2 2.5 1.7r 1r 1.7 2r 2.5r 3", "passes; NOTICE record replacement", ALLOWED],
  ["32d", "0 1 1.5 1.7 2 2.5 1.7r 1r 2r 2.5r 3", "passes", ALLOWED],
  ["33a", "0 1 1.5 1.7 2 1.7r 1r 1.7 2.5 3", "FAIL finding-carry", { stops: [["2.5#1", "finding-carry"]] }],
  ["33b", "0 1 1.5 1.7 2 1.7r 1r 1.7r 2r 2.5 3", "FAIL schema; also FAIL finding-carry"],
  ["34a", "0 1 1.5 2 1.7 2 2.5 3", "FAIL sequence; FAIL sequence on 2#1 to the end; NOTICE record replacement", { stops: [["2#2", "sequence"]] }],
  ["34b", "0 1 1.5 2 1.7 1.7r 2r 2.5 3", "FAIL sequence; FAIL sequence on 2#1 to the end", { stops: [["2#2", "sequence"]] }],
  ["35", "0 1 1.5 1.7 2 1r 1.7r 2r 2.5 3", "FAIL sha-chain; FAIL sha-chain on 1.7#2 to the end", { stops: [["2#2", "sha-chain"]] }],
  ["36", "0 1 1.5 1.7 2 1.7r 1r 2r 2.5 3", "FAIL finding-carry; FAIL finding-carry on 2#1 to the end", { stops: [["1#2", "finding-carry"], ["2#2", "finding-carry"]] }],
];

/** The spec's table has this many rows, numbered from 1. */
export const ROWS = 36;

const stopText = ([before, rule, ...refused]) => `before ${before}: FAIL ${rule}${refused.length ? `; refused: ${refused.join(", ")}` : ""}`;

/** The list, one entry per case or part, in the form `stated` gives a built case. */
export const REQUIRED = Object.freeze(LIST.map(([id, records, expect, marks = {}]) => Object.freeze({
  id,
  records,
  expect,
  readBack: Boolean(marks.readBack),
  allowed: Boolean(marks.allowed),
  stops: Object.freeze((marks.stops ?? []).map(stopText)),
})));

const recordsOf = (review) => review.events.filter((event) => event.kind === "record");
const sorted = (values) => [...values].sort().join(", ");
const EXPECT_KEYS = ["passes", "noFail", "fail", "also", "failOn", "notice", "unverified", "step", "after", "refused"];
const CASE_KEYS = ["id", "title", "review", "expect", "readBack", "allowed", "gap", "stops"];

/** One built case, said the way the list says it. `unread` names what the case holds that this form cannot say. */
export function stated(item) {
  const all = recordsOf(item.review);
  const nth = (record) => {
    const same = all.filter((event) => event.pass === record.pass);
    return same.includes(record) ? `${record.pass}#${same.indexOf(record) + 1}` : "a record that is not in the review";
  };
  const { expect } = item;
  const parts = [];
  if (expect.passes === true) parts.push(item.gap ? "passes: gap" : "passes");
  if (expect.noFail === true) parts.push("no FAIL");
  if (expect.fail) parts.push(`FAIL ${sorted(expect.fail)}`);
  if (expect.also) parts.push(`also FAIL ${sorted(expect.also)}`);
  if (expect.failOn) parts.push(`FAIL ${expect.failOn.rule} on ${nth(expect.failOn.record)} to the end`);
  if (expect.notice) parts.push(`NOTICE ${sorted(expect.notice)}`);
  if (expect.unverified) parts.push(`UNVERIFIED ${sorted(expect.unverified)}`);
  if (expect.step !== undefined) parts.push(`status: ${expect.step}`);
  for (const { record, fail } of expect.after ?? []) parts.push(`after ${nth(record)}: ${fail.length ? `FAIL ${sorted(fail)}` : "no FAIL"}`);
  if (expect.refused) parts.push(`refused: ${sorted(expect.refused)}`);
  const unread = [
    ...Object.keys(item).filter((key) => !CASE_KEYS.includes(key)).map((key) => `the mark ${key}`),
    ...Object.keys(expect).filter((key) => !EXPECT_KEYS.includes(key)).map((key) => `the expectation ${key}`),
    ...(item.gap && expect.passes !== true ? ["a gap mark on a case that is not expected to pass"] : []),
    ...(item.allowed && !item.readBack ? ["an allowed mark on a case that is not replayed one record at a time"] : []),
  ];
  return {
    id: item.id,
    records: all.map((event) => `${event.pass}${event.reread ? "r" : ""}`).join(" "),
    expect: parts.join("; "),
    readBack: Boolean(item.readBack),
    allowed: Boolean(item.allowed),
    stops: (item.stops ?? []).map(({ before, rule, refused = [] }) => stopText([nth(before), rule, ...[...refused].sort()])),
    unread,
  };
}

const number = (id) => Number.parseInt(id, 10);

/** Every difference between the built cases and the list, each as one sentence. An empty answer means they say the same. */
export function differences(cases, list = REQUIRED) {
  const found = [];
  const ids = cases.map(({ id }) => id);
  for (const id of new Set(ids.filter((one, index) => ids.indexOf(one) !== index))) found.push(`case ${id} is built more than once`);
  const rows = new Set(list.map(({ id }) => number(id)));
  for (let row = 1; row <= ROWS; row += 1) if (!rows.has(row)) found.push(`the list has no entry for row ${row} of the spec's table`);
  for (const row of rows) if (!(row >= 1 && row <= ROWS)) found.push(`the list has an entry for row ${row}, and the spec's table has rows 1 to ${ROWS}`);
  for (const wanted of list) {
    const item = cases.find(({ id }) => id === wanted.id);
    if (!item) {
      found.push(`case ${wanted.id} is in the list and is not built`);
      continue;
    }
    const got = stated(item);
    for (const what of got.unread) found.push(`case ${wanted.id} has ${what}, which the list cannot say`);
    if (got.records !== wanted.records) found.push(`case ${wanted.id}: its records are ${got.records || "none"}, and the list has ${wanted.records}`);
    if (got.expect !== wanted.expect) found.push(`case ${wanted.id}: it expects "${got.expect}", and the list has "${wanted.expect}"`);
    if (got.readBack !== wanted.readBack) found.push(`case ${wanted.id}: it is ${got.readBack ? "" : "not "}replayed one record at a time, and in the list it is${wanted.readBack ? "" : " not"}`);
    if (got.allowed !== wanted.allowed) found.push(`case ${wanted.id}: it is ${got.allowed ? "" : "not "}marked as meeting the FAIL that Read-back allows, and in the list it is${wanted.allowed ? "" : " not"}`);
    for (const stop of wanted.stops.filter((one) => !got.stops.includes(one))) found.push(`case ${wanted.id}: the list has a stop "${stop}", and the case has not`);
    for (const stop of got.stops.filter((one) => !wanted.stops.includes(one))) found.push(`case ${wanted.id}: it has a stop "${stop}", and the list has not`);
    if (got.stops.length !== new Set(got.stops).size) found.push(`case ${wanted.id}: it has one stop twice`);
  }
  for (const id of new Set(ids)) if (!list.some((wanted) => wanted.id === id)) found.push(`case ${id} is built and is not in the list`);
  return found;
}

/** What the list holds, counted. */
export function counts(list = REQUIRED) {
  return {
    cases: list.length,
    rows: new Set(list.map(({ id }) => number(id))).size,
    readBack: list.filter(({ readBack }) => readBack).length,
    allowed: list.filter(({ allowed }) => allowed).length,
    stops: list.reduce((sum, { stops }) => sum + stops.length, 0),
  };
}

/** The line of the replay that sets the built cases against the list, before any of them is run. */
export function requiredLine(cases, list = REQUIRED) {
  const found = differences(cases, list);
  const has = counts(list);
  return {
    ok: found.length === 0,
    label: "spec: the cases as they are built, set against the list written from the spec's Replay cases and its read-back and preflight paragraph, before any is run",
    expected: `${has.cases} cases and parts of rows 1 to ${ROWS}, each with its records and its result; ${has.readBack} replayed one record at a time, ${has.allowed} of them with the FAIL that Read-back allows; ${has.stops} preflight stops`,
    got: `${found.length} differ`,
    output: found.join("\n"),
  };
}

/** The line that holds the run to the list: one judged line for each case, each read-back and each stop the list names. */
export function judgedLine(parts, list = REQUIRED) {
  const found = [];
  const tally = (lines, word) => {
    const seen = new Map();
    for (const { label } of lines) {
      const id = label.match(new RegExp(`^${word} ([0-9]+[a-z]?):`))?.[1] ?? `a line that names no case (${label})`;
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    return seen;
  };
  const compare = (name, seen, wanted) => {
    for (const [id, times] of wanted) if ((seen.get(id) ?? 0) !== times) found.push(`${name} ${id}: ${seen.get(id) ?? 0} lines, and the list asks for ${times}`);
    for (const [id, times] of seen) if (!wanted.has(id)) found.push(`${name} ${id}: ${times} lines, and the list asks for none`);
  };
  compare("case", tally(parts.cases, "case"), new Map(list.map(({ id }) => [id, 1])));
  compare("read-back", tally(parts.readBack, "read-back"), new Map(list.filter(({ readBack }) => readBack).map(({ id }) => [id, 1])));
  compare("preflight", tally(parts.stops, "preflight"), new Map(list.filter(({ stops }) => stops.length).map(({ id, stops }) => [id, stops.length])));
  const has = counts(list);
  return {
    ok: found.length === 0,
    label: "spec: the run itself, set against the same list",
    expected: `one line for each of the ${has.cases} cases and parts, one for each of the ${has.readBack} replayed one record at a time, and one for each of the ${has.stops} preflight stops`,
    got: `${found.length} differ`,
    output: found.join("\n"),
  };
}

const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
/** The same review with one of its events left out, for a look at what `stated` says of it. Nothing is run on it. */
const lacking = (review, event) => Object.create(review, { events: { value: review.events.filter((one) => one !== event) } });

/**
 * The built cases with one thing taken out or made weaker, one at a time: a case, a mark, a stop
 * or a part of one, a part of a result, a record of a review. Each has to be a difference against
 * the list. Each edit is { kind, name, cases }; no built case is changed, only copied.
 */
export function caseEdits(cases) {
  const edits = [];
  const swap = (kind, name, item, to) => edits.push({ kind, name: `case ${item.id}, ${name}`, cases: cases.map((one) => (one === item ? to : one)) });
  for (const item of cases) {
    edits.push({ kind: "a case taken out", name: `case ${item.id} taken out`, cases: cases.filter((one) => one !== item) });
    for (const mark of ["readBack", "allowed", "gap"]) if (item[mark]) swap(`a mark taken out`, `without its ${mark} mark`, item, without(item, mark));
    const all = recordsOf(item.review);
    for (const [index, stop] of (item.stops ?? []).entries()) {
      const rest = item.stops.filter((one) => one !== stop);
      const here = `its stop before Pass ${stop.before.pass}${item.stops.length > 1 ? ` (${index + 1} of ${item.stops.length})` : ""}`;
      swap("a stop taken out", `without ${here}`, item, { ...item, stops: rest });
      if (stop.refused) swap("a stop made weaker", `${here} without what the validator refuses for`, item, { ...item, stops: [...rest, without(stop, "refused")] });
      swap("a stop made weaker", `${here} with another rule`, item, { ...item, stops: [...rest, { ...stop, rule: stop.rule === "schema" ? "sequence" : "schema" }] });
      for (const other of all.filter((event) => event !== stop.before && event.pass === stop.before.pass && !item.stops.some((one) => one.before === event))) {
        swap("a stop made weaker", `${here} moved to another record of that pass`, item, { ...item, stops: [...rest, { ...stop, before: other }] });
      }
    }
    const { expect } = item;
    const weaker = (name, to) => swap("a result made weaker", name, item, { ...item, expect: to });
    for (const key of Object.keys(expect)) {
      if (key === "passes") weaker("no FAIL in place of passes", { ...without(expect, "passes"), noFail: true });
      weaker(`without ${key} in its result`, without(expect, key));
      if (Array.isArray(expect[key]) && expect[key].length > 1) {
        for (const [index] of expect[key].entries()) weaker(`without part ${index + 1} of ${key} in its result`, { ...expect, [key]: expect[key].filter((_, at) => at !== index) });
      }
    }
    if (expect.failOn) {
      const other = all.find((event) => event !== expect.failOn.record && event.pass === expect.failOn.record.pass);
      if (other) weaker("its FAIL to the end on another record of that pass", { ...expect, failOn: { ...expect.failOn, record: other } });
    }
    for (const [index, entry] of (expect.after ?? []).entries()) {
      const others = expect.after.filter((_, at) => at !== index);
      if (entry.fail.length) weaker("no FAIL right after its record", { ...expect, after: [...others, { ...entry, fail: [] }] });
      const other = all.find((event) => event !== entry.record && event.pass === entry.record.pass);
      if (other) weaker("its result right after another record of that pass", { ...expect, after: [...others, { ...entry, record: other }] });
    }
    for (const [index, event] of all.entries()) {
      // A record that a stop or a result names is left in: without it that name says nothing.
      const named = [...(item.stops ?? []).map(({ before }) => before), expect.failOn?.record, ...(expect.after ?? []).map(({ record }) => record)];
      if (named.includes(event)) continue;
      swap("a record taken out", `without record ${index + 1} of ${all.length}, of Pass ${event.pass}`, item, { ...item, review: lacking(item.review, event) });
    }
  }
  return edits;
}

/**
 * The built cases with one part of what they expect made wrong, one at a time: a FAIL, a NOTICE
 * or an UNVERIFIED that the case does not print, another step for `status` to name, another
 * reason for the validator, another rule on a stop, and the mark that says whether a replay one
 * record at a time meets the FAIL that Read-back allows, turned over. Where `caseEdits` asks
 * whether the list reads each part of a case, this asks whether the judge does: each edited case
 * is judged, and has to differ. Each edit is { kind, name, how, item }, where `how` names the
 * judge: "case", "stops" or "readBack". No built case is changed, only copied.
 */
export function wrongEdits(cases) {
  const edits = [];
  const other = (held, ...from) => from.find((value) => !(held ?? []).includes(value));
  for (const item of cases) {
    const { expect } = item;
    const wrong = (kind, name, to) => edits.push({ kind, name: `case ${item.id}, ${name}`, how: "case", item: { ...item, expect: to } });
    const rule = other([...(expect.fail ?? []), ...(expect.also ?? [])], "schema", "sequence");
    wrong("a FAIL that the case does not print", `expecting FAIL ${rule} too`, { ...expect, fail: [...(expect.fail ?? []), rule] });
    for (const index of (expect.fail ?? []).keys()) {
      wrong("a FAIL of the case left out of its result", `without FAIL ${expect.fail[index]}`, { ...expect, fail: expect.fail.filter((_, at) => at !== index) });
    }
    const notice = other(expect.notice, "merged", "config");
    wrong("a NOTICE that the case does not print", `expecting NOTICE ${notice} too`, { ...expect, notice: [...(expect.notice ?? []), notice] });
    const unverified = other(expect.unverified, "route", "commits");
    wrong("an UNVERIFIED that the case does not print", `expecting UNVERIFIED ${unverified} too`, { ...expect, unverified: [...(expect.unverified ?? []), unverified] });
    wrong("another step for status to name", "expecting status to name a step that no configuration has", { ...expect, step: "no such step" });
    const reason = other(expect.refused, "pr", "pass");
    wrong("another reason for the validator", `expecting the validator to refuse for ${reason} too`, { ...expect, refused: [...(expect.refused ?? []), reason] });
    if (expect.failOn) {
      const named = other([expect.failOn.rule], "schema", "sequence");
      wrong("another rule to the end", `expecting FAIL ${named} on its record to the end`, { ...expect, failOn: { ...expect.failOn, rule: named } });
    }
    for (const [index, entry] of (expect.after ?? []).entries()) {
      const more = other(entry.fail, "schema", "sequence");
      const rest = expect.after.filter((_, at) => at !== index);
      wrong("a FAIL that is not printed right after a record", `expecting FAIL ${more} too right after its record ${index + 1}`, { ...expect, after: [...rest, { ...entry, fail: [...entry.fail, more] }] });
    }
    for (const [index, stop] of (item.stops ?? []).entries()) {
      const rest = item.stops.filter((one) => one !== stop);
      const here = `its stop before Pass ${stop.before.pass}${item.stops.length > 1 ? ` (${index + 1} of ${item.stops.length})` : ""}`;
      const named = other([stop.rule], "schema", "sequence");
      edits.push({ kind: "another rule on a stop", name: `case ${item.id}, ${here} on FAIL ${named}`, how: "stops", item: { ...item, stops: [...rest, { ...stop, rule: named }] } });
      const refused = other(stop.refused, "pr", "pass");
      edits.push({ kind: "another reason for the validator on a stop", name: `case ${item.id}, ${here} with the validator refusing for ${refused} too`, how: "stops", item: { ...item, stops: [...rest, { ...stop, refused: [...(stop.refused ?? []), refused] }] } });
    }
    if (item.readBack) {
      edits.push({ kind: "the mark for the FAIL that Read-back allows, turned over", name: `case ${item.id}, ${item.allowed ? "not " : ""}marked as meeting it`, how: "readBack", item: { ...item, allowed: !item.allowed } });
    }
  }
  return edits;
}

/**
 * Three steps of the run, each left out in turn: the judging of one case, the replay of one case
 * one record at a time, and the stops of one case. `leftOut(step, item)` says whether the run
 * skips that step for that case. The line that counts what the run judged has to name each.
 */
export function stepsLeftOut(cases, list = REQUIRED) {
  const last = (wanted) => list.filter(wanted).at(-1).id;
  const only = (step, id) => (at, item) => at === step && item.id === id;
  const [judged, replayed, stopped] = [last(() => true), last(({ readBack }) => readBack), last(({ stops }) => stops.length)];
  if (![judged, replayed, stopped].every((id) => cases.some((item) => item.id === id))) throw new Error("stepsLeftOut: the cases lack one that the list names");
  return [
    { name: `case ${judged} is not judged`, leftOut: only("case", judged) },
    { name: `case ${replayed} is not replayed one record at a time`, leftOut: only("readBack", replayed) },
    { name: `the stops of case ${stopped} are not run`, leftOut: only("stops", stopped) },
  ];
}
