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

## After re-read 1

Written by the PM on 2026-12-20 (America/New_York), after reading Codex's re-read 1, [7891287386](https://github.com/BeniCheni/keel/pull/105#issuecomment-7891287386), at head `d918666173d3144dcb81e005fc93f6f771964c5c`. It found F2, F4 to F8 and F10 to F13 fixed; F1, F3 (High) and F9 open in part; and three new Mediums, F14 to F16. The PM reproduced all six and accepts all six. They are fixed in one Claude commit, the one that adds this section.

### Probes

Each ran in this session on elenchus at `d492bcc`, or on Git alone. `replay-probe.mjs` and `round-probe.mjs` are both printed in the PR body.

| Probe | Result |
| --- | --- |
| Case 24d: round two's 1.7 starts after a commit that no record lists | `check` prints no `FAIL` at any point, and `status` names `authorize` |
| The same late start in round one | `FAIL sha-chain` on Pass 1.7, so only later rounds have the gap |
| Case 24e: the other vendor wrote every fix, and the 1.7 names that vendor's runtime | No `FAIL` |
| `round-probe.mjs`, the validator's new Pass 1.7 conditions on commits in a temporary Git repository, with `main` merged in | 10 records for each of a Claude and a Codex build. The 3 right ones are accepted, and the 7 wrong ones refused, each for its own reason: a left-out commit, a left-out merge, a late start, the other vendor's commit listed, the other vendor's commit under its own runtime, the wrong runtime, and a commit after the record |
| Case 32: a redesign after Pass 2, and after Pass 2.5. The fresh Pass 1 opens a finding and needs no commit | Right after the fresh Pass 1, `FAIL finding-carry` on each later record. All clear once 1.7 is corrected and Pass 2, and Pass 2.5 if it had recorded, record again |
| Case 33: the same without Pass 2's new record; and with the 1.7 correction marked `reread` | `FAIL finding-carry` on Pass 2 to the end; `FAIL schema` |
| The preflight rule, before each Pass 2 and Pass 2.5 record of the reviews that are in order | 45 preflights, none stopped by a `FAIL` that names an earlier pass |
| `schema/seat-record-1.2.json`, `source`, `recommended_by` and `confirmed_by` | Free strings |
| `.claude/skills/keel-pr-review/SKILL.md`, section 1 step 1 | Fetches `title,body` before the diff is read |
| `status` on a review whose Pass 2.5 has not recorded | Names Pass 2.5. Pass 3 is next only once that record is posted |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F1 | Medium | accept | Reproduced by reading Scope 5 against Records. | Scope 5 and Records' Rounds say the same: a first round always ends with a Pass 1.7 record, and a later one only if it moved the head. It counts either way. |
| F3 | High | accept | Reproduced, cases 24d and 24e. Both commands trust the start and the runtime the record gives. | The validator compares a Pass 1.7 record with Git, from a start and a vendor that the reader supplies and never takes from the record. The poster runs it before posting, Pass 2 and Pass 2.5 before they read, and Pass 2.5 once for every round. AC6 tests each condition in a temporary repository, on both builds. |
| F9 | Medium | accept | Reproduced, above. | The validator fixes every `source` and `route` value, and a Pass 0 or 1.5 record has no free text left. The skill's section 1 step 1 stops fetching the title and body, and every fresh Pass 1 opens them after its own read. |
| F14 | Medium | accept | Reproduced, cases 32 and 33. | Records' "A redesign": each later pass that had recorded records again, on either build. Read-back: Pass 2 and Pass 2.5 stop on a `FAIL` that names an earlier pass, and not on one about a record that is due to be replaced. |
| F15 | Medium | accept | Reproduced, above. | Decision 9: the record first, then the read-back in the executive brief. |
| F16 | Medium | accept | Reproduced by reading: a branch can predate the build. | Decision 9: the head must hold the build before Pass 0 records, with the `git cat-file` command that tests it. |

