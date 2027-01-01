---
name: keel-pr-review
description: "Run one pass (1, 2 or 2.5) of the keel six-pass review on a pull request: fresh clone, reproduce every claim, report what reproduces, post one PR comment, and evaluate the merge gate at Pass 2.5. Manual only, because it posts to the PR and, after gate activation, can merge."
disable-model-invocation: true
---

# /keel-pr-review

Usage: `/keel-pr-review <PR number or branch> [--pass 1|2|2.5] [--no-merge]`. The default pass is 1. A branch with no PR means the base is `origin/main`; open a draft PR first.

`AGENTS.md` owns every rule this skill applies. If this file and `AGENTS.md` disagree, `AGENTS.md` wins and the disagreement is a finding.

Seats: `AGENTS.md` (Seats) gives every seat's vendor, model and effort. Claude builds slices by default, and Codex builds on Beni's word. On a Claude-built PR, Codex runs Pass 1 and a fresh Codex session runs Pass 2. On a Codex-built PR, a fresh Claude session runs Pass 1, and a second fresh Claude session, neither the PM's nor the Pass 1 session, runs Pass 2. Pass 2.5 is a fresh Claude session, not the PM's or the builder's, never on the builder's model. Review seats commit no fixes: report every finding, and the PM routes each one that needs a change to the builder as rework. Every commit needs a cold read from a vendor that did not author it; follow the authorship record in the Pass 0 and 1.5 briefs and the rule in `AGENTS.md`. Never give the cold read of a commit your vendor wrote. If no eligible seat exists for a commit, stop and escalate. A records PR (`AGENTS.md`, Records PRs) gets no passes from this skill: the records and fast-track cold-read seat gives one cold read and posts one short comment, with no briefs, ending with a seat record (section 7). A sensitive-path slice that Claude builds on Fable 5.2 also gets a pre-read, which is not a pass: it posts nothing, and no brief cites it. Passes 0 and 1.5 are PM briefs written outside this skill, using `pass-0-brief.md` and `pass-1.5-brief.md` in this folder.

## 0. Setup

1. Read `AGENTS.md` in full. Run `TZ=America/New_York date` and use that date everywhere.
2. Work in a fresh clone, never the main working copy:
   `gh repo clone <owner>/keel /tmp/keel-pr-<N> && cd /tmp/keel-pr-<N> && gh pr checkout <N>`
3. Point the app's data folder at an empty temp directory for the whole session, in every shell invocation:
   `unset KEEL_DATA_DIR keel_entries && KEEL_DATA_DIR="$(mktemp -d "${TMPDIR:-/tmp}/keel-data.XXXXXX")" && case "$KEEL_DATA_DIR" in /*) ;; *) false ;; esac && test -d "$KEEL_DATA_DIR" && keel_entries="$(ls -Aq "$KEEL_DATA_DIR")" && test -z "$keel_entries" && export KEEL_DATA_DIR || exit`
   `unset` drops any value already exported, so the new path stays unexported until every check passes. Run step 3 with `set -a` off: under it, every assignment exports, the new path included. The plain assignment keeps `mktemp`'s exit status, which `export` would discard. Then the value must be absolute, as S04's `storePath` requires, and an empty directory: `ls -Aq` prints each non-printing character, a newline included, as `?`, so every entry leaves output that command substitution keeps, and a file named only by a newline still counts. Only then is it exported. If any check fails, go no further. The user's real data folder must be unreachable.
4. Before anything else, flag in your notes: a release; a new dependency; any sensitive path touched (list in `AGENTS.md`); any network call; any number in the PR body without a reproducing command, which a fresh Pass 1 flags once it has opened the body (section 1, step 4).
5. Seat conduct (`AGENTS.md`): write only inside your fresh clone and your own temporary folders, and commit and push nothing; open nothing your prompt does not name, the host's own logs and settings included, without asking Beni first; save no memory notes; re-run or cancel no CI job. If a job gets no runner, wait for the automatic retry's next try: it makes up to six tries in all, tries by hand among them. Read the run's attempt number with `gh api repos/BeniCheni/keel/actions/runs/<id> --jq .run_attempt`. Stop and tell the PM when the sixth try gets no runner, or when that number has not gone up 30 minutes after an attempt ended, and until then re-run nothing by hand: the retry does not count a try that starts and fails between its last look at the run and its request, so a re-run by hand can make a seventh (`AGENTS.md`, Seat conduct, the bullet that begins "No seat cancels a CI job"; S00, Decision 9). The retry's own job, `retry`, prints one line for each attempt it looked at. It says `retry` only once GitHub took the request, `stop` with the reason when it asked for nothing, and `fail` when a read or the request failed or an answer could not be used.

