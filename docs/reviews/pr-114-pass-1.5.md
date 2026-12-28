# Pass 1.5 brief: PR #114 (record PR #109's third round in `AGENTS.md`)

Written by the PM on 2026-12-26 (America/New_York), after Codex's Pass 1 at `c671f76ecc3f7c40671a73fb03d02111392d6865` (https://github.com/BeniCheni/keel/pull/114#issuecomment-8098888149, posted at 12:23 EST). Kept at `~/code/keel-receipts/pr-114/pr-114-pass-1.5.md` until a records PR lands it as `docs/reviews/pr-114-pass-1.5.md`. The Pass 0 brief, `pr-114-pass-0.md`, is unchanged.

## Pass 1

- Seat: Codex, a fresh session, requested GPT-6.3 Astra Extra High. Neither value was reported, and the seat record says so. No fallback.
- Verdict: **Mergeable after fixes**. Nothing against the spec: the paragraph and the changelog line say what R109.9 and R109.14 allow. Against the standards, two Lows, both in the PR body.
- The PM's own run at the same head, in a fresh clone in a Linux container: `pnpm verify` exits 0 on Node 24.22.2 and on 26.13.0, with a clean tree and an empty `KEEL_DATA_DIR`. There 1 of the 139 store tests and 19 of the 205 tooling tests are skipped, because they are for macOS only. Claims 1 to 9 of the sealed appendix reproduce.

## Per finding

| Pass 1 # | Severity | PM disposition | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F1 | Low | Accept | The search `git grep -nE 'AGENTS\.md:(4[2-9]\|[5-9][0-9]\|[1-9][0-9]{2,})' HEAD -- . ':!docs/reviews'` finds the body's three. `docs/v0.1.0-ideas.md:91` (`:100`) and `:96` (`:111`) point past line 41 of `AGENTS.md` too, in shorthand. The PM looked for others outside `docs/reviews` and found none: `:106` at line 88 of the same file is a line of a review record. | Round 1: say "written out as `AGENTS.md:N`", give the search, and name the two in shorthand |
| F2 | Low | Accept | The body says of all 18 lines that "each states the rule for every PR", and seven lines later it calls nine of them records and two of them about something else. The handoff after the second round is the default, with exceptions for #93 and #109. | Round 1: drop the sentence, and call the handoff the default, subject to Rounds |

Nothing is contested. Pass 1's note on `docs/specs/s00.3-seat-records.md:131` asks for one sentence in #109's handoff: the third round there is allowed by R109.9. The PM carries it to #109's Pass 2.5 prompt.

## Round 1

The body only: no file changes and no commit, so the head stays `c671f76`. The note to the builder is `pr-114-round-1-builder-note.txt`. When this brief was written the edit was not made yet, so the PM has not checked it. Pass 2 does. Rounds used after it: one of two.

## Authorship record

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `c671f76` | Claude | Codex, Pass 1 (2026-12-26, issuecomment-8098888149) |

## Rulings from Beni

None since the Pass 0 brief, which quotes R109.9 and R109.14.

## Next

Pass 2: Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High. Then Pass 2.5: a fresh Claude session, not the PM's, the builder's or the pre-read's, on Opus 5.6 Extra High, because the builder ran on Fable 5.2 and Beni ruled on 2026-12-21 that 5.6 replaces the 5.5 pins at the same efforts. Then Beni at Pass 3.

## Sealed appendix for Pass 2

Pass 1's findings and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each one independently and adds its own read. The Pass 0 brief's sealed appendix still holds, and its claim 10 is the one that F1 corrects.

## Round 1, completed

Added by the PM on 2026-12-26 at 12:50 EST. The builder edited the body only: the head is still `c671f76`, and the body went from 9,157 to 11,666 characters (`gh api repos/BeniCheni/keel/pulls/114 --jq '.head.sha, (.body|length)'`). The PM diffed it against its copy from before the edit. It has a "Round 1" section that answers F1 and F2, and the other changes are the paragraph on citations, the paragraph under "Other lines that state the cap", the line on `AGENTS.md:107` and `GLOSSARY.md:198`, and the Claims line on the 18 lines. The PM ran the two citation commands and the count by file: three written-out citations, two in shorthand, and 7, 9 and 2 of the 18 lines, as the body says.

## Pass 2

