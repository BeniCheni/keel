# Pass 1.5 brief: PR #80 (S05 alert evaluator, spec)

Written by the PM on 2026-12-05 (America/New_York), after reading Codex's Pass 1 comment, [7442757397](https://github.com/BeniCheni/keel/pull/80#issuecomment-7442757397), at head `a4024f282365b66f27d664bcb51c13d333ed636a`, and Beni's two rulings below. Like the Pass 0 brief, it lives in the PR, in the commit that revises the spec (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-80-pass-1.5.md`). Codex receives it for the re-read.

Pass 1 gave the plan challenge, found 10 High and 8 Medium, F1 to F18, and committed nothing (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/docs/s05-spec` printed `a4024f2` before the PM's fix). The PM reproduced all eighteen and accepts all eighteen. Seventeen are fixed in the spec or the PR body in one Claude commit, the one that adds this brief; F18 needs no change here, since idea 50 already carries it. None is rework for a builder: the spec is the PM's.

## Beni's rulings

Both were given on 2026-12-05 at about 15:40 EST in the PM's session, on the question card, which Codex cannot see.

- **R80.1, "Codex re-reads (Recommended)"**, to the review depth Pass 0 asked about: Codex re-reads each fix commit until one finds the spec mergeable, with no Pass 2 or Pass 2.5, as R60.3 gave PR #60.
- **R80.2, "First call observation (Recommended)"**, to which observation A9's two Highs count from: `dates.first_call_observation`, as story 6.5 says, rather than the first observation whose date is still a planning date. The spec records it as Decision 14.

## How this brief adjudicated

Every disposition rests on a run in this session in the PM's clone of PR #80 at `a4024f2`, or on reading lines at that head. No user data folder, no private list and no Pass 1 clone was opened. The frozen values were recomputed by the PM's script, which the PR body prints; its output was byte-identical on Node 24.22.2 and 26.13.0 (`cmp` of the two outputs).

| Probe | Result |
| --- | --- |
| `jq -c '.evaluation \| {status, next, rows: [.rows[] \| {date, outcome}], reasons}'` on four golden results | `g01-called-first`: `called`, `next` null, one `called` row. `g02-called-second`: `called`, `next` null. `g08-unknown-missing`: `unknown`, a `close-missing` reason, the last row `unknown`. `g11-estimated-stop`: `unknown`, reason `estimated-date` for `2026-12-01`, no row for that date |
| `sed -n 285,320p packages/plugin-mln/src/engine.ts` | `runEvaluation` returns `unknown` with `estimated-date` when it reaches an unevidenced date on or before `asOf`, and stops at a `called` or `unknown` row |
| `sed -n 335,360p packages/plugin-mln/src/engine.ts` | `payoutSchedule` returns `unavailable` when the final valuation term is not known; `evaluateNote` has no such gate |
| `sed -n 224,262p packages/plugin-mln/src/read.ts` | The `all` scope of `unverifiedPaths` names `dates.observation_schedule` unless a listed schedule is all `primary`, and `dates.final_valuation` when it is absent; the `metrics` scope keeps only each `initial`, the rounding, `call.level` and `barrier.level` |
| `sed -n 596,612p packages/store/src/store.ts` | `latestCloseDates` returns any stored date on or before `asOf`, with no lower bound |
| `sed -n 1300,1310p schemas/mln-terms/0.2.json` | A ticker is `^[A-Z][A-Z0-9.]{0,9}$`: up to ten characters, so a nine-character token and each of the four copy words fit |
| `sed -n 221,226p docs/proposals/0001-product-research.md` | "Unverified inputs never escalate past in-app, except A4 (a possible call) and A8 on an observation date" |
| `sed -n 88p AGENTS.md` | "Every engine or alert claim has at least three mutants that the suite kills, including each boundary" |
| A one-off script in the PM's receipts (`f5-jump-vs-step.mjs`), `b = 3/5` in whole percents: 59%, 67%, 66% under `a4024f2`'s jump rule and under the stepwise rule | `jump 59%:below(fires) 67%:watch 66%:elevated(fires)`; `step 59%:below(fires) 67%:elevated 66%:elevated` |
| The PM's script, days from `2026-12-16` and `2026-12-17` to `2027-02-15` | 61 and 60 |
| `git show a4024f2:docs/specs/s05-alert-evaluator.md \| sed -n '134p;161p'` | `observations` came from `payoutSchedule`, which lists every theoretical date after a call, and A3 ran "for each observation with a known `date`" |
| `grep -n twelve` on the PR body | The opening summary said "twelve trading-day counts"; the table and the script give seven |

## Per finding

| Pass 1 # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F1 | High | accept | Reproduced: `g11-estimated-stop` has no row for its planning date, and the engine stops there. S2's result, call and missing-close rows on an estimated date cannot come from `alertView`. | S2: the result, call and missing-close cases sit on a `primary` date; the estimated date gets only reminders, capped at Info; one row is the `estimated-date` stop, which fires nothing. AC8 adds `g11-estimated-stop`. A8's missing check covers evidenced dates only, and says a planning date is A9's. |
| F2 | High | accept | Reproduced: `g01-called-first` is `called` with `next` null, while `payoutSchedule` still lists later dates. | Decision 15: a `called`, `final-fixed` or `matured` status ends A1 and A3's reminders, and `called` or `matured` ends A8's stale check and A9. Reminders come from the evaluation's `next`, never from a list of dates. S2's 2027-02-22 row and AC8's `g01-called-first` case test it. |
| F3 | High | accept | Reproduced by reading: without the final valuation term `payoutSchedule` is unavailable and `evaluateNote` is not, and `a4024f2` gated the whole view on both. | Decision 13: the view carries the evaluation and the metrics with their own availability, and `payoutSchedule` is not read. AC8 adds `g02-called-second` without `dates.final_valuation`. |
| F4 | High | accept | Reproduced by reading: the unavailable view had no observations, and `latestCloseDates` cannot show a close on a past date once a later one exists. | A8's missing check reads observation dates from core's `observationSchedule` and the final valuation term, and close presence by exact date from the input's `closes`, so it runs when the engine cannot. It is skipped with `schedule-unavailable` when the schedule is, and a planning date is not an observation date for it. |
| F5 | High | accept | Reproduced with the script, above. | Decision 8 and A1's hysteresis: a rise steps one band at a time while `w` passes the current band's exit, and stops at the raw band. Sequence S1b freezes the partial rise, the reversal and a rise through every exit. |
| F6 | High | accept | Reproduced: `latestCloseDates` has no lower bound, and `a4024f2`'s `tradingDaysAfter(L, asOf) > 3` is false for `null`. | Trading days: "every caller below says what `null` means for it". A8: fresh only when the count is a number of 3 or less. The windows: a number from 0 to 5. Reminders: nothing when `n` is `null`. Evaluation lists the checks and their order. Decision 9: A1, A3, A4 and A8 wait for a trading day, frozen with 2027-01-16 and 2027-01-18. |
| F7 | High | accept | Reproduced from the catalog line, above. A T−1 High on a `document` date was possible, and A1's cap read a list that could name payout paths. | Decision 10: a firing is capped by the provenance of its own inputs. A1 reads S03's metrics scope and `dates.maturity`; an A3 reminder its date's own term; an A3 result and A4 the observation's inputs, defined in Evaluation. S03's evaluation-wide list is not a cap input, since on an estimated schedule it always names `dates.observation_schedule`. A9 and A10 keep the Highs the catalog gives them. S2's estimated rows and the honesty test check it. |
| F8 | Medium | accept | Reproduced by reading `a4024f2`'s Evaluation: one state check, no reason order, and order fixed only for firings. | Evaluation: the reasons, their order, the state's shape rules, `state-other-note` and `state-other-calendar` (Decision 16), and code-unit order for every list in the result and state. AC7 covers each shape rule. |
| F9 | Medium | accept in part | The anchor is now Beni's R80.2, which keeps the first call observation; `dates.final_valuation` joins the critical terms. The snooze and the sparse traces reproduce as undefined at `a4024f2`. | A9: the snooze is `{ setOn, until }`, stored with its effective end, inclusive, so it never slides; a High folds the weekly Notice due that day. Frozen: a sparse trace, a first run and a snooze trace. |
| F10 | Medium | accept | Reproduced: 61 and 60 days, above. Info at 61 left no way to the High. | A10's state keeps the candidates and the highest severity delivered: a new candidate set fires again, and an Info upgrades once to High. Frozen: 2026-12-16, 2026-12-17 and the new set on 2026-12-20. A10 never treats a candidate as the value. |
| F11 | Medium | accept | Reproduced by reading: keys were unique within one result only, and a result had no tie to its reminders. | Decision 16 and `Firing.thread`: keys carry the event's date and are unique over the note's history; a result, a call and a missing close share `obs:<date>` with the reminders. `alertView` and `evaluateAlerts` take one closes snapshot. Delivery stays S06's. |
| F12 | Medium | accept | Reproduced by reading the Text table at `a4024f2`. | A8's stale text names barrier alerts; the Below title drops "today"; `<obs>` names call, final and unnumbered observations; a row with a `null` worst fires no result; percentages truncate, frozen with `177/2000` → `8.8%` and `5999/10000` → `59.9%`. The PM changed half-up to truncation because half-up printed S1's 59.99% Below as `60.0%`. |
| F13 | High | accept | Reproduced from the ticker pattern, above. | Decision 17 and Text: the safe-ticker test, with `underlying <i>` in its place. The honesty test adds the four copy words, a nine-character ticker with a valid check digit computed at run time, and a ticker equal to an identifier. |
| F14 | High | accept | Reproduced by reading: a first run at 74% fires Watch, which the old honesty line forbade. | The honesty test runs from a state a run returned; a first run's band is an entry. S1c freezes it. |
| F15 | High | accept | Reproduced: the three predicate mutants survive `a4024f2`'s rows, and `AGENTS.md:88` sets the floor per claim. | New frozen rows at each boundary (S1 on 2027-01-22 at exactly 5, S2's windows of 5 and 6, A10 at 61 and 60, the exits at all three barriers), and the mutation floor per claim, each required mutant with the row that kills it. |
| F16 | Medium | accept | Reproduced: the reference test has `NEGATIVES`, `listedProductSources`, counted stubs and `sameTwice`, and AC10 required none. | AC10 requires each part of the reference, and import resolution for the adapter. AC8 names `g01-called-first`. |
| F17 | Medium | accept | Reproduced, above. | The PR body: seven trading-day counts (now eight, with the holiday pair), and the clock times say the command that printed them (`date '+%H:%M:%S %Z'` in the same shell). |
| F18 | Medium | accept, no change here | Reproduced: `grep -c -i demo README.md` prints `0`. This is idea 50 (`docs/v0.1.0-ideas.md:46`), which already asks when the check starts to apply; `.claude/skills/**` is a sensitive path and outside this PR. | Nothing in this PR. Idea 50 carries it. |

## What the re-read gets

Codex re-reads the commit that adds this brief, at the head that `git ls-remote` shows for `docs/s05-spec`, by R80.1, and checks each fix above against its finding. Decisions 8 to 13 and 15 to 17 stay the PM's, open on their merits.
