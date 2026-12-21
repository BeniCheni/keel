# S05: Alert evaluator

- Status: drafted 2026-12-05 by the PM (Claude), on Beni's rulings of that day, recorded under Decisions: "Core rules, plugin adapter (Recommended)", "Prior state in, next out (Recommended)", "Relative to the barrier (Recommended)" and "Cut as proposed (Recommended)" at about 12:19 EST, and "Finished text in S05 (Recommended)" and "Frozen in the spec (Recommended)" at about 12:20 EST. It also carries S04's "Three slices (Recommended)" of 2026-11-24. Revised the same day after Codex's Pass 1 (the plan challenge), with Beni's ruling "First call observation (Recommended)" at about 15:40 EST (Decision 14); `docs/reviews/pr-80-pass-1.5.md` answers each finding. Revised again on 2026-12-06 after Codex's re-read 1; the same brief's section "After re-read 1" answers each finding still open. Revised a third time on 2026-12-06 after Codex's re-read 2, with `main` merged in by Beni's ruling "Post as is (Recommended)" (R80.3); the brief's section "After re-read 2" answers each finding still open. Revised a fourth time the same day after Codex's re-read 3, a fifth after re-read 4, a sixth after re-read 5, a seventh after re-read 6, an eighth after re-read 7, a ninth after re-read 8 and a tenth after re-read 9, the last by Beni's ruling "Re-read 9 last (Recommended)" (R80.4); the brief's sections "After re-read 3" to "After re-read 9" answer each finding still open. Amended 2026-12-20 by the builder (Claude), on the PM's brief, after the build (PR #83, squashed as `e426800`) and its follow-ups (PRs #86, #89, #93 and #100), to state which files merged beyond this spec's Scope: Beni's rulings "Yes, widen (Recommended)" of 2026-12-07 (`docs/reviews/pr-83-pass-0.md`) and "Drop DOM from core (Recommended)" and "Yes, six lines (Recommended)" of 2026-12-08 (`docs/reviews/pr-83-pass-1.5.md`), each quoted under Scope, with AC11 given a second form that replays the merged build on `main`, and AC8's row brought up to the two test files that now hold it. Beni's other rulings on the build, on readings where this spec is silent, stay in PR #83's records (the same two briefs).
- Release: non-release slice toward `v0.1.0`. It starts only after this spec merges.
- Builder: Claude Code on Fable 5.2 High, a sensitive-path slice (`AGENTS.md`, Seats), in one draft PR on branch `s05/alert-evaluator`, with the pre-read on Opus 5.5 Extra High.
- Sensitive paths the build touches: `packages/core/**` (alert evaluation) and `packages/plugin-mln/**` (the adapter), and as merged also `apps/ios/**` (the rebuilt `core.js`, under Scope). This spec PR touches none.
- Design rung: none (no UI).
- Stories served: 6.1 (A1), 6.2 (A3), the first half of 6.3 (A4), 6.4 (A8), 6.5 (A9), and A10 from the alert catalog (`docs/proposals/0001-product-research.md`, Section 4). Story 6.7's parity rests on this slice: the check command (S06) and the app call the same function on the same inputs and get the same firings and text.

## Goal

Given one note's terms, its closes and the alert state from the previous run, keel can say, for one evaluation date, which of the six Milestone 1 Must alerts fire, at what severity, with finished text, and what state to keep for the next run. The function is pure: no clock, no file, no network. It fires only on structural thresholds, dates and data health, never on a rise alone, and it keeps the catalog's noise rules (one message per band entry, hysteresis, no repeat within five trading days) in tested code.

## Decisions

Rulings of Beni's settle 1 to 7 and 14. The rest, 8 to 13 and 15 to 19, are the PM's, open to review.

1. **Second of three slices.** By Beni's ruling "Three slices (Recommended)" of 2026-11-24 (S04, Decision 1), S05 is the pure alert evaluator for A1, A3, A4, A8, A9 and A10, and S06 is the check command and the sample launchd job.
2. **Core rules, plugin adapter.** By "Core rules, plugin adapter (Recommended)": `packages/core` owns every rule and takes a plain input, `NoteView`, for what only the payoff engine knows. `packages/plugin-mln` gains one function, `alertView`, that builds a `NoteView` from `evaluateNote` and `noteMetrics`. Core does not import the plugin; `AGENTS.md` names alert evaluation as core's.
3. **Prior state in, next state out.** By "Prior state in, next out (Recommended)": `evaluateAlerts` takes the state the last run returned (or `null` on a first run) and returns the firings and the next state. S06 stores the state; this slice stores nothing.
4. **A1's bands are relative to the barrier.** By "Relative to the barrier (Recommended)": with `b` the barrier level as a ratio, Watch is `w ≤ 5b/4` ("a further 20% fall would breach"), Elevated is `w ≤ 11b/10` ("9.1% more"), and Below is `w < b`. For a 60% barrier they are the catalog's 75%, 66% and 60%.
5. **Cuts.** By "Cut as proposed (Recommended)": A4's second half (no cash logged five business days after the expected payment) waits for positions and cash; A10 covers conflicts inside the terms file only, not a new document against stored values; channels, quiet hours, the digest and the budget meter go to S06. S05 delivers nothing.
6. **Finished text.** By "Finished text in S05 (Recommended)": each firing carries its finished text, built by one pure formatter in core, so the copy rules and the "appears met" and "provisional" wording are tested once.
7. **Frozen in the spec.** By "Frozen in the spec (Recommended)": the expected firing sequences are written under Frozen values and asserted in tests. Nothing lands under `fixtures/**/expected/**` or `fixtures/golden/**`.
8. **Hysteresis is relative, and a rise leaves one band at a time.** The catalog's "leave Watch at 78%" is 3 points above the 75% line at a 60% barrier, and 3 points is `b/20` there. Each band's exit is its own entry line plus `b/20`: Watch `13b/10`, Elevated `23b/20`, Below `21b/20`, which are 78%, 69% and 63% for a 60% barrier. On a rise the band steps to the next better band only while `w` is strictly above the current band's exit, and stops at the raw band. So a rise from Below to 67% at a 60% barrier passes Below's exit but not Elevated's, and the band is Elevated.
9. **Trading days come from core's exchange calendar, and the market rules wait for a trading day.** S03 left "business-day arithmetic for alerts (T−5 and the like)" to a later slice. S05 adds one helper, `tradingDaysAfter`, over the `ExchangeCalendar` S02 built (`nyse-rules-1`). "Business day" in the catalog means a trading day on that calendar. When the evaluation date is not a trading day, A1, A3, A4 and A8 do nothing and carry their state; A9 and A10, which rest on calendar days, still run.
10. **The unverified cap follows each rule's own inputs.** The catalog's behavioural rules say unverified inputs never escalate past in-app, except A4 (a possible call) and A8 on an observation date. A firing whose own inputs include a term that is not `primary` is capped at Info, the in-app severity, with wording that says so. Each rule names its inputs below: A1 the metrics' unverified paths (S03's metrics scope: each member's `initial`, `underlyings.performance_rounding`, `call.level` and `barrier.level`) and `dates.maturity`, with the own term of each row's date; an A3 reminder the observation date's own term, with the inputs of each row (its date's own term and the terms that decided its outcome); an A3 result and A4 the observation's inputs, defined under Evaluation. Those include each earlier row's date, since an earlier date decides whether a later row exists: corrected, it may be a call that ends the note first. For the same reason a reminder rests on the inputs of every row, and A1 on the date of every row, each row being before `next` and on or before `asOf`: a row's date and the terms that decided its outcome decide whether the note is still live, so whether `next` exists and whether there is a note for A1 to measure. A1's metrics inputs already hold the other terms that decide a call: each member's `initial`, `underlyings.performance_rounding` and `call.level`. S03's evaluation-wide `unverified` list is not a cap input: on an estimated schedule it always names `dates.observation_schedule`, which no single observation rests on. A4 and A8 are never capped. A9 is about verification itself and keeps the Highs the catalog gives it. A10 keeps the High the catalog gives a date in conflict within 60 days.
11. **A3's result is a Notice; a call is A4's.** The catalog gives A3's reminders their severities (Notice at T−5, High at T−1) but not the result's. The result is a Notice, so A3 contributes at most one High per observation, the T−1 reminder, and none when that reminder is capped. The catalog's monthly budget for desktop notifications is a delivery limit, and delivery is S06's (Decision 5). A called observation fires A4 instead of an A3 result.
12. **A window, not a backfill.** A result (A3), a call (A4) and a missing close on an observation date (A8) fire only while `inWindow(date, asOf, calendar)` holds: the date is on or before `asOf` and `tradingDaysAfter(date, asOf)` is a number from 0 to 5, inclusive. The three rules call that one predicate. A first run on a note with a long history reports only what falls in that window.
13. **Evaluation and metrics are separate inputs.** `evaluateNote` and `noteMetrics` can each be unavailable without the other: without a final valuation term the evaluation can still prove a call, and metrics can stand while the evaluation stops. The view carries each with its own availability, and each rule says which it reads. `payoutSchedule` is not read. A1, A3 and A4 take their dates only from the evaluation's `next` event and rows. A8 also reads core's `observationSchedule` and the terms' own `dates`, inside the bounds A8 states, so it can check a final valuation date while the evaluation is unavailable.
14. **A9 escalates before the first call observation.** By Beni's ruling "First call observation (Recommended)", at about 15:40 EST on 2026-12-05: A9's T−30 and T−7 Highs count from `dates.first_call_observation`, as story 6.5 says, so a note gets at most two A9 Highs in its life. After that date only the weekly line remains.
15. **A call or maturity ends the forward rules.** S03 stops evaluating at a called row, "because a call ends the note" (S03, Decision 8), and leaves `next` null after it. When the evaluation's status is `called`, `final-fixed` or `matured`, A1 stops. A3's reminders read only `next`, so they stop at a call too. When the status is `called`, `final-fixed` or `matured`, A8's stale check stops too: it exists to pause the barrier alerts, and none follows a fixed payoff. When the status is `called` or `matured`, A9 stops, and when it is `called`, A8's missing-close check looks at no date after the called row's. Results, calls and missing closes inside the window still fire, and A10 still runs.
16. **State belongs to one note and one calendar, and a key names one fact.** `AlertState` carries the note's `terms.id` and the calendar's `id`, and a state from another note or calendar is refused. Two firings share a `key` only when they report the same fact (the same band entered on the same date, the same reminder, the same missing close), so S06 can deliver once per key and lose nothing. A10's fact includes the candidate values, which must not go into a key, so A10 numbers its firings with a count kept in the state. The count is a safe integer, and when the next number would not be one, A10 stops and says so (`counter-exhausted`), so no number is used twice. A8 and A10 name a member by a token `m<k>`, with `k` the member's place in the state's `members`: the tickers in the order the note first listed them, each added once and never removed. So a reordered basket keeps each member's token, and no member takes another's key or another's remembered conflict. A ticker names one member, since `loadTerms` refuses a repeated ticker (`duplicate-ticker`). A firing's `thread` groups firings about one event, so S06 can let a result replace its reminders.
17. **Text substitutes only safe values.** A ticker goes into text only when it passes the safe-ticker test under Text, which applies the tripwire's rule to each run of letters and digits in it; otherwise the text says "underlying <i>". Paths, dates, counts and percentages come from fixed sets or from arithmetic. Keys and threads never hold a ticker, only the member token (Decision 16). The state names members only by token, outside `members`, which holds each member's ticker as its identity. A10's `candidates` and its `schedule` (Decision 19) are values copied from the terms file as strings, whatever they are, so one can equal a ticker or any other term value; S06 stores the state beside the terms, which already hold them all.
18. **An estimated schedule is unverified for A9.** A generated date is an estimate (S03, Decision 14), so for A9 the path `dates.observation_schedule` is verified only when the schedule is listed, not empty, and every entry is `primary`, as core's `verificationSummary` counts it. A note on an estimated schedule gets A9's weekly Notice until its schedule is listed from the documents; that is how A9 covers the planning dates A8 does not check.
19. **A listed date is known by its place in an unchanged list, so any change to the list repeats its conflicts once.** A member has a ticker to anchor its token (Decision 16), but an entry of `dates.observation_schedule` has nothing but its index: its value is the very thing in conflict. A10 therefore remembers a listed entry's conflict by its index, `dates.observation_schedule[<i>]`, and keeps beside its conflicts `a10.schedule`, the listed schedule as the last run saw it: for each entry, in the terms' order, its candidates sorted when it is in conflict, its value when it has one, and nothing otherwise. The outer list keeps that order and its equal entries: two listed entries can hold the same conflict, and only each entry's own candidates are sorted. When the listed schedule differs from `a10.schedule` in length or in any entry, A10 forgets every remembered conflict of a listed entry before it compares, so each fires once more, and no conflict, shifted or new, can inherit another's index. An insertion, a removal, both at once (the same length) or a changed date anywhere in the list therefore repeats every listed conflict once. A list that is the same entry for entry is the same list: nothing the evaluator can observe tells an edit from none, and no conflict in it is new. Statuses are not part of it, so moving an entry from `document` to `primary` repeats nothing. The PM prefers those repeats to the alternative: matching entries by their candidates could merge two different dates' conflicts and lose one, and S05 never trades a lost alert for a quieter one.

