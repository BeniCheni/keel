/**
 * The configuration mutants of the spec's Mutation floor. Each changes one thing in a copy of
 * `.elenchus.json`; the replay then has to print at least one difference.
 *
 * One kind is not written out here but built from the configuration's own lists: for every ordered
 * pair of two different values that it lists for one vendor's models, or for one vendor's efforts,
 * a request of the first observed as the second is accepted. A value that the configuration gains
 * brings its pairs along. Each such mutant has a case of its own (replay-required.mjs, PAIRS), and
 * the replay counts it as killed only where that case's line differs and no other line does.
 *
 * Two more list a value that no pair is written for, an effort of Claude's and a model of Codex's.
 * No case asks for either, so the one line that can differ is the one that sets the pairs a
 * configuration gives against the pairs written by hand, and the replay counts such a mutant as
 * killed only where that line differs.
 */
const pass = (config, id) => config.passes.find((entry) => entry.id === id);
const without = (values, value) => values.filter((entry) => entry !== value);

function mutant(name, change) {
  return { name, change };
}

const LISTS = ["models", "efforts"];

/**
 * Every ordered pair of two different values that a configuration lists for one vendor's models,
 * or for one vendor's efforts, in the configuration's own order: { vendor, field, requested, observed }.
 */
export function listedPairs(config) {
  const pairs = [];
  for (const [vendor, lists] of Object.entries(config.vendors ?? {})) {
    for (const field of LISTS) {
      const values = Object.keys(lists[field] ?? {});
      for (const requested of values) for (const observed of values) if (requested !== observed) pairs.push({ vendor, field, requested, observed });
    }
  }
  return pairs;
}

const accepted = (pair) => ({
  ...mutant(`accept a request for ${pair.requested} observed as ${pair.observed}, of ${pair.vendor}'s ${pair.field}`, (config) => {
    config.vendors[pair.vendor][pair.field][pair.requested].push(pair.observed);
  }),
  pair,
});

/** A value that one list gains, with itself as what a seat may report for it. No pair is written for it, and no case asks for it. */
const gained = (vendor, field, value) => ({
  ...mutant(`list ${value} among ${vendor}'s ${field}, where no pair is written for it`, (config) => {
    config.vendors[vendor][field][value] = [value];
  }),
  lists: true,
});

/** The mutants for one configuration: the ones written out here, and one for each pair that the configuration's own lists give. */
export const configMutants = (config) => [
  mutant("remove Pass 1.7", (config) => {
    config.passes = config.passes.filter(({ id }) => id !== "1.7");
  }),
  mutant("remove Pass 1.7, from carries too", (config) => {
    config.passes = config.passes.filter(({ id }) => id !== "1.7");
    config.finding_flow.carries = without(config.finding_flow.carries, "1.7");
  }),
  mutant("make Pass 1.7 read-only", (config) => {
    pass(config, "1.7").seat_kind = "read-only";
  }),
  mutant("make Pass 1.7 read-only and optional and take it out of carries", (config) => {
    Object.assign(pass(config, "1.7"), { seat_kind: "read-only", optional: true });
    config.finding_flow.carries = without(config.finding_flow.carries, "1.7");
  }),
  mutant("only take Pass 1.7 out of carries", (config) => {
    config.finding_flow.carries = without(config.finding_flow.carries, "1.7");
  }),
  mutant("only take Pass 2 out of carries", (config) => {
    config.finding_flow.carries = without(config.finding_flow.carries, "2");
  }),
  ...["0", "1", "1.5", "2", "2.5"].map((id) =>
    mutant(`make Pass ${id} writing`, (config) => {
      pass(config, id).seat_kind = "writing";
    })),
  mutant("turn carry_every_id off", (config) => {
    config.finding_flow.carry_every_id = false;
  }),
  mutant("remove ruling", (config) => {
    delete config.finding_flow.ruling;
  }),
  mutant("remove coverage from Pass 1", (config) => {
    delete pass(config, "1").coverage;
  }),
  mutant('weaken coverage on Pass 1 from "required" to true', (config) => {
    pass(config, "1").coverage = true;
  }),
  mutant("remove coverage from Pass 2.5", (config) => {
    delete pass(config, "2.5").coverage;
  }),
  mutant("require coverage of Pass 2", (config) => {
    pass(config, "2").coverage = "required";
  }),
  ...["0", "1.5", "2.5", "3"].map((id) =>
    mutant(`remove the route from Pass ${id}`, (config) => {
      delete pass(config, id).route;
    })),
  ...["2.5", "0", "1.5", "3"].map((id) =>
    mutant(`take Cowork off Pass ${id}`, (config) => {
      pass(config, id).route.runtimes = without(pass(config, id).route.runtimes, "Cowork");
    })),
  mutant("take Cowork off Passes 0, 1.5 and 3", (config) => {
    for (const id of ["0", "1.5", "3"]) pass(config, id).route.runtimes = without(pass(config, id).route.runtimes, "Cowork");
  }),
  mutant("set retry_cap to 1", (config) => {
    config.retry_cap = 1;
  }),
  mutant("set retry_cap to 3", (config) => {
    config.retry_cap = 3;
  }),
  mutant("name someone else in escalate_to", (config) => {
    config.escalate_to = "the PM";
  }),
  mutant("swap the two vendors' commit authors", (config) => {
    const { claude, codex } = config.vendors;
    [claude.authors, codex.authors] = [codex.authors, claude.authors];
  }),
  ...listedPairs(config).map(accepted),
  gained("claude", "efforts", "low"),
  gained("codex", "models", "gpt-6.1-made-up"),
  mutant("accept a second record author", (config) => {
    config.record_authors.push("another-login");
  }),
  // No made-up review is posted by this login or written by these authors, so no case moves with
  // them: the replay's own two lines on who posts and who writes have to (replay.mjs, `held`).
  mutant("accept a second record author whom no case names", (config) => {
    config.record_authors.push("second-login");
  }),
  mutant("accept a second record author on Pass 2 alone", (config) => {
    pass(config, "2").record_authors = [...config.record_authors, "second-login"];
  }),
  mutant("accept a second commit author for Claude", (config) => {
    config.vendors.claude.authors.push("Second Author <noreply@anthropic.com>");
  }),
  mutant("accept a second commit author for Codex", (config) => {
    config.vendors.codex.authors.push("Second Author <noreply@openai.com>");
  }),
];
