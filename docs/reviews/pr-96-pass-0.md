# Pass 0 brief: PR #96 (record PR #93's third round in `AGENTS.md`)

Written by the PM on 2026-12-16 (America/New_York), from a fresh read of the PR at `d47e4b1e6ff89d8e10164a7c206f6bd7239b0552`. Kept in `~/code/keel-receipts/agents-pr93-exception/` until its records PR, which lands it as `docs/reviews/pr-96-pass-0.md`.

## Seat for Pass 1

Codex, a fresh session, GPT-6.3 Astra Extra High: the Pass 1 reviewer row's pin for a sensitive-path PR that Claude built (`AGENTS.md:22`). No fallback.

## Seat for Pass 2

Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High (`AGENTS.md:23`). No fallback.

## Scope

- Spec: none. Design brief: none. This PR changes review policy only.
- Requirement lines. These are Beni's rulings of 2026-12-16, quoted word for word. No tracked file holds them; ruling 11 in #93's body holds the first.
  1. The PM asked: "Allow a third round, limited to F15 to F19, before Pass 2.5?" Beni answered: **"Yes, third round"** (R93.11). F15 to F19 are from Codex's re-read of #93's round 2, https://github.com/BeniCheni/keel/pull/93#issuecomment-7743062862.
  2. The PM first offered fast-track for the PM's own version of this change, #95, and Beni answered **"Fast-track"**. The PM then found that `AGENTS.md` lists `AGENTS.md` and `.claude/skills/**` as sensitive paths, which bars fast-track, and asked: "Run #95 through the full sensitive-path review?" Beni answered: **"Full review"**.
  3. The PM asked whether to close #95 and have a fresh Fable 5.2 High builder session rebuild the same three lines as a new draft PR, with the usual Opus pre-read, before Pass 0. Beni answered: **"Close and rebuild"**. Asked whether a Fable cold review was waiting in keel, Kickoff or elenchus, he answered: **"None waiting"**.
- Builder: Claude Code, Fable 5.2 High, in a session that is not the PM's. Its PR body reports how its model was checked. A pre-read ran on Opus 5.5 Extra High in a fresh session. Its findings went only to the builder, and this brief quotes none of them. The reasons the PR body gives for the second commit are the builder's own words.
- The PM built #95, now closed, which made nearly the same three edits as this PR's first commit. The PM wrote this PR's build brief, but no line of this PR. Do not lean on the PM's wording anywhere: the requirement is R93.11 as quoted above.
- Sensitive paths touched: `AGENTS.md` and `.claude/skills/keel-pr-review/SKILL.md` (`AGENTS.md:79`). Beni merges.
- Release: no. New dependencies: none. Bootstrap path: no; `verify` applies. Mutations and Pass M: N/A, because no code, test, fixture or reference changes.
- Files: `AGENTS.md` (Rounds, line 40), `.claude/skills/keel-pr-review/SKILL.md` (line 80), `CHANGELOG.md` (one line in `[Unreleased]`, Changed).
- What waits on this PR: #93's Pass 2 seat stopped before re-reading #93's third round (`6de67fa`), because no tracked file allowed that round. Its re-read waits for this PR to merge. #93 is not part of this review.

## Authorship record

From `git log --format='%h %an' 87136a29624cdda650ec1091966eceefbe3c9352..d47e4b1e6ff89d8e10164a7c206f6bd7239b0552`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `4bb0a75`, the build | Claude | Codex, Pass 1 |
| `d47e4b1`, the builder's fixes after the pre-read | Claude | Codex, Pass 1 |

## Fast-track

Not allowed. The diff touches sensitive paths (`AGENTS.md`, Sensitive paths), so the full review applies, and Beni merges.

## What to check, beyond the skill's standing checks

1. **R93.11, no more and no less.** Does the Rounds text allow #93 exactly what Beni allowed? That is one more round, limited to F15 to F19, before Pass 2.5, with its cold read. Does it fit the paragraph's own definition of a round, whose Pass 2.5 re-run applies "once Pass 2.5 has run"? Does it still say who takes what is open afterwards (Pass 2.5, then Beni at Pass 3)?
2. **"The ruling changes the cap for no other PR."** The body says #68 took rounds 3 to 5 under R68.6, R68.8 and R68.10, each recorded as an exception for that PR only. Check that claim. Then say whether `AGENTS.md` reads truly with this PR's sentence and without any word on #68. Any change for #68 is out of scope: report it, and do not ask for it here.
3. **The lines left alone.** `SKILL.md:94`, `pass-1.5-brief.md:11`, `AGENTS.md:106` and `GLOSSARY.md:198` state or assume the cap. With the exception in Rounds, does any of them now disagree with `AGENTS.md`?
4. **Form.** Is the citation form R93.11 right under `AGENTS.md`, Docs? Does the `CHANGELOG.md` line follow the file's form and its order?
5. **The commit messages.** The first commit's message says "one exception" and "every other PR keeps the cap of two", which the second commit's files no longer say. Name what the squash message must leave out.
6. **The PR body.** Re-derive every claim in the sealed appendix. Check that the body states no fact it does not support.
7. **Privacy.** Run the owner's private-list check, counts only, over the diff, both commit messages, the title and body, and your draft comment.
8. **CI.** At this head, hosted `verify` waits for `swift` and four `cell` runs. Earlier heads of #93 lost a macOS runner to capacity. Report the state you read, and re-run or cancel nothing.

Out of scope: #93 itself, #68's records and any other change to review policy. Report anything you find there as a note for the PM to carry.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one, and report any that does not reproduce. They are copied from the PR body at `d47e4b1`, which says to run them "from a clone with this branch checked out". In the table, `\|` stands for a plain `|` in the command.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | Three files change, +1/−1 in `SKILL.md`, +1/−1 in `AGENTS.md`, +1/−0 in `CHANGELOG.md` | `git diff --numstat 87136a29624cdda650ec1091966eceefbe3c9352 HEAD` |
| 2 | Two commits, both authored by Claude | `git log --format='%h %an <%ae>' 87136a29624cdda650ec1091966eceefbe3c9352..HEAD` |
| 3 | 14 lines on `main` match the cap search, and this PR edits two of them, `AGENTS.md:40` and `SKILL.md:80` | `git grep -nE 'two rounds\|at most two\|second round' 87136a29624cdda650ec1091966eceefbe3c9352 -- . ':!docs/reviews' ':!CHANGELOG.md'` |
| 4 | Ruling 11 is in #93's body, limited to F15 to F19 | `gh api repos/BeniCheni/keel/pulls/93 --jq .body \| grep -n 'third round'` |
| 5 | PR #68's rounds 3 to 5 are recorded as exceptions for that PR only | `git grep -nE 'exception for this PR only' 87136a29624cdda650ec1091966eceefbe3c9352 -- docs/reviews/pr-68-pass-1.5.md` |
| 6 | Pass 2.5 has posted nothing on #93 | `gh api --paginate repos/BeniCheni/keel/issues/93/comments --jq '.[] \| .body \| split("\n")[0]'` |
| 7 | #95 is closed and not merged | `gh api repos/BeniCheni/keel/pulls/95 --jq '.state, .merged'` |
| 8 | `verify` exits 0 at `d47e4b1` on Node 24.22.2 and on Node 26.13.0, each after a clean install, with `git status --porcelain --untracked-files=all` and the temporary data folder empty afterwards | `pnpm install --frozen-lockfile && pnpm verify` |
