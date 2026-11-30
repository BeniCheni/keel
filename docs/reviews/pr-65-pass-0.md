# Pass 0 brief: PR #65 (Claude builds, Codex cold-reads, at most two rounds)

*Records copy, 2026-11-30: this file was pushed in #65's records PR from the PM's local branch. In it, home paths are written with `~` and the list of private sources a seat must keep out is shortened to "private sources"; the prompts were otherwise delivered as quoted.*

Written by the PM on 2026-11-29 (America/New_York), from a fresh read of the PR at `276c708807ce6d5652c061ad6084c086fffa1e92`. This brief lives on the local branch `docs/pr-65-records` in the PM's clone, not on the PR branch, and is not pushed. When it was written, PR #65 had no comment (`gh api repos/BeniCheni/keel/issues/65 --jq .comments` printed `0`).

This PM session wrote the PR's one commit and this brief. It takes no review pass on this PR.

## Seat for Pass 1

Codex, because a Claude session wrote the PR. `AGENTS.md` on `main` pins GPT-6.2 Sol, at Extra High here because `AGENTS.md`, `.claude/skills/**` and `.agents/skills/**` are sensitive paths (the Pass 2 adjudicator row, which also holds Pass 1 on Claude-authored PRs). It has no fallback, and a prompt cannot loosen the pin. If the seat is not running GPT-6.2 Sol at Extra High, it stops after reading `AGENTS.md` and asks Beni in one word. This PR moves Codex's sensitive-path Pass 1 to GPT-6.2 Astra Extra High, but it is reviewed under the `AGENTS.md` on `main` until it merges, as PR #56 was.

**Findings only.** `AGENTS.md` lets a prompt narrow its rules, and this brief does: on this PR, Pass 1 and Pass 2 commit no fixes, as Beni's ruling 2 below sets for every Claude-built PR. Report each finding with the command that shows it. The PM routes each finding that needs a change to this session, which commits the fix, and Codex's Pass 2 gives that fix its cold read.

## Seat for Pass 2

Codex, under the same pin, findings only, covering every Claude-authored commit after Pass 1. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session, not the PM, on Fable 5.2 High with fallback Opus 5.5 High; it gives the cold read of any Codex-authored commit. Beni merges.

## Scope

- Spec: none. The change carries out Beni's rulings below. Design brief: none.
- Sensitive paths touched: `AGENTS.md`, `.agents/skills/keel-pr-review/SKILL.md`, and four files under `.claude/skills/keel-pr-review/` (`SKILL.md`, `pass-0-brief.md`, `pass-1.5-brief.md`, `pr-comment.md`). `README.md` and `CHANGELOG.md` are not sensitive paths (`git diff --name-only origin/main...HEAD`).
- Release: no. No version or lockfile change, and the README changes only under "How it is built".
- New dependencies: none. `git diff --exit-code --stat origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml` exits 0.
- Bootstrap path: no. Install and `verify` apply. Mutations are N/A: no code, test or fixture changes. Pass M is N/A: no engine or golden fixture. Demo mode is N/A while the README has no demo step (`grep -c -i demo README.md` prints `0`), the known gap of idea 50.
- Diff: 8 files, 57 insertions, 46 deletions (`git diff --shortstat origin/main...HEAD`).
- Base: the merge base is `2de0eab`, the PR #63 squash (`git merge-base origin/main HEAD`). `origin/main` has since moved to `4f38c7e`, the PR #64 squash, which touched only `docs/README.md`, `docs/reviews/pr-64-pass-0.md` and `docs/v0.1.0-ideas.md` (`git diff --name-only HEAD...origin/main`), and `git merge-tree --write-tree origin/main HEAD` succeeds.
- CI: at `276c708`, the four `cell` jobs, `swift` and the aggregate `verify` check were SUCCESS at 13:44 EST (`gh pr checks 65 --repo BeniCheni/keel`). Read CI from GitHub at your head.

## Rulings every seat carries

All came from Beni on 2026-11-29, in the PM's session, which no seat can open. The PM quotes each question and the answer chosen, and the option's text. Times are when the answer arrived, in EST. If a verdict turns on one, ask Beni in one word.

