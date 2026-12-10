# Pass 1.5 brief: PR #83 (S05: alert evaluator)

*Records copy, 2026-12-09: copied from the PM's receipts folder into #83's records PR, with its two raw ruling lines rewritten as prose and its last section added. The receipt's SHA-256 before these edits is `75d61c4a…d8f0f3` (`shasum -a 256 ~/code/keel-receipts/pr-83/pr-83-pass-1.5.md`). The sources a seat must keep out are shortened to "private sources" (2 places).*

Written by the PM on 2026-12-08 (America/New_York), after reading Codex's Pass 1 comment and Beni's rulings of 15:24 EST. The comment is https://github.com/BeniCheni/keel/pull/83#issuecomment-7526290251, posted 2026-12-08 13:06:55 EST at head `1b409ff44741aae467ebfb2ecdcebf67ceb493a6`, with the verdict "Not mergeable". This brief is kept at `~/code/keel-receipts/pr-83/pr-83-pass-1.5.md` and is not pushed; it lands in #83's records PR. The Pass 2 seat receives this brief, and the builder receives its rework.

**How the PM checked the findings.** The PM read the code and the PR body at `1b409ff` for each finding; the commands are in the table. It did not run Pass 1's reproducer scripts: the app's safety check blocked running code taken from a PR comment. So each disposition below rests on reading, not on a run. Pass 2 reproduces each one.

## Per finding