Two places where the fix differs from Codex's wording:

- **F3, no recorded base SHA.** `main` moves only by a PR merge (`AGENTS.md`, Merge gate), so a commit of `main` that was merged into the branch stays reachable from `origin/main`. After a fetch, `--not origin/main` gives the same answer whenever it runs.
- **F14, no escalation.** Codex would send Beni any redesign whose normal routing leaves an old record standing. The PM has Pass 2 record again instead, because a fresh Pass 1 has findings to adjudicate and that is Pass 2's work. On a Codex build whose redesign Pass 2.5 sent, this is one Pass 2 read more than `AGENTS.md` names today. It is the PM's reading, told to Beni with this commit, and his to overrule.

### What re-read 2 gets

Codex re-reads the commit that adds this section, at the head that `git ls-remote` shows for `docs/s00.3-spec`, by R105.1.

## After re-read 2

Written by the PM on 2026-12-20 (America/New_York), after reading Codex's re-read 2, [7893896901](https://github.com/BeniCheni/keel/pull/105#issuecomment-7893896901), at head `5eafec4a7cde57c09f05528ff320f82b143ca621`. It found F2, F4 to F13 and F15 fixed; F1, F3 (High), F14 and F16 open in part; and three new Mediums, F17 to F19. The PM reproduced all seven and accepts all seven. They are fixed in one Claude commit, the one that adds this section.

**Ruling from Beni, 2026-12-20, in the PM's session, after re-read 1.** R105.2, "Keep the extra read", to whether Pass 2 records again when Pass 2.5 sends a Codex-built PR back for a redesign, over bringing each such case to him. It settles the second difference listed under "After re-read 1". It is the spec's Decision 10.

### Probes

Each ran in this session on elenchus at `d492bcc`, or on Git alone. Both scripts are printed in the PR body.

| Probe | Result |
| --- | --- |
| `round-probe.mjs`, round one's record held to the head under review after round two | Refused, though the record is right |
| The same review with each round held to its own two ends | Both rounds accepted |
| The same script, round one's left-out commit hidden by round two's record; no record for round two; a commit after the last round; a commit between the last record and its cold read | Each refused |
| The same script, `main` merged in and `origin/main` not fetched | A right record is refused, and accepted after the fetch |
| The same script, the merge commit listed twice in place of the fix | The comparison printed with `5eafec4` accepts it. With no repeats allowed it is refused |
| Case 34: Pass 2 records before 1.7 does | `FAIL sequence` on that first record, to the end, after a same-head correction and after a re-read at a later head alike |
| Every `FAIL` that `check` prints before a Pass 2 or 2.5 record in the reviews that are in order | Only `finding-carry`, only in case 32, and only on records older than the fresh Pass 1: 5 of 53 preflights |
| Case 22's fourth part: a Codex build, a redesign of a finding Pass 2 already lists, no new Pass 2 record | `check` prints no `FAIL` at the end, and `status` names `authorize` |
| A head that holds only `tools/elenchus/validate.mjs` | The old test accepts it, and the new one refuses it. The new one also refuses a head without the build, and any head while `main` has no build |
| Case 31, with `AGENTS.md` and `null` in every record's `route` | Passes, like case 1 |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F1 | Medium | accept | Reproduced by reading the checklist against Records' Rounds. | The checklist's first point: a round with a Pass 1.7 record passes the validator, a later round without one is checked in its comments, and both count. |
| F3 | High | accept | Reproduced, above, both parts. | Records' Rounds defines a round's two ends by what the cold reads before and after it read, with the head under review as the last round's end. Read-back and Pass 2.5's own check both use that one definition. Scope 3: `git fetch origin` right before every run of the validator, the writer's included. AC6 names the new cases. |
| F14 | Medium | accept | Reproduced, case 34. | Read-back allows one kind of `FAIL` and stops on the rest. After Pass 2.5's record no `FAIL` is left, and one that no correction clears goes to Beni. The replay tests both what preflight allows and four reviews it stops. |
| F16 | Medium | accept | Reproduced, above. | Decision 9: the build's squash commit has to be an ancestor of the head. |
| F17 | Medium | accept | Reproduced, above. The spec's words already asked for the exact set, and the PM's script did not. | Scope 3 says each commit once and nothing else, the script refuses a repeat, and AC6 names the case. |
| F18 | Medium | accept | Reproduced by reading the Seats table: a standing pin has nobody's confirmation. | Scope 3 and Records: `recommended_by` is `AGENTS.md`, `PM` or `null`, and `confirmed_by` is `Beni` or `null`. Both stay closed lists. |
| F19 | Medium | accept | Reproduced, above. | The checklist's second point, on either build; Scope 5, for Independence in `AGENTS.md`; Scope 6, for the skill; Decision 10; and case 22. |