1. **"Adopt them (Recommended)"**, at 11:48:40, to "Should keel adopt the budget rules (Claude builds slices: Fable 5.2 high when sensitive, Opus 5.5 otherwise; Opus 5.5 xhigh pre-read; Codex Pass 1 Astra xhigh sensitive, Sol high otherwise; Codex Pass 2 Sol high with Pass M; Pass 2.5 a fresh Claude on a different model from the builder; two fix rounds; wait for reset; the Fable guard)?". The option read: "keel's AGENTS.md seats, workflow table and review skill change to match. On a Codex build, keel's Claude seats stay as they are, and Codex builds on Sol high."
2. **"Report-only (Recommended)"**, at 11:48:40, to "On a Claude-built keel PR, should Codex's review seats report findings only, with the Claude builder committing every fix?". The option read: "Like kickoff. Codex spends only on reading, every commit is Claude's, and Codex's Pass 2 cold-reads the fixes."
3. **"Batch and pin (Recommended)"**, at 11:48:40, to "How should keel's records PRs change (4 of 10 merges since 22 Nov were merge-line-only PRs)?". The option read: "A merge line rides in the next records PR, never in a PR of its own. Records and fast-track cold reads get a pin: Codex Sol high, or Sonnet 5.5 high when Codex wrote them. This closes idea 96."
4. **"Neither: drop the rows (Recommended)"**, at 11:48:40, to whether keel keeps the Cursor rows (Grok 4.7 Medium and Extra High). The PM paraphrases this question because it named the owner's own accounts. The option read: "Remove keel's Cursor rows and the Cursor seats paragraph. Two vendors, as in elenchus. Ideas 94 and 95 become moot."
5. **"Extra High (Recommended)"**, at 11:49:49, to "What effort should Opus 5.5 build at on a keel slice that touches no sensitive path?". The option read: "Matches your kickoff Tier 2 ruling (Opus 5.5 Extra). One rule for Opus builds across repos."
6. **"Confirm all (Recommended)"**, at 11:49:49, to "Do you confirm both lists of rulings above (kickoff's five and keel's seven, plus the shared rules), so I can write both branches?". The PM restates keel's list here from its own record of it, not word for word:
   1. Claude builds slices: Fable 5.2 High on sensitive paths, Opus 5.5 Extra High otherwise. Codex builds only on Beni's word, on GPT-6.2 Sol High.
   2. On a Claude build: an Opus 5.5 Extra High pre-read on sensitive slices; Pass 1 by Codex, GPT-6.2 Astra Extra High on sensitive paths and Sol High otherwise, report-only; Pass 2 by Codex on Sol High, report-only, with Pass M and the cold read of every fix; Pass 2.5 by a fresh Claude session on a model other than the builder's, Opus 5.5 Extra High after a Fable build and Fable 5.2 High after an Opus build.
   3. On a Codex build, keel's Claude seats stay as they are.
   4. A merge line rides in the next records PR. The records and fast-track cold read is pinned to Codex Sol High, or Sonnet 5.5 High when Codex wrote the PR.
   5. The Cursor rows and the Cursor seats paragraph go. Beni runs the merge and tag commands.
   6. At most two rounds, covering rework, Pass 2.5 re-runs and records re-reads.
   7. Model pins are re-dated 2026-11-29.
   The shared rules: a seat stopped by a usage limit waits for the reset and resumes on the same model; a Fable cold review in any of the three repos outranks a Fable build, the PM checks the share in `/status` first, and Beni may start a build on Opus 5.5 Extra High instead; no prices or plan names in public files.
7. **"Open both"**, at 12:08:03, in chat: open this PR and Kickoff's.

The same morning's rulings for elenchus, which these follow, are in BeniCheni/elenchus#11 (`AGENTS.md`).

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `276c708` docs(agents): Claude builds, Codex cold-reads, at most two rounds | Claude | Codex, Pass 1 |

Every fix after Pass 1 is a Claude commit and gets its cold read from Codex at Pass 2. Under this brief's narrowing, Codex commits nothing on this PR.

## Fast-track

Not allowed: `AGENTS.md`, `.claude/skills/**` and `.agents/skills/**` are sensitive paths.

## What to check, beyond the skill's standing checks

Each is a question, not a finding.

1. **Every ruling, and only those.** Does each change trace to a ruling above? Does the diff change a pin, effort, fallback, pass or gate clause that no ruling covers? In particular, the PM:
   - dropped the Codex Builder's Extra High for design-heavy or sensitive slices, and the Pass 2 adjudicator's Extra High on sensitive paths, reading ruling 1's "Sol high" as covering both;
   - made Pass 2.5 findings-only on every PR, reading ruling 2's "every commit is Claude's" as covering it;
   - gave the Builder, the pre-read, the records seat, Codex's Pass 1 and Pass 2.5 on a Claude build no fallback.
   Are those readings sound?
