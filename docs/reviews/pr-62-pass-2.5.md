# Executive brief: PR #62, Pass 2.5, 2026-11-28 America/New_York

Every number below comes from a command run in this session, at `9634b69bdc6a6a32c489d58e9a55fad9c955bedf` against `origin/main` at `0f26c2d501c865f20e7e4ed2cc5a1523b27f6666`. A number taken from a PR body or comment is labelled as that vendor's claim.

## Decision

Shadow mode: the gate says "would escalate" because the PR touches a sensitive path (`.claude/skills/keel-pr-review/SKILL.md`); Beni merges. The verdict is "mergeable after fixes". The one High, F1, is closed. Five findings are open: three Mediums (F11, carried under R62.3, and this seat's F12 and F13) and two Lows (F14 and F15). None is in the guard itself. F11, open under R62.3, does not bar the merge under the gate as `AGENTS.md` writes it: the gate's second clause asks for a verdict of "mergeable" or "mergeable after fixes" and for every High to be closed, and F11 is a Medium in a brief's own check.

## What ships

- The review skill's setup step 3 makes the data folder under `$TMPDIR`, or `/tmp` when that is unset, in every shell invocation, and stops unless the result is an absolute path to an empty directory. A failed `mktemp`, a relative `TMPDIR`, a folder holding anything at all, and a read-only variable each end the invocation with exit 1 before the next command.
- A value already exported is cleared first, so the new path reaches no child process until every check has passed.
- A regression test reads the guard from the skill itself and runs eight cases in bash and eight in zsh. Where zsh is absent the zsh eight skip.
- Idea 97 moves to "Taken up or ruled out", and the Pass 0 and Pass 1.5 briefs and the index row land with it.
- Still not claimed: nothing in the product reads `KEEL_DATA_DIR` yet, and S04 will be the first. Under `set -a` the path is exported early, so seats run the step with it off. No pass has run the guard in zsh on Linux. No version, dependency or gate clause changes.

## What the passes found

- **Pass 1** (Codex, at `6c34b76e82c9a02d72f61c547d19f171132d1564`, "not mergeable"): F1 (High), `export` discarded `mktemp`'s status, so a failed `mktemp` that printed an existing folder passed; F2 (Medium), a relative `TMPDIR` gave a relative value. The PM accepted both and fixed them in `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a`.
- **Pass 2** (Codex, at `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a`, adding `4734b326e6de338d5576090d29adc5c5aec932a8`, "mergeable after fixes"): reproduced F1 and F2, closed F1 with its regression test under R62.1, and found F3 (a newline-named entry), F4 (an already-exported value) and F5 (S04's function is `storePath`), all Medium, and F6 (Low, the index row's credit). The PM fixed all four in `502a9cc05e6f9ec989efa867ff54951e58a84792`. Pass M: N/A.
- **Pass 2's re-read** (Codex, at `502a9cc05e6f9ec989efa867ff54951e58a84792`, adding `13e8d4aba77297c9dca2b64c935a98e472d8d909`, "mergeable after fixes"): F1 to F6 fixed; added F3's and F4's cases; found F7 (Medium, step 3's wording under `set -a`), fixed in `99c38701e8e2e5cadc985d17ce75d9188bf2d090`, and F8 and F9 (Low, two body commands), fixed in body v5.
- **Pass 2's second re-read** (Codex, at `99c38701e8e2e5cadc985d17ce75d9188bf2d090`, "mergeable after fixes"): F10 (Medium), "at least one visible character" was false for a space-named file; fixed in `9634b69bdc6a6a32c489d58e9a55fad9c955bedf`.
- **Pass 2's third re-read** (Codex, at `9634b69bdc6a6a32c489d58e9a55fad9c955bedf`, "mergeable after fixes"): F11 (Medium), the Pass 1.5 brief says `git grep -n -i 'visible character'` exits 1, and it exits 0 on the brief's own two lines. Open, carried by R62.3.
- **Pass 2.5 corroboration:** I re-derived F1 to F11 with my own commands, and each stands as recorded: F1 to F10 fixed, F11 open. For F1, Codex's test fails 12 of 16 against the guard at `6c34b76e82c9a02d72f61c547d19f171132d1564` and 4 of 16 with `export` put back.
- **Pass 2.5, the cold read of Codex's commits:** the test reads the guard from the skill, each case tests what its name says, the zsh cases skip where zsh is absent, the helper's change alters nothing for other callers, and the spawn analyzer reports the test's timeout and flags its removal. Of eighteen mutants, fourteen die, two survive as findings and two survive as equivalent. New: F12 (Medium), no dot-entry case, so `ls -q` passes; F13 (Medium), `TMPDIR` is always set, so the `/tmp` fallback is untested; F14 (Low), nothing checks the helper's timeout; F15 (Low), the body does not say the Ubuntu cells skip the zsh cases.
- **Contested:** nothing. The PM accepted F1 to F11, and no Codex read disputes an answer. F12 to F15 are new and unanswered.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | Exit 0 on Node 24.22.2 and on 26.13.0, pnpm 10.28.2, in two rounds, the second with `CI=true`. The first install added 46 packages; later ones found them in place |
| Verify | `pnpm verify` (Node floor and current) | Exit 0 on each, 12 of 12 steps, run twice. Core 178 tests in 16 files, plugin 212 in 12, tooling 187 in 22, none failed or skipped. Afterwards `git status --porcelain --untracked-files=all` printed nothing and the data folder held 0 entries |
| Determinism | `pnpm fixtures:regen && sh -c 'keel_generated_trees="$(pnpm -s fixtures:trees)" && keel_generated_status="$(printf "%s\n" "$keel_generated_trees" \| while IFS= read -r keel_generated_tree; do git status --porcelain --untracked-files=all -- "$keel_generated_tree" \|\| exit; done)" && test -z "$keel_generated_status"'` | Exit 0 on each Node, over `fixtures/synthetic/terms` and `fixtures/golden` |
| Zero network | `pnpm verify`, step `verify:network` | `verify:network ok` on each Node |
| Guard test | `pnpm test:tooling -- review-data-dir-guard.test.mjs` | Exit 0, 16 passed, on each Node |
| Hosted checks | `gh api repos/BeniCheni/keel/commits/<head>/check-runs` | Six of six `success` at the head: four cells, `swift` and `verify`. The Ubuntu cells ran 8 of the guard test's 16 and skipped the zsh 8 |
| Body claims | every command in the body's claims table | All match, the guard rows in bash and zsh |
| Mutations | eighteen changes to line 21 in a temporary mirror, and the two historical guards | 14 killed; 2 survive as F12 and F13; 2 survive as equivalent |
| Tables | `python3 -I tablecols.py` | 2/97, 1/44, 2/12 and 13/68 tables/rows, the body 2/31, 0 bad; the control exits 1 |
| Tripwire | `node tools/tripwire/cli.mjs .`, counted per class | Exit 0 and 0 in each of ten classes over the clone, the body and this seat's comment; each planted control gives exactly 1 `cusip` hit and exit 1 |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | N/A: no engine or golden fixture changes |
| UI matrix | N/A | No UI changes |
| Demo mode | `grep -c -i demo README.md` | Prints `0`: N/A while the README has no demo step (idea 50). Not a green check |