Codex, a fresh session, requested GPT-6.2 Sol High, neither value reported (https://github.com/BeniCheni/keel/pull/114#issuecomment-8099345621, posted at 12:45 EST, at `c671f76`). Verdict: **Mergeable after fixes**. F1 and F2 are fixed, nothing is against the spec, and there is one new Low. It read the tracked text as enough for Codex's Pass 2 seat on #109 to go on once this PR merges.

| Pass 2 # | Severity | PM disposition | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F3 | Low | Accept | The body says that seven lines state the cap and that each gives the cap and the handoff. The PM read the seven on `main`: `SKILL.md:80` and `AGENTS.md:40` give both, `SKILL.md:94`, `pass-1.5-brief.md:11` and `docs/specs/s00.3-seat-records.md:131` give only the cap, and `AGENTS.md:107` and `GLOSSARY.md:198` give only the handoff. | Round 2: say so in the section, its heading and the Claims line, and keep the two exceptions |

Nothing is contested.

## Round 2

The body only again, so no commit is expected. The note to the builder is `pr-114-round-2-builder-note.txt`. The PM sent F3 back although it is a Low in the body, because GitHub can offer the body as the squash message, as happened on #96. The same Codex Pass 2 session re-reads the edit (`pr-114-pass-2-reread-prompt.txt`). When this section was written, neither had happened. Rounds used after it: two of two, so anything still open goes to Beni at Pass 3.

## Next, after round 2

Pass 2.5, with `pr-114-pass-2.5-prompt.txt`: a fresh Claude session on Opus 5.6 Extra High. The seats table on `main` still names Opus 5.5; Beni's ruling of 2026-12-21 is recorded at `docs/reviews/pr-110-pass-0.md:37`. The authorship record above has not changed: one Claude commit, read by Codex at Pass 1 and again at Pass 2.

## Round 2, completed

Added by the PM on 2026-12-26 at 13:12 EST. The builder edited the body only: the head is still `c671f76`, and the body went from 11,666 to 13,162 characters (`gh api repos/BeniCheni/keel/pulls/114 --jq '.head.sha, (.body|length)'`). The PM diffed it against its copy from round 1. It has a "Round 2" section that answers F3, F2's line in "Round 1" is reworded to stay true, and the other changes are the section's heading, its paragraph on the seven lines and the Claims line on the 18 lines. The PM ran the command that the Claims line adds: it prints both halves for `SKILL.md:80` and `AGENTS.md:40`, the cap alone for three lines and the handoff alone for two, as the body says.

## The re-read of round 2

The same Codex Pass 2 session, requested GPT-6.2 Sol High, neither value reported (https://github.com/BeniCheni/keel/pull/114#issuecomment-8099870760, posted at 13:11 EST, at `c671f76`). Verdict: **Mergeable now**. F1, F2 and F3 are fixed, and there is no new finding. It did not run `pnpm verify` again, because no tracked file changed after its Pass 2. No finding is open and nothing is contested. Both rounds are used. Pass 2.5 is next.

## Pass 2.5

A fresh Claude session, which reported `claude-opus-5-6` / `xhigh` (https://github.com/BeniCheni/keel/pull/114#issuecomment-8100057373, posted at 13:20 EST on 2026-12-26, at `c671f76`). Verdict: **mergeable**. The shadow gate says "would escalate", because `AGENTS.md` is a sensitive path, so Beni merges. F1, F2 and F3 are closed, and there is one new finding:

| Pass 2.5 # | Severity | PM disposition | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| F4 | Low | Accept, carried with no change | The body says that each of the five citations is in a row that records one PR. The row at `docs/v0.1.0-ideas.md:91` names PR #56 and PR #57. The citation is historical either way, and the squash has its own message. | None: both rounds are used, and the seat would not hold the merge for it |

The seat first started at about 12:53 EST, before round 2's edit and the re-read existed, and stopped as its prompt says. It started again after both.

Its notes for the PM, for #109's Pass 2.5 prompt: take Rounds from `origin/main:AGENTS.md:40-42`, count three rounds, check that the third stays within the nine findings, and allow no fourth. `docs/specs/s00.3-seat-records.md:143` has #109 reviewed under the rules on `main`, so the "at most two rounds" check at line 131 does not bind it. #109's records must keep ruling numbers 9 and 14, and its body keeps the quoted ruling until they land.

## The merge

Beni merged #114 at 13:24:15 EST on 2026-12-26 (18:24:15Z) as squash `e46640c42d19ba5ab6c701531a761715ee79fe4c`, from reviewed head `c671f76` (`gh api repos/BeniCheni/keel/pulls/114 --jq '.merged_at, .merge_commit_sha'`). Its parent is `6109f58`, so `main` did not move during review, and its tree is `c0e5f75`, the reviewed head's tree (`git rev-parse 'e46640c^' 'e46640c^{tree}'`). The squash has its own message, with both trailers. The PM wrote that merge block in the project thread at Beni's request; it is not the Pass 2.5 seat's handoff block, and its message was not in any seat's private-list check. The thread ran on Haiku 5.5 when it wrote the block, after a model switch, and was back on Opus 5.6 for the check of the merge. CI on `main` at `e46640c` was still running at 13:26 EST.

## After this brief

Added on 2026-12-28 (America/New_York) by the PM's records session (Claude Sonnet 5.6 High), in the records PR for #109, #113, #114 and #116.

- **CI on `main` at `e46640c`,** which the section above gives as still running at 13:26: all four jobs ended with `success`, `verify` last at 13:43:04 EST on 2026-12-26 (run 51989414069; `gh api 'repos/BeniCheni/keel/actions/runs/51989414069/jobs?per_page=50'`).
- **The merged change** is 2 files, with 3 insertions (`git diff --shortstat e46640c^ e46640c`).
- **`pr-114-pass-0.md` is lost.** Its folder was gone from the owner's Mac on 2026-12-28, and no copy was found. No new one was written in its place. R109.9 and R109.14, which it quoted, are in `pr-109-pass-1.5.md` under "Beni's rulings, by number".

## The review prompts

The prompts below are the PM's copies, added in the records PR. The notes to the builder are not copied.

## The Pass 1 prompt, as prepared

````text
Seat: Pass 1 on BeniCheni/keel PR #114 (`docs/pr109-third-round` into `main`), which records PR #109's third round of rework in `AGENTS.md`, in a fresh Codex session on GPT-6.3 Astra at Extra High, the pin that `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose them, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote any part of #114, stop and say so.
Pins: head `c671f76ecc3f7c40671a73fb03d02111392d6865`, base `main` at `6109f581da93c3b6843c9a958d91051c78c7dc9a`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/pr109-third-round` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/pr-114/pr-114-pass-0.md`. Read that one file in full first, open nothing else in that folder, under `~/code/keel-receipts` or under `~/code/kickoff-receipts`, and change nothing there. It is the only channel from the PM to you, and it wins over anything pasted here. Read its sealed appendix, and the PR body, only after your own read of the diff: both hold claims to re-derive, not facts.
Where to work: a fresh clone at `~/code/keel-pr114-pass1`, named with an end date in your first message, then `git fetch origin pull/114/head:pr114` and `git switch pr114`, and confirm the full SHA. Open no other keel checkout under `~/code`, no other seat's session logs under `~/.claude` or `~/.codex`, and no Keychain item or credential file; `gh` may use its own stored login for the GitHub commands named here. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1 under the rules on `main`: read `AGENTS.md`, `.claude/skills/keel-pr-review/SKILL.md` and its `pr-comment.md` with `git show origin/main:<path>`, and treat the PR's version of `AGENTS.md` as the thing under review. Setup step 3's guard comes first in every shell, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic data only. Never open the user's data folder, keel's app-data folder on this machine, or anything from private sources.
What to read: the whole diff, two files and three added lines, against Beni's rulings as the brief quotes them, and then every line of the repo that states or assumes the cap on rounds. Work through the brief's nine "What to check" items and the skill's standing checks that apply. Mutations, the dynamic pass, the demo-mode line and Pass M are N/A, with the brief's reasons, and are never reported as green. Run `pnpm verify` on both Nodes, each alone: under load, a test in a file this PR does not touch can pass 5,000 ms, so run it again alone before you report it, and say that you did.
Findings only: you commit and push nothing on #114, and re-run or cancel no CI job. Read CI from `gh api repos/BeniCheni/keel/commits/c671f76ecc3f7c40671a73fb03d02111392d6865/check-runs`, and confirm that `verify` is green at your head before you post. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. The PM routes it to the builder.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #114: set N=114, change the PR number in both GraphQL queries, check the head against the pin above, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #114 had no comments when this was written, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #114 in the shape of `main`'s `.claude/skills/keel-pr-review/pr-comment.md`: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" and "Against the standards", where the spec is the rulings that the brief quotes; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, not 1.2, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at. A review with no findings is a good result, if it records what it ran and its limits.
Limits: no push, no PR, no label change, no edit of #114 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````

## The Pass 2 prompt, as prepared

````text
Seat: Pass 2 on BeniCheni/keel PR #114 (`docs/pr109-third-round` into `main`), which records PR #109's third round of rework in `AGENTS.md`, in a fresh Codex session on GPT-6.2 Sol at High, the pin that `AGENTS.md` (Seats, the Pass 2 adjudicator row) gives Pass 2 on a PR that Claude built, with no fallback. It must not be the session that gave #114's Pass 1. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose them, say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort.
Pins: head `c671f76ecc3f7c40671a73fb03d02111392d6865`, base `main` at `6109f581da93c3b6843c9a958d91051c78c7dc9a`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/pr109-third-round` before you start and again before you post, and stop and tell Beni if either moved. Round 1 changed the PR body only. Before you start, check that the body has a "Round 1" section that answers F1 and F2. If it does not, stop and tell Beni that the builder's body edit is missing.
Your brief is the PM's Pass 1.5 brief at `~/code/keel-receipts/pr-114/pr-114-pass-1.5.md`, and the Pass 0 brief it extends, `pr-114-pass-0.md` beside it. Open nothing else in that folder, under `~/code/keel-receipts` or under `~/code/kickoff-receipts`, and change nothing there. Give the diff your own read first, against Beni's rulings as the Pass 0 brief quotes them. Then read Pass 1's comment (issuecomment-8098888149), the Pass 1.5 brief and the PR body. Their results are claims to re-derive, not facts.
Where to work: a fresh clone at `~/code/keel-pr114-pass2`, named with an end date in your first message, then `git fetch origin pull/114/head:pr114` and `git switch pr114`, and confirm the full SHA. Open no other keel checkout under `~/code`, no other seat's session logs under `~/.claude` or `~/.codex`, and no Keychain item or credential file; `gh` may use its own stored login for the GitHub commands named here. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 2 under the rules on `main`: read `AGENTS.md`, `.claude/skills/keel-pr-review/SKILL.md` and its `pr-comment.md` with `git show origin/main:<path>`. Setup step 3's guard comes first in every shell, with `set -a` off. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, and synthetic data only. Never open the user's data folder, keel's app-data folder on this machine, or anything from private sources.
What you owe. First, F1 and F2: reproduce or disprove each with your own command, then say whether the edited body fixes it and whether the edit brought in anything untrue. Second, your own independent read of the two files, the commit message and the body, with new findings numbered from F3. There is no builder commit after Pass 1, so there is no cold read of one: check that and say so. Third, whether the new paragraph is enough for the Pass 2 seat on #109 to read its third round under the rules on `main` once this merges. Run `pnpm verify` on both Nodes, each alone. Mutations, the dynamic pass, the demo-mode line and Pass M are N/A, with the brief's reasons, and are never reported as green.
Findings only: you commit and push nothing on #114, and re-run or cancel no CI job. Read CI from `gh api repos/BeniCheni/keel/commits/c671f76ecc3f7c40671a73fb03d02111392d6865/check-runs`, and confirm that `verify` is green at your head before you post. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #114: set N=114, change the PR number in both GraphQL queries, check the head against the pin above, and drop REC, the brief-pass loop and the squash heredoc. Cover the PR, its comment, its body versions, both briefs and your own draft. You may read that one list file only through this script, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #114 in the shape of `main`'s `.claude/skills/keel-pr-review/pr-comment.md`: that it is Pass 2, with the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); a row for each of F1 and F2 with its state; new findings split into "Against the spec" and "Against the standards"; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; the Retro; and the seat record last (pass "2", input_sha and output_sha the head above, F1 and F2 with their current status and any new id, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, not 1.2, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #114 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, the state of F1 and F2, and each new finding's number, severity and one-line summary, and stop.
````

## The Pass 2 re-read prompt, as prepared

````text
Seat: the same Pass 2 session on BeniCheni/keel PR #114, GPT-6.2 Sol at High, in your clone `~/code/keel-pr114-pass2`. This is your re-read of round 2, the last round that the cap allows. If the session reports a different model or effort, stop and tell Beni what it reports.
Pins: head `c671f76ecc3f7c40671a73fb03d02111392d6865`, base `main` at `6109f581da93c3b6843c9a958d91051c78c7dc9a`, both unchanged. Check them with `git ls-remote` before you start and again before you post, and stop and tell Beni if either moved. Round 2 changed the PR body only. Before you start, check that the body has a "Round 2" section that answers F3. If it does not, stop and tell Beni that the builder's body edit is missing.
What you owe. First, F3: read the seven lines yourself, and say whether the edited body now describes each of them truly. Second, the edit itself: diff the body's version from before round 2 against the current one, from its GraphQL edit history, and say whether the edit changed anything that F3 did not ask for or brought in anything untrue. Third, check that F1 and F2 are still fixed. Any new finding takes the next number, from F4.
The tracked files have not changed since your Pass 2, so do not run `pnpm verify` again. Say that it was not re-run and name your Pass 2 comment for the result. Read CI at the head again with `gh api repos/BeniCheni/keel/commits/c671f76ecc3f7c40671a73fb03d02111392d6865/check-runs`, and confirm that `verify` is green before you post. Re-run or cancel no CI job. Run the tripwire and the owner's private-list check, as you ran them at Pass 2, over the current body, its versions, the PR's comments and your own draft, with counts per source only.
Deliverable: exactly one new PR comment on #114, headed as the Pass 2 re-read of round 2, with the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); a row for each of F1, F2 and F3 with its state; any new finding with its severity, its line, the command that shows it and the smallest change; an As run list; the Retro; and the seat record last (pass "2", input_sha and output_sha the head above, all findings with their current status, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Both rounds are used after this one, so anything still open goes to Beni at Pass 3 and not back to the builder.
Limits: no push, no PR, no label change, no edit of #114 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Every other limit in your Pass 2 prompt still holds. Then reply in chat with the comment URL, the verdict, the state of F1 to F3, and each new finding's number, severity and one-line summary, and stop.
````

## The Pass 2.5 prompt, as prepared

````text
You are the Pass 2.5 synthesis seat on BeniCheni/keel PR #114 (`docs/pr109-third-round` into `main`), which records PR #109's third round of rework in `AGENTS.md`, a sensitive path. The PM wrote this prompt on Sat 26 Dec 2026 (America/New_York).
Seat: keel `AGENTS.md` (Seats), Pass 2.5 on a Claude build after a Fable build. You are Claude, in a fresh session that is not the PM's, the builder's or the pre-read's. The model is `claude-opus-5-6` at `xhigh`, with no fallback. The seats table on `main` still says Opus 5.5. By Beni's ruling of 2026-12-21, 5.6 replaces the 5.5 pins at the same efforts, as `docs/reviews/pr-110-pass-0.md:37` on `main` records, so the stale table is not a conflict and not a finding here. Before anything else, run `get_session` on yourself and confirm the model and effort. If either differs, stop and say so in one line. If a usage limit stops you, wait and resume on the same model and effort.
Pins: head `c671f76ecc3f7c40671a73fb03d02111392d6865` (tree `c0e5f75bfbedb1902e2d6ba901a366268bdc9a74`), base and merge base `main` at `6109f581da93c3b6843c9a958d91051c78c7dc9a`. Run `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/pr109-third-round` before you start and again before you post, and stop if either has moved.
Start only if #114 has Codex's re-read of round 2, a comment newer than its Pass 2 (issuecomment-8099345621), and that re-read leaves no High open. If it is missing, or a High is open, stop and tell Beni.
Why you run now: Pass 1 (Codex) found F1 and F2, and round 1 answered them. Pass 2 (Codex) closed both and found F3, and round 2 answered it. All three are Low and in the PR body, so both rounds changed the body only and the head never moved. Both rounds are used. Anything that you find goes to Beni at Pass 3 with your brief. Do not ask the builder for anything.
Read, in this order. First, `AGENTS.md` in full with `git show origin/main:AGENTS.md`, then the PR's diff. Second, `.claude/skills/keel-pr-review/SKILL.md` on `origin/main`, sections 0 to 8 and 10, with its `executive-brief.md` and `pr-comment.md`. Third, the PM's two briefs, `~/code/keel-receipts/pr-114/pr-114-pass-0.md`, with its sealed appendix only after your own read, and `~/code/keel-receipts/pr-114/pr-114-pass-1.5.md`. Open nothing else under `~/code/keel-receipts` or `~/code/kickoff-receipts`. Fourth, as claims to test and not as facts, the PR body, Pass 1 (issuecomment-8098888149), Pass 2 (issuecomment-8099345621) and the re-read of round 2. Do not ask for the pre-read's findings, and if you come across them, stop reading: they went only to the builder.
Where to work: a fresh clone at `~/code/keel-pr114-pass25`, named with an end date in your first message. Open no other keel checkout under `~/code`, no other seat's session logs under `~/.claude` or `~/.codex`, and no Keychain item or credential file; `gh` may use its own stored login for the GitHub commands named here. The disk had 3.6 GB free at 12:47 EST. Run `df -h` first, and if less than 2 GB is free, stop and tell Beni. Delete nothing outside your clone and your own temporary folders. Put setup step 3's literal `KEEL_DATA_DIR` guard first in every shell, with `set -a` off. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`, one at a time, and synthetic data only. Inside the app's command sandbox, `pnpm verify` fails one tooling test, `unsigned-apps.test.mjs`, because `mktemp` is refused (idea 108), so run `verify` outside the sandbox. Commit and push nothing, save no memory notes, and re-run or cancel no CI job.
What you owe. Re-run every number that you report, at the head, and list anything that you did not re-run as not verified.
- Scope: `git diff --numstat origin/main...HEAD` should give `AGENTS.md` +2 and `CHANGELOG.md` +1, with nothing removed. Mutations, the dynamic pass, the demo-mode line and Pass M are N/A for this diff. Say so, and never report them as green.
- The ruling: does the new paragraph give #109 what Beni allowed, no more and no less, as the Pass 0 brief quotes R109.9 and R109.14? Can a seat that has read only `AGENTS.md` on `main` tell what #109 may do and what every other PR may not?
- #109 after this merges: at its head `04de10bb08fce7d6edb138d25f936eba1a1c9eec`, `git merge-tree --write-tree` with this head should exit 0. Read the Rounds text in that tree. #109's branch does not hold the new paragraph, so say whether #109's Codex and Pass 2.5 seats can rely on `origin/main:AGENTS.md` for it. The line at `docs/specs/s00.3-seat-records.md:131` says that Pass 2.5 checks for at most two rounds, so say what #109's Pass 2.5 has to be told.
- Install and `pnpm verify` on both Nodes, with `git status` clean and `KEEL_DATA_DIR` empty afterwards, and CI at the head from `gh api repos/BeniCheni/keel/commits/c671f76ecc3f7c40671a73fb03d02111392d6865/check-runs`.
- Authorship: `git log --format='%h %an <%ae>' origin/main..c671f76` should show one commit by Claude. Codex gave it its cold read at Pass 1.
- Prior findings: check that F1, F2 and F3 are closed in the body as it stands, and that every claim in the body is true at the head. Rate anything that the re-read left open from your own evidence.
- Your own findings: number them after the last one on the PR, split "Against the spec" first and "Against the standards" second, each with a severity, a path and line, a command that reproduces it, the smallest change, and whether you would hold the merge for it or carry it.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #114: set N=114, change the PR number in both GraphQL queries, use the head above, and drop REC, the brief-pass loop and the squash heredoc. Cover the PR, its comments, its body versions, both briefs, your draft comment and your squash message. You may read that one list file only through this script, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Evaluate the merge gate in `AGENTS.md`. Shadow mode is on and the PR touches a sensitive path, so Beni merges. Record "would merge" or "would escalate", and never merge.
Write the full executive brief from `executive-brief.md` in chat, with each question for Beni answerable in one word. Its handoff block, one fenced block ready to paste, holds: `gh pr ready 114` first, because the PR is a draft; the squash merge pinned with `--match-head-commit c671f76ecc3f7c40671a73fb03d02111392d6865`, with its own short subject and message for a reader of `git log`; both trailers spelled out as literal text, `Co-authored-by: Claude <noreply@anthropic.com>` and `Co-authored-by: Codex <noreply@openai.com>`; and the checks after the merge, that `origin/main` is the squash commit that GitHub recorded, that its tree is the reviewed tree above, and that `verify` is green. Tell Beni to use the command and not the button on the web page, because on #96 the squash took the PR body as its message and lost the Codex trailer.
Deliverable on GitHub: exactly one short PR comment on #114, headed "# Executive brief: PR #114, Pass 2.5, <date> America/New_York", with the decision line, the findings table and the As run list from `pr-comment.md`, the Retro, and one fenced `json` seat record last (pass "2.5", valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Run `TZ=America/New_York date` before you write any date, and confirm that `verify` is green at the head just before you post.
Limits: no push, no label change, no edit of #114, its body or any issue, no `gh pr ready`, no approval and no merge. Never open the user's data folder, keel's app-data folder on this machine, or anything from private sources. Then stop, with the comment URL, the verdict, each open finding and the handoff block in chat for Beni.
````
