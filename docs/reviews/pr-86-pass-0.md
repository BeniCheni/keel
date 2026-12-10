# Pass 0 brief: PR #86 (S05 follow-up: F12 and F13, issue #84)

Written by the PM on 2026-12-09 (America/New_York), from a fresh read of the PR at `e3e86ed726b70d80a00fdbac5194ac89f881139c` (tree `e59f79378c038bc584b6dee084aaea4abc9c6a99`). This brief is kept at `~/code/keel-receipts/pr-84/pr-86-pass-0.md` and is not pushed; it lands in #86's records PR. When it was written, PR #86 was a draft with no comment and no review (`gh pr view 86 --repo BeniCheni/keel --json isDraft,comments,reviews` gave `isDraft` true and both lists empty).

This PM session wrote issue #84, the build brief and this brief, and no line of #86. It takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. The PR touches a sensitive path (Scope, below), so `AGENTS.md` pins GPT-6.2 Astra Extra High (the Pass 1 reviewer row, `AGENTS.md:22`). There is no fallback, and a prompt cannot loosen the pin. Findings only: the seat commits and pushes nothing, and does not re-run or cancel any CI job. It reports each finding with the command that shows it, and the PM routes each one that needs a change to the builder.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback (`AGENTS.md:23`), findings only. It adjudicates Pass 1, runs Pass M, and gives the cold read of every Claude commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.5 Extra High with no fallback, because the builder ran on Fable 5.2 (`AGENTS.md:25`). Beni merges, since the PR touches a sensitive path (`AGENTS.md`, Sensitive paths).

Review depth: Beni's ruling R1 of 2026-11-22 gives the full passes to a sensitive-path PR, and issue #84 says the same ("the follow-up PR takes the full passes and Beni merges it").

## Scope

- Contract: issue #84 (`gh issue view 84 --repo BeniCheni/keel`), which carries #83's F12 (against the spec, Medium) and F13 (against the standards, Medium) by Beni's Pass 3 ruling on #83, "Carry both to follow-up (Recommended)" of 2026-12-08, recorded in `docs/reviews/pr-83-pass-1.5.md` on `main`. Spec: `docs/specs/s05-alert-evaluator.md` on `main` at `c7780ef`, unchanged by the PR; above all its Text section, line 231 ("Fixed copy that happens to equal such a value is not a substitution."), AC8 and AC9. The findings' evidence is in #83's comments 7538511946 (round 2 re-read, F12) and 7539458911 (Pass 2.5: F12 reproduced, F13 and its mutant `p25-25`). Design brief: none (no UI).
- Requirement lines. These are Beni's rulings that bind this PR and that no tracked file holds, quoted word for word from the PM's record, all of 2026-12-09, about 13:56 EST:
  - "None waiting (Recommended)" to whether a Fable cold review was waiting in keel, Kickoff or elenchus;
  - "Fable now (Recommended)" to which model builds #84;
  - "Start it for me (Recommended)" to how the builder session starts, and later the same words to starting the pre-read.

  The build brief limited the PR to one file, `packages/plugin-mln/src/alerts.test.ts`: no product code (`alerts.ts` included), no core file, fixture, schema, tool, workflow, `.claude/**` file, doc, `package.json` or lockfile line, and no test weakened, skipped or deleted (`AGENTS.md` hard rule 3). It asked for two commits, F12 then F13, each green on both Nodes before its push.