Not re-run, and why:

- **The owner's private-list check.** No Claude seat opens or runs it. Codex's zero counts at its five reads are Codex's claim. Body v7, edited at 15:06:45 EST, and this seat's comment are newer than Codex's last scan.
- **Beni's rulings.** R60.2, the risk-tier ruling, and R62.1 to R62.3 are his word, as this seat's prompt and the Pass 1.5 brief give them. R62.3 is in no tracked file yet.
- **The PM's run window** of 13:34:55 EST. His word; the results reproduce here.
- **Codex's model and effort.** Unreported at all five reads. GitHub shows the owner's account as the author of each comment, so that Codex wrote them is each comment's own statement.
- **Linux.** No local Linux run. The hosted Ubuntu cells ran the bash cases only.
- **Other vendors' shell wrappers.** Claude Code's ran the guard, under zsh, in every command of this session that ran repository code. Codex's and Cursor's were not run here.

## Estimates and model output

None.

## Risks and accepted costs

- **Two guard mutants pass the test.** A later edit that drops `-A`, or the `/tmp` fallback, would go through `verify` unseen. The guard at this head has both, and every probe of it here behaved as step 3 says.
- **The guard depends on `set -a` being off.** Step 3 says so; the guard does not check it. This seat's own shell had it off.
- **Linux coverage is bash only.** Both Ubuntu cells skip the zsh cases, because zsh is not on the runner's `PATH`.
- **F11 stays in a tracked brief** until the records PR, by R62.3, and R62.3 itself is recorded only in the PR body and in this seat's prompt.
- **The index row says "in review"** and names the third re-read as next. The merge-line records PR replaces it.
- **Texts no private-list check has read** are listed above. The scan before the merge needs to cover them.
- **The PR is reviewed under the rules on `main`.** A pass that starts after the merge uses the new step 3.
- **The record's log path.** The seat record gives this session's transcript path with `~`, as the prompt asks. Its folder name is derived from the session's starting folder, `~/code`, not from the clone's path, and so it spells the account's login, which is the repository owner's public handle in lower case.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Holds. No version, lockfile or tag change |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | Holds. "Mergeable after fixes"; F1 is closed by `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a` with the test in `4734b326e6de338d5576090d29adc5c5aec932a8`, which fails against the old guard. F11 to F15 are Mediums and Lows, which this clause does not name |
| Nothing contested | Holds |
| `verify` green at tip; every number re-run | Holds. Green on both Nodes here and on GitHub at the head. What was not re-run is listed above and carries no number of mine |
| No sensitive path, dependency or schema change | Fails. One sensitive path, `.claude/skills/keel-pr-review/SKILL.md`. No dependency or schema change |
| Every commit cold-read by a non-author vendor (authorship record) | Holds. Six Claude commits, each read by Codex (comments 7234277986, 7241031474, 7242984735, 7243855776 and 7244355084); two Codex commits, read by this seat |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. Send F12 and F13 back to Codex before the merge, with F11's fix in the PM's commit of the same round? I recommend "Yes": two small test cases close both, and R62.3 already sends F11's fix with any rework. "Yes" means one Codex commit, the PM's commit, a Codex re-read of it, and this seat's re-run at the new head. "No" means the handoff block below, with F11 carried under R62.3 and F12 to F15 going to the ideas note.
2. Is Medium right for F12? "No" makes it a High "on a boundary" and the verdict "not mergeable" at this head.

