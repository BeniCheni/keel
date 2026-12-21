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
4. Before anything else, flag in your notes: a release; a new dependency; any sensitive path touched (list in `AGENTS.md`); any network call; any number in the PR body without a reproducing command.
5. Seat conduct (`AGENTS.md`): write only inside your fresh clone and your own temporary folders, and commit and push nothing; open nothing your prompt does not name, the host's own logs and settings included, without asking Beni first; save no memory notes; re-run or cancel no CI job, and if one gets no runner, whether it was cancelled or failed for it, stop and tell the PM.

## 1. Read

1. Take the head SHA from GitHub, not from any prompt: `gh pr view <N> --json headRefOid,baseRefName,title,body,files`.
2. Read the spec lineage: `docs/specs/sNN-*.md`, any design brief it names, and `docs/reviews/pr-<N>-pass-0.md`.
3. Read every hunk of the diff: `git diff origin/main...HEAD`.
4. Treat the PR body as claims, not as a source.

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
- A High that needs redesign rather than a patch gets its own short build prompt and a fresh Pass 1.
- At most two rounds of rework, including rework that Pass 2.5 sends back and redesign rework, whose fresh Pass 1 does not reset the count; after the second, whatever is open goes to Beni at Pass 3 (`AGENTS.md`, Rounds, which also holds PR #93's third round).

## 6. Deliberately not done

List out-of-scope findings in the comment with a one-line reason and a rough size. The PM appends them, ranked, to the current `docs/vX.Y.Z-ideas.md`; a review seat does not edit that file.

## 7. Comment and landing

1. Wait for `verify` to go green on the head you reviewed (`gh pr checks <N>`).
2. Post exactly one PR comment using `pr-comment.md`. Keep the prose to one or two lines per finding plus the as-run list; long evidence goes in the seat record's evidence fields.
3. End the comment with one fenced `json` seat record, valid against `schema/seat-record-1.1.json` in `BeniCheni/elenchus`, with nothing after it. Validate it before posting. The record stays whole in the comment, since elenchus reads it there. A cold read of a records or fast-track PR, and a fast-track re-read, record as pass `"1"`. The PM posts its own Pass 0 and Pass 1.5 records.
4. Passes 1 and 2 stop here.
5. Pass 2.5:
   - Re-run every number you will report, at the head SHA. Anything not re-run is listed as not verified.
   - When your finding sends rework to the builder, re-run this pass in the same session at the rework head. On a Codex-built PR that re-run is the rework's cold read; on a Claude-built PR the Codex Pass 2 seat gives the rework its cold read first. A session that wrote any fix is not eligible. At most two rounds (`AGENTS.md`, Rounds).
   - Write the executive brief from `executive-brief.md` and post it in chat; post a short PR comment linking the decision.
   - Evaluate the merge gate in `AGENTS.md`. While shadow mode is on (until `v0.1.0`), never merge: record "would merge" or "would escalate" and hand Beni the handoff block.
   - After Beni's activation record exists, merge only if every gate clause holds and `--no-merge` was not given: `gh pr merge <N> --squash --match-head-commit <sha>` with a `Co-authored-by:` trailer per vendor that wrote or reviewed. Then confirm `origin/main` equals the squash commit GitHub recorded (`gh pr view <N> --json mergeCommit`), and the README renders.
   - Fast-track changes review depth only, never who merges or which gate clauses apply.
   - Otherwise escalate with questions answerable in one word, plus the handoff block.

Handoff block (one fenced block, paste-ready): the merge command with the pinned SHA and squash message. Every `Co-authored-by:` trailer is spelled out in full as literal text (name and address): every commit author, resolved in the reviewed clone from `git log --format='%an <%ae>' origin/main..<head>`, plus every vendor that gave a review pass or a records cold read on the PR, taken from the review comments and briefs and written with that vendor's commit identity from `AGENTS.md` hard rule 10. Never fill a trailer by shell substitution at merge time: the merging clone may not have the commit, which is how PR #3's squash got an empty Cursor trailer. Then: for a release, the annotated tag and push commands; `git pull`; and the three green checks (`pnpm install --frozen-lockfile`, `pnpm verify`, demo mode starts with zero outbound requests).

## 8. Sealed appendix

Prior findings and builder claims in the Pass 0 or 1.5 brief are suspicions to re-derive independently, never conclusions. Report the ones that do not reproduce under "Killed as unreproducible"; do not fix them. A review may report no findings when it records the checks it ran, its scope and its limits.

## 9. Pass 2 extras

These apply to whichever seat holds Pass 2: Codex on a Claude-built PR, or the second fresh Claude session on a Codex-built PR.

- Give the cold read of the builder commits after Pass 1 that `AGENTS.md` (Authorship record) gives this seat, and list the commits you read. On a Codex-built PR, rework that a Pass 2.5 finding sends back is read by that same Pass 2.5 seat, not here.

- Adjudicate each Pass 1 finding: reproduce or disprove it with your own command, then accept, contest, or accept and dispute the characterisation.
- On any PR touching the engine or golden fixtures, run Pass M: `python3 tools/reference/payoff.py fixtures/golden/` and compare its integer-cent payouts with the engine's. Any disagreement is High until Beni adjudicates.
- Add your own independent findings.

## 10. Retro

Put two lines just before the seat record in every comment: what this method caught, and what it missed or wasted. Mark each lesson in them *check* or *standard*. A mechanical lesson becomes a check: a test, a lint rule or a workflow step. A judgement lesson becomes a standard: written text. When in doubt, it becomes a check. The mark says what the lesson becomes when it is taken up; it does not take it up. Changes to this skill ride in the same PR only if Beni rules them in; otherwise list them under Deliberately not done, and the PM appends them to the ideas note.