2. **Independence on a Claude-built PR.** Walk one through every pass, with rework after Pass 1, after Pass 2 and after Pass 2.5. Do it on a sensitive slice, a non-sensitive slice, and a sensitive slice started on Opus under the Fable share. Does every commit get a cold read from a vendor that did not write it? Does Pass 2.5 ever run on the builder's model? Is any PR left with no eligible seat?
3. **Independence on a Codex-built PR.** The same walk. Did anything change for it beyond the round limit and the dropped Cursor seat?
4. **Rounds.** Does "at most two rounds of rework after Pass 1" agree with the skill's section 5, its Pass 2.5 bullet in section 7 and the Pass 1.5 template? What counts as a round when Pass 2.5 sends rework back?
5. **Records and fast-track.** Does any live text still expect a PR that only fills a merge line? Does the records seat's rule ("a fresh Claude session when Codex wrote any of the PR's commits") cover a records PR that records a Codex-built PR?
6. **Cursor.** Does any live instruction outside `docs/reviews/**` and `docs/specs/**` still give Cursor a seat? Hard rule 10 still names Cursor's commit address, which `tools/tripwire/vendors.txt` lists. Is leaving it right?
7. **The Fable share.** Who checks `/status`, and when? What does a Fable seat do while a Fable cold review in another repo waits? Can a keel seat even tell?
8. **Pins and dates.** Is "as of 2026-11-29, when Beni ruled on each" true of the Claude pins on a Codex build, which ruling 1 kept rather than re-ruled?
9. **The pointer copy, the README and the changelog line.** Do they agree with `AGENTS.md`? Is the changelog line accurate and in the right section of Unreleased?
10. **This PR's own review.** It runs under the `AGENTS.md` on `main`, narrowed to findings only. Does that narrowing create a disagreement with any pass?

Out of scope: `docs/v0.1.0-ideas.md`. The PM marks ideas 94 to 96 there once this merges, and idea 102 is not addressed here. Also out of scope: Kickoff's and elenchus's seats. List such findings in your comment, and the PM carries them.

## Sealed appendix: to verify independently

Do your own read before opening this. Everything here is a claim, not a fact. Re-derive each one; report any that do not reproduce.

### Claims, from the PR body at `276c708`

| # | Claim | Command given |
| --- | --- | --- |
| 1 | Eight files change: `AGENTS.md`, `CHANGELOG.md`, `README.md`, and five skill files | `git diff --name-only origin/main...HEAD` |
| 2 | 8 files, 57 insertions, 46 deletions | `git diff --shortstat origin/main...HEAD` |
| 3 | One commit, Claude's | `git log --format='%an' origin/main..HEAD \| sort \| uniq -c` |
| 4 | Six sensitive paths | `git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers apps \| wc -l` |
| 5 | Cursor's seats are gone from the live rules | `git grep -n -i -E 'Cursor seats\|Grok 4\.7\|Merge logistics\|Cursor Pass 2\|Cursor on Beni' HEAD -- AGENTS.md README.md .claude .agents` prints nothing and exits 1 |
| 6 | The two new seats rows | `git grep -c -E '^[\|] (Pre-read\|Records and fast-track cold read) [\|]' HEAD -- AGENTS.md` prints `2` |
| 7 | The old pin dates are gone, and the new one is there | `git grep -n -E '2026-10-29\|2026-11-07\|2026-11-11' HEAD -- AGENTS.md` exits 1; `git grep -c 'Model pins are as of 2026-11-29' HEAD -- AGENTS.md` prints `1` |
| 8 | No dependency or workspace file changes | `git diff --exit-code --stat origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml` |
| 9 | Tables are well formed: `AGENTS.md` 3 tables, 22 rows, 0 bad; `pr-comment.md` 6, 13, 0; each brief template 2, 4, 0 | a cell-count check of each table row against its header row; the PR body describes it |
| 10 | The comment template ends with the seat record | `tail -n 3 .claude/skills/keel-pr-review/pr-comment.md` |
| 11 | Copy lint passes | `node tools/verify/one.mjs copy` |
| 12 | `pnpm verify` is green on Node 24.15.0: 12 of 12 steps; core 178, plugin 212, tooling 191 tests | `pnpm install --frozen-lockfile && pnpm verify`, with `KEEL_DATA_DIR` set to an empty `mktemp -d` |

### PM runs at `276c708`