## 1. Read

1. Take the head SHA from GitHub, not from any prompt: `gh pr view <N> --json headRefOid,baseRefName,files`. That gives the head, the base and the file list, and neither the PR's title nor its body. Pass 2 and Pass 2.5 then run the two checks of section 7 (Records, Before anyone reads new commits) before they read anything else.
2. Read the spec lineage: `docs/specs/sNN-*.md`, any design brief it names, and the brief the PM gives you: for Pass 1 the Pass 0 brief, which on a PR that posts the full set of records lands as `docs/reviews/pr-<N>-pass-0.md` only after the merge (section 7, Briefs stay off the branch).
3. Read every hunk of the diff: `git diff origin/main...HEAD`.
4. A fresh Pass 1 opens the PR body and any comment on the PR only after its own read of its brief and the diff. Treat the PR body as claims, not as a source.

## 2. Baseline

Bootstrap path: before S00 merges there is no `package.json`, lockfile or workflow. Run static checks only, and state each skipped check (baseline, mutations, dynamic pass, Pass M) as N/A with its reason. Never report a skipped check as green.

1. `pnpm install --frozen-lockfile`, then `pnpm verify`, on the Node floor and on the current LTS.
2. Record real counts: tests run, passed, failed, files. Never copy counts from the PR body.
3. A red baseline is the first finding (High).

## 3. Static pass

Always:

- **Honesty.** No value without evidence; no probability outside the Scenario screen; no honesty test weakened, skipped or deleted (`git diff origin/main...HEAD -- '*.honesty.test.ts'`).
- **Privacy sweep.** Run the tripwire and report hit counts per pattern class. Never print a matched value. Check commit messages and the PR body too. Any check against private terms reads its patterns from a file outside the repo, checks first that the file is readable, and exits nonzero on a failed scan. Never write the patterns into a command, comment or commit, and never say where the file is kept: name the check you ran.
- **Claims.** Every claim in the PR body has a command; run it. Absolute words are claims to test.
- **Tests can fail.** For each tested claim, apply at least three mutations (flip a comparison, shift a boundary by one unit, drop a branch). Record which mutants die and whether they die for the right reason. A surviving mutant is a finding.
- **Sensitive paths.** If touched, confirm every seat ran on its sensitive-path pin in `AGENTS.md` (Seats) or declared its fallback, and that an Opus build of a sensitive-path slice records Beni's word under the Fable share.
- **Dependencies.** Each new one has a justification and license in the PR body.
- **Copy lint and disclaimer.** Banned words absent from product text; disclaimer present where required.
- **Import boundary.** Nothing outside `packages/montecarlo` and the Scenario screen imports it.

By what the diff touches:

- **Engine** (`packages/plugin-mln`): boundaries at 95.00%, 94.99%, 60.00%, 59.99%; integer cents; called state is terminal; payout never decreases as the final level rises.
- **Alerts:** band entry and hysteresis, suppression on stale data, quiet hours, budget.
- **Schema** (`schemas/`): every provenance status transition is intended; only `primary` verifies a payoff term; conflicts are never resolved silently; the schema version moved if the shape changed.
- **UI:** colour and type only from `packages/ui/tokens.css`; AA contrast in both themes; every state carries a word, not colour alone.
- **Connectors:** `docs/providers/<id>.md` exists and is dated; the connector is off by default.
- **Docs:** claims match the code at the head SHA.

## 4. Dynamic pass