## Handoff block

This block is for a "No" to question 1. If the head moves, a re-run replaces it. Trailers checked: `git log --format='%an <%ae>' origin/main..HEAD` gives `Claude <noreply@anthropic.com>` six times and `Codex <noreply@openai.com>` twice. Codex gave Pass 1, Pass 2 and its three re-reads, and Claude gave Pass 2.5. By this seat's prompt, the block holds the merge command only: the PM's handoff adds the private-list scan, `gh pr ready` and the post-merge checks.

```bash
gh pr merge 62 --repo BeniCheni/keel --squash --match-head-commit 9634b69bdc6a6a32c489d58e9a55fad9c955bedf --subject "docs(skills): guard the review skill's data folder setup (#62)" --body "Idea 97: setup step 3 of the review skill exported KEEL_DATA_DIR from a bare mktemp -d with no check, and export succeeds when mktemp fails, so a failed mktemp left the setup running with an empty value. S04 makes the data folder real, so this lands before its build.

Step 3 now runs in every shell invocation. It unsets KEEL_DATA_DIR first, so a value already exported is dropped. It assigns the variable from mktemp -d under TMPDIR, or under /tmp when TMPDIR is unset, without export, so the assignment keeps mktemp's exit status. It requires an absolute path, as S04's storePath does, to an empty directory, listed with ls -Aq so that an entry named only by a newline still counts. It exports the value only after every check, and if any check fails, || exit ends the invocation. Seats run it with set -a off, since under it every assignment exports. Idea 97 moves to Taken up or ruled out.

Codex's regression test, tools/acceptance/test/review-data-dir-guard.test.mjs, reads step 3's guard from the skill and runs eight cases in bash and eight in zsh, skipping the zsh cases where zsh is absent. tools/acceptance/test/helpers.mjs gains a timeout option for it. The Pass 0 and Pass 1.5 briefs and the docs/README.md row land with it. No version, dependency or gate clause changes.

Review: six commits are Claude's and two are Codex's, and each got its cold read from the other vendor. Pass 1 (Codex) read 6c34b76e82c9a02d72f61c547d19f171132d1564 and found F1 (High: export discarded mktemp's status) and F2 (Medium: a relative TMPDIR gave a relative value), both fixed in 48a8f2f72bfdf313b5fb64dd3c34009ce577b65a. Pass 2 (Codex) read 48a8f2f72bfdf313b5fb64dd3c34009ce577b65a, closed F1 with its test in 4734b326e6de338d5576090d29adc5c5aec932a8 under Beni's ruling R62.1, and found three Mediums and one Low, F3 to F6, fixed in 502a9cc05e6f9ec989efa867ff54951e58a84792. Pass 2's re-read (Codex) read 502a9cc05e6f9ec989efa867ff54951e58a84792, added F3's and F4's cases in 13e8d4aba77297c9dca2b64c935a98e472d8d909, and found F7 (Medium), fixed in 99c38701e8e2e5cadc985d17ce75d9188bf2d090, and two Lows, F8 and F9, fixed in the PR body. Pass 2's second re-read (Codex) read 99c38701e8e2e5cadc985d17ce75d9188bf2d090 and found F10 (Medium), fixed in 9634b69bdc6a6a32c489d58e9a55fad9c955bedf. Pass 2's third re-read (Codex) read 9634b69bdc6a6a32c489d58e9a55fad9c955bedf and found F11 (Medium): the Pass 1.5 brief says a grep for its retired wording exits 1, and it exits 0 on the brief's own lines. F11 is carried under Beni's ruling R62.3 to the records PR for this merge line. Pass 2.5 (a fresh Claude session, findings only) read 9634b69bdc6a6a32c489d58e9a55fad9c955bedf, gave 4734b326e6de338d5576090d29adc5c5aec932a8 and 13e8d4aba77297c9dca2b64c935a98e472d8d909 their cold read, and found two Mediums and two Lows, F12 to F15: the test covers neither a folder holding only a dot entry (F12) nor an unset TMPDIR (F13), nothing checks the helper's timeout (F14), and the PR body did not say that the hosted Ubuntu cells skip the zsh cases (F15). By Beni's answer No to the Pass 2.5 brief's first question, F12 to F15 go to the ideas note. .claude/skills/** is a sensitive path, so the shadow gate said would escalate and Beni merges.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>"
```

