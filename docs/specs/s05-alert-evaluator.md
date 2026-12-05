# S05: Alert evaluator

- Status: drafted 2026-12-05 by the PM (Claude), on Beni's rulings of that day, recorded under Decisions: "Core rules, plugin adapter (Recommended)", "Prior state in, next out (Recommended)", "Relative to the barrier (Recommended)" and "Cut as proposed (Recommended)" at about 12:19 EST, and "Finished text in S05 (Recommended)" and "Frozen in the spec (Recommended)" at about 12:20 EST. It also carries S04's "Three slices (Recommended)" of 2026-11-24.
- Release: non-release slice toward `v0.1.0`. It starts only after this spec merges.
- Builder: Claude Code on Fable 5.2 High, a sensitive-path slice (`AGENTS.md`, Seats), in one draft PR on branch `s05/alert-evaluator`, with the pre-read on Opus 5.5 Extra High.
- Sensitive paths the build touches: `packages/core/**` (alert evaluation) and `packages/plugin-mln/**` (the adapter). This spec PR touches none.
- Design rung: none (no UI).
- Stories served: 6.1 (A1), 6.2 (A3), the first half of 6.3 (A4), 6.4 (A8), 6.5 (A9), and A10 from the alert catalog (`docs/proposals/0001-product-research.md`, Section 4). Story 6.7's parity rests on this slice: the check command (S06) and the app call the same function and get the same firings and text.

## Goal

Given one note's terms, its closes and the alert state from the previous run, keel can say, for one evaluation date, which of the six Milestone 1 Must alerts fire, at what severity, with finished text, and what state to keep for the next run. The function is pure: no clock, no file, no network. It fires only on structural thresholds, dates and data health, never on a rise alone, and it keeps the catalog's noise rules (one message per band entry, hysteresis, no repeat within five trading days) in tested code.

## Decisions

Rulings of Beni's settle 1 to 7. The rest are open to the plan challenge.

1. **Second of three slices.** By Beni's ruling "Three slices (Recommended)" of 2026-11-24 (S04, Decision 1), S05 is the pure alert evaluator for A1, A3, A4, A8, A9 and A10, and S06 is the check command and the sample launchd job.
2. **Core rules, plugin adapter.** By "Core rules, plugin adapter (Recommended)": `packages/core` owns every rule and takes a plain input, `NoteView`, for what only the payoff engine knows. `packages/plugin-mln` gains one function, `alertView`, that builds a `NoteView` from its engine. Core does not import the plugin; `AGENTS.md` names alert evaluation as core's.
3. **Prior state in, next state out.** By "Prior state in, next out (Recommended)": `evaluateAlerts` takes the state the last run returned (or `null` on a first run) and returns the firings and the next state. S06 stores the state; this slice stores nothing.
4. **A1's bands are relative to the barrier.** By "Relative to the barrier (Recommended)": with `b` the barrier level as a ratio, Watch is `w ≤ 5b/4` ("a further 20% fall would breach"), Elevated is `w ≤ 11b/10` ("9.1% more"), and Below is `w < b`. For a 60% barrier they are the catalog's 75%, 66% and 60%.
5. **Cuts.** By "Cut as proposed (Recommended)": A4's second half (no cash logged five business days after the expected payment) waits for positions and cash; A10 covers conflicts inside the terms file only, not a new document against stored values; channels, quiet hours, the digest and the budget meter go to S06. S05 delivers nothing.
6. **Finished text.** By "Finished text in S05 (Recommended)": each firing carries its finished text, built by one pure formatter in core, so the copy rules and the "appears met" and "provisional" wording are tested once.
7. **Frozen in the spec.** By "Frozen in the spec (Recommended)": the expected firing sequences are written under Frozen values and asserted in tests. Nothing lands under `fixtures/**/expected/**` or `fixtures/golden/**`.
8. **Hysteresis is relative too.** The catalog's "leave Watch at 78%" is 3 points above the 75% line at a 60% barrier, and 3 points is `b/20` there. Each band leaves at its own entry line plus `b/20`: Watch at `w > 13b/10`, Elevated at `w > 23b/20`, Below at `w > 21b/20`, which are 78%, 69% and 63% for a 60% barrier.
9. **Trading days come from core's exchange calendar.** S03 left "business-day arithmetic for alerts (T−5 and the like)" to a later slice. S05 adds one helper, `tradingDaysAfter`, over the `ExchangeCalendar` S02 built (`nyse-rules-1`). "Business day" in the catalog means a trading day on that calendar.
10. **The unverified cap follows the catalog's column.** The catalog's behavioural rules say unverified inputs never escalate past in-app, except A4 and A8 on an observation date. Its "stale or unverified" column states the treatment per rule: A1 fires as "provisional", in-app only; A3 says "estimated" in its text; A4 says "appears met"; A9 and A10 are about verification itself. So the cap to Info applies to A1 alone, and every other rule follows its own column.
11. **A3's result is a Notice; a call is A4's.** The catalog gives A3's reminders their severities (Notice at T−5, High at T−1) but not the result's. The result is a Notice, so a month with no call sends one desktop notification (T−1), inside the catalog's budget of two. A called observation fires A4 instead of an A3 result.
12. **A window, not a backfill.** A result (A3), a call (A4) and a missing close on an observation date (A8) fire only while the evaluation date is within five trading days after the observation date. A first run on a note with a long history reports only what falls in that window.
13. **A note the engine cannot evaluate fires nothing from A1, A3 or A4.** When the engine's result is unavailable or unsupported, those three rules are skipped and the result says why. A8, A9 and A10 still run, since they need no engine result.