1. Run the README quickstart in the fresh clone, including demo mode.
2. Run the zero-network test and the determinism check (`pnpm fixtures:regen && sh -c 'keel_generated_trees="$(pnpm -s fixtures:trees)" && keel_generated_status="$(printf "%s\n" "$keel_generated_trees" | while IFS= read -r keel_generated_tree; do git status --porcelain --untracked-files=all -- "$keel_generated_tree" || exit; done)" && test -z "$keel_generated_status"'`). Each `&&` keeps a failed command, Git included, from reading as clean. A bare `git diff --exit-code` misses staged and untracked outputs.
3. For UI changes: the browser build at 360, 375, 390, ~1000 and 1440 px, light and dark, both densities; set the viewport before any screenshot; assert `document.documentElement.scrollWidth === window.innerWidth`.
4. For alert changes: replay the synthetic histories and diff firings against the expected fixtures.
5. Commands named here are defined by slice S00. If one is missing, that is a finding, not a reason to skip the check.

## 5. Fix policy

Review seats commit no fixes (`AGENTS.md`, Independence rules). Report each finding with the command that shows it and the smallest change that addresses it; the PM routes it to the builder as rework. The builder's fixes follow these rules, and the seat that gives their cold read checks them:

- Fix only what was reproduced and what is in the slice's scope.
- Every behavioural fix ships with a test that fails without it. A High outside tracked files (PR body, comment, setting) closes with a recorded remediation check plus Beni's confirmation, as `AGENTS.md` Severity defines.
- No new dependencies. Never weaken an assertion.
- The builder commits as itself, per commit, and pushes with `git fetch && git push origin HEAD:<branch>`, one fix commit per push, so that each gets its own CI run. Never force-push.
- A High that needs redesign rather than a patch gets its own short build prompt and a fresh Pass 1. Pass 1.7 is for a PR that runs all six passes: on such a PR the builder records the redesign's commits in a Pass 1.7 record first, and the PM runs the two checks of section 7 (Records, Before anyone reads new commits) before writing that Pass 1's brief. After the fresh Pass 1 on such a PR, Pass 2 records again, and so does Pass 2.5 if it had recorded, whichever vendor built (section 7, A redesign).
- At most two rounds of rework, including rework that Pass 2.5 sends back and redesign rework, whose fresh Pass 1 does not reset the count; after the second, whatever is open goes to Beni at Pass 3 (`AGENTS.md`, Rounds, which also holds PR #93's third round).

## 6. Deliberately not done

List out-of-scope findings in the comment with a one-line reason and a rough size. The PM appends them, ranked, to the current `docs/vX.Y.Z-ideas.md`; a review seat does not edit that file.

## 7. Comment and landing

1. Wait for `verify` to go green on the head you reviewed (`gh pr checks <N>`).
2. Post the review as one PR comment, the review comment, using `pr-comment.md`. After it, post only the corrections and re-reads that Records, at the end of this section, names. Keep the prose to one or two lines per finding plus the as-run list; long evidence goes in the seat record's evidence fields.
3. End the comment with one fenced `json` seat record, with nothing after it, under the rules in Records at the end of this section: validate the comment, post it and, on a PR that runs all six passes, read back. The record stays whole in the comment, since elenchus reads it there.
4. Passes 1 and 2 stop here.
5. Pass 2.5:
   - Re-run every number you will report, at the head SHA. Anything not re-run is listed as not verified.
   - Make the checks that elenchus does not (Records, What elenchus does not check), and say in the comment that you made them.
   - When your finding sends rework to the builder, re-run this pass in the same session at the rework head. On a Codex-built PR that re-run is the rework's cold read; on a Claude-built PR the Codex Pass 2 seat gives the rework its cold read first. A session that wrote any fix is not eligible. At most two rounds (`AGENTS.md`, Rounds).
   - Write the executive brief from `executive-brief.md` and post it in chat; post a short PR comment linking the decision.
   - Evaluate the merge gate in `AGENTS.md`. While shadow mode is on (until `v0.1.0`), never merge: record "would merge" or "would escalate" and hand Beni the handoff block.
   - After Beni's activation record exists, merge only if every gate clause holds and `--no-merge` was not given: `gh pr merge <N> --squash --match-head-commit <sha>` with a `Co-authored-by:` trailer per vendor that wrote or reviewed. Then confirm `origin/main` equals the squash commit GitHub recorded (`gh pr view <N> --json mergeCommit`), and the README renders.
   - Fast-track changes review depth only, never who merges or which gate clauses apply.
   - Otherwise escalate with questions answerable in one word, plus the handoff block.

Handoff block (one fenced block, paste-ready): the merge command with the pinned SHA and squash message. Every `Co-authored-by:` trailer is spelled out in full as literal text (name and address): every commit author, resolved in the reviewed clone from `git log --format='%an <%ae>' origin/main..<head>`, plus every vendor that gave a review pass or a records cold read on the PR, taken from the review comments and briefs and written with that vendor's commit identity from `AGENTS.md` hard rule 10. Never fill a trailer by shell substitution at merge time: the merging clone may not have the commit, which is how PR #3's squash got an empty Cursor trailer. Then: for a release, the annotated tag and push commands; `git pull`; and the three green checks (`pnpm install --frozen-lockfile`, `pnpm verify`, demo mode starts with zero outbound requests). On a PR that posts the full set of records (section 7), the block opens by saying to paste it after Pass 3's record is up.

### Records

elenchus checks keel's seat records against `.elenchus.json`. `tools/elenchus/` pins it, and `tools/elenchus/README.md` gives the install and the commands. A record is valid under [`schema/seat-record-1.2.json`](https://github.com/BeniCheni/elenchus/blob/d492bccc7c986a357252ed7908bb981432585d9b/schema/seat-record-1.2.json) at the pinned commit. Of elenchus's commands, seats run only `status` and `check` (`AGENTS.md`, Seat conduct). `docs/specs/s00.3-seat-records.md` gives the reasons for these rules, and its Decision 9 says from which PR they bind, with the two commands that test whether a branch holds the build they need, and what Pass 2.5 and the PM add on the first PR reviewed under them.

**Which PRs.** Every PR that runs all six passes posts the full set of records: Passes 0, 1, 1.5, 1.7, 2, 2.5 and 3. A records PR, a fast-track PR, and a spec PR that Beni gives a shorter review keep their cold reads, each a valid v1.2 record of pass `"1"` with `coverage`, as on any Pass 1. A fast-track re-read records as pass `"1"` too, as before. `status` and `check` are not run on those PRs: elenchus has one list of passes, and it reports a review with only a cold read as missing the rest.

**Who posts which.**

| Pass | Posted by | When, and what is particular to it |
| --- | --- | --- |
| 0 | PM | Once the Pass 0 brief is written. A short comment that carries only the record, in fixed words: `findings` is empty, the verdict is `brief delivered`, and no optional field but `posted_by` and `reread` is given. Nothing from the brief goes in it, because every later seat can read it |
| 1 | Reviewer | At the end of its review comment, after its own read. Gives `coverage` |
| 1.5 | PM | Once the Pass 1.5 brief is written. As Pass 0 |
| 1.7 | Builder; on a spec PR, the PM, who wrote it | When the round's last fix commit is green and before any cold read of it starts. Its `input_sha` is where the last Pass 1.7 record ended, or Pass 1's head in the first round. `commits` lists every commit since then that is not on `main`, the merge commit included if `main` was merged in. If the brief routes no rework, the list is empty. The verdict is `rework recorded` |
| 2 | Adjudicator | At the end of its review comment. `commits` is empty. The commits it read go in the comment |
| 2.5 | Synthesis | At the end of its comment. Gives `coverage`; `commits` is empty |
| 3 | PM, for Beni | After Beni rules and before he merges. The comment quotes his words with their date. `findings` gives each id the severity and status he ruled. The verdict is `ruled` |

**What goes in a record.**

- `schema_version` is `"1.2"`, every SHA has 40 digits, and `posted_by` is `BeniCheni`, the login all seats post through.
- `input_sha` is the head the pass read, and `output_sha` the head when it ended. Only Pass 1.7 may give two different ones.
- `runtime` is `Claude Code`, `Cowork` or `Codex`, exactly. A detail such as the desktop app goes in `runtime_version`, except on Passes 0 and 1.5. `model` and `effort` use the ids in `.elenchus.json`. A seat that cannot see what it ran on gives `null` with the source `not reported`; otherwise the source is `session`.
- `route` states only what happened. `recommended_by` is `AGENTS.md` where its Seats table gave the model and effort, `PM` where the PM chose them, and `null` where neither did. `confirmed_by` is `Beni` where he ruled on that seat for this PR, and `null` where he did not.
- Severity is `blocking` for High, `should-fix` for Medium and `note` for Low. The comment keeps keel's words. Finding 3 of the comment is `F3` in the record.
- Pass 1.7, 2, 2.5 and 3 records repeat every finding id that any earlier record on the PR used, with its current status.
- A later record of the same pass at a later head carries `"reread": true`. A wrong record is corrected, before the next pass records, by a new comment with the same two SHAs and no `reread`. A posted comment is never edited.

**Validate, post, read back.** Every seat that posts a record validates it and then posts it. On a PR that runs all six passes the seat then reads back.

1. Validate. Save the comment to a file, run `git fetch origin`, and then run `node tools/elenchus/validate.mjs <comment file> <N> <pass> <head>`, where `<head>` is the record's `output_sha` in full. For Pass 1.7 add `<first> <vendor>` and one file for every earlier Pass 1.7 comment on the PR, oldest first: `<first>` is the head in the first Pass 1 comment, and `<vendor>` is the builder's, `claude` or `codex`. Post nothing that it refuses.
2. Post the comment.
3. Read back, on a PR that runs all six passes. Right after posting, run `tools/elenchus/node_modules/.bin/elenchus status 'BeniCheni/keel#<N>' --config .elenchus.json` and the same with `check`. Correct a `FAIL` that names the record you just posted before the next pass starts. On any other PR this step is skipped: `status` and `check` are not run there (Which PRs).

**Before anyone reads new commits.** Two checks run, and that read waits if either fails. Pass 2 and Pass 2.5 run them before they read anything else. For a redesign's fresh Pass 1 the PM runs them before writing its brief, because that seat opens no record before its own read.

- The validator, on the PR's Pass 1.7 comments, with the head under review as `<head>`. `<first>` comes from the first Pass 1 comment and `<vendor>` from the brief's authorship record, never from a Pass 1.7 record.
- `check`. One kind of `FAIL` does not count here: `finding-carry` on a record of the pass about to read, or of a later one, for a finding that no record before that one has. A redesign's fresh Pass 1 named the finding later, and the `FAIL` clears when that pass records again.

What no correction clears goes to Beni: a `FAIL` on a record posted out of order, for one, or the validator's refusal of a posted record with a wrong SHA, which a correction cannot change. Commits that were read before a Pass 1.7 record had them go in the next one all the same, and the `FAIL sha-chain` that this brings goes to him too. If he lets the review go on, each later pass quotes his ruling in its comment and goes past that one `FAIL` or reason, and past no other. Any `FAIL` that he has not ruled on and that is still there after Pass 2.5's record goes to him as well.

**Rounds.** Every commit after the first Pass 1 is in a Pass 1.7 record before a cold read of it starts. Round two is a Pass 1.7 record marked `reread`, if the round moved the head, then the re-reads `AGENTS.md` asks for: Pass 2 on a Claude-built PR, and Pass 2.5 if it has run.

**A redesign.** Pass 1.7 is for a PR that runs all six passes, and so is the rest of this paragraph. The builder records its commits in a Pass 1.7 record, as in any round. Then comes a fresh Pass 1, also marked `reread`. It opens the brief the PM gives it, the diff and nothing else on the PR until its own read is done. Only then does it open the earlier records: it keeps an earlier id for a finding it shares, repeats the other ids with their current status, and numbers its own from the next unused one. If it leads to new commits, they go in another Pass 1.7 record, and that round counts toward the same cap. If it leads to none but opened an id, the builder corrects its last Pass 1.7 record at the same SHAs, without `reread`, to add it. Then Pass 2 records again, and so does Pass 2.5 if it had recorded, whichever vendor built, because Pass 2 adjudicates what a Pass 1 finds and Pass 2.5 synthesizes both. Pass 1.5 does not record again, by Beni's ruling of 2026-12-22: the PM posts no second Pass 1.5 record. Until a pass has recorded again, `check` prints `FAIL finding-carry` for its old record if a finding is new to it.

**A round with no commit.** A finding in the PR body or a comment can close without moving the head. In the first round that is an empty Pass 1.7. After Pass 2 has recorded, elenchus refuses a second Pass 1.7 at the same head, so none is posted: the remediation check, with Beni's written confirmation for a High, goes in a comment without a record, and so does any cold re-read that cannot record. Then one pass corrects its own record with the new status: Pass 2 if Pass 2.5 has not recorded, and Pass 2.5 otherwise, before Pass 3's record. It still counts as a round.

**Briefs stay off the branch.** On a PR that posts the full set, the PM's briefs land in the records PR after the merge. A brief committed between two passes moves the head, and `check` fails the next record. A spec PR that gets all six passes follows the same rule. If its Pass 0 brief is already on the branch, Pass 0's record takes the head that holds it, and later briefs stay off.

**A High that Beni lowers.** elenchus refuses a ruling while the standing Pass 2.5 record has a `blocking` finding, unless Pass 3's record gives it the status `fixed` or `killed`; a lower severity there is not enough. So Beni's ruling that lowers a High comes before Pass 2.5 records, or Pass 2.5 posts a correction before Pass 3's record. After Pass 3's record elenchus refuses that correction, and the PM stops and asks Beni. Pass 3 gives a High `fixed` only where Severity in `AGENTS.md` closes it: a fix commit with its test, or a recorded remediation check with his written confirmation.

**What elenchus does not check.** Pass 2.5 checks these itself and says so in its comment:

- that every round is recorded. The validator passes on all the PR's Pass 1.7 comments, at the head Pass 2.5 reads; after round two is posted, `check` no longer reads round one's record. Each later round without such a record left the head where it was, and has its remediation check and its re-read or correction in comments. Both kinds count toward the cap;
- that Pass 2 read what it owes. On a Claude-built PR it has a record at the head, or a re-read comment for a round with no commit. After a redesign, on either build, it has a record posted after the fresh Pass 1. `status` asks for neither, and `check` accepts a review that skips Pass 2's re-read, or that skips its new record where the redesign opened no id that Pass 2 lacks;
- that a redesign's fresh Pass 1 record repeats the earlier ids, and that no id names two findings;
- that each seat's vendor, model and effort are the ones `AGENTS.md` pins, and that Pass 2.5 is not on the builder's model. A value a record reports as `null` is listed as not verified;
- that the sessions were separate where the Independence rules ask for it. Each review comment says that its session holds no other seat on the PR. Nobody opens a session log to check, so Pass 2.5 lists this as stated, not verified;
- that Passes 1 and 2.5 read the files they count: `check` accepts a record that skips every file and gives a reason for each;
- that each High marked `fixed` has its fix commit and test, or its remediation check and Beni's written confirmation;
- that the PR had at most two rounds. elenchus's `retry_cap` counts refused records, not rounds.

## 8. Sealed appendix

Prior findings and builder claims in the Pass 0 or 1.5 brief are suspicions to re-derive independently, never conclusions. Report the ones that do not reproduce under "Killed as unreproducible"; do not fix them. A review may report no findings when it records the checks it ran, its scope and its limits.

## 9. Pass 2 extras

These apply to whichever seat holds Pass 2: Codex on a Claude-built PR, or the second fresh Claude session on a Codex-built PR.

- Give the cold read of the builder commits after Pass 1 that `AGENTS.md` (Authorship record) gives this seat, and list the commits you read. On a Codex-built PR, rework that a Pass 2.5 finding sends back is read by that same Pass 2.5 seat, not here; after a redesign's fresh Pass 1 this seat records again all the same (section 7, A redesign), and Pass 2.5 still gives that rework its cold read.

- Adjudicate each Pass 1 finding: reproduce or disprove it with your own command, then accept, contest, or accept and dispute the characterisation.
- On any PR touching the engine or golden fixtures, run Pass M: `python3 tools/reference/payoff.py fixtures/golden/` and compare its integer-cent payouts with the engine's. Any disagreement is High until Beni adjudicates.
- Add your own independent findings.

## 10. Retro

Put two lines just before the seat record in every comment that carries one, but those of Passes 0 and 1.5: what this method caught, and what it missed or wasted. A comment without a record needs none. Mark each lesson in them *check* or *standard*. A mechanical lesson becomes a check: a test, a lint rule or a workflow step. A judgement lesson becomes a standard: written text. When in doubt, it becomes a check. The mark says what the lesson becomes when it is taken up; it does not take it up. Changes to this skill ride in the same PR only if Beni rules them in; otherwise list them under Deliberately not done, and the PM appends them to the ideas note.
