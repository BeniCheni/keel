/**
 * No run of the replay may read what another run built. Every run builds its cases and its
 * validator comments anew, and this file holds the two checks that they share nothing that can
 * change: a walk through two builds that names every object both hold, and the spoiling of a
 * finished run's cases before the mutants run's last control.
 *
 * An object here is anything that can be changed in place: a plain object, a list, a Map, a Set
 * or an instance of a class. A frozen plain object or a frozen list cannot be changed, so two
 * builds may share one, but what it holds is walked all the same. Freezing does not hold a Map, a
 * Set or any other instance of a class: `set`, `add` and `delete` still change what a frozen Map
 * or Set holds, and a class can keep state outside its own fields. A list of a class of its own
 * is such an instance too: a private field of it still changes when it is frozen. So none of
 * those counts as unchangeable, frozen or not, and a line of the replay shows a shared frozen
 * Map, a shared frozen Set, a shared frozen instance of a class and a shared frozen list of a
 * class of its own all named. Functions are code, and what a function closes over cannot be
 * walked, which is why the spoiling below is there too.
 */
const isObject = (value) => value !== null && typeof value === "object";
/** Whether nothing can change the value in place: a frozen list that is of no class but Array, or a frozen object that is of no class. */
const unchangeable = (value) => Object.isFrozen(value) && (Array.isArray(value) ? [Array.prototype] : [Object.prototype, null]).includes(Object.getPrototypeOf(value));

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

/**
 * The objects that two builds both hold and that can be changed, each as the path to it in the first build. `looked`
 * counts the objects of the first build that were looked for in the second, one more as each is.
 */
export function sharedBetween(first, second, name, looked = { objects: 0 }) {
  const [one, two] = [reach(first, name), reach(second, name)];
  const found = [];
  for (const [value, path] of one) {
    if (two.has(value) && !unchangeable(value)) found.push(path);
    looked.objects += 1;
  }
  return found;
}

/**
 * The objects that two items of one build both hold under `key` and that can be changed, each as the path to it.
 * `looked` counts the objects that were looked for under the items before theirs, one more as each is.
 */
export function sharedWithin(items, key, name, looked = { objects: 0 }) {
  const held = new Map();
  const found = [];
  for (const [index, item] of items.entries()) {
    for (const [value, path] of reach(item[key], `${name}[${index}].${key}`)) {
      if (unchangeable(value)) continue;
      if (held.has(value) && held.get(value).index !== index) found.push(`${path} is also ${held.get(value).path}`);
      else if (!held.has(value)) held.set(value, { index, path });
      looked.objects += 1;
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
  // What the comparisons looked at, counted by each as it looks: no walk is made to count.
  const looked = { objects: 0 };
  const between = [...sharedBetween(first.cases, second.cases, "cases", looked), ...sharedBetween(first.comments, second.comments, "comments", looked)];
  const lookedBetween = looked.objects;
  const within = [...sharedWithin(first.cases, "expect", "cases", looked), ...sharedWithin(first.comments, "expect", "comments", looked)];
  const lookedWithin = looked.objects - lookedBetween;
  return {
    ok: between.length === 0 && within.length === 0,
    label: `isolation: two builds of the ${first.cases.length} cases and of the ${first.comments.length} validator comments, those judged again with one other field moved among them, walked through every object they hold (${lookedBetween} of one build looked for in the other, and ${lookedWithin} that an expectation holds and that can be changed looked for under the expectations before it)`,
    expected: "no object that can be changed is held by both builds, and no two cases of one build hold one expectation or a part of one",
    got: `${between.length} are held by both builds, and ${within.length} by two cases of one build`,
    output: [...between.map((path) => `both builds hold ${path}`), ...within].join("\n"),
  };
}

/**
 * The line that shows what the walk takes for unchangeable. Two made-up builds, and two items of
 * one, hold one frozen plain object, one frozen list, one frozen Map, one frozen Set, one frozen
 * instance of a class and one frozen list of a class of its own: the walk has to name the last
 * four, and those alone.
 */
export function frozenLine() {
  class Held {
    #state = 0;
    touch() {
      this.#state += 1;
      return this.#state;
    }
  }
  class HeldList extends Array {
    #state = 0;
    touch() {
      this.#state += 1;
      return this.#state;
    }
  }
  const shared = {
    plain: Object.freeze({ a: 1 }),
    list: Object.freeze([1]),
    map: Object.freeze(new Map([["a", 1]])),
    set: Object.freeze(new Set([1])),
    instance: Object.freeze(new Held()),
    classed: Object.freeze(HeldList.of(1)),
  };
  const build = () => [{ expect: { ...shared } }, { expect: { ...shared } }];
  const [first, second] = [build(), build()];
  const names = (paths) => [...new Set(paths.map((path) => path.match(/\.(plain|list|map|set|instance|classed)\b/)?.[1] ?? path))].sort().join(", ");
  const [between, within] = [names(sharedBetween(first, second, "made-up")), names(sharedWithin(first, "expect", "made-up"))];
  const wanted = "classed, instance, map, set";
  // Each of the four can still be changed where it is, which is why it has to be named.
  shared.map.set("b", 2);
  shared.set.add(2);
  const changed = shared.map.size === 2 && shared.set.size === 2 && shared.instance.touch() === 1 && shared.classed.touch() === 1;
  return {
    ok: between === wanted && within === wanted && changed,
    label: "isolation: a frozen plain object, a frozen list, a frozen Map, a frozen Set, a frozen instance of a class and a frozen list of a class of its own, each held by two made-up builds and by two items of one",
    expected: "the Map, the Set, the instance and the list of a class of its own are named, each still changed in place though frozen, and the plain object and the list are not",
    got: `between the builds: ${between || "none"}; within one: ${within || "none"}${changed ? "" : "; one of the four could not be changed"}`,
    output: "",
  };
}

/**
 * Spoils a finished run's cases and comments, first inside each expectation and then the
 * expectation itself, so that a later run that read any of them would differ: a result that
 * nothing produces goes into every list an expectation holds and beside its own fields, and then
 * the expectation is replaced. Returns how many cases and how many comments it spoiled, which the
 * control after it prints: a run that spoiled nothing does not print the line written for it.
 */
export function spoil(cases, comments) {
  const spoiled = { cases: 0, comments: 0 };
  for (const item of cases) {
    for (const value of Object.values(item.expect)) if (Array.isArray(value)) value.push("spoiled");
    Object.assign(item.expect, { passes: false, noFail: false, fail: ["spoiled"], step: "spoiled" });
    item.expect = { step: "spoiled" };
    spoiled.cases += 1;
  }
  for (const item of comments) {
    item.expect.push("spoiled");
    item.expect = ["spoiled"];
    spoiled.comments += 1;
  }
  return spoiled;
}