Three places where the fix differs from Codex's wording:

- **F1, the latest comment, not each posted one.** A wrong record that its seat corrected stays on the PR, and it would fail the validator for good.
- **F14, not only new ids.** When Pass 2.5 opens a finding and sends a redesign, the fresh Pass 1 repeats that earlier id, and `check` then finds it missing from the older Pass 2 record. So what Read-back allows depends on the record's age, not on whether the id is new.
- **F16, no second test for each tool file.** A head that descends from the build's squash commit lacks one of its files only if the branch itself removed it, and that is a change to a sensitive path, in the diff every seat reads.

### What re-read 3 gets

Codex re-reads the commit that adds this section, at the head that `git ls-remote` shows for `docs/s00.3-spec`, by R105.1.

## After re-read 3

Written by the PM on 2026-12-20 (America/New_York), after reading Codex's re-read 3, [7898820106](https://github.com/BeniCheni/keel/pull/105#issuecomment-7898820106), at head `a681e7976ae56069da4ac99080af597d3975c5fd`. It found F1, F2, F4 to F13, F15 and F17 to F19 fixed; F3 (High), F14 and F16 open in part; and one new Medium, F20. The PM reproduced all four and accepts all four. They are fixed in one Claude commit, the one that adds this section.

F3 was open for a third time because each fix measured one round better, and nothing asked whether the rounds together cover the review. This commit drops the round's two ends that the last one defined, and asks that one question. The PR's Pass 1.7 records form a chain from the head the first Pass 1 read to the head under review, and each lists what Git lists for its own stretch. The writer, the PM before a redesign's fresh Pass 1, Pass 2 and Pass 2.5 all run the same command on all of them.

### Probes

Each ran in this session on elenchus at `d492bcc`, or on Git alone. Both scripts are printed in the PR body.

