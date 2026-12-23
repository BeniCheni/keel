# Executive brief: PR #110, Pass 2.5, 2026-12-22 America/New_York

Every number here comes from a command I ran in this session, unless it is marked as someone's claim. Head `d12d15f77ee035ee328cea40808ff226f2eb1fc9`, base `801aae998e0bd51b828830b86297efce0ca708b7`.

## Decision

**Shadow mode: the gate says "would escalate", because the PR touches sensitive paths. Beni merges.**

I would merge it as it is. No High is open, F1 to F16 are closed, and I would carry all six open findings. One thing is worth Beni's attention first: the `xcode-27` runner has been missing far more often in the last day than when he chose one job (question 1).

## What ships

- keel's CI now does all its macOS work in one `macos` job on the `xcode-27` runner: `pnpm verify` on Node 26, then on Node 24, then the Swift checks. A run needs one macOS runner, not three.
- `verify`, the one check that `main` requires, stays as strict: it is green only when both Ubuntu cells and `macos` succeed.
- Each Node part now also fails if `pnpm verify` leaves the checkout changed or on another commit.
- It does not claim that runners will be there more often. #99 stays open until the PM has measured that.
- Nothing in the product changes: no engine, fixture, schema or dependency.

## The change, drawn

```text
main                                      this PR
cells   ubuntu   Node 24, 26              cells   ubuntu    Node 24, 26
        macos-latest   Node 24, 26        macos   xcode-27  one runner, one 40-minute limit
swift   xcode-27                                    1. Node 26: clean, install, verify, checkout unchanged
                                                    2. Node 24: the same
                                                    3. Swift checks, on the Node 24 install
verify  needs cells, swift                verify  needs cells, macos
```

## Merge danger

- Door: two-way. A revert restores the old jobs. No schema, golden fixture or tag changes, and the privacy checks found nothing.
- Blast radius: every later PR passes through this workflow. A fault that turned `verify` red would block merges. A fault that let it go green would be worse, and I found no way to cause one: a failure, a cancellation, a time-out, a missing runner or a skipped job each leaves `verify` red, before and after this PR.

## What the passes found

### Against the spec

- Pass 1: F1 (Medium, built wrong), Swift waited for the Node 24 version line. F2 (Medium, partial), the checkout check missed a moved commit. F3 (High, partial), the tests' workflow reader skipped a line that the real parser runs. F4 (High, partial), the checker's tests missed a failed first job. F5 (Medium, built wrong), the evidence tool took a job shown twice. F6 (Medium, partial), its tests missed a run where every job failed. F7 (Medium, partial), the body left out the macOS network limit.
- Pass 2: closed those. F11 (Medium, built wrong), S91 gave the wrong date for Xcode 27 leaving preview. F12 (High, partial), no test ran the checker the way `verify` calls it. F13 (Medium, partial), more evidence cases. The re-read closed all three and found F17 (reported High) and F18 (Medium).
- Pass 2.5: all stay closed. For the Highs, F3, F4 and F12, the edits behind each pass the tests from before the fix and fail the tests at the head.
  - **F17, Medium by Beni's ruling, open, carry.** The checker's tests never use the exact form of input that GitHub sends. Four edits get past the suite: two refuse GitHub's real green input and two accept its real red one. The checker as it stands is right on both. The Pass 1.5 brief states this rightly, and I found no reason that the ruling did not weigh.
  - **F18, Medium, open, carry.** The evidence tool's tests miss an empty job list and near-match names. The brief is right, and one more case belongs in the issue: names matched by prefix.
  - **F20, Medium, open, carry. New.** `tools/acceptance/test/needs-check.test.mjs:50`, `:98` and `:99`. The tests hold both tools to a list of bad results, so a tool that refused only those would pass any other. S00 Decision 9 says "it exits 0 only if every needed job's result is `success`". The checker's list holds every result that GitHub documents for a needed job. The evidence tool's lists lack one, `action_required`. Smallest change: one made-up result in each list.

### Against the standards

- Pass 1: F8 and F9 (Medium), wrong words in S00. F10 (Medium), costs missing from the body.
- Pass 2: closed those. F14, F15 and F16 (Medium), a stricter reader, the changelog's promise and three more costs. The re-read closed them and found F19 (Medium).
- Pass 2.5: all stay closed.
  - **F19, Medium, open, carry.** Two heavy tests run under the default 5-second limit. The brief is right, and it happens more easily than it says: with one suite running on a busy Mac, one of the two ran out of time twice. A time-out turns `verify` red, never green. The same kind of fault was rated Low on #100.
  - **F21, Medium, open, carry. New.** Body lines 45 and 436. The body expects the no-runner rate to come near 4.7% and says that thirteen starts are too few to say anything. In the 27 runs since its window, `xcode-27` was missing in 9. No change to the tree; it is question 1.
  - **F22, Low, open, carry. New.** Body line 93. The body says that seven costs were not named when one job was chosen. On the PM's record there are ten. No change to the tree; all ten are in question 2.