## Scope

### Files

- `packages/core/src/alerts/types.ts`: the public types below.
- `packages/core/src/alerts/trading.ts`: `tradingDaysAfter` and `inWindow`.
- `packages/core/src/alerts/evaluate.ts`: `evaluateAlerts` and the six rules, one function each.
- `packages/core/src/alerts/text.ts`: the formatter and the safe-ticker test.
- `packages/core/src/index.ts`: exports the new public names.
- `packages/plugin-mln/src/alerts.ts`: `alertView`; `packages/plugin-mln/src/index.ts` exports it.
- Tests beside each file, `packages/core/src/alerts/alerts.honesty.test.ts` and `packages/core/src/alerts/alerts.purity.test.ts`.

No new dependency, and no change to `packages/store`, `schemas/**` or any fixture. Under `apps/**` and `tools/**`, one file each changed, both among the export pins below.

As merged (`git diff --name-status e426800^ e426800`, 25 files), the build changed eleven files that the list above does not name, each by a ruling of Beni's on PR #83:

- "Yes, widen (Recommended)", 2026-12-07 (`docs/reviews/pr-83-pass-0.md`, Requirement lines), for the four export pins: `tools/acceptance/test/core-entry.test.mjs`, `packages/core/src/index.test.ts`, `packages/plugin-mln/src/payoff.entry.test.ts`, and `apps/ios/Keel/Resources/core.js`, rebuilt by `pnpm --filter @keel/ios-bundle build`.
- "Drop DOM from core (Recommended)", 2026-12-08 (`docs/reviews/pr-83-pass-1.5.md`), for `packages/core/tsconfig.json`: one line, `"lib": ["ES2022"]`.
- "Yes, six lines (Recommended)", 2026-12-08 (the same brief), for one type-only line in each of six test files outside S05, with no assertion, fixture or product line changed: `declare const structuredClone: <T>(value: T) => T;` in `packages/core/src/schedule/schedule.honesty.test.ts`, `packages/core/src/schedule/schedule.properties.test.ts`, `packages/core/src/terms/terms.honesty.test.ts`, `packages/core/src/terms/terms.schema.test.ts` and `packages/core/src/terms/terms.summary.test.ts`, and an `import.meta` cast in `packages/core/src/schedule/schedule.purity.test.ts`.

### Public API

In `@keel/core`:

```ts
type Ratio = string; // a reduced fraction "p/q", as S03's output ratios
type Severity = "info" | "notice" | "high" | "critical";
type Band = "none" | "watch" | "elevated" | "below";
type Rule = "A1" | "A3" | "A4" | "A8" | "A9" | "A10";
type Outcome = "called" | "not-called" | "final-above-call" | "final-at-or-above-barrier" | "final-below-barrier" | "unknown";

interface RowView {            // one S03 Row, copied
  kind: "call" | "final";
  scheduleIndex: number | null;
  date: string;
  outcome: Outcome;
  worst: { ticker: string; ratio: Ratio } | null;
  payoutCents: number | null;
}

interface NextView {           // S03's NextEvent, copied
  kind: "call" | "final" | "observation" | "maturity";
  scheduleIndex: number | null;
  date: string | null;
  evidenced: boolean;
}

interface NoteView {
  asOf: string;
  evaluation:
    | { kind: "evaluated"; status: "live" | "called" | "final-fixed" | "matured" | "unknown"; rows: RowView[]; next: NextView | null }
    | { kind: "unavailable" | "unsupported"; reasons: unknown[] }; // the engine's reasons, passed through
  metrics:
    | { kind: "metrics"; date: string; worst: { ticker: string; ratio: Ratio }; barrier: Ratio; unverified: string[] }
    | { kind: "unavailable"; reasons: unknown[] };
}

interface AlertInput {
  terms: Terms;
  view: NoteView;
  closes: readonly { ticker: string; date: string }[]; // the same closes alertView read; values are not needed
  asOf: string;
}

interface AlertState {
  version: 1;
  note: string;      // terms.id
  calendar: string;  // calendar.id
  asOf: string;
  members: string[]; // member tickers, in first-listed order, append-only; member k's token is "m<k>"
  a1: { band: Band; lastFired: { band: Exclude<Band, "none">; date: string } | null };
  a3: string[];      // "<date>:t5", "<date>:t1", "<date>:result"
  a4: string[];      // observation dates
  a8: { stale: string[]; missing: string[] }; // "m<k>"; "<date>:m<k>"
  a9: { lastNotice: string | null; high30: boolean; high7: boolean; snooze: { setOn: string; until: string } | null };
  a10: { fired: number; conflicts: { path: string; candidates: string[]; severity: "info" | "high" }[]; schedule: string[][] | null }; // path in fact form (A10); schedule: the listed schedule last seen, in the terms' order with equal entries kept (Decision 19)
}

interface AlertText {
  title: string;      // no amount, no identifier
  happened: string;   // no amount, no identifier
  notMeaning: string; // may be empty
  detail: string;     // may carry amounts; never in a notification body
  footer: string;     // the fixed footer below
}

interface Firing {
  rule: Rule;
  key: string;        // unique within the note's history
  thread: string;     // groups firings about one event
  severity: Severity;
  text: AlertText;
}

type SkipReason = "not-a-trading-day" | "note-ended" | "evaluation-unavailable" | "evaluation-unsupported" | "metrics-unavailable" | "schedule-unavailable" | "counter-exhausted";

type InvalidReason =
  | { code: "as-of-invalid" }
  | { code: "outside-calendar"; date: string }
  | { code: "view-as-of-mismatch" }
  | { code: "state-other-note" }
  | { code: "state-other-calendar" }
  | { code: "as-of-before-state"; stateAsOf: string }
  | { code: "state-invalid"; field: string };

type AlertResult =
  | {
      kind: "alerts";
      asOf: string;
      firings: Firing[];
      state: AlertState;
      suppressed: { rule: Rule; key: string; reason: "stale" | "no-repeat" | "snoozed" | "folded" }[];
      skipped: { rule: Rule; reason: SkipReason }[];
    }
  | { kind: "invalid"; reasons: InvalidReason[] };

function evaluateAlerts(input: AlertInput, prior: AlertState | null, calendar: ExchangeCalendar): AlertResult;
function tradingDaysAfter(from: string, to: string, calendar: ExchangeCalendar): number | null;
function inWindow(date: string, asOf: string, calendar: ExchangeCalendar): boolean;
```

In `@keel/plugin-mln`:

```ts
function alertView(terms: Terms, closes: Close[], asOf: string, calendar: ExchangeCalendar): NoteView;
```

