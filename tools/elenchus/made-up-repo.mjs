/**
 * A temporary Git repository for the validator's cases: bare, under the system's temporary
 * folder, removed on every way out of the process. It never reads the machine's Git configuration
 * (no identity, signing key or hook reaches it) and never touches the clone this script sits in:
 * every Git command here runs with GIT_DIR set to the temporary repository.
 *
 * Commits are the made-up reviews' own commit objects (made-up-review.mjs), written as loose
 * objects. Each points at the empty tree, since the validator reads only which commits exist and
 * who wrote them.
 *
 * A case can also leave one stray thing in the repository, of the kinds that make a clone's Git
 * print fewer commits than the branch holds, or reach for the network: a ref that Git would read
 * as `origin/main`, a replacement object or a grafts file that gives a commit another parent, the
 * mark of a shallow clone, or a promisor remote. A grafts file and a shallow mark can also sit
 * outside the repository, named by an environment variable. One more kind hides no commit: a
 * mailmap, under which Git gives an author another name and address where it is asked for the
 * mapped ones.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const MAIN_REF = "refs/remotes/origin/main";

export function makeRepo() {
  const root = mkdtempSync(join(tmpdir(), "keel-replay."));
  const remove = () => rmSync(root, { recursive: true, force: true });
  process.on("exit", remove);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(1));

  const dir = join(root, "made-up.git");
  const quiet = { PATH: process.env.PATH ?? "", HOME: root, LC_ALL: "C", GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" };
  const env = { ...quiet, GIT_DIR: dir };
  const run = (args, environment = env) => {
    const result = spawnSync("git", args, { cwd: root, env: environment, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  const must = (args, environment) => {
    const result = run(args, environment);
    if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
    return result.stdout;
  };
  must(["init", "--bare", "--quiet", "--template=", "--object-format=sha1", dir], quiet);

  // Git's answers to the validator, kept per state of the repository and per call (see `spawn` below).
  const answers = new Map();
  const written = new Set();
  const write = (type, body) => {
    const store = Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body]);
    const sha = createHash("sha1").update(store).digest("hex");
    if (!written.has(sha)) {
      mkdirSync(join(dir, "objects", sha.slice(0, 2)), { recursive: true });
      writeFileSync(join(dir, "objects", sha.slice(0, 2), sha.slice(2)), deflateSync(store));
      written.add(sha);
      // What Git said about a commit it lacked no longer holds once the commit is here.
      answers.clear();
    }
    return sha;
  };
  write("tree", Buffer.alloc(0));

  let main = null;
  let stray = null;
  const STAND_IN = "refs/heads/stand-in";
  const trace = join(root, "trace");
  // Where a stray file is: in the repository, or outside it under the name the case gives.
  const fileOf = ({ file }, inside) => (file === undefined ? inside : join(root, file));
  const strays = {
    branch: { put: ({ sha }) => must(["update-ref", "refs/heads/origin/main", sha]), drop: () => must(["update-ref", "-d", "refs/heads/origin/main"]) },
    tag: { put: ({ sha }) => must(["update-ref", "refs/tags/origin/main", sha]), drop: () => must(["update-ref", "-d", "refs/tags/origin/main"]) },
    // Any ref by its full name, such as one that Git reads as `refs/remotes/origin/main` where that ref is missing.
    ref: { put: ({ name, sha }) => must(["update-ref", name, sha]), drop: ({ name }) => must(["update-ref", "-d", name]) },
    // `refs/remotes/origin/main` as a symbolic ref to a local branch. The case gives the repository no `origin/main` of its own.
    symref: {
      put: ({ sha }) => {
        must(["update-ref", STAND_IN, sha]);
        must(["symbolic-ref", MAIN_REF, STAND_IN]);
      },
      drop: () => {
        must(["symbolic-ref", "-d", MAIN_REF]);
        must(["update-ref", "-d", STAND_IN]);
      },
    },
    // The commit is read as if `parent` were its only parent.
    replace: { put: ({ sha, parent }) => must(["replace", "--graft", sha, parent]), drop: ({ sha }) => must(["replace", "-d", sha]) },
    // As after `git clone --depth`: the commit's parents are cut off. With `file`, the mark is in a file that GIT_SHALLOW_FILE names.
    shallow: {
      put: (item) => writeFileSync(fileOf(item, join(dir, "shallow")), `${item.sha}\n`),
      drop: (item) => rmSync(fileOf(item, join(dir, "shallow"))),
      env: (item) => (item.file === undefined ? {} : { GIT_SHALLOW_FILE: fileOf(item) }),
    },
    // The older way to give a commit another parent, which Git still reads. With `file`, it is one that GIT_GRAFT_FILE names.
    grafts: {
      put: (item) => {
        mkdirSync(join(dir, "info"), { recursive: true });
        writeFileSync(fileOf(item, join(dir, "info", "grafts")), `${item.sha} ${item.parent}\n`);
      },
      drop: (item) => rmSync(fileOf(item, join(dir, "info", "grafts"))),
      env: (item) => (item.file === undefined ? {} : { GIT_GRAFT_FILE: fileOf(item) }),
    },
    // As in a partial clone: Git fetches an object it lacks from this remote, which is a folder that does not exist.
    // Every Git call is then traced to a file, so that a case can count the fetches Git started.
    promisor: {
      put: () => {
        must(["config", "remote.origin.url", `file://${join(root, "absent")}`]);
        must(["config", "remote.origin.promisor", "true"]);
      },
      drop: () => must(["config", "--remove-section", "remote.origin"]),
      env: () => ({ GIT_TRACE2_EVENT: trace }),
    },
    // `from` and `to` are whole identities. Git then prints `to` for a commit by `from`, but only where the mapped name is asked for.
    mailmap: {
      put: ({ from, to }) => {
        writeFileSync(join(root, "mailmap"), `${to} ${from}\n`);
        must(["config", "mailmap.file", join(root, "mailmap")]);
      },
      drop: () => {
        must(["config", "--unset", "mailmap.file"]);
        rmSync(join(root, "mailmap"));
      },
    },
  };
  const environment = () => ({ ...env, ...(stray ? strays[stray.kind].env?.(stray) : {}) });
  /** What starts Git for the validator: Git itself, with each answer kept per state of the repository and per call. */
  const spawn = (file, args, options) => {
    if (options.env.GIT_TRACE2_EVENT) return spawnSync(file, args, options);
    const key = JSON.stringify([main, stray, file, args, options.cwd, Object.entries(options.env).sort()]);
    if (!answers.has(key)) answers.set(key, spawnSync(file, args, options));
    return answers.get(key);
  };
  return {
    root,
    /** The environment a command needs to meet this repository as it now is, with what the stray thing adds. */
    get env() {
      return environment();
    },
    /** Write every commit of a made-up review into the repository. */
    add(review) {
      for (const sha of review.order) {
        const made = write("commit", Buffer.from(review.commits.get(sha).body));
        if (made !== sha) throw new Error(`commit ${sha} of ${review.name} was written as ${made}`);
      }
    },
    /** Point `origin/main` at a commit, as a fetch would. `null` leaves the repository without one. */
    setMain(sha) {
      if (sha === main) return;
      // A stray ref can stand where this one is written, so the stray thing is taken out first.
      if (stray) throw new Error("setMain: take the stray thing out of the repository first, with setStray(null)");
      must(sha === null ? ["update-ref", "-d", MAIN_REF] : ["update-ref", "--no-deref", MAIN_REF, sha]);
      main = sha;
    },
    /** Leave one stray thing in the repository, `{ kind, sha, parent? }`, or with `null` none. */
    setStray(next) {
      if (JSON.stringify(next) === JSON.stringify(stray)) return;
      if (stray) strays[stray.kind].drop(stray);
      stray = null;
      if (next) strays[next.kind].put(next);
      stray = next;
    },
    /** Where the validator's Git runs, in place of the clone: this repository, as it now is. */
    get git() {
      return { cwd: root, env: environment(), spawn };
    },
    /** How many Git calls were traced since the last count, and how many fetches they started. Only a promisor remote traces. */
    traced() {
      const events = existsSync(trace) ? readFileSync(trace, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
      rmSync(trace, { force: true });
      return {
        calls: events.filter(({ event }) => event === "start").length,
        fetches: events.filter(({ event, argv }) => event === "child_start" && argv?.includes("fetch")).length,
      };
    },
    remove,
  };
}