F17 to F20 can go in one small PR that changes tests alone. I tried F17, F18 and F20 in my clone: 8 lines added and 4 removed, the clean file passes, and all 13 edits that got past the suite then fail. F19 needs an explicit time limit on two tests.

### Contested

Nothing. Codex rated F17 High, the PM read it as Medium, and Beni ruled Medium.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `CI=true pnpm install --frozen-lockfile` | exit 0 on Node 24.22.2 and 26.13.0 |
| Verify | `KEEL_IOS_CONTROLS=required pnpm verify` | exit 0 on both, 12 of 12 steps, 1,626 tests (615, 667, 139, 205), clean tree and empty data folder |
| Hosted `verify` | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` | four of four green on all eight commits |
| Head's `macos` job | log of job 158212542546 | 205 of 205 tooling tests on each Node, 53 Swift tests with 5 skipped, 9 of 9 binary controls; waited 19 s, ran 7 min 16 s |
| Determinism | the template's command | exit 0 |
| Zero network | `pnpm verify:network` | exit 0 |
| Evidence tool | `pnpm -s test:ci-evidence -- --success-run 51217454515 --failure-run 50948112119` | ok; the two runs that the body says it refuses are refused |
| Mutations | 50 edits of my own, then 36 of the body's 111 rows | 39 of 50 failed, and the 11 that passed are F17, F18, F20 and four small gaps below; all 36 rows failed exactly as the body says |
| Runner figures | the body's command | 214 runs, 37, 10 and 42, as the body says |
| Pass M | n/a | N/A: no engine, fixture or reference file changed |
| Demo mode | n/a | N/A: the README has no demo step |
| UI matrix | n/a | N/A: no surface |

The four small gaps: the checker would accept `null` or a list, which GitHub never sends and `main` has too, and the reader's guards against a repeated key and a repeated job have no test of their own. None is numbered. **[PM's correction, 2026-12-23:** the checker as it stands rejects both `null` and a list, with exit 1. What would accept them are two of the seat's edits, as its comment 7979227571 says.**]**

Scope: 12 files, +934/-83. The sensitive ones are `.github/workflows/verify.yml` and `binary-check`, `binary-controls-required`, `binary-surface` and `unsigned-apps` in `tools/ios/test/`. The PR does each of Beni's rulings and no more, and the body quotes those it records.

Not re-run, and why:
- 75 of the body's 111 rows, since the prompt asked for a sample, and the builder's local runs at earlier commits.
- A hosted run of a changed or moved checkout, a failed Node 24 version line, a time-out, or a push to `main`: none exists yet.
- The chats in which Beni ruled, which I cannot see.

## Estimates and model output

- ESTIMATE, the PM's: "near 4.7%" for the new no-runner rate. It assumes that the new job fares as `swift` did up to 21 December. It is not checked, and the runs since do not fit it.
- ESTIMATE, mine: at 4.7%, four or more misses in thirteen starts has a chance of 0.24%. It assumes that starts are independent, which an outage breaks.

## Risks and accepted costs

**The runner.** In the 27 runs from 21 December 20:50 UTC to 23 December 03:44 UTC, first attempts only, `xcode-27` was missing in 9 and `macos-latest` in 9. One job still helps: 18 of those runs used the old workflow, 10 of them lost some macOS runner, and only 5 lost `xcode-27`. After the merge, a red push run on `main` for want of a runner is quite possible.

**Already accepted.** `pnpm verify` no longer runs on macOS 26 (Beni, 22 December).

**Ten costs that are still open.** Each is true. The PM's record does not show that Beni was told of them when he chose one job. The first seven are the body's seven; the last three are F22.

1. If the fetch of `origin/main` fails, the Swift checks no longer run either.
2. The three parts share one machine, so stored packages, temporary files and settings carry over from one to the next.
3. A macOS `pnpm verify` slower than 20 minutes was cancelled before, and can now pass.
4. A red `macos` does not say by its name which part failed. The step list does.
5. Three parts that each fit their old limit can together pass the shared 40 minutes, which cancels the job.
6. A failed checkout or pnpm setup now costs all three parts' results, not one job's.
7. Once any part fails, no part saves the package cache, so a missing cache stays missing.
8. A re-run repeats all three parts, about 7 minutes plus the wait.
9. If the Node 24 setup, clean or install fails, the Swift checks do not run.
10. The Swift checks no longer start from a fresh checkout. They run after both Node parts.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Yes |
| Verdict mergeable, every High closed | Yes. F3, F4 and F12 each have a fix commit and a test that fails without it |
| Nothing contested | Yes, since Beni's ruling on F17 |
| `verify` green at tip; every number re-run | Yes, apart from the list above |
| No sensitive path, dependency or schema change | **No.** Sensitive paths |
| Every commit cold-read by a non-author vendor | Yes. All eight are Claude's. Codex read five at Pass 1, two at Pass 2 and `d12d15f` at the re-read |
| Gate verdict | would escalate |
| Beni's decision (filled after) | Answered the questions below at about 09:15 EST on 2026-12-23, then merged at 09:27:34 EST as `13a8aa40441df3162886904aebee285d7a4ae0c7` (`pr-110-pass-1.5.md`, Pass 3 and Merged) |

## Questions for Beni

1. Is one macOS job still your choice, now that `xcode-27` was missing in 9 of the last 27 runs? (yes / no) I would say yes.
2. Do you accept the ten costs listed above? (yes / no)
3. Should F17 to F20 go to one tests-only PR, before anyone changes `tools/ci/`? (yes / no) I would say yes.
4. Are "Accept it" and "Add the step" your words? You gave both in the builder's session, so the PM has them second-hand. (yes / no)
5. Merge #110 at `d12d15f`? (yes / no) I would say yes, if 1 and 2 are yes.

### Beni's answers

About 09:15 EST on 2026-12-23, on the PM's card (quoted in `pr-110-pass-1.5.md`, rulings 8 to 11): 1. **"Yes, one job (Recommended)"**. 2. **"Yes, accept all ten (Recommended)"**. 3. **"Yes, file it (Recommended)"**, filed as issue #112. 4. **"Yes, both are mine (Recommended)"**. 5. He merged #110 at `d12d15f`.

## Handoff block

```bash
# Before: expect d12d15f77ee035ee328cea40808ff226f2eb1fc9, then four passing checks
gh pr view 110 --repo BeniCheni/keel --json headRefOid --jq .headRefOid
gh pr checks 110 --repo BeniCheni/keel