# Executive brief: PR #62, Pass 2.5's re-run, 2026-11-28 America/New_York

Every number below comes from a command run in this session since the re-run prompt, at `6070ea7bf0515d1a83532911a0ed536afdc969cc` against `origin/main` at `0f26c2d501c865f20e7e4ed2cc5a1523b27f6666`. A number taken from a PR body or comment is labelled as that vendor's claim.

## Decision

Shadow mode: the gate says "would escalate" because the PR touches a sensitive path (`.claude/skills/keel-pr-review/SKILL.md`); Beni merges. The verdict is "mergeable after fixes". The one High, F1, is closed. Three findings are open: F14 (Low, carried under R62.4), F16 (Low, carried under R62.7) and this run's F18 (Medium). None is in the guard itself. F14 and F16 do not bar the merge under the gate as `AGENTS.md` writes it: the gate's second clause asks for a verdict of "mergeable" or "mergeable after fixes" and for every High to be closed, and both are Lows. F18, a Medium, does not bar it either.

## What ships

- The review skill's setup step 3 makes the data folder under `$TMPDIR`, or `/tmp` when that is unset or empty, in every shell invocation, and stops unless the result is an absolute path to an empty directory. A failed `mktemp`, a relative `TMPDIR`, a folder holding anything at all, a dot file included, and a read-only variable each end the invocation with exit 1 before the next command.
- A value already exported is cleared first, so the new path reaches no child process until every check has passed.
- A regression test reads the guard from the skill itself and runs ten cases in bash and ten in zsh. Where zsh is absent the zsh ten skip.
- Idea 97 moves to "Taken up or ruled out", and the Pass 0 and Pass 1.5 briefs and the index row land with it.
- Still not claimed: nothing in the product reads `KEEL_DATA_DIR` yet, and S04 will be the first. Under `set -a` the path is exported early, so seats run the step with it off. No pass has run the guard in zsh on Linux. No version, dependency or gate clause changes.

## What the passes found

