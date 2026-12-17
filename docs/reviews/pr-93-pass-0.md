# Pass 0 brief: PR #93 (S05 follow-up: F7, F8 and F9, issue #90)

Written by the PM on 2026-12-12 (America/New_York), from a fresh read of the PR at `325c76a712afdf7727e0e83f128f58891466bd50`. This brief is kept at `~/code/keel-receipts/pr-93/pr-93-pass-0.md` and is not pushed; it lands in #93's records PR. When it was written, PR #93 was a draft with no comment, no review and no label (`gh pr view 93 --repo BeniCheni/keel --json isDraft,comments,reviews,labels` gave `isDraft` true and all three lists empty).

This PM session wrote issue #90, the build brief and this brief, and no line of #93. It takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. The PR touches a sensitive path (Scope, below), so `AGENTS.md` pins GPT-6.2 Astra Extra High (the Pass 1 reviewer row, `AGENTS.md:22`). There is no fallback, and a prompt cannot loosen the pin. Findings only: the seat commits and pushes nothing, and does not re-run or cancel any CI job. It reports each finding with the command that shows it, and the PM routes the findings to the builder, a Claude session, which commits every fix.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback (`AGENTS.md:23`), findings only. It adjudicates Pass 1, runs Pass M, and gives the cold read of every Claude commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.5 Extra High with no fallback, because the builder ran on Fable 5.2 (`AGENTS.md:25`).

Review depth: Beni's ruling R1 of 2026-11-22 gives the full passes to a sensitive-path PR, and issue #90 says the same. Beni merges.

## Scope

- Contract: issue #90 (`gh issue view 90 --repo BeniCheni/keel`), which carries #89's findings F7 (call level at 100.00% against 100.01%), F8 (the matured row copy) and F9 (the live metrics copy), all against the standards. The evidence is #89's Pass 2.5 comment 7625279491. Spec: `docs/specs/s05-alert-evaluator.md` on `main` at `54ccb57`, unchanged by the PR; above all AC8 and AC9.
- Requirement lines. These are Beni's rulings that bind this PR and that no tracked file holds, quoted word for word from the PM's record, all of 2026-12-11:
  - `AGENTS.md:88`: "each boundary" means each boundary in each evaluation state (live, final-fixed, matured). The file does not say so yet; an `AGENTS.md` line is owed.
  - "Yes, start it" to starting the #90 builder.
  - "Yes" to "Keep the two extra moments, and add the small provenance table before Pass 0?" The two extra moments are the call observation date and the `unknown` status; the provenance table is a small one over the five moments, not a doubled grid.
  - "Add the sixth cell (Recommended)": one separate cell, a live note whose next event is not evidenced, with the five provenance cells left as they are.
  - "Add call.level at document (Recommended)": the sixth cell takes a third non-primary term, `call.level` at `document`, so that its metrics list two unverified paths.
  - "Start the pre-read (Recommended)", and later "start it", to starting the pre-read.
  - No ruling: the PR's last two commits, `484cd91` and `325c76a`, which add 50 cells and change which member is worst in the grid. They are the builder's own fixes after the pre-read, and Beni was asked whether they stay and had not answered when this brief was written. The PM does not rule on that here.

  The build brief limited the PR to one file, `packages/plugin-mln/src/alerts.test.ts`: no product code (`alerts.ts` included), no core file, fixture, schema, tool, workflow, `.claude/**` file, doc, `package.json` or lockfile line, and no test weakened, skipped or deleted (`AGENTS.md` hard rule 3).
- Builder: Claude Code, Fable 5.2 High, in a fresh session that is not the PM's. The builder reports its seat as `claude-fable-5-2` at `high`, read before its last round's first command.
- Pre-read: a fresh Claude session on Opus 5.5 Extra High read the build at `6928c743f1a8b31bea23cc4762bbff22e2292b0c` before this brief (`AGENTS.md:21`, `:36`). Its findings went only to the builder, and none is in this brief. The head has moved by two commits since it ran (`git rev-list --count 6928c74..325c76a` prints `2`), and those two are the builder's fixes after it.
- Sensitive paths touched: `packages/plugin-mln/**`, the one file (`git diff --name-only origin/main...HEAD` prints `packages/plugin-mln/src/alerts.test.ts`).
- Release: no.
- New dependencies: none. `git diff --name-only origin/main...HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml | wc -l` prints `0`.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M applies on its rule, since the PR is in `packages/plugin-mln`. `git diff --stat origin/main...HEAD -- packages/plugin-mln/src/payoff.ts packages/plugin-mln/src/engine.ts packages/plugin-mln/src/alerts.ts tools/reference fixtures | wc -l` prints `0`, so the expectation is no change in payouts, but Pass 2 runs Pass M and does not assume it.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`: the README has no demo step yet (idea 50). A review that reports demo mode as a passing check is wrong.
- Diff: 1 file, 286 insertions, 1 deletion (`git diff --shortstat origin/main...HEAD`).
- Base: `main` at `54ccb57c1b20c08e21a7b03478b779b3dee22a43`. The branch was cut from `8eb0a734cdadd1c71d19e09bebc0ec57f58d8793`, #91's squash, which is the merge base (`git merge-base origin/main HEAD`); the one commit between them on `main` is #92, which changed `AGENTS.md` only and is not in the PR. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90`.
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never from `actions/runs?head_sha=`. At `325c76a` the PM read six check-runs, each `completed success`: `verify`, `swift` and the four `cell` jobs. The macOS runner failures seen on #91's squash are a separate matter and are not in this PR.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `1ec9db5` test(plugin-mln): hold alertView's copies at each boundary in each state, as a grid (#90, F7, F8, F9) | Claude | Codex, Pass 1 |
| `5de7208` test(plugin-mln): hold alertView's unverified paths in each status, on five provenance cells (#90) | Claude | Codex, Pass 1 |
| `6928c74` test(plugin-mln): hold alertView's copy of a next event that is not evidenced, and of two unverified paths, on a sixth cell (#90) | Claude | Codex, Pass 1 |
| `484cd91` test(plugin-mln): hold alertView's copies of the worst's ticker, the metrics' date, a call row off its day and the barrier, on six more moments (#90) | Claude | Codex, Pass 1 |
| `325c76a` test(plugin-mln): hold alertView's copy of a next event that is the final valuation, of one with no date, and of three unverified paths, on three cells off a boundary (#90) | Claude | Codex, Pass 1 |

