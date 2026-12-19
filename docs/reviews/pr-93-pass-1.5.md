# Pass 1.5 brief: PR #93 (S05 follow-up: F7, F8 and F9, issue #90)

Written by the PM on 2026-12-12 (America/New_York), after reading Codex's Pass 1 comment and Beni's rulings on it. The comment is https://github.com/BeniCheni/keel/pull/93#issuecomment-7654048970, created 2026-12-12 10:14:44 EST (`gh api repos/BeniCheni/keel/issues/comments/7654048970 -q .created_at`; a copy is at `~/code/keel-receipts/pr-93/pass1-comment-7654048970.md`). It was posted at head `325c76a712afdf7727e0e83f128f58891466bd50` with the verdict "Not mergeable": five High (F1 to F5) and four Medium (F6 to F9), all against the standards.

This brief is kept at `~/code/keel-receipts/pr-93/pr-93-pass-1.5.md` and is not pushed; it lands in #93's records PR. The PM wrote no line of #93 and takes no review pass on it.

**Pins at the PM's check** (2026-12-12, about 11:07 EST). PR #93 is an open draft at `325c76a`, unmoved since Pass 1. `main` is at `87136a29624cdda650ec1091966eceefbe3c9352` (#94, merged 10:45:37 EST, after Pass 1 was posted). It changed `AGENTS.md` and `CHANGELOG.md` only, and `git merge-tree --write-tree origin/main 325c76a` exits 0.

**Line numbers.** The Pass 0 brief cites the boundary-mutant line as `AGENTS.md:88`. That is its line at the merge base `8eb0a73`; on `main` it is `AGENTS.md:90`, and this brief uses `main`'s numbers.

## How the PM checked the findings

In the PM's worktree `~/code/keel-receipts/pr-87/pm-probe` at `325c76a`, on Node 24.22.2 with the data-folder guard, one edit at a time, restored after each. The scripts and logs are in `~/code/keel-receipts/pr-93/`.

- **F1 to F6 and F8:** 129 exact single-occurrence edits of `alerts.ts` (`pm-p1-edits.mjs`, run by `pm-run.mjs`, log `pm-p1-repro.jsonl`). The unedited suite passed 807 of 807 before and after. 77 edits survive: F1 31 of 38, F2 3 of 6, F3 12 of 35, F4 25 of 42, F5 5 of 5, F6 1 of 1. F8's two edits are killed, with 178 and 125 failures.
- **F1 to F5 on real inputs:** one edit of each was run on terms `loadTerms` accepts, through the real engine and the real alert rules (`pm-witness.log`). F1 moves A1 from Info to Notice. F2 turns A1 Elevated into Below. F3, F4 and F5 change the view's date, ticker and outcome; A1 did not change in those three cases. F6 was not run this way.
- **F7:** the three edits of the test file pass 807 of 807 (`pm-f7.mjs`).
- **F9:** `git merge-tree --write-tree --merge-base=484cd91 325c76a 6928c74` exits 1 with a conflict in `alerts.test.ts`; the same command for the fifth commit alone exits 0.

No finding is a product bug. `alertView` copies every field correctly at this head.

## Per finding

| Pass 1 # | Severity | PM disposition | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F1 | High | Accept | Reproduced, with a changed alert severity. | yes, item B |
| F2 | High | Accept | Reproduced, with a changed alert state. The unavailable-evaluation test compares only the evaluation, not the metrics. | yes, item B |
| F3 | High | Accept | Reproduced at the pairs Pass 1 lists. | yes, item B |
| F4 | High | Accept | Reproduced, and wider than reported: the same edit also survives at call levels 95.00% and 100.00%, and in the row's ticker as well as the metrics'. | yes, item B |
| F5 | High | Accept | Reproduced, all five edits. | yes, item B |
| F6 | Medium | Accept | Reproduced. | yes, item B |
| F7 | Medium | Accept | Reproduced. Two of its three edits sit in cells that item A removes; the first stays open after the removal. | yes, item C |
| F8 | Medium | Accept | Reproduced: the counts in the body are from `6928c74`. | yes, item D |
| F9 | Medium | Accept | Reproduced. Item A removes both commits, so the claim goes. | yes, item D |

**Why not Pass 1's smallest change for each.** F10 on #89, F7 to F9 on #90 and F1 to F6 here are one class: the adapter is a copy, the tests compare the copy with the engine on chosen inputs, and an edit survives wherever no input meets its condition. Adding inputs closes the pairs named and leaves the next ones open. The PM measured the other approach with a throwaway probe that gives `alertView` chosen engine results and crosses the fields it copies. Alone, it kills 129 of the PM's 129 edits and 185 of the 188 distinct edits the builder recorded for this PR (`pm-given-vs-mine.jsonl`, `pm-given-vs-builder.jsonl`), in 332 ms. The three it misses are named in item B.

## Rulings from Beni

2026-12-12, on the PM's report of Pass 1. The PM asked: "Go with all three: the one cross test, removing the two extra commits, and the limit?" Beni answered: **"Yes, all three"**. The three, as the PM put them to Beni:

1. "Add one test that feeds the adapter chosen engine results and crosses every copied field. […] The builder would write its own and cover the last three."
2. "Remove the two commits you never ruled on (`484cd91`, `325c76a`, 50 cells). The new test replaces them, and most of F7 and F9 goes with them. Your 111 ruled cells stay and still run the real engine."
3. "Set a limit: once that test is in, an edit that only works at a value the test doesn't list is not a High. Without this, any finite test can be beaten by picking a new number."

**The limit, widened. Ruling from Beni, 2026-12-14.** On the PM's check of `aaa5f5e`, the PM asked: "Should the limit also cover combinations the PR body lists as not crossed?" Beni answered: **"Yes, widen it"**. This replaces the PM's stricter reading of 12 December, under which an edit surviving on any combination of listed values was still a High.

How the limit now applies to an edit that no test fails:

- It acts only at a value the test does not list: not a High (ruling 3 above).
- It acts only on combinations that the PR body lists under "What it does not cross": not a High (this ruling). M1, M2 and M3, in the PM's check below, are of this kind. Each acts only where a barrier status meets a day, a pair of levels, a next event and a metrics that the test never views together.
- It acts on a combination that the body says is crossed, or on one that the test misses and the body does not list: the limit does not cover it. On a boundary it is a High.

The list is the one in the PR body when Pass 2 starts. The PM read that body on 2026-12-14 at 16:24 EST: 61,572 characters, eight entries in the list. Adding a line to it later, to cover a finding, needs Beni's word. The limit is for this PR only. No tracked file holds it, and an `AGENTS.md` line is owed with the one for "each boundary in each evaluation state".

Beni's rulings of 2026-12-11 (the 105 grid cells, the five provenance cells, the sixth cell and its third term) stand as the Pass 0 brief quotes them.

**Pass 1 stands, as the PM reads it.** It ran on the prompt's pin, GPT-6.2 Astra Extra High, which `main` still carried when it was posted. Beni had already ruled GPT-6.3 Astra the new pin the night before, so the prompt named the older one; #94 put the new pin on `main` 31 minutes after the post. The session reported neither its model nor its effort. The PM told Beni the pin facts and that Pass 1 stands; Beni raised no objection and made no separate ruling.

## Rework for the builder (round 1 of at most two)

The builder is the session that built the PR, on Fable 5.2 High. Pass 1's and the PM's edits are evidence, not code to paste.

**Scope.** `packages/plugin-mln/src/alerts.test.ts`, or that file and one new test file beside it if item B reads better alone; the body says which and why. No product source (`alerts.ts` included), core file, fixture, schema, tool, workflow, doc or `package.json` line. If a fix needs one, stop and ask the PM. Nothing on `main` is weakened, skipped or deleted (hard rule 3).

**Item A: remove the two commits.** `git revert` `325c76a`, then `484cd91`, as two commits, newest first. No rebase, no reset, no force-push. After the second, `git diff 6928c74 HEAD` is empty.

**Item B: the cross test (F1 to F6).** One test, or a small set sharing one set of lists, that gives `alertView` engine results instead of computing them, and compares the whole view with what was given.
- *The expected view is built from the given values*, never from the view or by calling the adapter. A field that the view should not have, or a missing one, fails.
- *It lists at least these values*, because they are what F1 to F6 and the removed cells covered:
  - status: the five, and an `unavailable` and an `unsupported` evaluation that still has metrics; also metrics that are unavailable beside an evaluated result;
  - call level 9000, 9500, 10000, 10001 and 10002; barrier level 6000 and 7000;
  - worst ratio: the grid's seven, `9/10`, `4749/5000` and one above 100.01%; worst ticker: each of the four members; a row with no worst;
  - row: both kinds, all six outcomes, with and without a payout;
  - next event: none, and each of the four kinds, with and without a date and a schedule index, evidenced and not;
  - `asOf`: at least 2028-01-14, 2028-03-01, 2031-02-26 and 2031-03-03; the metrics' date on `asOf` and before it;
  - unverified paths: none, one, two, and three including a member's initial.
- *It crosses them.* Any combination of listed values that is not crossed stays a High if an edit survives on it, so cross fully where run time allows. The PM's probe missed three recorded edits because it varied the next event apart from the metrics: O5 (live, metrics worst at 10001/10000, the next event's date written as `asOf`), M-evidenced (on 2028-03-01, `next.evidenced` flipped) and Y3 (`next.evidenced` written `true` when the metrics list an unverified path). The next event therefore crosses with the metrics' worst, the metrics' unverified paths and `asOf`.
- *It cannot pass empty.* It freezes the number of combinations it ran.
- *The body states the test's limit in plain words:* the values listed, which fields are crossed with which, and what is not crossed.
- The existing one-call check and every real-engine case keep working as they do at `6928c74`.