- **Pass 1** (Codex, at `6c34b76e82c9a02d72f61c547d19f171132d1564`, "not mergeable"): F1 (High), `export` discarded `mktemp`'s status; F2 (Medium), a relative `TMPDIR` gave a relative value. Both fixed by the PM in `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a`.
- **Pass 2** (Codex, at `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a`, adding `4734b326e6de338d5576090d29adc5c5aec932a8`): closed F1 with its regression test under R62.1, and found F3 to F5 (Medium) and F6 (Low), fixed in `502a9cc05e6f9ec989efa867ff54951e58a84792`. Pass M: N/A.
- **Pass 2's re-reads** (Codex): the first, at `502a9cc05e6f9ec989efa867ff54951e58a84792`, added `13e8d4aba77297c9dca2b64c935a98e472d8d909` and found F7 (Medium), fixed in `99c38701e8e2e5cadc985d17ce75d9188bf2d090`, and F8 and F9 (Low), fixed in the body. The second, at `99c38701e8e2e5cadc985d17ce75d9188bf2d090`, found F10 (Medium), fixed in `9634b69bdc6a6a32c489d58e9a55fad9c955bedf`. The third, at `9634b69bdc6a6a32c489d58e9a55fad9c955bedf`, found F11 (Medium), carried under R62.3 and fixed in `138afd1078302d222a343f932b1ea72d77ae336a`.
- **Pass 2.5** (this seat, at `9634b69bdc6a6a32c489d58e9a55fad9c955bedf`, "mergeable after fixes"): F12 and F13 (Medium), two guard mutants the test let through; F14 (Low), nothing checks the helper's timeout; F15 (Low), the body did not say the Ubuntu cells skip the zsh cases. The PM accepted all four. Under R62.4 and R62.5, F12 and F13 went back to Codex at Medium, and F14 goes to the ideas note.
- **Pass 2's fourth re-read** (Codex, at `138afd1078302d222a343f932b1ea72d77ae336a`, adding `6070ea7bf0515d1a83532911a0ed536afdc969cc`, "mergeable after fixes"): F11 and F15 fixed; F12's and F13's cases added; F16 (Low), the brief states two of my self-reported counts as facts; F17 (Low), body v8 called a `TMPDIR` naming a missing folder "a missing `TMPDIR`", fixed in body v9.
- **Pass 2.5's re-run, corroboration:** I re-derived F1 to F17 with my own commands, and each stands as recorded: F1 to F13, F15 and F17 fixed; F14 and F16 open and carried. F16 and F17 both hold as Codex wrote them.
- **Pass 2.5's re-run, the cold read of `6070ea7bf0515d1a83532911a0ed536afdc969cc`:** each new case tests what its name says; the unset-`TMPDIR` case writes nothing in `/tmp` and passes where `/tmp` cannot be written; the zsh cases skip where zsh is absent; the analyzer's rules hold; nothing else changed in behavior. Of my eighteen mutants, sixteen die and the same two survive as equivalent. New: F18 (Medium), no case sets `TMPDIR` to the empty string, so `${TMPDIR-/tmp}` passes.
- **Contested:** nothing. F18 is new and unanswered.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `CI=true pnpm install --frozen-lockfile` | Exit 0 on Node 24.22.2 and on 26.13.0, pnpm 10.28.2 |
| Verify | `pnpm verify` (Node floor and current) | Exit 0 on each, 12 of 12 steps. Core 178 tests in 16 files, plugin 212 in 12, tooling 191 in 22, none failed or skipped. Afterwards `git status --porcelain --untracked-files=all` printed nothing and the data folder held 0 entries |
| Determinism | `pnpm fixtures:regen && sh -c 'keel_generated_trees="$(pnpm -s fixtures:trees)" && keel_generated_status="$(printf "%s\n" "$keel_generated_trees" \| while IFS= read -r keel_generated_tree; do git status --porcelain --untracked-files=all -- "$keel_generated_tree" \|\| exit; done)" && test -z "$keel_generated_status"'` | Exit 0 on each Node, over `fixtures/synthetic/terms` and `fixtures/golden` |
| Zero network | `pnpm verify`, step `verify:network` | `verify:network ok` on each Node |
| Guard test | `pnpm test:tooling -- review-data-dir-guard.test.mjs` | Exit 0, 20 passed, on each Node |
| Hosted checks | `gh api repos/BeniCheni/keel/commits/<head>/check-runs` | Six of six `success` at the head: four cells, `swift` and `verify`. The Ubuntu cells ran 10 of the guard test's 20 and skipped the zsh 10; the macOS cells ran 20 |
| Body claims | every command in body v9's claims table | All match, the guard rows in bash and zsh |
| Mutations | my eighteen changes to line 21, four new ones and the two historical guards, in a temporary mirror | Of the eighteen, 16 killed and 2 survive as equivalent. Of the four new, 3 killed and 1 survives as F18 |
| Tables | `python3 -I tablecols.py` | 2/97, 1/44, 2/12 and 16/85 tables/rows, the body 2/34, 0 bad; the control exits 1 |
| Tripwire | `node tools/tripwire/cli.mjs .`, counted per class | Exit 0 and 0 in each of ten classes over the clone, body v9 and this seat's comment; each planted control gives exactly 1 `cusip` hit and exit 1 |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | N/A: no engine or golden fixture changes |
| UI matrix | N/A | No UI changes |
| Demo mode | `grep -c -i demo README.md` | Prints `0`: N/A while the README has no demo step (idea 50). Not a green check |

Not re-run, and why:

- **The owner's private-list check.** No Claude seat opens or runs it. Codex's zero counts at its six reads are Codex's claim. Body v9, edited at 17:28:22 EST, and this seat's comment are newer than Codex's last scan.
- **Beni's rulings.** R60.2, the risk-tier ruling, and R62.1 to R62.7 are his word, as this seat's two prompts and the Pass 1.5 brief give them. R62.7 is in no tracked file yet.
- **The PM's run window**, 17:25:26 to 17:26:36 EST. His word; the results reproduce here.
- **Codex's model and effort.** Unreported at all six reads. GitHub shows the owner's account as the author of each comment, so that Codex wrote them is each comment's own statement.
- **Linux.** No local Linux run. The hosted Ubuntu cells ran the bash cases only.
- **Other vendors' shell wrappers.** Claude Code's ran the guard, under zsh, in every command of this run. Codex's and Cursor's were not run here.
- **This seat's own counts.** The reply counts in the seat record, and the statement that the guard ran in every invocation, are mine alone, as F16 says of the first pass's.

