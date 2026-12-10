# Executive brief: PR #86, Pass 2.5, 2026-12-10 America/New_York

*The PM copied this from the executive brief the Pass 2.5 seat returned in chat with its comment [7592584329](https://github.com/BeniCheni/keel/pull/86#issuecomment-7592584329). The seat posted that comment at 11:19:02 EST on 2026-12-10, at `3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba`. The comment holds the decision line, the findings tables, the As run list, the Retro and the seat record.*

*Beni's answers to the questions below are the Pass 3 rulings in `pr-86-pass-1.5.md`, "Pass 3":*
- *F10: carried to #87.*
- *F11: recorded only.*
- *The rulings: quoted as given.*

*#86 merged from `3c2ca29` as `fe04b7e`. The handoff block below is the one that ran, with the seat's `#NNN` replaced by `#87`, the issue the PM filed for F10.*

*By #88's records cold read, F2, the PM corrected one count in the Verification table. The seat's chat reply said 4 checker edits were killed; its comment says 3, and that dropping the outcome test's `views` equals `engine` line survives as a repeat of the row-by-row test.*

*By #88's records re-read 1, F5, the PM corrected two more lines of the seat's text. "What ships" said nothing tests the 59.99% boundary; the engine's payoff tests do, and F10's gap is only AC8's copy of that row. The diagram called the late call a paid final row; AC8 asserts it as a called row.*

*The seat's reply ended with notes on its own conduct and its folders. Those are summarized in `pr-86-pass-1.5.md`, "After Pass 2.5", and left out here.*

**Seat.** A fresh Claude Code session, `claude-opus-5-5` at `xhigh` per `get_session self`. The head `3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba`, tree `00c5e8c5bd1fb29c3bf74105fa680d676a5d0259` and base `c7780ef2494cf3caba7aead2dcf5ec7641f63c16` matched `git ls-remote` at 11:00, at 11:17 and again before posting.

**Decision.** Shadow mode; the gate would escalate:
- the PR touches a sensitive path (`packages/plugin-mln/**`);
- F10 (High) is open, with both fix rounds used;
- my verdict differs from Codex's "Mergeable now".

Beni rules on F10 at Pass 3 and merges.

**What ships.** Test changes only, in one file: `packages/plugin-mln/src/alerts.test.ts`, +687/−16.
- **F12:** the golden issuer check now compares fixed copy against a marker run, as spec line 231 asks.
- **F13:** the AC8 test (the engine's result rows against the adapter's copy) now covers rows that pay out. It checks them for `called`, `final-above-call`, `final-at-or-above-barrier` and `final-below-barrier`.
- No product code changes. Nothing in AC8 tests the adapter's copy of the 59.99% row yet. The engine's payoff tests do cover that boundary (`packages/plugin-mln/src/payoff.final.test.ts:11`).

**The change, drawn.**
```
golden terms ─► adapterRun ─────────────────────► firings ─┐
     └─► marked(): issuer and identifiers → markers        ├─► honestyFaults: pair firings by key one to one,
             └─► adapterRun ─────────────────────► firings ┘   flag duplicates and unmatched ones, flag an
                                                               identifier only where it differs from the marker run
AC8 CASES (11): engine rows ══ alertView rows, field by field
  paid rows now from g05, g07 and g04 (final) and a late call (called)
  missing: g06-final-below-boundary at 59.99%  ◄── F10
```

**Merge danger.** If the merge goes wrong, reverting the squash undoes it. Only one test file changes; no runtime code, fixtures or data are touched.

**What the passes found.**

| Pass | Seat | Against the spec | Against the standards | Verdict |
| --- | --- | --- | --- | --- |
| 1 | Codex | F1 High | F2–F6 Medium | Not mergeable |
| 2 | Codex | F7 Medium | F8 High, F9 Low | Not mergeable |
| Round 2 re-read | Codex | — | F7–F9 closed | Mergeable now |
| 2.5 | Claude | None; F12 and F13 met | F10 High, F11 Low; F1–F9 re-checked closed | Not mergeable |

At Pass 2, the builder's round 1 had accepted and fixed F1–F6.

**Contested.** Codex's re-read says "Mergeable now"; Pass 2.5 says Not mergeable because of F10.
- F10 already exists on `main`, and the letter of F12 and F13 doesn't cover it.
- `AGENTS.md` rates a surviving boundary mutant as High.
- There is no third round, so Beni decides.

**Verification, re-run here at `3c2ca29`.**

| Check | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Exit 0 on Node 24.22.2 and 26.13.0 |
| `pnpm verify` | Exit 0 on both, 12 of 12 steps `ok`, 1232 tests in 70 files (core 615, plugin-mln 287, store 139, tooling 191) |
| After each run | `git status` printed 0 lines; `KEEL_DATA_DIR` had 0 entries |
| Determinism (the skill's command) and `pnpm verify:network` | Exit 0 |
| Pass M (`payoff.py fixtures/golden/`) | 13 cases, 0 disagreements |
| Mutants | 25 of the body's 50 rows reproduce their claimed counts. The sweep over the six outcome values: 4 killed, and the 2 that pass (`not-called`, `unknown`) behave the same as the code, since the engine never pays on them. My 7 boundary edits to the adapter: 4 killed, 3 at 59.99% survive (F10). 3 edits to the checker and a 1-cent overpay: all killed. |
| CI | All 11 commits show 6 of 6 checks `success` |
| Authorship | 11 commits, all by Claude (Fable 5.2 trailer), none by Codex; Codex cold-read all 11 |
| Privacy | Tripwire 0 hits per class, with planted controls hitting once in each; the private-list scan found 0 lines in every source, exit 0 |
| UI matrix and demo mode | Not applicable |

**Not re-run:**
- the other 25 body mutation rows (the re-read reports all 50);
- mutants and probes on Node 26;
- the builder's and pre-read's runtimes, which I took from the briefs.

**Estimates.** None.

**Risks.** Today's gate would not catch any of these three adapter errors:
- **Wrong label:** a 59.99% final row reads "at or above barrier" next to "Worst CHRL at 59.9%".
- **Wrong payout:** the same row pays par.
- **Wrong ratio:** its worst ratio prints as 60%.

The gap is on `main` already; #86 neither adds it nor closes it.

**Shadow gate log.**

| Clause | Holds? |
| --- | --- |
| Not a release | Yes |
| Verdict is mergeable | No (F10 open) |
| Nothing contested | No (my verdict differs from Codex's) |
| `verify` green and every number re-run | Yes |
| No sensitive path | No |
| Cold reads by another vendor | Yes |
| **Gate verdict** | **Would escalate** |

**Questions for Beni (one word each).**
1. Carry F10 to a follow-up issue instead of blocking #86? (Yes/No)
2. Merge #86 at `3c2ca29` with F10 carried? (Yes/No)
3. Leave F11 in the PR body as it is? (Yes/No)
4. Confirm the five rulings I took second-hand from the PM's briefs? (Yes/No)

**Handoff, as run with `#87`.**
```bash
gh pr ready 86 --repo BeniCheni/keel
gh pr merge 86 --repo BeniCheni/keel --squash --match-head-commit 3c2ca29db35d12e2a624ab22b9fb8518aa7e61ba --subject "S05 follow-up: F12 and F13 (#84) (#86)" --body "$(cat <<'MSG'
Test-only follow-up to S05 (#84), in packages/plugin-mln/src/alerts.test.ts. The golden issuer check now judges fixed copy against a marker run, as S05 line 231 asks (F12). AC8 now asserts paid final rows in the engine and the view for called, final-above-call, final-at-or-above-barrier and final-below-barrier (F13).

Built by Claude Fable 5.2. Codex Pass 1 (F1-F6) and Pass 2 (F7-F9), both closed; the round 2 re-read said Mergeable now. Claude Pass 2.5 said Not mergeable over F10: no AC8 case at 59.99%. F10 is pre-existing on main and carried to #87 on Beni's ruling.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG
)"
```
After the merge, in Beni's keel checkout:
```bash
git switch main && git pull --ff-only
```
```bash
test "$(gh pr view 86 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" = "$(git rev-parse origin/main)" && echo merge-commit-ok
```
```bash
git rev-parse 'origin/main^{tree}'
```
This should print `00c5e8c5bd1fb29c3bf74105fa680d676a5d0259` if `main` hasn't moved past `c7780ef`.
```bash
pnpm install --frozen-lockfile && pnpm verify
```
Demo mode doesn't apply.

## Findings

| # | Group | Severity | Status |
| --- | --- | --- | --- |
| F1 | Spec | High | Closed |
| F2–F6 | Standards | Medium | Closed |
| F7 | Spec | Medium | Closed |
| F8 | Standards | High | Closed |
| F9 | Standards | Low | Closed |
| F10 | Standards | High | **Open**: `alerts.test.ts:453–475`. Fix: add `g06-final-below-boundary` on its own date to `CASES` and assert its paid row in the engine and the view (`final-below-barrier`, 59990, worst `5999/10000`). Carried to #87 at Pass 3. |
| F11 | Standards | Low | **Open**: the PR body's `fa5d2a1` section says "line 1028". It prints 1064 at the head and 906 at `fa5d2a1`. Body edit only. Recorded only at Pass 3. |
