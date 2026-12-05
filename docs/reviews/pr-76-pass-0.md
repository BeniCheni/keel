# Pass 0 brief: PR #76 (the Pass 0 brief as the only channel, and F18's CHANGELOG sentence)

*Copied from the PM's receipt for this records PR. The receipt's SHA-256 is `ba749fae40878ad4d5b85ca5083cd629cce6a56979ca493073cc8fe0b141624f`, taken before this note was added. Nothing else changed.*

Written by the PM on 2026-12-04 (America/New_York), from a fresh read of the PR at
`a4fd9ead831c232e32e7df12d50dfdedfc3d329c` (tree `d3a14bce6178eccabaccba31151fcdd6378d38fb`). It is
kept in the PM's receipts folder until #76's records PR, which saves it as
`docs/reviews/pr-76-pass-0.md`. When it was written, PR #76 had no comment
(`gh pr view 76 --repo BeniCheni/keel --json comments --jq '.comments|length'` printed `0`).

The PM wrote the build brief. A Claude Code session that is not the PM's built the PR on Fable 5.2
High. The PM takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session (Claude built this PR), GPT-6.2 Astra Extra High, the sensitive-path pin in
`AGENTS.md` (Seats), no fallback. Findings only, one PR comment, recorded as pass `"1"`.

## Seat for Pass 2

Codex, a second fresh session, GPT-6.2 Sol High, no fallback. It adjudicates Pass 1 and gives the
cold read of every Claude commit after Pass 1. Pass M is N/A: no engine or golden fixture changes.

Pass 2.5: a fresh Claude session on Opus 5.5 Extra High, since the build ran on Fable 5.2
(`AGENTS.md`, Seats).

## Scope

- Spec: none. The PR carries out Beni's rulings 9 and 11 on PR #71, quoted below. Design brief: none.
- Requirement lines:
  - Ruling 9, `docs/reviews/pr-71-pass-1.5.md` on `main`: "Contest, keep Scope (Recommended)",
    2026-12-01, 18:42:58 EST: "The PM adds an ideas row to reword `AGENTS.md:33` as "the Pass 0
    brief is their only channel" in a later docs PR."
  - Ruling 11, same file: "Yes, same docs PR (Recommended)": "F18 rides in the later docs PR that
    rewords `AGENTS.md:33` under ruling 9. One ideas row covers both."
  - F18's smallest change, `docs/reviews/pr-71-pass-2.5.md:33`: "Append one sentence to
    `CHANGELOG.md:25` naming those additions, in the docs PR that rewords `AGENTS.md:33` under
    ruling 9 (question 2)."
  - The build brief, not tracked: "reword `AGENTS.md:33` so it says "the Pass 0 brief is their only
    channel" (read the line in context first and keep the edit to that sentence); add F18's
    sentence to the CHANGELOG, per Beni's ruling 11".
- Builder: Claude Code, Fable 5.2 High, by Beni's ruling of 2026-12-04 below. No Opus start, so the
  pre-read applied and Pass 2.5 runs on Opus 5.5 Extra High.
- Sensitive paths touched: `AGENTS.md`. `CHANGELOG.md` is the other path (`git diff --name-only
  origin/main...a4fd9ea`).
- Release: no. New dependencies: none. Fast-track: barred, since a sensitive path changes.
- Bootstrap path: no. `verify` applies. Mutations, Pass M and the UI matrix are N/A: no code, test,
  engine, fixture or UI change.
- Diff: 2 files, 2 insertions, 2 deletions (`git diff --shortstat origin/main...a4fd9ea`).
- Base: `3848ff3`, the PR #74 squash, still `origin/main` (`git merge-base origin/main a4fd9ea`).
- CI at `a4fd9ea` when written: the four `cell` check-runs succeeded and `swift` was still in
  progress (`gh api repos/BeniCheni/keel/commits/a4fd9ead831c232e32e7df12d50dfdedfc3d329c/check-runs`).
  Read CI from GitHub at your head.
- **Which rules this review runs under.** The rules and templates on `main`, which already carry
  PR #71's review shape.

## Rulings every seat carries

From Beni on 2026-12-04, on the PM's card, which no seat can open. Times are EST. If a verdict turns
on one, ask Beni in one word.

1. "Fable 5.2 High (Recommended)", 8:09:18 PM: the builder seat for this sensitive-path PR.
2. "None waiting", 8:09:18 PM: no Fable cold review was waiting in keel, Kickoff or elenchus.