## Fast-track

Not allowed: the PR touches a sensitive path.

## What to check, beyond the skill's standing checks

1. **F7, F8 and F9 themselves.** Issue #90 names edits of `packages/plugin-mln/src/alerts.ts` that passed every test: the F7 edits at a worst of 10001/10000, the matured-only relabels, and the live-only metrics edits. Does each now fail, and fail on the cell it belongs to? Write your own edits keyed to one state and one ratio at a time, at each boundary (59.99/60.00, 94.99/95.00, 99.99/100.00 and 100.00/100.01) in each state (live, final-fixed, matured), and see which survive. `AGENTS.md:88` calls a surviving boundary mutant High.
2. **Can any cell pass vacuously?** The cells come from generators. Is each cell's assertion reached on every run, and does the named-cell test hold each cell to the terms, status, next event and unverified paths its name says? Do the frozen kinds list (the earlier entries must stay an exact prefix) and the frozen counts say what the cells are?
3. **The provenance cells and the sixth cell.** Each builds terms with `barrier.level` at `document` on a source of kind `document`, and the sixth also takes `call.level` at `document` and a schedule date at `assumed`. Does the S01 loader accept every one of these inputs, and does the spec? Do the metrics and the evaluation list what the cells' names say (the sixth cell's schedule date reaches the evaluation's unverified list and not the view's)?
4. **Scope beyond the rulings.** The rulings above cover the grid, the five provenance cells and the sixth cell. The last two commits (50 cells; a changed worst member in every grid cell) rest on no ruling, and the five provenance cells and the sixth now inherit those changed closes, though the ruling said the five "stay as they are". Say whether they belong in this PR or can be taken out as a commit; the PM does not rule on that here.
5. **The one removed line.** `git diff origin/main...HEAD | grep '^-[^-]'` prints one line, the frozen kinds list. Is it only longer, with every earlier entry unchanged and in order? Hard rule 3: honesty tests are never weakened, skipped or deleted.
6. **What still survives.** The builder says six edits survive at `325c76a` and eleven change nothing a note can reach. Re-derive that. For each survivor, is it equivalent, unreachable under the tests' terms, or a finding? In particular the builder says a final-fixed next event is always evidenced, because the engine refuses maturity at any status that is not: is that true of every terms file, or only of the ones it ran?
7. **Size and reviewability.** The PR adds 286 lines of cell generators to one test file. Is the file still something a reviewer can hold, or is that a finding against the standards, and of what severity?
8. **AC8's text.** The spec's AC8 row names five golden cases and an example list; the PR adds a grid on issue #90's word without a spec change, as #84, #86 and #89 did. Is that a finding, or a spec correction for later?

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | One file changes, tests only; no product code, core file, fixture, schema, tool, workflow, doc, `package.json` or lockfile line | `git diff --name-only origin/main...HEAD`; `git diff --numstat origin/main...HEAD` |
| 2 | All five commits are Claude's | `git log --format='%h %an' origin/main..HEAD` |
| 3 | `pnpm verify` green on both Nodes at each commit, 12 steps; plugin-mln 797 tests at `484cd91` and 807 at `325c76a` (651 at `5de7208` and 654 at `6928c74`); core 615, store 139, tooling 191 unchanged | `pnpm install --frozen-lockfile && pnpm verify` under each Node |
| 4 | The grid is 105 cells (five moments, three call levels, seven worsts), the provenance cells add five and the sixth cell one, `484cd91` adds 47 and `325c76a` three: 161 cells | the frozen-count test; the kinds list |
| 5 | 188 distinct edits to `alerts.ts` across four sets: 171 fail at the head, 11 change nothing a note can reach under the tests' terms, and 6 survive (Q3, Q4, Q5, P2, P3, P4) | the PR body's mutant tables, each with its edit |
| 6 | Q2 (`next.evidenced` written `true` in a final-fixed note) is no longer listed as a survivor: a final-fixed next event is always evidenced, read from the engine and run at four statuses, not proved over every terms file | `packages/plugin-mln/src/engine.ts`; the PR body |
| 7 | CI: six check-runs green on each commit; nothing re-run or cancelled | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |

### PM runs at `325c76a`

These runs were made in the PM's own worktree, detached at `325c76a712afdf7727e0e83f128f58891466bd50`, on 2026-12-12, outside the app's command sandbox. `KEEL_DATA_DIR` was set by setup step 3's guard, with `set -a` off. The scripts and logs are under `~/code/keel-receipts/pr-87/` (`pm-p93-repro4-325c76a`, `pm-p93-repro3-325c76a`, `pm-p93-repro-325c76a-full`, and `pm-verify-325c76a-*`); none is for the Pass 1 seat to open. Two earlier logs of the PM's, `pm-p93-repro-INVALID-r-clobbered.log` and `pm-p93-repro3-INVALID-concurrent.log`, are invalid runs of the PM's own scripts and are counted nowhere.

- **`pnpm verify`:** `pnpm install --frozen-lockfile` and `pnpm verify` exited 0 on Node v24.22.2 (started 01:07:46 EST) and then on v26.13.0 (01:08:17 EST), in the same worktree.
  - All 12 steps were `ok` on both Nodes, with the same counts: core 615, plugin-mln 807, store 139 and tooling 191.
  - After each run, `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`, and `ls -Aq "$KEEL_DATA_DIR" | wc -l` printed `0`.
- **Mutants:** exact single-occurrence substitutions at `packages/plugin-mln/src/alerts.ts` on Node 24.22.2, with the file restored after each, run as `pnpm exec vitest run --config vitest.config.mjs` in `packages/plugin-mln`, which unmutated gave `Tests 807 passed (807)`. For each survivor `pnpm verify` also exited 0 with 12 steps.
  - The full set (82 edits: outcome, worst, payout and date copies at each ratio in each state): 78 killed and 4 survive. The four are three relabels of the 10001/10000 final row to `final-above-call`, which is the outcome the engine already gives there, and `next.evidenced` flipped in a matured note, where the engine's `next` is null.
  - The per-state set (20 edits: the 10001/10000 final row relabelled to an outcome it never has; `unverified` dropped in one state, at any ratio and at 19/20; `next.evidenced` flipped in one state; `unverified` emptied or cut to its first entry): 17 killed and 3 survive. The three are `next.evidenced` flipped in called, unknown and matured notes, where `next` is null.
  - The sixth-cell set (10 edits: `next.evidenced` written `true` in a live note, in a final-fixed note and everywhere; `unverified` cut to its first entry, to its last, dropped when it has two or more, reversed, and with its first entry doubled; the worst's ticker made a constant in the metrics and in the row): 9 killed, and one survives: `next.evidenced` written `true` in a final-fixed note only. The PM did not prove that edit equivalent; Pass 1 should try to.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these checks itself:

- the per-class tripwire counts;
- the scan of the PR body with a planted control;
- the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-12-12, one line per paragraph. This copy is the archive.

````text
Seat: Pass 1 on BeniCheni/keel PR #93 (`s05/issue-90` into `main`), S05 follow-up: F7, F8 and F9 (#90), in a fresh Codex session on GPT-6.2 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #93, stop and say so.
Pins: head `325c76a712afdf7727e0e83f128f58891466bd50`, base `main` at `54ccb57c1b20c08e21a7b03478b779b3dee22a43`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/pr-93/pr-93-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md:33`) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr93-pass1`, then `git fetch origin pull/93/head:pr93` and `git switch pr93`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-90-build` (the builder's), `~/code/keel-pr93-preread` and `~/code/keel-pm84`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`, with `AGENTS.md` owning every rule it applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: the diff against issue #90 and `docs/specs/s05-alert-evaluator.md` as it stands on `main`, AC8 and AC9 above all, with `AGENTS.md:88` on boundary mutants, and #89's Pass 2.5 comment 7625279491 for the findings' evidence. Work through the brief's eight "What to check" items and the skill's standing checks. Account for the one removed line against hard rule 3. The demo-mode line is N/A while the README has no demo step and is never reported as green. Apply your own mutants and planted faults of `packages/plugin-mln/src/alerts.ts` at each boundary in each evaluation state (live, final-fixed, matured), issue #90's edits among them, and restore each; do not trust the PR body's tables.
Findings only: you commit and push nothing on #93, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and wait for `verify` to finish at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #93: set N=93, change the PR number in both GraphQL queries, check the head against `325c76a712afdf7727e0e83f128f58891466bd50`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #93 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #93 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" and "Against the standards", each with severity, path and line, command and smallest change; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #93 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````