- Builder: Claude Code, Fable 5.2 High, in a fresh session that is not the PM's. The app reports that session as `claude-fable-5-2` at effort `high`, and the PR body's seat line says the same. The session's first turn ran on Opus 5.5 and stopped at its model check before cloning anything; the PM switched it to Fable 5.2 and it built from there.
- Pre-read: a fresh Claude session on Opus 5.5 Extra High read the build at `e3e86ed` before this brief (`AGENTS.md:21`, `:36`). Its findings went only to the builder, and none is in this brief. The head has not moved since it ran; the PR body was edited after it.
- Sensitive paths touched: `packages/plugin-mln/**`, the one file (`git diff --name-only origin/main...HEAD` prints `packages/plugin-mln/src/alerts.test.ts`).
- Release: no.
- New dependencies: none. `git diff --name-only origin/main...HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml | wc -l` prints `0`.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M applies on its rule, since the PR is in `packages/plugin-mln`. `git diff --stat origin/main...HEAD -- packages/plugin-mln/src/payoff.ts tools/reference fixtures/golden` prints nothing, so the expectation is no change in payouts, but Pass 2 runs Pass M and does not assume it.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`: the README has no demo step yet (idea 50). A review that reports demo mode as a passing check is wrong.
- Diff: 1 file, 180 insertions, 14 deletions (`git diff --shortstat origin/main...HEAD`).
- Base: `c7780ef2494cf3caba7aead2dcf5ec7641f63c16`, the PR #85 squash, which is also `origin/main` (`git merge-base origin/main HEAD`; `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main`).
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never from `actions/runs?head_sha=`.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `fa5d2a1` Judge the golden issuer check against a marker run (#84, F12) | Claude | Codex, Pass 1 |
| `e3e86ed` Add a final row with a payout to AC8's field-by-field cases (#84, F13) | Claude | Codex, Pass 1 |

## Fast-track

Not allowed: the PR touches a sensitive path.

## What to check, beyond the skill's standing checks

1. **F12 against line 231, both ways.** Does `honestyFaults` now flag exactly the text that the terms' issuer or identifier values put there, in any field and the thread, in any case, and nothing that is fixed copy merely equal to such a value? Try values the PR's tests do not: a value that is a substring of a fixed word, a value that spans two words of fixed copy, a one- or two-letter value, an empty value, an issuer in conflict, and identifiers of each kind the terms allow.
2. **The marker run itself.** The check compares each field with the same firing's field in a second run on marked terms. Can the two runs differ for a reason other than the values (another firing set, another order, a key that differs), so that a leak hides or fixed copy is flagged? What happens when the marked run fires a firing the plain run does not, or the reverse?
3. **The three choices the body names beyond the issue's smallest change:** the run as a parameter, the marker run through `alertView` again, and terms refused with an error when a member ticker equals an issuer or identifier value. Is each needed, and does the third leave any golden or adversarial case unchecked that the old check covered?
4. **Every removed line.** The diff removes 14 lines (`git diff origin/main...HEAD | grep '^-[^-]'`). For each, what replaced it, and did any assertion get weaker beyond what line 231 asks? Hard rule 3: honesty tests are never weakened, skipped or deleted.
5. **F13.** Does the g05 case hold a final row with a non-null `payoutCents`, asserted present in both the engine's result and the view, so that it cannot pass vacuously? Are the three loops `CASES` feeds still right with the new case, and is the frozen kinds list's new eighth entry correct?
6. **What F13 still leaves uncovered.** See the PM's mutant PM-2 below, which survives: is it equivalent on every input the spec allows, or does AC8 still lack a case (a called row late in the schedule, say)? If the latter, is it a finding against the standards, and of what severity?
7. **Scope.** Only the one file changed, no product code, and no frozen value moved.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | One file changes; no dependency, lockfile, product code, fixture, schema, tool, workflow or doc changes | `git diff --name-only origin/main...HEAD`; the two `git diff --stat` commands in the body's Claims table |
| 2 | Both commits are Claude's | `git log --format='%h %an <%ae>' origin/main..HEAD` |
| 3 | The plugin's alert file passes, 60 tests | `cd packages/plugin-mln && pnpm exec vitest run --config vitest.config.mjs src/alerts.test.ts` |
| 4 | `pnpm verify` green on both Nodes, 12 steps; plugin-mln 267 → 269 → 272 tests, other packages unchanged (core 615, store 139, tooling 191) | `pnpm verify` under each Node |
| 5 | 13 of 13 mutants and planted faults killed: `f12-p1` to `f12-p3`, `f12-old`, `f12-t2` to `f12-t5`, `p25-25`, `f13-m2` to `f13-m4`, `f13-t1`; at `fa5d2a1` each of the four adapter mutants left the file green | the body's tables, each with its edit |
| 6 | The first new F12 test holds on all 26 golden runs that give alerts, with non-empty field counts (50 footers for `Information`, and so on) | the test "fixed copy that equals the issuer or an identifier is not a substitution: …" |
| 7 | No golden terms hold an identifier; one run holds its issuer in conflict | `grep -l identifiers fixtures/golden/*/terms.yaml`; `grep -n 'issuer in conflict' packages/plugin-mln/src/alerts.test.ts` |
| 8 | g05 on 2031-02-27: row 18 is `final`, `final-at-or-above-barrier`, 100000 cents | the g05 case |
| 9 | The 14 removed lines drop no assertion but the identifier check that F12 narrows | `git diff origin/main...HEAD \| grep '^-[^-]'` |
| 10 | CI: six check-runs green on each of the two commits | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |

### PM runs at `e3e86ed`

These runs were made in the PM's clone at `e3e86ed726b70d80a00fdbac5194ac89f881139c` on 2026-12-09, outside the app's command sandbox. `KEEL_DATA_DIR` was set by setup step 3's guard, with `set -a` off. The script is `~/code/keel-receipts/pr-84/pm-runs.sh` and its log is `pm-runs-e3e86ed.log` beside it. Neither is for the Pass 1 seat to open.

- **`pnpm verify`:** `pnpm install --frozen-lockfile && pnpm verify` exited 0 on Node v24.22.2 (started 16:42:25 EST) and then on v26.13.0 (16:43:01 EST), in the same clone.
  - All 12 steps were `ok` on both Nodes, with the same test counts: core 615 in 22 files, plugin-mln 272 in 13, store 139 in 13 and tooling 191 in 22.
  - After each run, `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`, and `ls -Aq "$KEEL_DATA_DIR" | wc -l` printed `0`.
- **Mutants:** three edits of the PM's own on Node 24.22.2, each exact and single-occurrence, with the file restored after each. The run was `pnpm exec vitest run --config vitest.config.mjs src/alerts.test.ts` in `packages/plugin-mln`, which unmutated gave `Tests 60 passed (60)`.
  - PM-1, in `packages/plugin-mln/src/alerts.ts`: `payoutCents: row.payoutCents,` to `payoutCents: row.kind === "final" ? 0 : row.payoutCents,`. Killed: exit 1, 1 failed, 59 passed.
  - PM-2, the same line: to `payoutCents: row.scheduleIndex !== null && row.scheduleIndex > 10 ? null : row.payoutCents,`. **Survived:** exit 0, 60 passed. The PM has not worked out whether it is equivalent; that is item 6.
  - PM-3, in `packages/core/src/alerts/evaluate.ts:438`: the issuer's value appended to every `notMeaning`, by ``text: ((m) => ({ ...m, notMeaning: `${m.notMeaning} ${String(run.terms.issuer?.value ?? "")}` }))(formatAlert(input)) });``. Killed: exit 1, 19 failed, 41 passed.

  Afterwards `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these checks itself:

- the per-class tripwire counts;
- the scan of the PR body with a planted control;
- the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-12-09, one line per paragraph. This copy is the archive.

````text
Seat: Pass 1 on BeniCheni/keel PR #86 (`s05/issue-84` into `main`), S05 follow-up: F12 and F13 (#84), in a fresh Codex session on GPT-6.2 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #86, stop and say so.
Pins: head `e3e86ed726b70d80a00fdbac5194ac89f881139c` (tree `e59f79378c038bc584b6dee084aaea4abc9c6a99`), base `main` at `c7780ef2494cf3caba7aead2dcf5ec7641f63c16`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/pr-84/pr-86-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md:33`) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr86-pass1`, then `git fetch origin pull/86/head:pr86` and `git switch pr86`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-84-build` (the builder's), `~/code/keel-86-preread` and `~/code/keel-pm84`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`, with `AGENTS.md` owning every rule it applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: the diff against issue #84 and `docs/specs/s05-alert-evaluator.md` as it stands on `main`, line 231 of the Text section above all, then AC8 and AC9, and #83's comments 7538511946 and 7539458911 for the findings' evidence. Work through the brief's seven "What to check" items and the skill's standing checks. Account for each of the 14 removed lines against hard rule 3. The demo-mode line is N/A while the README has no demo step and is never reported as green. Apply your own mutants and planted faults, the brief's item 6 survivor among them, and restore each; do not trust the PR body's tables.
Findings only: you commit and push nothing on #86, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and wait for `verify` to finish at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #86: set N=86, change the PR number in both GraphQL queries, check the head against `e3e86ed726b70d80a00fdbac5194ac89f881139c`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #86 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #86 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" and "Against the standards", each with severity, path and line, command and smallest change; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #86 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````