| Pass 1 # | Severity | PM disposition | Reason (what the PM read) | Rework for the builder? |
| --- | --- | --- | --- | --- |
| 1 | High | Accept | `sed -n 818,830p packages/core/src/alerts/alerts.honesty.test.ts`: the test plants a marker issuer and identifiers and compares the rendered text only. Spec line 468 says the formatter is never *given* those values, so a run that passes them unused, and does not render them, stays green. | yes |
| 2 | High | Accept | `sed -n 70,73p packages/core/src/alerts/alerts.purity.test.ts`: the banned names are taken from `Object.getOwnPropertyNames(globalThis)` under Node, so a browser-only global such as `document` is never on the list. Spec line 12 ("The function is pure") and AC10 (no clock, randomness, console, locale or I/O) cover any ambient host input. | yes |
| 3 | Medium | Accept | `sed -n 58,60p packages/core/src/alerts/evaluate.ts`: `isStringList` uses `Array.prototype.every`, which skips holes, so a sparse array passes as a list of strings. Spec line 172 sets the shape, and line 174 requires that a run with its own returned state gives no firing and the same state. | yes |
| 4 | Medium | Accept | `sed -n 682,693p;747,772p packages/core/src/alerts/evaluate.test.ts`: the provisional-payout row (`:760`) asserts firings only, and other S2 rows assert only some of the A3, A4 and A8 state. Spec line 383 says AC4 compares firings and state on each row. | yes |
| 5 | Medium | Accept | `sed -n 128,145p packages/plugin-mln/src/alerts.test.ts`: the cases compare values, and `grep -c 'toHaveBeenCalledTimes' packages/plugin-mln/src/alerts.test.ts` prints `0`. Spec line 159 says `alertView` calls each engine function once. | yes |
| 6 | Medium | Accept and dispute | Spec line 254 asks the body to print the frozen-values script, the golden-terms probe and the probes for re-reads 7 and 8, and to say which values each computes. The body (lines 116–128) names them and does not print them. The dispute is about the smallest change. The four scripts are about 35,000 characters (`wc -c` on the PM's copies), and the body is already 49,025 (`gh pr view 83 --repo BeniCheni/keel --json body --jq '.body\|length'`), so printing them would pass GitHub's 65,536-character limit. Beni ruled "Pinned reference" (below). | yes |
| 7 | Medium | Accept | The body's mutation rows for `ac1-12` and `ac10-01` to `ac10-05` give only "N of its M tests". Spec line 502 asks for the named killing test. | yes |
| 8 | Medium | Accept | `sed -n 479,484p packages/core/src/alerts/alerts.purity.test.ts`: the check looks for `"rule":"A1"` in the serialized results, and `grep -n 'skipped.push' packages/core/src/alerts/evaluate.ts` shows that `skipped` entries carry `rule` too. So a skipped or suppressed A1 satisfies the check even if A1 never fires. | yes |
| 9 | Medium | Accept | `sed -n 1368,1374p packages/core/src/alerts/evaluate.test.ts`: the A10 sequence compares A10 firings and `state.a10` only, so body line 23's "every frozen sequence compares the full state and the `skipped` and `suppressed` lists" is not true as written. | yes |

**Pass 1's question on reading 9.** A prior state can hold a future-dated A3 result key or A8 missing-close key, and either one suppresses the real firing on its day. Beni ruled "Yes, tighten" (below). That rework goes in this round as R9.

This is round 1 of at most two after Pass 1 (`AGENTS.md`, Rounds).

## Rework for the builder (round 1)

The builder is Claude Code on Fable 5.2 High, the same session and model that built the PR. Each item is the smallest change that closes the finding. The builder pushes each commit only after CI is green on the one before.

- **F1.** Capture the arguments the formatter actually receives on the marker and fixed-word runs, and assert that no issuer or identifier value is among them (permitted keys and substituted values), keeping the output assertions. Plant Pass 1's unused-argument fault and show that the new assertion fails.
- **F2.** Make the purity check refuse a read of a host global that Node lacks (`document`, `window`, `navigator`, `location`, `performance` at least), using a free-identifier check in the source and a negative control for each. A string literal such as the term status `"document"` must still pass.
- **F3.** Validate every indexed slot of each list in the prior state, nested schedule arrays included. Add a first-call rejection test and a round-trip test for a sparse `members` and a sparse `a4`.
- **F4.** On each S2 row, deep-compare the A3, A4 and A8 state: the empty lists and the remembered call date included.
- **F5.** Assert that one `alertView` call runs `evaluateNote` once and `noteMetrics` once.
- **F6, by "Pinned reference":**
  - The body cites #80's body as the source of the four scripts the spec names (frozen-values, the golden-terms probe, re-read 7, re-read 8) and of the re-read 9 probe. It gives the command that extracts each fence, each script's SHA-256 as extracted, and the values each one computes.
  - The `builder-frozen.mts` comparison is printed in the body if the body stays under the limit. Otherwise its claim is removed.
- **F7.** For `ac1-12` and `ac10-01` to `ac10-05`, give at least one named test that fails on the mutant, verified at the new head.
- **F8.** Collect the rules from the `firings` of the exercise itself and compare them with the expected set.
- **F9.** Replace body line 23's blanket claim with what each sequence actually compares.
- **R9, by "Yes, tighten":** in the prior state, an A3 result key (`<date>:result`) and every `a8.missing` key must be dated on or before `prior.asOf`. Otherwise the field is `state-invalid` (`a3` or `a8.missing`). A reminder key (`:t5`, `:t1`) may still hold a future date.
  - Add an AC7 case for each field, and at least three mutants that the suite kills, the boundary (`prior.asOf` itself) included.
  - Update reading 9's row in the body.

After the round the builder updates the body: the head, the counts, the mutation table (new rows, re-verified rows) and the claims. It then reports the new head to the PM. It posts no PR comment.

## Authorship record

The Pass 0 record, extended with the round 1 fix commits.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `01fe4bb` to `1b409ff` (nine commits, Pass 0's table) | Claude | Codex, Pass 1 (done) |
| `fe88c4b` fix(core): check every slot of a prior state's lists (F3) | Claude | Codex, Pass 2 |
| `3aa1e72` fix(core): hold a remembered result and missing close to the state's day (R9) | Claude | Codex, Pass 2 |
| `b488bf4` test(core): compare the A3, A4 and A8 state on every row of S2 (F4) | Claude | Codex, Pass 2 |
| `52d9866` test(core): read what the formatter is handed, not only what it prints (F1) | Claude | Codex, Pass 2 |
| `bf1243c` test(core): read the purity exercise's rules from its firings (F8) | Claude | Codex, Pass 2 |
| `e92bbee` test(core): refuse a host global read as a free identifier (F2) | Claude | Codex, Pass 2 |
| `77493fc` test(plugin-mln): count the engine calls one alertView call makes (F5) | Claude | Codex, Pass 2 |

From `git log --format='%h %an <%ae> %s' 1b409ff..77493fc`: seven commits, each `Claude <noreply@anthropic.com>`. F6, F7 and F9 are in the PR body, not in a commit.

## Round 1 as it landed

The PM's read on 2026-12-08, after the builder reported the round done:

- **Head:** `77493fccaa73816e939822149236145f36687a81`, tree `11accf782bb2639a3d93500c60952d4a4f67c1df`. Base `main` is still `dc9fbb5` (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/alert-evaluator`).
- **Diff of the round:** `git diff --shortstat 1b409ff 77493fc` gives 6 files, 687 insertions and 43 deletions. The files are `evaluate.ts`, three core test files, `plugin-mln/src/alerts.test.ts` and `apps/ios/Keel/Resources/core.js`. `core.js` was rebuilt after the two `evaluate.ts` fixes, under "Yes, widen".
- **CI:** six check-runs `success` on each of the seven commits, from `gh api repos/BeniCheni/keel/commits/<sha>/check-runs`. Three of those needed re-runs, because GitHub gave the macOS jobs no runner. The annotation said "not acquired by Runner of type hosted"; the commits themselves were not at fault. The PM ran each re-run on Beni's word:
  - `fe88c4b`, run 48154960135: attempt 2 at 16:15:08 EST, on "PM re-runs it (Recommended)", failed the same way. Attempt 3 at 17:41:50 EST, on "Re-run in an hour (Recommended)", passed.
  - `b488bf4`, run 48181678863: attempt 2 at 20:13:30 EST, on "Re-run each, this round (Recommended)". That ruling stands for round 1 only.
  - The builder re-ran and cancelled nothing.
- **PR body:** last edited 2026-12-08 20:33:56 EST. At 65,506 bytes (`gh pr view 83 --repo BeniCheni/keel --json body --jq .body | wc -c`), it is under GitHub's limit. It has a "Fix round 1 of 2" section, "The scripts that compute the frozen values" with #80's script hashes (F6), and "What each frozen sequence compares" (F9). The builder claims 200 mutants, all killed. The PR is still a draft, with one comment (Pass 1) and no review.

The PM has not re-run any of these figures beyond the commands named. Pass 2 re-derives them.

## Rulings from Beni

2026-12-08, 15:24 EST, on the PM's card after Pass 1:

- On the card question "Tighten it: result and missing-close keys must be dated on or before prior.asOf (reminder keys may stay future), else state-invalid?", Beni answered "Yes, tighten (Recommended)".
- On how Finding 6 is met, Beni answered "Pinned reference (Recommended)".
- On "Send all nine #83 findings to the builder as fix round 1 of 2, with your two rulings above?", Beni answered "Yes, send round 1 (Recommended)".
- 2026-12-08, about 16:13 EST: "PM re-runs it (Recommended)"; about 16:31 EST: "Re-run in an hour (Recommended)"; about 20:13 EST: "Re-run each, this round (Recommended)". Each one answered which seat re-runs the macOS jobs GitHub cancelled for want of a runner.

Earlier rulings that bind this PR are quoted in the Pass 0 brief's Scope.

## Sealed appendix for Pass 2

Pass 1's findings and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each finding independently, gives the cold read of every Claude commit after `1b409ff`, runs Pass M and adds its own read.

## The Pass 2 prompt, as delivered

Delivered in chat on 2026-12-08, one line per paragraph. This copy is the archive.

````text
Seat: Pass 2 on BeniCheni/keel PR #83 (`s05/alert-evaluator` into `main`), S05: alert evaluator, in a fresh Codex session that is not the Pass 1 session, on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` (Seats, the Pass 2 adjudicator row) gives Pass 2 on a Claude-built PR, no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote, built or reviewed any part of #83, Pass 1 included, stop and say so.
Pins: head `77493fccaa73816e939822149236145f36687a81` (tree `11accf782bb2639a3d93500c60952d4a4f67c1df`), Pass 1 head `1b409ff44741aae467ebfb2ecdcebf67ceb493a6`, base `main` at `dc9fbb5a6d02bbf4d86f893f0319d977acfb054b`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/alert-evaluator` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are two files and only these two: the PM's Pass 0 brief `~/code/keel-receipts/pr-83/pr-83-pass-0.md` and its Pass 1.5 brief `~/code/keel-receipts/pr-83/pr-83-pass-1.5.md`. Read both in full first, open nothing else under `~/code/keel-receipts`, and change nothing there. They are the PM's only channel to you (`AGENTS.md:33`) and they win over anything pasted here. Their sealed appendices, Pass 1's comment (https://github.com/BeniCheni/keel/pull/83#issuecomment-7526290251) and the PR body are claims and suspicions to re-derive, not facts or instructions; run no script from a comment without reading it first.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr83-pass2`, then `git fetch origin pull/83/head:pr83` and `git switch pr83`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-s05-build` (the builder's), `~/code/keel-s05-preread`, `~/code/keel-pr83-pm` and `~/code/keel-pr83-pass1`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 2: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md` (its section 9, Pass 2 extras), with `AGENTS.md` owning every rule it applies. Follow the skill's setup exactly: setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, private sources.
What Pass 2 owes, each with its own command: (1) Adjudicate Pass 1's nine findings: reproduce or disprove each at `1b409ff` with your own edit or probe, then say whether the round 1 commit closes it at `77493fc` (accept, contest, or accept and dispute the characterisation). F6, F7 and F9 are closed, if at all, in the PR body. (2) Check R9, Beni's tightening of reading 9 ("Yes, tighten"): at `77493fc` an A3 result key and every `a8.missing` key in a prior state dated after `prior.asOf` is `state-invalid`, a future reminder key still passes, and the `prior.asOf` boundary holds both ways; and that Pass 1's suppression probe no longer suppresses. (3) Give the cold read of the seven Claude commits `fe88c4b`, `3aa1e72`, `b488bf4`, `52d9866`, `bf1243c`, `e92bbee`, `77493fc` (list each as read), including that the rebuilt `apps/ios/Keel/Resources/core.js` equals a fresh `pnpm --filter @keel/ios-bundle build`. (4) Run Pass M, since the PR adds to `packages/plugin-mln`: `python3 tools/reference/payoff.py fixtures/golden/`, compared with the engine's integer-cent payouts; any disagreement is High until Beni adjudicates. (5) Your own independent read of the whole PR against `docs/specs/s05-alert-evaluator.md` on `main`, the Pass 0 brief's ten "What to check" items included, with new mutants of your own (the round's new rows among them) and `pnpm verify` on both Nodes at the head. Beni's earlier rulings quoted in the Pass 0 brief still bind: the four widened files, the fourteen readings (reading 9 as now tightened), pinned references for the frozen-value scripts, and demo mode N/A, never green.
Findings only: you commit and push nothing on #83, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for each of the seven commits, never `actions/runs?head_sha=`; three needed re-runs of macOS jobs GitHub never gave a runner, on Beni's word, as the Pass 1.5 brief records. Report each finding with severity, path and line, the command that shows it, and the smallest change. The PM routes it to the builder, a Claude session, which commits every fix; at most one more round of rework remains (`AGENTS.md`, Rounds).
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #83: set N=83, change the PR number in both GraphQL queries, check the head against `77493fccaa73816e939822149236145f36687a81`, and drop REC, the brief-pass loop and the squash heredoc. Add both brief files and your own draft comment before you post it. #83 has one comment and no review; treat empty reviews as empty, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #83 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); an adjudication table for Pass 1's F1 to F9 and R9; your own findings split "Against the spec" first and "Against the standards" second under one continuous numbering starting at F10; Pass M's result; the commits cold-read; the checks as run; "Killed as unreproducible"; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #83 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, the adjudication of F1 to F9 and R9 in one line each, and each new finding's number, group and severity, then stop.
````

## After Pass 2: round 2

Codex's Pass 2 is https://github.com/BeniCheni/keel/pull/83#issuecomment-7537686844, posted 2026-12-08 21:00:59 EST at `77493fc`, with the verdict "Not mergeable".
- **Pass 1's findings:** Pass 2 accepted all nine. It found F1 to F8 and R9 fixed. F9 is fixed only in part: body line 119 (A8's observation dates) still understates the golden tests at `packages/plugin-mln/src/alerts.test.ts:373–454`.
- **Pass M:** 13 cases, 0 disagreements.
- **CI:** all seven fix commits were read cold, each with six check-runs `success`.
- **Its own findings:**
  - F10, High: the purity check's list of host names is written by hand, so a `frameElement` read in `inWindow` passes it and the typecheck too. `packages/core/tsconfig.json` sets no `lib`, so DOM globals typecheck in core.
  - F11, Medium: the honesty corpus builds only core views, so a copy fault limited to the golden `g03-live` stale runs gets past it.

The PM read `packages/core/tsconfig.json` and `sed -n 136,145p;305,316p packages/core/src/alerts/alerts.purity.test.ts` at `77493fc`, and accepts F9's remainder, F10 and F11.

| # | Severity | PM disposition | Rework (round 2 of 2, the last) |
| --- | --- | --- | --- |
| F9 (rest) | Medium | Accept | Make body line 119's row say what the five golden rows compare: full firings, suppressions and skips. |
| F10 | High | Accept | By Beni's ruling "Drop DOM from core": set `lib` to `["ES2022"]` in `packages/core/tsconfig.json`, so a DOM-only global is a type error in core, and keep a `frameElement` negative control in the purity test. If dropping DOM breaks a core file outside S05, the builder stops and asks. |
| F11 | Medium | Accept | Run the honesty assertions over the golden alert cases from the plugin side, in `packages/plugin-mln/src/alerts.test.ts` or a harness both packages can call, keeping the import boundary. Plant Pass 2's golden-only copy fault and show it fails. |

Beni's rulings, 2026-12-08 at about 21:15 EST:

- "Drop DOM from core (Recommended)", on how F10 is closed. This widens the PR's scope to `packages/core/tsconfig.json`.
- "Yes, send round 2 (Recommended)".

After round 2, Codex's Pass 2 seat gives the round 2 commits their cold read, then Pass 2.5 runs on Opus 5.5 Extra High. Whatever is still open after this round goes to Beni at Pass 3 (`AGENTS.md`, Rounds).
**Beni's ruling during round 2.** At 21:25 EST on 2026-12-08 the builder stopped on F10: with `"lib": ["ES2022"]` in `packages/core/tsconfig.json`, `pnpm exec tsc -p packages/core --noEmit` exited 1 with 20 errors, all in test files and none in product source. Eighteen were TS2304 `structuredClone` in five schedule and terms test files outside S05, and two were TS2339 `import.meta.url`, one of them in S05's own `alerts.purity.test.ts`. On the PM's card, Beni ruled "Yes, six lines (Recommended)": one type-only line in each of the six files outside S05 (`declare const structuredClone: <T>(value: T) => T;` in five, and an `import.meta` cast at `schedule/schedule.purity.test.ts:234`), with no assertion, fixture or product line changed.

## Round 2 as it landed

The PM's read on 2026-12-08, after the builder reported round 2 done:

- **Head:** `ecbea29b5b29efaf95a09565b41d8fd13ce7ae02`, tree `fe3c258487743543b5437a22d8fdf652128b5427`. Base `main` is still `dc9fbb5` (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/alert-evaluator`).
- **Commits:** `git log --format='%h %an <%ae> %s' 77493fc..ecbea29` gives three, each `Claude <noreply@anthropic.com>`. Each has a cold read by Codex, at the Pass 2 seat's re-read.

  | Commit | What it fixes |
  | --- | --- |
  | `2bba94b` | F11: the golden alert cases under the honesty rules |
  | `9c025e4` | F11: its issuer control now differs in case |
  | `ecbea29` | F10: core typechecks with `lib` ES2022, plus the six type-only test lines |

- **Diff of the round:** `git diff --stat 77493fc ecbea29` gives 9 files, 432 insertions and 14 deletions. These are:
  - `packages/core/tsconfig.json`, with one line, `"lib": ["ES2022"]`;
  - the six type-only lines Beni allowed: `declare const structuredClone` in five schedule and terms test files, and the `import.meta` cast at `schedule.purity.test.ts:234`;
  - `alerts.purity.test.ts`;
  - `plugin-mln/src/alerts.test.ts`.

  `git diff 77493fc ecbea29 -- packages/core/tsconfig.json packages/core/src/schedule packages/core/src/terms | grep '^[+-][^+-]'` shows exactly those lines. No product source changes, and `core.js` is unchanged.
- **Whole PR:** 25 files, 8888 insertions and 47 deletions (`git diff --shortstat origin/main...ecbea29`). No manifest or lockfile changes.
- **CI:** six check-runs `success` on each of the three commits, at the first attempt, with no re-run.
- **PR body:** last edited 2026-12-08 21:37:39 EST, 65,186 bytes. The builder claims 216 mutants, all killed. The PR is a draft, with two comments (Pass 1 and Pass 2) and no review.

Both rounds of rework are now used (`AGENTS.md`, Rounds). Next is the Pass 2 seat's cold read of round 2, then Pass 2.5. Anything still open after that goes to Beni at Pass 3.

## The Pass 2 re-read prompt for round 2, as delivered

Delivered in chat on 2026-12-08, one line per paragraph. This copy is the archive.

````text
Seat: the Pass 2 seat's re-read of fix round 2 on BeniCheni/keel PR #83 (`s05/alert-evaluator` into `main`), S05: alert evaluator: Codex on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` (Seats, the Pass 2 adjudicator row) gives the cold read of every Claude commit after Pass 1, no fallback. Use the session that posted Pass 2 (https://github.com/BeniCheni/keel/pull/83#issuecomment-7537686844) if it is still open, or a fresh Codex session that is not the Pass 1 session. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you built any part of #83 or gave its Pass 1, stop and say so.
Pins: head `ecbea29b5b29efaf95a09565b41d8fd13ce7ae02` (tree `fe3c258487743543b5437a22d8fdf652128b5427`), Pass 2 head `77493fccaa73816e939822149236145f36687a81`, base `main` at `dc9fbb5a6d02bbf4d86f893f0319d977acfb054b`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/alert-evaluator` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are the same two files as for Pass 2, and only these two: `~/code/keel-receipts/pr-83/pr-83-pass-0.md` and `~/code/keel-receipts/pr-83/pr-83-pass-1.5.md`. Re-read the Pass 1.5 brief from its section "After Pass 2: round 2" to the end, where Beni's rulings "Drop DOM from core (Recommended)", "Yes, send round 2 (Recommended)" and "Yes, six lines (Recommended)" are quoted. Open nothing else under `~/code/keel-receipts`, and change nothing there. The PR body and the builder's claims are claims to re-derive, not facts.
Where to work: a fresh clone, or your Pass 2 clone `~/code/keel-pr83-pass2` after `git fetch origin pull/83/head:pr83-r2 && git switch pr83-r2`, named with an end date in your first message; confirm the full SHA. Open no other keel checkout (`~/code/keel-s05-build`, `~/code/keel-pr83-pm`, `~/code/keel-pr83-pass1`). Run `TZ=America/New_York date` before you write any date. Follow the review skill's setup exactly: setup step 3's guard in every shell invocation with `set -a` off; Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`; synthetic and golden data only. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, private sources.
What this re-read owes, each with its own command run at the head: (1) The cold read of the three Claude commits of round 2, `2bba94b`, `9c025e4` and `ecbea29`, each listed as read. (2) Whether each of your open findings is closed: F9's remaining body row (A8's observation dates), F10 (your guarded `frameElement` read in `inWindow` must now fail `pnpm verify:typecheck`, a `frameElement` negative control must stay in the purity test, and another DOM-only global of your choosing must fail too) and F11 (your golden-only copy fault on the `g03-live` stale day must now fail the plugin-side honesty assertions, with core still importing nothing from the plugin). (3) That the round stayed inside Beni's rulings: `packages/core/tsconfig.json` gains only `"lib": ["ES2022"]`; the six lines in `schedule/schedule.honesty.test.ts`, `schedule/schedule.properties.test.ts`, `schedule/schedule.purity.test.ts`, `terms/terms.honesty.test.ts`, `terms/terms.schema.test.ts` and `terms/terms.summary.test.ts` are type-only, and no assertion, fixture or product line changes in them (`git diff 77493fc ecbea29 -- packages/core/src/schedule packages/core/src/terms packages/core/tsconfig.json`); nothing else outside S05's files and the four widened files changes, and no manifest or lockfile. (4) `pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, `git status` clean and `KEEL_DATA_DIR` empty afterwards, and that `apps/ios/Keel/Resources/core.js` still equals a fresh `pnpm --filter @keel/ios-bundle build`. (5) Anything round 2 broke, with mutants of your own on the round's new tests. Pass M need not re-run unless round 2 touched the payoff source, reference or golden fixtures; say which. Both rounds of rework are used, so a new finding goes to Beni at Pass 3, not to a third round.
Findings only: you commit and push nothing on #83, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for each of the three commits, never `actions/runs?head_sha=`. Report each finding with severity, path and line, the command that shows it, and the smallest change, numbered on from F12.
The owner's private-list check: as for Pass 2, `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`, adapted for #83 with N=83 and the head `ecbea29b5b29efaf95a09565b41d8fd13ce7ae02`, REC, the brief-pass loop and the squash heredoc dropped, both brief files and your own draft added. #83 has two comments and no review. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #83 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); a table closing or keeping open F9, F10 and F11; the three commits cold-read; any new finding under "Against the spec" or "Against the standards" from F12; the checks as run; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, with `pass` "2" and the round 2 commits in `commits`, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #83 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, F9, F10 and F11 closed or open in one line each, and each new finding's number, group and severity, then stop.
````

## After the round 2 re-read

Codex's re-read of round 2 is https://github.com/BeniCheni/keel/pull/83#issuecomment-7538511946, posted 2026-12-08 21:45:17 EST at `ecbea29`, with the verdict "Mergeable after fixes".
- **Closed:** F9, F10 and F11.
- **Cold read:** the three round 2 commits, each with six check-runs `success` at the first attempt.
- **Open:** F12, Medium, against the spec. The new golden honesty check at `packages/plugin-mln/src/alerts.test.ts:169` flags an issuer match anywhere in rendered text, unchanged fixed wording included. Spec line 231 says "Fixed copy that happens to equal such a value is not a substitution". So the check can fail on correct output: it is too strict, not too lenient. The product source is not at fault.

Both rounds are used, so F12 goes to Beni at Pass 3 (`AGENTS.md`, Rounds), after Pass 2.5. The PM records F12 as accepted on the reviewer's evidence and has not run it.
## Pass 2.5 and Pass 3

- **Pass 2.5:** a fresh Claude session on `claude-opus-5-5` at `xhigh`, not the PM's, the builder's or the pre-read's, posted https://github.com/BeniCheni/keel/pull/83#issuecomment-7539458911 at 22:37:47 EST on 2026-12-08, at `ecbea29`. Its verdict was "Mergeable after fixes", and its shadow gate said "would escalate", because the PR touches sensitive paths and two Mediums were open.
  - It re-ran `pnpm verify` on both Nodes, the bundle check, Pass M (13 cases, 0 disagreements) and 33 mutants of its own, 31 of them killed.
  - It reproduced F12, which reaches further than the re-read's example: with the issuer `Information`, the fixed footer of every firing is flagged.
  - It added F13 (Medium, against the standards): `alertView` can drop `payoutCents` on a final row with every suite green, since AC8's field-by-field cases hold no final row with a payout (its mutant `p25-25`).
  - Its executive brief is `pr-83-pass-2.5.md`.
- **Pass 3, Beni's rulings at 22:44 EST on 2026-12-08, on the PM's card:**
  - "Carry both to follow-up (Recommended)": #83 merges with F12 and F13 open, and the PM files one issue for both. The PM filed it as #84.
  - "Yes, as given (Recommended)": these briefs quote his rulings on #83 as he gave them.

## After the merge

Added by the PM on 2026-12-09 (America/New_York), after Beni merged #83.

- **The merge:** Beni merged #83 at 22:48:53 EST on 2026-12-08 (03:48:53Z on 2026-12-09) as squash `e426800`, from the reviewed head `ecbea29` (`gh pr view 83 --repo BeniCheni/keel --json state,mergeCommit,mergedAt,mergedBy`).
  - Its parent is `dc9fbb5` and its tree is `fe3c258`, the reviewed head's (`git rev-parse 'e426800^' 'e426800^{tree}'`).
  - It changes 25 files, 8888 insertions and 47 deletions (`git diff --shortstat e426800^ e426800`).
  - Its message carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B e426800`).
  - Its six check-runs succeeded (`gh api repos/BeniCheni/keel/commits/e4268001473e1060231888580f2ba497b57d2cb9/check-runs`).
- **The handoff block:** Pass 2.5's block first failed in Beni's shell. It had `#` comment lines, which interactive zsh does not read as comments, so `; do not report it green.` was a parse error, and zsh ran nothing. The PM checked that #83 was still an open draft and `main` unmoved, then gave the same commands without comments. Later handoff blocks carry no comment lines.
- **In all:**
  - 19 commits, all Claude's (`git log --format='%h %an' dc9fbb5..ecbea29`), each cold-read by Codex: 9 at Pass 1, 7 at Pass 2 and 3 at the re-read.
  - Findings F1 to F13, of which three were High (F1, F2, F10) and ten Medium. F1 to F11 were fixed in two rounds of rework, by the builder on Fable 5.2 High. F12 and F13 were carried to #84 by Beni's ruling.
  - Beni's rulings on #83 are those quoted in these two briefs, from "None waiting" and "Fable now" of 2026-12-07 to the two Pass 3 rulings above.
- **Owed:**
  - The fix for #84, as an ordinary sensitive-path PR.
  - A spec correction naming the four export pins the S05 spec missed ("Yes, widen").
  - The `AGENTS.md` line for the records seat's no-CI-re-run ruling of 2026-12-05, still owed from before.

## The records PR's merge

- **The merge:** this brief's records PR, #85, merged at 13:50:42 EST on 2026-12-09 (18:50:42Z) as squash `c7780ef`, from the reviewed head `2d6e6a1` (`gh pr view 85 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`).
  - Its parent is `e426800`, #83's squash (`git rev-parse 'c7780ef^'`).
  - Its tree equals the reviewed head's. After `git fetch origin pull/85/head`, `git rev-parse 'c7780ef^{tree}' 'FETCH_HEAD^{tree}'` prints `3e0c18b…` twice.
  - The squash changes 5 files, with 549 insertions (`git diff --shortstat c7780ef^ c7780ef`).
  - It carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B c7780ef`).
- **CI on the push to `main`:** run 48378742883 is red, though nothing in the squash caused it.
  - GitHub never gave its `cell (macos-latest, node 26)` job a runner. That job was cancelled with "The job was not acquired by Runner of type hosted even after multiple attempts", so `verify` failed. The other four jobs passed. The sources are `gh api repos/BeniCheni/keel/commits/c7780ef2494cf3caba7aead2dcf5ec7641f63c16/check-runs` and the cancelled job's `annotations`.
  - Nobody re-ran it.
  - The same tree had six check-runs `success` on the reviewed head `2d6e6a1`, after the authorized re-run below (`gh api repos/BeniCheni/keel/commits/2d6e6a1a88f51c06bbcef0d2a88a65dd11a6d424/check-runs`).
- **The reviews:**
  - Its records cold read ([7558828471](https://github.com/BeniCheni/keel/pull/85#issuecomment-7558828471), Codex) found F1 to F3 (Medium).
  - Re-read 1 ([7560411647](https://github.com/BeniCheni/keel/pull/85#issuecomment-7560411647)) found F1 and F3 fixed, F2 fixed in part, and F4 (Medium) new.
  - Re-read 2 ([7561552593](https://github.com/BeniCheni/keel/pull/85#issuecomment-7561552593)), the last a records PR gets, found F1 to F4 fixed and F5 High: the reviewed head's macOS runner was never acquired. It gave the verdict "Not mergeable".
    - On Beni's ruling "PM re-runs it (Recommended)", the PM ran `gh run rerun 48368520820 --failed`. Attempt 2 passed at 13:44:50 EST (`gh api repos/BeniCheni/keel/actions/runs/48368520820`), and Beni then merged.
  - Findings: F1 to F5.

This merge line rides in PR #86's records PR.