# Out of draft, then merge
gh pr ready 110 --repo BeniCheni/keel
gh pr merge 110 --repo BeniCheni/keel --squash --match-head-commit d12d15f77ee035ee328cea40808ff226f2eb1fc9 --subject "ci: run all macOS work in one macos job on xcode-27 (#110)" --body-file - <<'MSG'
GitHub often had no macOS runner to give, and each miss turned the required
verify check red. The two macos-latest cells and the swift job are now one
macos job on the xcode-27 runner, so a run needs one macOS runner, not three.

- The job runs pnpm verify on Node 26, then on Node 24, then the Swift checks.
  A part that fails does not stop the parts after it, except that Swift needs
  the Node 24 install. Any failed step still fails the job.
- Each Node part ends by checking that the checkout is still on the commit the
  job was given, with nothing changed that Git reports.
- verify needs both Ubuntu cells and macos, and is green only when all of them
  succeeded. The checker is unchanged.
- The evidence tool requires the macos job and refuses a run that shows a
  needed job more than once.
- S00, S91, the ideas file and the changelog follow.

pnpm verify no longer runs on macOS 26. Beni accepted that on 2026-12-22.

Refs #99

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG

# If GitHub refuses because the token has no workflow scope, merge on the web page instead:
#   https://github.com/BeniCheni/keel/pull/110
#   Check that the last commit shown is d12d15f, choose "Squash and merge", and paste the
#   subject above as the title and the text between the MSG lines as the message, trailers included.

# After: main is the squash commit that GitHub recorded, and its tree is the reviewed one
cd ~/code/keel && git pull
squash="$(gh pr view 110 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)"
test -n "$squash" && test "$(git rev-parse origin/main)" = "$squash" && echo "main is the squash commit"
test "$(git rev-parse 'origin/main^{tree}')" = 03af8ae32f501ef99ac17625ad28c5172538a26d && echo "tree matches the reviewed head"
CI=true pnpm install --frozen-lockfile && KEEL_DATA_DIR="$(mktemp -d)" pnpm verify

# After: the push run on main, once it is green
run="$(gh run list --repo BeniCheni/keel --workflow verify.yml --branch main --event push --commit "$squash" --json databaseId --jq '.[0].databaseId')"
job="$(gh api "repos/BeniCheni/keel/actions/runs/$run/jobs?per_page=50" --jq '.jobs[] | select(.name=="macos") | .id')"
gh api --allow-escape-sequences "repos/BeniCheni/keel/actions/jobs/$job/logs" | grep 'Z checkout-unchanged'
echo "each of the two lines should end: checkout-unchanged: on $squash, with nothing changed"
```

- The tree check holds because `main` has not moved since the review. If it moves before the merge, skip that line and rely on `pnpm verify` on the squash commit.
- That push run is the first to show the `Checkout unchanged` steps on a push, where the commit is the squash commit itself and not a merge of the PR. A line with any other commit, or only one line, is a fault to report.
- If `macos` is cancelled after 15 minutes with no step run, no runner came. It needs Beni's word for the PM to re-run it.
- Demo mode is N/A: the README has no demo step.
- The owner's private-list check ran here: control passed, 0 matching lines in every source.

Disclosures: some of my early shells that only read files, git or GitHub ran without the KEEL_DATA_DIR guard, and one evidence-tool run did too, which I repeated with it. My clone `~/code/keel-pr110-pass25` is clean at `d12d15f` and stays until #110 is merged or closed.

## After the brief

The brief above is Pass 2.5's own. The PM filled the last row of the shadow gate log, added Beni's answers and this section, and marked one correction in brackets under "Verification as re-run". The squash message on `main` is the handoff block's, word for word (`pr-110-pass-1.5.md`, Merged). F22's "the PM's record does not show Beni being told" is how things stood when the brief was written; ruling 9 then accepted all ten costs.
