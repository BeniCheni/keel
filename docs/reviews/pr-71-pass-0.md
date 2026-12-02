# Pass 0 brief: PR #71 (the review's shape: spec-first findings, the change drawn, merge danger, Retro sorting)

*Records copy, 2026-12-01: pushed in #71's records PR from the PM's receipts folder, unchanged.*

Written by the PM on 2026-12-01 (America/New_York), from a fresh read of the PR at
`da2452f7c93b2284b9b082d8c2ab0463f135038a`. It is kept in the PM's receipts folder until #71's
records PR, which saves it as `docs/reviews/pr-71-pass-0.md`. When it was written, PR #71 had no
comment (`gh pr view 71 --repo BeniCheni/keel --json comments --jq '.comments|length'` printed `0`).

The PM ran the planning interview and wrote the build prompt. A fresh Claude Code session on Fable
5.2 High, not the PM's, built the PR. The PM takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session (Claude built this PR), GPT-6.2 Astra Extra High, the sensitive-path pin in
`AGENTS.md` (Seats), no fallback. Findings only, one PR comment, recorded as pass `"1"`.

## Seat for Pass 2

Codex, a second fresh session, GPT-6.2 Sol High, no fallback. It adjudicates Pass 1 and gives the
cold read of every Claude commit after Pass 1. Pass M is N/A: no engine or golden fixture changes.

Pass 2.5: a fresh Claude session on Opus 5.5 Extra High, since the build ran on Fable 5.2
(`AGENTS.md`, Seats).

## Scope

- Spec: none. The PR carries out Beni's seven rulings below. Design brief: none.
- Builder: Claude Code, Fable 5.2 High, as the Fable guard allowed (ruling 4).
- Sensitive paths touched: `AGENTS.md`, `.claude/skills/keel-pr-review/SKILL.md`,
  `.claude/skills/keel-pr-review/executive-brief.md`, `.claude/skills/keel-pr-review/pr-comment.md`.
  `GLOSSARY.md` and `CHANGELOG.md` are the other two paths (`git diff --name-only
  origin/main...da2452f`).
- Release: no. New dependencies: none. Fast-track: barred, since sensitive paths change.
- Bootstrap path: no. `verify` applies. Mutations, Pass M and the UI matrix are N/A: no code, test,
  engine, fixture or UI change.
- Diff: 6 files, 63 insertions, 27 deletions (`git diff --shortstat origin/main...da2452f`).
- Base: `69bf6a0`, the PR #70 squash, still `origin/main` (`git merge-base origin/main da2452f`).
- CI: six of six checks green at `da2452f` (`gh pr checks 71 --repo BeniCheni/keel`). Read CI
  from GitHub at your head.
- **Which rules this review runs under.** The rules and templates on `main`. This PR's new shapes
  take effect only once it merges. In your comment, name the findings column "Smallest change",
  as `SKILL.md` section 5 on `main` already asks.

## Rulings every seat carries

All came from Beni on 2026-12-01, in the PM's session, which no seat can open. Times are EST. If a
verdict turns on one, ask Beni in one word.

1. "keel now, kickoff after #411 (Recommended)", 10:07:14: keel's round 2 PR goes first;
   kickoff's waits for BeniCheni/kickoff#411.
2. "R65.10's P25-1 and P25-2 (Recommended)" and "Glossary label case fix (Recommended)",
   10:07:14: what else rides in this PR. P25-1 and P25-2 are in `docs/reviews/pr-65-pass-2.5.md`,
   lines 26 and 27.
3. "Two groups, spec first (Recommended)", 10:07:14. The option read: findings split into
   "Against the spec" (missing or partial, scope creep, built wrong, each quoting the spec or
   build-prompt line) and "Against the standards", spec group first, neither ranked against the
   other; the brief's findings section follows the same split.
4. "No, build on Fable 5.2", 10:07:14: no Fable cold review was waiting in keel, Kickoff or
   elenchus.
5. "Yes, all three", 10:44:55, in chat, accepting three calls the PM put in prose. This one: the
   `## Docs` bullet reads "`GLOSSARY.md` defines keel's words; use them as defined there. Where it
   disagrees with this file, this file wins."
6. Same answer: "The change, drawn" and "Merge danger" go right after "What ships" in the executive
   brief. Merge danger gives the door call (one-way or two-way) and the blast radius; keel's one-way
   doors are schemas, golden fixtures and tags.
7. Same answer: each Retro lesson is marked *check* or *standard*. A mechanical lesson becomes a
   check (a test, lint rule or workflow step); a judgement lesson becomes written text; when in
   doubt, it becomes a check.

## Authorship record

From `git log --format='%h %an' origin/main..da2452f`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `430dea0` docs(glossary): recase the elenchus link labels to their entry headings | Claude | Codex, Pass 1 |
| `d01e055` docs(agents): a glossary pointer, and a round before Pass 2.5 has no re-run (P25-1) | Claude | Codex, Pass 1 |
| `9840ea2` docs(review): findings split spec-first, the change drawn, merge danger, Retro sorting (P25-2) | Claude | Codex, Pass 1 |
| `a189973` docs(review): a spec a review seat can quote, and a place for the Retro mark | Claude | Codex, Pass 1 |
| `da2452f` docs(changelog): one Changed line for the review shape and the two owed fixes | Claude | Codex, Pass 1 |

