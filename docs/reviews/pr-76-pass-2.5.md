# Executive brief: PR #76, Pass 2.5 re-run at round two, 2026-12-05 America/New_York

*Copied by the PM from the Pass 2.5 re-run comment, [7438710651](https://github.com/BeniCheni/keel/pull/76#issuecomment-7438710651), posted at 08:24:30 EST on 2026-12-05 at the round-two head, without its seat record, which stays in the comment. The first Pass 2.5 read, at `b09b554`, is [7430652852](https://github.com/BeniCheni/keel/pull/76#issuecomment-7430652852) (21:55:23 EST on 2026-12-04); `pr-76-pass-1.5.md`, "Round two", gives its F7. Beni's merge answered question 1; "After round two" in `pr-76-pass-1.5.md` gives what became of questions 2 and 3.*

**Decision.** Shadow mode: the gate says **would escalate**, because `AGENTS.md` is a sensitive path, so Beni merges. My verdict at `5623ae5` is **mergeable**. No pass raised a High. F1 to F7 are all closed at this head by my own commands. Round two changed exactly the three ruled edits and broke nothing. I add no new finding, and nothing is contested between vendors. Both rounds are spent (`AGENTS.md`, Rounds), so nothing goes back to the builder.

- Head `5623ae5c326159108de6e3cff43b225ee59c3aa1` · tree `47f8ce3871e8151385f988cb1abfcd9252c9e011` · PR base `3848ff3` · `main` pinned at `263350d`. `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/pass-0-channel` matched both pins before the read and again before this post.
- Seat: Claude Code, `claude-opus-5-5` at `xhigh` (`get_session self`), no fallback. This is the same session as the first Pass 2.5 at `b09b554`, which wrote no fix. I work in a fresh clone, with a new `KEEL_DATA_DIR` set to an empty temp directory by `SKILL.md` section 0, step 3. It had 0 entries after every run.
- `pnpm install --frozen-lockfile` and `pnpm verify` exit 0 on Node 24.22.3 and 26.13.0. All 12 steps pass, with 720 tests passed in 63 files (summed from the `Tests` and `Test Files` lines). Hosted CI: 6 of 6 check-runs succeeded at each of the six commits (`gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`). Round two's runs 47470718689 and 47470979950 were each at attempt 1.
- Diff: 3 files, +5/−4 (`git diff --shortstat origin/main...HEAD`). Sensitive path: `AGENTS.md`. `git log --format='%h %an' origin/main..HEAD` lists six Claude commits and no Codex-authored commit, so no cold read falls to this seat. Codex's Pass 2 re-read gave `2f6f833` and `5623ae5` theirs.
- The squash can merge while the branch is one commit behind `main`. The `main` ruleset sets `strict_required_status_checks_policy: false`, and `gh pr view 76 --json mergeable,mergeStateStatus` gives `MERGEABLE`, `CLEAN`.

## Findings

### Against the spec

| # | Severity | Kind | Finding | Spec line | How verified | Smallest change |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Low | Missing or partial | Closed (round one). Row 105 (`docs/v0.1.0-ideas.md:112`) records the work of both rulings. | "One ideas row covers both." (R71.11, `docs/reviews/pr-71-pass-1.5.md:175-176`) | `git grep -n -F 'R71.11' HEAD -- docs/v0.1.0-ideas.md` matches only line 112. | None |

### Against the standards

| # | Severity | Finding | How verified | Smallest change |
| --- | --- | --- | --- | --- |
| 2 | Medium | Closed (round one). Idea 74 names the Pass 0 brief and points to `AGENTS.md:33`. | `grep -c -F 'AGENTS.md:28' docs/v0.1.0-ideas.md` prints `0`. | None |
| 3 | Low | Closed (round one). F7 then reworded line 46 again. | See F7. | None |
| 4 | Low | Closed in the PR body (round one). | Body judgement call 1 cites #46 and names #52. | None |
| 5 | Medium | Closed (round two, `2f6f833`). Idea 74 points to the Planner row at `AGENTS.md:18`. | `sed -n 70p docs/v0.1.0-ideas.md \| grep -c -F 'AGENTS.md:16'` prints `0`. `grep -n -F '\| Planner (PM) \|' AGENTS.md` prints `18`. | None |
| 6 | Medium | Closed (round two, `2f6f833`). Row 105 ends "The row was never a ranked candidate." | `grep -c -F 'landed before the row was written' docs/v0.1.0-ideas.md` prints `0`. | None |
| 7 | Low | Closed (round two, `5623ae5`, by Beni's ruling of 9:58:20 PM EST). `AGENTS.md:46` reads "Memory is a channel between seats that no brief or seat prompt covers." | `sed -n 46p AGENTS.md` matches that whole line with `grep -c -F -x` (`1`). `git diff -U0 origin/main...HEAD -- AGENTS.md` has hunks at 33 and 46 only. | None |

**Round two broke nothing.** Starting from the `b09b554` blobs, I substituted only the three ruled edits: the F7 sentence in `AGENTS.md`, and in the ideas file the `:16`→`:18` pointer and the deleted F6 clause. The results equal the head blobs byte for byte (`git show <rev>:<path>`, compared in Python). `CHANGELOG.md` is identical at `b09b554` and the head, and `git diff --name-only b09b554..HEAD` lists only `AGENTS.md` and `docs/v0.1.0-ideas.md`. "Seat prompt" is an established phrase in keel's records (`git grep -n -F 'seat prompt' HEAD`). I re-ran PR body claims 1 to 19 at the head, and each reproduces. That includes the six template probes for claims 10 and 11: `0 0 0 0 0 0` at `da2452f`, and `1 1 1 1 2 1` at `b4211fa`, `origin/main` and `HEAD`.

Contested: nothing. Not run: mutations, Pass M, alert replay and the UI matrix, which are N/A because no code, engine, fixture or UI file changes. Demo mode was not run either: `git grep -n -i demo HEAD -- README.md package.json` finds no entry point (idea 50). Determinism (`pnpm fixtures:regen` plus the status check over the 3 trees from `pnpm -s fixtures:trees`) exits 0, and so does `pnpm verify:network`. `git diff origin/main...HEAD -- '*.honesty.test.ts'` is empty.

Privacy: `scanRepo` from `tools/tripwire/scan.mjs` gives 0 hits in every class over the tracked tree and the six commit messages. Run on indexed copies of the diff, title, body, all six comments, this comment and the squash message, it also gives 0 in every class. The body with a planted check-digit-valid control gives `cusip` 1. The owner's private-list check, `private-scan-42.sh` from `docs/reviews/pr-42-pass-0.md` (SHA-256 `005a5a2d…293d` reproduces), adapted with `N=76`, gives 0 matching lines in each source: the diff, the commit messages, the title and body, the 6 comments, the reviews and inline comments (none), this comment and the squash message. Its control is ok.

Not verified: the builder's and the Codex seats' models and efforts, which are second-hand, since the Codex records say "not reported". Also the pre-read's conduct.

## Questions for Beni

1. Merge at `5623ae5` with the block below (Yes/No)?
2. Are the six rulings of 4 Dec right as the PM relayed them (Yes/No)? They are "Fable 5.2 High" and "None waiting" (8:09:18 PM), "Yes, fix in #76" (9:02:46 PM), "Re-pin, no branch update" (9:04:22 PM), "Pass 2.5 first" (9:35:46 PM) and "Yes, fix in round two" (9:58:20 PM EST).
3. Did the builder run on Fable 5.2 High, Codex Pass 1 on GPT-6.2 Astra Extra High, and Codex Pass 2 and its re-read on GPT-6.2 Sol High (Yes/No)?

## Handoff block

This block is for a "Yes" to question 1. If the head moves, a re-run replaces it. Trailers: `git log --format='%an <%ae>' origin/main..HEAD` gives `Claude <noreply@anthropic.com>` six times. Codex gave Pass 1, Pass 2 and the re-read, and Claude gave Pass 2.5, each written with its commit identity from `AGENTS.md` hard rule 10. The private-list check above covered this squash message.

```bash
gh pr ready 76 --repo BeniCheni/keel
gh pr merge 76 --repo BeniCheni/keel --squash --match-head-commit 5623ae5c326159108de6e3cff43b225ee59c3aa1 --subject "docs(agents): the Pass 0 brief is the PM's only channel to Pass 1 (R71.9, R71.11) (#76)" --body-file - <<'EOF'
AGENTS.md:33 names the Pass 0 brief, not only its sealed appendix, as the only channel between the PM session and the Pass 1 session (R71.9). AGENTS.md:46 keeps the ban on memory notes and now gives as its reason that memory is a channel between seats that no brief or seat prompt covers, by Beni's rulings of 2026-12-04. CHANGELOG.md:25 names rules that PR #71's two rounds of rework added (that PR's F18, R71.11) and records the reword. In docs/v0.1.0-ideas.md, idea 74 names the brief and points to AGENTS.md:33 and :18, and row 105 records the work.

Review: under the rules on main. All six commits are Claude-authored, built on Fable 5.2 High, and Codex gave each its cold read. Pass 1 (Codex) read a4fd9ead831c232e32e7df12d50dfdedfc3d329c and found one Medium and three Lows, F1 to F4. Round 1 fixed them in ed0acb5b5fd005d4a9949d4ece451f47e8d48284, b09b554a7d30ea352c765e1d5f4705ecb90a4764 and the PR body. Pass 2 (Codex) read b09b554a7d30ea352c765e1d5f4705ecb90a4764, found F1 to F4 fixed, and raised two Mediums, F5 and F6. Pass 2.5 (Claude) read the same head and added one Low, F7. Round 2 fixed them in 2f6f8332d17747e26f90274b240239c26faf3d74 and 5623ae5c326159108de6e3cff43b225ee59c3aa1. Codex's Pass 2 re-read and the Pass 2.5 re-run found F5 to F7 fixed at 5623ae5c326159108de6e3cff43b225ee59c3aa1, with nothing new and nothing contested. Shadow gate: would escalate, since AGENTS.md is a sensitive path.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
EOF
git switch main && git pull --ff-only
test "$(git rev-parse origin/main)" = "$(gh pr view 76 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" && echo "origin/main is the squash commit"
pnpm install --frozen-lockfile
pnpm verify
git grep -c -i demo HEAD -- README.md package.json
```

`main` moved from `3848ff3` to `263350d` during the review. That move touched none of #76's files: `git diff --quiet 3848ff3 263350d -- AGENTS.md CHANGELOG.md docs/v0.1.0-ideas.md` exits 0. So the squash tree will not equal the reviewed head's tree, and `pnpm verify` on the squash commit is the check. The last line prints nothing and exits 1, because the README has no demo step yet, so the third green check is N/A, not green.

## Retro

- Caught: replaying only the ruled substitutions on the previous head's blobs, and comparing whole files, shows that a fix round changed nothing else (*check*).
- Missed or wasted: I adapted `private-scan-42.sh` by hand a second time, after a restart cleared the first copy. A tracked scan that takes the PR number and extra texts would make it one command (*check*).