`alertView` calls S03's `evaluateNote` and `noteMetrics` once each and copies their fields; it decides nothing. `evaluation` is `evaluateNote`'s result: its `status`, its `rows` field by field and its `next`, or its `kind` and `reasons` when it is unavailable or unsupported. `metrics` is `noteMetrics`'s `date`, `worst` and `unverified`, or its `reasons` when unavailable. `noteMetrics` has no barrier field, so `barrier` is the same projection S03 compares against: `formatRatio(levelRatio(terms.barrier.level.value))` with `packages/plugin-mln/src/fraction.ts`'s helpers, as `solveMetrics` in `read.ts` builds it. S06 reads the closes once and passes the same array to `alertView` and, as `closes`, to `evaluateAlerts`, so both see one snapshot.

### Trading days

`tradingDaysAfter(from, to, calendar)` counts the dates `d` with `from < d ≤ to` that are neither a Saturday, a Sunday nor a closure in `calendar`. It returns `null` when either date is not a real ISO date or lies outside the calendar's years, whichever order they are in, and otherwise `0` when `to ≤ from`. `inWindow(date, asOf, calendar)` is true when `date ≤ asOf` and `tradingDaysAfter(date, asOf, calendar)` is a number from 0 to 5, inclusive. "T−n" for an observation on date `d` means `tradingDaysAfter(asOf, d) = n`. Every caller below says what `null` means for it; `null` never compares as a number.

### Evaluation

`evaluateAlerts` first checks its inputs and returns `invalid`, with no firing, when any check fails. It lists every failing reason in this order, each code at most once except `state-invalid`, which appears once per failing field in code-unit order of `field`:

1. `as-of-invalid`: `asOf` is not a real ISO date. Then the checks that read `asOf` are skipped: `outside-calendar`, `view-as-of-mismatch`, `as-of-before-state` and the snooze's bound on `asOf`.
2. `outside-calendar`: `asOf` lies outside the calendar's years.
3. `view-as-of-mismatch`: `view.asOf` differs from `asOf`.
4. When `prior` is given: `state-other-note` when `prior.note` is not `terms.id`; `state-other-calendar` when `prior.calendar` is not the calendar's `id`; `as-of-before-state` when `asOf < prior.asOf`; and `state-invalid` for each field that breaks the state's shape. The shape: `version` is 1; every date in the state is a real ISO date on or before `prior.asOf`, except the snooze's; every key matches its grammar in the type comments, with a real ISO date and, in `a8.stale`, `a8.missing` and a fact-form path in `a10.conflicts`, a member token `m<k>` with `k` from 1 to the length of `members`, written without leading zeros; `members` holds distinct non-empty strings in the order they were added; every other list is in code-unit order with no duplicate, except `a10.schedule`'s outer list, which keeps the terms' order and may hold equal entries; `a9.high7` implies `a9.high30`; a snooze has real ISO dates with `setOn ≤ until` and `setOn ≤ asOf`, since the caller sets it between runs (A9); `a10.fired` is a safe integer (a whole number from 0 to 2^53 − 1, `Number.isSafeInteger`) no smaller than the number of `a10.conflicts`, which are in code-unit order of `path`, each with non-empty, sorted `candidates`; `a10.schedule` is `null` or a list of lists of strings, each sorted without duplicates, and every listed entry's path in `a10.conflicts` names an index below its length.

Then it extends the member list and runs A8, A1, A3, A4, A9 and A10 in that order. **Member tokens.** It starts from `prior.members`, or an empty list on a first run, and appends, in the order of `terms.underlyings.members`, each member ticker not yet in it, on every run, trading day or not. A member's token is `m<k>`, with `k` its ticker's 1-based place in that list, and the returned state keeps the list. A ticker that leaves the terms keeps its place, so its token is never given to another member. It returns the firings sorted by severity (critical, high, notice, info), then by rule, then by key, by code unit; `suppressed` by rule then key; `skipped` by rule then reason; and every list in the returned state in code-unit order with no duplicate, except `members`, which keeps the order its tickers were added, and `a10.schedule`'s outer list, which keeps the terms' order and its equal entries (Decision 19). On the same `asOf`, input and prior state it returns the same result, and the order of `closes` and of a conflict's candidates changes nothing. The order of members is part of the terms: S03 keeps the first member listed among equal worst ratios (`buildRow` in `packages/plugin-mln/src/engine.ts`), and the safe-ticker fallback names a member by its position. `rows` come in date order, as S03 returns them. Run again with its own returned state and the same input, it returns no firing and that same state.

"Unverified" means a term whose status is not `primary`, as in core's `verificationSummary`. "Evidenced" means S03's Decision 14: `primary`, `document`, `advisor` or `user`. An observation date's own term is the stated `dates.first_call_observation` for schedule index 0 of an estimated schedule, the listed item for a listed schedule, `dates.final_valuation` for the final row; a generated date's status is `estimate`. An observation's inputs are its date's own term, the own term of each earlier row's date (an earlier date decides whether this row exists at all), each member's `initial`, `underlyings.performance_rounding` and `call.level`, and for a final row `barrier.level` and `barrier.below_barrier`; core reads their statuses from `terms`. A4's payout inputs are `premium.rate_per_year`, `premium.accrual`, `call.non_call_months` and `call.frequency`, from which S03 counts a call's premium months. Critical terms, for A9, are each member's `initial`, `dates.maturity`, `dates.first_call_observation`, `dates.final_valuation` when present, `call.frequency`, `dates.observation_schedule` (Decision 18: verified only when it is listed, not empty, and every entry is `primary`), `call.level`, `barrier.observation` and `barrier.below_barrier`.

### A8: stale data

- **Runs** on a trading day. The stale check is skipped when the evaluation's status is `called`, `final-fixed` or `matured` (Decision 15); the missing-close check still runs.
- **Stale.** For each member, with token `m<k>` and `L` the latest date among its ticker's `closes` on or before `asOf`: the member is fresh only when `L` exists and `tradingDaysAfter(L, asOf)` is a number of 3 or less. Otherwise it is stale, including when `L` lies before the calendar. When a member becomes stale and `m<k>` is not in `prior.a8.stale`, A8 fires a Notice, key `A8:stale:m<k>:<asOf>`, thread `A8:stale:m<k>`. While it stays stale `m<k>` is kept in `state.a8.stale` and fires nothing more. When it is fresh again it leaves the list silently, and a later stale spell fires again.
- **Missing on an observation date.** The candidate dates are:
  - each date of core's `observationSchedule(terms, calendar)` whose own term is evidenced and that lies within the terms' own bounds: on or after the value of `dates.first_call_observation`, on or before the value of `dates.final_valuation`, and on or before the value of `dates.maturity`, each bound applying when its term has a value that is a real date. A listed date after the final valuation date, as in `g12-listed-after-final`, is not an observation date here, and nor is a listed date after maturity, even when a later final valuation date is stated;
  - `dates.final_valuation`, when it is evidenced and lies within the same bounds: on or after the value of `dates.first_call_observation` and on or before the value of `dates.maturity`, each bound applying when its term has a value that is a real date. It is a candidate whether or not the schedule is available. A final valuation date after maturity, which S03 refuses (`final-valuation-after-maturity`), is not.

  When the evaluation is `called`, no date after the called row's date is a candidate: the call ended the note. For each candidate `d` with `inWindow(d, asOf)`, and each member with token `m<k>` and no close dated exactly `d` (a later close does not stand in for it), A8 fires a Critical when `<d>:m<k>` is not in `prior.a8.missing`, key `A8:missing:<d>:m<k>`, thread `obs:<d>`. It is never capped. When the schedule is unavailable, A8 lists `schedule-unavailable` in `skipped` and still checks the final valuation date. A planning date (S03, Decision 14) is not an observation date here: no close on it settles anything. A9 covers it, because a note with planning dates is on an estimated schedule (Decision 18).

### A1: barrier proximity

- **Runs** on a trading day, when `metrics` is available and the evaluation is not `unsupported` and its status is not `called`, `final-fixed` or `matured`. Otherwise it is skipped with the reason, and its state is carried.
- **Suppressed**, with reason `stale` and key `A1`, when any member is stale under A8: the state's band is left as it was.
- **Bands.** With `w` the metrics' worst ratio and `b` its barrier: the raw band is Below when `w < b`, Elevated when `w ≤ 11b/10`, Watch when `w ≤ 5b/4`, and None otherwise.
- **Hysteresis (Decision 8).** With `p` the prior band (None on a first run): if the raw band is worse than `p`, the band becomes the raw band. If it is better, the band steps from `p` to the next better band while `w` is strictly above the current band's exit (Watch `13b/10`, Elevated `23b/20`, Below `21b/20`), stopping at the raw band.
- **After a stale spell.** A run suppressed as stale measures nothing and carries the band. The next run that is not suppressed compares with the carried band, so when that band is None, as after a stale first run, entering a band fires as on a first run (S1d).
- **Firing.** A1 fires when the band becomes worse than `p`, which on a first run includes any band but None. It does not fire, and is suppressed with reason `no-repeat`, when `lastFired` names a band at least as bad and `tradingDaysAfter(lastFired.date, asOf)` is a number below 5. The band still moves. `lastFired` changes only when A1 fires. Key `A1:<band>:<asOf>`, thread `A1`.
- **Severity.** High when `dates.maturity` has a value and `asOf` is on or after it minus 12 months by core's month arithmetic (`civil.ts`'s `addMonths`, which clamps to the month's end), Notice otherwise. Info, with the provisional wording, when the metrics' `unverified` is not empty, when `dates.maturity` is not `primary`, when the own term of any row's date is not `primary` (Decision 10), or when the evaluation is unavailable or its status is `unknown`.

### A3: observation reminders and result

