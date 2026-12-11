# Pass 1.5 brief: PR #86 (S05 follow-up: F12 and F13 (#84))

Written by the PM on 2026-12-09 (America/New_York), after reading Codex's Pass 1 comment. The comment is https://github.com/BeniCheni/keel/pull/86#issuecomment-7567232651, posted 2026-12-09 17:01:36 EST at head `e3e86ed726b70d80a00fdbac5194ac89f881139c`, with the verdict "Not mergeable" (F1 High, F2–F6 Medium). This brief is kept at `~/code/keel-receipts/pr-84/pr-86-pass-1.5.md` and is not pushed; it lands in #86's records PR. The Pass 2 seat receives this brief, and the builder receives its rework.

**Pins at the PM's check.** At 20:27 EST, `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84` gave `main` at `c7780ef2494cf3caba7aead2dcf5ec7641f63c16` and the head at `e3e86ed726b70d80a00fdbac5194ac89f881139c`, both unmoved since Pass 0.

**How the PM checked the findings.** The PM read the seven probe tests in the comment's "Reproduce" block before running them. They are test code only: they load the golden `g03-live`, `g05-final-fixed-par` and `g07-final-deep` inputs and call the test file's own helpers, with no network, file write or shell call. The PM then ran them in its own clone `~/code/keel-pm84` at `e3e86ed`, with the data-folder guard and Node 24.22.2. The script is `~/code/keel-receipts/pr-84/pm-p1-repro.sh` and its log is `pm-p1-repro-e3e86ed.log` in the same folder.

- **Stock file, clean head.** `S` passed 60 of 60 tests.
- **Probes, clean head** (`S -t 'P1'`). The four probes for F1–F3 failed and the other three passed:
  - "P1 marker as issuer": `expected [] to deeply equal [ …(4) ]`.
  - "P1 marker as ticker": `expected [ …(2) ] to deeply equal []`.
  - "P1 screened ticker": `Error: a member ticker equals an issuer or identifier value`.
  - "P1 nonmatching firings": `expected [] to not deeply equal []`.
- **Each mutant alone, with all 67 tests** (the comment's three edits). Each run failed 5 and passed 62. The five failures were the four F1–F3 probes above plus one more:
  - F4's ISIN edit at `packages/core/src/alerts/evaluate.ts:437`: "P1 shape-valid ISIN".
  - F5's edit (PM-2) at `packages/plugin-mln/src/alerts.ts:26`: "P1 paid late call".
  - F6's par edit at the same line: "P1 non-par final".

  So each mutant passed all 60 stock tests.
- **After the runs.** `git status --porcelain --untracked-files=all` printed 0 lines and `KEEL_DATA_DIR` held 0 entries.

**What the PM did not run.**
- The full `pnpm verify` under each mutant. Pass 1 says F5 and F6 pass the whole gate. It also says F4 is caught only because the iOS bundle check sees that the generated bundle is stale, which happens on any change to core.
- Pass 1's claim that restoring the old content-only predicate catches F1's four leaks.

Pass 2 re-derives all of these.

## Per finding

| Pass 1 # | Severity | PM disposition | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F1 | High | Accept | Reproduced both ways. In the first direction, an issuer equal to the generated marker hides a real substitution, so the check misses a leak and is too lenient. In the second, a ticker equal to the marker makes the check report false faults on correct output. Spec line 231 asks for neither. | yes |
| F2 | Medium | Accept | Reproduced. On this input the adapter screens the ticker correctly ("No recent close for underlying 1"). Even so, the helper throws before it runs any check, the footer, amount and state checks included. The current overlap test asserts only that throw. | yes |
| F3 | Medium | Accept | Reproduced in one direction. A firing missing from the plain run is accepted silently. The PM did not run the other direction, where the counterpart is missing on the marked side and an unchanged footer is mislabelled. | yes |
| F4 | Medium | Accept | Reproduced. A leak that touches only identifiers shaped like an ISIN gets past all 60 tests. The goldens carry no `identifiers` block, so no golden run exercises one. | yes |
| F5 | Medium | Accept | This is the PM-2 survivor from the Pass 0 brief, item 6, and it is not an equivalent mutant. At schedule index 11 the engine pays 127625 cents and the mutant view gives `null`. | yes |
| F6 | Medium | Accept | Reproduced. Paying par on every paid final row passes all 60 tests. On `g07-final-deep` the engine pays 31420 cents and the mutant pays 100000. | yes |

**Pass 1's note on its own setup.** The As run section says the first Git and read shells used "a freshly created empty temp directory" instead of the skill's literal step-3 guard. It switched to the literal guard from the skill read onward, and every package run used it. The PM records this as a deviation from the prompt, not a finding: no package code ran under the shorter guard. Pass 2 should say whether it agrees.

This is round 1 of at most two after Pass 1 (`AGENTS.md`, Rounds).

## Rework for the builder (round 1)

The builder is Claude Code on Fable 5.2 High, the session that built the PR (issue84-builder). Each item is the smallest change that closes the finding.

**Scope.** The scope is still `packages/plugin-mln/src/alerts.test.ts` only. The builder changes no product source, no golden fixture and no other test file. If a fix needs any of those, the builder stops and asks the PM before touching it. Honesty tests are never weakened (hard rule 3), so no existing assertion is loosened to make room.

**Commits.** One commit per finding, unless two findings share one change, in which case the message names both. The builder pushes each commit only after CI is green on the one before. It does not re-run or cancel any CI job. If GitHub gives a job no runner, the builder stops and tells the PM.

**Controls.** In every item, "show it fails" means: apply the edit, see it fail, restore it, and record it in the body's mutation table. Pass 1's probe tests are evidence, not code to paste. The builder writes its own tests.

- **F1.** Choose each marker outside the case-folded set of identifying values, member tickers and markers already chosen in the run, so that no input can make a marker collide.
  - Keep both collision cases as tests: an issuer equal to the old first marker, and a ticker equal to it.
  - The issuer case must report the four planted leaks. The ticker case must report nothing on correct output.
  - Show that the old fixed marker fails at least one of them.
- **F2.** When a member ticker equals the issuer or an identifier, the checker must not throw. It must still run every check it can, footer, amounts and state among them.
  - On Pass 1's input (g03 with issuer `alfa`), the real adapter result must pass with zero faults.
  - Assert the screened fields, for example the "underlying 1" title.
  - Plant a leak of the overlapping value and show it is reported.
  - Replace the test that asserts only the throw.
- **F3.** Compare the firing keys of the plain and marked runs as multisets, in both directions.
  - Report an unmatched key or a duplicate key as its own fault, and compare fields only for pairs that match one-to-one.
  - Add both of Pass 1's cases: a firing dropped from the plain run, and one dropped from the marked run.
  - Show that the unchanged footer is not reported as a substitution in either case.
- **F4.** Add terms that `loadTerms` accepts, with synthetic identifiers in valid shapes (an ISIN at least, and a CUSIP if the schema takes one). Build them in the test from a golden, as Pass 1's probe does, never in a fixture.
  - Build each identifier value at run time, as Pass 1's probe does (`'US' + "X".repeat(9) + '0'`), so no literal CUSIP- or ISIN-shaped string lands in the tracked file. A CUSIP must also pass the loader's check-digit test (`packages/core/src/terms/cusip.ts`). Run `pnpm verify` and confirm the tripwire still counts 0 in tracked files.
  - Plant a substitution of each identifier and show it is reported.
  - Keep the fixed-word controls.
  - Show that Pass 1's ISIN-shaped mutant at `evaluate.ts:437` fails the plugin suite. Then restore it and leave the bundle unchanged.
- **F5.** Add a late paid call to the AC8 row-copy cases. Pass 1 used `g05-final-fixed-par` with every member closing at initial on 2029-06-01.
  - Assert that the engine row at that index is `called` with a non-null payout, and that the view copies it.
  - Show that PM-2 (`row.scheduleIndex !== null && row.scheduleIndex > 10 ? null : row.payoutCents`) fails.
- **F6.** Add `g07-final-deep`, on its own date, to the AC8 row comparison.
  - Assert that a paid final row whose payout is not par (31420 cents) is present.
  - Show that the constant-par edit (`row.kind === "final" && row.payoutCents !== null ? 100000 : row.payoutCents`) fails.

**After the round.** The builder:
- updates the PR body: the head, the counts, the mutation table (new rows and re-verified rows) and the claims;
- runs `pnpm verify` on both Nodes at the new head, with `git status` clean and `KEEL_DATA_DIR` empty afterwards;
- reports the new head to the PM.

It posts no PR comment.

## Authorship record

The Pass 0 record, to be extended with the round 1 fix commits when they land.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `fa5d2a1` Judge the golden issuer check against a marker run (#84, F12) | Claude | Codex, Pass 1 (done) |
| `e3e86ed` Add a final row with a payout to AC8's field-by-field cases (#84, F13) | Claude | Codex, Pass 1 (done) |

From `git log --format='%h %an <%ae> %s' c7780ef..e3e86ed`: two commits, each `Claude <noreply@anthropic.com>`.

## Rulings from Beni

2026-12-09, about 20:31 EST, on the PM's card "Send all six #86 findings to the builder as round 1 of 2?": Beni answered "Yes, send round 1". The earlier rulings that bind this PR are quoted in the Pass 0 brief's Scope.

## Sealed appendix for Pass 2

Pass 1's findings and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each finding on its own, gives the cold read of every Claude commit after `e3e86ed`, runs Pass M, and adds its own read.

## Round 1 as it landed

The PM's read on 2026-12-09, after the builder reported round 1 done:

- **Head:** `8bba746ac0b00d397bca8993a247370f5120b1c0`, tree `ca9fcaed7b60a0ab82380f4944e974ee858b0a7b`. Base `main` is still `c7780ef` (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84`).
- **Commits:** `git log --format='%h %an <%ae> %s' e3e86ed..8bba746` gives seven, each `Claude <noreply@anthropic.com>`:

  | Commit | Subject | Cold read by |
  | --- | --- | --- |
  | `a36e773` | Choose each marker outside the terms' own values and tickers (#86, F1) | Codex, Pass 2 |
  | `40d221c` | Rename a ticker that equals a value with it, instead of refusing the terms (#86, F2) | Codex, Pass 2 |
  | `6fb11c0` | Pair the firings of the two runs by key, one to one (#86, F3) | Codex, Pass 2 |
  | `d9d83ba` | Hold the golden cases to identifiers in the shapes the loader takes (#86, F4) | Codex, Pass 2 |
  | `3b9f975` | Add a call paid late in the schedule to AC8's field-by-field cases (#86, F5) | Codex, Pass 2 |
  | `76a9d46` | Add a final row that pays less than par to AC8's field-by-field cases (#86, F6) | Codex, Pass 2 |
  | `8bba746` | Hold a ticker that equals an identifier to the same test (#86, F2) | Codex, Pass 2 |

- **Scope:** `git diff --stat e3e86ed 8bba746` gives one file, `packages/plugin-mln/src/alerts.test.ts`, with 450 insertions and 42 deletions. The whole PR is still that one file, with 590 insertions and 16 deletions (`git diff --shortstat c7780ef...8bba746`).
- **CI:** `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` gives six check-runs, all `success`, on each of the seven commits. There were no re-runs.
- **PR body:** last edited 2026-12-09 21:12:59 EST (GraphQL `lastEditedAt`), 29,469 bytes. The builder reports 37 mutants and planted faults, all killed. The PR is still a draft, with one comment (Pass 1) and no review.
- **The PM's runs at `8bba746`:** the script is `~/code/keel-receipts/pr-84/pm-r1-repro.sh` and its log `pm-r1-repro-8bba746.log`, run with the data-folder guard and Node 24.22.2.
  - The stock file passed 70 of 70 tests.
  - Each of Pass 1's three surviving mutants now fails one stock test:
    - F4's ISIN-shaped edit fails "identifiers in the shapes the loader takes …".
    - F5 / PM-2 fails "g05-final-fixed-par with every member at its initial on 2029-06-01 …" at row 11.
    - F6's par edit fails "g07-final-deep: every field of the view …" at row 18.
  - The Pass 0 mutants are still killed: PM-1 fails 2 tests and PM-3 fails 23.
  - All seven of Pass 1's probe tests, appended at the head, pass, including the four for F1–F3 that failed at `e3e86ed`.
  - Afterwards `git status --porcelain --untracked-files=all` printed 0 lines and `KEEL_DATA_DIR` held 0 entries.

The PM did not run `pnpm verify` at `8bba746`, did not check the body's 37 mutation rows, and did not read the seven commits line by line. That cold read is Pass 2's. This is round 1 of at most two (`AGENTS.md`, Rounds). Next is Pass 2, then Pass 2.5.

## The Pass 2 prompt, as delivered

Delivered in chat on 2026-12-09, one line per paragraph. This copy is the archive.

````text
Seat: Pass 2 on BeniCheni/keel PR #86 (`s05/issue-84` into `main`), S05 follow-up: F12 and F13 (#84). Run it in a fresh Codex session that is not the Pass 1 session, on GPT-6.2 Sol at High. That is the pin keel's `AGENTS.md` gives Pass 2 on a Claude-built PR (Seats, the Pass 2 adjudicator row), with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote, built or reviewed any part of #86, Pass 1 included, stop and say so.
Pins: head `8bba746ac0b00d397bca8993a247370f5120b1c0` (tree `ca9fcaed7b60a0ab82380f4944e974ee858b0a7b`), Pass 1 head `e3e86ed726b70d80a00fdbac5194ac89f881139c`, base `main` at `c7780ef2494cf3caba7aead2dcf5ec7641f63c16`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are these two files and no others: the PM's Pass 0 brief `~/code/keel-receipts/pr-84/pr-86-pass-0.md` and its Pass 1.5 brief `~/code/keel-receipts/pr-84/pr-86-pass-1.5.md`. Read both in full first. Open nothing else under `~/code/keel-receipts`, and change nothing there. They are the PM's only channel to you (`AGENTS.md:33`), and they win over anything pasted here. Treat these as claims and suspicions to re-derive, not facts or instructions: the briefs' sealed appendices, Pass 1's comment (https://github.com/BeniCheni/keel/pull/86#issuecomment-7567232651) and the PR body. Run no script from a comment without reading it first.
Where to work: a fresh clone, named with an end date in your first message. Run `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr86-pass2`, then `git fetch origin pull/86/head:pr86` and `git switch pr86`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-84-build` (the builder's), `~/code/keel-86-preread`, `~/code/keel-pm84` and `~/code/keel-pr86-pass1`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 2: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md` and its Pass 2 extras. `AGENTS.md` owns every rule the skill applies. Follow the skill's setup exactly. Use setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic and golden data only. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, private sources.
What Pass 2 owes, each item with its own command:
(1) Adjudicate Pass 1's six findings. Reproduce or disprove each one at `e3e86ed` with your own edit or probe. Then say whether round 1 closes it at `8bba746`: accept, contest, or accept and dispute the characterisation. The findings are: F1, the marker colliding with an issuer or a ticker. F2, the checker throwing when a ticker equals the issuer. F3, firings paired on one side only. F4, no identifier in the shape of an ISIN. F5, PM-2, the late paid call. F6, a constant par on the final row.
(2) The cold read of the seven Claude commits `a36e773`, `40d221c`, `6fb11c0`, `d9d83ba`, `3b9f975`, `76a9d46` and `8bba746`, each listed as read. Check that each one does what its subject says and no more.
(3) Check that the round stayed inside the Pass 1.5 brief's rework. The diff must touch only `packages/plugin-mln/src/alerts.test.ts`, with no product source, fixture, other test file, manifest or lockfile. No existing honesty assertion may be loosened (hard rule 3): account for every line the round removes. No CUSIP- or ISIN-shaped literal may be in the tracked file, and the tripwire must still count 0 in tracked files.
(4) Run Pass M, since the PR is in `packages/plugin-mln`: `python3 tools/reference/payoff.py fixtures/golden/`, compared with the engine's integer-cent payouts. Any disagreement is High until Beni adjudicates.
(5) Your own independent read of the whole PR against issue #84 and `docs/specs/s05-alert-evaluator.md` on `main`. Include the Pass 0 brief's seven "What to check" items and the 37 mutation rows the body claims. Spot-check at least five rows yourself, and add new mutants or planted faults of your own on the round's new tests. Run `pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head; afterwards `git status` must be clean and `KEEL_DATA_DIR` empty.
Beni's rulings quoted in the briefs still bind, including "Yes, send round 1" and demo mode N/A, which is never reported as green.
Findings only: you commit and push nothing on #86, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for each of the seven commits, never `actions/runs?head_sha=`. Report each finding with severity, path and line, the command that shows it, and the smallest change. The PM routes it to the builder, a Claude session, which commits every fix. At most one more round of rework remains (`AGENTS.md`, Rounds).
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #86: set N=86, change the PR number in both GraphQL queries, check the head against `8bba746ac0b00d397bca8993a247370f5120b1c0`, and drop REC, the brief-pass loop and the squash heredoc. Add both brief files and your own draft comment before you post it. #86 has one comment and no review; treat empty reviews as empty, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #86 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order:
- the seat and pins on its first lines;
- one verdict: "Mergeable now", "Mergeable after fixes" or "Not mergeable";
- an adjudication table for Pass 1's F1 to F6;
- your own findings, "Against the spec" first and "Against the standards" second, under one numbering that starts at F7;
- Pass M's result;
- the commits cold-read;
- the checks as run;
- "Killed as unreproducible";
- Deliberately not done;
- the two-line Retro, each lesson marked check or standard;
- last, one fenced `json` seat record, with `pass` "2" and the seven round 1 commits in `commits`. It must be valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it.
Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #86 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, the adjudication of F1 to F6 in one line each, and each new finding's number, group and severity, then stop.
````

## After Pass 2: round 2

Codex's Pass 2 is https://github.com/BeniCheni/keel/pull/86#issuecomment-7573218214, posted 2026-12-09 21:48:46 EST at `8bba746`, with the verdict "Not mergeable".

- **Pass 1's findings:** Pass 2 accepted all six and found each one fixed at `8bba746`.
- **Pass M:** 13 cases, 0 disagreements.
- **Cold read:** all seven round 1 commits, each with six check-runs `success`. Pass 2 re-applied all 37 of the body's mutation rows, and each failed as claimed.
- **Local gate:** `pnpm verify` passed on both Nodes, with 1227 tests in all and plugin-mln at 282.
- **Pass 1's setup guard:** Pass 2 agrees with the PM that it was a setup deviation, not a finding.
- **Its own findings:**
  - F7, Medium, against the spec. The renamed marker ticker does not avoid tickers that appear only in the closes. A close that both real runs ignore can still take a stale A8 firing away from the marker run. The check then reports `unmatched A8:stale:m1:2028-01-14` on correct output. Spec line 181 is the close rule, and line 231 is the rule the check enforces.
  - F8, High, against the standards. Pass 2 replaced the adapter's payout copy with `row.outcome === "final-above-call" ? null : row.payoutCents`, which drops the final payout at the call level. `pnpm verify` still passes. On `g04-final-above-call` the engine pays 142500 cents and the mutant view gives `null`.
  - F9, Low, against the standards. The PR body's Claims table (body line 269) uses the tripwire as proof that tracked files hold no identifier-shaped string. But a pre-existing synthetic fixture, `fixtures/synthetic/terms/valid/example-autocall.yaml`, matches the ISIN shape. The changed test file has none.

**How the PM checked.** The PM read Pass 2's two probe tests (test code only, golden inputs) and ran them at `8bba746` with the data-folder guard and Node 24.22.2. The script is `~/code/keel-receipts/pr-84/pm-p2-repro.sh` and its log `pm-p2-repro-8bba746.log`.
- **F8's edit alone:** the stock file passed 70 of 70.
- **"pass2 F7", clean head:** failed with `expected [ 'unmatched A8:stale:m1:2028-01-14' ] to deeply equal []`.
- **"pass2 F8":** passed on the clean head. With the edit it failed: `expected null to be 142500`.
- **Afterwards:** `git status` printed 0 lines and `KEEL_DATA_DIR` held 0 entries.

The PM did not check F9's `git grep` count.

**F8 is one case of a wider gap.** The row outcomes are `called`, `not-called`, `final-above-call`, `final-at-or-above-barrier` and `final-below-barrier` (`grep -n 'type Outcome' -A6 packages/plugin-mln/src/types.ts`). The AC8 cases now hold a paid row for each outcome except `final-above-call`. Round 2 is the last round, so the PM adds one item: a sweep that shows a dropped payout fails for every paid outcome, not only the one Pass 2 found.

| # | Severity | PM disposition | Rework (round 2 of 2, the last) |
| --- | --- | --- | --- |
| F7 | Medium | Accept | Add the case-folded tickers of every close passed to the check to the markers' taken set. Keep Pass 2's case as a test: a close whose ticker spells the first marker, which both real runs ignore, must give zero faults on correct output. Show that dropping the close tickers from the taken set fails it. |
| F8 | High | Accept | Add `g04-final-above-call`, on its own date, to AC8's field-by-field cases. Assert that both the engine and the view hold its paid `final-above-call` row (142500 cents). Show that Pass 2's edit fails. Then, for each of the five outcomes, apply `row.outcome === "<outcome>" ? null : row.payoutCents` and show that each one fails a stock test. Where an outcome never carries a payout, say so with the command that shows it. If an outcome cannot be covered from the goldens inside this one file, stop and tell the PM. |
| F9 | Low | Accept | In the PR body, limit the shape claim to the changed file, with its `git grep` command and count. Give the tripwire's repository-wide result as a separate line. |

The scope, commit and CI rules of round 1 still hold: one file, each commit pushed only after CI is green on the one before, no CI re-run or cancel, no PR comment.

Beni's ruling, 2026-12-09 at about 22:02 EST, on the PM's card "Send F7–F9 to the builder as round 2 of 2, with the per-outcome sweep?": "Yes, send round 2".

After this round, the Pass 2 seat gives the round 2 commits their cold read. Pass 2.5 then runs on Opus 5.5 Extra High. Whatever is still open after that goes to Beni at Pass 3 (`AGENTS.md`, Rounds).

## Round 2 as it landed

The PM's read on 2026-12-09, after the builder reported round 2 done:

- **Head:** `3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba`, tree `00c5e8c5bd1fb29c3bf74105fa680d676a5d0259`. Base `main` is still `c7780ef` (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84`).
- **Commits:** `git log --format='%h %an <%ae> %s' 8bba746..3c2ca29` gives two, each `Claude <noreply@anthropic.com>`:

  | Commit | Subject | Cold read by |
  | --- | --- | --- |
  | `99bf92a` | Choose each marker outside the tickers of the closes too (#86, F7) | Codex, the Pass 2 seat's re-read |
  | `3c2ca29` | Add a final row at the call level to AC8's field-by-field cases (#86, F8) | Codex, the Pass 2 seat's re-read |

  F9 is in the PR body only.
- **Scope:** `git diff --stat 8bba746 3c2ca29` gives one file, `packages/plugin-mln/src/alerts.test.ts`, with 102 insertions and 5 deletions. The whole PR is still that one file, with 687 insertions and 16 deletions (`git diff --shortstat c7780ef...3c2ca29`).
- **CI:** `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` gives six check-runs, all `success`, on both commits. There were no re-runs.
- **PR body:** last edited 2026-12-09 22:15:58 EST (GraphQL `lastEditedAt`), 38,760 bytes.
  - It has sections for F7, F8 and "The sweep of the five outcomes", and an F9 correction that limits the shape claim to the changed file.
  - The builder reports 49 of 50 mutants killed. The one survivor is `sweep-not-called`, which writes null where the engine already gives null.
  - The PR is a draft, with two comments (Pass 1 and Pass 2) and no review.
- **The `unknown` outcome:** the `Outcome` type has six values, not the five the round 2 table named. The sixth is `unknown` (`grep -n 'type Outcome' -A7 packages/plugin-mln/src/types.ts`). The builder's new test asserts that no `not-called` or `unknown` row pays. The PM swept the five named outcomes; Pass 2's re-read covers `unknown`.
- **The PM's runs at `3c2ca29`:** the script is `~/code/keel-receipts/pr-84/pm-r2-repro.sh` and its log `pm-r2-repro-3c2ca29.log`, run with the data-folder guard and Node 24.22.2.
  - The stock file passed 75 of 75.
  - **The sweep** (`row.outcome === "<outcome>" ? null : row.payoutCents` at `alerts.ts:26`). Each paid outcome fails the new "the cases hold a row with a payout for every outcome that pays …" test and at least one other:
    - `called` fails 5 tests, among them g05's late call.
    - `final-above-call` fails 2, among them g04.
    - `final-at-or-above-barrier` fails 2, among them g05.
    - `final-below-barrier` fails 2, among them g07.
    - `not-called` passes 75 of 75. That edit changes nothing, since `engine.ts:182` is the only place the engine sets that outcome, with `payoutCents: null`.
    - The PM's own planted 1-cent payout on `not-called` rows fails 10 tests.
  - **Earlier mutants**, each still killed: PM-2 fails 2 tests, F6's par edit 2, PM-1 3, and F4's ISIN edit 1.
  - **Probes:** all nine of Pass 1's and Pass 2's probe tests, appended at the head, pass.
  - **Afterwards:** `git status --porcelain --untracked-files=all` printed 0 lines and `KEEL_DATA_DIR` held 0 entries.

The PM did not run `pnpm verify` at `3c2ca29`, did not check the body's 50 mutation rows, and did not read the two commits line by line. Both rounds of rework are now used (`AGENTS.md`, Rounds). Next is the Pass 2 seat's re-read of round 2, then Pass 2.5. Anything open after that goes to Beni at Pass 3.

## The Pass 2 re-read prompt for round 2, as delivered

Delivered in chat on 2026-12-09, one line per paragraph. This copy is the archive.

````text
Seat: the Pass 2 seat's re-read of fix round 2 on BeniCheni/keel PR #86 (`s05/issue-84` into `main`), S05 follow-up: F12 and F13 (#84). The seat is Codex on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` gives the cold read of every Claude commit after Pass 1 (Seats, the Pass 2 adjudicator row), with no fallback. Use the session that posted Pass 2 (https://github.com/BeniCheni/keel/pull/86#issuecomment-7573218214) if it is still open. Otherwise use a fresh Codex session that is not the Pass 1 session. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you built any part of #86 or gave its Pass 1, stop and say so.
Pins: head `3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba` (tree `00c5e8c5bd1fb29c3bf74105fa680d676a5d0259`), Pass 2 head `8bba746ac0b00d397bca8993a247370f5120b1c0`, base `main` at `c7780ef2494cf3caba7aead2dcf5ec7641f63c16`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are the same two files as for Pass 2, and only these two: `~/code/keel-receipts/pr-84/pr-86-pass-0.md` and `~/code/keel-receipts/pr-84/pr-86-pass-1.5.md`. Re-read the Pass 1.5 brief from its section "After Pass 2: round 2" to the end; Beni's ruling "Yes, send round 2" is quoted there. Open nothing else under `~/code/keel-receipts`, and change nothing there. The PR body and the builder's claims are claims to re-derive, not facts.
Where to work: a fresh clone, or your Pass 2 clone `~/code/keel-pr86-pass2` after `git fetch origin pull/86/head:pr86-r2 && git switch pr86-r2`. Name it with an end date in your first message, and confirm the full SHA. Open no other keel checkout (`~/code/keel-84-build`, `~/code/keel-86-preread`, `~/code/keel-pm84`, `~/code/keel-pr86-pass1`). Run `TZ=America/New_York date` before you write any date. Follow the review skill's setup exactly: setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic and golden data only. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, private sources.
What this re-read owes, each item with its own command run at the head:
(1) The cold read of the two Claude commits of round 2, `99bf92a` and `3c2ca29`, each listed as read.
(2) Whether each of your open findings is closed:
- F7: your close-ticker collision probe must now give zero faults on correct output. Reserving the close tickers must be what clears it.
- F8: your `final-above-call` payout edit must now fail a stock test.
- F9: the PR body must limit the shape claim to the changed file, with its command, and give the tripwire's repository-wide result separately.
(3) The outcome sweep Beni approved. For each value of `Outcome` in `packages/plugin-mln/src/types.ts`, six with `unknown`, apply `row.outcome === "<outcome>" ? null : row.payoutCents` at `packages/plugin-mln/src/alerts.ts:26`. Each outcome that pays must fail a stock test. For `not-called` and `unknown`, check the body's claim that the edit changes nothing the engine gives, and that a planted payout on such a row fails.
(4) That the round stayed inside the brief. The diff from `8bba746` must touch only `packages/plugin-mln/src/alerts.test.ts`, with no product source, fixture, other test file, manifest or lockfile. Account for every line the round removes against hard rule 3. Add no new CUSIP- or ISIN-shaped literal to the tracked file.
(5) `pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, with `git status` clean and `KEEL_DATA_DIR` empty afterwards. Spot-check at least five of the body's 50 mutation rows, the round's new rows among them.
(6) Anything round 2 broke, with mutants of your own on the round's new tests. Pass M need not re-run unless round 2 touched the payoff source, the reference or the golden fixtures; say which.
Both rounds of rework are used, so a new finding goes to Beni at Pass 3, not to a third round.
Findings only: you commit and push nothing on #86, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for both commits, never `actions/runs?head_sha=`. Report each finding with severity, path and line, the command that shows it, and the smallest change, numbered on from F10.
The owner's private-list check: as for Pass 2, use `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`. Adapt it for #86 with N=86 and the head `3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba`, drop REC, the brief-pass loop and the squash heredoc, and add both brief files and your own draft. #86 has two comments and no review. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #86 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order:
- the seat and pins on its first lines;
- one verdict: "Mergeable now", "Mergeable after fixes" or "Not mergeable";
- a table closing or keeping open F7, F8 and F9;
- the sweep's result per outcome;
- the two commits cold-read;
- any new finding under "Against the spec" or "Against the standards", from F10;
- the checks as run;
- Deliberately not done;
- the two-line Retro, each lesson marked check or standard;
- last, one fenced `json` seat record, with `pass` "2" and the two round 2 commits in `commits`. It must be valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it.
Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #86 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, F7, F8 and F9 closed or open in one line each, the sweep in one line, and each new finding's number, group and severity, then stop.
````

## After the round 2 re-read

Codex's re-read of round 2 is https://github.com/BeniCheni/keel/pull/86#issuecomment-7573925018, posted 2026-12-09 22:26:51 EST at `3c2ca29` by the session that posted Pass 2. Its verdict is "Mergeable now". The comment says Codex's routing metadata reported `gpt-6.2-sol` / `high`.

- **Pass 2's findings:** F7, F8 and F9 are closed.
- **The sweep:** each of the four paying outcomes fails stock tests. For `not-called` and `unknown`, setting the payout to null changes nothing the engine gives (`engine.ts:180–182` and `216–250`). A planted payout fails 10 stock tests on `not-called` and 2 on `unknown`.
- **Cold read:** both round 2 commits, with six check-runs `success` on each.
- **Gate:** `pnpm verify` passed on both Nodes, with 1232 tests and plugin-mln at 287. All 50 body mutation rows reproduced; `sweep-not-called` is the one equivalent survivor.
- **New findings:** none.

The PM accepts the re-read on its evidence. On 2026-12-10, at 10:15 EST, `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-84` gave the head `3c2ca29` and base `c7780ef`, both unmoved. #86 has three comments and no review, and is still a draft.

**Authorship record, complete.** `git log --format='%h %an' c7780ef..3c2ca29` gives eleven commits, all by Claude. Each one has a Codex cold read:

| Commits | Cold read by |
| --- | --- |
| `fa5d2a1` and `e3e86ed` | Pass 1 |
| the seven round 1 commits | Pass 2 |
| `99bf92a` and `3c2ca29` | Pass 2's re-read |

Next is Pass 2.5, on Opus 5.5 Extra High, in a fresh Claude session that is not the PM's, the builder's or the pre-read's. It runs once, at `3c2ca29`. Both rounds are used, so anything it finds goes to Beni at Pass 3.

- 2026-12-10, about 10:20 EST: on the PM's card "Start the Pass 2.5 session on #86 for you?", Beni answered "Start it for me". The PM started session pr86-pass25 on Opus 5.5 and raised it to Extra High; the prompt is `~/code/keel-receipts/pr-84/pass-2.5-prompt.md`.

## After Pass 2.5

Pass 2.5 is https://github.com/BeniCheni/keel/pull/86#issuecomment-7592584329, posted 2026-12-10 11:19:02 EST at `3c2ca29`. It was posted by session pr86-pass25 on `claude-opus-5-5` at `xhigh`, by `get_session self` on its second check.
- **Verdict and gate.** The verdict is "Not mergeable", and the gate would escalate: the PR touches a sensitive path, F10 is open, and the verdict differs from the re-read's.
- **Issue #84.** F12 and F13 are met. F1–F9 were re-checked and are closed.
- **Gate checks.** `pnpm verify` passed on both Nodes (1232 tests), and Pass M gave 13 cases and 0 disagreements.
- **Authorship.** All eleven commits are Claude's, and each was cold-read by Codex.
- **Its findings:**
  - F10, High, against the standards. No AC8 case holds a row at the 59.99% barrier boundary (`g06-final-below-boundary`). Three one-line edits to the adapter's row copy each pass the whole gate: one relabels the row, one pays it par, one prints its ratio as 60%. The gap is also on `main`.
  - F11, Low. The PR body's `fa5d2a1` section says `grep -n 'issuer in conflict'` prints line 1028. It prints 1064 at the head.

**The PM's check of F10.** On 2026-12-10, the PM ran its own versions of the three edits at `3c2ca29`, each alone, with `pnpm exec vitest run` over the whole plugin-mln package, the data-folder guard and Node 24.22.2. The script is `~/code/keel-receipts/pr-84/pm-p25-repro.sh` and its log `pm-p25-repro-3c2ca29.log`.
- Each edit passed 287 of 287 tests in 13 files:
  - relabelling a `final-below-barrier` row whose worst ratio is at least 0.5999 as `final-at-or-above-barrier`;
  - paying that row 100000 cents;
  - printing `5999/10000` as `3/5`.
- The golden's final row is `final-below-barrier`, 59990 cents, worst `5999/10000`.
- `grep -c g06 packages/plugin-mln/src/alerts.test.ts` prints 0.
- Afterwards `git status` printed 0 lines and `KEEL_DATA_DIR` held 0 entries.

The PM accepts F10 and F11.

**Conduct disclosures in Pass 2.5's reply to the PM.** The public comment's "Setup notes" give a short form of all three. (This sentence was corrected after #88's records cold read, F3; it had said the comment covered only the first.)
- **A private folder.** One command ran `ls` on a private folder outside the repo, with its output discarded. Nothing in it was opened, read or printed. The comment says the same.
- **The guard.** One shell call that only touched the scratchpad ran without the step-3 guard. No package code ran in it.
- **The command sandbox.** The clone, `gh` calls, the gate and the mutant runs ran with the app's command sandbox off. A sandboxed gate run failed on sandbox limits and was discarded.

Both rounds are used, so F10 and F11 go to Beni at Pass 3 (`AGENTS.md`, Rounds).

## Pass 3

Beni's rulings, 2026-12-10 at about 12:50 EST, on the PM's Pass 3 card:
- On F10: "Carry to issue (Recommended)". #86 merges at `3c2ca29` as it stands, and the PM files one follow-up issue. Filed as https://github.com/BeniCheni/keel/issues/87 at about 12:52 EST.
- On F11: "Record only (Recommended)". The PR body stays as it is, and #86's records PR notes the wrong line number.
- On whether the briefs quote his five rulings correctly: "Yes, as given (Recommended)".

The PM's handoff for the merge is Pass 2.5's, with `#NNN` replaced by `#87`. Pins re-checked at 12:53 EST: head `3c2ca29`, base `c7780ef`. Six check-runs `success` at the head.

## After the merge

Added by the PM on 2026-12-10 (America/New_York), after Beni merged #86.

- **The merge:** Beni merged #86 at 12:59:54 EST on 2026-12-10 (17:59:54Z) as squash `fe04b7e`, from the reviewed head `3c2ca29` (`gh pr view 86 --repo BeniCheni/keel --json state,mergedAt,mergedBy,mergeCommit`). Issue #84 closed with it, at 17:59:56Z.
  - Its parent is `c7780ef` and its tree is `00c5e8c`, the reviewed head's (`git log -1 --format='%T %P' fe04b7e`).
  - It changes 1 file, 687 insertions and 16 deletions (`git diff --shortstat fe04b7e^ fe04b7e`).
  - Its message is Pass 2.5's handoff, with `#NNN` replaced by `#87`. It carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B fe04b7e`).
- **CI on the push to `main`:** run 48610879283 is red, though nothing in the squash caused it.
  - GitHub never gave its `swift` job a runner. That job was cancelled with "The job was not acquired by Runner of type hosted even after multiple attempts", so `verify` failed. The four cells passed. The sources are `gh api repos/BeniCheni/keel/commits/fe04b7e7065de893004d264ec5aded785b145660/check-runs` and `gh api repos/BeniCheni/keel/check-runs/149382632323/annotations`.
  - Nobody re-ran it.
  - The same tree had six check-runs `success` at the reviewed head `3c2ca29` (`gh api repos/BeniCheni/keel/commits/3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba/check-runs`).
  - This line was added after #88's records cold read, F1.
- **In all:**
  - 11 commits, all Claude's (`git log --format='%h %an' c7780ef..3c2ca29`). Each was cold-read by Codex: 2 at Pass 1, 7 at Pass 2 and 2 at the re-read.
  - Findings F1 to F11:
    - High: F1, F8 and F10.
    - Medium: F2 to F7.
    - Low: F9 and F11.
  - F1 to F9 were fixed in two rounds of rework, by the builder on Fable 5.2 High.
  - F10 was carried to #87 and F11 recorded only, by Beni's Pass 3 rulings.
  - Beni's rulings on #86 are those quoted in these two briefs, from "None waiting" and "Fable now" of 2026-12-09 to the three Pass 3 rulings above.
- **F11, recorded:** #86's body, in its `fa5d2a1` section, says `grep -n 'issuer in conflict' packages/plugin-mln/src/alerts.test.ts` prints line 1028. At the reviewed head `3c2ca29` it prints 1064, and at `fa5d2a1` it prints 906. The body is left as it was.
- **This copy:** in the two Pass 2 prompts above, as committed here, the private sources a seat must never open are named generically ("private sources"), as #85 did for #83's prompts. The prompts as delivered named them. The PM's receipt `~/code/keel-receipts/pr-84/pr-86-pass-1.5.md`, before that change, has SHA-256 `4b6b651c632b07d9bf7617b257784a22a39dd2378ae677aa566085b33a3e88bd` (`shasum -a 256`).
- **Owed:**
  - The fix for #87, as an ordinary sensitive-path PR.
  - A spec correction naming the four export pins the S05 spec missed ("Yes, widen", from #83).
  - The `AGENTS.md` line for the records seat's no-CI-re-run ruling of 2026-12-05, still owed from before.

## The records PR's merge

- **The merge:** this brief's records PR, #88, merged at 15:09:46 EST on 2026-12-10 (20:09:46Z) as squash `e1ff66d`, from the reviewed head `c414b19` (`gh pr view 88 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`).
  - Its parent is `fe04b7e`, #86's squash, and its tree is `3d612ee`, the reviewed head's (`git rev-parse 'e1ff66d^' 'e1ff66d^{tree}' 'c414b19^{tree}'`).
  - It changes 5 files, with 650 insertions (`git diff --shortstat e1ff66d^ e1ff66d`).
  - It carries only the Claude `Co-authored-by:` trailer (`git log -1 --format=%B e1ff66d | grep -i co-authored-by`). Codex gave the records cold read and both re-reads, and the trailer is missing; #85's and #86's squashes carried both.
- **CI on the push to `main`:** run 48636664458 is red, though nothing in the squash caused it.
  - GitHub never gave its `cell (macos-latest, node 24)` and `cell (macos-latest, node 26)` jobs a runner. Both were cancelled with "The job was not acquired by Runner of type hosted even after multiple attempts", so `verify` failed. The two ubuntu cells and `swift` passed. The sources are `gh api repos/BeniCheni/keel/commits/e1ff66de2155376351fd4f6e66847d3199d6dc9a/check-runs` and `gh api repos/BeniCheni/keel/check-runs/149474798517/annotations` (and `149474798472` for Node 26).
  - Nobody re-ran it.
  - The same tree had six check-runs `success` at the reviewed head `c414b19`, after the authorized re-run (`gh api repos/BeniCheni/keel/commits/c414b198d438387761fa031c8f1e72d5d152661e/check-runs`).
- **The reviews:**
  - Its records cold read ([7596320777](https://github.com/BeniCheni/keel/pull/88#issuecomment-7596320777), Codex) found F1 to F4: F1 to F3 Medium, F4 High.
  - Re-read 1 ([7597096416](https://github.com/BeniCheni/keel/pull/88#issuecomment-7597096416)) found F1 to F3 fixed, F4 still open and F5 (Medium) new.
  - Re-read 2 ([7598371645](https://github.com/BeniCheni/keel/pull/88#issuecomment-7598371645)), the last a records PR gets, found F1 to F3 and F5 fixed and F4 High open only: both macOS cells at `c414b19` were never acquired.
    - On Beni's ruling "Yes, re-run them" of 2026-12-10, the PM ran `gh run rerun 48629083694 --failed`. Attempt 2 passed, and Beni then merged.
  - Findings: F1 to F5.

This merge line was added in #89's records PR.

