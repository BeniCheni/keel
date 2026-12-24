# elenchus, pinned for keel's review seats

keel's review seats end each pass's PR comment with a seat record, and [elenchus](https://github.com/BeniCheni/elenchus) checks those records against [`.elenchus.json`](../../.elenchus.json). This folder pins the one commit of elenchus that seats run:

`d492bccc7c986a357252ed7908bb981432585d9b`

It is not a workspace package. The root install, `pnpm verify` and CI never install it, and nothing in the app imports it. The rules for records are in [`AGENTS.md`](../../AGENTS.md) and the review skill, [`.claude/skills/keel-pr-review/SKILL.md`](../../.claude/skills/keel-pr-review/SKILL.md). The reasons are in [`docs/specs/s00.3-seat-records.md`](../../docs/specs/s00.3-seat-records.md).

## Install

From the repo root, with pnpm 10.28.2:

```sh
pnpm --dir tools/elenchus --ignore-workspace install --frozen-lockfile
```

pnpm records no integrity hash for a Git dependency, so the full commit in `package.json` and `pnpm-lock.yaml` is what pins elenchus.

elenchus has no built code in Git, so pnpm builds it the first time a machine's pnpm store gets that commit: inside its copy of elenchus it runs `npm install`, which gets from npm's registry or cache the five packages that elenchus needs when it runs and its development dependencies (`typescript`, `vitest`, `@types/node` and theirs), and elenchus's `prepare` script, which runs `tsc`. The development-only packages go with that copy when the build is done. What stays under `tools/elenchus/node_modules` is elenchus and those five, which pnpm installs itself from this folder's lockfile.

## The two commands seats run

```sh
tools/elenchus/node_modules/.bin/elenchus status 'BeniCheni/keel#<N>' --config .elenchus.json
tools/elenchus/node_modules/.bin/elenchus check 'BeniCheni/keel#<N>' --config .elenchus.json
```

`status` prints each pass with its record, then the pass that is owed next. `check` prints `ok`, or one `FAIL`, `NOTICE` or `UNVERIFIED` line for each thing it finds, and exits 1 if any line is a `FAIL`. Exit 2 means the command did not run. Both read the PR through `gh`, with `GET` requests only.

Seats run no other elenchus command. `prep`, `authorize` and `handoff` are Beni's.

## `validate.mjs`: before a comment is posted

```sh
git fetch origin
node tools/elenchus/validate.mjs <comment file> <PR> <pass> <head>
node tools/elenchus/validate.mjs <comment file> <PR> 1.7 <head> <first> <vendor> [<earlier comment file>...]
```

A seat runs it on its comment before posting, and Pass 2, Pass 2.5 and the PM run the second form on the PR's Pass 1.7 comments before anyone reads new commits. `<head>` is the full SHA of the head: the record's `output_sha`, or the head under review. For Pass 1.7, `<first>` is the head that the first Pass 1 read, `<vendor>` is the builder's (`claude` or `codex`), and one file follows for every earlier Pass 1.7 comment on the PR, oldest first.

It reads the comment with the pinned package's own extractor and schema, reads `.elenchus.json`, and asks the clone's own Git which commits a Pass 1.7 record owes. Each earlier Pass 1.7 record that still stands is held to the rules a record can break by itself: its poster, route, runtime, model, effort, source and finding ids. One that a later comment with the same two SHAs replaced is not. A `next_route`, where a record has one, names a runtime, a model and an effort that `.elenchus.json` lists. It makes no request, which is why `git fetch origin` comes first. It prints `ok` and exits 0, or prints one `refused <condition>: <reason>` line for every reason it finds and exits 1. Exit 2 means nothing was checked: the arguments, or `.elenchus.json`, could not be used.

For a Pass 1.7 record it needs the clone's whole history, and it asks the repository of the clone that `validate.mjs` sits in and no other. It names that repository to Git by its path, so the folder the command is run from does not matter, and a linked worktree works as a clone does. The Git it starts gets no name of the caller's environment that starts with `GIT_`, but two that `validator.mjs` names with their reasons: `GIT_CONFIG_NOSYSTEM`, which only keeps Git from reading the system-wide configuration file, and `GIT_TRACE2_EVENT`, which only says where Git writes a trace. So no name sends it to another repository, to another store of objects or of refs, or to other configuration: not `GIT_DIR`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY` or `GIT_CONFIG_COUNT` with its numbered pairs, which `git rev-parse --local-env-vars` lists, not `GIT_REFERENCE_BACKEND` or `GIT_TEST_COMMIT_GRAPH`, which it does not list, and not a name that a later Git adds. A copy of the tool in a folder that holds no repository of its own is refused, not answered by a repository around it.

`origin/main` is the commit that the ref `refs/remotes/origin/main` holds, the one that `git fetch origin` moves. A clone without that ref is refused, whatever other ref has a like name, and so is one where it is a symbolic ref: run `git fetch origin`. Git's replacement objects, grafts and commit-graph files are not read, wherever the grafts file is, and an author's name is read in UTF-8, whatever encoding the clone's configuration names. A shallow clone is refused, because its Git cannot list every commit: run `git fetch --unshallow origin` first. The Git it starts makes no request either. In a clone with a promisor remote it does not fetch a commit that the clone lacks, which needs Git 2.45 or later. It believes the clone's own commit objects as Git reads them: one whose content is not what its name says is `git fsck`'s to find.

## `replay.mjs`: when `.elenchus.json` or the pin changes

```sh
node tools/elenchus/replay.mjs
node tools/elenchus/replay.mjs --mutants
```

The replay feeds made-up reviews through the pinned package's own `status` and `check` code with `.elenchus.json`, offline, and compares each result with the one the spec's Replay cases expect. What the spec requires is written twice: in the cases, and in a list apart from them, `replay-required.mjs`, which holds each case and part with its review's records, its result, whether it is replayed one record at a time, and each record the preflight has to stop before, with the rule that stops it. The replay sets the cases against that list before it runs one, and the lines it judged against it afterwards, so a case, a mark, a stop, a record or a part of a result that is missing, extra or weaker in one of the two is a difference. It replays the read-back and preflight cases one record at a time, runs the validator on good and bad comments and on made-up commits in a temporary clone, and checks that the pinned command itself prints the same as its own run. Two things are held for every rule of the validator. A rule that reads a list finds the bad item wherever it stands: among four Pass 1.7 records, the links between them and three earlier comments, among the commits of one record as Git prints them and as the record lists them, among three findings and among a brief's fields, each case has the one bad item first, in the middle or last. And a rule about one field does not depend on the value of another: every comment that needs no Git is judged again with one other field moved to another good value (the model, the effort or both not reported; another value of `route.recommended_by` or `route.confirmed_by`; no findings; `reread` the other way; a good `next_route`; Cowork in place of Claude Code), and has to be accepted or refused for the same reasons as before, with one line for each value. A value that writes the field a comment's own case changed is left out for that comment. One of its lines gives the validator an environment that holds every name the machine's Git lists as saying where a repository is, with others that Git reads and two that are made up, and reads which of them reach the Git it starts: the two that `validator.mjs` lets through, the two it sets itself, and no other. It prints one line per case and part and exits 1 on any difference.

The made-up commits' two authors and the one login that posts records are written in the replay, not read from `.elenchus.json`. Two of its lines hold the configuration to them, on every pass and for each vendor, so a configuration that names another login or author fails the replay even where no made-up review uses that name.

With `--mutants` it repeats the run under each configuration mutant of the spec's Mutation floor, and the validator's cases with each condition dropped in turn, and then with one part of the validator changed at a time: a value it accepts taken away or one it refuses let in, a field or a pass left out, a comparison loosened, or one of two facts read in place of the other where the two mostly agree, such as who committed a commit in place of who wrote it. It skips each condition that needs no Git wherever another field has one value (the model or the effort reported or not, each value of the route's two fields, findings or none, a `next_route` or none, a coverage or none, `reread` or not, each runtime, each pass), with one `killed` line for each condition; a pair that no record can meet, such as a brief's rule on Pass 2, is printed as `left out` with its reason, is not counted as killed, and is run only to show that no case moves under it. It also takes the cases with one thing taken out or made weaker at a time (a case, a mark, a stop, a part of a result, a record of a review) and sets each against the spec's list, through the comparison that every run makes first, with one line for each kind of edit. Then it takes the cases with one part of what they expect made wrong at a time (a `FAIL`, a `NOTICE` or an `UNVERIFIED` that the case does not print, another step for `status` to name, another reason for the validator, another rule on a stop, the mark for the `FAIL` that Read-back allows turned over) and judges each, which has to differ: where the first kind asks whether the list reads each part of a case, this one asks whether the judge does. Last it repeats the run with one step left out for one case (the case not judged, not replayed one record at a time, its stops not run), and the line that counts what the run judged has to name it. It prints `killed` for each and exits 1 if one survives. For a mutant of the validator (a condition dropped or skipped, or a part changed) one case that moves is enough: the comments that need no Git are judged first, all of them, and the ones on made-up commits only where none of those moves, and then up to the first that moves, so such a line counts the lines judged up to there. A part that none of them moves is tried once more through the command, on a copy of the tool with that part changed, since some parts decide only what the command does. A part that no case holds prints `SURVIVED`, and a change of `validator.mjs` that one of those edits no longer fits stops the run until `replay-parts.mjs` is brought into line. The run changes the parts in that list and no others: it is a floor under the cases, and a change of the validator that is not in the list may pass every one of them. Every run builds its cases anew, so no mutant reads a case that another has touched, and each case has an expectation of its own. The last line of the plain replay walks two builds of the cases and of the validator's comments through every object they hold, and names any that both builds hold and that is not frozen, and any expectation, or part of one, that two cases of one build hold. The runs share one temporary repository, so the command also prints two `control` lines: the same run under keel's own configuration, once after the validator's cases and once after every mutant, differs on no line. Before the second control the last run's own cases are spoiled, first inside each expectation and then the expectation itself, each given a result that nothing produces, so that a run that read them would differ. If a control differs, one run left state for the next, no `killed` line proves anything, and the command exits 1.

It is run by hand and is not part of `pnpm verify`. Every review, SHA and comment in it is made up. Its files:

| File | Holds |
| --- | --- |
| `pinned.mjs` | The imports from the pinned package. No rule of elenchus is copied or written again here |
| `validator.mjs` | The validator's rules, as named conditions, and the reading of the command's arguments. `validate.mjs` is the command over them, and it always checks, however it is named |
| `made-up-review.mjs`, `made-up-repo.mjs` | The made-up reviews, the stand-in for GitHub's answers, and the temporary clone, with the stray ref, replacement object, grafts file, commit-graph file, shallow mark, promisor remote, mailmap or log encoding that a case leaves in its repository, a second repository that a case can name in the environment, and a linked worktree. A made-up commit has an author and a committer, which a case can set apart |
| `replay-cases.mjs` | The replay cases, each with the result the spec expects |
| `replay-required.mjs` | What the spec requires of the replay, as one list written apart from the cases: the cases and parts, the ones replayed one record at a time, and the preflight stops. It also holds the comparison, and the edits of the cases that the mutants run sets against the list |
| `replay-run.mjs`, `replay-judge.mjs`, `replay-command.mjs` | The run through the package's code, the comparison, and the cross-checks against the pinned command and against `validate.mjs` run as a command: a copy in the temporary clone, run from another clone's folder; the file itself through a symlinked folder; and a copy of the repository whose `.elenchus.json` cannot be used |
| `replay-isolation.mjs` | The walk through two builds for an object that both hold, and the spoiling of a finished run's cases before the last control |
| `replay-validator.mjs` | The validator's good and bad comments, the good values that each comment without Git is judged again with, the pairs of a condition and another field's value, and every sequence of up to three Pass 1.7 records |
| `replay-mutants.mjs` | The configuration mutants |
| `replay-parts.mjs` | The validator with one part changed: the exact edits of `validator.mjs`, and what loads each as a module |

## Bumping the pin

A bump is a sensitive-path change (`AGENTS.md`, Sensitive paths), so Beni merges it.

1. Put the new commit, all 40 digits, in `package.json`.
2. Make the lockfile again in a clean folder: copy `package.json` into an empty temporary folder, run `pnpm --ignore-workspace install` there with pnpm 10.28.2, and copy its `pnpm-lock.yaml` back. Read it before committing: it names the full commit and a plain `https` address. The tripwire reads an SSH address as an email address.
3. Put the same commit in this README, in the link at the end of [`GLOSSARY.md`](../../GLOSSARY.md) and in the schema link in the review skill. `pnpm test:tooling -- elenchus-pin` fails until all five name one commit. The same test holds `package.json` and `pnpm-lock.yaml` to this: elenchus is the one dependency, the lockfile's importer, `packages` and `snapshots` all take it from that commit's tarball, the packages beside it are the five it runs on, each at its version, with the integrity pnpm recorded for it and with the packages it needs of the others, and neither file has a field or a section, such as an override, a patch or a script, that the test does not know. It does not read the values of the manifest's `name`, `private`, `description` and `packageManager`, the lockfile's `lockfileVersion`, the values under its `settings`, or what an entry of `packages` holds beside its `resolution`. Where the new commit runs on another package or another version, the new lockfile says so and the test fails: bring the list `RUNS_ON` near the top of `tools/acceptance/test/elenchus-pin.test.mjs` into line with the lockfile you read in step 2, each package's version, integrity and what it needs, and name the change in the PR body (step 6).
4. Check that every elenchus term `GLOSSARY.md` cites is still defined in elenchus's glossary at the new commit.
5. Install, then run the replay with and without `--mutants`. Both exit 0. A difference means the new elenchus prints something else for a review that keel's rules rest on: it goes to the PM, and the expected result is not changed to match.
6. Give each new dependency's license and version in the PR body, read from the installed tree.
