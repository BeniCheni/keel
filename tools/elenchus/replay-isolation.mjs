/**
 * No run of the replay may read what another run built. Every run builds its cases and its
 * validator comments anew, and this file holds the two checks that they share nothing that can
 * change: a walk through two builds that names every object both hold, and the spoiling of a
 * finished run's cases before the mutants run's last control.
 *
 * An object here is anything that can be changed in place: a plain object, a list, a Map, a Set
 * or an instance of a class. A frozen one cannot be changed, so two builds may share it, but what
 * it holds is walked all the same. Functions are code, and what a function closes over cannot be
 * walked, which is why the spoiling below is there too.
 */
const isObject = (value) => value !== null && typeof value === "object";

function children(value) {
  if (value instanceof Map) return [...value].flatMap(([key, held], index) => [[`<key ${index}>`, key], [`<value ${index}>`, held]]);
  if (value instanceof Set) return [...value].map((held, index) => [`<item ${index}>`, held]);
  return Object.keys(value).map((key) => [key, value[key]]);
}

/** Every object reachable from `root`, with the first path that leads to it. */
function reach(root, name) {
  const found = new Map();
  const walk = (value, path) => {
    if (!isObject(value) || found.has(value)) return;
    found.set(value, path);
    for (const [key, held] of children(value)) walk(held, `${path}.${key}`);
  };
  walk(root, name);
  return found;
}

/** The objects that two builds both hold and that are not frozen, each as the path to it in the first build. */
export function sharedBetween(first, second, name) {
  const [one, two] = [reach(first, name), reach(second, name)];
  return [...one].filter(([value]) => two.has(value) && !Object.isFrozen(value)).map(([, path]) => path);
}

/** The objects that two items of one build both hold under `key` and that are not frozen, each as the path to it. */
export function sharedWithin(items, key, name) {
  const held = new Map();
  const found = [];
  for (const [index, item] of items.entries()) {
    for (const [value, path] of reach(item[key], `${name}[${index}].${key}`)) {
      if (Object.isFrozen(value)) continue;
      if (held.has(value) && held.get(value).index !== index) found.push(`${path} is also ${held.get(value).path}`);
      else if (!held.has(value)) held.set(value, { index, path });
    }
  }
  return found;
}

/**
 * The line of the replay that walks two builds. `build` makes one build: { cases, comments },
 * and the comments that each validator comment is judged again as, with one other field moved,
 * are walked with it. The reviews that a case's expectation names are the case's own, so within
 * one build only the expectations are compared, each with every other.
 */
export function isolationLine(build) {
  const whole = () => {
    const { cases, comments } = build();
    return { cases, comments: [...comments, ...comments.flatMap((one) => one.cross?.() ?? [])] };
  };
  const [first, second] = [whole(), whole()];
  const between = [...sharedBetween(first.cases, second.cases, "cases"), ...sharedBetween(first.comments, second.comments, "comments")];
  const within = [...sharedWithin(first.cases, "expect", "cases"), ...sharedWithin(first.comments, "expect", "comments")];
  const count = (items) => reach(items, "").size;
  return {
    ok: between.length === 0 && within.length === 0,
    label: `isolation: two builds of the ${first.cases.length} cases and of the ${first.comments.length} validator comments, those judged again with one other field moved among them, walked through every object they hold (${count(first.cases) + count(first.comments)} in one build)`,
    expected: "no object that is not frozen is held by both builds, and no two cases of one build hold one expectation or a part of one",
    got: `${between.length} are held by both builds, and ${within.length} by two cases of one build`,
    output: [...between.map((path) => `both builds hold ${path}`), ...within].join("\n"),
  };
}

/**
 * Spoils a finished run's cases and comments, first inside each expectation and then the
 * expectation itself, so that a later run that read any of them would differ: a result that
 * nothing produces goes into every list an expectation holds and beside its own fields, and then
 * the expectation is replaced.
 */
export function spoil(cases, comments) {
  for (const item of cases) {
    for (const value of Object.values(item.expect)) if (Array.isArray(value)) value.push("spoiled");
    Object.assign(item.expect, { passes: false, noFail: false, fail: ["spoiled"], step: "spoiled" });
    item.expect = { step: "spoiled" };
  }
  for (const item of comments) {
    item.expect.push("spoiled");
    item.expect = ["spoiled"];
  }
}
