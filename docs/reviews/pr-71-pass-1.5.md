# Pass 1.5 brief: PR #71

*Records copy, 2026-12-01: pushed in #71's records PR from the PM's receipts folder. Three lines are corrected. Ruling 10 no longer names the receipts folder's path. Ruling 9's section said the ideas row would land in this records PR, but a records PR touches only `docs/reviews/**` and `docs/README.md` (`AGENTS.md`, Records PRs). The sealed appendix said Pass 1 found "Ruling" already matching its heading; Pass 1 found the label "ruling" differing in case like the other 20, as #72's records cold read pointed out. "The merge" is new.*

Written by the PM on 2026-12-01 (America/New_York) after reading the Pass 1 comment
(https://github.com/BeniCheni/keel/pull/71#issuecomment-7320991216, Codex, GPT-6.2 Astra Extra High, at
`da2452f7c93b2284b9b082d8c2ab0463f135038a`, verdict "mergeable after fixes", seven Medium and two Low) and
one ruling from Beni. It is kept in the PM's receipts folder until #71's records PR, which saves it as
`docs/reviews/pr-71-pass-1.5.md`. The Pass 2 seat receives this brief: Codex, a fresh session, GPT-6.2 Sol
High. The builder receives its rework.

## Per finding

The PM re-ran each finding's command at `da2452f` before ruling on it.

