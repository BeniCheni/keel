# Pass 0 brief: PR #64 (docs after PR #62)

Written by the PM on 2026-11-29 (America/New_York), from the branch `docs/after-pr-62` cut from `main` at `2de0eab`. The same Claude session wrote the PR and this brief, so the cold review is the only cold read. This brief steers that review and seals nothing.

## Seat for the cold review

Codex, GPT-6.2 Sol High. No seats row names a Codex records or fast-track cold read (idea 96), so this brief uses Codex's review pin on `main`, the Pass 2 adjudicator row (`AGENTS.md:20`), as PR #58's cold review did. The PR touches no sensitive path, so the High effort applies. `AGENTS.md` asks for one cold review by a vendor that did not write the PR, and a Claude session wrote every line.

PR #62, which these ideas report on, has three Codex commits among its ten: `gh api repos/BeniCheni/keel/pulls/62/commits --jq '.[].commit.author.name' | sort | uniq -c` prints `7 Claude` and `3 Codex`. Ideas 98, 99 and 103 describe gaps in Codex's test and helper. That is idea 95's case: under Beni's ruling R24.4 the bar on such a cold read is Cursor's only, so Codex may give it. Cursor gives it instead only on Beni's word.

## Scope

- Spec: none amended. Design brief: none.
- Sensitive paths touched: none. `git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers apps` prints nothing. Four of the seven ideas, 100, 101, 102 and 104, would touch a sensitive path when taken up, and each idea says whether it would.
- Release: no. New dependencies: none.
- Bootstrap path: no. `verify` applies. Mutations and Pass M are N/A: no code, test or fixture changes. Demo mode is N/A while the README has no demo step (`grep -c -i demo README.md` prints `0`), the known gap of idea 50.
- Files: `docs/v0.1.0-ideas.md` (ideas 98 to 104), `docs/README.md` (this PR's row), and this brief.

## Where each item comes from

PR #62's records send six items here: F14 by R62.4, F18 by R62.8, and the Pass 2.5 seat's four "Deliberately not done" items (`docs/reviews/pr-62-pass-1.5.md:297-299`). The seat's re-run added two more to its own list (comment 7246996011), which that referral does not name. The re-run's executive brief also records the first, the hosted cells' Node patches, as a residual risk (`docs/reviews/pr-62-pass-2.5.md:173`). The PM carries it as idea 104 and folds the second into idea 99.

| Item | In this PR |
| --- | --- |
| F14, nothing checks `run`'s `timeout`, carried by R62.4 | Idea 98 |
| F18, no empty-`TMPDIR` case, carried by R62.8 | Idea 99 |
| Refusing to run step 3 under `set -a` | Idea 100 |
| zsh on the Ubuntu cells | Idea 101 |
| The fast-track wording in `AGENTS.md` | Idea 102 |
| A timeout signal from `run` | Idea 103, beside idea 98 |
| The hosted cells' Node patches, from the re-run's list and its executive brief (`docs/reviews/pr-62-pass-2.5.md:173`) | Idea 104 |
| The `/tmp`-for-template mutant, killed in part inside the sandbox and not run outside it, from the re-run's list only | The last sentence but one of idea 99 |
| F16 | Not carried: fixed in PR #63 under R62.7 |

The CHANGELOG is unchanged: PR #62 did not change `CHANGELOG.md` (`git show --stat --format= f9b5287 | grep -c CHANGELOG` prints `0`), and no idea is a release item.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. A commit cannot name itself, so a row written in the commit it describes gives the command that finds that commit. A row written in a later commit gives the hash, which no later commit changes: `596ba15` wrote the rows for `478b462` and `e290939`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| The commit that adds ideas 98 to 104, this brief and its index row (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-64-pass-0.md`) | Claude | Codex |
| `478b462`, the commit that answers the cold review | Claude | Codex, at its re-read |
| `e290939`, the commit that answers the re-read | Claude | Codex, at its second re-read |
| The commit that answers the second re-read (`git log --reverse --format='%h %an' origin/main..HEAD -- docs/reviews/pr-64-pass-0.md \| sed -n 4p`) | Claude | Codex, at its third re-read |
| The commit that answers the third re-read (`git log --reverse --format='%h %an' origin/main..HEAD -- docs/reviews/pr-64-pass-0.md \| sed -n 5p`) | Claude | Codex, at its fourth re-read |

## Fast-track

Allowed: the diff is docs outside sensitive paths, and this is not a release or a numbering fork. One cold review by Codex replaces Passes 1 to 2.5. Fast-track changes review depth only: Beni still merges in shadow mode, and "fast-track" goes in the squash message.

## What to check, beyond the skill's standing checks

1. **The ideas.** Does each of ideas 98 to 104 state its item fairly, against the record line and the review comment it cites, with every file and line number right at the head? Do they continue the numbering from 97, and does each say whether a fix would touch a sensitive path? Is any already a row, or already taken up?
2. **Coverage.** Does the table above match PR #62's records and both of the Pass 2.5 seat's "Deliberately not done" lists? Is anything those records send to the ideas rows missing, or anything added that they do not support?
3. **Idea 104's numbers.** Did run 46194462902 use Node 24.22.3 and 26.13.1, and do the specs name 24.22.2 and 26.13.0?
4. **The index row.** Is this PR's row in `docs/README.md` in the form PR #58's row had while it was in review?
5. **Privacy.** This seat runs the owner's private-list check, counts only, over the diff, the commit messages, the PR title and body, every comment and its own proposed comment.

Out of scope: any change to code, tests, fixtures, schemas, workflows, `AGENTS.md` or the skills. Findings there go in the comment for the PM to carry.

## After the cold review

Corrected on 2026-11-29, after Codex's fast-track cold review ([issuecomment-7256838897](https://github.com/BeniCheni/keel/pull/64#issuecomment-7256838897)) found three Mediums and two Lows. The PM reproduced all five and accepts them.

- **F1:** idea 99 now says the re-run killed the `/tmp`-for-template mutant in part inside its sandbox (comment 7246996011, its mutation table) and did not run it outside. It had said the mutant was left unrun.
- **F2:** idea 99 now says the empty-`TMPDIR` mutant stops the setup only where `/` cannot be written; where it can, the guard's later checks pass the new empty folder under `/`. It had said no wrong folder gets through. `docs/reviews/pr-62-pass-1.5.md:283` and the re-run's comment say the same as the old wording; this PR leaves those records as written.
- **F3:** the section above now says the re-run's executive brief records the Node patches (`docs/reviews/pr-62-pass-2.5.md:173`). It had said the records do not name them.
- **F4:** fixed in body v2. The ID row's command now matches with `[|]` and sorts the extracted numbers.
- **F5:** fixed in part in body v2, whose opening paragraph cites the brief's line for idea 104, and in full in body v3, after the re-read (F6 below).

## After the re-read

Corrected on 2026-11-29, after Codex's fast-track re-read ([issuecomment-7257366387](https://github.com/BeniCheni/keel/pull/64#issuecomment-7257366387)) found F1 to F4 fixed, F5 partly fixed and one new Medium, F6. The PM reproduced both and accepts them.

- **F5:** body v2's file summary still said each new idea cites the record line that sends it here. Ideas 98 to 103 do; idea 104 cites no such line, only comment 7246996011 and `docs/reviews/pr-62-pass-2.5.md:173`. Body v3 says so.
- **F6:** the section above said F5 was fixed in the PR body, while body v2 still held the overclaim. It now says F5 was fixed in part in body v2 and in full in body v3.

## After the second re-read

Corrected on 2026-11-29, after Codex's second fast-track re-read ([issuecomment-7257895477](https://github.com/BeniCheni/keel/pull/64#issuecomment-7257895477)) found F1 to F6 fixed and three new findings: F7 (Low), F8 and F9 (Medium). The PM reproduced all three and accepts them.

- **F7:** body v3's review log said the cold review's F5 was fixed in body v2, against its next row. Body v4 says F5 was fixed in part in body v2 and in full in body v3.
- **F8:** the section "After the cold review" said body v2's citation for idea 104 was in its second paragraph. It is in the opening paragraph, and the section now says so.
- **F9:** the authorship table's row for the cold review's answer gave `git log -1`, which found the newest commit to this brief, `e290939`, and not `478b462`. The table now names `478b462` and `e290939`, which no later commit changes, and finds the commit that answers the second re-read by its place in the branch's history of this file.

## After the third re-read

Corrected on 2026-11-29, after Codex's third fast-track re-read ([issuecomment-7258397945](https://github.com/BeniCheni/keel/pull/64#issuecomment-7258397945)) found F1 to F9 fixed and one new Medium, F10. The PM reproduced it and accepts it.

- **F10:** the sentence above the authorship table said each row for a commit that adds or changes this brief gives a command, while the rows for `478b462` and `e290939` give hashes. It now says which rows give a command and which give a hash, and why. The table gains a row for the commit that answers this re-read.
