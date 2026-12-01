# Pass 0 brief: PR #69 (a glossary for the note and for how keel is built)

*Records copy, 2026-11-30: pushed in #69's records PR from the PM's receipts folder, as written
before the cold read; nothing below this line is changed.*

Written by the PM on 2026-11-30 (America/New_York), from a fresh read of the PR at
`53d4e76677cf518e6f5e7771e169e74d0487320c`. It is kept in the PM's receipts folder until #69's
records PR, which saves it as `docs/reviews/pr-69-pass-0.md`. When it was written, PR #69 had no
comment (`gh pr view 69 --repo BeniCheni/keel --json comments --jq '.comments|length'` printed `0`).

The PM ran the planning interview and wrote the build prompt; a fresh Claude Code session, not the
PM's, built the PR (ruling 7). The PM takes no review pass on this PR.

## Seat for the cold review

Codex, a fresh session: the records and fast-track cold-read seat in `AGENTS.md` (Seats), GPT-6.2
Sol High, no fallback. Claude wrote every commit. Findings only: under Beni's ruling of 2026-11-29
("Report-only (Recommended)", recorded in `docs/reviews/pr-65-pass-0.md`), Codex commits nothing on
a Claude-built PR, and the PM routes each finding that needs a change to the builder. It records as
pass `"1"` (`.claude/skills/keel-pr-review/SKILL.md`, section 7, step 3).

## Scope

- Spec: none. The PR carries out Beni's rulings below. Design brief: none.
- Builder: Claude Code, Opus 5.5, Extra High as the build prompt pins it.
- Sensitive paths touched: none. `git diff --name-only origin/main...53d4e76` lists `GLOSSARY.md`
  and `README.md`.
- Release: no. New dependencies: none.
- Bootstrap path: no. `verify` applies. Mutations and Pass M are N/A: no code, test or fixture.
- Diff: 2 files, 237 insertions (`git diff --shortstat origin/main...53d4e76`).
- Base: `ad895b6`, the PR #67 squash, which is still `origin/main` (`git merge-base origin/main
  53d4e76`).
- CI: at `53d4e76`, the four `cell` jobs and `swift` were pending when this was written
  (`gh pr checks 69 --repo BeniCheni/keel`). Read CI from GitHub at your head.

## Rulings every seat carries

All came from Beni on 2026-11-30, in the PM's session, which no seat can open. Times are EST. If a
verdict turns on one, ask Beni in one word.

1. "Root GLOSSARY.md (Recommended)", 16:53:17, to "Where should keel's new glossary file live?".
2. "Product + building keel (Recommended)", 16:53:17, to "What should keel's glossary cover?": a
   product section plus a "Building keel" section that maps keel's seat and severity words to
   elenchus's glossary.
3. "Note (Recommended)", 16:53:17, to "What should keel's glossary call the tracked product in
   prose?": a market-linked note; avoid MLN, product and instrument in prose; `mln` stays as a code
   id.
4. "Fast-track, Codex cold read (Recommended)", 16:53:17, to "How should the keel glossary PR be
   reviewed before you merge it?".
5. "High=blocking, Medium=should-fix, Low=note (Recommended)", 17:14:23.
6. "Keep keel's, map them (Recommended)", 17:14:23: keel's seat words stay, each with its elenchus
   term; the PR stays docs-only.
7. "Fresh Opus session builds (Recommended)", 17:14:23.
8. "Yes, all four", 17:15:33, in chat: (a) **Observation date** is a note's scheduled check, S04's
   store is the **Closes store** with `_Avoid_: observation store`, and no code is renamed;
   (b) **Estimate** is the term status only, and model output has its own entry, labelled ESTIMATE
   and never mixed with marks; (c) **Premium**, `_Avoid_: coupon`; (d) one README pointer line and
   nothing else.

## Authorship record

From `git log --format='%h %an' origin/main..53d4e76`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `3c3cb81` docs: a glossary for the note and for how keel is built | Claude | Codex |
| `53d4e76` docs(glossary): keel records elenchus seat records but runs no elenchus gate | Claude | Codex |

`53d4e76` is PM-routed rework from before any review pass. The build prompt told the builder to
state that keel does not run elenchus. That was the PM's error: keel's review seats end each comment
with an elenchus seat record. It counts as no rework round, because rounds count after Pass 1
(`AGENTS.md`, Rounds).

## Fast-track

Allowed: the diff is docs outside sensitive paths, and this is not a release or numbering fork. One
cold review by Codex replaces Passes 1 to 2.5. Fast-track changes review depth only: Beni still
merges in shadow mode, and "fast-track" goes in the squash message.

## What to check, beyond the skill's standing checks

1. **Every definition traces to a tracked file.** The glossary must add no rule of its own. Test the
   claims most likely to drift against their sources: the term statuses against
   `schemas/mln-terms/0.2.json`; the outcomes and the tie rule of **Worst-of** against
   `packages/plugin-mln/src/types.ts` and the engine; **Verified** and the provisional result
   against `packages/core/src/terms/checks.ts`; the 40% split flag and "never overwrites" against
   `docs/specs/s04-closes-store.md`; **Model output**'s import boundary against ADR 0008; the
   12-month provider terms review against `AGENTS.md`; and the alert levels against Section 4 of
   `docs/proposals/0001-product-research.md`.
2. **The rulings.** Does each of rulings 1 to 8 hold in the diff? For 8(d), is the README change
   exactly one line, and free of "should", "buy", "sell" and "hold"?
3. **The elenchus mappings.** Is every linked term an entry in the elenchus glossary at `fcf7e74`?
   Does each mapping match what `AGENTS.md` says the keel seat does, not only its name? The calls to
   test hardest: Pass 2 adjudicator to carrying pass, Pass 1.5 brief to a brief holding
   dispositions, Pass 3 to ruling, Planner (PM) to lead, and the corrected intro and **Seat record**
   entry from `53d4e76`.
4. **No conflict with `AGENTS.md`.** Where the glossary restates a seat, pass, severity or the merge
   gate, does it contradict or overstate `AGENTS.md` or the review skill?
5. **What was left out.** The PR body gives reasons for no term sheet entry, no `CHANGELOG.md` line
   and no `docs/README.md` row. Do the files bear those reasons out?
6. **Privacy.** Under Beni's ruling "Cut to pointers" on PR #48, run and report the per-class
   tripwire counts, the scan of the PR body with a planted check-digit-valid control, and the
   owner's private-list check, counts only, over the diff, both commit messages, the PR title and
   body, and your own proposed comment.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one at your head; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | Two files change: `GLOSSARY.md`, `README.md` | `git diff --name-only origin/main...HEAD` |
| 2 | Every glossary line is 100 columns or fewer | `awk 'length > 100' GLOSSARY.md \| wc -l` |
| 3 | README's nine long lines predate this PR | `awk 'length > 100' README.md \| wc -l` at HEAD and at `origin/main` |
| 4 | Copy lint passes | `node tools/verify/one.mjs copy` |
| 5 | Every linked elenchus term is an entry at `fcf7e74` | `grep -c "^\*\*<term>\*\*:$"` on the fetched elenchus glossary |
| 6 | `pnpm verify` passes, 12 of 12 steps, with an empty data folder that stays empty | `pnpm install --frozen-lockfile`, then `pnpm verify` with `KEEL_DATA_DIR` set to an empty `mktemp -d` |
| 7 | The tripwire exits 0 with no output | `node tools/tripwire/cli.mjs .` |