## Scope

### Files

- `packages/core/src/alerts/types.ts`: the public types below.
- `packages/core/src/alerts/trading.ts`: `tradingDaysAfter`.
- `packages/core/src/alerts/evaluate.ts`: `evaluateAlerts` and the six rules, one function each.
- `packages/core/src/alerts/text.ts`: the formatter.
- `packages/core/src/index.ts`: exports the new public names.
- `packages/plugin-mln/src/alerts.ts`: `alertView`; `packages/plugin-mln/src/index.ts` exports it.
- Tests beside each file, `packages/core/src/alerts/alerts.honesty.test.ts` and `packages/core/src/alerts/alerts.purity.test.ts`.

No new dependency, no change to `packages/store`, `apps/**`, `schemas/**`, `tools/**` or any fixture.

### Public API

In `@keel/core`:

```ts
type Ratio = string; // a reduced fraction "p/q", as S03's output ratios
type Severity = "info" | "notice" | "high" | "critical";
type Band = "none" | "watch" | "elevated" | "below";

interface ObservationView {
  scheduleIndex: number | null; // S03's index; null for the final row
  kind: "call" | "final";
  date: string | null;          // ISO date, or null when not known
  estimated: boolean;           // true when S03 marks the date unevidenced
  result: null | {              // present only when date ≤ asOf and the engine has a row
    outcome: "called" | "not-called" | "final-above-call" | "final-at-or-above-barrier" | "final-below-barrier" | "unknown";
    worst: { ticker: string; ratio: Ratio } | null;
    payoutCents: number | null;
    missing: string[];          // tickers with S03's close-missing reason on that row
  };
}

type NoteView =
  | {
      kind: "view";
      asOf: string;
      barrier: Ratio;
      worst: { ticker: string; ratio: Ratio; date: string } | null; // S03 noteMetrics; null when unavailable
      observations: ObservationView[]; // every call observation, then the final row, by date
      unverified: string[];            // S03's unverified paths
      provisional: boolean;            // S03's provisional flag
    }
  | { kind: "unavailable"; asOf: string; reasons: unknown[] }; // the engine's reasons, passed through

interface AlertInput {
  terms: Terms;
  view: NoteView;
  latestCloses: { ticker: string; date: string | null }[]; // S04's latestCloseDates at asOf
  asOf: string;
}

interface AlertState {
  version: 1;
  asOf: string;
  a1: { band: Band; lastFired: { band: Exclude<Band, "none">; date: string } | null };
  a3: string[];   // keys fired, as "<date>:t5", "<date>:t1", "<date>:result"
  a4: string[];   // observation dates fired
  a8: { stale: string[]; missing: string[] }; // open stale tickers; "<date>:<ticker>" keys fired
  a9: { lastNotice: string | null; high30: boolean; high7: boolean; snoozedUntil: string | null };
  a10: string[];  // open conflict paths
}

interface AlertText {
  title: string;      // no amount, no identifier
  happened: string;   // no amount, no identifier
  notMeaning: string; // may be empty
  detail: string;     // may carry amounts; never in a notification body
  footer: string;     // the fixed footer below
}

interface Firing {
  rule: "A1" | "A3" | "A4" | "A8" | "A9" | "A10";
  key: string;        // unique within one result
  severity: Severity;
  text: AlertText;
}

type AlertResult =
  | {
      kind: "alerts";
      asOf: string;
      firings: Firing[];
      state: AlertState;
      suppressed: { rule: Firing["rule"]; key: string; reason: "stale" | "no-repeat" | "snoozed" }[];
      skipped: { rule: "A1" | "A3" | "A4"; reason: "engine-unavailable" }[];
    }
  | { kind: "invalid"; reasons: ({ code: "as-of-invalid" } | { code: "as-of-before-state"; stateAsOf: string } | { code: "outside-calendar"; date: string } | { code: "state-invalid" })[] };

function evaluateAlerts(input: AlertInput, prior: AlertState | null, calendar: ExchangeCalendar): AlertResult;
function tradingDaysAfter(from: string, to: string, calendar: ExchangeCalendar): number | null;
```

