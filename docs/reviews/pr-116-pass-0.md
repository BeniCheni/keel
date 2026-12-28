# Pass 0 brief: PR #116 (Claude seats on Opus 5.6 and Sonnet 5.6, with a downgrade mutant for every listed pair)

Written by the PM on 2026-12-27 (America/New_York), from a fresh read of the PR at `8b6fd9f165c110eb629e703a599a963c5b32183b`. Kept at `~/code/keel-receipts/models-5.6/pr-116-pass-0.md`, not pushed; it lands in a records PR as `docs/reviews/pr-116-pass-0.md` after the merge.

This PM session runs on Opus 5.6 at Extra High, by Beni's ruling of 2026-12-27 for this PR: "Yes, Opus Extra High" (R116.1). It wrote the build prompt, and it tried the model change and the 16 pairs on a scratch copy that nobody else has. It wrote no line of this PR and takes no review pass on it.

## Seat record

This PR runs all six passes, and it is the first one under S00.3's rules (Decision 9 of `docs/specs/s00.3-seat-records.md`): the live trial. The PM ran Decision 9's two commands at `8b6fd9f`, and both exit 0, so the head holds the S00.3 build. Pass 0's record goes on the PR once this brief is final, before Pass 1 starts.

What that means for every later seat on this PR:

