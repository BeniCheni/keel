/**
 * A temporary clone for the validator's cases, under the system's temporary folder, removed on
 * every way out of the process. The folder stands for the clone: its `.git` is a file that names
 * a bare repository beside it, as a linked worktree's does, and the validator is told the folder,
 * not the repository. It never reads the machine's Git configuration (no identity, signing key or
 * hook reaches it) and never touches the clone this script sits in: every Git command this module
 * runs itself has GIT_DIR set to a temporary repository.
 *
 * Commits are the made-up reviews' own commit objects (made-up-review.mjs), written as loose
 * objects. Each points at the empty tree, since the validator reads only which commits exist and
 * who wrote them. A ref is written as Git keeps a loose one, a file that holds the commit's name:
 * nothing here packs refs, so the file is the ref, and it is `origin/main` after a fetch.
 *
 * A case can also leave one stray thing in the repository, of the kinds that make a clone's Git
 * print fewer commits than the branch holds, or reach for the network: a ref that Git would read
 * as `origin/main`, a replacement object, a grafts file or a commit-graph file that gives a commit
 * another parent, the mark of a shallow clone, or a promisor remote. A grafts file and a shallow
 * mark can also sit outside the repository, named by an environment variable. Two more kinds hide
 * no commit and give an author another name: a mailmap, where Git is asked for the mapped names,
 * and an encoding for what `git log` writes that has no letter for one of the author's.
 *
 * Beside the clone is a second repository with every commit of the first. A case can set names
 * in the environment that send Git there (the kind `names`, and any other kind beside what it
 * leaves in the repository), give that repository an
 * `origin/main` of its own, and make its store say that a commit has one more parent, or leave
 * the first without a commit that the second keeps. `elsewhere` is a clone of the second
 * repository, the folder a command is run from, and `elsewhere/inside` is a folder in it that
 * holds no repository of its own. `worktree` is a linked worktree of the first repository, laid
 * out as `git worktree add` lays one out: its `.git` names a folder inside the repository, and
 * that folder names the repository.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";

const MAIN_REF = "refs/remotes/origin/main";

export function makeRepo() {
  const root = mkdtempSync(join(tmpdir(), "keel-replay."));
  const remove = () => rmSync(root, { recursive: true, force: true });
  process.on("exit", remove);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(1));

  const dir = join(root, "made-up.git");
  const second = join(root, "second.git");
  const elsewhere = join(root, "elsewhere");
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
  for (const repository of [dir, second]) must(["init", "--bare", "--quiet", "--template=", "--object-format=sha1", repository], quiet);
  writeFileSync(join(root, ".git"), `gitdir: ${dir}\n`);
  mkdirSync(join(elsewhere, "inside"), { recursive: true });
  writeFileSync(join(elsewhere, ".git"), `gitdir: ${second}\n`);
  const linked = join(dir, "worktrees", "linked");
  mkdirSync(linked, { recursive: true });
  mkdirSync(join(root, "worktree"));
  for (const [name, text] of [["HEAD", "ref: refs/heads/linked"], ["commondir", "../.."], ["gitdir", join(root, "worktree", ".git")]]) writeFileSync(join(linked, name), `${text}\n`);
  writeFileSync(join(root, "worktree", ".git"), `gitdir: ${linked}\n`);

  // Git's answers to the validator, kept per state of the repository and per call (see `spawn` below).
  const answers = new Map();
  const written = new Map();
  const loose = (repository, sha) => join(repository, "objects", sha.slice(0, 2), sha.slice(2));
  /** Put an object's file in a repository's store under a name, which is the object's own name everywhere but in a store made to lie. */
  const store = (repository, sha, type, body) => {
    mkdirSync(join(repository, "objects", sha.slice(0, 2)), { recursive: true });
    rmSync(loose(repository, sha), { force: true });
    writeFileSync(loose(repository, sha), deflateSync(Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body])));
  };
  const write = (type, body) => {
    const sha = createHash("sha1").update(Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body])).digest("hex");
    if (!written.has(sha)) {
      for (const repository of [dir, second]) store(repository, sha, type, body);
      written.set(sha, body);
      // What Git said about a commit it lacked no longer holds once the commit is here.
      answers.clear();
    }
    return sha;
  };
  write("tree", Buffer.alloc(0));
  /** Point a ref of a repository at a commit, or with `null` take the ref away, and with it each folder it leaves empty, as Git does. */
  const setRef = (repository, name, sha) => {
    const file = join(repository, name);
    if (sha !== null) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${sha}\n`);
      return;
    }
    rmSync(file);
    for (let folder = dirname(file); folder !== join(repository, "refs") && readdirSync(folder).length === 0; folder = dirname(folder)) rmdirSync(folder);
  };

  let main = null;
  let stray = null;
  const STAND_IN = "refs/heads/stand-in";
  const trace = join(root, "trace");
  // Where a stray file is: in the repository, or outside it under the name the case gives.
  const fileOf = ({ file }, inside) => (file === undefined ? inside : join(root, file));
  const strays = {
    branch: { put: ({ sha }) => setRef(dir, "refs/heads/origin/main", sha), drop: () => setRef(dir, "refs/heads/origin/main", null) },
    tag: { put: ({ sha }) => setRef(dir, "refs/tags/origin/main", sha), drop: () => setRef(dir, "refs/tags/origin/main", null) },
    // Any ref by its full name, such as one that Git reads as `refs/remotes/origin/main` where that ref is missing.
    ref: { put: ({ name, sha }) => setRef(dir, name, sha), drop: ({ name }) => setRef(dir, name, null) },
    // `refs/remotes/origin/main` as a symbolic ref to a local branch. The case gives the repository no `origin/main` of its own.
    symref: {
      put: ({ sha }) => {
        setRef(dir, STAND_IN, sha);
        must(["symbolic-ref", MAIN_REF, STAND_IN]);
      },
      drop: () => {
        must(["symbolic-ref", "-d", MAIN_REF]);
        setRef(dir, STAND_IN, null);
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
    // A commit-graph file, in which Git reads a commit's parents before it reads the commit. It is written by Git and then
    // changed in one place: the commit's first parent, to `parent`, with the file's own checksum made right again.
    graph: {
      put: ({ sha, parent }) => {
        const made = spawnSync("git", ["commit-graph", "write", "--stdin-commits"], { cwd: root, env, input: `${sha}\n`, encoding: "utf8" });
        if (made.error || made.status !== 0) throw new Error(`git commit-graph write failed: ${made.error?.message ?? made.stderr.trim()}`);
        const file = join(dir, "objects", "info", "commit-graph");
        const bytes = readFileSync(file);
        const chunks = new Map();
        for (let index = 0; index <= bytes[6]; index += 1) chunks.set(bytes.toString("latin1", 8 + index * 12, 12 + index * 12), Number(bytes.readBigUInt64BE(12 + index * 12)));
        const [names, data] = [chunks.get("OIDL"), chunks.get("CDAT")];
        const count = (data - names) / 20;
        const placeOf = (wanted) => {
          for (let index = 0; index < count; index += 1) if (bytes.toString("hex", names + index * 20, names + index * 20 + 20) === wanted) return index;
          throw new Error(`the commit-graph file does not hold ${wanted}`);
        };
        // Each commit's row is its tree's name, 20 bytes, and then its first parent's place among the names.
        bytes.writeUInt32BE(placeOf(parent), data + placeOf(sha) * 36 + 20);
        createHash("sha1").update(bytes.subarray(0, bytes.length - 20)).digest().copy(bytes, bytes.length - 20);
        chmodSync(file, 0o644);
        writeFileSync(file, bytes);
      },
      drop: () => rmSync(join(dir, "objects", "info", "commit-graph")),
    },
    // What `git log` writes is put in this encoding, as a clone's configuration can ask.
    encoding: {
      put: ({ value }) => must(["config", "i18n.logOutputEncoding", value]),
      drop: () => must(["config", "--unset", "i18n.logOutputEncoding"]),
    },
    // Names in the caller's environment and nothing else in the first repository: `set` gives each name its value, in which
    // `<second>` stands for the second repository's folder, and any other kind can carry a `set` too. `main` is the second repository's `origin/main`. With `forged`, that repository's store holds, under a commit's name, a
    // commit object with one more parent, which Git reads without comparing it with its name. With `lacks`, the first
    // repository is without a commit that the second keeps.
    names: {
      put: ({ main: theirs, forged, lacks }) => {
        if (theirs) setRef(second, MAIN_REF, theirs);
        if (forged) {
          const lines = written.get(forged.sha).toString().split("\n");
          lines.splice(lines.findIndex((line) => line.startsWith("author ")), 0, `parent ${forged.parent}`);
          store(second, forged.sha, "commit", Buffer.from(lines.join("\n")));
        }
        if (lacks) renameSync(loose(dir, lacks), join(root, "lacked"));
      },
      drop: ({ main: theirs, forged, lacks }) => {
        if (theirs) setRef(second, MAIN_REF, null);
        if (forged) store(second, forged.sha, "commit", written.get(forged.sha));
        if (lacks) renameSync(join(root, "lacked"), loose(dir, lacks));
      },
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
  // What a stray thing adds to the caller's environment: what its kind needs, and any names the case sets beside it.
  const named = ({ set = {} }) => Object.fromEntries(Object.entries(set).map(([name, value]) => [name, value.replaceAll("<second>", second)]));
  const environment = () => ({ ...quiet, ...(stray ? { ...strays[stray.kind].env?.(stray), ...named(stray) } : {}) });
  // The names that start with `GIT_`, in capital letters or small, in the environment of each Git the validator started.
  const reached = new Set();
  /** What starts Git for the validator: Git itself, with each answer kept per state of the repository and per call. */
  const spawn = (file, args, options) => {
    for (const name of Object.keys(options.env)) if (name.toUpperCase().startsWith("GIT_")) reached.add(name);
    if (options.env.GIT_TRACE2_EVENT) return spawnSync(file, args, options);
    const key = JSON.stringify([main, stray, file, args, options.cwd, Object.entries(options.env).sort()]);
    if (!answers.has(key)) answers.set(key, spawnSync(file, args, options));
    return answers.get(key);
  };
  return {
    root,
    /** A clone of the second repository: the folder a command is run from. */
    elsewhere,
    /** The first repository itself, for a folder whose `.git` is to name it. */
    dir,
    /** The environment a command is run in: nothing of the machine's Git configuration, no name that says where a repository is, and what the stray thing adds. */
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
      setRef(dir, MAIN_REF, sha);
      main = sha;
    },
    /** Leave one stray thing in the repository, `{ kind, ... }` as its kind reads it above, or with `null` none. */
    setStray(next) {
      if (JSON.stringify(next) === JSON.stringify(stray)) return;
      if (stray) strays[stray.kind].drop(stray);
      stray = null;
      if (next) strays[next.kind].put(next);
      stray = next;
    },
    /** The clone the validator asks, in place of the one it sits in: this folder, as its repository now is, under the caller's environment. */
    get git() {
      return { root, env: environment(), spawn };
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
    /** The names that start with `GIT_` which the Git calls started in process were given since the last count, in order. */
    reached() {
      const names = [...reached].sort();
      reached.clear();
      return names;
    },
    remove,
  };
}