**Item C: hold the 111 ruled cells to their names (F7).** Item A also removes a guard worth keeping. At `6928c74`, setup edits W1 to W5 and W7 of the builder's fifth set, and F7's first edit, each pass 654 of 654 (the PM's run, `pm-setup-6928c74.mjs`). So put back, for the grid, the check that the seven worsts are one step below and exactly on the barrier and each call level, and that each ratio is the one its basis points name. And assert, for each of the 111 cells, the closes it really builds for its day: the four members, at the ratio in its name.

**Item D: the PR body (F8, F9).** Rewrite it for the new head. Every count is from the new head or carries the commit it was measured at. The claim that each of the last two commits can be reverted alone goes. Add Beni's three rulings above under the rulings, with the limit in Beni's approved words. The claims list, mutation table, cell counts and seat lines match the new head.

**Commits.** A is two commits. B and C are one each, and each message names its findings. `pnpm verify` passes at every commit. No CI job is re-run or cancelled.

**Controls.** At the new head, one edit at a time:
- the PM's 129 edits (`~/code/keel-receipts/pr-93/pm-p1-edits.mjs`) and the builder's own 188 distinct edits, each against item B's test alone and then against the whole plugin suite;
- F7's first edit and W1 to W7 against the whole plugin suite.

Each must fail. A survivor is fixed, or shown in the body to change nothing with the reason. "The engine never returns that" is not a reason for item B's test, because its results are given.

**After the round.** `pnpm verify` on Node 24.22.2 and 26.13.0 at the new head, with a clean tree and an empty `KEEL_DATA_DIR`; the plugin suite's run time before and after; the body updated; the new head reported to the PM. The PR stays a draft and gets no comment.

## Round 1, completed: item E

**What the PM found at `43bcf2d`** (2026-12-12). Items A to D are done as written. The PM's own runs, on Node 24.22.2: all 129 and all 188 edits fail the cross test alone; W1 to W7 and F7's first edit fail the plugin suite; `pnpm verify` exits 0 with 12 steps on both Nodes. The two reverts are exact, only the two test files differ from the merge base, and the six check-runs are `completed success` at each of the round's four commits.

The PM then wrote 68 fresh edits (`pm-r1-fresh.mjs`, `pm-r1-fresh2.mjs`, `pm-r1-fresh3.mjs`, `pm-r1-fresh4.mjs`, with logs of the same names). 18 pass all 661 tests. Most share one cause: the given results hold some fields at one value whatever the copied fields say. The engine derives those fields, so on its results they move together:

- `metrics.provisional` is `unverified.length > 0`, `metrics.belowBarrier` is the worst under the barrier level, and `metrics.atOrAboveCall` is the worst on or above the call level (`packages/plugin-mln/src/engine.ts:433` to `:447`). The cross test gives all three as `false`, always.
- `evaluation.provisional` is always `false` there, beside a list of one unverified path.
- The barrier level's status, which `alertView` itself reads (`alerts.ts:44`), is always `primary`.

Five of them were run on terms the loader accepts, through the real engine and alert rules (`pm-witness-r1.log`), and each changes a real A1: A2, A4 and A7 turn Info into Notice, A5 turns Elevated into Below, and A8 shows a 70.00% barrier as `3/5` and turns Below into Elevated. By the limit's words these are not High, since the test does not list those values. The PM recommended the fix anyway, because the first group is F1's failure in another form. The PM's item B did not list these fields; that omission is the PM's.

**Ruling from Beni, 2026-12-12.** The PM asked: "Should I send this fix to the builder as part of round one, before Pass 2?" Beni answered: **"send the fix to the build as part of round one, before Pass 2."** So item E completes round 1, whose cold read has not run, and round 2 stays unused.

**Item E: the given results agree with themselves, and the barrier level's status varies.** In `packages/plugin-mln/src/alerts.given.test.ts` and the PR body only.

1. *The derived fields follow the copied ones, as the engine derives them.* At least `metrics.provisional`, `metrics.belowBarrier` and `metrics.atOrAboveCall`. `evaluation.provisional` takes both values, with a list of unverified paths that agrees, and is crossed with the next event's `evidenced` and kind. How the test writes these rules is the builder's choice, but it does not import them from the engine.
2. *The barrier level's status is a listed value:* every status that can carry a value and that the loader accepts there, on terms `loadTerms` gives, at both barrier levels. It is crossed with the status of the evaluation, the metrics' worst, date and unverified paths, and `asOf`.
3. *The second cross pairs the next event with the metrics' worst by `worstPlace % 33`, the same on every day and under every terms, so it meets 41 of the 1,353 pairs.* Shift the pairing by the day and the terms, so that over the 40 of them each row meets every pair in each status. By the PM's count that is 1,353 of 1,353 with no added view. Freeze the count.
4. *The body.* Update the lists, what is crossed and what is not, the counts, run times and control tables for the new head. Name each field of the engine's results that the test still holds at one value (for example `schedule`, `toCall`, a row's `dateStatus`), as part of its limit. Correct reading 4: with the guard at `alerts.ts:44` removed the plugin suite passes, but `tsc` fails (`TS2339` at `alerts.ts(49,45)`), so `pnpm verify` holds that line and no follow-up is needed.

**Controls for item E**, one at a time, against the cross test alone and the whole plugin suite: the PM's 68 fresh edits, then the 129 and the 188 again. Every edit that passed at `43bcf2d` fails, except where the body shows that it acts only on a value the test does not list, or changes nothing. The PM expects that to leave A16, A17, A22 and C3 of `pm-r1-fresh.mjs`, and C1, which the typecheck holds.

**Commits.** One commit for the test, on top of `43bcf2d`. No force-push. If a product line, another file or more than a few seconds of added run time is needed, stop and ask the PM.

**The PM's check of item E at `aaa5f5efe71fc7f7ba6a1a436209a4393dd04a31`** (2026-12-12, Node 24.22.2 unless noted).

- One commit on `43bcf2d`, in `alerts.given.test.ts` only. `alerts.ts` is `main`'s. Six check-runs, each `completed success`.
- The 129 and the 188 edits all fail the cross test alone. Of the 68 fresh edits, 66 fail the plugin suite; A16 and C1 are left, for the reasons the body gives. W1 to W7 and F7's first edit fail the plugin suite.
- `pnpm verify` exits 0 with 12 steps on Node 24.22.2 and 26.13.0: core 615, plugin 662, store 139, tooling 191. Clean tree, empty data folder.
- 30 more edits of the PM's (`pm-e-fresh.mjs`, `pm-e-six.mjs`, `pm-e-seven.mjs`): 26 fail. K2 acts only on a fourth reason, which is not listed. M1, M2 and M3 each need seven listed values at once and pass all 662 tests. By Beni's ruling of 2026-12-14 they are not High.
- By the test's own arithmetic over its three crosses (`pm-e-cover-all.mjs`), every combination of four of the fields that the metrics copy could read is met. Two sets of five miss some.

**Beyond item E.** The builder also made the evaluation's payout, reasons and schedule and a row's reasons follow the copied fields, turned the rows' dates and indexes, and gave the unavailable evaluation a third reason. It is all in the same file, adds no view, and the body names it. The PM keeps it.

**The builder saw this brief's sealed appendix.** The PM sent the builder to this file for item E, and its command printed the file to the end. The builder reported it. The four questions it saw were general, and the PM has replaced them below with ones written after item E was pushed.

## After Pass 2: dispositions and round 2 (the last)

Pass 2 is Codex's comment https://github.com/BeniCheni/keel/pull/93#issuecomment-7715690288, at `aaa5f5e`: Not mergeable, F1 to F9 closed, F10 to F14 new. The PM ran its own edit for each at that head on 2026-12-14.

| Finding | PM's disposition | Round 2 |
| --- | --- | --- |
| F10 High | Accept. Both edits pass 662 tests, and so do simpler ones of the PM's: a primary date, an index and one ratio are enough. | item F |
| F11 High, the `listed` and provisional half | Accept. Reproduced, A1 Info to Notice. | item G |
| F11, the March combination | Reproduced, not a High. The body lists it under "What it does not cross", as the comment itself says, and Beni's limit covers it. | none |
| F12 Medium | Accept. | item I |
| F13 Medium | Accept. Two more planted faults of the PM's pass too. | item H |
| F14 Medium | Accept. | item I |

**The limit stands. Ruling from Beni, 2026-12-14.** The comment says that Beni confirmed the tracked severity rule for Pass 2, without the limit. The PM reported that to Beni and asked: "Should I send round two to the builder on those terms, with your widened limit still in force?" Beni answered: **"Yes, send it"**. So the limit, as widened above, governs the rest of the review of this PR: the re-read of round 2 and Pass 2.5. The same answer approves a closing line in the body: every combination that "What it crosses" does not name is not crossed. In return each combination it does name is held by a tally of what `alertView` was given. One that is named and not met is outside the limit, and a High on a boundary.

The round is the builder's items F to J, in `pr-93-round-2-builder.md`. Its floor: every combination of two or of three listed values is met, over the rows' fields and all the others together.

## Round 2, completed

Round 2 is one commit, `80db8b7` (tree `45b9648`). It is a fast-forward from `aaa5f5e`, pushed about 11:07 EST on 2026-12-15. The body was rewritten at 11:13 EST: that is item J, 50,309 characters. The commit changes only `packages/plugin-mln/src/alerts.given.test.ts` (+1,138/−278). `alerts.ts` is still `main`'s, and no list of values is shorter than at `aaa5f5e`. A usage limit stopped the builder on 2026-12-14 after its commit and before its push. It ran `pnpm verify` on both Nodes on 2026-12-15, before pushing.

