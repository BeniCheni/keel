# Pass 0 brief: PR #109 (S00.3, seat records that elenchus can check)

**This file is rebuilt.** The PM wrote it out again on 2026-12-27 from what it had printed of the original that day, and could not compare the two. The original's folder was deleted from the owner's Mac on 2026-12-27. Added in the records PR.

Written by the PM on 2026-12-22 (America/New_York), from a fresh read of the PR at `2a87589396fe901b05a509dbea623f3f97e4b230`. This brief is kept at `~/code/kickoff-receipts/keel-elenchus-adoption/pr-109/pr-109-pass-0.md` and is not pushed; it lands in #109's records PR. When it was written, PR #109 was a draft with no comment, no review and no label (`gh pr view 109 --repo BeniCheni/keel --json isDraft,comments,reviews,labels`).

This PM session wrote the S00.3 spec, its build brief and this brief, and no line of #109. It takes no review pass on this PR. It has posted no Pass 0 record. `main`'s skill asks the PM for one (section 7, step 3), and #93, #96, #100 and #103 have none either: that is one of the gaps S00.3 closes for later PRs.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. The PR touches sensitive paths (Scope, below), so `AGENTS.md:22` pins GPT-6.3 Astra Extra High, with no fallback. Findings only: the seat commits and pushes nothing, and does not re-run or cancel any CI job.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback (`AGENTS.md:23`), findings only. It adjudicates Pass 1, adds its own read, and gives the cold read of every Claude commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.6 Extra High with no fallback: `AGENTS.md:25` pins Opus 5.5 Extra High after a Fable build, and Beni's ruling of 2026-12-21, below, moves the Opus pin to 5.6 at the same effort. Beni merges.

## Which rules this review runs under

The rules on `main`, not the ones this PR adds (the spec's Decision 9). Read `AGENTS.md` and the skill with `git show origin/main:<path>`, and read the PR's versions as the thing under review. So:

- there is no Pass 1.7 on this PR, and the builder posts no record;
- each review comment ends with a seat record valid against `schema/seat-record-1.1.json`, not 1.2, and nobody runs `tools/elenchus/validate.mjs`, `status` or `check` as part of posting on #109. Running them to test the PR is part of the review.

## Scope

- Spec: `docs/specs/s00.3-seat-records.md` on `main` at `801aae9`, unchanged by the PR. Design brief: none (no UI).
- Requirement lines. These are Beni's rulings that bind this PR and that no tracked file holds, quoted word for word:
  - 2026-12-21, on models: "update anything related to reflect the new Opus 5.6 and Sonnet 5.6 in our model selection." `AGENTS.md`, the spec and `.elenchus.json` still name 5.5. The PR builds the spec's block byte for byte (AC3), and the PM's plan is a separate PR that moves all three to 5.6 after this one merges. Beni has not ruled on that plan. Give the stale ids a severity if you think they need one, with your reason.
  - 2026-12-21, on CI: "Yes, all of them", to the PM re-running the cancelled macOS Node 24 job on PR #109 and any later job on that PR that gets no runner.
  - 2026-12-22, on CI: "Close and reopen". The PM closed and reopened PR #109 at 12:12 EST to start a fresh run on the same head.
  - 2026-12-22, on item 9 of the PR body: "No (Recommended)", to "Should the PM then post a second Pass 1.5 record as well?" after a redesign's fresh Pass 1. So the PR's `AGENTS.md` names Pass 2, and Pass 2.5 if it had recorded, where the spec's sentence says "each later pass that had recorded". Hold the PR to the ruling there.
  - 2026-12-22, on CI: "Yes, PR 109 only (Recommended)", to "May the builder push on PR 109 when the only red jobs are ones that got no runner?" The last two commits were pushed under it. A real failure still blocks a push, and merging still needs `verify` green.
- Builder: Claude Code, Fable 5.2 High, in a session that is not the PM's. The app reports `claude-fable-5-2` at `high` for it. The PR body says that the app once moved it to Opus 5.5 at a usage limit, and that it wrote nothing until it was back on Fable.
- Pre-read: run before this brief on Opus 5.6 Extra High (`AGENTS.md:21`, with the ruling above). None of its findings is in this brief.
- Sensitive paths touched, by `main`'s list: `AGENTS.md`, `.claude/skills/**` and `.agents/skills/**`. The PR adds `.elenchus.json` and `tools/elenchus/**` to that list.
- Release: no.
- New dependencies: one, outside the workspace: elenchus at `d492bccc7c986a357252ed7908bb981432585d9b`, with five packages under it (the spec's Dependencies; the PR body's Dependencies). `git diff --name-only origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml | wc -l` prints `0`.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M: N/A, not green. `git diff --name-only origin/main...HEAD -- packages fixtures schemas tools/reference apps | wc -l` prints `0`. For the same reason the four payoff boundaries in `AGENTS.md`, Engineering, hold nothing here: this slice's own boundaries are the validator's conditions and the replay's cases.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`. A review that reports demo mode as a passing check is wrong.
- Diff: 26 files changed, 3,018 insertions, 31 deletions (`git diff --shortstat origin/main...HEAD`).
- Base: `main` at `801aae998e0bd51b828830b86297efce0ca708b7`, which is also the merge base (`git merge-base origin/main HEAD`). The branch was cut at `44483b3` and merged `main` once, as `2fd8ff2`.
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never from `actions/runs?head_sha=`. At this head, attempt 1 of run 51135476371 left `verify` red for one reason: `cell (macos-latest, node 26)` and `swift` got no runner. The other three cells passed. The PM re-ran those two at 14:48 EST on 2026-12-22, under the first CI ruling above. A job that was cancelled with no runner and no steps is issue #99, not this PR: tell Beni and do not re-run it. Read and test while the check is red, and post only once `verify` is green at the head (`main`'s skill, section 7, step 1).

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `0f8dca9` chore(elenchus): keel's review configuration and the elenchus pin | Claude | Codex, Pass 1 |
| `63315f0` feat(elenchus): validate a seat-record comment before it is posted | Claude | Codex, Pass 1 |
| `6752f5b` test(elenchus): replay made-up reviews through the pinned status and check | Claude | Codex, Pass 1 |
| `0eacf70` docs(agents): seat records that elenchus can check, and Pass 1.7 | Claude | Codex, Pass 1 |
| `2fd8ff2` Merge main into s00.3/seat-records | Claude | Codex, Pass 1 |
| `b40324a` docs(changelog): S00.3, seat records that elenchus can check | Claude | Codex, Pass 1 |
| `1d1cb39` fix(elenchus): the validator sees past local Git state that hides commits | Claude | Codex, Pass 1 |
| `43cbda0` docs(skill): read back only where status and check run, and four lines brought to the spec | Claude | Codex, Pass 1 |
| `f4efe1b` fix(elenchus): each review run of the replay starts from a clean repository | Claude | Codex, Pass 1 |
| `2a87589` docs(agents): after a redesign Pass 2 and Pass 2.5 record again, and Pass 1.5 does not | Claude | Codex, Pass 1 |

## Fast-track

Not allowed: the PR touches sensitive paths.

## What to check, beyond the skill's standing checks

1. **The spec, sentence by sentence.** Hold each Scope item and each paragraph of the spec's Records section against the text the PR writes in `AGENTS.md`, `SKILL.md`, the three templates, the `.agents` pointer and `GLOSSARY.md`. Where is a rule wider, narrower or missing? Where two of those files state the same rule, can they be read two ways? `AGENTS.md` wins over the skill, so a difference between them is a finding.
2. **The 31 deleted lines.** Account for each (`git diff origin/main...HEAD | grep -E '^-' | grep -vE '^--- (a/|/dev/null)'`). Does any rule on `main` disappear that the spec does not retire?
3. **Can the replay fail?** Run `replay.mjs --mutants` with a change that should survive, a configuration mutant that alters nothing the cases depend on, and see that it is reported as `SURVIVED`. The run also prints two `control` lines under keel's own configuration: do they catch state that one run leaves for the next, wherever in the run it is left? Then, for each mutant of the Mutation floor, does it die on a line that the change itself moves? Bend the expected result of a few cases, and see the plain run report each.
4. **The replay cases.** Does each of the 36 build the review that its row in the spec describes, and does its expectation assert everything that row says? Take cases 5, 20 to 24, 27 and 32 to 36 first, and write at least three of them again from the spec with your own inputs.
5. **The validator against the spec's Scope 3.** For each condition write your own good and bad comment. Look for a comment that the validator accepts and the pinned `check` then refuses or does not read, and for a good record that it refuses. Try line endings, text and fences around the block, an indented or nested fence, a SHA in mixed case, earlier Pass 1.7 comments given in the wrong order or twice, and a merge or a revert in the range.
6. **The Pass 1.7 chain on real Git.** In a scratch repository of your own, not the replay's, try to get a Pass 1.7 record accepted that leaves out a commit made since the first Pass 1. The spec's claim is that none can.
7. **The exhaustive run.** Is what stands really worked out apart from the validator? Does the planted fault show that the run can report a commit left out, and would another fault of yours show too?
8. **The configuration against the seats.** Does `.elenchus.json` agree with the branch's Seats and Workflow tables for a Claude build and for a Codex build? Does any key refuse a seat that keel allows, or accept one that it bars?
9. **The order of reading.** The PR makes a fresh Pass 1 open the PR body and comments only after its own read. Does any line of the skill, the templates or `AGENTS.md` still send that seat to them earlier?
10. **The pin and what its install runs.** Install from an empty store. Which scripts run, which packages come down, and does the README say so? Hold it against hard rules 5 and 8. Is anything under `tools/elenchus/` reached by the root install, `pnpm verify`, CI or an app import?
11. **No request, no trace.** Run the validator and the replay with the network off or guarded. Do they leave the clone, its Git repository and the temporary folder as they were, also when interrupted?
12. **The tooling test.** Find a state of the five files that names two different elenchus commits, or a shortened one, and that the test still passes.
13. **The body as a source.** Every claim there has a command. Do the counts and the quoted output match what you get at the head?

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | AC1: the pin installs from a fresh clone on both Nodes, and `--help` prints the usage line and exits 2 | `pnpm --dir tools/elenchus --ignore-workspace install --frozen-lockfile`, then `tools/elenchus/node_modules/.bin/elenchus --help` |
| 2 | AC2: the root manifest, lockfile, workspace, tripwire and workflows do not change | `git fetch origin && git diff --exit-code origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml tools/tripwire .github` |
| 3 | AC3: `.elenchus.json` is the spec's block, byte for byte | `awk '/^```json$/{p=1;next} /^```$/{p=0} p' docs/specs/s00.3-seat-records.md \| diff - .elenchus.json` |
| 4 | AC4: 75 cases and parts of 36 cases, 22 replayed one record at a time, 7 preflight stops, 112 validator comments, 0 differences; 252 `ok` lines | `node tools/elenchus/replay.mjs` |
| 5 | AC5: 32 configuration mutants, 28 validator conditions dropped, 1 planted fault, 0 survived; 2 controls, no line differs; the first control fails without the three lines that clear the repository | `node tools/elenchus/replay.mjs --mutants` |
| 6 | AC6: a good comment for each pass and a records cold read, a bad one for each condition, and 65,640 sequences per build, none of which passes with a commit left out | part of 4 and 5 |
| 7 | AC7: `check` on PR #100 exits 1 with 19 `FAIL` lines and no `NOTICE config` | `tools/elenchus/node_modules/.bin/elenchus check 'BeniCheni/keel#100' --config .elenchus.json` |
| 8 | AC8: 14 tests hold the pin to one commit in five files | `pnpm test:tooling -- elenchus-pin` |
| 9 | AC9: no rule still names schema 1.1 or `fcf7e74` | `grep -rn -e 'seat-record-1\.1' -e 'fcf7e74' AGENTS.md GLOSSARY.md .claude .agents` |
| 10 | AC10: `pnpm verify` is green on both Nodes with and without the pin installed: 615, 667, 139, 205 | `CI=true pnpm install --frozen-lockfile && pnpm verify` |
| 11 | `validate.mjs` and `replay.mjs` make no request | `NODE_OPTIONS="--import $PWD/tools/network/guard-setup.mjs" node tools/elenchus/replay.mjs` |
| 12 | The merge of `main` changes nothing of the PR's own | `git diff --stat 0eacf70 2fd8ff2` |
| 13 | All ten commits are Claude's, each pushed alone; the first eight after `verify` was green on the one before, the last two under the ruling above | `git log --format='%h %an' origin/main..HEAD`; `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` |

The body's list "Where the spec was silent, and what I chose" holds the builder's readings of the spec. Judge each on its merits after your own read.

### PM runs at `2a87589396fe901b05a509dbea623f3f97e4b230`

In fresh clones, on 2026-12-22, by the PM. The logs are the PM's receipts and are not for the reviewer.

- `CI=true pnpm install --frozen-lockfile && pnpm verify`: exit 0 on Node 24.22.2 and on Node 26.13.0, 12 of 12 steps, tests 615, 667, 139 and 205, a clean tree and an empty `KEEL_DATA_DIR`.
- AC1 (on Node 24.22.2), AC2, AC3, AC7 (19 `FAIL` lines, no `NOTICE config`), AC8 (14 tests) and AC9 came out as the spec asks.
- `node tools/elenchus/replay.mjs`: exit 0 on both Nodes, 252 `ok` lines, no `DIFF`. With `--mutants`: exit 0 on both, 62 `killed`, none survived, both controls at 0, the same output on both Nodes.
- With the three lines that clear the repository taken out, `--mutants` prints `CONTROL FAILED` with 29 of 104 lines and exits 1.

These runs do not replace yours.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these checks itself:

- the per-class tripwire counts;
- the scan of the PR body with a planted control;
- the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-12-22, one line per paragraph. This copy is the archive.

````text
Seat: Pass 1 on BeniCheni/keel PR #109 (`s00.3/seat-records` into `main`), slice S00.3, seat records that elenchus can check, in a fresh Codex session on GPT-6.3 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #109 or of its spec, PR #105, stop and say so.
Pins: head `2a87589396fe901b05a509dbea623f3f97e4b230`, base `main` at `801aae998e0bd51b828830b86297efce0ca708b7`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s00.3/seat-records` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/kickoff-receipts/keel-elenchus-adoption/pr-109/pr-109-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/kickoff-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md:35`) and it wins over anything pasted here. Read its sealed appendix, and the PR body, only after your own read of the diff; both hold claims to re-derive, not facts.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr109-pass1`, then `git fetch origin pull/109/head:pr109` and `git switch pr109`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel`, every `~/code/keel-s00.3-build*` folder (the builder's), `~/code/keel-pr109-preread` and the `~/code/keel-pr110-*` folders. Open no other seat's session logs under `~/.claude` or `~/.codex`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1 under the rules on `main`, not the ones this PR adds: read `AGENTS.md`, `.claude/skills/keel-pr-review/SKILL.md` and its `pr-comment.md` with `git show origin/main:<path>`, and treat the PR's versions of those files as the thing under review. `AGENTS.md` owns every rule the skill applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation, the very first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: the diff against `docs/specs/s00.3-seat-records.md`, which is the same on `main` and at the head, with its Scope items 1 to 9, Records, Decisions 1 to 10, the 36 replay cases, the Mutation floor and AC1 to AC10. Work through the brief's thirteen "What to check" items and the skill's standing checks, and account for each of the 31 removed lines. The demo-mode line and Pass M are N/A, with the brief's reasons, and are never reported as green. Apply your own mutants of `.elenchus.json`, `tools/elenchus/validator.mjs` and the pin test, and your own planted faults of the replay's expected results, and restore each; do not trust the PR body's tables.
Running it: install the pin with the README's command in `tools/elenchus/`. Of elenchus's own commands run only `--help`, `status` and `check`, which read GitHub and write nothing. Run `pnpm verify` with nothing else heavy beside it: under load, a test in a file this PR does not touch can time out at 5,000 ms, so repeat such a run alone before you report it, and say that you did.
Findings only: you commit and push nothing on #109, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and confirm `verify` is green at your head before posting. When this prompt was written it was not green yet, because two jobs had no runner. Read and test meanwhile. If it is still not green when your comment is ready, post nothing: tell Beni that the draft is ready and which jobs are missing, and wait. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #109: set N=109, change the PR number in both GraphQL queries, check the head against `2a87589396fe901b05a509dbea623f3f97e4b230`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #109 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #109 in the shape of `main`'s `.claude/skills/keel-pr-review/pr-comment.md`: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" and "Against the standards", each with severity, path and line, command and smallest change; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, not 1.2, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #109 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````
