# Pass 0 brief: PR #103 (three owed rules, S05's spec as merged, idea 108)

Written by the PM on 2026-12-20 (America/New_York), from a fresh read of the PR at `a14485624486b5fcb320df0b72b3ccab6d596c9e`. Kept at `~/code/keel-receipts/docs-owed-rules/pr-103-pass-0.md`, not pushed; it lands in #103's records PR as `docs/reviews/pr-103-pass-0.md`.

This PM session wrote the build brief and this brief, and no line of #103. It takes no review pass on this PR. The wording of the rules started as the PM's proposal and was the builder's to change, so do not lean on either: the requirement is Beni's words, below.

## Seat for Pass 1

Codex, a fresh session, GPT-6.3 Astra Extra High: the Pass 1 reviewer row's pin for a sensitive-path PR that Claude built (`AGENTS.md:22`). No fallback.

## Seat for Pass 2

Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High (`AGENTS.md:23`). No fallback.

## Scope

- Spec: the PR amends `docs/specs/s05-alert-evaluator.md`. No spec governs the rules; Beni's rulings do. Design brief: none.
- Requirement lines. These are Beni's rulings, quoted word for word. Rulings 1, 3 and 4 to 8 were given to the PM in chat or on its cards, and have no public source but #103's body and this brief.
  1. 2026-12-05, on whether the records seat may re-run or cancel CI jobs: **"Yes, forbid it!"**
  2. 2026-12-11, to "Does each boundary need a case in every evaluation state?": **"Yes, each state"** (public: `docs/reviews/pr-89-pass-1.5.md:226`).
  3. 2026-12-20, by 09:40 EST, to which version of the CI rule `AGENTS.md` should state: **"All seats (Recommended)"**, described on the card as "No seat re-runs or cancels a CI job. The PM may re-run one only on your word. This matches what the prompts already say." Not taken: "Records seat only".
  4. 2026-12-20, by 09:40 EST, to whether the limit of #93 and #100 should be a standing rule: **"Standing, with a list (Recommended)"**, described as "Applies to any PR whose description lists the values its test covers and what it leaves uncrossed. The boundaries AGENTS.md already names must still be on that list. Such a finding is still reported, just not as High." Not taken: "Your word per PR" and "Leave it out".
  5. 2026-12-20, about 11:00 EST, to which boundaries must be listed: **"Four plus the spec's (Recommended)"**, described as "Those four, and any boundary the slice's spec names for that claim. A new feature can't quietly leave out its own limits, and your #100 ruling on 70.00% still holds." Not taken: "Only the four" and "Every boundary".
  6. The same card, to which states `AGENTS.md` should say: **"All five (Recommended)"**, described as "Live, called, final-fixed, matured and unknown, wherever that state can hold the boundary. The existing test grid already covers all five." Not taken: "Three".
  7. The same card, to whether a line such as "anything not named here is not covered" counts as listing: **"No, name them (Recommended)"**, described as "The PR names each kind it leaves out, such as "four or more values at once". With a blanket line, no missed combination could ever count as High." Not taken: "Yes, it counts".
  8. The same card, to filing the engine's test gap as a public issue: **"Yes, file it (Recommended)"**. It is issue #104.
  - The rulings on #93 and #100 that ruling 4 makes standing are public: `docs/reviews/pr-93-pass-1.5.md:40-54` and `docs/reviews/pr-100-pass-1.5.md:60-76`. Beni was not asked to make #100's ruling on edits that replace JavaScript built-ins standing.
  - For the spec: "Yes, widen (Recommended)" (`docs/reviews/pr-83-pass-0.md:24-30`), and "Drop DOM from core (Recommended)" and "Yes, six lines (Recommended)" (`docs/reviews/pr-83-pass-1.5.md:130-152`). The build brief asked for AC8, AC11 and Scope to match what merged, with no decision, frozen value or mutation row changed and nothing loosened.