## Estimates and model output

None.

## Risks and accepted costs

- **One guard mutant passes the test.** A later edit that drops the colon from `${TMPDIR:-/tmp}` would go through `verify` unseen, and step 3 would then stop where `TMPDIR` is set and empty. The guard at this head has the colon.
- **The guard depends on `set -a` being off.** Step 3 says so; the guard does not check it.
- **Linux coverage is bash only.** Both Ubuntu cells skip the zsh cases, and the body now says so.
- **F16 stays in a tracked brief** until the records PR, by R62.7. R62.7 and the PM's answers to F16 and F17 are recorded only in body v9 and in this seat's prompt, so the records PR has to carry them into a tracked file.
- **The index row says "in review"** and names Codex's cases as next. The merge-line records PR replaces it.
- **Texts no private-list check has read** are listed above. The scan before the merge needs to cover them.
- **The PR is reviewed under the rules on `main`.** A pass that starts after the merge uses the new step 3.
- **The hosted cells run a newer Node patch than the local pins**, 24.22.3 and 26.13.1 against 24.22.2 and 26.13.0. Both are green.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Holds. No version, lockfile or tag change |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | Holds. "Mergeable after fixes"; F1 is closed by `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a` with the test in `4734b326e6de338d5576090d29adc5c5aec932a8`, which fails against the old guard. F14, F16 and F18 are two Lows and a Medium, which this clause does not name |
| Nothing contested | Holds |
| `verify` green at tip; every number re-run | Holds. Green on both Nodes here and on GitHub at the head. What was not re-run is listed above and carries no number of mine |
| No sensitive path, dependency or schema change | Fails. One sensitive path, `.claude/skills/keel-pr-review/SKILL.md`. No dependency or schema change |
| Every commit cold-read by a non-author vendor (authorship record) | Holds. Seven Claude commits, each read by Codex (comments 7234277986, 7241031474, 7242984735, 7243855776, 7244355084 and 7246485978); three Codex commits, read by this seat |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. Send F18 back to Codex before the merge? I recommend "No": its mutant only stops the setup where `TMPDIR` is set and empty, the guard itself is right, and a third round costs a Codex commit and another re-run for one test case. "No" means the handoff block below, with F18 going to the ideas note beside F14. "Yes" means one Codex commit with a case in each shell for an empty `TMPDIR`, and this seat's re-run at the new head.

## Handoff block

This block is for a "No" to question 1. If the head moves, a re-run replaces it. Trailers checked: `git log --format='%an <%ae>' origin/main..HEAD` gives `Claude <noreply@anthropic.com>` seven times and `Codex <noreply@openai.com>` three times. Codex gave Pass 1, Pass 2 and its four re-reads, and Claude gave Pass 2.5 and its re-run. By this seat's prompt, the block holds the merge command only: the PM's handoff adds the private-list scan, `gh pr ready` and the post-merge checks.