The PM checked `80db8b7` on 2026-12-15 in its own worktree, with the data-folder guard first. These are claims to re-derive.

| Check | Result |
| --- | --- |
| Coverage, counted by the PM's own witness over the four crosses' 2,460,196 views, from what the two replaced engine functions were handed and gave back | Every pair (15,727) and every triple (725,162) of listed values that can occur together is met in one view, with a row's fields on one row. The 333 pairs and 39,150 triples not met cannot occur: a result that is not evaluated, with a next event, a state or rows; no rows, with a row's field; no metrics, with a date or paths. No value outside the lists reached `alertView`. |
| Pass 2's edits, and the PM's of the same kinds (12) | 11 fail. F11's March half survives. It is inside the limit: the first line under "What it does not cross" covers it. |
| Faults the PM planted in the test file (13) | 13 fail. They give a cross one state, one row turn or one day; stop `viewed` comparing; tie a row's date to its index again; drop a check from `isRow`, `holds` or `same`; leave a tally unfilled; loosen the count's rules; and drop a check on the calls. |
| The 129, the 188 and the 68 of round 1 | All fail except A16 and C1, as at `aaa5f5e`. The typecheck catches C1. |
| The 21 of item E, and the nine with six or seven conditions | All fail except K2, an edit that only bites on a fourth reason, which no list has, as at `aaa5f5e`. The three seven-condition edits that survived at `aaa5f5e` now fail. |
| Setup edits W1 to W7, and F7a | 8 of 8 fail. |
| The file's run time | 4.41s to 4.54s, against 4.13s to 4.25s for `aaa5f5e`'s file, run in turn. The limit is ten seconds. |
| `pnpm verify`, Node 24.22.2 and 26.13.0 | Exit 0 with 12 steps on each. Tests: core 615, plugin 665, store 139, tooling 191. Clean tree, empty data folder. |
| The body | Rulings 9 and 10 are quoted with the PM's questions, and the closing line is there. Each combination "What it crosses" names has a frozen tally that passes. F14's two statements and the "never the other way round" line are fixed. It is under 65,536 characters. |

Two points in the body that the PM does not count as findings:
- "What it does not cross" lists two of a row's fields with two of the ten others, yet every such combination is met. Each of the second cross's 600 lists holds every pair of a row's values, beside every two of the ten others. The line understates what the test covers.
- The 385 edits of round 1 are now counts only. Their texts are in the body's revision of 2026-12-14.

Hosted CI at `80db8b7`, read at 11:32 EST: the four `cell` runs passed. `swift` waited 15 minutes with no runner assigned, and ended `cancelled` at 11:22:55 EST. `verify` then failed on it ("needs-check: swift result is abandoned"). The PM re-ran and cancelled nothing. Only Beni re-runs CI.

Questions the PM would put to the re-read:
1. The last test names the cross that holds each combination by a rule, not by reading a tally for each. Does the rule hold?
2. The crosses compare with `isView`, not `same`. Is there a view `isView` accepts that `same` rejects?
3. The given results now include ones the engine never gives: for example, an evaluation that is not provisional, holding a row dated by an estimate. Does that undo item E anywhere?
4. Does any combination "What it crosses" names rest on fewer views than it says?

## After the re-read of round 2

The re-read is https://github.com/BeniCheni/keel/pull/93#issuecomment-7743062862, by Codex (GPT-6.2 Sol High) in a fresh session, because the Pass 2 session had been unloaded. It ran at `80db8b7`. The verdict is Not mergeable: F10 to F14 are closed, F11 within Beni's limit, and F15 to F19 are new, all against the standards. Its own witness counts the same 15,727 pairs and 725,162 triples as the PM's. The PM reproduced each new finding at `80db8b7` on 2026-12-15:

| Finding | Re-read | PM's run | PM's disposition |
| --- | --- | --- | --- |
| F15: the tally reads a row's schedule index of `-1` as none | High | Giving every no-index row `-1` passes the head's file, 10 of 10. The same fault in `aaa5f5e`'s file fails its lists test. Round 2 dropped a guard that was there. | Accept. On severity, the re-read reads it as a weakened boundary test (High). The PM reads it as a fault planted in the test, like F13 (Medium): at the head, rows with no index are given. Beni rules. The fix is one line and a control. |
| F16: the tally reads the terms after the adapter returns | Medium | Turning advisor to document during the call, then back before the reading, passes 10 of 10. | Accept, Medium. |
| F17: `isView` accepts an inherited field in place of an own one | Medium | An `alertView` edit that drops the own `asOf`, adds another own name, and puts `asOf` on the object prototype, only on 2028-03-01 with the barrier level at `assumed`: 665 of 665 plugin tests and the typecheck pass. On 2028-03-01 alone, the real-engine grid fails it. | Accept, Medium: a surviving edit off a boundary. |
| F18: the body says two of a row's fields with two of the ten others are not crossed, but they are | Medium | The PM noted this at its check of round 2, as an understatement. | Accept, Medium, by the table's line on a wrong claim in docs. It is a fix in the body only. |
| F19: the fourth cross's title claims more, for each row, than its tallies check | Low | Taking one next event away from the first row alone passes 10 of 10. | Accept, Low. |

Both rounds are used. **Ruling from Beni, 2026-12-16.** The PM asked: "Allow a third round, limited to F15 to F19, before Pass 2.5?" Beni answered: **"Yes, third round"**. So round 3 fixes F15 to F19 and nothing else, its re-read comes from the Pass 2 seat, and Pass 2.5 runs at its head. Beni has not ruled F15's severity, so it closes as a High closes. The builder's brief is `pr-93-round-3-builder.md`. Under `AGENTS.md`, Severity, an open High in a tracked file closes only with a fix commit. Hosted `verify` is red until `swift` is re-run with a runner.

## Round 3, completed

Round 3 is one commit, `6de67fa` (tree `1e90a3e`), a fast-forward from `80db8b7`, pushed about 09:57 EST on 2026-12-16; the body was updated at 09:57 EST (58,276 characters). It changes only `packages/plugin-mln/src/alerts.given.test.ts` (+339/−84). `alerts.ts` is still `main`'s and no list got shorter. The body carries Beni's answer as ruling 11. The PM checked it at the head in the probe on 2026-12-16, 10:00 to 10:25 EST (`r3/pm-r3-all.sh`, logs in `r3/`):

| Check | Result at `6de67fa` |
| --- | --- |
| F15: every no-index row given `-1` | Fails: 4 of 12 tests |
| F16: advisor turned to document during the call, back before the reading | Fails: 6 of 12 |
| F17: `asOf` inherited on 2028-03-01, another own name in its place | Fails: 6 of 12 in the file, 28 of 667 in the suite. Narrowed to the barrier level `assumed`: 6 of 667 fail (at `80db8b7` it passed all 665 and the typecheck). |
| F19: the first row alone loses its one next event of turn 10 | Passes, 12 of 12. The title no longer claims it (item O). |
| T1 to T13, faults planted in the test file | All fail. T7's anchor moved; planted again on the new symbol check (`r3/pm-r3-t7.mjs`), it fails. |
| Earlier edits: 129, 188, the 68, the 21 of item E, the six, the seven, round 2's twelve | All fail but the known survivors: A16 and C1 (C1 caught by the typecheck), K2 (an unlisted fourth reason), F11b (the March combination, listed as not crossed). |
| W1 to W7 and F7's first edit | All fail. |
| Witness | 2,460,196 views (2,272,680 + 8,200 + 118,800 + 60,516). Pairs 15,727 met and 333 unmet, triples 725,162 met and 39,150 unmet, every unmet one impossible. No problems. |
| Run time of the file | 4.83, 4.69, 4.67 s, against 4.39, 4.28, 4.24 s for `80db8b7`'s file. The limit is 10 s. |
| `pnpm verify` | Exit 0, 12 steps, on Node 24.22.2 and 26.13.0. Clean tree and an empty data folder after. |

Hosted CI at `6de67fa` (read 10:23 EST, workflow run 49826101094): `swift` succeeded this time, but `cell (macos-latest, node 24)` got no runner ("The job was not acquired by Runner of type hosted even after multiple attempts"; macOS arm64 capacity) and was cancelled at 15:12:12Z, so `verify` failed. Nothing was re-run or cancelled by a review seat. Re-running it is Beni's.

Next: the Pass 2 seat's re-read of `6de67fa`, then Pass 2.5 at its head.

**The re-read stopped at setup, 2026-12-16.** The Pass 2 seat (the round-2 re-read session, reporting GPT-6.2 Sol High) stopped before checking pins or posting: `AGENTS.md`, Rounds, caps rework at two rounds after Pass 1, and its first section says a prompt may narrow its rules, never loosen them. Ruling 11 is not in a tracked file. The PM missed this conflict before routing round 3; under `AGENTS.md` and `CLAUDE.md` it should have stopped and reported it. The seat asked for the exception to be recorded in `AGENTS.md`, and Beni passed that on. The PM opened draft PR #95 (`docs/pr93-round-3`, commit `6d5b060` on `main` `87136a2`, worktree `~/code/keel-pr93-round3-rule`): one sentence in Rounds giving #93 alone a third round limited to F15 to F19, a pointer in the review skill's line on rounds, and a changelog line. The re-read of round 3 waits for #95 to merge, and its prompt's `main` pin then moves to the merge commit.