- Open by design: the body asks Beni two questions for Pass 3, on when a PR's list is fixed and on a boundary mutant with an extra condition. Neither has a ruling. Report what you think is wrong with the text as it stands.
- Builder: Claude Code, Fable 5.2 High, in a session that is not the PM's (`claude-fable-5-2` at `high` by the app). It started on Opus 5.5, stopped before opening its brief, and the PM switched it.
- Pre-read: a fresh Claude session on Opus 5.5 Extra High read the build at `f788b9b`, before this brief (`AGENTS.md:21`). Its findings went only to the builder, and this brief quotes none of them. The reasons the body gives for `8355346` and `0c143b9` are the builder's own words.
- Sensitive paths touched: `AGENTS.md`, `.claude/skills/keel-pr-review/SKILL.md` and `.claude/skills/keel-pr-review/pr-comment.md` (`AGENTS.md:79`). Beni merges.
- Release: no. New dependencies: none. Bootstrap path: no; `verify` applies. Mutations and Pass M: N/A, because no code, test, fixture or reference changes.

## Authorship record

From `git log --format='%h %an' 6932fffce1cf00676f14ec71a53f79c8969d17e5..a14485624486b5fcb320df0b72b3ccab6d596c9e`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `ca63b1d`, the rules and the changelog | Claude | Codex, Pass 1 |
| `675ef32`, S05's spec | Claude | Codex, Pass 1 |
| `f788b9b`, idea 108 | Claude | Codex, Pass 1 |
| `8355346`, the builder's changes to the rules after the pre-read | Claude | Codex, Pass 1 |
| `0c143b9`, the same for the spec | Claude | Codex, Pass 1 |
| `a144856`, rulings 5, 6 and 7 | Claude | Codex, Pass 1 |

## Fast-track

Not allowed. The diff touches sensitive paths (`AGENTS.md`, Sensitive paths), so the full review applies, and Beni merges.

## What to check, beyond the skill's standing checks

1. **Each rule against its ruling, no more and no less.** `AGENTS.md:49`, `:91` and `:138-144`, with `SKILL.md:24` and `pr-comment.md:49`. Where the text goes past Beni's words, does the body say so, and is the addition needed?
2. **Can the limit be gamed?** Read Listed values as a builder who wants a real fault called Medium, and as a reviewer who wants to call one that. Can either be done inside the words: by what a body lists, by how it names a "kind of combination", by which claim a test is said to be for, or on a PR that has no spec? Can two reviewers reading it reach different severities for the same mutant?
3. **Does it give back the rulings it comes from?** Apply it to #93's M1 to M3, #100's F11, #100's two 70.00% edits and issue #104's gap. Does each get the severity Beni ruled, or, where Beni gave none, the one the table gives?
4. **Five states.** Is "wherever that state can hold the boundary" clear enough to check for `called` and `unknown`? Does the second sentence leave a claim that has states any way out?
5. **The rules together.** Do the new lines agree with the Severity table, the sentence that a High closes only with a fix commit, Rounds, the merge gate, the records rules, and the rest of the review skill and `GLOSSARY.md`? "No seat re-runs or cancels a CI job" and "The PM re-runs a job only on Beni's word" stand side by side: do they read as one rule?
6. **S05's spec.** Is every statement about what merged true at `e426800`: 25 files, eleven beyond Scope, each ruling's words and place? Is AC11 still a criterion that could fail, now that its commands name a fixed commit? Is AC8's row true at the head, and does it belong in a spec at that length, given that #101 will change the files it counts? Does anything get looser?
7. **Idea 108.** Is the cause right, and are the two ways out?
8. **The commit messages.** `a144856` replaces things the earlier messages say. Name what the squash message must leave out.
9. **The PR body.** Re-derive every claim in the sealed appendix. Check that the body states no fact it does not support, and that its layout says what it means.
10. **Privacy.** The tripwire and the owner's private-list check, counts only, over the diff, all six commit messages, the title and body, this brief and your draft comment.

Out of scope: the test gap of #104, issues #79, #99 and #101, the four inputs in `alerts.test.ts` that pair status `document` with the primary `supplement` source, and any other change to review policy. Report anything you find there as a note for the PM to carry.

## The PM's own runs at `a144856`, 2026-12-20