In the PM's clone, on the branch at `276c708` on a merge base of `2de0eab`, with a fresh `mktemp -d` as `KEEL_DATA_DIR`, `pnpm install --frozen-lockfile` and `pnpm verify` exited 0 on Node v24.15.0 at 11:59 EST, outside the app's command sandbox, with 12 of 12 steps. Node 26 was not run locally; CI's two Node 26 cells passed at `276c708`. Afterwards `git status --porcelain` printed nothing. `node tools/tripwire/cli.mjs .` exited 0 and printed nothing, and `node tools/verify/one.mjs copy` exited 0, at 12:09 EST. Under Beni's ruling "Cut to pointers" on PR #48, the per-class counts, the body scan and the private-list check are the reviewer's.

### PM leads

- The question for ruling 3 counted 4 of 10 merges since 22 Nov as merge-line-only. Counted from midnight, `TZ=America/New_York git log --since='2026-11-22 00:00' --first-parent --format=%s origin/main` gives 11 merges at `4f38c7e`, 4 of them merge-line-only (`... | grep -c 'merge line'`), so 10 before PR #64. A bare `--since=2026-11-22` starts at the current time of day on that date, so its count changes with when it runs.
- Ruling 1's question said "Pass 2.5 a fresh Claude on a different model from the builder". The pairs in the seats table (Opus 5.5 Extra High after a Fable build, Fable 5.2 High after an Opus build) come from the PM's list under ruling 6.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-11-29 at about 14:00 EST, one line per paragraph. This copy is the archive.

````text
You are the Pass 1 seat for keel PR #65 (Claude builds, Codex cold-reads, at most two rounds), running as a fresh Codex session on GPT-6.2 Sol at Extra High. If you are not that seat, or you wrote or reviewed any part of #65, stop and say so.
Your brief is the Pass 0 brief: git -C ~/code/keel-seats show docs/pr-65-records:docs/reviews/pr-65-pass-0.md. That branch is local to the PM's clone and not pushed. Read the brief there, open nothing else in that folder, and leave it alone. The brief wins over anything pasted here. Read its sealed appendix only after your own read.
Where to work. Make a fresh clone and name it, with an end date, in your first message: git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr65-pass1, then git fetch origin pull/65/head:pr65 and git switch pr65, and confirm the full SHA is 276c708807ce6d5652c061ad6084c086fffa1e92. If it has moved, say so and read the new commits. Run TZ=America/New_York date before you write any date.
Method. This PR is reviewed under the rules on main until it merges, so follow the review skill as it is on main (git show origin/main:.claude/skills/keel-pr-review/SKILL.md, with its templates), not the PR's copy. Codex's pointer to it is .agents/skills/keel-pr-review/SKILL.md. Run setup step 3's guard in every shell invocation, so that KEEL_DATA_DIR is always an empty temp folder, and never open the user's data folder.
Findings only. The brief narrows main's rules as AGENTS.md allows: you commit and push nothing on #65. Report each finding with the command that shows it and the smallest change that addresses it, and the PM routes it to the builder.
Deliverable: one PR comment in pr-comment.md's shape, ending with its seat record, then stop. Every figure carries the command that reproduces it, run in your session. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, merge, approval or review beyond your one comment. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name.
````

## Reply to the Pass 1 seat's question, as delivered

At about 3:24 PM EST the Pass 1 seat paused to ask how to run the owner's private-list check,
since this brief names the check but gives no command. The PM pointed it at the scan already in
the records rather than writing a new one, and limited the exception as PR #13's Pass 2 did
(`docs/reviews/pr-13-pass-1.5.md:99`). Beni passed this on.

````text
Reply from keel's PM for PR #65, Pass 1, at 3:24 PM EST on Sun 29 Nov 2026. The invocation is already in the repo: the script private-scan-46.sh in docs/reviews/pr-46-pass-2.5.md on origin/main (git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'). It takes the list from KEEL_PRIVATE_LIST or its default, checks that the file is readable and not empty, and exits 2 on any failed fetch or scan, 1 on hits, 0 when clean.
Adapt it for #65. Set N=65, and change the PR number written into both GraphQL queries. Check the head against 276c708807ce6d5652c061ad6084c086fffa1e92. Drop REC, the brief-pass loop and the squash heredoc, because nothing is merged and the records are not pushed. Add the Pass 0 brief (git -C ~/code/keel-seats show docs/pr-65-records:docs/reviews/pr-65-pass-0.md) and your own draft comment before you post it. #65 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan.
The exception: you may read that one file, only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. Everything else stays barred, the user's data folder and the rest of that folder included, and the KEEL_DATA_DIR guard stays in every shell.
In your comment, call it the owner's private-list check, give the count per source and the exit code, and note the exception in your seat record. If the file is unreadable, report the check as not run, with its exit 2, and carry on: Beni runs it before merging.
````
