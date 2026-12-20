# Pass 1.5 brief: PR #105 (S00.3 seat records, spec)

Written by the PM on 2026-12-20 (America/New_York), after reading Codex's Pass 1 comment, [7890944346](https://github.com/BeniCheni/keel/pull/105#issuecomment-7890944346), at head `9960344f19c695821787c908918b4ff865b82225`. Like the Pass 0 brief, it lives in the PR, in the commit that revises the spec (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-105-pass-1.5.md`). Codex receives it for the re-read.

Pass 1 gave the plan challenge, found 1 High and 12 Medium, F1 to F13, and committed nothing (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/docs/s00.3-spec` printed `9960344` before the PM's fix). The PM reproduced all thirteen and accepts all thirteen. All are fixed in one Claude commit, the one that adds this brief. None is rework for a builder: the spec is the PM's.

## Beni's rulings

None new. R105.1, "Codex re-reads (Recommended)", in the Pass 0 brief, sets what happens next.

## How this brief adjudicated

Every disposition rests on a run in this session or on reading lines at the head above or in elenchus at `d492bcc`. No user data folder, no private list and no Pass 1 clone was opened. The case numbers are the spec's, after the fix; `replay-probe.mjs`, printed in the PR body, runs them all.

| Probe | Result |
| --- | --- |
| Cases 24a and 24b: round one's 1.7 leaves out its commit, or covers one by the other vendor, and round two's is right | `check` prints no `FAIL` and `status` names `authorize` |
| Case 24c: the same review as 24a, read right after round one's 1.7 | `FAIL commits` |
| The read-back part of the script: `check` after each record in turn, in the 16 listed reviews that are in order | 124 runs, none with a `FAIL` that names the record just posted |
| Case 5, the redesign, read right after its fresh Pass 1 | `FAIL finding-carry` on round one's Pass 1.7 record, which lacks the new id, and nothing on Pass 1's own. It clears when round two's Pass 1.7 is posted |
| Cases 25a and 25b, and 26a to 26c: a High in the PR body closed at the same head | Pass 2 or Pass 2.5 can correct its own record while no later pass has recorded. A second 1.7, marked as a re-read or not, and a Pass 2 record after Pass 2.5's are refused with `FAIL schema` |
| Cases 27a and 27b: a High still open at Pass 2.5 | A correction after Pass 3's record is refused. A Pass 3 record that gives the High `fixed` is accepted |
| Cases 22c and 23: round two's 1.7 and Pass 2 both missing | Passes when Pass 2.5 had already recorded; `FAIL sha-chain` when it had not |
| Cases 29a and 29b: Pass 1 skips every file; Claude reviews Claude's build, with Pass 2.5 on the builder's model | Both pass |
| A Pass 2.5 record from Cowork, under `9960344`'s configuration | `FAIL route` |
| Cases 30a and 30b: Pass 0's record refused twice, and three times | `status` names Pass 0, then `escalate to Beni` |
| Each key and list entry of the configuration deleted in turn, and the cases run again | Every deletion that elenchus accepts changes at least one case, except `seat_kind` on Pass 1.7. elenchus treats a pass with no `seat_kind` as one that writes (`dist/load.js`, `const writes = kind !== "read-only" && kind !== "none"`), so `status` and `check` give the same answer without it |
| `elenchus --help` at the pin | Prints the usage and exits 2 |
| `elenchus status 105 --repo BeniCheni/keel`, without `--config` | Exits 2: `no .elenchus.json` on the base |
| `schema/seat-record-1.1.json` at the pin | `additionalProperties` is `false` and there is no `schema_version`, so a v1.2 record is not valid under it |
| A comment with two `json` blocks, through `dist/records.js` | `extractRecord` returns the last one; `hasUnreadJsonFence` returns `true` |
| A line added to `package.json`, then `git diff --stat` and `git diff --exit-code` on it | Exit 0 and exit 1 |
| `git show origin/main:AGENTS.md`, the Pass 2.5 row | "Claude, fresh session, not the PM's, the builder's or the pre-read's": no runtime is named |

## Per finding

| Pass 1 # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F1 | Medium | accept | Reproduced, cases 26a and 26c. | Records, "A round with no commit": no second 1.7 at the same head; the remediation check, and Beni's confirmation for a High, go in a comment without a record; the one pass that still can corrects its own record. Cases 25 and 26. |
| F2 | Medium | accept | Reproduced by reading: the table gave Pass 1.7 to "Builder" only, and "Briefs stay off the branch" did not say what a spec PR does. | The Pass 1.7 row names the PM on a spec PR. "Briefs stay off the branch" covers a full-depth spec PR and a Pass 0 brief that is already on the branch. Case 28. |
| F3 | High | accept | Reproduced, cases 24a to 24c. The Goal's promise was false once round two had recorded. It is also false for a commit by the wrong vendor, which Codex did not report. | The Goal is narrowed. Records gains "Read-back": the poster runs `check` right after posting, and Pass 2 and Pass 2.5 run it, with a `git log` comparison, before they read. Pass 2.5 repeats the comparison for every round. Case 24 holds both halves: the review that passes, and the `FAIL commits` that the read-back step catches in time. |
| F4 | Medium | accept | Reproduced, cases 22c and 23. | Case 22 names the three gaps, and case 23 is the one that fails. "Passes" and "Gap" are defined above the table, with `authorize` and "no gate configured" spelled out. |
| F5 | Medium | accept | Reproduced, case 27a. The PM's sentence "whatever Pass 3 says" was also false: case 27b. | "A High that Beni lowers" says what Pass 3 can and cannot do, that a correction after Pass 3's record is refused and goes to Beni, and what a `fixed` there rests on. Case 27. |
| F6 | Medium | accept | Reproduced, above. | Cowork joins Pass 2.5's route, and Scope 1 says where each route comes from. Cases 16 and 31, and a mutant that takes Cowork away. |
| F7 | Medium | accept | Reproduced, case 29. | Four new lines under "What elenchus does not check": separate sessions, files skipped, evidence for each closed High, and the number of rounds. What a record cannot show is listed as stated or not verified. Case 29. |
| F8 | Medium | accept | Reproduced, above. The two texts agreed on full reviews and said nothing on short ones. | Records and Scope 3 say a short review's record gives `coverage`. Scope 3 names both functions. AC6 adds a records PR's cold read and a comment with two blocks. |
| F9 | Medium | accept | Reproduced by reading: `not_verified`, `next_route` and `verdict` are free text in a comment every later seat can open. | Pass 0 and 1.5 records use fixed words, and the validator refuses any other optional field. A redesign's fresh Pass 1 opens earlier records only after its own read. |
| F10 | Medium | accept | Reproduced, above. | AC1 expects the usage line and exit 2. |
| F11 | Medium | accept | Reproduced, above. | AC2 uses `git diff --exit-code`, against the merge base so that a move of `main` does not fail it. AC3, AC7 and AC9 name the exit code they need, and AC9 fails on an error as well as on a match. |
| F12 | Medium | accept | Reproduced, above: the trial asked seats to break a rule still in force. | Decision 9: the build PR is reviewed under `main`'s rules, and the first six-pass PR after it is the live trial. The PM left out Codex's offline trial on the build PR, since the replay already runs the same code offline. |
| F13 | Medium | accept | Reproduced, case 30. Two more settings had no case: whether Passes 0, 1 and 1.5 may write, and Pass 2 in `carries`. | Cases 12, 14 and 17 grow, and cases 30 and 31 are new. The mutation floor adds nine configuration mutants. |

## What the re-read gets

Codex re-reads the commit that adds this brief, at the head that `git ls-remote` shows for `docs/s00.3-spec`, by R105.1, and checks each fix above against its finding. Decisions 6 to 9, the Records section, the replay cases and the validator's conditions stay the PM's, open on their merits.
