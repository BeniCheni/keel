# Pass 0 brief: PR #78 (docs after PR #76 and PR #77)

Written by the PM on 2026-12-05 (America/New_York), from the branch `docs/ideas-106-107` cut from `main` at `4f4ce99`. The same Claude session wrote the PR and this brief, so the cold review is the only cold read. This brief steers that review and seals nothing.

## Seat for the cold review

Codex, a fresh session, GPT-6.2 Sol High: the records and fast-track cold-read row (`AGENTS.md:26`). Claude wrote every commit of this PR, and PR #76, whose review sends most of these items here, has only Claude commits: `gh api repos/BeniCheni/keel/pulls/76/commits --jq '.[].commit.author.name' | sort | uniq -c` prints `6 Claude`.

## Scope

- Spec: none amended. Design brief: none.
- Requirement lines: Beni's answer "Yes, ideas row", on 2026-12-05 at 10:26:24 EST, to the PM's question whether the `/status` step should become standard in keel's Codex prompts; then "Yes, push draft" to opening this PR as a draft.
- Builder: Claude, Opus 5.5, in the PM's session, as for PR #64.
- Sensitive paths touched: none. `git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers apps` prints nothing. Each of ideas 74, 75, 93, 95, 106 and 107 says the sensitive path a fix would touch.
- Release: no. New dependencies: none.
- Bootstrap path: no. `verify` applies. Mutations and Pass M are N/A: no code, test or fixture changes.
- Files: `docs/v0.1.0-ideas.md` (ideas 106 and 107, and edits to ideas 74, 75, 93 and 95), `docs/README.md` (this PR's row), and this brief.

## Where each item comes from

PR #76's first Pass 2.5 comment ([issuecomment-7430652852](https://github.com/BeniCheni/keel/pull/76#issuecomment-7430652852)) sends three items to the PM's ideas list in its "Out of scope" paragraph. Its re-run (comment 7438710651) does not repeat them: `gh api repos/BeniCheni/keel/issues/comments/7438710651 --jq .body | grep -c -i 'out of scope'` prints `0`. The fourth item is Beni's question on PR #77.

| Item | In this PR |
| --- | --- |
| The Codex seat records on PRs #76 and #77 that idea 106 cites give model and effort as `observed: null`, `source: "not reported"`; Beni asked on PR #77 how to fix it and ruled "Yes, ideas row" | Idea 106 |
| Ideas 75 and 93 cite `AGENTS.md:16` and idea 95 cites `:18`, stale since PR #65 (`275b62b`) | Ideas 75 and 93 cite `:18`, the Planner row. Idea 95 cites `:13`, `:20` and `:26`, and its first two sentences are rewritten (question 3 below) |
| `AGENTS.md:99` and `GLOSSARY.md:188` list the Pass 0 brief's parts without its Scope section and requirement lines | Idea 107 |
| Idea 74 could also cover the Pass 1 prompt: PR #76's Pass 1 seat record names "Beni's Pass 1 prompt" as what confirmed its route (comment 7429559851) | One sentence in idea 74 |

The CHANGELOG is unchanged: no idea is a release item.

PR #77, #76's records PR, also added a row to `docs/README.md` after #74's, where this PR's row went. #77 merged first, and the merge of `main` into this branch puts #76's row before this PR's ("After `main` moved" below).

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `6909fa2`, the commit that adds ideas 106 and 107 and edits ideas 74, 75, 93 and 95 | Claude | Codex |
| The commit that adds this brief and its index row (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-78-pass-0.md`) | Claude | Codex |
| The commit that answers the cold review (`git log --reverse --format='%h %an' origin/main..HEAD -- docs/reviews/pr-78-pass-0.md \| sed -n 2p`) | Claude | Codex, at its re-read |
| `affeebe`, the merge of `main` at `954284b` into this branch | Claude | Codex, at its re-read |
| The commit that records that merge in this brief (`git log --reverse --format='%h %an' origin/main..HEAD -- docs/reviews/pr-78-pass-0.md \| sed -n 3p`) | Claude | Codex, at its re-read |

## Fast-track

Allowed: the diff is docs outside sensitive paths, and this is not a release or a numbering fork. One cold review by Codex replaces Passes 1 to 2.5. Fast-track changes review depth only: Beni still merges in shadow mode, and "fast-track" goes in the squash message.

## What to check, beyond the skill's standing checks

1. **Idea 106.** Do the comments it cites each give model and effort as `observed: null` with source `"not reported"`? Does `schema/seat-record-1.1.json` in BeniCheni/elenchus take any string as `source`? The idea's claim that Codex's `/status` shows Beni the model and reasoning effort rests on Codex's own docs, not on a keel file: say whether the idea states it no more firmly than that supports.
2. **The citations.** At the head, does every file and line that ideas 74, 75, 93, 95 and 107 cite hold what the idea says it holds?
3. **Idea 95's rewrite.** Its old first sentences said Codex holds the Builder seat by default and Cursor builds on Beni's word. Since PR #65, Claude builds by default, Codex builds on Beni's word and Cursor holds no seat (`AGENTS.md:13`). Is the rewrite fair to the idea's question, and does it overstate or drop anything? Whether ideas 48 and 95 still stand, with Cursor holding no seat, is Beni's to rule: say what you find, and raise no finding on it.
4. **Coverage.** Does the table above match comment 7430652852's "Out of scope" paragraph, with nothing missing and nothing added that it does not support?
5. **The index row.** Is this PR's row in `docs/README.md` in the form PR #64's row had while it was in review?
6. **Privacy.** This seat runs the owner's private-list check, counts only, over the diff, the commit messages, the PR title and body, and its own proposed comment.

Out of scope: any change to code, tests, fixtures, schemas, workflows, `AGENTS.md` or the skills. Findings there go in the comment for the PM to carry.

## After the cold review

Corrected on 2026-12-05, after Codex's fast-track cold review ([issuecomment-7440812729](https://github.com/BeniCheni/keel/pull/78#issuecomment-7440812729)) found two Mediums at `f1f87b5`. The PM reproduced both and accepts them.

- **F1:** idea 106 and the table above said every Codex seat record gives model and effort as `null`, from five records. Both now speak only of the records idea 106 cites. The idea now cites seven: the five, PR #77's records re-read 2 (comment 7440471386) and this PR's cold review, each with both fields `null` and source `"not reported"`.
- **F2:** idea 74 said PR #76's Pass 1 seat record names the PM's prompt as its route. The record's `route.confirmed_by` is "Beni's Pass 1 prompt" and does not say who wrote it. Idea 74 and the table above now quote it, and idea 74 keeps the question about the channel between the PM session and the Pass 1 session.
- **Same kind as F2, found by the PM:** idea 106 said the PM's prompt for PR #77's records re-read 2 carries the `/status` line. No public record shows who wrote that prompt, and that seat's record gives `null` like the rest, so the sentence is gone.

## After `main` moved

Beni merged PR #77 on 2026-12-05 at 11:13:49 EST as squash `954284b`, before this PR's re-read 1 started. The re-read stopped at its SHA check, with no comment (`git ls-remote origin refs/heads/main` printed `954284b…`, not the pinned `4f4ce99…`). The PM merged `main` into this branch as `affeebe`, with no force-push: the one conflict was `docs/README.md`, where #76's row now comes before this PR's. Against the new base, this PR still changes only its three files (`git diff --name-only origin/main...HEAD`).

## After re-read 1

Codex's re-read 1 at `f4c3273` ([issuecomment-7441452749](https://github.com/BeniCheni/keel/pull/78#issuecomment-7441452749), 11:36:57 EST on 2026-12-05) rated it "mergeable after fixes": F1 and F2 fixed and one new Medium, F3, in the PR body: claim 7's label said "five records" while the claim cites seven. The PM reproduced it and accepts it. The label now says seven, in the body only, with no commit.

## After re-read 2 and Pass 3

Codex's re-read 2 at `f4c3273` ([issuecomment-7442009475](https://github.com/BeniCheni/keel/pull/78#issuecomment-7442009475), 12:16:56 EST), the last a fast-track PR gets, found F1 to F3 fixed, rated the PR "mergeable" and left one Low for Pass 3, F4: the PR body's section "The cold review" called both the stopped first attempt and the completed read "Re-read 1". Beni merged at 12:21:18 EST, then ruled "Yes, fix F4" (12:21:25 EST) and, noting he had already merged, "Fix F4 where you judge it'd be proper" (12:22:13 EST). F4 is in the body only, so the PM fixed it there, after the merge: the stopped one is now "the initial Re-read 1 attempt", and the body says the edit came after the merge. The squash message is unchanged.

Both re-reads' seat records give model and effort as `observed: null` with source `"not reported"` (`gh api repos/BeniCheni/keel/issues/comments/<id> --jq .body`, the seat record's `model` and `effort`, for 7441452749 and 7442009475), as idea 106 describes. Only the stopped attempt had Beni's `/status` lines pasted (GPT-6.2 Sol, high reasoning effort, as the PR body records), and it posted no seat record.

## The merge

Beni merged #78 at 17:21:18Z (12:21:18 EST) on 2026-12-05 as squash `fa49e2f9a4d93e0520395b8bd6bf7425e89a2b0c`, from reviewed head `f4c3273` (`gh pr view 78 --repo BeniCheni/keel --json mergedAt,mergeCommit,mergedBy,headRefOid`). Its parent is `954284b`, #77's squash (`git rev-parse fa49e2f^`). Its tree equals the reviewed head's: after `git fetch origin pull/78/head` and `test "$(git rev-parse FETCH_HEAD)" = f4c32737c711b07ce2c684bb1da63ad0e03f786d`, `git rev-parse 'fa49e2f^{tree}' 'f4c3273^{tree}'` prints `ceefeaa…` twice. The squash changes this PR's three files, 78 insertions and 4 deletions (`git diff --shortstat 954284b fa49e2f`). The squash message says "fast-track", records the cold review, the stopped attempt and both re-reads, names the reviewed head, and carries both `Co-authored-by:` trailers, Claude and Codex. CI at `fa49e2f`: 6 of 6 check-runs succeeded (`gh api repos/BeniCheni/keel/commits/fa49e2f9a4d93e0520395b8bd6bf7425e89a2b0c/check-runs`).

Findings at the merge: F1 to F4, 3 Medium (F1, F2, F3) and 1 Low (F4), no High. F1 to F3 were fixed before the merge, F1 and F2 in `0da6c16` and F3 in the PR body. F4 was still open at the merge and was fixed in the PR body after it. This brief's records PR also carries #77's merge line, in `pr-76-pass-1.5.md`. Its own merge line rides in the next records PR.

## The records PR's merge

This brief's records PR, #81, merged at 09:10:21 EST on 2026-12-06 (14:10:21Z) as squash `01d4c03`, from reviewed head `62c8b6e` (`gh pr view 81 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`). Its parent is `fa49e2f`, #78's squash (`git rev-parse '01d4c03^'`), and its tree equals the reviewed head's: after `git fetch origin pull/81/head` and `test "$(git rev-parse FETCH_HEAD)" = 62c8b6e432629c7fd42c939fab29425050249599`, `git rev-parse '01d4c03^{tree}' '62c8b6e^{tree}'` prints `b70ff72…` twice. The squash changes 3 files, 29 insertions and 1 deletion (`git diff --shortstat 01d4c03^ 01d4c03`), carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B 01d4c03`), and its 6 check-runs succeeded (`gh api repos/BeniCheni/keel/commits/01d4c03ad1b1266cfe6aaa70c9cf50f891dd5662/check-runs`).

Its records cold read ([7445371553](https://github.com/BeniCheni/keel/pull/81#issuecomment-7445371553), Codex) rated it "mergeable after fixes" with two Lows in this brief, F1 (re-read 1's verdict missing) and F2 ("all fixed" under the findings at the merge, where F4 was still open), both fixed in `62c8b6e`. Re-read 1 ([7445497364](https://github.com/BeniCheni/keel/pull/81#issuecomment-7445497364)) found both fixed and two new Lows in #81's body, F3 and F4, fixed in the body. Re-read 2 ([7457586154](https://github.com/BeniCheni/keel/pull/81#issuecomment-7457586154)), the last a records PR gets, found F1 to F4 fixed and left one Low for Pass 3, F5, a date in the body; by Beni's ruling "Yes, fix F5" (2026-12-06, 09:05:12 EST, as #81's body records), it was fixed in the body. Findings: F1 to F5, all Low. This merge line rides in PR #80's records PR.