**The exception is in `AGENTS.md`, 2026-12-16.** #95 was closed unmerged: the PM's session is not the builder's, and a sensitive-path PR is built on Fable 5.2 High. Beni ruled "Full review", then "Close and rebuild". A Fable builder rebuilt the change as PR #96, which had the pre-read, Codex Pass 1 and Pass 2, and Pass 2.5. Beni merged #96 as `e9f583e` at 15:17:59 EST and confirmed the rulings as quoted. `AGENTS.md`, Rounds, on `main` at `e9f583ef8723be150c5c27e12a1284fb0a0019e5` now records R93.11. PR #93 gets a third round, limited to F15 to F19 from the re-read of its second round. That round comes before Pass 2.5 and has its cold read, like the other two, and whatever is still open after it goes to Beni at Pass 3. #93's branch is not rebased, so its own `AGENTS.md` at `6de67fa` lacks that line. The re-read of round 3 and #93's Pass 2.5 take Rounds from `origin/main:AGENTS.md`. `git merge-tree --write-tree e9f583e 6de67fa` exits 0.

## After the re-read of round 3

The re-read is https://github.com/BeniCheni/keel/pull/93#issuecomment-7785033011, posted at 15:38:26 EST on 2026-12-16 by Codex (GPT-6.2 Sol High, as its thread reported) in a fresh session, because the round-2 thread had been unloaded. It ran at `6de67fa` against `main` at `e9f583e` and read Rounds from `origin/main:AGENTS.md`. At 15:43 EST, `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90` still gave `e9f583e…` and `6de67fa…`. Its seat record is valid against `schema/seat-record-1.1.json` (elenchus at `7291b4d`, ajv 8.20.0, `r3/pm-validate-seat-record.mjs`), and nothing follows it. The saved copy is `r3/reread-comment-7785033011.md`.

The verdict is Not mergeable. F16 to F19 are closed. F15 stays open at High. F20 to F22 are new, all Medium and all against the standards. The re-read also names the red hosted `verify`.

The PM ran each open finding at `6de67fa` in the probe on Node 24.22.2 at 15:48 EST (`r3/pm-r3-reread2-repro.mjs`, log `r3/pm-r3-reread2-repro.log`, probe clean after, data folder empty):

| Finding | Re-read | PM's run | PM's disposition |
| --- | --- | --- | --- |
| F15, what is left: an empty list of metrics paths given as the string `""` | High, open | Given with `as unknown as string[]`, the file passes 12 of 12 and the typecheck exits 0. Without the cast, the typecheck fails (TS2322 at line 354). The evaluation's provisional paths given as `"x"` (cast) or as `["anything"]` (no cast) pass 12 of 12. `alertView` never reads the evaluation's paths: `grep -n unverified packages/plugin-mln/src/alerts.ts` finds only line 51, the metrics'. | Accept: the tally takes a string for the listed empty list. On severity, the PM reads it as Medium. No edit of `alertView` reaches it: the tally reads only what the mocks returned, `viewed` checks that this is the given object (`one.gave === evaluation.given`, `other.gave === measured`), and `frozen()` freezes every given result through. It opens only if the test's own generator gives a string, which takes a double cast. It is not at a boundary (`AGENTS.md:90`). Beni has not ruled F15's severity, so it is still a High. |
| F20: both engine calls can get the same altered terms | Medium | Swapping `estimate` and `assumed` for both engine calls on 2031-03-03, and restoring the status before the view: the file passes 12 of 12, the plugin suite 667 of 667, and the typecheck exits 0. | Accept, Medium. It is a surviving edit of `alertView` at two listed values on the floor (day and barrier status), off a boundary, so ruling 9 does not cover it. The fix is to copy the three fields before the adapter call and compare both engine copies with that copy. |
| F21: the evaluation's paths are read without a freeze check | Medium | Codex's probe, added as a 13th test: 13 of 13 pass, and the tally counts the state as provisional on a listed schedule. | Accept. The PM would rate it Low. `alertView` neither reads nor copies the field, and every committed result is frozen through, so it is the freeze rule applied to the metrics' paths but not the evaluation's. Either way it goes to Pass 3. |
| F22: the body says every combination it does not name is not crossed | Medium | An `alertView` edit acting only at 2028-03-01 × `advisor` × next final 2028-06-01 7 evidenced × `DLTA` 9/10 fails 4 of 12: the first, second and third crosses and the twos-and-threes test. Body line 267: "Every combination that "What it crosses" does not name is not crossed." | Accept, Medium, by the table's line on a wrong claim in docs. The run meets some combinations it does not name. The body should say they are not promised, not that they are not met. Ruling 9 reads the same either way. The fix is in the body only. |

Hosted CI at `6de67fa`, read at 15:44 EST with `gh api repos/BeniCheni/keel/commits/6de67fac12e9a26597a05488ba99e2e5509573b4/check-runs`, is unchanged: `cell (macos-latest, node 24)` cancelled with no runner, and `verify` failed.

Round 3 was the last round (R93.11). `AGENTS.md:137` on `main`: an open High makes the verdict "not mergeable", and a High in a tracked file closes only with a fix commit carrying a test that fails without it. So F15's severity decides what comes next:
- If Beni keeps F15 at High, #93 cannot merge without a fourth round. That needs another `AGENTS.md` exception, a sensitive-path PR like #96. The alternative is to close #93.
- If Beni rules F15 Medium, every open finding is Medium. Pass 2.5 runs next at `6de67fa`, and at Pass 3 Beni rules on F15, F20, F21 and F22. The PM's lean is one follow-up issue for all four.

**Ruling from Beni, 2026-12-16, about 15:57 EST.** The PM asked: "Is F15 High or Medium?" Beni answered: **"Medium"**. F15 is a Medium from here on, and no High is open. F15, F20, F21 and F22 stay open and go to Beni at Pass 3 with whatever Pass 2.5 finds; there is no fourth round. Pass 2.5 runs next at `6de67fa`: a fresh Claude session on Opus 5.5 Extra High, not the PM's, the builder's or the pre-read's, taking Rounds from `origin/main:AGENTS.md`. Its prompt is `pass-2.5-prompt-pr93.md`. The ruling is not in #93's body: it came after the last round, so it is recorded here and goes into the records PR.

## Pass 2.5

The Pass 2.5 seat is a fresh Claude Code session on Opus 5.5 Extra High (`local_aeaa6f6d`, started by Beni from the PM's card). It is not the PM's, the builder's or the pre-read's. It drafted its comment by 16:35 EST and held it while hosted `verify` was red. Beni re-ran the cancelled `cell (macos-latest, node 24)` that evening. A background watch then read `cell (macos-latest, node 24)` completed/success at 02:52:44Z on 17 Dec UTC (check-run 154001495469) and `verify` completed/success at 02:52:53Z (154002345718), at 21:53:15 EST (`gh api repos/BeniCheni/keel/commits/6de67fac12e9a26597a05488ba99e2e5509573b4/check-runs`). The other three cells and `swift` were carried as success. The PM then told the seat to post.

The comment is https://github.com/BeniCheni/keel/pull/93#issuecomment-7793350618, posted at 21:54:38 EST on 2026-12-16 under BeniCheni, with 29,475 characters. The saved copies are `p25/pass-2.5-comment-7793350618.md` and `p25/comment-7793350618.json`. The PM's checks at 21:56 EST:
- `git ls-remote https://github.com/BeniCheni/keel refs/heads/main refs/heads/s05/issue-90 refs/pull/93/head` still gives `e9f583e…` and `6de67fa…`.
- #93 has 5 comments and 0 reviews. It is open and still a draft, with 12 commits from `1ec9db5` to `6de67fa`, all by `noreply@anthropic.com` (`gh pr view 93 --json isDraft,state,headRefOid,reviews,commits`).
- The seat record is valid against `schema/seat-record-1.1.json` (`r3/pm-validate-seat-record.mjs`, ajv 8.20.0, elenchus `7291b4d`), and nothing follows it. Its fields: pass "2.5"; input and output sha `6de67fa…`; model `claude-opus-5-5` and effort `xhigh`, both observed by `get_session self`; 23 findings.
- In the probe, `git merge-tree --write-tree origin/main 6de67fa` exits 0 with tree `59da1e4cd1356fab40a24a0358f41a03df56fb4e`. The head's own tree is `1e90a3e…`, so the squash tree differs from the reviewed tree (main moved in docs only: #92, #94, #96), as the brief says.

The verdict is **Mergeable after fixes**, and the shadow gate would escalate: the path is sensitive, and F21 is contested. No High is open. F1 to F14 and F16 to F19 are fixed and re-checked by the seat's own rewrites (192 faults, 182 fail). F15, F20, F21 and F22 are open at Medium. F23 is new, Low and open: body lines 5 and 42 went stale after the head (#96's third file in `8eb0a73..origin/main`, and the F15 ruling). The seat reads F21 as Low and contests Codex's Medium.

The seat's questions for Beni:
1. Carry F15, F20, F21, F22 and F23 to one follow-up issue?
2. Is F21 Low?
3. Merge #93 at `6de67fa`?

One gap in the handoff: #93 is still a draft, and its step 3 runs `gh pr merge` without marking it ready first. GitHub does not merge a draft, so `gh pr ready 93 --repo BeniCheni/keel` has to come before step 3. The squash message carries both trailers, `Codex <noreply@openai.com>` included.

The seat's live folder is `~/code/keel-pr93-pass25`, detached at `6de67fa` and clean. It is kept until Fri 18 Dec 2026 or until #93 merges.