| Pass 1 # | Severity | PM disposition (accept / contest / accept and dispute) | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F1 | Medium | accept | Ruling 3 asks each spec finding to quote "the spec or build-prompt line". `pr-comment.md:16` lets a slice PR quote only its slice spec, and lets a PR without one quote the PM's own account of scope, which is not a requirement. Six tracked Pass 0 records carry a build prompt (F7), so a seat can often quote one. | yes |
| F2 | Medium | accept | `pr-comment.md:16` says each number names one finding "in the Pass 1.5 brief". Records and fast-track PRs have no Pass 1.5 brief, and Pass 2's own findings come after it (`AGENTS.md:99-106`). | yes |
| F3 | Medium | accept | Beni ruled it in (ruling 8 below). The three ruled doors stay. | yes |
| F4 | Medium | accept | Pass 2.5 gives findings (`AGENTS.md:25`), and PR #65's Pass 2.5 raised the two this PR fixes (`docs/reviews/pr-65-pass-2.5.md:26-27`). Both new Pass 2.5 rows allow only corroboration. The gap was already on `main` (`git show origin/main:.claude/skills/keel-pr-review/executive-brief.md`, line 17), but this PR rewrites those lines, so it fixes them. | yes |
| F5 | Medium | accept | The split put "the Pass M result" under the standards group only. A Pass M disagreement can break a spec criterion (`docs/specs/s03.1-reference-k.md:113`, AC2), and a clean run is not a finding. The run result already has its row under "Verification as re-run". | yes |
| F6 | Medium | accept | PR body claim 19 says "No job ran and failed". The aggregate `verify` job failed at "Check needed jobs" in six attempts, across four of the five runs, before each final attempt passed. The PM's own run of every attempt's jobs shows the same six. | yes, PR body |
| F7 | Medium | accept | Judgement call 2 says no build prompt is tracked, from a filename search. `git grep -n -E '^## Build prompts?$' HEAD -- docs/reviews` finds six Pass 0 records with one (#13, #21, #30, #34, #38, #43). | yes, PR body |
| F8 | Low | accept | `GLOSSARY.md:145` links to the elenchus glossary as a whole, with no entry heading to match. The recase and the probe cover the term links only, but `CHANGELOG.md:25` and the PR body say "link labels". | yes |
| F9 | Low | accept | `pass-1.5-brief.md:27` still says "Pass 1's findings and fixes", while line 11 gives every fix to the builder. Pass 0 question 3 asked whether P25-2 is fixed wherever a seat could still be credited with a fix, so this is in scope. | yes |

Review seats commit no fixes, so every finding that needs a change goes back to the builder as rework. All
nine go in one batch: **round 1 of 2** (`AGENTS.md`, Rounds). None needs redesign. Each rework commit gets its
cold read from the Codex Pass 2 seat, since Claude built this PR.

What the builder is asked to change:

1. **F1, `pr-comment.md:16`.** "The spec" becomes the requirement lines a seat can quote: the slice spec in
   `docs/specs/` and the PR's build prompt, or for a PR without a slice spec, its build prompt. Beni's rulings
   count too. A seat may quote any of these from a tracked record or from the Pass 0 brief, which quotes them
   word for word. The PM's own summary of scope is not a spec line. Keep the sentence on spec PRs.
2. **F2, `pr-comment.md:16`.** Numbering stays one sequence within the comment, and it is the seat record's
   numbering. The Pass 1.5 brief uses the same numbers for Pass 1's findings, when there is a Pass 1.5 brief.
3. **F3, `executive-brief.md`, Merge danger.** Keep the three ruled doors. Add one sentence: a disclosure of
   personal data is one-way, since a revert cannot recall copies already distributed (`AGENTS.md`, hard rule 1),
   and any privacy issue already escalates.
4. **F4, `executive-brief.md`, both Pass 2.5 rows.** They take new findings as well as re-checked ones. Each
   new finding goes in the group its evidence supports.
5. **F5, `executive-brief.md`, the standards group's Pass 2 row.** Drop "and the Pass M result". The run's
   result stays in the Pass M row of "Verification as re-run". Any disagreement it finds is a finding, which goes
   in the group its evidence supports.
6. **F8, `CHANGELOG.md:25` and the PR body.** Say "term-link labels" wherever the recase is described. The link
   at `GLOSSARY.md:145` stays as it is.
7. **F9, `pass-1.5-brief.md:27`.** Change it to "Pass 1's findings and the builder's fixes". This is a new
   sensitive path, so the PR body lists it.
8. **F6 and F7, the PR body.** Claim 19 says what happened: the cancelled macOS jobs ran no steps, the
   aggregate `verify` job failed at "Check needed jobs" in those attempts, and the final attempt at each commit
   passed. Give the command. Judgement call 2 drops the filename inference. It says a seat on #71 quotes Beni's
   rulings as the Pass 0 brief carries them, and earlier Pass 0 records can carry a build prompt word for word.
   Re-run the claims list at the new head. Add a line for ruling 8.

## Authorship record

The Pass 0 record, extended with round 1 (`git log --format='%h %an' origin/main..8ac4627`). Round 1 is one
commit, `8ac4627`, for F1 to F5, F8 and F9; the builder fixed F6 and F7 in the PR body, which has no commit.
`verify` is green at `8ac4627` on GitHub, at run 46739159357's second attempt (`gh pr checks 71 --repo
BeniCheni/keel`).

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `430dea0` docs(glossary): recase the elenchus link labels to their entry headings | Claude | Codex, Pass 1 |
| `d01e055` docs(agents): a glossary pointer, and a round before Pass 2.5 has no re-run (P25-1) | Claude | Codex, Pass 1 |
| `9840ea2` docs(review): findings split spec-first, the change drawn, merge danger, Retro sorting (P25-2) | Claude | Codex, Pass 1 |
| `a189973` docs(review): a spec a review seat can quote, and a place for the Retro mark | Claude | Codex, Pass 1 |
| `da2452f` docs(changelog): one Changed line for the review shape and the two owed fixes | Claude | Codex, Pass 1 |
| `8ac4627` docs(review): Pass 1 rework, round 1: a spec a seat can quote, a disclosure is one-way | Claude | Codex, Pass 2, given at `8ac4627` |
| `b4211fa` docs(review): Pass 2 rework, round 2: where a seat quotes from, and how a later pass numbers | Claude | Codex, the Pass 2 seat's re-read |

## Rulings from Beni

8. "Yes, add it (Recommended)", 2026-12-01, 15:30:09 EST, on the PM's card. The question: Codex's F3 on
   keel #71: ruling 6 names keel's one-way doors as schemas, golden fixtures and tags. A merge that leaks
   personal data cannot be undone by a revert either. Should Merge danger add one sentence saying a
   disclosure is one-way under hard rule 1 and any privacy issue already escalates? The option read: the
   three ruled doors stay, and one sentence says a disclosure is one-way under hard rule 1 and already
   escalates.

Rulings 1 to 7 are in the Pass 0 brief and stand.

## Sealed appendix for Pass 2

Pass 1's findings and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat
reproduces or disproves each one independently and adds its own read.

- **Pass 1 F1 to F9** as posted, each with its command. The PM accepted all nine.
- **The build prompt's label count.** It said 14 labels in 19 links. Pass 1 killed that count as
  unreproducible and found 21 links in 16 labels, all 21 differing in case from their headings, the label
  "ruling" against the heading "Ruling" among them. The PM's count was wrong. It matched a lower-case word
  in body text and missed a label that wraps across lines.
- **The round count.** The round-1 batch is the first of two. `a189973` and `da2452f` came before Pass 1, so
  they are no round.

## After Pass 2: round 2

Codex's Pass 2 (GPT-6.2 Sol High, a fresh session) posted at `8ac4627`:
https://github.com/BeniCheni/keel/pull/71#issuecomment-7325706153. Verdict "mergeable after fixes". It accepts
Pass 1's F1 to F9. It finds F2 to F9 closed, and F1 partly closed, with the rest carried as F10. It raises
F10 to F16: six Medium and one Low. Its cold read of `8ac4627` finds the ruling-8 sentence within the ruling.

The PM re-ran F14, F15 and F16's commands, and read the Pass 0 template for F11, before ruling.

| Pass 2 # | Severity | PM disposition | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F10 | Medium | accept | `pr-comment.md:16` names the slice spec as a source, then lets a seat quote only from a tracked record or the Pass 0 brief. Ruling 8 reached the seats only in the Pass 1.5 brief. | yes |
| F11 | Medium | accept | The F1 fix lets a seat quote a build-prompt line the Pass 0 brief carries word for word, but `pass-0-brief.md` (Scope, lines 13 to 20) never asks the PM to carry it. | yes |
| F12 | Medium | accept | A spec PR that amends an approved spec has an approved baseline still in force (S03.1 and `docs/reviews/pr-42-pass-0.md`). Pass 1 raised the same point under judgement call 3. | yes |
| F13 | Medium | accept | The new numbering rule says nothing of how Pass 2 numbers its own findings after carrying Pass 1's. A duplicate ID still validates against the schema. | yes |
| F14 | Medium | accept | Claim 19 says `gh run rerun --failed` re-ran only the cancelled jobs. Run 46739159357's attempt 2 lists all six jobs with new IDs, four of which had passed in attempt 1 (`gh api repos/BeniCheni/keel/actions/runs/46739159357/attempts/<a>/jobs`). | yes, PR body |
| F15 | Medium | accept | Claim 16 says its table checker covers four files. The command at body line 147 passes three. | yes, PR body |
| F16 | Low | accept | Claim 20 calls the comments source empty. It held Pass 1's comment at `8ac4627`. | yes, PR body |

All seven go in one batch: **round 2 of 2**, the last (`AGENTS.md`, Rounds). The Codex Pass 2 seat gives
its commits their cold read. Whatever is still open after that goes to Beni at Pass 3.

What the builder is asked to change:

1. **F10, `pr-comment.md:16`.** A seat quotes a spec line from its source: the slice spec itself, a tracked
   record, or a PM brief (Pass 0 or Pass 1.5) that quotes it word for word.
2. **F11, `pass-0-brief.md`, Scope.** Add one bullet asking the PM for requirement lines. These are the
   build-prompt lines and Beni's rulings that no tracked file holds, quoted word for word, or "none". It is a
   new sensitive path, so list it in the PR body.
3. **F12, `pr-comment.md:16`, the spec-PR sentence.** The draft under review is not a spec line. Where a spec
   PR amends an approved spec, the approved text still in force is one.
4. **F13, `pr-comment.md:16`.** A later pass keeps the IDs of the findings it carries. It numbers its own
   findings from the next unused number, across both groups.
5. **F14, F15 and F16, the PR body.**
   - Claim 19: state the job scope the attempt API shows.
   - Claim 16: add `pass-1.5-brief.md`, and now `pass-0-brief.md`, to the checker's command.
   - Claim 20: limit "empty" to reviews and inline comments.
   - Re-run the claims list at the new head.

Round 2 is one commit, `b4211fa`, for F10 to F13 (`pr-comment.md`, and one Scope bullet in `pass-0-brief.md`).
The builder fixed F14 to F16 in the PR body, which has no commit. `verify` is green at `b4211fa` on GitHub, at
run 46749057645's second attempt (`gh pr checks 71 --repo BeniCheni/keel`). Eight paths now change
(`git diff --name-only origin/main...b4211fa`). This was the last round.

## After the re-read: Pass 3 on F17

The Codex Pass 2 seat's re-read of round 2 posted at `b4211fa`:
https://github.com/BeniCheni/keel/pull/71#issuecomment-7328118674. Verdict "mergeable after fixes". F10 and F12
to F16 are closed, and F11 is partly closed. Its rest is F17 (Medium): the "Requirement lines" bullet sits in
Pass 0's Scope, outside the sealed appendix that `AGENTS.md:33` calls the PM's "only channel" to Pass 1.

The PM routed F11 to Scope, while Pass 2's smallest change named the appendix. That placement was the PM's
call. The PM's reason, put to Beni:
- Every Pass 1 seat receives the whole Pass 0 brief. Beni's rulings already sit outside its appendix.
- `SKILL.md` section 8 calls the appendix's entries "suspicions to re-derive", so a quoted ruling placed there
  would be read as a claim to disprove.

Both rounds were spent, so F17 went to Beni.

9. "Contest, keep Scope (Recommended)", 2026-12-01, 18:42:58 EST, on the PM's card. The option read: F17
   stays open as contested, and the bullet stays in Scope. The PM adds an ideas row to reword `AGENTS.md:33` as
   "the Pass 0 brief is their only channel" in a later docs PR. Pass 2.5 runs next at `b4211fa`.

The ideas row goes in a docs PR of its own, since a records PR may touch only `docs/reviews/**` and `docs/README.md`. Pass 2.5 records F17 under "Contested", with both positions.

## After Pass 2.5

Pass 2.5 (a fresh Claude session on Opus 5.5 Extra High) posted the executive brief at `b4211fa`:
https://github.com/BeniCheni/keel/pull/71#issuecomment-7329926172.
- Verdict "mergeable". Shadow gate "would escalate": six sensitive paths, and F17 contested.
- One new finding, F18 (Low): `CHANGELOG.md:25` does not name the rules that rounds 1 and 2 added.

Beni's answers, given together on the PM's card (2026-12-01, 18:57:25 EST):

10. "Yes, I'll run the block (Recommended)": merge at `b4211fa` with the Pass 2.5 handoff block, which Beni
    runs, from the PM's receipts folder.
11. "Yes, same docs PR (Recommended)": F18 rides in the later docs PR that rewords `AGENTS.md:33` under
    ruling 9. One ideas row covers both.
12. "Yes, as quoted (Recommended)": rulings 1 to 9 are right as the PM's two briefs quote them.
13. "Yes, all three": the Codex seats ran on their pins. Pass 1 ran on GPT-6.2 Astra Extra High. Pass 2 and
    its re-read ran on GPT-6.2 Sol High.

## The merge

Beni merged the PR at 19:02:42 EST on 2026-12-01 as squash `8f3174e`, from reviewed head `b4211fa`
(`gh pr view 71 --repo BeniCheni/keel --json mergedAt,mergeCommit`). The squash tree equals the reviewed
head's: both are `83b058c` (`gh api repos/BeniCheni/keel/commits/<sha> --jq .commit.tree.sha`). `main` had
not moved from `69bf6a0`, so the squash's one parent is the review base.

The final count is 18 findings, 14 Medium and 4 Low, and no High at any pass:
- F1 to F16 are fixed: F1 to F7 and F10 to F15 Medium, and F8, F9 and F16 Low.
- F17 (Medium) was contested and ruled by Beni (ruling 9).
- F18 (Low), from Pass 2.5, is open and goes to a later docs PR (ruling 11).

Both rounds of rework were used. In shadow mode, the gate said "would escalate".

#71's records PR, #72, merged at 09:58:23 EST on 2026-12-02 as squash `045b5a0`, from reviewed head `875d541`
(`gh pr view 72 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`). Its records cold read
([7330413910](https://github.com/BeniCheni/keel/pull/72#issuecomment-7330413910), Codex) found one Medium, the
Pass 1.5 copy's account of what Pass 1 found about "Ruling", which `875d541` fixed. Re-read 1
([7331006819](https://github.com/BeniCheni/keel/pull/72#issuecomment-7331006819)) found it fixed and one Medium in
the PR body's counts, fixed in the body. Re-read 2
([7331105289](https://github.com/BeniCheni/keel/pull/72#issuecomment-7331105289)) found nothing new. This merge
line rides in #68's records PR.
