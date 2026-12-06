# Pass 0 brief: PR #80 (S05 alert evaluator, spec)

Written by the PM on 2026-12-05 (America/New_York), from a fresh read of the PR at `2643107`. The same Claude session wrote the spec and this brief, so Codex's reads are the cold reads. The brief is in the PR, in the commit after `2643107`, so its own row in the authorship record gives the command that finds it.

## Seat for Pass 1

Codex, GPT-6.2 Sol High. `AGENTS.md` gives Codex Pass 1 on a Claude-built PR, every spec PR included, and on a spec PR that pass is the plan challenge (the Pass 1 reviewer row, `AGENTS.md:22`). PR #80 touches no sensitive path, so the pin is Sol High, as for the S04 spec (PR #60). The seat has no fallback: if it is unavailable, stop and escalate.

## Seat for Pass 2, and the review depth

`AGENTS.md`'s Workflow gives a spec PR the full passes: Pass 1, Pass 1.5, Pass 2 by Codex on the Claude-authored commits after Pass 1, and Pass 2.5 by a fresh Claude session. Beni's ruling R1 of 2026-11-22 sets review depth by four risk tiers, with the full 360 only for sensitive. R1 is not in `AGENTS.md` yet (`grep -n -i -E 'tier|claude code action|fork pr' AGENTS.md` prints nothing), so the seats table is stale on depth.

For PR #60, the S04 spec, Beni ruled "Codex re-reads (Recommended)" (R60.3): the plan challenge, then a Codex re-read of each fix commit until one finds it mergeable, with no Pass 2 or Pass 2.5. The PM proposes the same for PR #80. The build PR, a sensitive-path PR, gets the full passes and its own Pass 0 brief. This needs Beni's word (question 1 below), and until he gives it, the full passes stand.

## Scope