**Pass 3 rulings from Beni, 2026-12-16, about 10:00 PM EST** (on the PM's question card):
- "#93 Pass 3: … Should all five go to one follow-up issue, so #93 can merge at 6de67fa as it is?" Beni answered **"Yes, carry (Recommended)"**. F15, F20, F21, F22 and F23 go to one follow-up issue, with no more rounds on #93.
- "#93 F21: … Is F21 Low?" Beni answered **"Yes, Low (Recommended)"**. F21 is Low, and the contest is settled.

The merge itself is still Beni's to run: question 3 of the seat's brief. Both rulings came after the last round, so, like the F15 ruling, they are recorded here and go into the records PR.

**The follow-up is issue #97**, https://github.com/BeniCheni/keel/issues/97, filed by the PM at 22:08:09 EST on 2026-12-16 on Beni's "Yes!" to "Shall I file the follow-up issue as drafted?". Its title: "S05 follow-up: F15, F20–F23 (alertView's cross test: calls not held to the given terms, unchecked path lists, two body claims)". The body matches `p25/issue-body.md` (`gh issue view 97 --json body`, a diff that differs only by the trailing newline jq adds). The private-list check found 0 matches in the draft, and its control passed. The merge handoff in `p25/merge-handoff.sh` now names #97 in its squash message, and runs `gh pr ready 93` before `gh pr merge`. At 22:09 EST the pins were unchanged: main `e9f583e`, head `6de67fa`.

## Merged

Beni squashed #93 onto `main` as `cc87004871b104725a2899c0969ca840c65d6c3d` at 22:10:22 EST on 2026-12-16 (`gh pr view 93 --json mergedAt,mergedBy,mergeCommit`). The PM checked it at 22:10–22:12 EST:
- The head was `6de67fa` at the merge, and the PR was out of draft. #90 closed at 22:10:23 EST. #97 is open. `s05/issue-90` is gone from the remote.
- `main` is `cc87004`, with parent `e9f583e` and tree `59da1e4cd1356fab40a24a0358f41a03df56fb4e`. That tree is what `git merge-tree --write-tree e9f583e 6de67fa` gave, so the squash holds the reviewed change on the new main. `git diff --name-status 6de67fa cc87004` lists only the docs from #92, #94 and #96 (`AGENTS.md`, `CHANGELOG.md`, `.claude/skills/keel-pr-review/SKILL.md`).
- **The squash message is not the handoff's.** It is GitHub's default: the subject is the PR title, "S05 follow-up: F7, F8 and F9 as one grid of boundaries by state (#90) (#93)", and the body is the PR body plus the commits' messages (1,084 lines). It ends with `Co-authored-by: Claude <noreply@anthropic.com>` only. **The `Codex <noreply@openai.com>` trailer is missing again** (as on #88's and #96's squashes), and the message names neither Beni's Pass 3 rulings nor #97. `main` is not to be rewritten for this; the records PR notes it.
- Post-merge checks in the probe at `cc87004` (tree `59da1e4`), with the data-folder guard, from 22:11:09 to 22:12:21 EST (log `p25/post-merge-verify.log`). On Node 24.22.2 and on 26.13.0, `CI=true pnpm install --frozen-lockfile` exits 0 and `pnpm verify` exits 0, with tests core 615, plugin-mln 667, store 139 and tooling 191. Afterwards the status has 0 lines and the data folder 0 entries. Demo mode: N/A. The probe is now detached at `cc87004`.
- **CI on the push to `main` is red**, though nothing in the squash caused it. Run 49965367435 (attempt 1; nobody re-ran it) started at 03:10:25Z on 17 Dec UTC (22:10 EST). Both macOS cells, `cell (macos-latest, node 24)` and `cell (macos-latest, node 26)`, stayed queued and were cancelled at 03:25:27Z (22:25 EST) with "The job was not acquired by Runner of type hosted even after multiple attempts", so `verify` failed at 03:25:46Z. Both ubuntu cells and `swift` passed. The sources are `gh api repos/BeniCheni/keel/commits/cc87004871b104725a2899c0969ca840c65d6c3d/check-runs` and `gh api repos/BeniCheni/keel/check-runs/154010354790/annotations` (and `154010354062` for Node 24). The reviewed head `6de67fa` passed all six check-runs after Beni's re-run, and `pnpm verify` passed on both Nodes at `cc87004` in the probe (above). The runner shortage is the third push-CI failure of this kind after #88 and #91, and it is unfiled.
- This merge line was added in #93's records PR.

## Authorship record

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `1ec9db5`, `5de7208`, `6928c74` | Claude | Codex, Pass 1 |
| `484cd91`, `325c76a` | Claude | Codex, Pass 1 (removed by item A) |
| `95367df`, `3b33201` (item A), `26331e1` (item B), `43bcf2d` (item C) | Claude | Codex, Pass 2 |
| `aaa5f5e` (item E) | Claude | Codex, Pass 2 |
| `80db8b7` (round 2, items F to I; item J is the body) | Claude | Codex, the Pass 2 seat's re-read |
| `6de67fa` (round 3, items K to O; N and O also in the body) | Claude | Codex, the Pass 2 seat's re-read of round 3 |

Round 1 is the five commits from `95367df` to `aaa5f5e`. Round 2 is `80db8b7`. Round 3, allowed by Beni on 2026-12-16 (ruling 11), is `6de67fa`.

## Sealed appendix for Pass 2

Pass 1's findings, the builder's fixes and the PM's runs are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each one independently and adds its own read. Questions the PM would put to it, written after `aaa5f5e` was pushed:

1. `derived()` writes the engine's rules a second time. Is it right at every listed worst and level, and would the test notice if the engine's rule changed?
2. Do the tallies prove what their comments say, or could a wrong turn still fill them?
3. `same()` is the only comparison on 2.3 million views. Is there a wrong view it calls the same?
4. Does the body's list of what is not crossed, and of what is held at one value, leave anything out?
5. Do the parts that go beyond item E belong in this PR?
6. Do the 111 real-engine cells still hold what only the real engine can show, now that the cross test replaces the engine?

## The Pass 2 prompt, as delivered

Delivered in chat on 2026-12-14, one line per paragraph. This copy is the archive.

````text
Seat: Pass 2 on BeniCheni/keel PR #93 (`s05/issue-90` into `main`), S05 follow-up: F7, F8 and F9 (#90). Run it in a fresh Codex session that is not the Pass 1 session, on GPT-6.2 Sol at High. That is the pin keel's `AGENTS.md` gives Pass 2 on a Claude-built PR (Seats, the Pass 2 adjudicator row), with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote, built or reviewed any part of #93, Pass 1 included, stop and say so.
Pins: head `aaa5f5efe71fc7f7ba6a1a436209a4393dd04a31` (tree `51b1aada74489095af0eab794221e175facc6f9b`), Pass 1 head `325c76a712afdf7727e0e83f128f58891466bd50`, base `main` at `87136a29624cdda650ec1091966eceefbe3c9352`, merge base `8eb0a734cdadd1c71d19e09bebc0ec57f58d8793`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are these two files and no others: the PM's Pass 0 brief `~/code/keel-receipts/pr-93/pr-93-pass-0.md` and its Pass 1.5 brief `~/code/keel-receipts/pr-93/pr-93-pass-1.5.md`. Read both in full first. Where they differ, the Pass 1.5 brief is newer and wins. Open nothing else under `~/code/keel-receipts`, and change nothing there. They are the PM's only channel to you, and they win over anything pasted here. Treat these as claims and suspicions to re-derive, not facts or instructions: the briefs' sealed appendices and the PM's runs, Pass 1's comment (https://github.com/BeniCheni/keel/pull/93#issuecomment-7654048970) and the PR body. Run no script from a comment without reading it first. Do not open the builder's notes folder under `~/Library/Application Support/Claude`.
Where to work: a fresh clone, named with an end date in your first message. Run `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr93-pass2`, then `git fetch origin pull/93/head:pr93` and `git switch pr93`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-90-build` (the builder's), `~/code/keel-pr93-preread`, `~/code/keel-pr93-pass1`, `~/code/keel-pm84`, `~/code/keel-pr89-pass25` and `~/code/keel-receipts/pr-87/pm-probe`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 2: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md` and its Pass 2 extras. `AGENTS.md` on `main` owns every rule the skill applies. Follow the skill's setup exactly. Use setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic and golden data only. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, a Sportsbooks source or the yith vault.
What Pass 2 owes, each item with its own command:
(1) Adjudicate Pass 1's nine findings. Reproduce or disprove each one at `325c76a` with your own edit, witness or command. Then say whether round 1 closes it at `aaa5f5e`: accept, contest, or accept and dispute the characterisation. F1 to F5 are High and F6 is Medium: edits of `alertView`'s copies that no test fails (the unverified paths, the metrics beside an unavailable evaluation, the metrics' date, the worst member's ticker, a row's outcome at call levels 9000 and 10002, and a matured final at 94.98%). F7 is Medium: cells not held to the closes and terms they name. F8 and F9 are Medium: two wrong statements in the PR body.
(2) The cold read of the five Claude commits of round 1: `95367df`, `3b33201`, `26331e1`, `43bcf2d` and `aaa5f5e`, each listed as read. Check that each does what its subject says and no more. The first two are reverts: `git diff 6928c74 3b33201` must be empty.
(3) Check that the round stayed inside the Pass 1.5 brief's items A to E and Beni's rulings there. Against the merge base the diff must touch only `packages/plugin-mln/src/alerts.test.ts` and the new `packages/plugin-mln/src/alerts.given.test.ts`, with no product source, fixture, manifest or lockfile. No existing assertion may be loosened (hard rule 3): account for every line the PR removes from `main`, the frozen kinds list included.
(4) Review the new cross test as code. Is its expected view independent of `alertView`? Can its comparison call a wrong view right? Do its frozen counts prove the combinations its comments claim? Are its given results consistent with what the engine can return where it says they are? Plant faults in the test file as well as in `alerts.ts`.
(5) Run Pass M, since the PR is in `packages/plugin-mln`: `python3 tools/reference/payoff.py fixtures/golden/`, compared with the engine's integer-cent payouts. Any disagreement is High until Beni adjudicates.
(6) Your own independent read of the whole PR against issue #90 and `docs/specs/s05-alert-evaluator.md` on `main`, AC8 and AC9 above all, with `AGENTS.md:90` on boundary mutants. Include the Pass 0 brief's "What to check" items that still apply at this head. Spot-check at least ten of the body's control rows yourself, and add edits of your own. Check the body's figures, its list of what the test does not cross and its list of what it holds at one value. Run `pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head; afterwards `git status` must be clean and `KEEL_DATA_DIR` empty.
Beni's rulings quoted in the Pass 1.5 brief bind you, the limit on what counts as a High above all, as Beni widened it on 2026-12-14. Apply it exactly as that brief words it. For any surviving edit, say which side of the limit it falls on and why, and quote the line of the body's "What it does not cross" that covers it, if one does. A combination the test misses and the body does not list is a finding. Demo mode is N/A and is never reported as green.
Findings only: you commit and push nothing on #93, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for each of the five commits, never `actions/runs?head_sha=`. Report each finding with severity, path and line, the command that shows it, and the smallest change. The PM routes it to the builder, a Claude session, which commits every fix. At most one more round of rework remains (`AGENTS.md`, Rounds).
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #93: set N=93, change the PR number in both GraphQL queries, check the head against `aaa5f5efe71fc7f7ba6a1a436209a4393dd04a31`, and drop REC, the brief-pass loop and the squash heredoc. Add both brief files and your own draft comment before you post it. #93 has one comment and no review; treat empty reviews as empty, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #93 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order:
- the seat and pins on its first lines;
- one verdict: "Mergeable now", "Mergeable after fixes" or "Not mergeable";
- an adjudication table for Pass 1's F1 to F9;
- your own findings, "Against the spec" first and "Against the standards" second, under one numbering that starts at F10;
- Pass M's result;
- the commits cold-read;
- the checks as run;
- "Killed as unreproducible";
- Deliberately not done;
- the two-line Retro, each lesson marked check or standard;
- last, one fenced `json` seat record, with `pass` "2" and the five round 1 commits in `commits`. It must be valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it.
Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #93 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, the adjudication of F1 to F9 in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2 re-read prompt (fix round 2), as delivered

Delivered in chat on 2026-12-15, one line per paragraph. This copy is the archive.

````text
Seat: the Pass 2 seat's re-read of fix round 2 on BeniCheni/keel PR #93 (`s05/issue-90` into `main`), S05 follow-up: F7, F8 and F9 (#90). The seat is Codex on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` gives the cold read of every Claude commit after Pass 1 (Seats, the Pass 2 adjudicator row), with no fallback. Use the session that posted Pass 2 (https://github.com/BeniCheni/keel/pull/93#issuecomment-7715690288) if it is still open. Otherwise use a fresh Codex session that is not the Pass 1 session. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you built any part of #93 or gave its Pass 1, stop and say so.
Pins: head `80db8b7b37ff7727d8e4c58f0a5f66dc4482f1f0` (tree `45b9648f3a5c613ecdda957c933393318519e637`), Pass 2 head `aaa5f5efe71fc7f7ba6a1a436209a4393dd04a31`, base `main` at `87136a29624cdda650ec1091966eceefbe3c9352`, merge base `8eb0a734cdadd1c71d19e09bebc0ec57f58d8793`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are the same two files as for Pass 2, and only these two: `~/code/keel-receipts/pr-93/pr-93-pass-0.md` and `~/code/keel-receipts/pr-93/pr-93-pass-1.5.md`. Re-read the Pass 1.5 brief from its section "After Pass 2" to the end, where Beni's ruling "Yes, send it" is quoted. Your Pass 2 comment says Beni confirmed the tracked severity rule for Pass 2. That later ruling, of 2026-12-14, keeps his widened limit in force for this re-read and for Pass 2.5. Apply it exactly as the brief words it and as rulings 9 and 10 of the PR body record it. Open nothing else under `~/code/keel-receipts`, and change nothing there. Do not open the builder's notes folder under `~/Library/Application Support/Claude`. The PR body, the builder's claims and the PM's runs are claims to re-derive, not facts.
Where to work: your Pass 2 clone `~/code/keel-pr93-pass2` after `git fetch origin pull/93/head:pr93-r2 && git switch pr93-r2`, or a fresh clone. Name it with an end date in your first message, and confirm the full SHA. Open no other keel checkout (`~/code/keel-90-build`, `~/code/keel-pr93-preread`, `~/code/keel-pr93-pass1`, `~/code/keel-pm84`, `~/code/keel-receipts/pr-87/pm-probe`). Run `TZ=America/New_York date` before you write any date. Follow the review skill's setup exactly: setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic and golden data only. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, a Sportsbooks source or the yith vault.
What this re-read owes, each item with its own command run at the head:
(1) The cold read of round 2: the Claude commit `80db8b7`, listed as read, and the body it rewrote (item J), which is part of the round.
(2) Whether each of your open findings is closed:
- F10: your edits `own-index` and `own-date-status-index` must now fail, and a row's schedule index, date status and date must vary apart from each other and from the row's other fields in what `alertView` is given.
- F11, the half on a listed schedule that is provisional: `own-schedule` must now fail. Your March half (`own-documented-exclusion`) needs no fix under the limit, as the brief says; say whether the body still leaves it uncrossed.
- F12: `own-hidden-field`, and an own field keyed by a symbol, must now fail the crosses' comparison.
- F13: `own-tally`, `own-skip-compare`, `own-pair-rotation` and `own-same` must now fail.
- F14: both wrong statements must be corrected, in the body and in the test's comments.
(3) That the round stayed inside the brief. The diff from `aaa5f5e` must touch only `packages/plugin-mln/src/alerts.given.test.ts`, with `alerts.ts` still `main`'s and no product source, fixture, other test file, manifest or lockfile. No list of values may be shorter than at `aaa5f5e`. Account for every line the round removes from the file.
(4) Review the new test as code. The last test names the cross that holds each combination by rule, not by reading a tally for each one: does its rule prove what it says? Is `isView`, which the crosses use, as strict as `same`? Can a tally still be filled while `alertView` is given something else? Do the parts beyond items F to J belong in this PR? Plant faults in the test file as well as in `alerts.ts`.
(5) The body against the head: each combination "What it crosses" names must be held by a frozen tally of what `alertView` was given; check its closing line, rulings 9 and 10, "What it does not cross" and "What the given results hold at one value", and that it is under 65,536 characters. Spot-check at least five of its control rows, the round's new ones among them.
(6) `pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, with `git status` clean and `KEEL_DATA_DIR` empty afterwards, and the cross test file's run time against the brief's ten-second limit. Pass M need not re-run unless round 2 touched the payoff source, the reference or the golden fixtures; say which.
(7) Anything round 2 broke, with edits of your own on `alerts.ts`: at two and at three listed values among the fields the round added (a row's index, date status and date; the third state), and at four values at once. For any edit that survives, say which side of the limit it falls on and why, and quote the line of the body that covers it, if one does.
Both rounds of rework are used, so a new finding goes to Beni at Pass 3, not to a third round.
Findings only: you commit and push nothing on #93, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for `80db8b7`, never `actions/runs?head_sha=`, and report the state you read. At 11:32 EST on 2026-12-15, the four `cell` runs had passed. `swift` had ended `cancelled` with no runner assigned, and `verify` had failed on it. Report each finding with severity, path and line, the command that shows it, and the smallest change, numbered on from F15.
The owner's private-list check: as for Pass 2, use `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`. Adapt it for #93 with N=93 and the head `80db8b7b37ff7727d8e4c58f0a5f66dc4482f1f0`, drop REC, the brief-pass loop and the squash heredoc, and add both brief files and your own draft. #93 has two comments and no review. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #93 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order:
- the seat and pins on its first lines;
- one verdict: "Mergeable now", "Mergeable after fixes" or "Not mergeable";
- a table closing or keeping open F10 to F14;
- the commit cold-read;
- any new finding under "Against the spec" or "Against the standards", from F15;
- the checks as run;
- Deliberately not done;
- the two-line Retro, each lesson marked check or standard;
- last, one fenced `json` seat record, with `pass` "2" and the round 2 commit in `commits`. It must be valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it.
Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #93 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, F10 to F14 closed or open in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2 re-read prompt (rework round 3), as delivered

Delivered in chat on 2026-12-16, one line per paragraph. This copy is the archive.

````text
Seat: the Pass 2 seat's re-read of rework round 3 on BeniCheni/keel PR #93 (`s05/issue-90` into `main`), S05 follow-up: F7, F8 and F9 (#90). Beni allowed this round past the cap of two (R93.11), and `AGENTS.md`, Rounds, on `main` records it since PR #96 (squash `e9f583e`). An earlier start of this re-read stopped at setup because `AGENTS.md` did not yet hold the exception; it does now. The seat is Codex on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` gives the cold read of every Claude commit after Pass 1 (Seats, the Pass 2 adjudicator row), with no fallback. Use the session that posted the re-read of round 2 (https://github.com/BeniCheni/keel/pull/93#issuecomment-7743062862) if it is still open. Otherwise use a fresh Codex session that is not the Pass 1 session. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you built any part of #93 or gave its Pass 1, stop and say so.
Pins: head `6de67fac12e9a26597a05488ba99e2e5509573b4` (tree `1e90a3e6783573e4909288a903efd8eb01b01af6`), round 2 head `80db8b7b37ff7727d8e4c58f0a5f66dc4482f1f0`, base `main` at `e9f583ef8723be150c5c27e12a1284fb0a0019e5`, merge base `8eb0a734cdadd1c71d19e09bebc0ec57f58d8793`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are the same two files as before, and only these two: `~/code/keel-receipts/pr-93/pr-93-pass-0.md` and `~/code/keel-receipts/pr-93/pr-93-pass-1.5.md`. Re-read the Pass 1.5 brief from its section "After the re-read of round 2" to the end, where Beni's ruling "Yes, third round" is quoted. Beni's widened limit still governs, as the brief words it and as rulings 9, 10 and 11 of the PR body record it. The rule in force is `AGENTS.md` on `origin/main` at `e9f583e`: #93's branch is not rebased, so its own copy at `6de67fa` lacks the R93.11 sentence in Rounds. Read Rounds with `git show origin/main:AGENTS.md`. Beni has not ruled on F15's severity, so it closes as a High closes: with a fix commit carrying a control that fails without it. Open nothing else under `~/code/keel-receipts`, and change nothing there. Do not open the builder's notes folder under `~/Library/Application Support/Claude`. The PR body, the builder's claims and the PM's runs are claims to re-derive, not facts.
Where to work: your clone `~/code/keel-pr93-pass2` after `git fetch origin pull/93/head:pr93-r3 && git switch pr93-r3`, or a fresh clone. Name it with an end date in your first message, and confirm the full SHA. Open no other keel checkout (`~/code/keel-90-build`, `~/code/keel-pr93-preread`, `~/code/keel-pr93-pass1`, `~/code/keel-pm84`, `~/code/keel-receipts/pr-87/pm-probe`). Run `TZ=America/New_York date` before you write any date, the clone's end date included. Follow the review skill's setup exactly: setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic and golden data only. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, a Sportsbooks source or the yith vault.
What this re-read owes, each item with its own command run at the head:
(1) The cold read of round 3: the Claude commit `6de67fa`, listed as read, and the body it updated, which is part of the round.
(2) Whether each of your open findings is closed:
- F15: `minus-one-index` must now fail, and every value a tally counts, in every field, must be checked against its list as given before it is encoded. Try values the builder's controls do not list.
- F16: `snapshot-after-call` must now fail, and every field of the terms that a tally reads must be the one passed at the call.
- F17: `comparison-own-name` must now fail, at every level of the view and in every list place, in both `isView` and `same`.
- F18: the body's line. If "What it crosses" now names two of a row's fields with two of the ten others, check that a tally of what `alertView` was given holds it and that the test asserts the step from those tallies, as ruling 10 requires.
- F19: the fourth test's title must claim no more than its assertions check. `fourth-one-row-next` may still pass if the title no longer claims what it breaks; say whether it does.
(3) That the round stayed inside the brief. The diff from `80db8b7` must touch only `packages/plugin-mln/src/alerts.given.test.ts`, with `alerts.ts` still `main`'s and no product source, fixture, other test file, manifest or lockfile. No list of values may be shorter than at `80db8b7`. Account for every line the round removes from the file.
(4) Review the round's new test code as code: the look-up behind each tally (including `-0`, `NaN`, strings, `undefined` and values from other lists), the call-time copies and their agreement check, the own-name checks, the 2,349 x 4,054 assertion, and the new controls. Can a tally still be filled while `alertView` is given something else? Plant faults in the test file as well as in `alerts.ts`.
(5) The body against the head: each combination "What it crosses" names must be held by a frozen tally of what `alertView` was given; check its closing line, rulings 9 to 11, "What it does not cross", the round record and authorship table, and that it is under 65,536 characters. Spot-check at least five of its control rows, the round's new ones among them.
(6) `pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, with `git status` clean and `KEEL_DATA_DIR` empty afterwards, and the cross test file's run time against the brief's ten-second limit. Pass M need not re-run unless round 3 touched the payoff source, the reference or the golden fixtures; say which.
(7) Anything round 3 broke, with edits of your own on `alerts.ts`: at two and at three listed values, on the all-rows cross's newly named combination, and at four values at once. For any edit that survives, say which side of the limit it falls on and why, and quote the line of the body that covers it, if one does.
Round 3 is the last round Beni has allowed, so a new finding goes to Beni at Pass 3, not to a fourth round.
Findings only: you commit and push nothing on #93, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for `6de67fa`, never `actions/runs?head_sha=`, and report the state you read. At 10:23 EST on 2026-12-16, `swift` and three `cell` runs had passed. `cell (macos-latest, node 24)` had ended `cancelled` with no runner assigned, and `verify` had failed on it. Report each finding with severity, path and line, the command that shows it, and the smallest change, numbered on from F20.
The owner's private-list check: as for Pass 2, use `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`. Adapt it for #93 with N=93 and the head `6de67fac12e9a26597a05488ba99e2e5509573b4`, drop REC, the brief-pass loop and the squash heredoc, and add both brief files and your own draft. #93 has three comments and no review. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #93 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order:
- the seat and pins on its first lines;
- one verdict: "Mergeable now", "Mergeable after fixes" or "Not mergeable";
- a table closing or keeping open F15 to F19;
- the commit cold-read;
- any new finding under "Against the spec" or "Against the standards", from F20;
- the checks as run;
- Deliberately not done;
- the two-line Retro, each lesson marked check or standard;
- last, one fenced `json` seat record, with `pass` "2" and the round 3 commit in `commits`. It must be valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it.
Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no edit of #93 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name. When you have posted, reply in chat with the comment URL, the verdict, F15 to F19 closed or open in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2.5 prompt, as delivered

Delivered to the Pass 2.5 seat as its first message on 2026-12-16, after the PM wrote it at 15:59 EST. This copy is the archive. The home folder in its file paths is written `~`.

````text
You are the Pass 2.5 synthesis seat on BeniCheni/keel PR #93 (`s05/issue-90` into `main`), S05 follow-up: F7, F8 and F9 (issue #90). The PM wrote this prompt on Wed 16 Dec 2026 (America/New_York).

Seat: keel `AGENTS.md` (Seats), Pass 2.5 on a Claude build after a Fable build. You are Claude, in a fresh session that is not the PM's (Keel PM), the builder's (the #93 builder, working in `~/code/keel-90-build`) or the pre-read's. The model is `claude-opus-5-5` at `xhigh`, never the builder's model (Fable 5.2), with no fallback. Before anything else, run `get_session self` and confirm that model and effort. If either differs, stop and say so in one line. If a usage limit stops you, wait and resume on the same model and effort.

Pins: head `6de67fac12e9a26597a05488ba99e2e5509573b4` (tree `1e90a3e6783573e4909288a903efd8eb01b01af6`), base `main` at `e9f583ef8723be150c5c27e12a1284fb0a0019e5`, merge base `8eb0a734cdadd1c71d19e09bebc0ec57f58d8793`. Run `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90` before you start and again before you post. Stop if either has moved.

Why you run now: every round of rework is used.
- Pass 1 (Codex) found F1 to F9. Round 1, five commits from `95367df` to `aaa5f5e`, answered them. These are #93's own numbers: issue #90's F7, F8 and F9 are #89's findings by the same numbers.
- Pass 2 (Codex) found F10 to F14. Round 2, `80db8b7`, answered them.
- The re-read of round 2 found F15 to F19. Beni allowed a third round for those five alone (R93.11, ruling 11 in the PR body), and `AGENTS.md`, Rounds, on `main` records it since PR #96. Round 3 is `6de67fa`.
- The re-read of round 3 closed F16 to F19, kept F15 open, and found F20, F21 and F22, all Medium. Beni then ruled F15 Medium ("Medium", 2026-12-16, in the Pass 1.5 brief). No High is open.

You run once, at `6de67fa`. There is no fourth round. F15, F20, F21, F22 and any finding of yours go to Beni at Pass 3 with your brief. Do not ask the builder for anything.

The rule in force is `AGENTS.md` on `origin/main` at `e9f583e`. #93's branch is not rebased, so its own copy lacks the R93.11 sentence in Rounds, and its line numbers differ from `main`'s. The briefs' `AGENTS.md:88` on boundary mutants is line 90 on `main`.

Read, in this order:
1. `AGENTS.md` in full, with `git show origin/main:AGENTS.md`. Note where the head's copy differs, with `git diff 6de67fa origin/main -- AGENTS.md`.
2. `.claude/skills/keel-pr-review/SKILL.md` as it stands on `origin/main`, sections 0 to 8 and 10, with its `executive-brief.md` and `pr-comment.md`.
3. The PM's two briefs, and nothing else under `~/code/keel-receipts`:
   - the Pass 0 brief, `~/code/keel-receipts/pr-93/pr-93-pass-0.md`, with its sealed appendix only after your own read;
   - the Pass 1.5 brief, `~/code/keel-receipts/pr-93/pr-93-pass-1.5.md`, in full. Its rulings, round records and the section "After the re-read of round 3" are the PM's dispositions: claims to test, not facts.
4. As claims, not sources:
   - issue #90, and #89's Pass 2.5 comment 7625279491 that it carries;
   - `docs/specs/s05-alert-evaluator.md` on `main`, AC8 and AC9 above all;
   - the PR body;
   - Pass 1 (https://github.com/BeniCheni/keel/pull/93#issuecomment-7654048970);
   - Pass 2 (https://github.com/BeniCheni/keel/pull/93#issuecomment-7715690288);
   - the re-read of round 2 (https://github.com/BeniCheni/keel/pull/93#issuecomment-7743062862);
   - the re-read of round 3 (https://github.com/BeniCheni/keel/pull/93#issuecomment-7785033011).

Read the probes and witnesses in those comments before running any of them, and run none of them unchanged. Re-derive what they show with your own commands. Do not open the builder's notes folder under `~/Library/Application Support/Claude`, and do not ask for the pre-read's findings: they went only to the builder.

Work as `SKILL.md` section 0 says:
- **Clone.** Make a fresh clone at `~/code/keel-pr93-pass25`, and name it with an end date in your first message. Open no other keel checkout: not `~/code/keel-90-build`, `~/code/keel-pr93-pass2`, `~/code/keel-pm84` or `~/code/keel-receipts/pr-87/pm-probe`.
- **Disk.** The disk had about 4 GB free at 15:57 EST. If a run fails for lack of space, stop and message the PM. Delete nothing outside your clone and your temp folders.
- **Every shell.** Use setup step 3's literal `KEEL_DATA_DIR` guard in every shell invocation, the first one included, with `set -a` off.
- **Node.** Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`.
- **Data.** Use synthetic and golden data only.
- **Seat conduct.** Write only inside the clone and your temp folders. Commit and push nothing, save no memory notes, and do not re-run or cancel any CI job.

What you owe:
- **Re-run every number you report, at the head.** List anything you did not re-run as not verified. That includes:
  - `pnpm install --frozen-lockfile && pnpm verify` on both Nodes, with `git status` clean and `KEEL_DATA_DIR` empty afterwards;
  - the run time of `packages/plugin-mln/src/alerts.given.test.ts` alone, against the brief's ten-second limit;
  - Pass M (`python3 tools/reference/payoff.py fixtures/golden/`);
  - the body's coverage counts, with a witness of your own: the views of each cross, the 15,727 twos and 725,162 threes, the 333 and 39,150 that cannot exist, and the 9,522,846 of the second cross;
  - issue #90's edits for F7, F8 and F9, and your own boundary mutants of `packages/plugin-mln/src/alerts.ts` at each side of 59.99/60.00, 94.99/95.00, 99.99/100.00 and 100.00/100.01 in each evaluation state (live, final-fixed, matured);
  - the mutants and planted faults of Pass 1, Pass 2 and both re-reads, rewritten as your own, with F20's and F22's edits among them;
  - at least five of the body's control rows, round 3's among them;
  - CI on all twelve commits, from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`.
- **Scope.** Check that the whole PR touches only `packages/plugin-mln/src/alerts.given.test.ts` and `packages/plugin-mln/src/alerts.test.ts` (`git diff --name-status e9f583e...6de67fa`). `alerts.ts` must still be `main`'s, with no product source, fixture, manifest, lockfile or bundle touched. Account for the one line the PR removes from `main` against hard rule 3.
- **The body.** Check that it is under 65,536 characters and that each claim holds at the head. That includes rulings 1 to 11, "What it crosses", "What it does not cross", "What the given results hold at one value", the control rows and the authorship and round records.
- **Authorship.** Give the cold read of any Codex-authored commit; `git log --format='%h %an' e9f583e..6de67fa` should show none. Check that every commit has a cold read from a vendor that did not author it:
  - Codex Pass 1 for `1ec9db5`, `5de7208`, `6928c74`, `484cd91` and `325c76a`;
  - Codex Pass 2 for `95367df`, `3b33201`, `26331e1`, `43bcf2d` and `aaa5f5e`;
  - the Codex re-read of round 2 for `80db8b7`;
  - the Codex re-read of round 3 for `6de67fa`.
- **Issue #90 itself.** Check that F7, F8 and F9 are met: each of the issue's edits now fails, on the cell it belongs to.
- **Prior findings.** Check that F1 to F14 and F16 to F19 are closed. F11 closed within Beni's limit. Then give your own read of each open finding (F15, F20, F21 and F22): reproduce it, say whether it is a real gap, and give its smallest change. Beni ruled F15 Medium, so record it as Medium. If you find a reason it should be High that the ruling did not weigh, put that to Beni as a question, and do not re-rate it yourself.
- **Your own findings.** Number them from F23. Split them "Against the spec" first and "Against the standards" second. Give each one a severity, path and line, a reproducing command and the smallest change. Rate severity by `AGENTS.md`, Severity, on `main`, with Beni's limit as rulings 7 and 9 to 11 in the body word it.
- **Beni's rulings.** Check that the PR stayed inside rulings 1 to 11 as the body records them, the rulings the Pass 0 brief quotes, and "Medium" for F15. Demo mode is N/A, never green.

Evaluate the merge gate in `AGENTS.md`. Shadow mode is on (there is no `docs/reviews/gate-activation.md`), and the PR touches a sensitive path, so Beni merges. Record "would merge" or "would escalate", and never merge.

Write the executive brief from `executive-brief.md`. Each item in its "Questions for Beni" must be answerable in one word. Cover the four open findings there, one question each or one for all four, as you judge best. Build the handoff block as `SKILL.md` section 7 says:
- **Trailers.** Spell out every `Co-authored-by:` trailer in full, as literal text:
  - every commit author, from `git log --format='%an <%ae>' origin/main..6de67fa` in your clone;
  - each vendor that gave a review pass: Codex, as `Codex <noreply@openai.com>`, for Passes 1 and 2 and both re-reads, and Claude for Pass 2.5.
  The squashes of #88 and #96 came out without the Codex trailer, so the block must carry it as literal text.
- **Merge command.** Pin it with `--match-head-commit 6de67fac12e9a26597a05488ba99e2e5509573b4`.
- **Post-merge checks.** Include them.

Post exactly one short PR comment on #93, headed "# Executive brief: PR #93, Pass 2.5, <date> America/New_York". Run `TZ=America/New_York date` before you write any date.
- **Contents.** The decision line, the findings table and the as-run list, per `pr-comment.md`.
- **Seat record.** End the comment with one fenced `json` seat record, with `pass` "2.5", valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus. Validate it before you post, and put nothing after it.
- **Timing.** `SKILL.md` section 7 says to wait for `verify` to go green at the head before posting. At 15:44 EST it was red: `cell (macos-latest, node 24)` had been cancelled with no runner assigned. Re-running it is Beni's. If `verify` is not green when your comment is ready, do not post: message the PM session and wait for its answer.

The owner's private-list check: run it as Passes 1 and 2 did, with `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`. Adapt it for #93:
- set N=93, change the PR number in both GraphQL queries, and use the head `6de67fac12e9a26597a05488ba99e2e5509573b4`;
- drop REC, the brief-pass loop and the squash heredoc;
- add both brief files and your own draft.

#93 has four comments and no review. Treat empty reviews as empty, not as a failed scan.

You may read that one list file only through this script, for this scan, and you report counts per source only. Never print a match. Never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run, with its exit 2, and carry on: Beni runs it before merging.

Do not push, label, approve, mark ready, merge, or edit #93 or its body. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, a Sportsbooks source or the yith vault. Never read another seat's session logs under `~/.claude` or `~/.codex`. Nothing from private sources goes into the comment, and no price or plan name.

Then message the PM session (`local_32d48da0-d342-45d7-9361-317e1ed25b3c`) with:
- the comment URL;
- the full executive brief as text, the handoff block included;
- each finding's number, group, severity and status.
````

## The records PR's merge

Added by the PM on 2026-12-19 (America/New_York), in #100's records PR. #98 recorded this PR and #96.

- **The merge:** #98 merged at 18:12:58 EST on 2026-12-17 (23:12:58Z) as squash `231737b565fbc636e182b5a6ddac603c6370f2be`, from reviewed head `1e5a103f8feddbb1926e621a709a2308f7a65016` (`gh pr view 98 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`).
  - Its parent is `cc87004`, #93's squash, and its tree is `e520839d503b8d7c8165d4f69f30cd6517364d69`, the reviewed head's (`git rev-parse '231737b^' '231737b^{tree}' '1e5a103^{tree}'`).
  - It changes 8 files, with 1,066 insertions (`git diff --shortstat 231737b^ 231737b`).
  - It carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B 231737b | grep -i co-authored-by`).
- **CI on the push to `main`:** run 50180819060, attempt 1, completed `success` (started 23:13:01Z), with all six check-runs `success` (`gh api repos/BeniCheni/keel/commits/231737b565fbc636e182b5a6ddac603c6370f2be/check-runs`). The reviewed head `1e5a103` also had six of six `success`, after Beni's re-run of the cancelled macOS Node 26 cell (attempt 2 of run 50110128522).
- **The reviews,** three Codex comments on #98, all with GPT-6.2 Sol at High requested:
  - The records cold read ([7811967039](https://github.com/BeniCheni/keel/pull/98#issuecomment-7811967039)), posted at 11:01:28 EST on 2026-12-17 at `7b4e35b`, neither model nor effort reported, said Mergeable after fixes. F1 (Medium): `pr-93-pass-1.5.md:279` said the squash and reviewed head share a tree, which they do not. F2 (Low): the PR body's check command was missing its two post-run counts.
  - Its first re-read ([7815553737](https://github.com/BeniCheni/keel/pull/98#issuecomment-7815553737)), at 13:00:16 EST at `1e5a103` (model and effort observed), said Mergeable after fixes: F1 to F3 fixed, F4 (Medium) open, because the body's command treated a failed read as a clean one. F3 (Low) was that command not passing a failing `pnpm verify` on.
  - Its second re-read ([7823861108](https://github.com/BeniCheni/keel/pull/98#issuecomment-7823861108)), at 17:57:52 EST at `1e5a103` (neither reported), said Mergeable: F1 to F4 fixed. F2 to F4 were fixed in the PR body only.
- **Findings:** F1 to F4.