| Probe | Result |
| --- | --- |
| Case 24's last part: a redesign's commit in no Pass 1.7 record, and the fix after its fresh Pass 1 in one; on a Claude and a Codex build, the redesign's commit by the other vendor in both | `check` prints no `FAIL` at the end, and `status` names `authorize` |
| `round-probe.mjs`, the same review under the chain | Refused on both builds: the record after the fresh Pass 1 does not start where the last one ended. The PM's check before that Pass 1 refuses it too, since the last record does not end at the head |
| The same script, every sequence of up to three records over seven commits, `main` merged in, each record from any commit to any other and listing all that Git lists or all but one | 980,199 sequences on each build. The chain accepts 145, and none of them leaves a commit in no record |
| Case 35: that redesign's commit recorded late, in one 1.7 with the fix | `FAIL sha-chain`, to the end. The chain accepts it, so the commits are recorded, and what is left is for Beni |
| Case 36: Pass 2 drops a finding, then records again after a redesign | `FAIL finding-carry` on its first record, to the end. Preflight stops before the fresh Pass 1 and again before Pass 2 |
| Preflight in the reviews that are in order, now before a redesign's fresh Pass 1 too | 58, of which 5 show the one `FAIL` that is allowed, and none stops |
| Decision 9's two commands, six checks per build | Pass with the build merged in, and with the configuration then edited. Refused before the build merges, without it, with only `validate.mjs`, and with the lockfile removed |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F3 | High | accept | Reproduced, above, on both builds. | Scope 3: the chain. Records: every commit is in a Pass 1.7 record before a cold read of it starts, a redesign's included, and the PM runs the two checks before the fresh Pass 1. The checklist's first point runs the same command at Pass 2.5's head. AC6 names the gap, and asks for the run over every sequence. |
| F14 | Medium | accept | Reproduced, case 36. | Read-back allows the `FAIL` only for a finding that no record before the named one has. A seat can read that off the comments, and an omission that already failed never meets it. |
| F16 | Medium | accept | Reproduced, above. | Decision 9: a second command, which names any file that `main` has under `.elenchus.json` and `tools/elenchus` and the branch lacks. If merging `main` does not bring it back, the PM stops and asks Beni. |
| F20 | Medium | accept | Reproduced by reading: Read-back let a review go on past a `FAIL` that its next lines and Decision 9 did not allow. | Read-back: Beni's ruling lets later passes go past that one `FAIL` or reason, and past no other. The validator names every reason it finds, so a ruling on one hides no other. Decision 9 says the same of the trial, with the output and the ruling side by side. |

One place where the fix differs from Codex's wording:

- **F16, no list of required files.** The command compares the branch with `main` over the whole folder, so a file that a later change adds there is covered without an edit to the spec.

### What re-read 4 gets

Codex re-reads the commit that adds this section, at the head that `git ls-remote` shows for `docs/s00.3-spec`, by R105.1.

## After re-read 4

Written by the PM on 2026-12-20 (America/New_York), after reading Codex's re-read 4, [7900309365](https://github.com/BeniCheni/keel/pull/105#issuecomment-7900309365), at head `967fbd19a804329d68b5077bac393855d1718eb6`. Its verdict is "Mergeable after fixes", with no High open: F3, F14 and F20 are fixed, F16 is open in part, and F21 is a new Medium. The PM reproduced both and accepts both. They are fixed in one Claude commit, the one that adds this section.

### Probes

Both ran in this session with `round-probe.mjs`, printed in the PR body, on a Claude and a Codex build.

| Probe | Result |
| --- | --- |
| The lockfile renamed inside `tools/elenchus`, with `main` merged in | Decision 9's command at `967fbd1` accepts the head. With `--no-renames` it is refused |
| Every sequence of up to three records, with coverage counted only from the records that stand | Unchanged: 980,199 sequences on each build, 145 accepted, none with a commit left out |
| The same run with a fault planted, a check that also counts the commits of a replaced record | The test reports commits left out in 242 accepted sequences on each build, the number Codex measured |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F16 | Medium | accept | Reproduced, above. Git pairs the missing path with the new one and reports a rename, which the filter leaves out. | Decision 9: the command takes `--no-renames`. |
| F21 | Medium | accept | Reproduced, above. The test took a commit as recorded if any record listed it, a replaced one included. | AC6 works out the records that stand apart from the validator, and requires the run with the planted fault to report commits left out. The PM's script does both. |

## After the merge

Added by the PM on 2026-12-20 (America/New_York), in #105's records PR.