In `@keel/plugin-mln`:

```ts
function alertView(terms: Terms, closes: Close[], asOf: string, calendar: ExchangeCalendar): NoteView;
```

`alertView` calls S03's `evaluateNote`, `payoutSchedule` and `noteMetrics` and copies their fields; it decides nothing. `barrier` is the barrier level as a reduced ratio. `observations` lists every call observation and the final row from `payoutSchedule`, with `result` from the `evaluateNote` row of the same date when that date is on or before `asOf`. When `evaluateNote` or `payoutSchedule` is unavailable or unsupported, the view is `unavailable` with their reasons.

### Trading days

`tradingDaysAfter(from, to, calendar)` counts the dates `d` with `from < d ≤ to` that are neither a Saturday, a Sunday nor a closure in `calendar`. It returns `0` when `to ≤ from`, and `null` when either date is not a real ISO date or lies outside the calendar's years. "T−n" for an observation on date `d` means `tradingDaysAfter(asOf, d) = n`.

### Evaluation

`evaluateAlerts` first checks its inputs: `asOf` is a real ISO date inside the calendar's years and equals `view.asOf`; `prior`, when given, has `version` 1 and `prior.asOf ≤ asOf`. Any failure returns `invalid` with every reason, and no firing. Then it runs A8, A1, A3, A4, A9 and A10 in that order and returns the firings sorted by severity (critical, high, notice, info), then by rule, then by key, by code unit. On the same `asOf`, input and prior state, it returns the same result. Run again with its own returned state and the same input, it returns no firing and that same state.

"Unverified" means a term whose status is not `primary`, as in core's `verificationSummary`. Critical terms, for A9, are each member's `initial`, `dates.maturity`, `dates.first_call_observation`, `call.frequency`, every entry of `dates.observation_schedule` when it is present, `call.level`, `barrier.observation` and `barrier.below_barrier`.

### A8: stale data