- Spec: `docs/specs/s05-alert-evaluator.md`, new. Design brief: none (no UI).
- Requirement lines: Beni's six rulings of 2026-12-05, quoted under "Beni's rulings" below. The spec's Status line and Decisions 2 to 7 quote each.
- Builder of this PR: the PM (Claude, Opus 5.5 High). Builder of the slice, once the spec merges: Claude Code on Fable 5.2 High, with the pre-read on Opus 5.5 Extra High (`AGENTS.md:21`, `:36`).
- Sensitive paths touched: none (`git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers apps` prints nothing). The build the spec describes touches `packages/core/**` and `packages/plugin-mln/**`, both sensitive.
- Release: no. New dependencies: none in this PR, and none in the build (the spec's Dependencies).
- Bootstrap path: no. `verify` applies. Mutations and Pass M are N/A: no code, test or fixture changes.
- Files: `docs/specs/s05-alert-evaluator.md`, `docs/README.md` (this PR's row) and this brief.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `2643107`, the spec and its index row | Claude | Codex, Pass 1 |
| The commit that adds this brief and one spec correction (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-80-pass-0.md`) | Claude | Codex, Pass 1 |

The second commit corrects Decision 1's heading from "Third of three slices" to "Second of three slices": S04 is the first and S06 the third, as the Decision's own text says. It also puts this PR's number and this brief in the index row (`git diff 2643107 HEAD -- docs`).

## Fast-track

Not allowed. `AGENTS.md` gives every spec PR the plan challenge.

## Beni's rulings

The PM put six questions to Beni on 2026-12-05 in its own session, which Codex cannot see. He answered four at about 12:19 EST and two at about 12:20 EST, each by the card's recommended option:

- **"Core rules, plugin adapter (Recommended)"**, to where the rules live. Core owns every rule over a plain input; the plugin adds one adapter that copies its engine's results.
- **"Prior state in, next out (Recommended)"**, to how the no-repeat and hysteresis rules remember. The evaluator takes the last run's state and returns the next; S06 stores it.
- **"Relative to the barrier (Recommended)"**, to how A1's bands scale for a barrier other than 60%. The catalog's 75% and 66% are read as `5b/4` and `11b/10`.
- **"Cut as proposed (Recommended)"**, to what S05 leaves out: A4's payment check (no positions or cash yet), A10 against a new document, and all delivery.
- **"Finished text in S05 (Recommended)"**, to whether the evaluator returns finished text or codes for S06 to word.
- **"Frozen in the spec (Recommended)"**, to where the expected firing sequences live: in the spec and its tests, not in `fixtures/**/expected/**` or `fixtures/golden/**`.

S04's "Three slices (Recommended)" of 2026-11-24 (S04, Decision 1) sets S05 as the pure evaluator and S06 as the check command.

## Questions for Beni

1. **Review depth.** For this spec PR, the plan challenge and a Codex re-read of each fix commit, with no Pass 2 or Pass 2.5, as he ruled for PR #60?

## What to check, beyond the skill's standing checks

This is the plan challenge: find what is wrong with the plan before it binds the build. Decisions 1 to 7 carry Beni's rulings; a finding against one goes to him through the PM. Decisions 8 to 13 are the PM's own and open to challenge on their merits.

1. **Scope against the cut.** Does the spec stay inside the three-slice cut and the "Cut as proposed" ruling? Is anything in it S06's work, or does it leave a gap S06 will need (the state's shape for storage, a firing's key for delivery, the parity story 6.7 rests on)?
2. **The core and plugin boundary.** Does `NoteView` carry everything the six rules need, so core never needs the engine? Does each field name match what S03's `evaluateNote`, `payoutSchedule` and `noteMetrics` return on `main` (the outcome names, `scheduleIndex`, the estimated-date mark, the close-missing reason, the unverified paths, the provisional flag)? Can `alertView` be written without deciding anything?
3. **A1's bands and Decision 8.** Do the lines, the exits at entry plus `b/20` and the strict and non-strict comparisons agree with the catalog at a 60% barrier and stay sound at other barriers? Is the hysteresis rule well defined when the band jumps two steps, or when a rise passes one exit but not the next?
4. **Trading days and Decision 9.** Can `tradingDaysAfter` be built from the `ExchangeCalendar` on `main` as specified, including its year range and `null` cases? Is "T−n" defined so that T−5 and T−1 fire on the intended days around a holiday?
5. **State and idempotence.** Does the second run with its own state really fire nothing and return the same state, for every rule? Is `state-invalid` testable as written? What happens across gaps between runs, and is Decision 12's window of five trading days right, with no backfill on a first run?
6. **Severities and Decisions 10, 11 and 13.** Do they match the catalog in `docs/proposals/0001-product-research.md`, Section 4, including its notification budget? Is capping only A1 to Info when unverified the right reading of the catalog's column?
7. **A9 and A10.** Are A9's weekly Notice, snooze cap and T−30 and T−7 Highs well defined in calendar days? Does S01's terms schema carry a conflict's candidate values in a form A10 can read for "a candidate date within 60 days"?
8. **The text.** Is every template defined for every case it serves (an unknown date, a `null` worst, a final row)? Does any text break the copy rule (hard rule 12) or put an amount or identifier where the spec forbids it? Is half-up rounding to one decimal stated exactly enough to test?
9. **The frozen values.** Re-derive each table with core's calendar and exact fractions: the bands and exits at three barriers, the trading-day table, S1 day by day, S2 row by row, and the A8, A9 and A10 cases.
10. **Each acceptance criterion and the mutation floor.** Will each criterion's test run as named, from a fresh clone? Does AC8's "called case" exist among the golden cases, or does it need naming? Does AC10's purity test follow `packages/core/src/schedule/schedule.purity.test.ts` closely enough to bind? Does each rule have three named mutants, including each boundary?
11. **Privacy.** Can any firing's `title` or `happened` carry an identifier, an issuer name or an amount? Does the honesty test catch it?

Out of scope: building anything, and any change to `AGENTS.md`, the skills or S03's and S04's code. Findings there go in the comment for the PM to carry.

## Sealed appendix: PM claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce. The PR body's claims table holds the PM's runs.

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | Three files change, in two commits by Claude | `git diff --name-only origin/main...HEAD`; `git log --format='%h %an' origin/main..HEAD` |
| 2 | No sensitive path | The scope line's `git diff --name-only … -- <sensitive paths>` |
| 3 | The spec quotes Beni's six rulings of 2026-12-05 | The PR body's `grep -o -E … \| sort -u \| wc -l` row |
| 4 | Core's calendar is `nyse-rules-1`, covering 2026 to 2060 | `sed -n '5,6p;97p' packages/core/src/schedule/calendar.ts` |
| 5 | The six outcome names in `ObservationView.result.outcome` are S03's | `grep -n -E '"(called\|not-called\|final-above-call\|final-at-or-above-barrier\|final-below-barrier)"' packages/plugin-mln/src/engine.ts`; `grep -n '"unknown"' packages/plugin-mln/src/events.ts` |
| 6 | Golden case `g03-live` exists | `ls fixtures/golden` |
| 7 | Core has a purity test to copy | `ls packages/core/src/schedule/schedule.purity.test.ts` |
| 8 | Every frozen value matches exact arithmetic on core's calendar | The script in the PR body's "Frozen values script", `node frozen-values.mts <clone>` on Node 24.22.2 and 26.13.0; re-derive independently rather than trust it |
| 9 | Copy lint and the tripwire exit 0 | `node tools/verify/one.mjs copy`; `node tools/tripwire/cli.mjs .` |
| 10 | `pnpm verify` exits 0 | `pnpm install --frozen-lockfile && pnpm verify` on Node 24.22.2 and 26.13.0 |
