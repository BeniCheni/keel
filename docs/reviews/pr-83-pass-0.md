# Pass 0 brief: PR #83 (S05: alert evaluator)

*Records copy, 2026-12-09: copied from the PM's receipts folder into #83's records PR. The receipt's SHA-256, taken before this note was added and before the substitution below, is `669c06e0…be0873` (`shasum -a 256 ~/code/keel-receipts/pr-83/pr-83-pass-0.md`). In this public copy, the sources a seat must keep out are shortened to "private sources" (1 place); it is otherwise unchanged, so its paths under `~/code/keel-receipts` are the PM's local paths at the time.*

Written by the PM on 2026-12-08 (America/New_York), from a fresh read of the PR at `1b409ff44741aae467ebfb2ecdcebf67ceb493a6` (tree `70a7ffd92e79c96f194fd1507d052298e6e940c1`). This brief is kept at `~/code/keel-receipts/pr-83/pr-83-pass-0.md` and is not pushed; it lands in #83's records PR. When it was written, PR #83 was a draft with no comment and no review (`gh pr view 83 --repo BeniCheni/keel --json isDraft,comments,reviews` gave `isDraft` true and both lists empty).

This PM session wrote S05's spec (PR #80), the build prompt and this brief, and no line of #83. It takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. The PR touches sensitive paths (Scope, below), so `AGENTS.md` pins GPT-6.2 Astra Extra High (the Pass 1 reviewer row, `AGENTS.md:22`). There is no fallback, and a prompt cannot loosen the pin. Findings only: the seat commits and pushes nothing, and does not re-run or cancel any CI job. It reports each finding with the command that shows it, and the PM routes each one that needs a change to the builder.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback (`AGENTS.md:23`), findings only. It adjudicates Pass 1, runs Pass M (below), and gives the cold read of every Claude commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.5 Extra High with no fallback, because the builder ran on Fable 5.2 (`AGENTS.md:25`). Beni merges, since the PR touches sensitive paths (`AGENTS.md`, Sensitive paths).

Review depth: Beni's ruling R1 of 2026-11-22 gives the full passes to a sensitive-path PR. R1 is not yet written into `AGENTS.md`, but on this PR the table and R1 agree.

## Scope

- Spec: `docs/specs/s05-alert-evaluator.md` on `main` at `dc9fbb5`, unchanged by the PR. Design brief: none (no UI).
- Requirement lines. These are Beni's rulings that bind this PR and that no tracked file holds, quoted word for word from the PM's record:
  - 2026-12-07, 12:35 EST, before the build: "None waiting (Recommended)" to whether a Fable cold review was waiting in keel, Kickoff or elenchus; and "Fable now" to which model the build should use. The second answer was Beni's own; the card's options were "Fable after 4 PM" and "Opus now".
  - 2026-12-07, 13:12 EST, the builder's scope question, "May the S05 PR update those four files …?": "Yes, widen (Recommended)". The four files are:
    - `tools/acceptance/test/core-entry.test.mjs`
    - `packages/core/src/index.test.ts`
    - `packages/plugin-mln/src/payoff.entry.test.ts`
    - `apps/ios/Keel/Resources/core.js`, rebuilt by `pnpm --filter @keel/ios-bundle build`

    The spec's Scope and AC11 named none of these four export pins. That is the PM's miss, not the builder's.
  - 2026-12-07, by 20:22 EST: "Yes, all fourteen (Recommended)" to "Accept all fourteen as built?". The fourteen are the builder's readings where the spec is silent, as the PR body's table numbers them 1 to 14.
  - 2026-12-08, to the builder's question whether to post its mutation harness and mutant definitions as a PR comment: "No, body is enough". The harness is a builder's receipt and is not in the PR. Pass 1 applies its own mutants.