- **Stale.** For each member's ticker, with `L` its `latestCloses` date: the ticker is stale when `L` is `null` or `tradingDaysAfter(L, asOf) > 3`. When a ticker becomes stale and is not in `prior.a8.stale`, A8 fires a Notice, key `stale:<ticker>`. While it stays stale it is kept in `state.a8.stale` and fires nothing more. When it is fresh again it leaves the list silently.
- **Missing on an observation date.** For each observation with a `result` whose `missing` is not empty, and `tradingDaysAfter(date, asOf) ≤ 5`, A8 fires a Critical for each missing ticker not yet in `prior.a8.missing`, key `missing:<date>:<ticker>`. This is never capped.

### A1: barrier proximity

- Skipped when the view is unavailable. Suppressed, with reason `stale`, when any member is stale under A8: the state's band is left as it was.
- With `w` the worst ratio and `b` the barrier: the raw band is Below when `w < b`, Elevated when `w ≤ 11b/10`, Watch when `w ≤ 5b/4`, and None otherwise. When `worst` is `null`, A1 does nothing and the band is unchanged.
- **Hysteresis.** With `p` the prior band: if the raw band is worse than `p`, the band becomes the raw band. If it is better, the band stays `p` until `w` passes `p`'s exit line (Watch `13b/10`, Elevated `23b/20`, Below `21b/20`, each "passed" when `w` is strictly above it), and then becomes the raw band. On a first run `p` is None.
- **Firing.** A1 fires only when the band becomes worse than `p`. It does not fire when, in addition, `lastFired` names a band at least as bad and `tradingDaysAfter(lastFired.date, asOf) < 5`; that is suppressed with reason `no-repeat`. The band still moves. `lastFired` changes only when A1 fires. Key `band:<band>`.
- **Severity.** High when `asOf` is on or after `dates.maturity` minus 12 months (S03's month arithmetic) and the maturity is known; Notice otherwise. Info, with the provisional wording, when `view.unverified` is not empty.

### A3: observation reminders and result

For each observation with a known `date`, with `n = tradingDaysAfter(asOf, date)`:

- `2 ≤ n ≤ 5` and key `<date>:t5` not fired: Notice.
- `n = 1` and key `<date>:t1` not fired: High.
- On or after the date, with a `result`, an outcome other than `called` and `unknown`, `tradingDaysAfter(date, asOf) ≤ 5` and key `<date>:result` not fired: Notice.

Skipped when the view is unavailable. An `estimated` date says so in the text. An `unknown` outcome fires no result; its missing closes are A8's.

### A4: call detected

For each observation whose `result.outcome` is `called`, `tradingDaysAfter(date, asOf) ≤ 5`, and date not in `prior.a4`: High, key `call:<date>`, never capped. When `view.unverified` is not empty the text says the call condition "appears met" and lists those paths. `detail` gives the expected payout from `result.payoutCents`. Skipped when the view is unavailable.

### A9: terms still unverified

While any critical term is unverified or in conflict:

- **Weekly Notice.** Fires when `prior.a9.lastNotice` is `null` or at least 7 calendar days before `asOf`, unless `snoozedUntil` is on or after `asOf` (then suppressed, reason `snoozed`). Key `unverified:weekly:<asOf>`.
- **Escalation.** With `F` the first call observation date when it is known and after `asOf`: a High at `asOf ≥ F − 30 days` once (`high30`), and another at `asOf ≥ F − 7 days` once (`high7`), whatever the snooze. On the same day both are due, only the T−7 one fires and both flags are set. Keys `unverified:t30` and `unverified:t7`.
- A snooze ends 14 days after it is set: a `snoozedUntil` more than 14 days after `prior.asOf` is read as `prior.asOf` plus 14 days. Setting it is the caller's job.

When every critical term is verified, A9 fires nothing and its state resets to `{ lastNotice: null, high30: false, high7: false, snoozedUntil: null }`.

### A10: conflict in the terms file

For each term path whose status is `conflict` and that is not in `prior.a10`: fires once, key `conflict:<path>`. High when the term is a date and any candidate date lies from `asOf` to `asOf` plus 60 days inclusive; Info otherwise. A path whose conflict is resolved leaves `state.a10` silently; a new conflict on it fires again.

### Text

Every firing's `footer` is exactly: `Information only, not advice. Your offering documents govern.` A percentage is `100 × ratio` rounded half-up to one decimal place and printed with one decimal and `%`. Amounts appear only in `detail`, as dollars with two decimals from cents. No text contains a CUSIP, an ISIN or the issuer's name. Text never uses "should", "buy", "sell" or "hold" (`AGENTS.md`, hard rule 12).

| Rule | `title` | `happened` | `notMeaning` |
| --- | --- | --- | --- |
| A1 Watch | `Worst-of in Watch band` | `<ticker> closed at <pct> of its initial level on <date>.` | `The barrier is tested only on the final valuation date.` when `barrier.observation` is `final`; empty otherwise |
| A1 Elevated | `Worst-of in Elevated band` | as Watch | as Watch |
| A1 Below | `Worst-of below the barrier today` | as Watch | as Watch |
| A1, provisional | the title above, then ` (provisional)` | as above, then ` Unverified: <paths, comma-separated>.` | as above |
| A3 T−5, T−1 | `Observation <k> of <N> on <date>` | `Observation <k> of <N> is in <n> trading days.` (`in 1 trading day` for T−1), then ` The date is estimated.` when it is | empty |
| A3 result | `Observation <k> of <N>: not called` (or `final: above call`, `final: at or above barrier`, `final: below barrier`) | `Worst <ticker> at <pct> on <date>.` | empty |
| A4 | `Call condition met on <date>` (`appears met` when unverified) | `Worst <ticker> at <pct>, at or above the call level.` then ` Unverified: <paths>.` when unverified | `keel does not wait for a mailed notice.` |
| A8 stale | `No recent close for <ticker>` | `The latest close for <ticker> is <L or "none">.` | `Other alerts for this note pause until closes are current.` |
| A8 missing | `Missing close on an observation date` | `No close for <ticker> on <date>, an observation date.` | `The outcome of this observation cannot be computed without it.` |
| A9 | `Terms not yet verified` | `<count> critical terms are not verified: <paths>.` | empty |
| A10 | `Conflicting values for <path>` | `The terms file has <count> values for <path>.` | empty |

`<k>` is the observation's place among all observations by date, starting at 1, and `<N>` their count. A4's `detail` is `Expected payout: $<dollars> per $1,000.00.`; every other `detail` is empty.

## Frozen values

Computed with exact fractions and core's `nyse-rules-1` calendar. The PR body prints the scripts.

### Bands, `b = 3/5`

| `w` | Raw band | Note |
| --- | --- | --- |
| `4/5` | None | |
| `3/4` | Watch | `5b/4`, on the line |
| `3001/4000` | None | just above |
| `33/50` | Elevated | `11b/10`, on the line |
| `3/5` | Elevated | `b` itself is not Below |
| `599999/1000000` | Below | |

Exits at `b = 3/5`: Watch leaves above `39/50`, Elevated above `69/100`, Below above `63/100`. At `b = 1/2` the lines are `5/8` and `11/20`; at `b = 7/10`, `7/8` and `77/100`.

### Trading days

| `from` | `to` | `tradingDaysAfter` |
| --- | --- | --- |
| `2027-01-14` | `2027-01-22` | `5` (skips 2027-01-18, Martin Luther King, Jr. Day) |
| `2027-01-21` | `2027-01-22` | `1` |
| `2027-02-11` | `2027-02-19` | `5` (skips 2027-02-15, Washington's Birthday) |
| `2027-01-14` | `2027-01-20` | `3` |
| `2027-01-14` | `2027-01-21` | `4` |
| `2027-01-22` | `2027-01-22` | `0` |
| `2025-12-31` | `2026-01-02` | `null` (before the calendar) |

### Sequence S1: A1, `b = 3/5`, maturity `2030-06-28`, all terms primary, closes current

| `asOf` | `w` | Band after | Fires |
| --- | --- | --- | --- |
| 2027-01-04 | `4/5` | None | — |
| 2027-01-05 | `3/4` | Watch | A1 Watch, Notice |
| 2027-01-06 | `77/100` | Watch | — (below the exit) |
| 2027-01-07 | `79/100` | None | — |
| 2027-01-08 | `37/50` | Watch | — (`no-repeat`: 3 trading days after 2027-01-05) |
| 2027-01-11 | `33/50` | Elevated | A1 Elevated, Notice |
| 2027-01-12 | `69/100` | Elevated | — (on the exit line, not above it) |
| 2027-01-13 | `7/10` | Watch | — (a rise) |
| 2027-01-14 | `5999/10000` | Below | A1 Below, Notice |
| 2027-01-15 | `4/5` | None | — |
| 2027-01-19 | `3/4` | Watch | — (`no-repeat`: 2 trading days after 2027-01-14) |
| 2027-01-20 | `4/5` | None | — |
| 2027-01-25 | `3/4` | Watch | A1 Watch, Notice (6 trading days after 2027-01-14) |

The same sequence with maturity `2027-12-31` fires each at High. With one member's `initial` at status `document`, each fires at Info with the provisional wording.

### Sequence S2: A3, A4 and A8 around one observation

A `NoteView` built in the test, with `b = 3/5` and four observations: calls on `2026-11-23`, `2026-12-22` and `2027-01-22` (estimated, so observation 3 of 4), and the final row on `2027-02-22`. Terms built in the test with every critical term `primary`, maturity `2027-03-01`, and every member's closes current through each `asOf`.

| `asOf` | Case | Fires |
| --- | --- | --- |
| 2027-01-13 | any | — (`n = 6`) |
| 2027-01-14 | any | A3 T−5, Notice, text says the date is estimated |
| 2027-01-15 | any | — (already fired) |
| 2027-01-21 | any | A3 T−1, High |
| 2027-01-22 | not called | A3 result, Notice |
| 2027-01-22 | called | A4, High; no A3 result |
| 2027-01-22 | one member's close missing | A8 missing, Critical; no A3 result |
| 2027-02-01 | called, first run (`prior` null) | — (`tradingDaysAfter` is 6, outside the window) |

### A8 stale, latest close `2027-01-14`

`asOf` `2027-01-20` fires nothing (3); `2027-01-21` fires the Notice (4); `2027-01-22` fires nothing more. A ticker with no close at all is stale on any date.

### A9, first call observation `2027-03-01`, one critical term unverified

Notices on `2027-01-04` and `2027-01-11`, none on `2027-01-10`; the T−30 High on `2027-01-30`; the T−7 High on `2027-02-22`. A first run on `2027-02-23` fires the T−7 High and the weekly Notice, and sets both flags.

### A10

`dates.maturity` in conflict between `2027-02-15` and `2027-02-16`: High at `asOf` `2027-01-04` (42 days), Info at `2026-11-01` (106 days). `call.level` in conflict: Info.

## Honesty tests (`alerts.honesty.test.ts`)

Each must fail against a planted fault, which the PR body names:

- A rise alone never fires A1: every sequence in which `w` never falls gives no A1 firing.
- No firing's text contains "should", "buy", "sell" or "hold" as a word, and every footer is the fixed footer.
- `title` and `happened` never contain `$`, a digit run of nine or more, or the terms' `identifiers` or `issuer` values, for every firing in every frozen case.
- An unverified input caps A1 at Info and never caps A4 or A8's missing close.
- The same input twice, the second with the first's state, gives no firing and the same state.
- Shuffling `latestCloses` and the order of `observations` changes nothing in the result.

## What S06 takes from this

S06 calls S04's reads, `alertView` and `evaluateAlerts`, stores `state` in the SQLite file, delivers each firing by severity, applies quiet hours and the digest, and exits non-zero when anything fired (story 6.7).

## Non-goals

A2, A5, A6, A7, A11 and A12. A4's payment reconciliation, and positions or cash. A10 against a new document or a stored value. Channels, notifications, quiet hours, the weekly digest and the budget meter (S06). Storing the state. Story 6.8's pre-commitment text. Connector errors (A8's Info case): there are no connectors. Any UI. Any change to S03's engine or S04's store.

## Acceptance criteria

Core tests run with `pnpm --filter @keel/core test`, plugin tests with `pnpm --filter @keel/plugin-mln test`.

| # | Criterion | Test file and what it asserts |
| --- | --- | --- |
| AC1 | Bands and exits hold | `alerts/evaluate.test.ts`: the band table and exits, deep-equal, at all three barriers |
| AC2 | Trading days hold | `alerts/trading.test.ts`: the trading-day table |
| AC3 | Sequence S1 holds | `alerts/evaluate.test.ts`: S1 day by day, firings and `suppressed` deep-equal, carrying state; and its High and Info variants |
| AC4 | Sequence S2 holds | `alerts/evaluate.test.ts`: every row of S2 |
| AC5 | A8, A9 and A10 hold | `alerts/evaluate.test.ts`: their frozen cases |
| AC6 | The text holds | `alerts/text.test.ts`: each row of the Text table, for one firing per row, deep-equal on all five fields |
| AC7 | Invalid input is refused whole | `alerts/evaluate.test.ts`: each `invalid` reason, alone and together, with no firing |
| AC8 | The adapter decides nothing | `packages/plugin-mln/src/alerts.test.ts`: for golden case `g03-live` and a called case, `alertView`'s fields equal the S03 results they copy; an unsupported note gives `unavailable` |
| AC9 | Honesty tests pass, and each can fail | `alerts.honesty.test.ts` under `pnpm verify` |
| AC10 | Purity | `alerts/alerts.purity.test.ts`, on the pattern of `schedule/schedule.purity.test.ts`: the new core files use no clock, randomness, console, locale or I/O, and import only relative files inside `packages/core/src`; `packages/plugin-mln/src/alerts.ts` imports only `@keel/core` and relative files, as S03's Purity says |
| AC11 | Nothing else changes | `git diff --stat origin/main...HEAD -- packages/store apps schemas tools fixtures` prints nothing; no `package.json` dependency field and no `pnpm-lock.yaml` line changes |
| AC12 | `pnpm verify` stays green | on Node 24.22.2 and 26.13.0; afterwards `git status --porcelain --untracked-files=all` prints nothing outside `node_modules`, and `KEEL_DATA_DIR` holds 0 entries |

## Mutation floor

At least three killed mutants per rule, listed in the PR body with the killing test (`AGENTS.md`). Required among them: `<=` in place of `<` at `b` (killed by `w = 3/5`); `<` in place of `≤` at `5b/4` and at `11b/10`; `≥` in place of `>` at each exit line; a weekday-only count in place of the calendar (killed by 2027-01-18); `≤ 5` in place of `< 5` in no-repeat; `≥ 3` in place of `> 3` in A8; `61` in place of `60` in A10; the unverified cap removed from A1, and added to A4; firing on a better band.

## Dependencies

S03's `evaluateNote`, `payoutSchedule` and `noteMetrics`, S02's calendar, S01's term statuses, and S04's `latestCloseDates` shape, all on `main`. No new package.

## Claims list (PR body)

The frozen tables, each with its test; the mutation table; `pnpm verify` on both Nodes; the scripts that computed the frozen values; and a line for each Decision the build reads differently, if any.
