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
 * print fewer commits than the branch holds: a local branch or a tag named `origin/main`, a
 * replacement object or a grafts file that gives a commit another parent, or the mark of a
 * shallow clone.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

  const written = new Set();
  const write = (type, body) => {
    const store = Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body]);
    const sha = createHash("sha1").update(store).digest("hex");
    if (!written.has(sha)) {
      mkdirSync(join(dir, "objects", sha.slice(0, 2)), { recursive: true });
      writeFileSync(join(dir, "objects", sha.slice(0, 2), sha.slice(2)), deflateSync(store));
      written.add(sha);
    }
    return sha;
  };
  write("tree", Buffer.alloc(0));

  let main = null;
  let stray = null;
  const strays = {
    branch: { put: ({ sha }) => must(["update-ref", "refs/heads/origin/main", sha]), drop: () => must(["update-ref", "-d", "refs/heads/origin/main"]) },
    tag: { put: ({ sha }) => must(["update-ref", "refs/tags/origin/main", sha]), drop: () => must(["update-ref", "-d", "refs/tags/origin/main"]) },
    // The commit is read as if `parent` were its only parent.
    replace: { put: ({ sha, parent }) => must(["replace", "--graft", sha, parent]), drop: ({ sha }) => must(["replace", "-d", sha]) },
    // As after `git clone --depth`: the commit's parents are cut off.
    shallow: { put: ({ sha }) => writeFileSync(join(dir, "shallow"), `${sha}\n`), drop: () => rmSync(join(dir, "shallow")) },
    // The older way to give a commit another parent, which Git still reads.
    grafts: {
      put: ({ sha, parent }) => {
        mkdirSync(join(dir, "info"), { recursive: true });
        writeFileSync(join(dir, "info", "grafts"), `${sha} ${parent}\n`);
      },
      drop: () => rmSync(join(dir, "info", "grafts")),
    },
  };
  const answers = new Map();
  return {
    root,
    env,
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
      must(sha === null ? ["update-ref", "-d", MAIN_REF] : ["update-ref", MAIN_REF, sha]);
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
    /** The Git the validator asks, in place of the clone's own. Answers are kept per state of the repository. */
    git(args) {
      const key = `${main}\n${JSON.stringify(stray)}\n${args.join("\n")}`;
      if (!answers.has(key)) answers.set(key, run(args));
      return answers.get(key);
    },
    remove,
  };
}