- Builder: Claude Code, Fable 5.2 High, in a fresh session that is not the PM's. The app reports that session as `claude-fable-5-2` at effort `high`, and the PR body's seat line says the same.
- Pre-read: a fresh Claude session on Opus 5.5 Extra High read the build at `1b409ff` before this brief (`AGENTS.md:21`, `:36`). Its findings went only to the builder, and none is in this brief. The head has not moved since it ran.
- Sensitive paths touched: `packages/core/**`, `packages/plugin-mln/**` and `apps/ios/**` (`git diff --name-only origin/main...HEAD -- packages/core packages/plugin-mln apps | wc -l` prints `17`). The eighteenth file is `tools/acceptance/test/core-entry.test.mjs`, which is under `tools/` but not on a sensitive path.
- Release: no.
- New dependencies: none. `git diff --name-only origin/main...HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml | wc -l` prints `0`.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M applies: the PR adds to `packages/plugin-mln`, the payoff engine package (`src/alerts.ts`, its test, one export line in `src/index.ts`, and `src/payoff.entry.test.ts`). `git diff --stat origin/main...HEAD -- packages/plugin-mln/src/payoff.ts tools/reference fixtures/golden` prints nothing, so the expectation is no change in payouts, but Pass 2 runs Pass M and does not assume it.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`: the README has no demo step yet (idea 50), as `docs/reviews/pr-71-pass-2.5.md:66` records. The PR body's "Demo-mode check" section says the same. A review that reports demo mode as a passing check is wrong.
- Diff: 18 files, 7825 insertions, 46 deletions (`git diff --shortstat origin/main...HEAD`).
- Base: `dc9fbb5a6d02bbf4d86f893f0319d977acfb054b`, the PR #82 squash, which is also `origin/main` (`git merge-base origin/main HEAD`; `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main`).
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never from `actions/runs?head_sha=`.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `01fe4bb` feat(core): trading-day count and window for alerts (S05, AC2) | Claude | Codex, Pass 1 |
| `f197182` feat(core): alert types and the one text formatter (S05, AC6) | Claude | Codex, Pass 1 |
| `309d2e6` feat(core): alert evaluator, with A1's bands and sequences (S05, AC1, AC3) | Claude | Codex, Pass 1 |
| `595a35b` test(core): sequence S2, the reminders, results and calls (S05, AC4) | Claude | Codex, Pass 1 |
| `a96c270` test(core): A8, A9 and A10, each run with its prior state (S05, AC5) | Claude | Codex, Pass 1 |
| `dbf4216` test(core): invalid input is refused whole (S05, AC7) | Claude | Codex, Pass 1 |
| `0a7f4fe` feat(plugin-mln): alertView, and the alert exports (S05, AC8, AC5) | Claude | Codex, Pass 1 |
| `f688f08` test(core): honesty tests for the alerts (S05, AC9) | Claude | Codex, Pass 1 |
| `1b409ff` test(core): purity of the alert sources (S05, AC10) | Claude | Codex, Pass 1 |

The builder commits every fix after Pass 1, and Codex's Pass 2 gives each fix its cold read. At most two rounds of rework follow Pass 1 (`AGENTS.md`, Rounds).

## Fast-track

Not allowed. The PR touches sensitive paths, and the diff is code and tests.

## What to check, beyond the skill's standing checks

Each item is a question, not a finding.

1. **The spec, exactly.**
   - Do the frozen values hold as written? Re-derive them yourself with core's `nyseRulesCalendar()` and exact fractions before you compare them with the tests' literals.
   - Does any test assert less than its acceptance criterion: a subset where the spec says deep-equal, a count where it says text, or one barrier where it says all three?
   - AC8 names five golden cases, and the PR body says it tests seven. Are the spec's five all there, each with every field?
2. **The four widened files.** Beni's "Yes, widen" covers these four files and nothing else in them:
   - Does each test file gain exactly the new public names, no more and no fewer?
   - Is `apps/ios/Keel/Resources/core.js` equal to a fresh `pnpm --filter @keel/ios-bundle build`, with no hand edit?
   - Does anything else under `apps/**`, `tools/**`, `schemas/**`, `fixtures/**` or `packages/store/**` change? AC11 now prints exactly two paths, by that ruling.
3. **The fourteen readings.** Beni accepted all fourteen as built, so they bind this PR. A finding that a reading is the wrong choice is a question for Beni, not rework. These are findings in the ordinary way:
   - the build does not do what a reading says;
   - a reading changes a frozen value;
   - a reading contradicts a Decision.

   Test the PR body's line "No Decision of the spec (1 to 19) is read differently" in particular against these Decisions:
   - Decision 10 (the cap inputs) and Decision 15 (a call or maturity ends the forward rules), against readings 4 and 5;
   - Decision 16 (keys and tokens), against reading 7;
   - Decisions 16 and 19, against readings 8 to 11 (the state's shape).

   Three readings need a closer look:
   - Reading 9 lets a date inside an `a3` or `a8.missing` key lie after `prior.asOf`. Can a prior state built that way suppress a firing the frozen values require, or one the spec owes?
   - Reading 12 throws an `Error` on a view that breaks its own type. Can any input S03 actually returns reach that throw?
   - Reading 14 does its arithmetic on decimal digit strings. Does it agree with exact integer arithmetic at the extremes, such as very long numerators, a denominator of 1, and values on a line? Does any path fall back to `Number` arithmetic on a ratio?
4. **Purity and the boundary.**
   - Do the new core files use no clock, randomness, console, locale or I/O?
   - Do they import only relative files inside `packages/core/src`?
   - Does `packages/plugin-mln/src/alerts.ts` import only `@keel/core` and relative files?
   - Can a forbidden form get past `alerts.purity.test.ts`'s checker in a way a builder could write by accident? Under Severity, a boundary test that cannot fail is High.
5. **Copy and privacy in text.**
   - Can any firing's text carry should, buy, sell or hold as a word, a `$` outside `detail`, a run of nine digits, or a ticker that fails the safe-ticker test?
   - Can an identifier or the issuer reach the text?
   - Do keys, threads and the state name members only by token, outside `members`?
6. **Honesty tests that can fail.** The PR body lists 19 honesty tests and 33 planted faults, two of which edit the honesty file's own parser. Re-plant a sample at the head, including one of the two self-edits, and report any test that stays green.
7. **Mutants.** The PR body lists 168 mutants, all killed, 62 of them the spec's required ones (★). The builder's harness is not in the PR, so apply your own edits. Re-run a sample at the head that includes:
   - every boundary of the Mutation floor: `b`, `5b/4`, `11b/10`, the three exits, no-repeat, `inWindow`'s `≤ 5` and its `date ≤ asOf`, A8's `> 3`, and A10's `60`;
   - at least one mutant in `packages/plugin-mln/src/alerts.ts`.

   Report any survivor, and any required mutant that the table maps to a test that would not fail on it.
8. **State round trip and order.**
   - Does a second run with the first run's state always give no firing and the same state?
   - Does shuffling closes, conflict candidates or members' order (with the same first-listed tokens) change nothing it should not?
   - Is the result's order as the spec gives it?
9. **Data folder safety.**
   - Does any test or tool read `KEEL_DATA_DIR` or open a store?
   - Is every input synthetic or golden?
   - Is there a network or file-system call anywhere in the new code or tests?
10. **The PR body.**
    - Does every figure carry its command, and does every row name its head?
    - Is anything claimed as run that could not have been run? For example, "the same six are green on each of the eight commits before it": check each commit's check-runs.

Out of scope: S06 (the check command, delivery, channels, quiet hours, the digest and the budget meter), A4's second half, and A10 across documents (the spec's Non-goals and Decision 5). List any such finding in your comment, and the PM carries it. The PM's miss of the four export pins in the spec is also out of scope here: the ruling covers it, and any spec correction goes in a later PR.

## Sealed appendix: builder claims to verify independently

Do your own read before opening this. Everything here is a claim, not a fact. Re-derive each one, and report any that does not reproduce.

### Claims, from the PR body at `1b409ff`

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | Core alerts: 368 tests in 6 files, all pass; plugin alerts: 38 tests, all pass | `pnpm exec vitest run --config vitest.config.mjs src/alerts --reporter=json` in `packages/core`; the same with `src/alerts.test.ts` in `packages/plugin-mln` |
| 2 | AC1 to AC10 pass, each by the tests the PR body names | the same, per file |
| 3 | AC7: 71 tests in "AC7: invalid input", with a `state-invalid` case for each shape rule | the same, `src/alerts/evaluate.test.ts` |
| 4 | AC10: 71 purity tests; `payoff.purity.test.ts` fails on an `alerts.ts` import that is neither `@keel/core` nor relative (`ac10-04`) | the same, `src/alerts/alerts.purity.test.ts`; `src/payoff.purity.test.ts` in `packages/plugin-mln` |
| 5 | AC11: two paths print (`core.js`, `core-entry.test.mjs`), and no `package.json`, lockfile or workspace file changes | `git diff --stat origin/main...HEAD -- packages/store apps schemas tools fixtures`; `git diff --name-only origin/main...HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml \| wc -l` |
| 6 | AC12: `pnpm verify` exits 0 on Node 24.22.2 and 26.13.0, all 12 steps `ok`; core 546 tests in 22 files, plugin-mln 250 in 13, store 139 in 13, tooling 191 in 22; afterwards `git status` prints nothing and `KEEL_DATA_DIR` holds 0 entries | `pnpm install --frozen-lockfile && pnpm verify`, each with a fresh empty `KEEL_DATA_DIR` |
| 7 | The committed `core.js` equals a fresh build | `node tools/verify/one.mjs determinism` |
| 8 | PR #80's five scripts run unchanged against the build, exit 0 on both Nodes, with 114, 41, 10, 5 and 5 lines, the same across Nodes | `node <script>.mts <clone>`, then `cmp` |
| 9 | 19 honesty tests, each failed by a planted fault; 33 distinct faults | the PR body's honesty table |
| 10 | 168 mutants, 168 killed; 62 required (★); by criterion AC1 12, AC2 9, AC3 19, AC4 20, AC5 51, AC6 17, AC7 15, AC8 9, AC9 11, AC10 5 | the PR body's mutation table |
| 11 | CI: six check-runs green at the head, and the same six green on each of the eight commits before it | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |
| 12 | No Decision of the spec (1 to 19) is read differently | the PR body's "Decisions the build reads differently" |

### PM runs at `1b409ff`

These runs were made in a fresh clone at `1b409ff44741aae467ebfb2ecdcebf67ceb493a6` on 2026-12-08, outside the app's command sandbox. `KEEL_DATA_DIR` was set by setup step 3's guard, with `set -a` off. The script is `~/code/keel-receipts/pr-83/pm-runs.sh` and its log is `pm-runs-1b409ff.log` beside it. Neither is for the Pass 1 seat to open.

- **`pnpm verify`:** `pnpm install --frozen-lockfile && pnpm verify` exited 0 on Node v24.22.2 (started 12:29:37 EST) and then on v26.13.0 (12:30:11 EST), in the same clone. The second install ran over the first one's `node_modules`.
  - All 12 steps were `ok` on both Nodes, with the same test counts: core 546 in 22 files, plugin-mln 250 in 13, store 139 in 13 and tooling 191 in 22.
  - After each run, `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`, and `ls -Aq "$KEEL_DATA_DIR" | wc -l` printed `0`.
- **Mutants:** the PM made three edits of its own on Node 24.22.2, each exact and single-occurrence, and restored the file after each:
  - PM-1: `<` in place of `<=` at the Elevated line, `11b/10`, in `rawBand`.
  - PM-2: `age <= 4` in place of `age <= 3` in A8's stale check.
  - PM-3: `count < 5` in place of `count <= 5` in `inWindow`.

  The run was `pnpm exec vitest run --config vitest.config.mjs src/alerts` in `packages/core`. It exited 1 on each mutant, so all three were killed. Afterwards `git status --porcelain --untracked-files=all | grep -v node_modules | wc -l` printed `0`.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these checks itself:

- the per-class tripwire counts;
- the scan of the PR body with a planted control;
- the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-12-08, one line per paragraph. This copy is the archive.

````text
Seat: Pass 1 on BeniCheni/keel PR #83 (`s05/alert-evaluator` into `main`), S05: alert evaluator, in a fresh Codex session on GPT-6.2 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #83, stop and say so.
Pins: head `1b409ff44741aae467ebfb2ecdcebf67ceb493a6` (tree `70a7ffd92e79c96f194fd1507d052298e6e940c1`), base `main` at `dc9fbb5a6d02bbf4d86f893f0319d977acfb054b`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/alert-evaluator` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/pr-83/pr-83-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md:33`) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr83-pass1`, then `git fetch origin pull/83/head:pr83` and `git switch pr83`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-s05-build` (the builder's), `~/code/keel-s05-preread` and `~/code/keel-pr83-pm`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`, with `AGENTS.md` owning every rule it applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, private sources.
What to read: the diff against `docs/specs/s05-alert-evaluator.md` as it stands on `main`, with the spec's frozen values re-derived yourself from core's `nyseRulesCalendar()` and exact fractions before you compare them with any test literal or the PR body. Work through the brief's ten "What to check" items and the skill's standing checks. Three of them carry Beni's rulings of 2026-12-07, quoted in the brief's Scope: the four widened files ("Yes, widen"), the fourteen readings ("Yes, all fourteen"), and the demo-mode line, which is N/A while the README has no demo step and is never reported as green. A finding that one of the fourteen readings is the wrong choice is a question for Beni; a finding that the build does not do what a reading says, or that a reading changes a frozen value or contradicts a Decision, is an ordinary finding. The builder's mutation harness is not in the PR, by Beni's ruling: apply your own mutants, the brief's item 7 sample included, and restore each.
Findings only: you commit and push nothing on #83, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and wait for `verify` to finish at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #83: set N=83, change the PR number in both GraphQL queries, check the head against `1b409ff44741aae467ebfb2ecdcebf67ceb493a6`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #83 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #83 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings split "Against the spec" first and "Against the standards" second under one continuous numbering; the checks as run; "Killed as unreproducible" for any sealed claim that did not reproduce; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #83 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, and each finding's number, group and severity, then stop.
````
