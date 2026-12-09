# Pass 1.5 brief: PR #80 (S05 alert evaluator, spec)

Written by the PM on 2026-12-05 (America/New_York), after reading Codex's Pass 1 comment, [7442757397](https://github.com/BeniCheni/keel/pull/80#issuecomment-7442757397), at head `a4024f282365b66f27d664bcb51c13d333ed636a`, and Beni's two rulings below. Like the Pass 0 brief, it lives in the PR, in the commit that revises the spec (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-80-pass-1.5.md`). Codex receives it for the re-read.

Pass 1 gave the plan challenge, found 10 High and 8 Medium, F1 to F18, and committed nothing (`git ls-remote https://github.com/BeniCheni/keel.git refs/heads/docs/s05-spec` printed `a4024f2` before the PM's fix). The PM reproduced all eighteen and accepts all eighteen. Seventeen are fixed in the spec or the PR body in one Claude commit, the one that adds this brief; F18 needs no change here, since idea 50 already carries it. None is rework for a builder: the spec is the PM's.

## Beni's rulings

Both were given on 2026-12-05 at about 15:40 EST in the PM's session, on the question card, which Codex cannot see.

- **R80.1, "Codex re-reads (Recommended)"**, to the review depth Pass 0 asked about: Codex re-reads each fix commit until one finds the spec mergeable, with no Pass 2 or Pass 2.5, as R60.3 gave PR #60.
- **R80.2, "First call observation (Recommended)"**, to which observation A9's two Highs count from: `dates.first_call_observation`, as story 6.5 says, rather than the first observation whose date is still a planning date. The spec records it as Decision 14.
- **R80.3, "Post as is (Recommended)"**, given on 2026-12-06 at about 10:08 EST on the same card, after Codex stopped re-read 2 unposted because `main` moved from `fa49e2f` to `01d4c03` (PR #81, records only). Codex posted its review of `55a8044` against `fa49e2f` with a note on the move, and the PM merges `main` into #80 with the next fix commit.
- **R80.4, "Re-read 9 last (Recommended)"**, given on 2026-12-06 at about 17:15 EST on the same card, after re-read 8: Codex's re-read 9 of `61c0841` is the last. The PM fixes whatever it finds with no re-read 10, anything left goes into the S05 build brief, and Beni decides the merge.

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

## After re-read 1

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 1, [7445457434](https://github.com/BeniCheni/keel/pull/80#issuecomment-7445457434), at head `1dc09c45e645e2baa3259526ed0a621f5a1ca0c5`. It found F1, F2, F3, F5, F10 and F16 fixed; F4, F6 to F9, F11 to F15 and F17 open in part; F18 open; and two new findings, F19 (High) and F20 (Medium). The PM reproduced each open and new finding and accepts all of them. All but F18 are fixed in one Claude commit, the one that adds this section; F18 stays with idea 50.

### Probes

Each ran in this session in the PM's clone of PR #80 at `1dc09c4`, after `pnpm install --frozen-lockfile --offline`. The engine probes are a script in the PM's receipts (`reread1-probes.mts`) that imports `@keel/core` and `@keel/plugin-mln` from the clone; the frozen values come from the script the PR body prints.

| Probe | Result |
| --- | --- |
| `evaluateNote` on `g01-called-first` at `2031-02-26`, its `primary` final valuation date; its closes on that date | `called`, one row `call:2026-09-01:called`, `next` null; 0 closes. Under `1dc09c4`'s A8, the final date is evidenced and in the window, so it would raise a Critical for each member (F19) |
| `observationSchedule` and `evaluateNote` on `g12-listed-after-final` at `2031-03-03` | listed, 19 entries, the last (index 18) `2031-03-03` `primary`, after the final valuation `2031-02-26`; the evaluation is `unavailable`, `listed-after-final-valuation` index 18. `1dc09c4`'s A8 took index 18 as an observation date (F4) |
| `observationSchedule` on `g01-called-first` with `call.frequency` `unknown` | `unavailable`, `input-unknown` for `call.frequency`, while `dates.final_valuation` stays `primary`. `1dc09c4` skipped the whole missing check (F4) |
| `evaluateNote` on `g01-called-first` with `premium.rate_per_year` at `document` | `called`, payout `104250`, `unverified` names `premium.rate_per_year`; the rate is not among `1dc09c4`'s observation inputs, so A4's amount printed unqualified (F7) |
| `sed -n 69,71p;222p packages/plugin-mln/src/engine.ts` | `callMonths` is `nonCall + scheduleIndex × step`; `buildRow` replaces the worst member only on a strictly lower ratio, so the first member listed wins a tie (F7, F8) |
| `sed -n 49,70p tools/tripwire/scan.mjs` | the tripwire splits text into maximal runs of letters and digits and tests each 9-character run; `1dc09c4`'s safe-ticker test looked only at the whole ticker (F13) |
| `observationSchedule` on `g01-called-first`; trading days from `2026-11-30` to `2026-12-01` | `0:2026-09-01:primary 1:2026-12-01:estimate`; 1. At `1dc09c4` AC8 ran at `2026-12-01` itself, where no reminder can fire, so a schedule-reading mutant survived (F15) |
| The frozen-values script, new rows | `tradingDaysAfter` `null` for `2027-02-30`, `2027-1-25`, `2061-01-03` before `2027-01-04`, and `2060-12-29` to `2061-01-03`; `0` for `2027-01-22` to `2027-01-14`; `inWindow` true at 0 and 5, false at 6 and for a date after `asOf`; `6004/10000` and `6005/10000` both `60.0%`, `6004/10000` Below at `b = 6005/10000`; S1d fires Watch on 2027-03-09 after a stale first run; A9's regressed trace fires no second T−30; A10's keys `:1` to `:4` |
| `sed -n 27,28p docs/specs/s05-alert-evaluator.md` at `1dc09c4` | Decision 11 promised one desktop notification a month, which S2's capped T−1 row contradicts and which is a delivery budget (F20) |
| `sed -n 168p docs/specs/s05-alert-evaluator.md` at `1dc09c4` with the A9 snooze row | every state date had to be on or before `prior.asOf`, and the frozen snooze is set on `2027-01-05`, after the `2027-01-04` run (F9) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F4 | High | accept | Reproduced: the probes above for `g12-listed-after-final` and for an unavailable schedule. | A8: a schedule date counts only within the terms' bounds (on or after the first call observation, on or before the final valuation date, or maturity without one); the evidenced final valuation date counts whether or not the schedule is available, with `schedule-unavailable` still listed; a close must be dated exactly `d`. Frozen: the three rows of "A8's observation dates" and S2's 2027-01-29 missing row with later closes present. |
| F6 | High | accept | Reproduced: AC2 and AC4 had no malformed endpoint and no `next` past the calendar. | Trading days: `null` takes precedence over `0`; frozen malformed and outside-calendar rows, and `inWindow` rows. S2: a live `next` on `2061-01-03` at `2060-12-29` fires no reminder. AC2 and AC4 name them. |
| F7 | High | accept | Reproduced: the premium-rate probe above. | Evaluation names A4's payout inputs (`premium.rate_per_year`, `premium.accrual`, `call.non_call_months`, `call.frequency`). A4 keeps High; "appears met" reads the observation's inputs, and the amount is marked provisional, with paths, when a payout input is unverified. Text and S2's `premium.rate_per_year` row freeze it. |
| F8 | Medium | accept | Reproduced: `as-of-invalid` skips the checks that read `asOf`, so all reasons cannot hold at once; the tie rule above makes member order meaningful. | Evaluation names the skipped checks. "Invalid input" freezes the two largest compatible sets, and AC7 asserts them. Only the order of `closes` and of a conflict's candidates is promised not to matter; members' order is part of the terms and `rows` come in date order. The honesty test shuffles only those two. |
| F9 | Medium | accept | Reproduced: the snooze row above, and `1dc09c4`'s reset cleared both flags. | A snooze's dates are exempt from the `prior.asOf` bound and need `setOn ≤ asOf`. On verification A9 clears only the snooze and keeps `lastNotice`, `high30` and `high7`. Frozen: the verified-then-regressed trace. |
| F11 | Medium | accept | Reproduced by reading: two candidate sets at one path, severity and date shared `A10:<path>:<severity>:<asOf>`. | Decision 16: two firings share a key only when they report the same fact. A10's state is `{ fired, conflicts }`, and its key is `A10:<path>:<number>`, a count that never repeats; values stay out of keys. Frozen: two runs on 2026-12-20, keys `:3` and `:4`. |
| F12 | Medium | accept | Reproduced: `6004/10000` and `6005/10000` both print `60.0%`. | Text: truncation never prints above the level measured; two ratios can print alike at a barrier that is not a whole tenth of a percent, so bands use exact ratios and the title names the band. Frozen in the percentage list. |
| F13 | High | accept | Reproduced: the tripwire's tokens above; a 9-character check-digit-valid run plus a period fits the ticker pattern. | Decision 17 and Text: the CUSIP test applies to each maximal run of letters and digits. The honesty test adds that ticker, computed at run time, and the mutation floor names the whole-ticker mutant. |
| F14 | High | accept | Reproduced: a stale first run carries None, and a fresh run at a higher ratio inside Watch fires. | The PM's policy: a stale run measures nothing, so the first measured run after it is an entry. A1 says so; S1d freezes both a stale first run and a measured run before the stale one. The honesty test now compares with the latest run that measured a band. |
| F15 | High | accept | Reproduced: S2's only called row is all `primary`, and AC8's `g01` case ran on a date where no reminder can fire. | A4 gains a called row whose date's term is `document`. A3's reminders read only `next`, with no status check of their own, and the mutant is a reminder read from the schedule, killed by AC8's `g01` case on 2026-11-30. One shared `inWindow` predicate serves A3, A4 and A8, with both ends frozen for each. |
| F17 | Medium | accept | Reproduced: the body's clock times came from a command that prints the current time. | The PR body drops historical clock times and cites timestamped verify logs in the PM's receipts instead. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F19 | High | accept | Reproduced: the `g01-called-first` probe above. | Decision 15 and A8: when the evaluation is `called`, no date after the called row's is a candidate. Frozen: `g01-called-first` at `2031-02-26` fires nothing. |
| F20 | Medium | accept | Reproduced: the Decision 11 line above. | Decision 11: A3 contributes at most one High per observation, none when the T−1 reminder is capped; the monthly budget is S06's. |

### What re-read 2 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`.

## After re-read 2

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 2, [7459630613](https://github.com/BeniCheni/keel/pull/80#issuecomment-7459630613), at head `55a804430aecf4b6d28f576f2e52e5f3286794d1`. It found F1 to F3, F5, F6, F8 to F10, F14, F16, F19 and F20 fixed; F4, F7, F11 to F13, F15 and F17 open in part; F18 open; and one new finding, F21 (High). The PM reproduced each open and new finding and accepts all of them. By R80.3 the PM first merged `main` (`01d4c03`) into the branch in its own Claude commit; the one conflict, a `docs/README.md` row, keeps `main`'s PR #78 row and adds the S05 row. The spec fixes are in the next Claude commit, the one that adds this section.

### Probes

Each ran in this session in the PM's clone of PR #80, after `pnpm install --frozen-lockfile --offline`, with a script in the PM's receipts (`reread2-probes.mts`) that imports `@keel/core` and `@keel/plugin-mln` from the clone. Its output on both Nodes is identical.

| Probe | Result |
| --- | --- |
| `g01-called-first`'s members, and its latest close on or before `2031-02-26` | 4 members, `ALFA`, `BRVO`, `CHRL` and `DLTA`, each with its latest close on `2026-09-02`; the frozen row said three (F4, F15) |
| `observationSchedule` on `g01-called-first`, and with `call.frequency` `unknown` | estimated (no `dates.observation_schedule`); `unavailable`. `noteMetrics` stays available, dated `2026-09-02`, so A1 is suppressed as stale, not skipped |
| `evaluateNote` on `g01-called-first` with `dates.final_valuation` `2031-03-04`, after maturity `2031-03-03`, at that date | `unavailable`, `final-valuation-after-maturity` and `final-valuation-off-cycle`. At `55a8044` A8 took the evidenced final date with no bound, so it would raise a Critical for each member on a date S03 refuses (F4) |
| `evaluateNote` on `g02-called-second` with its first two listed dates and no final valuation term, at `2026-11-30` | `live`, `next` kind `observation`, `scheduleIndex` 1, `2026-12-01`, evidenced. At `55a8044` the Text section named `Observation <k>` only for kind `call`, so this T−1 reminder had no title (F12) |
| `evaluateNote` and core's `verificationSummary` on `g11-estimated-stop` at `2026-12-15` | `unknown`, `estimated-date` at index 1, `2026-12-01`; first call observation `2026-09-01` `primary`. `verificationSummary` names only `dates.observation_schedule`, which `55a8044`'s A9 list left out when absent, so A9 sent nothing for a note A8 said A9 covers (F21) |
| `g03-live`'s `barrier.observation`, and A1's copy at `55a8044` | `final`, `primary`. The `notMeaning` sentence read the value whatever its status, and the term is not among A1's cap inputs (F7) |
| `node -p 'Number.isSafeInteger(2**53 - 1) && !Number.isSafeInteger(2**53) && 2**53 + 1 === 2**53'` | `true`. At `55a8044` `a10.fired` only had to be a whole number, so at 2^53 the next number repeated a key (F11) |
| A8's keys, threads and state at `55a8044` | `A8:stale:<ticker>:<asOf>`, `A8:missing:<d>:<ticker>` and `<d>:<ticker>` carried the raw ticker, which the safe-ticker test screens only in text (F13) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F4 | High | accept | Reproduced: the member count and the after-maturity probe above. | A8: the final valuation candidate takes the same bounds, on or after the first call observation and on or before maturity, and an after-maturity date is not a candidate. Decision 13 now names A8's date sources: `observationSchedule` and the terms' own `dates`, inside A8's bounds. Frozen: the unknown-frequency row names four members with their keys, and a new row puts the final date after maturity. |
| F7 | High | accept | Reproduced: the `barrier.observation` probe above. | Text: A1's `notMeaning` prints the final-only sentence only when `barrier.observation` is `final` and `primary`. Frozen: S1's `barrier.observation` variant; AC6 asserts both statuses; the mutation floor names the mutant. |
| F11 | Medium | accept | Reproduced: the safe-integer probe above. | Decision 16, Evaluation and A10: `a10.fired` must be a safe integer, and when the next number would pass 2^53 − 1 A10 fires nothing, lists `counter-exhausted` and returns `a10` unchanged. Frozen: a prior count of `9007199254740991` and the `state-invalid` row at `9007199254740992`. |
| F12 | Medium | accept | Reproduced: the two-date `g02-called-second` probe above. | Text: `Observation <k>` covers kinds `call` and `observation`. Frozen: "Observation names on golden terms", asserted in AC6 and AC8. |
| F13 | High | accept | Reproduced by reading A8's grammar at `55a8044`. | Decision 17 and A8: keys, threads and the state name a member by its 1-based position, `m<i>`, never its ticker; the state's shape checks the position. The honesty test asserts no key, thread or state string holds a member's ticker, with the adversarial members made to fire both stale and missing. |
| F15 | High | accept | Reproduced: the unmutated row was wrong (F4). | The row is corrected, and the Mutation floor says each named test passes on the unmutated build before its mutant counts as killed. New mutants: the final candidate unbounded by maturity, a ticker in A8's keys, the counter bound removed, an estimated schedule counted as verified, the observation name, and A1's `notMeaning` on an unverified term. |
| F17 | Medium | accept | Reproduced: the body's claim covered values its arithmetic script does not compute. | The body prints two scripts and says which values each computes: the arithmetic script for bands, percentages, trading days and the built sequences, and the engine probe for every row on golden terms. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F21 | High | accept | Reproduced: the `g11-estimated-stop` probe above. | New Decision 18: for A9, `dates.observation_schedule` is verified only when listed, not empty and all `primary`, as `verificationSummary` counts it, so a note on an estimated schedule gets the weekly Notice until its schedule is listed. A9's critical terms say so; A8 says A9 covers planning dates for that reason. Frozen: `g11-estimated-stop` fires the weekly Notice with no escalation; the unknown-frequency `g01` row's Notice names two paths. S2 now says AC4 compares A3, A4 and A8 only, and test-built terms default to a listed, all-`primary` schedule. Decision 14's first-call anchor is unchanged. |

### What re-read 3 gets

Codex re-reads the two commits after `55a8044` (the merge of `main` and the fix commit that adds this section), by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 3

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 3, [7460155308](https://github.com/BeniCheni/keel/pull/80#issuecomment-7460155308), at head `177fcd39de854be377d8763e673cf0d53f9f0e39`. It found F1 to F3, F5 to F12, F14 to F16 and F19 to F21 fixed; F4, F13 and F17 open in part; F18 open; and one new finding, F22 (High). The PM reproduced each and accepts all of them. The fixes are in one Claude commit, the one that adds this section.

### Probes

Each ran in this session in the PM's clone of PR #80 at `177fcd3`. The golden-terms probe the PR body prints (`reread2-probes.mts`) gains the cases below; its output on both Nodes is identical.

| Probe | Result |
| --- | --- |
| Codex's F4 reproduction: `g12-listed-after-final` with its final valuation date at `2031-03-05` and its last listed date at `2031-03-04`, `evaluateNote` and `noteMetrics` at `2031-03-04` with no closes | index 18 `2031-03-04` `primary`, maturity `2031-03-03`; `unavailable`, `final-valuation-after-maturity`, `listed-after-maturity` (index 18) and `final-valuation-off-cycle`; metrics `unavailable` (`no-close`); no critical term unverified. At `177fcd3` a listed date needed only to be on or before the final valuation date when one was stated, so A8 would raise a Critical for each member on a date after maturity (F4) |
| `node -p '/^[A-Z][A-Z0-9.]{0,9}$/.test("A8") && "A8:stale:m1:2027-01-22".includes("A8")'` | `true`: a valid ticker can equal fixed key syntax, so `177fcd3`'s substring assertion would fail a correct build (F13) |
| `g01-called-first` with its second ticker changed to the first | `loadTerms` refuses it (`duplicate-ticker`), so a ticker names one member within a note. At `177fcd3` A8's token was the member's place in the terms, which a reorder hands to another member (F22) |
| `evaluateNote` on `g03-live`, `g08-unknown-missing`, and `g02-called-second` with no final valuation term, each at its golden `asOf` | `live`, six `not-called` rows, `next` a call at `2028-03-01`; `unknown`, `close-missing` for `BRVO` on its fourth row; `called` on `2026-12-01`. The probe printed none of these at `177fcd3`, though the body said it covered every row on golden terms (F17) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F4 | High | accept | Reproduced: the first probe above. | A8: a schedule date must be on or before both the final valuation date and maturity when each is stated. Frozen: a fifth row of A8's observation dates, Codex's case, with no A8 missing; the mutation floor names the mutant. |
| F13 | High | accept | Reproduced: the second probe above. | The honesty test parses each member slot in A8's keys, threads and state by its grammar as `m<k>`, instead of searching for the ticker as a substring. Adversarial tickers `A8`, `M1` and `OBS` join the generated check-digit controls. |
| F17 | Medium | accept | Reproduced: the fourth probe above, and the body's F4 line said A8 never checks "a date S03 refuses", which is broader than its bounds. | The probe prints every AC8 golden case, and the body's F4 summary names the bounds A8 applies instead of S03's refusals. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F22 | High | accept | Reproduced: the third probe above, and by reading A8's `m<i>` at `177fcd3`. | Decision 16 and A8: a member's token is `m<k>`, its ticker's place in the state's `a8.members`, the tickers in first-listed order, appended and never removed, so a token stays with its ticker. Decision 17: the state holds tickers only there. The state's shape and order rules cover the list. Frozen: "A8 after a reorder", three runs; the mutation floor names the position mutant. |

### What re-read 4 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 4

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 4, [7460501005](https://github.com/BeniCheni/keel/pull/80#issuecomment-7460501005), at head `1b3ff80dd532aa3036234b7f200dcd036b11227a`. It found F1 to F16 and F19 to F22 fixed, twenty in all; F17 open in part; F18 open; and five new findings, F23 to F27 (one High, four Medium). The PM reproduced each and accepts all of them. The fixes are in one Claude commit, the one that adds this section.

### Probes

Each ran in this session in the PM's clone of PR #80 at `1b3ff80`. The two scripts the PR body prints gain the cases below; each prints the same output on both Nodes.

| Probe | Result |
| --- | --- |
| The frozen-values script's A1 simulation with `b` `3/5` on `2027-03-15` and `7/10` on `2027-03-16` | `79/100` is None at `3/5`; `4/5` is Watch at `7/10` (lines `7/8` and `77/100`) and fires. At `1b3ff80` the honesty test forbade any A1 firing on a rise, so a correct build would fail it (F25) |
| `evaluateNote` on `g05-final-fixed-par` with maturity moved to `2031-03-10`, at `2031-03-05`; its latest closes | `final-fixed`, `next` the maturity; every member's latest close `2031-02-27`, 4 trading days back. At `1b3ff80` A8's stale check ran there and its text promised that barrier alerts resume, though A1 had stopped for good (F26) |
| Sorting `members` after appending `TSAA` to `TSTA`, `TSTB`, `TSTC` | `TSAA` would take `m1`, whose `2027-01-22:m1` is already in `a8.missing`, so its Critical would be suppressed. At `1b3ff80` the frozen rows only appended tickers that sort last (F27) |
| A10 at `1b3ff80` with `TSTB`'s `initial` in conflict, before and after a reorder | the state remembered `underlyings.members[1].initial`; after the reorder the same conflict sits at `underlyings.members[0].initial`, an unseen path, and fires again (F23) |
| A10's `candidates` at `1b3ff80` | values from the terms file as strings; an `issuer` conflict can hold a value equal to a ticker, which Decision 17 said the state held only in `a8.members` (F24) |
| The golden-terms probe at `1b3ff80` | it printed no evaluation or metrics for `g01-called-first` at its golden `asOf`, nor for `g12-listed-after-final` with its built closes, though the body said it covered every row and AC8 case (F17) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F17 | Medium | accept | Reproduced: the last probe above. | The probe prints `g01-called-first` at `2026-09-01` (`called`; metrics dated `2026-09-01`) and the `g12-listed-after-final` row with every member at its initial level on `2031-02-26` (`unavailable`; metrics dated `2031-02-26`, worst `1/1`), and the `g05` case. The body says it omits the gate's run times, and that the clock times it does give are when Beni ruled. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F23 | Medium | accept | Reproduced by reading A10 at `1b3ff80`. | The member list moves to the state's top level, `members`, extended on every run before the rules. A10 remembers a conflict by its fact path, with a member's index replaced by its token (`underlyings.members.m2.initial`); keys and threads use it, text the current path. Frozen: the member conflict across a reorder. |
| F24 | Medium | accept | Reproduced by reading. | Decision 17: the state names members only by token outside `members`, and A10's `candidates` are terms values, whatever they hold; S06 stores the state beside the terms. |
| F25 | High | accept | Reproduced: the first probe above. | The honesty test's rise rule applies only when `b` is the same on both runs. Frozen: S1e, a verified barrier change that enters Watch on a rise; the mutation floor names band lines kept at the old barrier. |
| F26 | Medium | accept | Reproduced: the second probe above. | Decision 15 and A8: the stale check stops at `final-fixed` too; the missing-close check still runs. Frozen: the `g05-final-fixed-par` row under A8 stale; the mutation floor names the mutant. |
| F27 | Medium | accept | Reproduced: the third probe above. | A fourth row of A8 after a reorder appends `TSAA`, which sorts first, and asserts it takes `m4` while `m1` to `m3` keep their missing keys; the mutation floor names sorting. |

### What re-read 5 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 5

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 5, [7460936219](https://github.com/BeniCheni/keel/pull/80#issuecomment-7460936219), at head `8acc501909fc10a0f259b802c8faf8751436f65b`. It found twenty-five findings fixed (F1 to F16 and F19 to F27); F17 open in part; F18 open; and three new findings, F28 (High), F29 and F30 (Medium). The PM reproduced each and accepts all of them. The fixes are in one Claude commit, the one that adds this section; F29's is a new PM decision, Decision 19, open to challenge.

### Probes

| Probe | Result |
| --- | --- |
| `node -e 'const n=99999999+1; console.log(Number.isSafeInteger(n), /\d{9,}/.test("A10:dates.maturity:"+n))'` | `true true`: a valid count reaches nine digits, and at `8acc501` the honesty test forbade a nine-digit run in every field, keys included (F28) |
| `Term<string>[]` for `dates.observation_schedule` in `packages/core/src/terms/types.ts` | a listed entry carries only its value, status and source: nothing outside the value in conflict identifies it, so an insertion moves its index (F29) |
| `node -p '"Observation 2 on 2026-12-01".toLowerCase().includes("observation")'` | `true`: an issuer named `Observation` matches fixed copy, which `8acc501`'s rule "no field contains the issuer's value" would flag (F30) |
| `rg -n 'five day-by-day\|Both scripts print' pr-body.md` on body r6 | the opening list left out S1e, and "Both scripts print the new cases" covered the reorder cases, which neither script runs: they are tests built from the spec (F17) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F17 | Medium | accept | Reproduced: the last probe above. | The body's opening list names six sequences with S1e, and the body says which new case each script prints, and that the reorder and A10 cases are tests built from the spec. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F28 | High | accept | Reproduced: the first probe above. | The honesty test checks text fields and threads for long digit runs and parses each key by its grammar (real dates, member tokens, a decimal A10 number). Frozen: a prior count of `99999999` fires key `A10:dates.maturity:100000000`. |
| F29 | Medium | accept, with a decision | Reproduced: the second probe above. | New Decision 19: a listed entry is known by its index, so an insertion before a conflicted entry repeats its conflict once. Matching by candidates could merge two dates' conflicts and lose one, and the spec prefers one repeat to a lost alert. Frozen: the listed entry across an insertion, which fires twice. |
| F30 | Medium | accept | Reproduced: the third probe above. | The honesty test asserts the formatter never reads `issuer` or `identifiers`: a run-time marker appears in no field, and an issuer equal to the fixed word `Observation` gives firings identical to the marker run's. |

### What re-read 6 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 6

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 6, [7461691826](https://github.com/BeniCheni/keel/pull/80#issuecomment-7461691826), at head `cf4ab1dfd33d7bd2a2da2fb7b1978edb5531381e`. It found twenty-six findings fixed (F1 to F16, F19 to F28); F17, F29 and F30 open in part; F18 open; and two new findings, F31 (High) and F32 (Medium). The PM reproduced each and accepts all of them. The fixes are in one Claude commit, the one that adds this section.

### Probes

| Probe | Result |
| --- | --- |
| The frozen-values script's percentage rule on `1000000/1` at `cf4ab1d` | `100000000.0%`, a nine-digit run in `happened` for a valid call, which the honesty test forbids; with the grouping added, `100,000,000.0%` (F31) |
| `formatRatio(levelRatio(6000))` and `"barrier" in noteMetrics(...)` on `g03-live` | `3/5`; `false`: `noteMetrics` has no barrier field, so AC8's field-by-field copy could not cover `barrier` (F32) |
| Decision 19 at `cf4ab1d`, with an entry inserted before a conflicted one and holding the same candidates | the new `[2]` matched the remembered `[2]` and was suppressed, and the shifted `[3]` fired as new; a deletion could likewise let a shifted conflict inherit an index (F29) |
| `sed -n 231p docs/specs/s05-alert-evaluator.md` at `cf4ab1d` | "No text contains ... the issuer's name": an issuer named `Observation` makes the required g02 title break the rule (F30) |
| `rg -n 'neither script runs' pr-body.md` and the frozen-values script's `A10` lines | the script prints the dated `dates.maturity` trace, so the body's "neither script runs the A10 cases" was too broad (F17) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F17 | Medium | accept | Reproduced: the last probe above. | The body says the frozen-values script prints the dated A10 trace and the grouped percentages, and that the A10 member, change-of-length and counter cases are tests built from the spec. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F29 | Medium | accept | Reproduced: the third probe above. | Decision 19: a listed entry's fact path carries the list's length, `dates.observation_schedule[<i>]@<n>`, so any insertion or removal makes every listed conflict new for one run, and the counter carries on. Frozen: insertion of an equal conflict (both fire) and removal (fires again). |
| F30 | Medium | accept | Reproduced: the fourth probe above. | Text: the rule is about what is substituted. The issuer, an identifier, or a ticker equal to either is never substituted, and fixed copy equal to such a value is not a substitution. |
| F31 | High | accept | Reproduced: the first probe above. | Text: percentages group their whole part in threes with commas, as amounts do, keeping exact truncation. Frozen: `12345/100` and `1000000/1`, and the A4 row at `1000000/1`; the honesty test adds a ticker with a nine-digit run as the untrusted control. |
| F32 | Medium | accept | Reproduced: the second probe above. | `alertView`'s `barrier` is `formatRatio(levelRatio(terms.barrier.level.value))`, the projection `solveMetrics` uses, and AC8 asserts it separately (`3/5` for `g03-live`). |

### What re-read 7 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 7

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 7, [7462279577](https://github.com/BeniCheni/keel/pull/80#issuecomment-7462279577), at head `efd38ab4ba4f33c8b7622115ca04203244e4a381`. It found twenty-nine findings fixed (F1 to F16, F19 to F28, F30 to F32); F17 and F29 open in part, F29 raised to High; F18 open; and three new findings, F33 and F35 (High) and F34 (Medium). The PM reproduced each and accepts all of them. The fixes are in one Claude commit, the one that adds this section.

### Probes

`node reread7-probes.mts <clone>`, run on Node 24.22.2 and 26.13.0 at `efd38ab` with the same output on both.

| Probe | Result |
| --- | --- |
| A listed schedule of four entries, `[2]` in conflict; the next run inserts an equal conflict before `[2]` and drops the last entry | both lengths 4; under `[<i>]@<n>` only `[3]` fires and the new `[2]` is lost; a snapshot of the list changes, and with it both `[2]` and `[3]` fire (F29) |
| `g02-called-second` with `dates.observation_schedule[0]` at `document`, `evaluateNote` at `2026-12-01`; then that date corrected to `2026-09-02` | rows `2026-09-01` `not-called` and `2026-12-01` `called` (worst `DLTA` at `1289/1250`, `103.1%`), every other input `primary`; corrected, one row, `2026-09-02` `called`: the later call exists only because of the earlier date (F33) |
| `g03-live` at `2028-01-14`, with `barrier.observation` `continuous` or `final`, with no closes or its golden closes | `continuous`: `unsupported` (`barrier-continuous`) either way, with metrics `unavailable` (`no-close`) or available, so fresh closes never bring A1 back; `final` with no closes: `evaluated`, metrics `unavailable` (`no-close`) (F34) |
| The schema's ticker pattern, `^[A-Z][A-Z0-9.]{0,9}$` (`schemas/mln-terms/0.2.json`), on `OBSERVATION` and on a six-letter ticker | `false`, `true`: the `Observation` issuer case cannot also be a ticker equal to the issuer, so no required case isolates the issuer comparison (F35) |
| `rg -n 'no title or body carries\|neither script runs' pr-body.md` on body r8 | the opening says no title or body "carries" the issuer, which the Text rule no longer promises for fixed copy; the eighth commit's summary says neither script runs the A10 cases (F17) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F17 | Medium | accept | Reproduced: the last probe above. | The body's opening says no title or body substitutes an identifier, the issuer or an unsafe ticker; the eighth commit's summary names the A10 cases the scripts do not run and the dated trace the frozen-values script prints. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F29 | High | accept | Reproduced: the first probe above. | Decision 19: A10 keeps `a10.schedule`, the listed schedule as the last run saw it (each entry's sorted candidates, or its value), and forgets every remembered listed-entry conflict when the list differs in length or in any entry. A listed entry's fact path is its plain path again. Frozen: the insertion, removal, unchanged and same-length runs. The guarantee covers every change the evaluator can observe; statuses are not part of the list. |
| F33 | High | accept | Reproduced: the second probe above. | Evaluation: an observation's inputs include the own term of each earlier row's date, so a later A3 result is capped and a later A4 says "appears met" and lists the earlier path. Decision 10 says why an A3 reminder keeps only its own date's term. Frozen: the later call on an earlier unverified date, and S2's earlier rows pinned to `primary`. |
| F34 | Medium | accept | Reproduced: the third probe above. | Text: A8's stale `notMeaning` promises the pause only when nothing but the closes keeps A1 from running, and is empty otherwise. Frozen: the two `g03-live` stale rows. |
| F35 | High | accept | Reproduced: the fourth probe above. | Honesty test: a valid six-letter ticker built at run time equal to the issuer in lower case and to no identifier must print as `underlying <i>`; the mutation floor requires the issuer comparison's removal, and the identifier comparison's, to be killed. |

### What re-read 8 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 8

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 8, [7465852749](https://github.com/BeniCheni/keel/pull/80#issuecomment-7465852749), at head `92f7200e80081fef0039be67dacbd6263340493a`. It found thirty-two findings fixed (F1 to F16, F19 to F28, F30 to F35); F17 and F29 open in part; F18 open; and two new findings, F36 (High) and F37 (Medium). The PM reproduced each and accepts all of them. The fixes are in one Claude commit, the one that adds this section.

### Probes

`node reread8-probes.mts <clone>`, run on Node 24.22.2 and 26.13.0 at `92f7200` with the same output on both.

| Probe | Result |
| --- | --- |
| `g02-called-second`'s listed entries at `2027-03-01` and `2027-06-01` both replaced by a conflict between `2027-03-01` and `2027-03-02`, through `loadTerms` | the terms load; slots `[2]` and `[3]` hold equal entries; of 19 snapshot entries, sorting and removing duplicates leaves 18 and loses the order, so the state's sorted-and-unique list rule breaks Decision 19 (F29) |
| `g02-called-second` with `dates.observation_schedule[0]` at `document`, `evaluateNote` at `2026-11-30`; then that date at `2026-09-02` | `live`, `next` a call on `2026-12-01`, `scheduleIndex` 1, evidenced; corrected, `called` with `next` null: the T−1 High rests on the earlier date (F36) |
| `g03-live` at `2028-01-14` with `ALFA`'s close on `2028-01-14` and the others' on `2028-01-13`; then all on `2028-01-13` | every member fresh, yet metrics `unavailable` (`close-missing`) and the evaluation `unknown`; all on one date, metrics available, dated `2028-01-13`: S03 needs every member's close on the latest date any has one (F37) |
| `rg -n 'prints the engine facts behind every row' pr-body.md` on body r9, and the spec's Frozen values intro | the golden-terms probe is said to print every row on golden terms, but F33's and the `g03-live` stale rows come from the re-read 7 probe; the spec says "both scripts" (F17) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F17 | Medium | accept | Reproduced: the last probe above. | The body says which probe prints which golden rows; the spec's Frozen values intro names the four scripts. |
| F18 | Medium | accept, no change here | Unchanged: idea 50 carries it. | Nothing in this PR. |
| F29 | High | accept | Reproduced: the first probe above. | Decision 19 and the state's shape: `a10.schedule`'s outer list keeps the terms' order and its equal entries, and only each entry's candidates are sorted. Frozen: a second run on `2026-11-03` passed the five-entry state with `[2]` and `[3]` equal fires nothing and passes the shape check. |
| F36 | High | accept | Reproduced: the second probe above. The PM had kept reminders on their own date's term; Codex's case shows the reminder itself would not exist. | Decision 10 and A3: a reminder's inputs include the own term of each row's date, and a capped reminder says ` Unverified: <paths>.` in place of "The date is not yet verified". A1 rests on the same dates, for the same reason, with its own variant in S1. Frozen: the `2026-11-30` T−1 at Info on `g02-called-second`. |
| F37 | Medium | accept | Reproduced: the third probe above. | Text: the pause copy says until every underlying has a current close on the same date. Frozen: the staggered-closes rows on `g03-live`, A8 silent and A1 skipped `metrics-unavailable`, then metrics available on one date. |

### What re-read 9 gets

Codex re-reads the commit that adds this section, by R80.1, and checks each fix above against its finding, at the head that `git ls-remote` shows for `docs/s05-spec`. A move of `main` after the read starts is a note, not a reason to stop.

## After re-read 9

Written by the PM on 2026-12-06 (America/New_York), after reading Codex's re-read 9, [7466282359](https://github.com/BeniCheni/keel/pull/80#issuecomment-7466282359), at head `61c0841967b7507055578f01ed0e04d1f236279a`. It found thirty-three findings fixed (F1 to F17, F19 to F28, F30 to F35); F29, F36 and F37 open in part; F18 open; and one new finding, F38 (High). It marked F29, F36, F37 and F38 to be fixed in this spec before merge, and F18 to be carried into the S05 build brief. The PM reproduced each and accepts all of them. By R80.4 this is the last re-read: the fixes are in one Claude commit, the one that adds this section, and no re-read 10 follows.

### Probes

`node reread9-probes.mts <clone>`, run on Node 24.22.2 and 26.13.0 at `61c0841` with the same output on both.

| Probe | Result |
| --- | --- |
| `g02-called-second` with its `2026-12-01` listed entry at `unknown`, through `loadTerms`; the four-entry, five-entry and same-length snapshots of the frozen A10 trace with `[1]` empty, under a code-unit sort and a default sort | the terms load and the entry's snapshot is empty; every snapshot changes order under both sorts, so a sorting writer is caught, where the old trace's all-dated list kept its order (F29) |
| `g02-called-second` with `dates.observation_schedule[0]` at `document` and `barrier.level` `8000`, at `2026-09-01` | `live`, its one row `2026-09-01` `not-called` on `asOf` itself, and metrics available, worst `CHRL` at `9499/10000`, inside Watch: a row dated on `asOf` decides whether the note is live (F36) |
| `g03-live` at `2028-01-14` with every member's close on `2028-01-13`, then `ALFA`'s also on `2028-01-14` | metrics dated `2028-01-13`; then `unavailable` (`close-missing`): a complete earlier date does not restore metrics once any member has a later close (F37) |
| `g02-called-second` with both listed dates `primary` and `call.level` at `document` (`9500`), at `2026-11-30`; then `call.level` `5000` | `live`, row `2026-09-01` `not-called`, `next` a call on `2026-12-01`; at `5000`, `called` on `2026-09-01` with `next` null: the reminder rests on the earlier row's call level (F38) |

### Per finding

| # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F18 | Medium | accept, carried | Unchanged: idea 50 carries it, and Codex marks it for the build brief. | The S05 build brief gates the demo check on a demo entry point. |
| F29 | High | accept | Reproduced: the first probe above. | The return rule exempts `a10.schedule`'s outer list, as the shape rule already did. The frozen list has an `unknown` entry at `[1]`, whose empty snapshot entry moves under any sort, and the trace asserts the whole returned `a10.schedule` on each run. |
| F36 | High | accept | Reproduced: the second probe above. | Decision 10 says each row is on or before `asOf`, not before it. S1 gains a same-day variant: the earlier row dated `2027-01-05`, and each firing from that day on is Info. |
| F37 | Medium | accept | Reproduced: the third probe above. | The pause copy says "on the latest close date", defined in the Text table as the latest date, on or before `asOf`, on which any underlying has a close. Frozen: the complete earlier date plus one later close, a third staggered-closes row. |
| F38 | High | accept | Reproduced: the fourth probe above. | Decision 10 and A3: a reminder rests on each row's inputs, its date's own term and the terms that decided its outcome, not only its date. Frozen: the `call.level` T−1 at Info under Later rows on earlier unverified terms. |

### What happens next

By R80.4 no re-read 10 follows. Beni decides the merge. The S05 build brief carries F18, and the build's own review checks the implementation against this spec.

## After the merge

Added by the PM on 2026-12-06 (America/New_York), after Beni merged #80.

- Beni merged #80 at 18:27:10 EST on 2026-12-06 (23:27:10Z) as squash `9146e38`, from PR head `585f0e2` (`gh pr view 80 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`). `585f0e2` holds the PM's fixes for re-read 9's findings, which by R80.4 no re-read checked; the last head Codex re-read is `61c0841`, re-read 9's `input_sha` (`gh api repos/BeniCheni/keel/issues/comments/7466282359 --jq .body | grep input_sha`; `git log -2 --oneline 585f0e2`). The squash's tree equals the PR head's, `db32db2` (`git fetch origin pull/80/head && git rev-parse '9146e38^{tree}' '585f0e2^{tree}'`; the commits below need the same fetch).
- `verify` and the five other checks passed on `9146e38` (`gh api repos/BeniCheni/keel/commits/9146e38f6cc5af8b008843b9f89401608d8c1178/check-runs`), as they had on `585f0e2`.
- The squash message carries `Co-authored-by: Claude <noreply@anthropic.com>` and no other trailer (`git log -1 --format=%B 9146e38`). `AGENTS.md` (Merge gate) asks for a trailer for every vendor that wrote or reviewed, and Codex gave Pass 1 and nine re-reads, so `Co-authored-by: Codex <noreply@openai.com>` is missing. A merged commit is not rewritten; this line records it.
- In all: thirteen commits, all Claude's, one a merge of `main` (`git log --format='%h %an' 01d4c03..585f0e2`). Codex's Pass 1 and nine re-reads found F1 to F38, 21 High and 17 Medium at their latest severity, F29 raised from Medium to High in re-read 7. The PM accepted all of them and fixed all but F18, in the spec and, for F17, in #80's PR body as well. Beni's rulings R80.1 to R80.4 shaped the review; by R80.4, re-read 9 was the last.
- Owed: the S05 build brief, which carries F18 (idea 50: the demo check waits for a demo entry point), and, before a Fable build, the PM's check of the Fable share. The PM's working clone was removed after the merge.

## The records PR's merge

- **The merge:** this brief's records PR, #82, merged at 12:29:11 EST on 2026-12-07 (17:29:11Z) as squash `dc9fbb5`, from reviewed head `d24f3cd` (`gh pr view 82 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`).
  - Its parent is `9146e38`, #80's squash (`git rev-parse 'dc9fbb5^'`).
  - Its tree equals the reviewed head's: after `git fetch origin pull/82/head`, `git rev-parse 'dc9fbb5^{tree}' 'FETCH_HEAD^{tree}'` prints `6ff105d…` twice.
  - The squash changes 3 files, 17 insertions and 1 deletion (`git diff --shortstat dc9fbb5^ dc9fbb5`), and carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B dc9fbb5`).
- **CI on the push to `main`:** run 47879331540 is red, though nothing in the squash caused it. GitHub never gave its three macOS jobs a runner: both macOS cells and `swift` were cancelled with "The job was not acquired by Runner of type hosted even after multiple attempts". So `verify` failed, while both Ubuntu cells passed (`gh api repos/BeniCheni/keel/commits/dc9fbb5a6d02bbf4d86f893f0319d977acfb054b/check-runs`, and each cancelled run's `annotations`). Nobody re-ran it.
  - The same tree had six check-runs `success` on the reviewed head `d24f3cd`, after that authorized re-run (`gh api repos/BeniCheni/keel/commits/d24f3cd10c62c3a642535b5ce87f6a47bb953df0/check-runs`).
  - `main`'s next commit, `e426800` (#83), is green on all six.
- **The reviews:**
  - Its records cold read ([7488171493](https://github.com/BeniCheni/keel/pull/82#issuecomment-7488171493), Codex) found F1 and F2 (Medium), fixed in `d24f3cd`, and F3 (Low), fixed in #82's PR body.
  - Re-read 1 ([7489742967](https://github.com/BeniCheni/keel/pull/82#issuecomment-7489742967)) found F4 High: the reviewed head's macOS runner was never acquired. The failed jobs were re-run with Beni's authorization and passed.
  - Re-read 2 ([7490300031](https://github.com/BeniCheni/keel/pull/82#issuecomment-7490300031)), the last a records PR gets, found it "Mergeable now".
  - Findings: F1 to F4.

This merge line rides in PR #83's records PR.