- **The merge:** Beni squashed #105 onto `main` as `88c1f727224ba6e0c8cc621a95710d20f0b37318` at 22:35:31 EST on 2026-12-20 (03:35:31Z on 2026-12-21), from head `be5135726e2069bf1b95e6bd7489bb17e56dfc3a` (`gh pr view 105 --repo BeniCheni/keel --json mergedAt,mergedBy,mergeCommit,headRefOid`).
  - Its parent is `6932fff`, #102's squash (`git rev-parse '88c1f72^'`), and its tree is `d53a9abbfe64d3646aac61d8f3c0882736780b04`, the merged PR head's (`git fetch origin pull/105/head`, then `git rev-parse '88c1f72^{tree}' 'be51357^{tree}'`).
  - It changes 4 files, with 516 insertions (`git diff --shortstat 88c1f72^ 88c1f72`): the spec, this brief, the Pass 0 brief and the index row.
  - It carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B 88c1f72 | grep -i co-authored-by`). Its message says that no re-read checked `be51357` (`git log -1 --format=%B 88c1f72`).
- **The first attempt:** Beni's first `gh pr merge` was refused ("the base branch policy prohibits the merge") because the required `verify` check had not finished at `be51357`. It completed at 22:35:13 EST (`gh api repos/BeniCheni/keel/commits/be5135726e2069bf1b95e6bd7489bb17e56dfc3a/check-runs`), and the merge followed at 22:35:31. The refusal is from Beni's terminal output, shown to the PM in chat; it is not publicly checkable.
- **CI:** all six check-runs on `be51357` succeeded. On the push to `main`, run 50722220533, attempt 1, started 22:35:34 EST, was last updated at 22:38:25 EST and has conclusion `success`, with all six check-runs `success` (`gh api repos/BeniCheni/keel/actions/runs/50722220533` gives `run_started_at`, `updated_at`, `run_attempt` and `conclusion`; `gh api repos/BeniCheni/keel/commits/88c1f727224ba6e0c8cc621a95710d20f0b37318/check-runs` gives the six check-runs). The PM did not re-run `pnpm verify` at `88c1f72`: its tree is the merged PR head's, `be51357`, which no Codex read checked, and the PM's own checks of it are in the PR body (`gh pr view 105 --repo BeniCheni/keel --json body`).
- **Ruling 3, R105.3, no re-read 5:** Codex's re-read 4 said "Mergeable after fixes", with no High open and two Mediums left, F16 and F21. The PM fixed both in `be51357` (two lines of the spec and the PM's script in the PR body) and asked Beni in chat whether #105 should merge without a re-read 5, "Merge" or "Re-read". He answered by merging, and then wrote "Merged." That stands as the ruling. It departs from R105.1, under which Codex re-reads each fix commit until one finds the spec mergeable, as R80.4 did for #80: no Codex read checked `be51357`. The PM's own checks of it are in the PR body: the replay and round scripts, `pnpm verify` on Node 24.22.2 and 26.13.0 with an empty data folder, and the tripwire scan with a planted control. The ruling is an owner-confirmed chat answer, not publicly checkable.
- **The reviews,** five Codex comments on #105, each of GPT-6.2 Sol at High requested, with neither model nor effort reported, and each at one head:
  - Pass 1 ([7890944346](https://github.com/BeniCheni/keel/pull/105#issuecomment-7890944346)), 12:10:22 EST at `9960344`, Not mergeable: F1 to F13, with F3 High and the rest Medium.
  - Re-read 1 ([7891287386](https://github.com/BeniCheni/keel/pull/105#issuecomment-7891287386)), 12:32:36 EST at `d918666`, Not mergeable: F14 to F16 new, F3 still High.
  - Re-read 2 ([7893896901](https://github.com/BeniCheni/keel/pull/105#issuecomment-7893896901)), 15:23:07 EST at `5eafec4`, Not mergeable: F17 to F19 new, F3 still High.
  - Re-read 3 ([7898820106](https://github.com/BeniCheni/keel/pull/105#issuecomment-7898820106)), 20:39:19 EST at `a681e79`, Not mergeable: F20 new, F3 still High.
  - Re-read 4 ([7900309365](https://github.com/BeniCheni/keel/pull/105#issuecomment-7900309365)), 22:11:07 EST at `967fbd1`, Mergeable after fixes: F3, F14 and F20 fixed, F16 open in part, and F21 new. Both open findings are Medium.
- **Findings:** F1 to F21, one High (F3, which stayed open through four reads) and twenty Medium, no Low. The PM accepted all 21 and fixed all 21, in the spec and in its scripts in the PR body. The brief holds 32 dispositions in all (`grep -c -E '^\| F[0-9]+ \|' docs/reviews/pr-105-pass-1.5.md`). All seven commits are Claude's (`git log --format='%h %an' 6932fff..be51357`).
- **Rulings:** R105.1 (Codex re-reads, no Pass 2 or Pass 2.5), R105.2 ("Keep the extra read", now the spec's Decision 10) and R105.3 above, all owner-confirmed chat answers.
- **#103 merged next:** Beni squashed #103 as `965446b9cf420a00f4b8b8389abb30c1c56931b0` at 22:39:57 EST, four minutes after this PR (`gh pr view 103 --repo BeniCheni/keel --json mergedAt,mergeCommit`). It changes none of this PR's files, and its records are not part of this records PR. With both merged, the two PRs that the S00.3 build waited on are done.
- **Not recorded:** whether Beni ran the owner's private-list check on `be51357` before merging. The squash message does not say. Codex's check on `967fbd1` found 0 in every source.
- **Owed:** the build the spec names, on Fable 5.2 High in one draft PR on `s00.3/seat-records` (spec, line 5), after the PM checks the Fable share and asks Beni whether a Fable cold review is waiting. This brief's records PR has its own merge line, which rides in the next records PR.

## The records PR's merge

Added by the PM on 2026-12-23 (America/New_York), in #110's records PR. #107 recorded this PR, and #102's merge line.

- **The merge:** Beni merged #107 at 11:53:10 EST on 2026-12-21 (16:53:10Z) as squash `44483b3af8f689ba245fbd970eee9740ee417972`, from reviewed head `20765b1a8e3f8232336e677f40a206134ce0df2e` (`gh pr view 107 --repo BeniCheni/keel --json mergedAt,mergedBy,mergeCommit,headRefOid`).
  - Its parent is `965446b`, #103's squash, and its tree is `dafec932dbdfd33fafb6ee7fb06528f1084a300c`, the reviewed head's (`git fetch origin pull/107/head`, then `git rev-parse '44483b3^' '44483b3^{tree}' '20765b1^{tree}'`).
  - It changes 3 files, with 39 insertions and 1 deletion (`git diff --shortstat 44483b3^ 44483b3`).
  - **It carries Claude's `Co-authored-by:` trailer alone** (`git log -1 --format=%B 44483b3 | grep -i co-authored-by`). Codex gave both cold reads, and `AGENTS.md` (Merge gate) asks a trailer for every vendor that wrote or reviewed. `main` is not rewritten, so this line is the record of it.
- **CI on the push to `main` was red.** Run 50851204466, attempt 1: `cell (macos-latest, node 24)` was cancelled with no step run and no runner, so `verify` failed. The other four check-runs passed (`gh api 'repos/BeniCheni/keel/actions/runs/50851204466/attempts/1/jobs?per_page=50'`). It was not re-run. That is issue #99.
- **The reviews,** two Codex comments on #107, GPT-6.2 Sol at High requested in both, with neither model nor effort reported:
  - The records cold read ([7916672970](https://github.com/BeniCheni/keel/pull/107#issuecomment-7916672970)), 10:09:35 EST at `743d6e6`, said Mergeable after fixes: F1 to F3 (Medium) and F4 (Low).
  - Its re-read ([7919429420](https://github.com/BeniCheni/keel/pull/107#issuecomment-7919429420)), 11:41:45 EST at `20765b1`, said Mergeable after fixes: F1 to F4 fixed, and F5 (Low), a figure in the PR body without its command. The command was added to the body at 11:42:49 EST, with no new commit, before the merge (`gh api graphql` on #107's `userContentEdits`; the squash message says so too).
- This merge line was added in #110's records PR.
