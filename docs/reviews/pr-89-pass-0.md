# Pass 0 brief: PR #89 (S05 follow-up: F10, issue #87)

Written by the PM on 2026-12-10 (America/New_York), from a fresh read of the PR at `e67bdd48d71252e8575cef1a25f7304f7de12f0a`. This brief is kept at `~/code/keel-receipts/pr-87/pr-89-pass-0.md` and is not pushed; it lands in #89's records PR. When it was written, PR #89 was a draft with no comment and no review (`gh pr view 89 --repo BeniCheni/keel --json isDraft,comments,reviews` gave `isDraft` true and both lists empty).

This PM session wrote issue #87, the build brief and this brief, and no line of #89. It takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. The PR touches a sensitive path (Scope, below), so `AGENTS.md` pins GPT-6.2 Astra Extra High (the Pass 1 reviewer row, `AGENTS.md:22`). There is no fallback, and a prompt cannot loosen the pin. Findings only: the seat commits and pushes nothing, and does not re-run or cancel any CI job. It reports each finding with the command that shows it, and the PM routes each one that needs a change to the builder.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback (`AGENTS.md:23`), findings only. It adjudicates Pass 1, runs Pass M, and gives the cold read of every Claude commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.5 Extra High with no fallback, because the builder ran on Fable 5.2 (`AGENTS.md:25`). Beni merges, since the PR touches a sensitive path (`AGENTS.md`, Sensitive paths).

Review depth: Beni's ruling R1 of 2026-11-22 gives the full passes to a sensitive-path PR, and issue #87 says the same ("the follow-up PR takes the full passes and Beni merges it").

## Scope

- Contract: issue #87 (`gh issue view 87 --repo BeniCheni/keel`), which carries #86's F10 (against the standards, High) by Beni's Pass 3 ruling on #86, "Carry to issue (Recommended)" of 2026-12-10. The finding's evidence is #86's Pass 2.5 comment 7592584329. Spec: `docs/specs/s05-alert-evaluator.md` on `main` at `e1ff66d`, unchanged by the PR; above all AC8 (`docs/specs/s05-alert-evaluator.md:494`) and AC9 (`:495`), and `AGENTS.md:88` (every engine or alert claim has at least three killed mutants, each boundary included, 60.00% and 59.99% named). Design brief: none (no UI).
- Requirement lines. These are Beni's rulings that bind this PR and that no tracked file holds, quoted word for word from the PM's record, all of 2026-12-10:
  - "None waiting" to whether a Fable cold review was waiting in keel, Kickoff or elenchus;
  - "Start it for me" to how the builder session starts, and later the same words to starting the pre-read;
  - "Yes, in #89" to whether the build also holds `alertView`'s metrics copy at the 59.99% boundary, which issue #87 does not name.

  The build brief limited the PR to one file, `packages/plugin-mln/src/alerts.test.ts`: no product code (`alerts.ts` included), no core file, fixture, schema, tool, workflow, `.claude/**` file, doc, `package.json` or lockfile line, and no test weakened, skipped or deleted (`AGENTS.md` hard rule 3).