`a189973` is the builder's own tightening before review. `da2452f` is PM-routed rework from before
any review pass: the build prompt barred `CHANGELOG.md`, but keel logs every change to `AGENTS.md`
and the review skill under `[Unreleased]` → Changed (see the lines for #46, #56 and #65). That was
the PM's error. Neither commit counts as a round, because rounds count after Pass 1 (`AGENTS.md`,
Rounds).

## Fast-track

Not allowed: the PR touches sensitive paths.

## What to check, beyond the skill's standing checks

1. **The rulings hold.** Does each of rulings 1 to 7 hold in the diff, worded as ruled where a
   ruling gives words (5)? The PR body lists 13 judgement calls the rulings left open. For each,
   does it add a rule, narrow or widen a ruling, or contradict `AGENTS.md` or the skill?
2. **The spec-first split works on every kind of PR keel reviews.** Walk it through a slice PR with
   a spec in `docs/specs/`, a spec PR (the plan challenge), a PR with no spec like this one, a
   records PR and a fast-track PR. Does every finding have exactly one group? Can a seat on a PR
   with no spec quote a line, given that build prompts are not tracked? Does anything on `main`
   still rely on one findings table or on the old "Fix" column: `SKILL.md`, `pass-1.5-brief.md`,
   the Workflow table, the Records PRs paragraph, or `.agents/skills/keel-pr-review/SKILL.md`?
   Does a seat record numbered across both groups still validate against elenchus
   `schema/seat-record-1.1.json` at `fcf7e74`?
3. **P25-1.** With the new Rounds sentence, is a batch of fixes after Pass 1 and before Pass 2.5's
   first run plainly a round? Is there any reading under which such rework escapes the cap of two?
   Is P25-2 fixed everywhere a review seat could still be asked for a fix commit or a post-fix SHA?
4. **Merge danger.** Does "schemas, golden fixtures and tags" as keel's one-way doors fit
   `AGENTS.md` (Sensitive paths, Releases, hard rule 1), or does it leave out a door a reader of
   the brief would need named? Does the section fit Pass 2.5's job without adding a gate clause?
5. **The Retro rule.** Do section 10 and the template say the same thing? Does "The mark says what
   the lesson becomes when it is taken up; it does not take it up" agree with section 10's route
   for skill changes (Beni rules them in, or the PM appends them to the ideas note)?
6. **The glossary.** Does it change in letter case only? Is every elenchus link label, read across
   line wraps, an exact entry heading at `fcf7e74`?
7. **The CHANGELOG line.** Does every clause in it bear out against the diff, and is it in the
   list's voice and place?
8. **Privacy.** Under Beni's ruling "Cut to pointers" on PR #48, run and report the per-class
   tripwire counts, the scan of the PR body with a planted check-digit-valid control, and the
   owner's private-list check, counts only. That check is the scan recorded as `private-scan-42.sh`
   in `docs/reviews/pr-42-pass-0.md`, adapted with `N=71`, over the diff, every commit message, the
   PR title and body, and your own proposed comment.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one at your head; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | Six paths change, four of them sensitive | `git diff --name-only origin/main...HEAD`, and again with `-- AGENTS.md CLAUDE.md .claude .agents packages schemas tools fixtures docs/providers .github apps` |
| 2 | Every commit is Claude's | `git log --format='%an <%ae> / %cn <%ce>' origin/main..HEAD \| sort \| uniq -c` |
| 3 | At `origin/main`, 21 elenchus links (16 distinct labels) differ in case from their headings; at the head, none | The label probe in the PR body |
| 4 | The glossary changes in letter case only, with no line over 100 columns | Lower-case both versions and `cmp`; `awk 'length > 100'` |
| 5 | The Docs bullet is worded as ruled and is the last bullet of `## Docs` | `git grep -c -F` on the ruled text; `tail -n 1 AGENTS.md` |
| 6 | P25-1: the old Rounds wording is gone and the new one is present | `git grep -n -o -F 'with its cold read and the Pass 2.5 re-run at its head' HEAD -- AGENTS.md` prints nothing |
| 7 | P25-2: no "post-fix SHA" and no Fix column; "Smallest change" heads both findings tables | `git grep -n -E 'post-fix SHA\|Fix \(commit SHA' HEAD -- .claude/skills/keel-pr-review/pr-comment.md` |
| 8 | `SKILL.md` changes in section 10 only; `AGENTS.md` in two lines only | `git diff --numstat origin/main...HEAD -- <path>` |
| 9 | The template's seat-record block is unchanged | `cmp` of the last five lines at `origin/main` and at the head |
| 10 | A seat record numbered across both groups validates; one with a `group` field fails | ajv 8.20.0 against `schema/seat-record-1.1.json` at `fcf7e74` |
| 11 | Every table row has its header's cell count | The table checker in the PR body |
| 12 | `pnpm verify` is green at every commit, with an empty data folder that stays empty | `pnpm verify` with `KEEL_DATA_DIR` set to a new empty `mktemp -d` |
| 13 | `verify` is green on GitHub at every commit | `gh run list --repo BeniCheni/keel --branch docs/review-shape --json databaseId,headSha,conclusion` |
| 14 | The private-list check finds 0 matching lines in every source | `private-scan-42.sh`, adapted with `N=71` |