```bash
gh pr merge 62 --repo BeniCheni/keel --squash --match-head-commit 6070ea7bf0515d1a83532911a0ed536afdc969cc --subject "docs(skills): guard the review skill's data folder setup (#62)" --body "Idea 97: setup step 3 of the review skill exported KEEL_DATA_DIR from a bare mktemp -d with no check, and export succeeds when mktemp fails, so a failed mktemp left the setup running with an empty value. S04 makes the data folder real, so this lands before its build.

Step 3 now runs in every shell invocation. It unsets KEEL_DATA_DIR first, so a value already exported is dropped. It assigns the variable from mktemp -d under TMPDIR, or under /tmp when TMPDIR is unset or empty, without export, so the assignment keeps mktemp's exit status. It requires an absolute path, as S04's storePath does, to an empty directory, listed with ls -Aq so that a dot file or an entry named only by a newline still counts. It exports the value only after every check, and if any check fails, || exit ends the invocation. Seats run it with set -a off, since under it every assignment exports. Idea 97 moves to Taken up or ruled out.

Codex's regression test, tools/acceptance/test/review-data-dir-guard.test.mjs, reads step 3's guard from the skill and runs ten cases in bash and ten in zsh, skipping the zsh cases where zsh is absent. tools/acceptance/test/helpers.mjs gains a timeout option for it. The Pass 0 and Pass 1.5 briefs and the docs/README.md row land with it. No version, dependency or gate clause changes.

Review: seven commits are Claude's and three are Codex's, and each got its cold read from the other vendor. Pass 1 (Codex) read 6c34b76e82c9a02d72f61c547d19f171132d1564 and found F1 (High: export discarded mktemp's status) and F2 (Medium: a relative TMPDIR gave a relative value), both fixed in 48a8f2f72bfdf313b5fb64dd3c34009ce577b65a. Pass 2 (Codex) read 48a8f2f72bfdf313b5fb64dd3c34009ce577b65a, closed F1 with its test in 4734b326e6de338d5576090d29adc5c5aec932a8 under Beni's ruling R62.1, and found three Mediums and one Low, F3 to F6, fixed in 502a9cc05e6f9ec989efa867ff54951e58a84792. Pass 2's re-read (Codex) read 502a9cc05e6f9ec989efa867ff54951e58a84792, added F3's and F4's cases in 13e8d4aba77297c9dca2b64c935a98e472d8d909, and found F7 (Medium), fixed in 99c38701e8e2e5cadc985d17ce75d9188bf2d090, and two Lows, F8 and F9, fixed in the PR body. Pass 2's second re-read (Codex) read 99c38701e8e2e5cadc985d17ce75d9188bf2d090 and found F10 (Medium), fixed in 9634b69bdc6a6a32c489d58e9a55fad9c955bedf. Pass 2's third re-read (Codex) read 9634b69bdc6a6a32c489d58e9a55fad9c955bedf and found F11 (Medium: the Pass 1.5 brief said a grep for its retired wording exits 1, and it exits 0 on the brief's own lines), carried under Beni's ruling R62.3 and fixed in 138afd1078302d222a343f932b1ea72d77ae336a. Pass 2.5 (a fresh Claude session, findings only) read 9634b69bdc6a6a32c489d58e9a55fad9c955bedf, gave 4734b326e6de338d5576090d29adc5c5aec932a8 and 13e8d4aba77297c9dca2b64c935a98e472d8d909 their cold read, and found two Mediums and two Lows: the test covered neither a folder holding only a dot entry (F12) nor an unset TMPDIR (F13), nothing checks the helper's timeout (F14), and the PR body did not say that the hosted Ubuntu cells skip the zsh cases (F15, fixed in the body). Under Beni's rulings R62.4 and R62.5, F12 and F13 went back to Codex as Mediums. Pass 2's fourth re-read (Codex) read 138afd1078302d222a343f932b1ea72d77ae336a, added F12's and F13's cases in 6070ea7bf0515d1a83532911a0ed536afdc969cc, and found two Lows: the Pass 1.5 brief states two of the Pass 2.5 seat's self-reported counts as facts (F16), and the PR body misnamed one case (F17, fixed in the body). Pass 2.5's re-run (the same Claude session) read 6070ea7bf0515d1a83532911a0ed536afdc969cc, gave it its cold read, and found F18 (Medium): no case sets TMPDIR to the empty string, so that half of the fallback is untested. Carried: F14 to the ideas note under R62.4, F16 to the records PR for this merge line under R62.7, and, by Beni's answer No to the re-run brief's question, F18 to the ideas note. .claude/skills/** is a sensitive path, so the shadow gate said would escalate and Beni merges.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>"
```

## Records note

Added by the PM for the records PR on 2026-11-28 (America/New_York). The two executive briefs above are the Pass 2.5 seat's texts, read as data from its PR comments:

- the first is from [issuecomment-7245352470](https://github.com/BeniCheni/keel/pull/62#issuecomment-7245352470), posted 2026-11-28 at 15:31:48 EST, at `9634b69`;
- the re-run's is from [issuecomment-7246996011](https://github.com/BeniCheni/keel/pull/62#issuecomment-7246996011), posted 2026-11-28 at 17:48:25 EST, at `6070ea7`.

GitHub lists no edit to either comment: the PR's GraphQL `comments` nodes give each `lastEditedAt` null and 0 `userContentEdits`. Each brief is its comment's "Executive brief" section, written out by `brief-from-comment.py` below, the script that `docs/reviews/pr-56-pass-2.5.md` prints, unchanged. It turns the section's first line into the title and its `###` headings outside code fences into `##`, drops the blank lines at the section's start and end, and keeps every other line as the seat wrote it. The first brief is lines 1 to 103 of this file, with SHA-256 `8bdba80586605e245fa8d74e727d2d42ec53787914be6701c3bfdc08e0ba449b`; the re-run's is lines 105 to 207, with SHA-256 `47ce1a2c1f8496c14fca5851fc933d7b860d150e17e2405ff01479f45a45fa1d`. To check: `gh api repos/BeniCheni/keel/issues/comments/<id> > c.json`, `python3 -I brief-from-comment.py c.json out.md`, and `sed -n 1,103p docs/reviews/pr-62-pass-2.5.md | cmp - out.md` (`105,207p` for the re-run).

**The first brief's handoff block never ran.** It was written for a "No" to its question 1. Beni answered "Yes (Recommended)" (R62.4), and the re-run's block replaced it. Beni ran the re-run's merge command with the seat's subject and pinned head, but passed the seat's body text from a file with `--body-file` rather than inline with `--body`, as the PM's handoff gave it. The squash message is the seat's subject and body byte for byte, as the merge checks below show.

**The merge.** Beni merged PR #62 on 2026-11-28 at 18:13:14 EST from the PM's handoff. Before `gh pr ready` and the merge, the handoff had Beni run the owner's private-list check over the diff, the commit messages, the PR title, body and body edits, every comment and the squash body. The PM ran none of that check, as no Claude seat does. The PM's checks, on its own clone, between 18:16:56 and 18:16:58 EST on 2026-11-28:

- `gh pr view 62 --json state,mergedAt,mergeCommit,headRefOid` gives `MERGED`, `2026-11-28T23:13:14Z`, squash `f9b52870f9bd271521082a0f611d64e0398ecc90`, and reviewed head `6070ea7bf0515d1a83532911a0ed536afdc969cc`.
- `git rev-list --parents -n 1 f9b5287` gives one parent, `0f26c2d501c865f20e7e4ed2cc5a1523b27f6666`, the base every pass read, so the base did not move.
- With the head fetched from `refs/pull/62/head`, `git diff --quiet 6070ea7 f9b5287` exits 0: both trees are `d4ced056afa0557ff67b2f0c97ad62d4068704c6`.
- The squash message is byte for byte the re-run's handoff text (`cmp` of `git log -1 --format=%B f9b5287` against the block's `--subject`, a blank line and its body). It ends with `Co-authored-by: Claude <noreply@anthropic.com>` and `Co-authored-by: Codex <noreply@openai.com>`.
- Push run 46200531213 at `f9b5287` completed with `success` (`gh run view 46200531213 --json headSha,event,status,conclusion`).
- `git ls-remote --exit-code origin refs/heads/docs/idea-97-data-dir-guard` exits 2, so the branch is deleted, and `git ls-remote --tags origin` prints nothing.

`brief-from-comment.py`, run as `python3 -I brief-from-comment.py <comment.json> <out.md>`:

```python
# python3 -I brief-from-comment.py <comment.json> <out.md>
# Writes the "## Executive brief" section of a keel PR review comment as a record:
# the section's first line ("PR #N, Pass ..., <date> America/New_York.") becomes the
# H1 "# Executive brief: PR #N, Pass ..., <date> America/New_York", "### " headings
# outside code fences become "## ", blank lines at the section's start and end are
# dropped, and every other line is kept byte for byte.
# The section ends at the next "## " heading outside a fence. Prints lines and SHA-256.
import hashlib, json, re, sys

src, out = sys.argv[1], sys.argv[2]
body = json.load(open(src, encoding="utf-8"))["body"]
lines = body.split("\n")
try:
    start = lines.index("## Executive brief")
except ValueError:
    sys.exit("no '## Executive brief' line")
section, fence = [], None
for line in lines[start + 1:]:
    m = re.match(r"^(`{3,}|~{3,})", line)
    if fence is None and line.startswith("## "):
        break
    if m:
        if fence is None:
            fence = m.group(1)
        elif set(line.strip()) <= set(fence[0]) and len(line.strip()) >= len(fence):
            fence = None
    section.append(line)
if fence is not None:
    sys.exit("unclosed fence in the section")
while section and section[0] == "":
    section.pop(0)
while section and section[-1] == "":
    section.pop()
head = re.fullmatch(r"(PR #\d+, Pass .+ America/New_York)\.", section[0])
if not head:
    sys.exit("first line is not 'PR #N, Pass ..., <date> America/New_York.': " + section[0][:80])
result, fence = ["# Executive brief: " + head.group(1)], None
for line in section[1:]:
    m = re.match(r"^(`{3,}|~{3,})", line)
    if m:
        if fence is None:
            fence = m.group(1)
        elif set(line.strip()) <= set(fence[0]) and len(line.strip()) >= len(fence):
            fence = None
    if fence is None and not m and line.startswith("### "):
        line = line[1:]
    result.append(line)
text = "\n".join(result) + "\n"
open(out, "w", encoding="utf-8").write(text)
print(len(result), hashlib.sha256(text.encode("utf-8")).hexdigest())
```