- Builder: Claude Code, Fable 5.2 High, in a fresh session that is not the PM's. The app reports that session as `claude-fable-5-2` at effort `high`, and the PR body's seat line says the same. The session's first turn stopped at its model check before cloning anything; the PM switched it to Fable 5.2 and it built from there.
- Pre-read: a fresh Claude session on Opus 5.5 Extra High read the build at `bf45498` before this brief (`AGENTS.md:21`, `:36`). Its findings went only to the builder, and none is in this brief. The head has moved by two commits since it ran (`git rev-list --count bf45498..e67bdd4` prints `2`).
- Sensitive paths touched: `packages/plugin-mln/**`, the one file (`git diff --name-only origin/main...HEAD` prints `packages/plugin-mln/src/alerts.test.ts`).
- Release: no.
- New dependencies: none. `git diff --name-only origin/main...HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml | wc -l` prints `0`.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M applies on its rule, since the PR is in `packages/plugin-mln`. `git diff --stat origin/main...HEAD -- packages/plugin-mln/src/payoff.ts packages/plugin-mln/src/engine.ts packages/plugin-mln/src/alerts.ts tools/reference fixtures | wc -l` prints `0`, so the expectation is no change in payouts, but Pass 2 runs Pass M and does not assume it.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`: the README has no demo step yet (idea 50). A review that reports demo mode as a passing check is wrong.
- Diff: 1 file, 79 insertions, 1 deletion (`git diff --shortstat origin/main...HEAD`).
- Base: `e1ff66de2155376351fd4f6e66847d3199d6dc9a`, the PR #88 squash, which is also `origin/main` (`git merge-base origin/main HEAD`; `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main`).
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never from `actions/runs?head_sha=`.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `eae9623` test(plugin-mln): hold alertView's row copy at the 59.99% barrier boundary (#87, F10) | Claude | Codex, Pass 1 |
| `bf45498` test(plugin-mln): hold alertView's metrics copy at the 59.99% barrier boundary (#87) | Claude | Codex, Pass 1 |
| `d8c96b0` test(plugin-mln): hold the metrics' unverified paths and date below the barrier (#87) | Claude | Codex, Pass 1 |
| `e67bdd4` test(plugin-mln): hold alertView's metrics copy at exactly the barrier, 60.00% (#87) | Claude | Codex, Pass 1 |

## Fast-track

Not allowed: the PR touches a sensitive path.

## What to check, beyond the skill's standing checks

1. **F10 itself.** Does each of issue #87's three edits at `packages/plugin-mln/src/alerts.ts:24–26` (relabel, par payout, `5999/10000` printed as `3/5`) now fail, and fail on the g06 case rather than by accident elsewhere? Write your own edits that act only on a row at the 59.99% boundary, and on a row at exactly 60.00%, and see which survive.
2. **Can the new cases pass vacuously?** Each of the three new cases states its row or metrics outright, in the engine's result and in the view. Is each of those assertions reached on every run, and would the field-by-field comparison catch an edit that the outright lines do not?
3. **The `documented` helper** (`alerts.test.ts:454`) moves `barrier.level` to `document` and drops closes after a date. Are the inputs it builds ones the spec allows, and does it change anything about the goldens beyond what each case's comment says?
4. **Scope beyond the issue.** `bf45498` and `d8c96b0` hold the metrics copy at 59.99% on Beni's "Yes, in #89". `e67bdd4` holds the same copy on the 60.00% side, which that ruling's words do not name; the PR body flags it as a commit that can be taken out alone. Say whether it belongs in this PR; the PM does not rule on that here.
5. **The one removed line.** `git diff origin/main...HEAD | grep '^-[^-]'` prints one line, the frozen kinds list. Is each of the three new entries correct for its case, and is nothing else in that list changed? Hard rule 3: honesty tests are never weakened, skipped or deleted.
6. **What AC8 still leaves uncovered.** After this PR, does any other boundary that the adapter copies across (a call level at 100.00% against 99.99%, say, or the metrics' worst at a call level) still lack a case, so that a one-line edit at `alerts.ts` passes the gate? If so, is it a finding against the standards, and of what severity?
7. **AC8's text.** The spec's AC8 row names five golden cases; the PR adds cases on issue #87's word without a spec change, as #84 and #86 did. Is that a finding, or a spec correction for later?

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | One file changes, tests only; no product code, core file, fixture, schema, tool, workflow, doc, `package.json` or lockfile line | `git diff --name-only origin/main...HEAD`; `git diff --numstat origin/main...HEAD` |
| 2 | All four commits are Claude's | `git log --format='%h %an' origin/main..HEAD` |
| 3 | `pnpm verify` green on both Nodes at each of the five commits, 12 steps; plugin-mln 287 → 290 → 293 → 293 → 296 tests in 13 files; core 615, store 139, tooling 191 unchanged | `pnpm install --frozen-lockfile && pnpm verify` under each Node |
| 4 | Nineteen mutants: 15 passed the gate before the commit that covers them and fail at the head (M1–M4, M6, X1–X4, Y1, Y2, Z1–Z4; M1–M3 are the issue's three edits); four (M5, M7, X5, Z5) were already killed | the body's three mutant tables, each with its edit |
| 5 | g06 on `2031-03-03`: one final row, `2031-02-26 final-below-barrier CHRL 5999/10000 59990`, under a barrier of `3/5` | the `BELOW_BOUNDARY` case |
| 6 | g06 on `2031-02-27` with closes to `2031-02-26` and `barrier.level` at document: metrics dated `2031-02-26`, worst `CHRL` `5999/10000`, unverified `["barrier.level"]`, view barrier `3/5` | the `WORST_AT_BOUNDARY` case |
| 7 | g05 on `2031-02-27`, the same way: worst `BRVO` `3/5`, unverified `["barrier.level"]`, view barrier `3/5` | the `WORST_AT_BARRIER` case |
| 8 | Each case adds three tests across the three loops `CASES` feeds; the one removed line is the kinds list, three entries longer | `git diff origin/main...HEAD \| grep '^-[^-]'` |
| 9 | CI: six check-runs green on each of the four commits; nothing re-run or cancelled | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |

### PM runs at `e67bdd4`

These runs were made in the PM's own worktree, detached at `e67bdd48d71252e8575cef1a25f7304f7de12f0a`, on 2026-12-10, outside the app's command sandbox. `KEEL_DATA_DIR` was set by setup step 3's guard, with `set -a` off. The scripts are `~/code/keel-receipts/pr-87/pm-p0-runs.sh` and `pm-p0-mutants.sh`, with logs `pm-p0-runs-e67bdd4.log` and `pm-p0-mutants-e67bdd4.log` beside them. None is for the Pass 1 seat to open.

- **`pnpm verify`:** `pnpm install --frozen-lockfile && pnpm verify` exited 0 on Node v24.22.2 (started 20:42:58 EST) and then on v26.13.0 (20:43:30 EST), in the same worktree.
  - All 12 steps were `ok` on both Nodes, with the same test counts: core 615 in 22 files, plugin-mln 296 in 13, store 139 in 13 and tooling 191 in 22.
  - After each run, `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`, and `ls -Aq "$KEEL_DATA_DIR" | wc -l` printed `0`.
  - A first attempt was killed partway when the app quit, and it left one planted control file from the tooling acceptance tests (`tools/acceptance/test/helpers.mjs:13`) untracked in the worktree. The next run failed on that file alone. The PM deleted it and re-ran; the runs above are the clean ones. Nothing of this is in the PR.
- **Mutants:** three edits of the PM's own in `packages/plugin-mln/src/alerts.ts` on Node 24.22.2, each exact and single-occurrence, with the file restored after each. The run was `pnpm exec vitest run --config vitest.config.mjs` in `packages/plugin-mln`, which unmutated gave `Tests 296 passed (296)`.
  - PM-1, the row copy at exactly 60.00%: `outcome: row.outcome,` to `outcome: row.kind === "final" && row.worst !== null && row.worst.ratio === "3/5" ? "final-below-barrier" : row.outcome,`. Killed: 3 failed, 293 passed.
  - PM-2, the metrics' barrier at 60.00%: `barrier: formatRatio(levelRatio(level.value)),` to `barrier: metrics.worst.ratio === "3/5" ? "5999/10000" : formatRatio(levelRatio(level.value)),`. Killed: 2 failed, 294 passed.
  - PM-3, the metrics dropped at 59.99%: `if (metrics.kind === "metrics") {` to `if (metrics.kind === "metrics" && metrics.worst.ratio !== "5999/10000") {`. Killed: 3 failed, 293 passed.

  Afterwards `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`, and the data folder held `0` entries.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these checks itself:

- the per-class tripwire counts;
- the scan of the PR body with a planted control;
- the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-12-10, one line per paragraph. This copy is the archive.

````text
Seat: Pass 1 on BeniCheni/keel PR #89 (`s05/issue-87` into `main`), S05 follow-up: F10 (#87), in a fresh Codex session on GPT-6.2 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #89, stop and say so.
Pins: head `e67bdd48d71252e8575cef1a25f7304f7de12f0a`, base `main` at `e1ff66de2155376351fd4f6e66847d3199d6dc9a`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-87` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/pr-87/pr-89-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md:33`) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr89-pass1`, then `git fetch origin pull/89/head:pr89` and `git switch pr89`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-87-build` (the builder's), `~/code/keel-89-preread` and `~/code/keel-pm84`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`, with `AGENTS.md` owning every rule it applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: the diff against issue #87 and `docs/specs/s05-alert-evaluator.md` as it stands on `main`, AC8 and AC9 above all, with `AGENTS.md:88` on boundary mutants, and #86's Pass 2.5 comment 7592584329 for the finding's evidence. Work through the brief's seven "What to check" items and the skill's standing checks. Account for the one removed line against hard rule 3. The demo-mode line is N/A while the README has no demo step and is never reported as green. Apply your own mutants and planted faults at both sides of the 60.00% barrier, issue #87's three edits among them, and restore each; do not trust the PR body's tables.
Findings only: you commit and push nothing on #89, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and wait for `verify` to finish at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #89: set N=89, change the PR number in both GraphQL queries, check the head against `e67bdd48d71252e8575cef1a25f7304f7de12f0a`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #89 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #89 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" and "Against the standards", each with severity, path and line, command and smallest change; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #89 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````