Rulings 9 and 11 on PR #71 are quoted under Requirement lines.

## Authorship record

From `git log --format='%h %an' origin/main..a4fd9ea`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `12b163a` docs(agents): the Pass 0 brief is the PM's only channel to Pass 1 | Claude | Codex, Pass 1 |
| `a4fd9ea` docs(changelog): the new sentence names some of #71's rework rules, not all | Claude | Codex, Pass 1 |

Both commits come before any review pass, so neither counts as a round (`AGENTS.md`, Rounds).

## Fast-track

Not allowed: the PR touches a sensitive path.

## What to check, beyond the skill's standing checks

1. **Ruling 9 holds.** Is `AGENTS.md:33` worded as ruled, and is it the only sentence of
   `AGENTS.md` that changes? With the sealed appendix no longer named as the channel, does any
   other line of `AGENTS.md`, the review skill (both copies, `.claude/` and `.agents/`) or the
   templates still name the appendix as the only channel, or now read narrower than line 33? Look
   in particular at `AGENTS.md:46` ("Memory is a channel between seats that the sealed appendix
   does not cover"), which the build left unchanged on purpose. Is that a finding, and in which
   group?
2. **F18's sentence.** Does each clause of the new `CHANGELOG.md:25` text bear out against what
   PR #71's rounds added to the templates at `b4211fa` and keeps at `main`? Does it name what F18
   asked for, and does "among them" fit F18's "naming those additions"?
3. **The second sentence.** The builder added one more sentence to `CHANGELOG.md:25`, recording
   the `AGENTS.md:33` change with the tag "(R71.9)". The build brief asked for F18's sentence only.
   Is the second sentence scope creep against the requirement lines, or what keel's practice of
   logging each `AGENTS.md` change under `[Unreleased]` → Changed requires? Is "R71.9" how keel
   cites a ruling elsewhere in `CHANGELOG.md`?
4. **Place and voice.** Do both sentences belong at the end of line 25, the entry dated by Beni's
   rulings of 2026-12-01, rather than in an entry of their own? Do they match the list's voice?
5. **The ideas row.** Rulings 9 and 11 say the PM adds one ideas row. No row on `main` names #71
   (`grep -c -F '#71' docs/v0.1.0-ideas.md`). Does the PR's doing the work without the row leave
   anything a reader of `docs/v0.1.0-ideas.md` needs? Idea 74 (`docs/v0.1.0-ideas.md:70`) still
   describes the old sentence: is it now stale?
6. **Privacy.** Under Beni's ruling "Cut to pointers" on PR #48, run and report the per-class
   tripwire counts, the scan of the PR body with a planted check-digit-valid control, and the
   owner's private-list check, counts only. That check is the scan recorded as `private-scan-42.sh`
   in `docs/reviews/pr-42-pass-0.md`, adapted with `N=76`, over the diff, every commit message, the
   PR title and body, and your own proposed comment.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one at your head; report any that do not reproduce. The
commands are in the PR body's Claims table.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | The base is `main` at `3848ff3` | `git ls-remote origin refs/heads/main`; `git merge-base origin/main HEAD` |
| 2 | Two commits, both Claude's | `git log --format='%h %an' origin/main..HEAD` |
| 3 | Two paths change, one line each, lines 33 and 25 | `git diff --numstat origin/main...HEAD`; `git diff -U0 origin/main...HEAD \| grep -E '^@@'` |
| 4 | The `AGENTS.md` edit removes four words and adds none | `git diff --word-diff=porcelain origin/main...HEAD -- AGENTS.md` |
| 5 | The `CHANGELOG.md` edit only adds text | the same on `CHANGELOG.md` |
| 6 | Each rule the new sentence names is in the templates at the head, and none was there at `da2452f` | the `grep -c -F -e` and `git grep` probes in the PR body, claims 9 and 10 |
| 7 | The review skill has not changed since #71's squash | `git log --oneline 8f3174e..HEAD -- .claude/skills \| wc -l` |
| 8 | `pnpm verify` is green, 12 of 12 steps, with an empty data folder that stays empty | `pnpm verify` with `KEEL_DATA_DIR` set by `SKILL.md` section 0 step 3 |
| 9 | `verify` succeeded on GitHub at `12b163a` | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |
| 10 | No whitespace errors | `git diff --check origin/main...HEAD` |