- **Runs** on a trading day when the evaluation is `evaluated`; otherwise skipped with the reason.
- **Reminders.** Read only from `next`: when it has a `date` and its kind is `call`, `final` or `observation`. S03 gives such a `next` only on a `live` evaluation and leaves it `null` after a call, so the reminders stop at a call with no check of their own; they never read the schedule. With `n = tradingDaysAfter(asOf, next.date)`, and nothing when `n` is `null` (a date past the calendar's years, for one): `2 ≤ n ≤ 5` fires a Notice once (`<date>:t5`); `n = 1` fires a High once (`<date>:t1`). Each is Info when any of its inputs is not `primary`: the date's own term and each row's inputs (the observation's inputs, under Evaluation), since a row's date and the terms that decided its outcome decide whether `next` exists (Decision 10). Key `A3:<date>:t5` or `A3:<date>:t1`, thread `obs:<date>`.
- **Result.** For each row whose outcome is `not-called`, `final-above-call`, `final-at-or-above-barrier` or `final-below-barrier`, whose `worst` is not `null`, with `inWindow(row.date, asOf)`, and `<date>:result` not fired: a Notice, Info when any of the observation's inputs is not `primary`. Key `A3:<date>:result`, thread `obs:<date>`, so it replaces the reminders (catalog, A3).
- A row whose outcome is `called` is A4's. An `unknown` row fires no result; its missing closes are A8's. An evaluation stopped at a planning date (S03's `estimated-date`) has no row for it, so no result or call fires for that date.

### A4: call detected

For each row whose outcome is `called`, with `inWindow(row.date, asOf)` and the date not in `prior.a4`: a High, never capped, on any day the evaluation is `evaluated` and the evaluation date is a trading day. Key `A4:<date>`, thread `obs:<date>`. When any of the observation's inputs is not `primary`, the text says the call condition "appears met" and lists those paths. The call facts and the payout are separate: `detail` gives the expected payout from `row.payoutCents` when it is not `null`, marked provisional, with those paths, when any of A4's payout inputs is not `primary`. The engine computes the amount from those inputs whatever their status, so an unverified premium rate qualifies the amount and never the severity.

### A9: terms still unverified

Runs every day unless the evaluation's status is `called` or `matured`. While any critical term is unverified (including `unknown` and `conflict`):

- **Escalation (Decision 14).** With `F` the value of `dates.first_call_observation` when it has one and `F > asOf`: a High once when `asOf ≥ F − 30 days` (`high30`), and a High once when `asOf ≥ F − 7 days` (`high7`), whatever the snooze. When both are due on one run, only the T−7 High fires and both flags are set. Keys `A9:t30` and `A9:t7`.
- **Weekly Notice.** Due when `prior.a9.lastNotice` is `null` or at least 7 calendar days before `asOf`. When an escalation High fires on the same run, the due Notice is suppressed with reason `folded` and `lastNotice` becomes `asOf`. Otherwise, while a snooze is active (`snooze.setOn ≤ asOf ≤` its effective end, inclusive), it is suppressed with reason `snoozed` and `lastNotice` is unchanged. Otherwise it fires, key `A9:weekly:<asOf>`, and `lastNotice` becomes `asOf`.
- **Snooze.** The caller sets `snooze`, with `setOn` on or before the run's `asOf`, in the state it passes in. Its effective end is the earlier of `until` and `setOn` plus 14 days, and the returned state stores that end as `until`, so carrying the state forward never extends it. A snooze whose end is before `asOf` is cleared.
- Thread `A9` for all three.

When every critical term is `primary`, A9 fires nothing and clears the snooze. It keeps `lastNotice`, `high30` and `high7`, so a term that later regresses gets no second escalation High, the weekly Notice resumes on its seven-day rhythm, and no A9 key repeats.

### A10: conflict in the terms file

Runs every day. A conflict's fact path is the term's path with a member's index replaced by its token: `underlyings.members[1].initial` for the member whose token is `m2` is `underlyings.members.m2.initial`. The state, keys and threads use the fact path, so a reordered basket does not make an old conflict new; text uses the current path. A listed schedule entry's fact path is its path, `dates.observation_schedule[<i>]`, and every other path is its own fact path too. Before it compares, A10 compares the listed schedule with `prior.a10.schedule` (Decision 19); when they differ, it sets aside every prior conflict of a listed entry, so none of them matches. For each term path whose status is `conflict`, with `candidates` its candidates' values as strings, sorted, without duplicates: the severity is High when the path is a date term and any candidate date lies from `asOf` to `asOf` plus 60 calendar days, inclusive; Info otherwise. A10 fires when the fact path has no entry in `prior.a10.conflicts`, when the entry's `candidates` differ (a new conflict), or when the entry's `severity` is `info` and the severity is now High (one upgrade). It never fires a downgrade. When the next number would exceed 2^53 − 1, A10 fires nothing on that run, lists `counter-exhausted` in `skipped` and returns `a10` unchanged. The state keeps the fact path, its candidates and the highest severity delivered, and `schedule` becomes the listed schedule this run saw, or `null` when the schedule is not listed. Each firing takes the next number after `a10.fired`, in code-unit order of fact path within a run, and the state's `fired` becomes the last number used. Key `A10:<fact path>:<number>`, thread `A10:<fact path>`. A path whose conflict is resolved leaves the state silently. A10 never treats a candidate as the term's value.

### Text

Every firing's `footer` is exactly: `Information only, not advice. Your offering documents govern.`

- **Percentages** are `100 × ratio` truncated toward zero to one decimal place, by integer arithmetic on the fraction, printed with one decimal and `%`, with the whole part grouped in threes by commas (`12,345.0%`), as amounts are, so no printed number has a run of more than three digits. Truncation never prints a level above the one measured. Two ratios can still print alike: at a barrier that is not a whole tenth of a percent, such as `6005/10000`, a close at `6004/10000` is below it and prints `60.0%`. So bands are decided on the exact ratios, never on printed percentages, and the title names the band.
- **Amounts** appear only in `detail`, as dollars with two decimals from cents.
- **Safe tickers.** A ticker is safe when it is not a whole-word, case-insensitive match for "should", "buy", "sell" or "hold"; no maximal run of letters and digits in it is 9 characters long with a valid CUSIP check digit (the tripwire's rule and its tokens, so a 10-character ticker made of such a run and a period is caught); it contains no run of 9 or more digits; and it is not, case-insensitively, the value of any `identifiers` term or of `issuer`. `<ticker>` below prints a safe ticker as itself and any other as `underlying <i>`, with `<i>` the member's 1-based position in `terms.underlyings.members`.
- Text never substitutes the issuer, an identifier, or a ticker equal to either (the safe-ticker test screens tickers before the formatter sees them); the formatter is given neither the `issuer` nor the `identifiers` values. Fixed copy that happens to equal such a value is not a substitution. Text never uses "should", "buy", "sell" or "hold" (`AGENTS.md`, hard rule 12).
- **Observation names.** `<obs>` is `Observation <k>` with `k` the row's or event's `scheduleIndex` plus 1, for kind `call` or `observation` (S03 gives kind `observation` to a schedule date when the note has no final valuation term); `Final valuation` for kind `final`; `Observation` when `scheduleIndex` is `null`.
- **Paths** in text are listed in code-unit order, comma-separated.

| Rule | `title` | `happened` | `notMeaning` |
| --- | --- | --- | --- |
| A1 Watch | `Worst-of in Watch band` | `<ticker> closed at <pct> of its initial level on <date>.` | `The barrier is tested only on the final valuation date.` when `barrier.observation` is `final` and `primary`; empty otherwise, so an unverified term is never stated as settled |
| A1 Elevated | `Worst-of in Elevated band` | as Watch | as Watch |
| A1 Below | `Worst-of below the barrier` | as Watch | as Watch |
| A1, provisional | the title above, then ` (provisional)` | as above, then ` Unverified: <paths, comma-separated>.` or ` The note's status is unknown.` | as above |
| A3 T−5, T−1 | `<obs> on <date>` | `<obs> is in <n> trading days.` (`in 1 trading day` for T−1), then ` The date is estimated.` when `next.evidenced` is false, or ` Unverified: <paths>.` when the reminder is capped | empty |
| A3 result | `<obs>: not called` (or `: above call`, `: at or above barrier`, `: below barrier`) | `Worst <ticker> at <pct> on <date>.`, then ` Unverified: <paths>.` when capped | empty |
| A4 | `Call condition met on <date>` (`appears met` when unverified) | `Worst <ticker> at <pct>, at or above the call level.` then ` Unverified: <paths>.` when unverified | `keel does not wait for a mailed notice.` |
| A8 stale | `No recent close for <ticker>` | `The latest close for <ticker> is <L or "none">.` | `Barrier alerts for this note pause until every underlying has a current close on the latest close date.` when nothing but the closes keeps A1 from running: the evaluation is not `unsupported`, and `metrics` is available or unavailable only for `no-close` or `close-missing`; empty otherwise, so the text never promises an alert keel will not give. The latest close date is the latest date, on or before `asOf`, on which any underlying has a close: the date S03 measures on |
| A8 missing | `Missing close on an observation date` | `No close for <ticker> on <date>, an observation date.` | `The outcome of this observation cannot be computed without it.` |
| A9 weekly | `Terms not yet verified` | `<count> critical terms are not verified: <paths>.` (`1 critical term is not verified` for one) | empty |
| A9 T−30, T−7 | `Terms not yet verified, first observation on <F>` | as weekly | empty |
| A10 | `Conflicting values for <path>` | `The terms file has <count> values for <path>.`, then ` A date in conflict is within 60 days.` when High | empty |

A4's `detail` is `Expected payout: $<dollars> per $1,000.00.`, or `Expected payout (provisional): $<dollars> per $1,000.00. Unverified: <paths>.` when a payout input is not `primary`; every other `detail` is empty.

## Frozen values

Computed with exact fractions, core's `nyse-rules-1` calendar and core's month arithmetic; the rows on golden terms, with the real `evaluateNote`, `noteMetrics` and `observationSchedule`. The PR body prints the scripts that compute them, the frozen-values script, the golden-terms probe and the probes written for re-reads 7 and 8, and says which values each computes. Terms built in a test have every term `primary`, `barrier.observation` `final` and a listed `dates.observation_schedule`, unless a case says otherwise, so A9 fires only where a case says.

### Bands and exits

At `b = 3/5`:

| `w` | Raw band | Note |
| --- | --- | --- |
| `4/5` | None | |
| `3/4` | Watch | `5b/4`, on the line |
| `3001/4000` | None | just above |
| `33/50` | Elevated | `11b/10`, on the line |
| `3/5` | Elevated | `b` itself is not Below |
| `599999/1000000` | Below | |

| `b` | Watch line | Elevated line | Watch exit | Elevated exit | Below exit |
| --- | --- | --- | --- | --- | --- |
| `1/2` | `5/8` | `11/20` | `13/20` | `23/40` | `21/40` |
| `3/5` | `3/4` | `33/50` | `39/50` | `69/100` | `63/100` |
| `7/10` | `7/8` | `77/100` | `91/100` | `161/200` | `147/200` |

AC1 asserts, at each barrier, the band on each line and exit and one part in a million either side of it.

### Percentages

`3/4` → `75.0%`; `33/50` → `66.0%`; `5999/10000` → `59.9%`; `177/2000` → `8.8%`; `2/3` → `66.6%`; `1/1` → `100.0%`; `12345/100` → `12,345.0%`; `1000000/1` → `100,000,000.0%`; `6004/10000` → `60.0%`, which is Below at `b = 6005/10000` and prints as `6005/10000` would. A4 on a called row whose worst ratio is `1000000/1`, for member `TSTA`, has `happened` `Worst TSTA at 100,000,000.0%, at or above the call level.`

### Trading days

| `from` | `to` | `tradingDaysAfter` |
| --- | --- | --- |
| `2027-01-14` | `2027-01-22` | `5` (skips 2027-01-18, Martin Luther King, Jr. Day) |
| `2027-01-21` | `2027-01-22` | `1` |
| `2027-02-11` | `2027-02-19` | `5` (skips 2027-02-15, Washington's Birthday) |
| `2027-01-14` | `2027-01-20` | `3` |
| `2027-01-14` | `2027-01-21` | `4` |
| `2027-01-15` | `2027-01-19` | `1` |
| `2027-01-22` | `2027-01-22` | `0` |
| `2025-12-31` | `2026-01-02` | `null` (before the calendar) |
| `2027-02-30` | `2027-03-01` | `null` (not a real date) |
| `2027-01-22` | `2027-1-25` | `null` (not an ISO date) |
| `2027-01-22` | `2027-01-14` | `0` (`to` before `from`) |
| `2061-01-03` | `2027-01-04` | `null` (after the calendar, though `to` is before `from`) |
| `2060-12-29` | `2061-01-03` | `null` (after the calendar) |

`inWindow`: `2027-01-22` at `asOf` `2027-01-22` is true (0), at `2027-01-29` true (5), at `2027-02-01` false (6); `2027-01-25` at `asOf` `2027-01-22` is false (a date after `asOf`, for which `tradingDaysAfter` gives 0).

2027-01-16 and 2027-01-18 are not trading days: a run on either skips A1, A3, A4 and A8 with `not-a-trading-day`.

### Sequence S1: A1, `b = 3/5`, maturity `2030-06-28`, all terms primary, closes current, evaluation live

| `asOf` | `w` | Band after | Fires |
| --- | --- | --- | --- |
| 2027-01-04 | `4/5` | None | — |
| 2027-01-05 | `3/4` | Watch | A1 Watch, Notice |
| 2027-01-06 | `77/100` | Watch | — (below the exit) |
| 2027-01-07 | `79/100` | None | — |
| 2027-01-08 | `37/50` | Watch | — (`no-repeat`: 3 trading days after 2027-01-05) |
| 2027-01-11 | `33/50` | Elevated | A1 Elevated, Notice (worse than the band last fired) |
| 2027-01-12 | `69/100` | Elevated | — (on the exit line, not above it) |
| 2027-01-13 | `7/10` | Watch | — (a rise) |
| 2027-01-14 | `5999/10000` | Below | A1 Below, Notice, text `59.9%` |
| 2027-01-15 | `4/5` | None | — (a rise through every exit) |
| 2027-01-19 | `3/4` | Watch | — (`no-repeat`: 2 trading days after 2027-01-14) |
| 2027-01-20 | `4/5` | None | — |
| 2027-01-22 | `3/4` | Watch | A1 Watch, Notice (exactly 5 trading days after 2027-01-14) |

The same sequence with maturity `2027-12-31` (High from `2026-12-31`) fires each at High. With one member's `initial` at status `document`, each fires at Info with the provisional wording. With maturity at status `document`, likewise. With the view holding one earlier row, `not-called` on `2026-12-01`, whose listed date `dates.observation_schedule[0]` is at `document`, likewise, each with ` Unverified: dates.observation_schedule[0].`, since a call on a corrected earlier date would have ended the note (Decision 10). With that row dated `2027-01-05` instead, present in the views from that day on, each firing from `2027-01-05` on is likewise Info with the same suffix: a row dated on `asOf` counts. With `barrier.observation` at `document`, each fires at Notice, as S1, with `notMeaning` empty: that term is not one of A1's cap inputs, but its value is not stated as settled. A critical term at `document` also starts A9; S1's variants compare A1's firings and state only.

### Sequence S1b: the stepwise exits, `b = 3/5`

| `asOf` | `w` | Band after | Fires |
| --- | --- | --- | --- |
| 2027-02-01 | `59/100` | Below | A1 Below, Notice (first run) |
| 2027-02-02 | `67/100` | Elevated | — (past Below's exit, not Elevated's) |
| 2027-02-03 | `33/50` | Elevated | — (not a new entry) |
| 2027-02-04 | `7/10` | Watch | — |
| 2027-02-05 | `4/5` | None | — |
| 2027-02-09 | `59/100` | Below | A1 Below, Notice (6 trading days after 2027-02-01) |
| 2027-02-10 | `4/5` | None | — |

### Sequence S1c: a first run inside a band, then a rise

2027-03-01 at `37/50` fires A1 Watch on the first run; 2027-03-02 at `19/25` and 2027-03-03 at `4/5` fire nothing.

### Sequence S1d: recovery from a stale spell, `b = 3/5`

| `asOf` | `w` | Closes | Band after | Fires |
| --- | --- | --- | --- | --- |
| 2027-03-08 | `7/10` | one member stale (first run) | None | A8 stale, Notice; A1 suppressed `stale` |
| 2027-03-09 | `37/50` | current | Watch | A1 Watch, Notice (the first measured run, though `w` rose from 2027-03-08) |
| 2027-03-10 | `19/25` | current | Watch | — |

With a measured first run on 2027-03-05 at `4/5` (None) before the stale run, 2027-03-09 fires the same A1 Watch.

### Sequence S1e: a verified barrier change, S1's terms otherwise

| `asOf` | `b` | `w` | Band after | Fires |
| --- | --- | --- | --- | --- |
| 2027-03-15 | `3/5` | `79/100` | None | — (above `3/4`) |
| 2027-03-16 | `7/10`, `barrier.level` revised and `primary` | `4/5` | Watch | A1 Watch, Notice: `w` rose, but at `b = 7/10` the Watch line is `7/8` and the Elevated line `77/100` |

### Sequence S2: A3, A4 and A8 around one observation

A `NoteView` built in the test, shaped as `alertView` returns it, with the call observation of schedule index 2 on `2027-01-22` (so `Observation 3`), its term `primary` unless a case says otherwise. Terms built in the test with every critical term `primary`, maturity `2027-03-01`, and every member's closes current through each `asOf`.

| `asOf` | Case | Fires |
| --- | --- | --- |
| 2027-01-13 | live, `next` the observation | — (`n = 6`) |
| 2027-01-14 | as above | A3 T−5, Notice |
| 2027-01-15 | as above | — (already fired) |
| 2027-01-20 | as above | — (`n = 2`, already fired) |
| 2027-01-21 | as above | A3 T−1, High |
| 2027-01-14 | the date's term `estimate`, `next.evidenced` false | A3 T−5, Info, text says the date is estimated |
| 2027-01-21 | as above | A3 T−1, Info |
| 2027-01-22 | live, row `not-called` | A3 result, Notice, thread `obs:2027-01-22` |
| 2027-01-29 | as above, first run | A3 result, Notice (window 5) |
| 2027-02-01 | as above, first run | — (window 6) |
| 2027-01-22 | `called`, row `called`, payout `105000` | A4, High, detail `Expected payout: $1,050.00 per $1,000.00.`; no A3 result |
| 2027-01-29 | `called`, first run | A4, High (window 5) |
| 2027-02-22 | `called`, `next` null | — (no reminder after a call) |
| 2027-01-22 | `called`, the date's term `document` | A4, High, title `Call condition appears met on 2027-01-22`, ` Unverified: dates.observation_schedule[2].` |
| 2027-01-22 | `called`, `premium.rate_per_year` at `document` | A4, High, title `Call condition met on 2027-01-22`, detail `Expected payout (provisional): $1,050.00 per $1,000.00. Unverified: premium.rate_per_year.` |
| 2027-02-01 | `called`, first run | — (window 6) |
| 2027-01-22 | `unknown` with S03's `estimated-date` reason, no row for the date | — (no result, no call, no A8 missing) |
| 2027-01-22 | one member has no close dated `2027-01-22`; `unknown` with a `close-missing` row | A8 missing, Critical, thread `obs:2027-01-22`; no A3 result |
| 2027-01-29 | as above, first run, that member has closes from `2027-01-25` | A8 missing, Critical (window 5; a later close does not stand in) |
| 2027-02-01 | as above, first run | — (window 6) |

S2 is on a listed schedule, so the observation's own term is `dates.observation_schedule[2]`. The view's rows before it, for schedule indexes 0 and 1, are `not-called` on listed dates whose terms are `primary`, so they add no unverified input to any row of S2 (Evaluation). The Fires column lists A3, A4 and A8, and AC4 compares their firings and state on each row. A row whose date's term is `estimate` or `document` makes `dates.observation_schedule` unverified (Decision 18), so A9 runs by its own rule there; AC4 does not compare A9 on S2, and A9's own cases freeze it. One more live view: `asOf` `2060-12-29`, `next` an observation on `2061-01-03`, fires no reminder (`n` is `null`).

### A8's observation dates

Each case runs `alertView` on the golden terms named, as a first run, with closes built in the test. AC5 compares every firing, `suppressed` and `skipped` on each row.

| Case | `asOf` | Closes | Fires |
| --- | --- | --- | --- |
| `g01-called-first`, called on 2026-09-01, final valuation `2031-02-26` `primary` | 2031-02-26 | the golden closes, none on 2031-02-26 | — (no date after the call is a candidate; the stale check stops at a call) |
| `g12-listed-after-final`, listed index 18 on `2031-03-03`, after the final valuation `2031-02-26` | 2031-03-03 | every member at its initial level on 2031-02-26, none on 2031-03-03 | — (2031-03-03 is not an observation date; 2031-02-26 has its closes) |
| `g01-called-first` with `call.frequency` `unknown`, so the schedule is unavailable | 2031-02-26 | the golden closes, the latest on 2026-09-02 | A8 missing, Critical, for each of the four members on 2031-02-26 (keys `A8:missing:2031-02-26:m1` to `m4`); A8 stale, Notice, for each (`A8:stale:m1:2031-02-26` to `m4`); A1 suppressed `stale`; A9's weekly Notice, `2 critical terms are not verified: call.frequency, dates.observation_schedule.`; `skipped` holds A3 and A4 `evaluation-unavailable` and A8 `schedule-unavailable` |
| `g01-called-first` with `dates.final_valuation` `2031-03-04`, after maturity `2031-03-03`, which S03 refuses (`final-valuation-after-maturity`) | 2031-03-04 | the golden closes | no A8 missing (2031-03-04 is not a candidate); A8 stale, Notice, for each of the four members; A1 suppressed `stale`; A9's weekly Notice, `1 critical term is not verified: dates.observation_schedule.`; `skipped` holds A3 and A4 `evaluation-unavailable` |
| `g12-listed-after-final` with `dates.final_valuation` `2031-03-05` and its last listed date `2031-03-04`, both after maturity `2031-03-03`, which S03 refuses (`listed-after-maturity`, index 18) | 2031-03-04 | none | no A8 missing (2031-03-04 is after maturity, though before the stated final valuation date); A8 stale, Notice, for each of the four members (`A8:stale:m1:2031-03-04` to `m4`); `skipped` holds A1 `metrics-unavailable` and A3 and A4 `evaluation-unavailable`; no A9 firing (every critical term is `primary`) |

### A8 after a reorder

Terms built in the test with members `TSTA` and `TSTB`, a listed observation date `2027-01-22`, and every member's closes current through `2027-01-21`; a view as S2's `close-missing` row. AC5 compares A8's firings and state.

| Run | Terms list | Missing on 2027-01-22 | Fires | `members` and `a8.missing` after |
| --- | --- | --- | --- | --- |
| 2027-01-22, first run | `TSTA`, `TSTB` | `TSTB` | A8 missing, Critical, key `A8:missing:2027-01-22:m2` | `TSTA`, `TSTB`; `2027-01-22:m2` |
| 2027-01-22, with that state | `TSTB`, `TSTA` | `TSTA` (`TSTB` now has its close) | A8 missing, Critical, key `A8:missing:2027-01-22:m1`: `TSTA` keeps `m1`, so the alert is not lost to `TSTB`'s earlier key | `TSTA`, `TSTB`; `2027-01-22:m1`, `2027-01-22:m2` |
| 2027-01-22, with that state | `TSTB`, `TSTC`, `TSTA` | `TSTC` | A8 missing, Critical, key `A8:missing:2027-01-22:m3` | `TSTA`, `TSTB`, `TSTC`; `2027-01-22:m1`, `2027-01-22:m2`, `2027-01-22:m3` |
| 2027-01-22, with that state | `TSTB`, `TSAA`, `TSTC`, `TSTA` | `TSAA`, which sorts before every earlier ticker | A8 missing, Critical, key `A8:missing:2027-01-22:m4`: `TSAA` is appended, and no earlier token moves | `TSTA`, `TSTB`, `TSTC`, `TSAA`; `2027-01-22:m1`, `2027-01-22:m2`, `2027-01-22:m3`, `2027-01-22:m4` |

### A8 stale

Latest close `2027-01-14`: `asOf` `2027-01-20` fires nothing (3); `2027-01-21` fires the Notice (4); `2027-01-22` fires nothing more (5, still stale). Latest close `2025-12-31` at `asOf` `2026-01-05`: stale (`null`). A ticker with no close at all is stale on any date. Golden `g05-final-fixed-par` with maturity moved to `2031-03-10`, through `alertView` at `2031-03-05` with its golden closes, the latest on `2031-02-27` (4 trading days): the evaluation is `final-fixed`, so A8 fires no stale Notice and `a8.stale` stays empty, and A1 is skipped `note-ended`; AC5 compares A8's firings and state and A1's skip. Golden `g03-live` through `alertView` at its `asOf` `2028-01-14` with no closes, a first run: every member is stale, the evaluation is `evaluated`, `metrics` is unavailable (`no-close`), and each stale Notice's `notMeaning` is `Barrier alerts for this note pause until every underlying has a current close on the latest close date.` With `barrier.observation` set to `continuous` and still no closes, the evaluation is `unsupported` (`barrier-continuous`), so fresh closes would not bring A1 back, and each stale Notice's `notMeaning` is empty. AC5 compares those Notices' text. With `ALFA`'s close on `2028-01-14` and the other members' on `2028-01-13`, at the same `asOf`, every member is fresh, so A8 fires no stale Notice, but `metrics` is unavailable (`close-missing`): S03 measures on the latest date any member has a close and needs every member's close on it. A1 is skipped `metrics-unavailable`. With every member's close on `2028-01-13`, `metrics` is available, dated `2028-01-13`. With every member's close on `2028-01-13` and `ALFA`'s also on `2028-01-14`, every member is fresh and has a close on `2028-01-13`, but `metrics` is unavailable (`close-missing`): `2028-01-14` is the latest close date, and only `ALFA` has a close on it. A1 is skipped `metrics-unavailable`. AC5 compares A8's firings and A1's skip on all three.

### A9, first call observation `2027-03-01`, one critical term unverified

`F − 30 days` is `2027-01-30` and `F − 7 days` is `2027-02-22`.

| Runs | Fires |
| --- | --- |
| 2027-01-04 | weekly Notice |
| 2027-01-10 | — (6 days) |
| 2027-01-11 | weekly Notice |
| 2027-01-30 | T−30 High; the weekly Notice `folded` |
| 2027-02-06 | weekly Notice |
| 2027-02-22 | T−7 High; the weekly Notice `folded` |
| 2027-02-23 | — |

A first run on `2027-02-23` fires the T−7 High only, folds the weekly Notice, and sets both flags. With a snooze set on `2027-01-05` until `2027-02-28`, passed in with the state for the `2027-01-11` run, the effective end is `2027-01-19`: runs on `2027-01-04` (Notice), `2027-01-11` and `2027-01-19` (`snoozed`), and `2027-01-20` (Notice).

Golden `g11-estimated-stop`, through `alertView` at its `asOf` `2026-12-15`, a first run: every critical term but its estimated schedule is `primary`, and A9 fires its weekly Notice, `1 critical term is not verified: dates.observation_schedule.`, with no escalation (its first call observation, `2026-09-01`, has passed). S03 stops that evaluation at the planning date `2026-12-01` (`estimated-date`), so no A3 result or A4 fires (AC8).

Verified, then regressed: a first run on `2027-01-30` fires the T−30 High and folds the weekly Notice; on `2027-02-01` every critical term is `primary`, nothing fires, and the state keeps `lastNotice` `2027-01-30` and `high30`; on `2027-02-03` a term is back at `document`, and nothing fires (no second T−30 High, and 4 days since the last Notice); `2027-02-06` fires the weekly Notice; `2027-02-22` fires the T−7 High and folds the weekly Notice.

### A10

`dates.maturity` in conflict between `2027-02-15` and `2027-02-16`, from a first run: Info at `asOf` `2026-11-01` (106 days), key `A10:dates.maturity:1`; nothing at `2026-12-16` (61 days); the High upgrade at `2026-12-17` (60 days), key `A10:dates.maturity:2`; nothing at `2026-12-18`. When the candidates become `2027-02-15` and `2027-02-20` on `2026-12-20`, a High again (a new conflict), key `A10:dates.maturity:3`, and when a second run that day sees `2027-02-15` and `2027-02-21`, another High, key `A10:dates.maturity:4`. `call.level` in conflict on its own: Info, once, key `A10:call.level:1`. With a prior `a10.fired` of `9007199254740991` (2^53 − 1) and a new conflict, A10 fires nothing, `skipped` lists A10 `counter-exhausted`, and `a10` is returned unchanged; a prior `a10.fired` of `9007199254740992` is `state-invalid` (`a10.fired`). With a prior `a10.fired` of `99999999`, no remembered conflict, and the `dates.maturity` conflict above at `asOf` `2026-11-01`, A10 fires Info with key `A10:dates.maturity:100000000`, the first nine-digit number, which the honesty test's key grammar accepts.

A listed entry's conflict across changes to the list (Decision 19): a listed schedule of four entries, `[0]` `2027-01-04`, `[1]` at `unknown` with no value, `[2]` in conflict between `2027-03-01` and `2027-03-02`, and `[3]` `2027-06-01`. The empty entry for `[1]` moves under any sort, so a sorted `a10.schedule` cannot pass for the terms' order.
- A first run on `2026-11-02` fires Info, key `A10:dates.observation_schedule[2]:1`, and returns `a10.schedule` `[["2027-01-04"], [], ["2027-03-01", "2027-03-02"], ["2027-06-01"]]`.
- On `2026-11-03` the terms insert, before `[2]`, an entry in conflict between the same two dates, so entries `[2]` and `[3]` of five both hold that conflict. The list changed, so A10 fires Info for each, keys `A10:dates.observation_schedule[2]:2` and `A10:dates.observation_schedule[3]:3`, and returns `a10.schedule` `[["2027-01-04"], [], ["2027-03-01", "2027-03-02"], ["2027-03-01", "2027-03-02"], ["2027-06-01"]]`. With the index alone, the new `[2]` would match the old `[2]` and be lost.
- A second run on `2026-11-03`, passed that run's state, fires nothing, returns the same state, and the state passes the shape check. Sorted in any order, or with its equal entries merged, the list would not match the terms and both would fire again.
- On `2026-11-04` the terms remove the inserted entry, and the conflict is `[2]` of four again. The list changed, so A10 fires Info, key `A10:dates.observation_schedule[2]:4`, and returns the first run's `a10.schedule`.
- On `2026-11-05`, with the list unchanged, nothing fires.
- The same length: from the first run's state, on `2026-11-03` the terms insert the equal conflict before `[2]` and remove the last entry, so the list keeps four entries and `[2]` and `[3]` both hold the conflict. The list changed, so A10 fires Info for each, keys `A10:dates.observation_schedule[2]:2` and `A10:dates.observation_schedule[3]:3`, and returns `a10.schedule` `[["2027-01-04"], [], ["2027-03-01", "2027-03-02"], ["2027-03-01", "2027-03-02"]]`. With the index and the list's length, the new `[2]` would match the remembered `[2]` of four and be lost.

A member's conflict across a reorder: members `TSTA` and `TSTB`, with `TSTB`'s `initial` in conflict between `100` and `101`. A first run on `2026-11-02` fires Info, key `A10:underlyings.members.m2.initial:1`, title `Conflicting values for underlyings.members[1].initial`, and keeps that fact path. On `2026-11-03` the terms list `TSTB` first, with the same candidates: nothing fires, though the current path is `underlyings.members[0].initial`.

### Observation names on golden terms

`g02-called-second` with its listed schedule cut to its first two dates and `dates.final_valuation` removed, at `asOf` `2026-11-30`: S03's `next` is kind `observation`, `scheduleIndex` 1, on `2026-12-01`, evidenced, so A3's T−1 fires at High with title `Observation 2 on 2026-12-01` and `happened` `Observation 2 is in 1 trading day.`

### Later rows on earlier unverified terms

`g02-called-second` with `dates.observation_schedule[0]` at `document`, through `alertView` at `asOf` `2026-12-01`, a first run: S03's rows are `2026-09-01` `not-called` and `2026-12-01` `called`, and every input of the called row but the earlier date is `primary`. The called row exists only because of `2026-09-01`: with that date corrected to `2026-09-02`, S03 calls the note there and the `2026-12-01` row does not exist. So A4 fires High, never capped, title `Call condition appears met on 2026-12-01`, `happened` `Worst DLTA at 103.1%, at or above the call level. Unverified: dates.observation_schedule[0].`

The same terms at `asOf` `2026-11-30`, a first run: S03's status is `live`, its one row `2026-09-01` `not-called`, and `next` a call on `2026-12-01`, `scheduleIndex` 1, evidenced, with its own term `primary`. With the earlier date corrected to `2026-09-02`, the status is `called` and `next` is null, so the reminder rests on the earlier date. A3's T−1 fires at Info: title `Observation 2 on 2026-12-01`, `happened` `Observation 2 is in 1 trading day. Unverified: dates.observation_schedule[0].`

With both listed dates `primary` and `call.level` at `document`, its value `9500`, at `asOf` `2026-11-30`, a first run: S03's status is `live`, its one row `2026-09-01` `not-called`, and `next` a call on `2026-12-01`. With `call.level` at `5000`, S03 calls the note on `2026-09-01` and `next` is null, so the reminder rests on the earlier row's call level too. A3's T−1 fires at Info: title `Observation 2 on 2026-12-01`, `happened` `Observation 2 is in 1 trading day. Unverified: call.level.`

### Invalid input

Two largest sets of reasons that can occur together, each returned in this order. With `asOf` `2061-01-04`, `view.asOf` `2061-01-05`, and a prior state of another note and calendar, `asOf` `2062-01-02` and `version` 2: `outside-calendar`, `view-as-of-mismatch`, `state-other-note`, `state-other-calendar`, `as-of-before-state`, `state-invalid` (`version`). With `asOf` `2027-02-30` and the same prior state: `as-of-invalid`, `state-other-note`, `state-other-calendar`, `state-invalid` (`version`).

## Honesty tests (`alerts.honesty.test.ts`)

Each must fail against a planted fault, which the PR body names:

- A rise alone never fires A1: from any state a run returns, A1 never fires on a run whose `w` is at or above the `w` of the latest earlier run in which A1 measured a band (not skipped, not suppressed), when the barrier `b` is the same on both runs. A changed barrier moves every band line, so a run after a terms change may enter a band on a rise (S1e). With no such run, a band is an entry, not a rise: a first run (S1c) or the first run after a stale spell (S1d).
- No firing's text contains "should", "buy", "sell" or "hold" as a word, and every footer is the fixed footer.
- No text field (`title`, `happened`, `notMeaning`, `detail`, `footer`) and no `thread` contains `$` outside `detail` or a digit run of nine or more. A `key` is parsed by its grammar: its dates are real ISO dates, each member slot is a token `m<k>`, and A10's number is a decimal whole number, so a long count is not mistaken for an identifier. Every member slot in an A8 or A10 `key` or `thread`, an `a8.stale` or `a8.missing` entry, or an `a10.conflicts` path parses the same way as a token `m<k>` (a parse, not a substring test, so a ticker such as `A8` or `M1` cannot be mistaken for the fixed syntax). The formatter is never given the terms' `identifiers` or `issuer` values. The test checks this two ways: it sets them to a marker built at run time that occurs in no fixed copy and asserts no field holds it, and it sets `issuer` to a fixed word of the copy (`Observation`) and asserts the firings are identical to the marker run's. These hold for every firing and state in every frozen case and in adversarial cases built in the test, which make A8 fire both stale and missing for each of these adversarial members: tickers equal to `A8`, `M1` and `OBS`, a ticker equal to each of the four copy words, a 9-character ticker with a valid CUSIP check digit computed in the test (never written as a literal, so the tripwire stays clean), the same 9 characters followed by a period, a ticker equal to an identifier's value, a ticker equal to the issuer and to no identifier (a valid six-letter ticker built at run time, with `issuer` set to it in lower case, so only the issuer comparison can screen it), and a ticker whose run of nine digits is built at run time. For the identifier-equal and issuer-equal tickers the test also asserts that no text field contains the ticker, in any case, and that the text names the member `underlying <i>`. Percentages are grouped (Text), so a frozen value such as `100,000,000.0%` passes the digit rule while the nine-digit ticker is screened.
- The unverified cap: an unverified input caps A1, an A3 reminder and an A3 result at Info, and never caps A4 or A8's missing close; an unverified term that is not a rule's input does not cap it (for example `premium.rate_per_year` at `document`, or an estimated schedule's `dates.observation_schedule`, for an A3 result on a primary date); an unverified payout input marks A4's amount provisional and leaves its severity High.
- The same input twice, the second with the first's state, gives no firing and the same state.
- Shuffling `closes` and each conflict's candidates changes nothing in the result.

## What S06 takes from this

S06 reads the closes once, calls `alertView` and `evaluateAlerts` on that snapshot, stores `state` per note in the SQLite file, sets `a9.snooze` when the user snoozes, delivers each firing by severity using `key` to deliver once and `thread` to replace a reminder with its result, applies quiet hours and the digest, and exits non-zero when anything fired (story 6.7).

## Non-goals

A2, A5, A6, A7, A11 and A12. A4's payment reconciliation, and positions or cash. A10 against a new document or a stored value. Channels, notifications, quiet hours, the weekly digest and the budget meter (S06). Storing the state. Story 6.8's pre-commitment text. Connector errors (A8's Info case): there are no connectors. Any UI. Any change to S03's engine or S04's store. `payoutSchedule`.

## Acceptance criteria

Core tests run with `pnpm --filter @keel/core test`, plugin tests with `pnpm --filter @keel/plugin-mln test`.

| # | Criterion | Test file and what it asserts |
| --- | --- | --- |
| AC1 | Bands, exits and percentages hold | `alerts/evaluate.test.ts`: both band tables at all three barriers, each line and exit and one part in a million either side; `alerts/text.test.ts`: the percentage list |
| AC2 | Trading days hold | `alerts/trading.test.ts`: the trading-day table, its malformed and outside-calendar rows, the `inWindow` rows and the two non-trading days |
| AC3 | Sequences S1, S1b, S1c, S1d and S1e hold | `alerts/evaluate.test.ts`: each day, firings, `suppressed` and state deep-equal, carrying state; S1's High and Info variants |
| AC4 | Sequence S2 holds | `alerts/evaluate.test.ts`: every row of S2 and its outside-calendar view, with `key`, `thread` and severity |
| AC5 | A8, A9 and A10 hold | `alerts/evaluate.test.ts`: their frozen cases, each run with its prior state, including the A9 snooze, first-run and verified-then-regressed cases, every A10 row with its key and both counter rows; `packages/plugin-mln/src/alerts.test.ts`: the five rows of A8's observation dates, A9's `g11-estimated-stop` row, the `g05-final-fixed-par` stale row, the two `g03-live` stale rows, the three staggered-closes rows and the three rows on earlier unverified terms; `alerts/evaluate.test.ts`: the four rows of A8 after a reorder and A10's member conflict across a reorder, the listed entry across changes to the list (every run, the second `2026-11-03` run and the same-length run included) and the `99999999` counter row |
| AC6 | The text holds | `alerts/text.test.ts`: each row of the Text table, for one firing per row, deep-equal on all five fields, plus the safe-ticker fallback, each observation name (kinds `call`, `observation` and `final`, and a `null` index) and A1's `notMeaning` with `barrier.observation` `final` at `primary` and at `document`, and the grouped percentages with their A4 row |
| AC7 | Invalid input is refused whole | `alerts/evaluate.test.ts`: each `InvalidReason` alone; the two sets under Invalid input, in order; and a `state-invalid` case for each shape rule under Evaluation, with no firing |
| AC8 | The adapter decides nothing | `packages/plugin-mln/src/alerts.test.ts`, on the real engine's results: for golden cases `g03-live`, `g01-called-first`, `g08-unknown-missing` and `g11-estimated-stop`, and `g02-called-second` with `dates.final_valuation` removed, every field of `alertView`'s view equals the S03 result it copies, and, as a separate assertion, `metrics.barrier` equals `formatRatio(levelRatio(terms.barrier.level.value))` (`3/5` for `g03-live`); the last keeps an `evaluated` `called` evaluation; `evaluateAlerts` on `g01-called-first`'s view on `2026-11-30`, one trading day before its next scheduled date `2026-12-01`, fires no A3 reminder; on `g11-estimated-stop`'s view fires no A3 result or A4; on the two-date `g02-called-second` view under Observation names on golden terms fires that T−1 High. What follows describes the two test files at `f20756b` (PR #100), the last commit to change either. Its counts are that commit's and no threshold, and later test work, issue #101's among it, will move them. Since the build and PRs #86, #89 and #93, the file's first two assertions run on 132 cases: those five, 16 more named ones, and 111 cells. The cells are a grid of 105 (five evaluation moments by three call levels by seven worsts, each worst one step below or exactly on the barrier or a call level), five provenance cells with `barrier.level` at `document`, one for each moment, and a sixth cell whose next event is not evidenced and whose metrics list two unverified paths. A third assertion, on those 132 and on three inputs with no evaluation, an unsupported evaluation and no metrics, holds one `alertView` call to one `evaluateNote` call and one `noteMetrics` call, both on the terms, closes and day `alertView` was given, and `evaluateNote` also on its calendar. Fifteen more tests hold the cases to what they are named for and hold the firings above, with A1 Below at 59.99% and A1 Elevated at 60.00% on `g03-live`. `packages/plugin-mln/src/alerts.given.test.ts` (PR #93, tightened by PR #100) comes from the other side: it replaces the engine's two functions, gives `alertView` chosen results, and requires the view written for them, one call of each function, the very terms, closes and day in each call, the very calendar in `evaluateNote`'s, and the call level, barrier level and barrier status the terms held when `alertView` got them. Its four crosses compare 2,272,680, 8,200, 118,800 and 60,516 views, and a tally over what the calls were given meets every two and every three listed values of the eighteen fields that can occur together in one view (15,727 twos and 725,162 threes). Its controls show that the comparison and the checks on the calls can fail. Open, and covered by neither file: F13 to F16 of PR #100, all in `alerts.given.test.ts` and carried to issue #101 (a control that never asks with all 1,476 rows, a part of a result that can read otherwise at the hand-over, a repeated asking that the counts do not notice, and a long test without its time limit) |
| AC9 | Honesty tests pass, and each can fail | `alerts.honesty.test.ts` under `pnpm verify`; the PR body names each planted fault |
| AC10 | Purity | `alerts/alerts.purity.test.ts`, on the pattern of `schedule/schedule.purity.test.ts`, with each of its parts: discovery of the alerts sources that fails when it finds none; the negative and positive checker snippets; the runtime stubs, each counted; and `sameTwice` on each public function. The new core files use no clock, randomness, console, locale or I/O, and import only relative files inside `packages/core/src`; `packages/plugin-mln/src/alerts.ts` imports only `@keel/core` and relative files, as S03's Purity says, checked by resolving its imports |
| AC11 | Nothing else changes | For a build under review, on its branch: `git diff --stat origin/main...HEAD -- packages/store apps schemas tools fixtures ':(exclude)apps/ios/Keel/Resources/core.js' ':(exclude)tools/acceptance/test/core-entry.test.mjs'` prints nothing; no `package.json` dependency field and no `pnpm-lock.yaml` line changes, which `git diff --stat origin/main...HEAD -- pnpm-lock.yaml '*package.json'` shows where it prints nothing. The two files the first command excludes are the export pins under `apps/**` and `tools/**` that Beni's ruling "Yes, widen (Recommended)" allowed (Scope): they change only as Scope says, and without the two exclusions the command prints no file but those two. To replay the merged build (PR #83), put `e426800^ e426800` in place of `origin/main...HEAD` in both commands: each prints nothing, and without the exclusions the first prints those two files and no other. The replay is the form that tests `main`, where `origin/main...HEAD` compares `main` with itself and prints nothing whatever changed. Before the build this row had the first command without the exclusions and no second command. |
| AC12 | `pnpm verify` stays green | on Node 24.22.2 and 26.13.0; afterwards `git status --porcelain --untracked-files=all` prints nothing outside `node_modules`, and `KEEL_DATA_DIR` holds 0 entries |

## Mutation floor

Every claim in the acceptance criteria has at least three mutants that the suite kills, each boundary included (`AGENTS.md`). The PR body lists each mutant with the named test that kills it; that test passes on the unmutated build before the mutant counts as killed. Required among them, each with the frozen row that kills it:

- `<=` in place of `<` at `b` (S1's bands, `w = 3/5`); `<` in place of `≤` at `5b/4` and at `11b/10` (the band table's line rows);
- `≥` in place of `>` at each exit, at all three barriers (AC1's exit rows); the old jump to the raw band in place of the stepwise exit (S1b, 2027-02-02 and 2027-02-03);
- `≤ 5` in place of `< 5` in no-repeat (S1, 2027-01-22);
- a weekday-only count in place of the calendar (the trading-day table, 2027-01-18);
- `< 5` in place of `≤ 5` in `inWindow`, and `≤ 6`, killed through each rule that calls it: the A3 result (S2, 2027-01-29 and 2027-02-01), A4 (S2's called rows on the same dates) and A8's missing close (S2's missing rows on the same dates); and the `date ≤ asOf` test removed (the `inWindow` row for 2027-01-25);
- `≥ 3` in place of `> 3` in A8, and a `null` read as fresh (the A8 stale cases);
- `61` in place of `60` in A10 (2026-12-16 and 2026-12-17), and no upgrade (2026-12-17);
- the unverified cap removed from A1 and from an A3 reminder, and added to A4 (S1's Info variant, S2's estimated rows, S2's called row whose date's term is `document`); the payout qualifier removed (S2's `premium.rate_per_year` row);
- A8's candidate dates not bounded by the call, not bounded by the final valuation date, or skipped whole when the schedule is unavailable, the final valuation candidate not bounded by maturity, and a listed date bounded only by the final valuation date when both bounds are stated (the five rows of A8's observation dates, in that order); a later close read as the missing one (S2, 2027-01-29); a ticker in place of `m<k>` in A8's keys, threads or state (the honesty test's adversarial tickers); the member's place in the terms in place of its place in `members` (the second and third rows of A8 after a reorder); `members` sorted in place of first-listed order (the fourth row); A10 remembering a member's conflict by its current path (the member conflict across a reorder); a listed entry's conflict matched by its candidates, by its index alone, or by its index and the list's length (the listed entry across changes to the list: the insertion and removal runs, and the same-length run); `a10.schedule` not updated (the unchanged `2026-11-05` run); `a10.schedule` sorted, or its equal entries merged (the second `2026-11-03` run); a key's digit run checked as text (the `100000000` row);
- firing on a better band (S1, 2027-01-13); reminders read from the schedule's next date in place of `next` (AC8's `g01-called-first` case on 2026-11-30); the weekly Notice not folded (A9, 2027-01-30); a snooze that slides (A9's snooze case); the escalation flags cleared on verification (A9's regressed case, 2027-02-03); a stale run read as a measurement (S1d, 2027-03-09); band lines kept at the first run's barrier after a verified barrier change (S1e, 2027-03-16); the stale check run on a `final-fixed` evaluation (the `g05-final-fixed-par` stale row);
- A10's key without its number (the two 2026-12-20 runs); the counter bound removed (the `9007199254740991` row);
- an estimated schedule counted as verified for A9 (`g11-estimated-stop`'s row); `Observation` in place of `Observation <k>` for kind `observation` (the two-date `g02-called-second` row); A1's `notMeaning` printed on a `barrier.observation` that is not `primary` (S1's `barrier.observation` variant);
- the safe-ticker test removed, and applied to the whole ticker in place of each run (the honesty test's adversarial tickers, the period case for the latter); truncation replaced by half-up (`177/2000`, `5999/10000`); the grouping commas dropped (`1000000/1` and its A4 row); the issuer comparison removed from the safe-ticker test (the issuer-equal ticker), and the identifier comparison removed (the identifier-equal ticker);
- the earlier rows' dates left out of an observation's inputs (the `2026-12-01` A4 row under Later rows on earlier unverified terms), out of an A3 reminder's (the `2026-11-30` T−1 on the earlier date) and out of A1's (S1's earlier-row variant); a row dated on `asOf` left out of A1's (S1's same-day variant); an earlier row's call level left out of an A3 reminder's (the `call.level` T−1); A8's stale `notMeaning` printed on an `unsupported` evaluation (the `g03-live` `continuous` row).

## Dependencies

S03's `evaluateNote` and `noteMetrics`, S02's calendar, `observationSchedule` and month arithmetic, S01's term statuses, and S04's closes, all on `main`. No new package.

## Claims list (PR body)

The frozen tables, each with its test; the mutation table; `pnpm verify` on both Nodes; the script that computed the frozen values; and a line for each Decision the build reads differently, if any.