- `CI=true pnpm install --frozen-lockfile && pnpm verify`, outside the app's command sandbox, exits 0 on Node 24.22.2 and 26.13.0: 12 of 12 steps, 615 core, 667 plugin-mln, 139 store and 191 tooling tests. `git status --porcelain --untracked-files=all | wc -l` and `ls -Aq "$KEEL_DATA_DIR" | wc -l` give 0 after each.
- `gh api repos/BeniCheni/keel/commits/a14485624486b5fcb320df0b72b3ccab6d596c9e/check-runs`: six of six completed with success.
- Issue #104's table at `6932fff`, with the PM's own driver: a wrong payout in the matured return passes 667 of 667 at 60.00% and 94.99%, and fails at 59.99% and 95.00%.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one, and report any that does not reproduce. They are the body's at `a144856`. In the table, `\|` stands for a plain `|` in the command.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | 6 files, 26 insertions, 9 deletions; no code, test, fixture, workflow or review record changes | `git diff --stat origin/main HEAD` |
| 2 | Six commits, all Claude's | `git log --format='%h %an' origin/main..HEAD` |
| 3 | The engine's status has five values, and #90's grid holds each: 35 live, 21 unknown, 7 called, 21 final-fixed, 21 matured | `sed -n 97p packages/plugin-mln/src/types.ts`; `packages/plugin-mln/src/alerts.test.ts:1017` |
| 4 | #100's two 70.00% edits still come out at most Medium, because S05's spec names `7/10` only for AC1 and AC3 and AC8's row names no boundary there | `awk '/^#{2,3} /{h=$0} /7\/10/{print NR": "h}' docs/specs/s05-alert-evaluator.md` |
| 5 | #93's M1 to M3 and #100's F11 are at most Medium under the new text, as Beni ruled | `docs/reviews/pr-93-pass-1.5.md:51`; `docs/reviews/pr-100-pass-1.5.md:75` |
| 6 | #93's body ends its left-out list with a blanket line | `gh pr view 93 --json body`, line 267 |
| 7 | No line of `AGENTS.md`, `GLOSSARY.md`, `README.md` or the skills contradicts the new rules; three lines are narrower and were left | `grep -n -i -E 're-?run\|cancel\|mutant\|mutation\|boundar\|surviv\|severity' AGENTS.md GLOSSARY.md README.md -r .claude/skills .agents/skills` |
| 8 | No tracked file outside `docs/reviews/**` names three states | `grep -rn -E 'live, final-fixed,? (and )?matured' --include='*.md' .` outside `node_modules` |
| 9 | The build changed 25 files; Scope's list names 14 of them, and the other eleven each have a ruling | `git diff --name-status e426800^ e426800` |
| 10 | AC11's first command prints nothing, and without its two exclusions prints two files; its second prints nothing | `git diff --stat e426800^ e426800 -- packages/store apps schemas tools fixtures ':(exclude)apps/ios/Keel/Resources/core.js' ':(exclude)tools/acceptance/test/core-entry.test.mjs'`; `git diff --stat e426800^ e426800 -- pnpm-lock.yaml '*package.json'` |
| 11 | No decision, frozen value or mutation row of the spec changes, and no criterion gets looser | `git diff origin/main HEAD -- docs/specs/s05-alert-evaluator.md` |
| 12 | 455 tests in the two AC8 files: 443 and 12; 132 cases (21 named, 111 cells), 135 one-call assertions, 15 others | `cd packages/plugin-mln && pnpm exec vitest run --config vitest.config.mjs src/alerts.test.ts src/alerts.given.test.ts --reporter=json --outputFile=<file>` |
| 13 | The four crosses assert 2,272,680, 8,200, 118,800 and 60,516 views, and the tally 15,727 twos and 725,162 threes, setting aside 333 and 39,150 as impossible | `packages/plugin-mln/src/alerts.given.test.ts:2032`, `:2149`, `:2216`, `:2274`, `:2358`, `:2364`, `:2372` |
| 14 | Inside Claude Code's command sandbox on macOS, `pnpm verify` fails one tooling test on a bare `mktemp -d`; a `TMPDIR` template fixes that step | `tools/ios/test/unsigned-apps.test.mjs:22`; `.github/workflows/verify.yml:97` |
| 15 | Rank 108 was free | `git show origin/main:docs/v0.1.0-ideas.md \| grep -c '^\| 108 \|'` |
| 16 | `verify` exits 0 at each of the six commits on both Nodes, with 1,612 tests, a clean tree and an empty data folder | `CI=true pnpm install --frozen-lockfile && pnpm verify` |
| 17 | CI is six of six at each of the six commits, each pushed only after the one before was green, with nothing re-run or cancelled | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |
