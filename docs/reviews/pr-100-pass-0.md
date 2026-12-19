# Pass 0 brief: PR #100 (S05 follow-up: F15, F20 and F21, issue #97)

Written by the PM on 2026-12-17 (America/New_York), from a fresh read of the PR at `202996015450484b32abfcdffbd1e5c9ef65dd3a`. This brief is kept at `~/code/keel-receipts/pr-100/pr-100-pass-0.md` and is not pushed; it lands in #100's records PR. When it was written, PR #100 was a draft with no comment, no review and no label (`gh pr view 100 --repo BeniCheni/keel --json isDraft,comments,reviews,labels`).

This PM session wrote issue #97, the build prompt and this brief, and no line of #100. It takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. The PR touches a sensitive path (Scope, below), so `AGENTS.md:22` pins GPT-6.3 Astra Extra High, with no fallback. Findings only: the seat commits and pushes nothing, and does not re-run or cancel any CI job.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback (`AGENTS.md:23`), findings only. It adjudicates Pass 1, adds its own read, runs Pass M, and gives the cold read of every Claude commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.5 Extra High with no fallback, because the builder ran on Fable 5.2 (`AGENTS.md:25`). Beni merges.

## Scope

- Contract: issue #97 (`gh issue view 97 --repo BeniCheni/keel`), for F15, F20 and F21 only. All three were carried from #93's review. Spec: `docs/specs/s05-alert-evaluator.md` on `main` at `231737b`, unchanged by the PR; above all AC8 and AC9 (`:494`, `:495`).
- Requirement lines. These are Beni's rulings that bind this PR, quoted word for word from the PM's record:
  - 2026-12-17, on which of #97's five findings the fix covers: "F15, F20, F21 (Recommended)". F22 and F23 are wording in #93's merged body; they stay as #93's records on `main` state them.
  - 2026-12-17, on the two gaps the PR body lists under "Edits of my own": "Wait for Pass 3 (Recommended)". They get no issue and no fix in this PR now, and Beni rules on them at Pass 3. The PM's question described them as (1) a change to the call level's status or the closes for both engine calls, then restored, which passes the cross test and which the real-engine tests catch; and (2) the test's own generator giving an evaluation the path `barrier.level`, which all 667 tests pass.
  - 2026-12-11: "each boundary" in `AGENTS.md:90` means each boundary in each evaluation state (live, final-fixed, matured). The file does not say so yet; an `AGENTS.md` line is owed.

  The build prompt limited the PR to one file, `packages/plugin-mln/src/alerts.given.test.ts`: no product code (`alerts.ts` included), no other test file, core file, fixture, schema, tool, workflow, `.claude/**` file, doc, `package.json` or lockfile line. It also said: "No test anywhere is weakened, skipped or deleted (AGENTS.md hard rule 3), and no frozen value changes. A count a test already asserts (such as expect(failed).toBe(13 + 3)) may only grow by the cases you add, and the PR body names each such change with the cases behind it."
- Builder: Claude Code, Fable 5.2 High, in a fresh session that is not the PM's. The app reports `claude-fable-5-2` at `high` for it.
- Pre-read: run before this brief on Opus 5.5 Extra High, as `AGENTS.md:21` requires. This brief cites nothing from it, and the PM has not seen its findings.
- Sensitive paths touched: `packages/plugin-mln/**`, the one file (`git diff --name-only origin/main...HEAD`).
- Release: no.
- New dependencies: none. `git diff --name-only origin/main...HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml | wc -l` prints `0`.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M applies on its rule, since the PR is in `packages/plugin-mln`. `git diff --stat origin/main...HEAD -- packages/plugin-mln/src/payoff.ts packages/plugin-mln/src/engine.ts packages/plugin-mln/src/alerts.ts tools/reference fixtures | wc -l` prints `0`, so the expectation is no change in payouts, but Pass 2 runs Pass M and does not assume it.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`: the README has no demo step yet (idea 50). A review that reports demo mode as a passing check is wrong.
- Diff: 1 file, 116 insertions, 33 deletions (`git diff --shortstat origin/main...HEAD`). The file is 1,967 lines at the head and 1,884 on `main`.
- Base: `main` at `231737b565fbc636e182b5a6ddac603c6370f2be`, which is also the merge base (`git merge-base origin/main HEAD`).
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never from `actions/runs?head_sha=`. At `2029960` the PM read six check-runs, each `completed success`: `verify`, `swift` and the four `cell` jobs. If a job waits for a runner and is cancelled, that is issue #99, not this PR: tell Beni and do not re-run it.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `fdd4249` test(plugin-mln): freeze-check the evaluation's unverified paths before reading them (#97, F21) | Claude | Codex, Pass 1 |
| `483e9fd` test(plugin-mln): require a list before reading the length of unverified paths (#97, F15) | Claude | Codex, Pass 1 |
| `c377f22` test(plugin-mln): hold each engine call to the terms the adapter was given (#97, F20) | Claude | Codex, Pass 1 |
| `434e0f1` test(plugin-mln): show again that the tallies read what was passed, not what was asked (#97, F20) | Claude | Codex, Pass 1 |
| `0e0949a` test(plugin-mln): say which three fields of the terms each call is held to (#97, F20) | Claude | Codex, Pass 1 |
| `2029960` test(plugin-mln): correct the comment on the late-path control (#97, F21) | Claude | Codex, Pass 1 |

## Fast-track

Not allowed: the PR touches a sensitive path.

## What to check, beyond the skill's standing checks

1. **F15, F20 and F21 themselves.** Issue #97 gives each finding's plants. Write your own for each, and confirm that each passes at `main` and fails at the head on the check meant for it, not on an earlier or a later one. For F20, try all three fields the test copies (the call level, the barrier level, the barrier level's status), on each of the four days, at each barrier level, and in each evaluation state.
2. **The assertions that changed.** The PR removes 33 lines (`git diff origin/main...HEAD | grep -c '^-[^-]'`). Four round-3 cases that asserted a change for both calls passes now assert that it fails, and the check "the two functions passed the same levels and status" is replaced by two others. Account for every removed line against hard rule 3. For each, what did the old assertion protect, and does something at the head still protect it?
3. **Can a new control pass vacuously?** Look at the six added adapters, the mislabelled-levels control, the `alertView` swaps and the late-path control. Does each reach the check it names on every run, and does it fail when only that check is taken out? Do the counts `85 + 7` and `13 + 3 + 6` equal the cases that run?
4. **The seven values that are not lists.** Is each one stopped by the new `Array.isArray` check, or would another check have stopped it at `main`? Is there a value of another kind that is frozen, has a length and still gets through at the head?
5. **What still survives.** Re-derive the builder's nine edits. Beni has ruled that the two gaps above wait for Pass 3, so do not ask for their fix in this PR, but give each a severity under `AGENTS.md`, Severity, with your reason. Then look for survivors the body does not name. A surviving mutant on a boundary is High.
6. **Comments and test names.** Does each comment the PR adds or changes say what the code does and no more? The two commits `0e0949a` and `2029960` change only comments: check that they do, and that the new wording is right.
7. **The body as a source.** Every plant's exact text is in the collapsed block. Does each occur once in its file and give the outcome the tables state, at the head each column names? The body also says F22 and F23 are left as #93's records state them: is that so on `main`, and is closing #97 with this PR right?

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | One file changes, +116/−33; `alerts.ts` is `main`'s | `git diff --stat origin/main..HEAD`; `git diff --name-status origin/main..HEAD` |
| 2 | All six commits are Claude's, pushed one at a time, each after CI was green on the one before; no job was re-run or cancelled | `git log --format='%h %an' origin/main..HEAD`; `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` |
| 3 | `pnpm verify` is green on both Nodes at each commit, 12 steps of 12: core 615, plugin-mln 667, store 139, tooling 191 | `pnpm verify`; `grep -cE '^verify:.* ok$'` on its output |
| 4 | At `main` every F15, F20 and F21 plant passes; at the head every one fails, on the check the table names, and both controls still fail | the plant table and the collapsed block |
| 5 | No test is skipped or deleted, and no frozen total of a cross changes; two counts grow (`85 + 7`, `13 + 3 + 6`) | the section "Assertions that changed, each named" |
| 6 | The two new F20 checks imply the one they replace, and what the four turned-around cases also showed is asserted again by `434e0f1` (own 8, 8a, 8b, 8c each fail 1 test at the head) | the plant table and the collapsed block |
| 7 | Each fix taken out again fails the committed controls, 1 test each at the head | the collapsed block |
| 8 | The real engine answers primary and user differently at barrier 7000 on 2028-01-14, so the swap control tests a change that matters | the witness test in the collapsed block |
| 9 | Of nine edits beyond the issue, four pass the cross test and fail in the real-engine tests, two pass everything (both need an edit of the test's own generator), and three fail in the cross test | the table "Edits of my own, beyond the issue" |

### PM runs at `2029960`

These runs were made in the PM's own clone, detached at `202996015450484b32abfcdffbd1e5c9ef65dd3a`, on 2026-12-17, outside the app's command sandbox, with setup step 3's guard and `set -a` off. The scripts and logs are under `~/code/keel-receipts/pr-97/` (`pm-repro-main`, `pm-repro-c377f22`, `pm-repro-2029960`, `pm-verify-2029960-*`); none is for the Pass 1 seat to open.

- **`pnpm verify`:** exited 0 on Node v24.22.2 (started 20:53:20 EST) and v26.13.0 (20:53:57 EST), all 12 steps `ok`, with core 615, plugin-mln 667, store 139 and tooling 191 on each. After each run, `git status --porcelain --untracked-files=all | wc -l` and `ls -Aq "$KEEL_DATA_DIR" | wc -l` printed `0`.
- **Plants, Node 24.22.2:** the issue's seven plants (F15's two strings, alone and together; F20's three swaps; F21's probe) each passed the cross test's file at `main` (12 of 12; 13 of 13 for the probe) and failed it at `2029960` (5, 6, 6, 5, 6, 6 and 1 failed). The two controls failed at both (4 and 5 at `main`, 5 and 5 at the head). The unedited file passed 12 of 12 at both.
- **Not run by the PM:** the builder's nine edits, its own 8 to 8c, the fixes taken out, the typed swap 3 and the real-engine witness.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these checks itself:

- the per-class tripwire counts;
- the scan of the PR body with a planted control;
- the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-12-17, one line per paragraph. This copy is the archive.

````text
Seat: Pass 1 on BeniCheni/keel PR #100 (`s05/issue-97` into `main`), S05 follow-up: F15, F20 and F21 (#97), in a fresh Codex session on GPT-6.3 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #100, stop and say so.
Pins: head `202996015450484b32abfcdffbd1e5c9ef65dd3a`, base `main` at `231737b565fbc636e182b5a6ddac603c6370f2be`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-97` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/pr-100/pr-100-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md:35`) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr100-pass1`, then `git fetch origin pull/100/head:pr100` and `git switch pr100`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel`, `~/code/keel-97-build` (the builder's) and `~/code/keel-pr100-preread`. Open no other seat's session logs under `~/.claude` or `~/.codex`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`, with `AGENTS.md` owning every rule it applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation, the very first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: the diff against issue #97 (F15, F20 and F21) and `docs/specs/s05-alert-evaluator.md` as it stands on `main`, AC8 and AC9 above all, with `AGENTS.md:90` on boundary mutants, and #93's round-3 re-read (comment 7785033011) and Pass 2.5 (comment 7793350618) for the findings' evidence. Work through the brief's seven "What to check" items and the skill's standing checks. Account for each of the 33 removed lines against hard rule 3. The demo-mode line is N/A while the README has no demo step and is never reported as green. Apply your own mutants of `packages/plugin-mln/src/alerts.ts` and your own planted faults of the test's given parts, issue #97's among them, at each boundary in each evaluation state (live, final-fixed, matured) where the finding has one, and restore each; do not trust the PR body's tables.
Findings only: you commit and push nothing on #100, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and confirm `verify` is green at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #100: set N=100, change the PR number in both GraphQL queries, check the head against `202996015450484b32abfcdffbd1e5c9ef65dd3a`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #100 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #100 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" and "Against the standards", each with severity, path and line, command and smallest change (write #97's own findings as "#97 F15", "#97 F20" and "#97 F21" so the numbers do not clash); the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #100 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````