- **Records are v1.2,** validated with `node tools/elenchus/validate.mjs` before posting, and read back with `elenchus status` and `check` after it (`SKILL.md`, section 7, Records). The rules are the ones on `main`, and this PR changes none of them.
- **Validate and read back in a clone of this PR's head, with its `.elenchus.json`.** `main`'s copy still lists the 5.5 ids, so it refuses a seat on Opus 5.6. This means that the review's own records are checked with the configuration under review: see item 4 below.
- **Pass 1.7 exists here.** Rework after Pass 1 is recorded by the builder before anyone reads it.
- **Three gaps in the rules are known,** and issue #115 holds them (F34, F35 and F36 of PR #109). Until it is done: the comments of Passes 0 and 1.5 hold the record and nothing else, no Retro included; the verdict of a Pass 1.7 record is `rework recorded` and that of Pass 3's is `ruled`; and the merge block waits for Pass 3's record. They are not findings on this PR.
- **Two Pass 0 comments are expected on the PR.** The PM posted the first from a cloud session at 14:52 EST on 2026-12-27 (https://github.com/BeniCheni/keel/pull/116#issuecomment-8129053550). GitHub's copy has a footer after the `json` block that the PM's file does not have, so elenchus does not read it as a record: `check` prints `NOTICE extraction` for it and exits 0. No posted comment is edited, so the record goes up again, unchanged, as a second comment from Beni's own terminal. That notice is not a finding on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR: GPT-6.3 Astra Extra High, the Pass 1 reviewer row's pin for a sensitive-path PR (`AGENTS.md:22`). No fallback. This seat opens this brief and the diff, and nothing else on the PR, the PR body included, until its own read is done.

## Seat for Pass 2

Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High (`AGENTS.md:23`). No fallback. It adjudicates Pass 1, adds its own read, and gives the cold read of every Claude commit after Pass 1.

Pass 1.5 is the PM. Pass 1.7 is the builder. Pass 2.5 is a fresh Claude session that is not the PM's, the builder's or the pre-read's, on Opus 5.6 Extra High, no fallback: the pin after a Fable build (`AGENTS.md:25`), at the version that Beni's ruling of 2026-12-21, below, names. Beni merges.

## Scope

- Spec: `docs/specs/s00.3-seat-records.md`, merged as PR #105 and amended by this PR in three lines. Design brief: none (no UI).
- Requirement lines. Beni's rulings, quoted word for word. No tracked file holds the last three yet: they land with the records of PR #109 and of this one.
  1. 2026-12-21: "update anything related to reflect the new Opus 5.6 and Sonnet 5.6 in our model selection." `docs/reviews/pr-110-pass-0.md:37` on `main` records what it means for the seats.
  2. R109.7, 2026-12-22, to "When should keel's switch to the 5.6 models land?": **"Own PR, right after 109 (Recommended)"**. The option as Beni read it: "One PR moves the seats table, spec block, .elenchus.json and replay together. No other six-pass keel PR starts until it merges, because its 5.6 seats couldn't record."
  3. R109.6, 2026-12-22: **"Later, with 5.6 PR (Recommended)"**. The PM's record of it: the replay's downgrade mutants for every listed model and effort pair go in the PR that moves keel to the 5.6 models.
  4. R116.4, 2026-12-27, to "Let the builder push its last two commits while macOS has no runner?": **"Yes, push both"**. The option as Beni read it: "The last commit must still be fully green before review starts. If its macOS job gets no runner, I re-run it there, up to three times." It covers the pushes of `ce47973` and `8b6fd9f`, over Workflow step 3 of `AGENTS.md`, and nothing else.
- Lines of the PM's build prompt, quoted word for word:
  - "In `.elenchus.json` and in the spec's `json` block, `claude-opus-5-5` becomes `claude-opus-5-6` and `claude-sonnet-5-5` becomes `claude-sonnet-5-6`, each as its own observed value. The 5.5 ids go, because no seat runs on them any more. Fable, Astra and Sol, every effort and everything else in the block stay as they are."
  - "In `AGENTS.md`, every "Opus 5.5" becomes "Opus 5.6" and every "Sonnet 5.5" becomes "Sonnet 5.6" […]. No effort, fallback or other word on those lines changes. The sentence on line 55, "Model pins are as of 2026-11-29", gets the fact that the Claude pins moved from 5.5 to 5.6 at the same efforts by Beni's ruling of 2026-12-21, in as few words as keep it true for the Codex and Fable pins, which did not move."
  - "Replace it with one for every ordered pair of two different values that `.elenchus.json` lists for the same vendor: a request of the first observed as the second is accepted. That is 6 pairs of Claude's models, 6 of its efforts, 2 of Codex's models and 2 of its efforts, 16 in all, both directions of each pair. Build the list from the configuration's own lists, so that a model added later brings its pairs along, and have the replay fail if the number of pairs is not the one that a count written down apart from it says. Each mutant needs a case that catches it: a made-up review, right in all else, with one record that asks for the first value and reports the second, for which `check` prints `FAIL route` and nothing else fails. Two mutants may not rest on one case."
  - "Every new case goes into `replay-required.mjs` too, written there by hand and not derived from the case, with the seat it is on. Each case has to sit on a pass whose route allows that vendor, so that the mismatch is the only thing wrong."
  - "In Replay cases, row 17 says "Observed model is not the requested one": it gains the effort. In Mutation floor, "accept an Opus request observed as Sonnet" becomes the rule of Part 3 in one phrase. Change nothing else in the spec but the block and these two places".
  - "The changelog gets one line under `[Unreleased]`, Changed: the move, the ruling's date, and that a seat on a 5.5 model can no longer validate a record. Do not touch issue #115's findings, which are another PR."
- Builder: Claude Code, Fable 5.2 High, in a session that is not the PM's. The app reports `claude-fable-5-2` at `high` for it. Beni pasted the build prompt, which said that doing so was the answer that no Fable cold review was waiting.
- Pre-read: run before this brief, in another fresh Claude session. Its findings went only to the builder. The PM has not seen them, and this brief quotes none.
- Sensitive paths touched: `AGENTS.md`, `.claude/skills/**`, `.elenchus.json` and `tools/elenchus/**`. Fast-track is barred, and Beni merges.
- Release: no. New dependencies: none.
- Bootstrap path: no. Install, `verify` and mutations apply.
- Pass M: N/A, not green. `git diff --name-only origin/main...HEAD -- packages fixtures schemas tools/reference apps | wc -l` prints `0`. For the same reason the four payoff boundaries in `AGENTS.md`, Engineering, hold nothing here.
- Demo mode: N/A, not green. `git show origin/main:README.md | grep -c -i demo` prints `0`.
- Diff: 11 files changed, 482 insertions(+), 57 deletions(-) (`git diff --shortstat origin/main...HEAD`).
- Base: `main` at `bd020d5e602d822ec1088fd2041d592d5d29c594`, PR #109's squash.
- CI: read it at your head from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`. When this brief was written, all four jobs were green at `8b6fd9f` (run 52154268722). `verify` is red at `4695bf7` and `ce47973`, because `macos` got no runner there; ruling 4 above covers the pushes. A job with no runner and no steps is issue #99, not this PR: tell the PM, and re-run or cancel nothing.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it. The builder's vendor, for the validator, is `claude`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `8fd65c2` feat(tools): list Opus 5.6 and Sonnet 5.6 in the review configuration | Claude | Codex, Pass 1 |
| `7c1fc65` docs(agents): pin the Claude seats to Opus 5.6 and Sonnet 5.6 | Claude | Codex, Pass 1 |
| `f7bfccb` test(tools): a downgrade mutant, with a case of its own, for every pair of listed values | Claude | Codex, Pass 1 |
| `4d5c760` test(tools): case 17a on a Codex build, where Pass 2.5 is pinned to Opus High | Claude | Codex, Pass 1 |
| `4695bf7` test(tools): the mutants run holds the pairs whose mutants it runs, and shows that their two checks can fail | Claude | Codex, Pass 1 |
| `ce47973` test(tools): a line that holds each listed model and effort to being reported as itself alone | Claude | Codex, Pass 1 |
| `8b6fd9f` docs(tools): what else moves when the replay's lists gain a value or lose one | Claude | Codex, Pass 1 |

## Fast-track

Not allowed: the PR touches sensitive paths.

## What to check, beyond the skill's standing checks

1. **The rulings, no more and no less.** Hold the diff against the first three rulings and the build prompt's lines above. Does anything move that they do not name: an effort, a fallback, a seat, a Codex or Fable pin? The replay gained lines and mutants that the order does not name: does the body say so, and does the spec's Mutation floor still describe what runs? Is anything left behind that they do name?
2. **Every pin.** Read each row and paragraph of `AGENTS.md` that names a model, at the head, as a seat would. Do any two now disagree? Do the skill, its templates, the `.agents` pointer, `CLAUDE.md`, the glossary and the README agree with them?
3. **Line 55 of `AGENTS.md`.** Is each date and each "unchanged" in that paragraph still true of the pins it speaks of, the new sentence included?
4. **The configuration.** Do `.elenchus.json` and the spec's block change in two ids and in nothing else, and stay one text? Which records does the new configuration refuse that the old one took, and the other way round? This review's own records are checked with it, so would a fault in it hide a fault in them?
5. **The 16 cases.** For each pair, is the one mismatch the only thing wrong in its review, on a pass and a seat that `AGENTS.md` gives that vendor? Write at least four of them again yourself, from the spec and `AGENTS.md`, and run them through the pinned `check`.
6. **Can they fail?** For each pair, does the mutant move the line of its own case and no other, and for the reason given? Bend cases, tables, counts, the reading of a built review and the kill rule, one at a time on a scratch copy, in ways that the body does not list. What stays green that should not?
7. **Written apart.** The prompt asks for a list built from the configuration and a count written apart from it. Trace `listedPairs`, `configMutants`, `PAIRS`, `PAIR_COUNT`, `pairsLine`, `pairCase` and `observedLine`: can one edit, or one mistake, change both sides at once?
8. **What was there before.** One mutant is gone and 16 stand in its place, case 17a is now a review of another build, and the made-up review and the run gained options. Does any check that `main` made have no successor, or a weaker one? Run the replay and its mutants at the base and at the head, and account for every line of the difference.
9. **The spec as amended.** Read row 17, the Mutation floor and the block in the whole spec. Is any other sentence of it now untrue, or read two ways?
10. **The README's steps.** On a scratch copy, list one more model by following them to the letter. Is the replay green at the end, and red at each step before it?
11. **What the body says is covered.** Hold its list of values, field by field, and "What it does not cross" to "Listed values" in `AGENTS.md`. Does it claim a value or a cross that no case holds? Is a kind of combination missing that a surviving mutant of yours needs?
12. **History.** Is each 5.5 mention that stays a record of the past, and none a rule that a seat follows today?
13. **The changelog line and the commit messages.** Is each claim in them true at the head?

Out of scope: issue #115's findings, the validator's rules, elenchus's pin, Kickoff's and elenchus's own configurations, and any change of an effort or a seat. Report what you find there as a note for the PM to carry.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce. They are the PR body's at `8b6fd9f`. In the table, `\|` stands for a plain `|` in the command.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | Eleven files change, in seven commits, all Claude's | `git diff --name-only origin/main...HEAD \| wc -l`; `git log --format='%h %an' origin/main..HEAD` |
| 2 | `.elenchus.json` changes in one line, and no 5.5 id is left in it | `git diff --numstat origin/main...HEAD -- .elenchus.json`; `grep -c -e 'opus-5-5' -e 'sonnet-5-5' .elenchus.json` |
| 3 | AC3: the spec's block and the configuration are one text, at each of the seven commits | `awk '/^```json$/{p=1;next} /^```$/{p=0} p' docs/specs/s00.3-seat-records.md \| diff - .elenchus.json` |
| 4 | A made-up Pass 0 record on a 5.5 model is refused by the validator (`model`) and by `check` (`FAIL route`), and one on a 5.6 model by neither | the script under Part 1 of the body |
| 5 | No rule of the validator, no pin and no other file of the replay changes | `git diff --exit-code origin/main...HEAD -- tools/elenchus/package.json tools/elenchus/pnpm-lock.yaml tools/elenchus/validator.mjs tools/elenchus/validate.mjs tools/elenchus/pinned.mjs tools/elenchus/replay-validator.mjs tools/elenchus/replay-parts.mjs tools/elenchus/replay-judge.mjs` |
| 6 | `AGENTS.md` had 18 pins on 5.5 and has 18 on 5.6 | `git show origin/main:AGENTS.md \| grep -o -e 'Opus 5\.5' -e 'Sonnet 5\.5' \| wc -l`; `grep -o -e 'Opus 5\.6' -e 'Sonnet 5\.6' AGENTS.md \| wc -l` |
| 7 | With the two names replaced in `main`'s copy, only line 55 of `AGENTS.md` differs, by one new sentence | `git show origin/main:AGENTS.md \| sed -e 's/Opus 5\.5/Opus 5.6/g' -e 's/Sonnet 5\.5/Sonnet 5.6/g' \| diff - AGENTS.md` |
| 8 | No rule file still names a 5.5 pin, and the 5.5 mentions that stay are history: eight files outside `docs/reviews`, and 68 under it | `grep -rn -e 'Opus 5\.5' -e 'Sonnet 5\.5' AGENTS.md CLAUDE.md GLOSSARY.md README.md .claude .agents`; `git grep -cE 'Opus 5\.5\|Sonnet 5\.5\|claude-opus-5-5\|claude-sonnet-5-5' -- . ':!docs/reviews'` |
| 9 | AC4: 1116 `ok`, 0 `DIFF`, on both Nodes: 93 cases and parts of 36 cases, 23 replayed one record at a time, 7 preflight stops. At the base it is 1099 | `node tools/elenchus/replay.mjs` |
| 10 | AC5: 656 `killed`, 0 `SURVIVED`, on both Nodes, 53 of them configuration mutants. At the base it is 623 and 36. No `THREW` and no `CONTROL FAILED` | `node tools/elenchus/replay.mjs --mutants` |
| 11 | How the two counts move at each of the seven commits, and why | the table and the two paragraphs under "Before each push, on both Nodes" |
| 12 | Each of the 16 pairs' cases prints `FAIL route` and no other `FAIL` | `node tools/elenchus/replay.mjs \| grep -cE '^ok +case 17[ac-q]: .* -> FAIL route$'` |
| 13 | Under each pair's mutant the line of its own case differs, and no other line does | `node tools/elenchus/replay.mjs --mutants \| grep -c 'lines differs, its own case and no other, case 17'` |
| 14 | A pair's mutant left out, or there twice, stops the mutants run. The pairs' line is shown to fail by two mutants that list a value and by 166 edits in 12 kinds, and the rule for a pair's mutant by a control asked 48 times | the bullets of Part 3; `node tools/elenchus/replay.mjs --mutants \| grep -c '^killed    pairs, '` |
| 15 | One line of every run holds each listed model and effort to being reported as itself alone, shown to fail by 46 edits in 4 kinds | the same with `'^killed    reported values, '` |
| 16 | Each break in the table "What I broke", one at a time on a scratch copy of the head, exits 1 and turns red what the table says | that table |
| 17 | The validator accepts a record that reports a listed value in place of another listed one, and `check` refuses it, so the 16 cases hold `check` and not the validator | the first script under "What it does not cross" |
| 18 | A mismatch that a right re-read of the same pass follows prints `ok` | the second script there |
| 19 | AC8: 442 tests hold the pin | `pnpm test:tooling -- elenchus-pin` |
| 20 | AC10: `pnpm verify` is green on both Nodes at each commit, with a clean tree and an empty data folder after | `CI=true pnpm install --frozen-lockfile && pnpm verify` |
| 21 | `verify` is red on `4695bf7` and `ce47973` only because `macos` got no runner, and the head's own run holds both commits | `gh api repos/BeniCheni/keel/actions/jobs/<id>`; `git diff --stat ce47973 8b6fd9f` |
| 22 | The spec changes in three lines: 43, 174 and 214 | `git diff -U0 origin/main...HEAD -- docs/specs/s00.3-seat-records.md \| grep '^@@' \| cut -d' ' -f2,3` |
| 23 | No new dependency, and AC2's paths do not change | `git diff --exit-code origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml tools/tripwire .github tools/elenchus/package.json tools/elenchus/pnpm-lock.yaml` |

The body's list "Where I chose" holds the builder's readings where the order was silent. Judge each on its merits after your own read.

### PM runs at `8b6fd9f165c110eb629e703a599a963c5b32183b`

In a fresh clone on Linux, on 2026-12-27, by the PM, with an empty `KEEL_DATA_DIR` that was still empty after:

- Decision 9's two commands: exit 0 and exit 0.
- `node tools/elenchus/replay.mjs`: exit 0 on Node 24.22.2 and on Node 26.13.0, 1,116 `ok`, 0 `DIFF`.
- `node tools/elenchus/replay.mjs --mutants`: exit 0 on Node 24.22.2, 656 `killed`, 0 `SURVIVED`, no `CONTROL FAILED`. Not run on Node 26.
- Claims 1, 2, 5 to 8, 12 to 15, 18, 22 and 23: as stated. AC3: exit 0, at the head. `node tools/test-tooling.mjs elenchus-pin`: 442 of 442.
- `pnpm verify` and the breaks of claim 16: not run by the PM. CI ran `verify`.

The replay, its mutants and the pin test ran on the head's tree, `837f57564640a6cc8fafe28c10fcdf7b6261d2d5`, before its last three commits were pushed (`git rev-parse 'HEAD^{tree}'` gives the same tree).

These runs do not replace yours. Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports these itself: the per-class tripwire counts, the scan of the PR body with a planted control, and the owner's private-list check.
