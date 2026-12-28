# S92: Next date

- **Status:** Beni approved this text on December 27, 2026, after the corrections from Codex's review. Later that day Beni approved 13 repaired phones, and then the changes that bring this text into line with them. Codex reviews it again as the plan challenge on the spec pull request.
- **Release:** toward v0.1.0. It ships no version of its own.
- **Branch:** `s92/next-date`, one draft pull request.
- **Stories:** S90's Today screen, and stories 3.4 (estimated dates carry ESTIMATE) and 4.1 (call status, Unknown when closes are missing), each in part.
- **Sensitive paths:** `packages/core/**`, `apps/ios/**`, `packages/plugin-mln/**` for one new test, and `tools/ios/allowlist.txt` for the names that the new screen brings.
- **Design rung:** done. Beni approved the opening screen on December 26, 2026, and its repaired states on December 27. They are phones 1 to 5 on the Pen page Screen · Repairs, and they win where an older page differs. This slice builds the layout and the words, not the picture.
- **Written by:** the PM (Claude, Opus 5.6 Extra High, by Beni's word of 2026-12-26 for this sensitive-path plan), against `main` at `bd020d5`. The base of this spec's pull request is `561368b`. Between the two, no file under `packages/`, `apps/`, `schemas/`, `fixtures/`, `tools/ios/`, `tools/generators/`, `tools/acceptance/` or `tools/tripwire/` changed.
- **Before the build:** the pull request that brings keel's records into line with ruling 1 below merges first. ADR-0009 still allows only one iOS slice beside Milestone 1, S91.
- **Not in this repository:** the Pen page, because prototypes stay local, and the old draft named under The rule for the next date, which is the PM's first draft of this slice, of 2026-12-23. The build needs neither: the words, sizes, colours and places are all in this file.

## Goal

When a terms file is stored, keel opens on one screen that answers three questions: what is the next date, how sure is it, and has the note been called. When the terms file leaves the next date open, the screen says so and says why.

## Beni's rulings

Beni gave these to the PM on decision cards, except where the entry says otherwise. Dates are in America/New_York.

1. **"Yes, the iPhone app is v0.1.0"**, 2026-12-23, to "Ship keel on the iPhone as v0.1.0?". The native Mac app becomes v0.2.0. ADR-0001, ADR-0009 and `docs/README.md` still give the older plan, a desktop app first with the iPhone as its companion. A pull request of its own corrects them.
2. **"Yes, S92 to S98 as listed"**, 2026-12-26, to "Approve S92 to S98 as the seven slices of v0.1.0?". They are S92 Next date, S93 Typefaces, still picture and first open, S94 Film, S95 Whole term, S96 Closes import, S97 Call status and S98 Levels. Each later slice gets its own spec.
3. **"Yes, show it with ESTIMATE"**, 2026-12-27, to "Show the next estimated date when the file lacks a final valuation date?". This is rule 6.
4. **"Yes, when the dates alone prove it"**, 2026-12-27, to "Say NOT CALLED before the first observation, even when the payoff can't be worked out?". The option added: "If the file's dates contradict each other, it says UNKNOWN."
5. **"Approve all 13"**, 2026-12-27, for the 13 repaired phones. Phones 1 to 5 are this slice's.
6. **"Approved!"**, 2026-12-27, in Beni's own message, for the whole text after Codex's review. **"Yes, approve the changes"**, the same day, to "Approve the build spec's changes for the 13 repaired phones?".

## Decisions

1. **The rule lives in the shared core.** A new pure function, `nextDate(terms, calendar, today)` in `packages/core/src/next/`, returns facts and codes, never sentences. Its answer holds the next date, what is open and why, the call status, and every date of the note with its state: passed, next, ahead, open or left out. It reads no clock: the app passes in the day. The Mac app can use the same function later.
2. **The day is New York's.** The app works out today's date in the time zone America/New_York. It works it out again when the app becomes active and once a minute while the app is open. The clock and this refresh live in `KeelCoreHost`, so tests can set the time and move it past midnight.
3. **Every sentence lives in `Copy.swift`, as in S91.** A pure Swift function turns the core's answer into the words on the screen, so tests can read them without a phone.
4. **No file that is not text.** This slice uses the iPhone's own typefaces and the flat background #020504. S93 brings the approved typefaces and the picture.
5. **Both pages use one answer.** Whole term opens S91's list page, with a way back, until S95 replaces it. The list page keeps its look, but its dates now come from the same answer as the opening screen. An estimated date after the final valuation is left out, and a line says how many were. Another line says when the file gives no final valuation date.
6. **A file that cannot be read is not the same as no file.** The stored terms file has four states: none, not readable right now, damaged, or ready. With none, the app opens on the list page, exactly as today. Not readable right now happens, for example, while the iPhone is locked. keel then keeps the file and tries again each time the app becomes active. Damaged means that its bytes are not text, that its record is broken, or that this build refuses its terms. keel keeps it until you import another. The opening screen then has one button, Import a terms file, which opens the iPhone's file picker at once. After a good import, that screen shows the new file's date. After a refused one, the list page opens with S91's message and its line numbers. While a file is not readable right now, the opening screen offers no import, because that would replace a file that is probably fine. Whole term stays and opens the list page. S91's import on that page is the way out if the trouble does not end.
7. **An unreadable protection mark no longer deletes a file.** Today S91's store removes the stored pair when it cannot read the pair's protection. S92 removes it only when keel can read the protection and it is wrong. The list page then says so.
8. **The Levels button** does not appear until S96, and its place stays empty.

## The rule for the next date

The old draft's rule stays. "Settled" and "not settled" are words of the rule only. The screen never shows them, because readers took "not settled" to mean "not paid". Tests on made-up notes and Codex's review added what the second list names.

1. The dates in play are the observation dates, the final valuation date and the maturity date. An observation on the final valuation date is the final valuation. Candidates that all give the same day count as that one day.
2. An estimated observation later than the final valuation date does not exist. When the final valuation date is in conflict, its latest candidate is the limit.
3. The dates must fit together in this order: trade, settlement, first observation, the later observations, final valuation, maturity. The first observation comes after the settlement day, and each listed observation after the one before it. Other neighbours may share a day. If no choice among the dates and candidates fits, keel shows no next date on any day. The screen names the two dates that clash.
4. The next settled date is the earliest date, today included, that the terms file or keel's schedule gives as one single day. If several things happen that day, all are named.
5. The next date is **not settled** when something else could come from today on and before that settled date. The settled day itself does not count. These can come:
   - a date in conflict, with a candidate in that span;
   - an observation without a date. It can come from the day after the dated observation before it to the day before the dated one after it. If none stands before it, it can come from the first observation date on, or on any day if the file does not give that date either. If none follows, the final valuation or maturity is the limit;
   - the later observations, when keel cannot work out the schedule. They can come from the day after the first observation's earliest candidate, or from today if the file does not give that date, to the day before the final valuation's latest candidate. Without a final valuation date, maturity is the limit;
   - the final valuation date, when the file does not give it and no observation is left ahead;
   - the maturity date, when the file does not give it and no other date is left ahead.
6. When the file does not give the final valuation date, an estimated observation still shows, always with ESTIMATE, by Beni's ruling. An earlier final valuation would remove it. So the core's answer marks the date as depending on the final valuation, and never calls it settled.
7. When the final valuation date is in conflict, a passed candidate can still matter. If the settled day has only an estimated observation, and a candidate of the final valuation lies before it, the next date is not settled. Say the candidates are October 30, 2030 and February 26, 2031, and today is November 15, 2030. The estimated observation on December 2 exists only if the later candidate is right.
8. When several things are open, the one with the earliest possible day comes first. On the same day the order is observation, later observations, final valuation, maturity. The opening screen names the first one.
9. After the maturity date, or after its latest candidate, there is no later date.
10. keel never picks a candidate and never fills in a missing date.

What this adds to the old draft:

- **A passed candidate can still matter.** That is rule 7.
- **Today is always shown.** When a settled date is today, nothing can come before it, so the screen shows today. Rules 3 and 7 are the only exceptions.
- **A missing maturity date waits its turn.** The screen names it only when no observation and no final valuation is left ahead.
- **Dates that clash are never shown as a next date.** That is rule 3. keel's engine refuses such a note too.
- **A certain day can have an uncertain name.** Say December 1 is an estimated observation and also a candidate of the final valuation. The day is certain, but not which of the two it is. The line above then reads Next date, and the sentence gives the candidates.

## The call status without closes

This slice has no closing prices, so it can say only two things. **NOT CALLED** needs proof from the dates alone that no observation can have happened yet:

- the file dates the first observation, in its own field or as the first one listed;
- every observation date and final valuation date that the file gives, with every candidate, is after today;
- the dates fit together, as rule 3 asks.

In every other case the status is **UNKNOWN**. A date that is missing never counts as proof.

By Beni's ruling, NOT CALLED stands on this proof even when keel's payoff engine cannot work on the note, for example because its rounding rule is unknown. So the engine and the screen can differ before the first observation. Criterion 4 lists the only reasons allowed for that. In the other direction there is one exception: if the first observation date has come but the first listed observation is still ahead, the engine says live and the screen stays at UNKNOWN.

## The words

| Situation | Line above | Big line | Beside it |
| --- | --- | --- | --- |
| A date ahead | Next observation date, Final valuation date or Maturity date | Mon, Mar 1, 2027 | In 68 days, or Tomorrow |
| Two things on one day | Next observation and maturity date, or Final valuation and maturity date | Mon, Mar 3, 2031 | In 68 days |
| A certain day with an uncertain name | Next date | Tue, Dec 1, 2026 | In 11 days |
| The day itself | the same | Today, Mar 1, 2027 | nothing |
| Not settled: two different days, and none has passed | Next observation date, Final valuation date or Maturity date | Two possible dates | nothing |
| Not settled: more different days, and none has passed | the same | 3 possible dates | nothing |
| Not settled for any other reason | the same, and Next observation date for the later observations | Date not known | nothing |
| Dates that clash | Next date | Date not known | nothing |
| After maturity | These terms have | No later date | nothing |
| The stored file cannot be read, is damaged or is refused | The stored terms file | Cannot be read | nothing |

A tag stands after the line above only when the big line shows a date. It says where the date comes from: ESTIMATE in its dashed outline, From a primary source, or one of Unverified: document, Unverified: advisor, Unverified: your own entry and Unverified: assumed. When two things share a day, the tag names the least certain source. From least to most certain, the order is estimate, assumed, your own entry, advisor, document, primary.

| Situation | Sentence under the call status | Status of the words |
| --- | --- | --- |
| NOT CALLED | The first observation date has not come yet. | new |
| UNKNOWN | No closes yet, so keel cannot tell if the note was called. | approved, without its last part |
| UNKNOWN, and today is an observation before the final valuation | No closes for today yet, so keel cannot tell if the note is called. | approved, without its last part |
| Not settled, two days | The terms file gives two dates, Mar 1, 2027 and Mar 3, 2027. keel picks neither. | approved |
| Not settled, more days | The terms file gives 3 dates, from Mar 1, 2027 to Mar 8, 2027. keel picks none. | new |
| An observation without a date | Observation 2 has no date in the terms file, so it may come first. | new |
| The first observation without a date | The first observation has no date in the terms file, so it may come first. | new |
| Later observations open, an input in conflict | The maturity date is in conflict, so keel cannot work out the observation dates. | approved |
| Later observations open, an input missing | The terms file does not give the call frequency, so keel cannot work out the observation dates. | new |
| Final valuation missing | The terms file does not give the final valuation date. | new |
| Maturity missing | The terms file does not give the maturity date. | new |
| A certain day with an uncertain name | The final valuation is on Dec 1, 2026 or Mar 1, 2027. keel picks neither. With more days: The final valuation is on one of 3 dates, from Dec 1, 2026 to Mar 1, 2027. keel picks none. | new |
| Dates that clash, each a single day | The terms file puts observation 3 on Mar 3, 2031, after the final valuation on Feb 26, 2031. | new |
| Settlement and first observation on one day | The terms file puts settlement and the first observation on the same day, Jun 1, 2026. | new |
| Dates that clash, with a date in conflict | The dates for the first observation and the final valuation do not fit together. | new |
| The stored file is not readable right now | keel cannot read the stored terms file right now, so it shows no date. | new |
| The stored file is damaged | The stored terms file is damaged, so keel shows no date. | approved |
| This build refuses the stored terms | The stored terms file is not valid in this build, so keel shows no date. | new |

When the date is not settled, the dates clash or the name is uncertain, the sentence explains the date and not the call status, as on the repaired phones 3 and 4. The number of dates counts different days, not sources. When one of those days has passed, the big line reads Date not known, because a passed day cannot be the next one. The sentence still gives the dates. When the stored file cannot be read, the call status is UNKNOWN, and Decision 6 says which button stands. When keel removed a file for its lost protection, the list page says: The stored terms file lost its protection, so keel removed it.

The approved sentences about missing closes end in "Import them under Levels." The Levels button arrives with S96, so S92 shows them without that last part, and S96 adds it.

The core's schedule has six reason codes and three inputs: the first observation date, the maturity date and the call frequency. Every sentence uses the input and the date that the core's reason names. When there are several reasons, the sentence names the first, in the core's order. A test goes through every code with every input it can carry, and fails when one has no sentence.

- **`input-conflict` and `input-unknown`:** the two sentences above, with the input's name. For the first observation date they end in "cannot work out the later ones".
- **`input-invalid`:** The maturity date is not usable, so keel cannot work out the observation dates.
- **`anchor-after-maturity`:** the sentence for dates that clash, because rule 3 finds this first.
- **`outside-calendar`:** keel's calendar does not reach Mar 30, 2061, so it cannot work out the observation dates. The calendar runs from 2026 to 2060.
- **`calendar-collision`:** Two observation dates fall on the same open day, so keel cannot work out the dates.

## The layout

The sizes, colours and places are those of the approved page on a phone of 402 by 874 points.

| Part | Place | Size and colour |
| --- | --- | --- |
| Line above, and the tag 8 points after it | x 21, y 689 | 13, #CFCBBD; a plain tag is #B4B0A3; the ESTIMATE outline is #8C887D |
| Big line | x 21, y 711 | 30, #DAD6C8 |
| Days, 11 points after the big line | same baseline | 16, #CFCBBD |
| Call status and its value | x 21, y 759 | 15, #CFCBBD; the value is #DAD6C8, and #E3B96D for UNKNOWN only |
| Sentence, 184 points wide | x 21, y 780 | 15, #B4B0A3 |
| Whole term button, 92 by 44 | x 219, y 796 | 15, #CFCBBD, outline #6A6861 |
| Import a terms file button, 162 by 44, in place of Whole term when the stored file is damaged or refused | x 219, y 796 | the same |

The block ends 34 points above the bottom of the screen. When words do not fit, these rules apply:

1. The days stand beside the big line if they fit. If not, they stand at the right end of the line above, at least 8 points after the tag. If that does not fit either, they get their own line under the date.
2. A sentence that needs more lines pushes the block up, never down.
3. All text follows the text size set on the iPhone. When the two columns no longer fit side by side, the button moves under the sentence, and then the page scrolls. On a screen 375 points wide, this always happens to the wide button Import a terms file.
4. Nothing is shortened with dots, shrunk or cut off.
5. The last line of a sentence does not hold one word alone when other breaks give the same number of lines. A date counts as one word.

VoiceOver reads the line above, the tag, the date with its full weekday and month, the days, the call status, the sentence and then the button.

## Worked examples

The tests hold every row. `minimal.yaml` and `example-autocall.yaml` are keel's made-up files. The other rows change or add terms of `minimal.yaml` in the test. A row with a final valuation date uses a copy marked `mln-terms/0.2`, because version 0.1 refuses that field. Every row's terms must first load without an error. "Not settled" and "dates clash" are the rule's answers. The screen's words for them are under The words. `minimal.yaml` gives no final valuation date, so each estimated date in its rows carries the mark of rule 6.

| Made-up terms | Today | Next date | Call status |
| --- | --- | --- | --- |
| minimal.yaml | 2026-08-31 | 2026-09-01, primary, 1 day | NOT CALLED |
| minimal.yaml | 2026-09-01 | today, primary | UNKNOWN |
| minimal.yaml | 2026-09-02 | 2026-12-01, ESTIMATE, 90 days | UNKNOWN |
| minimal.yaml | 2026-12-23 | 2027-03-01, ESTIMATE, 68 days | UNKNOWN |
| minimal.yaml | 2031-03-03 | today, observation and maturity, ESTIMATE | UNKNOWN |
| minimal.yaml | 2031-03-04 | no later date | UNKNOWN |
| example-autocall.yaml | 2026-07-31 | 2026-08-01, primary, 1 day | NOT CALLED |
| example-autocall.yaml | 2026-12-23 | not settled: later observations, maturity in conflict | UNKNOWN |
| example-autocall.yaml | 2031-07-09 | today, final valuation, primary | UNKNOWN |
| example-autocall.yaml | 2031-07-10 | not settled: maturity, 2031-07-14 or 2031-07-27 | UNKNOWN |
| example-autocall.yaml | 2031-07-28 | no later date | UNKNOWN |
| Final valuation 2030-12-02 | 2030-12-02 | today, final valuation | UNKNOWN |
| Final valuation 2030-12-02 | 2030-12-03 | 2031-03-03, maturity, 90 days | UNKNOWN |
| Final valuation unknown | 2026-11-20 | 2026-12-01, ESTIMATE, 11 days | UNKNOWN |
| Final valuation 2030-11-29 or 2031-02-26 | 2030-09-04 | not settled: final valuation | UNKNOWN |
| Final valuation 2030-10-30 or 2031-02-26 | 2030-11-15 | not settled: final valuation | UNKNOWN |
| Final valuation 2030-11-29 or 2031-02-26 | 2031-02-27 | 2031-03-03, maturity, 4 days | UNKNOWN |
| Final valuation 2026-12-01 or 2027-03-01 | 2026-11-20 | 2026-12-01, ESTIMATE, 11 days, name uncertain | UNKNOWN |
| Final valuation 2026-12-01 or 2027-03-01 | 2026-12-01 | today, ESTIMATE, name uncertain | UNKNOWN |
| Final valuation 2027-03-01, from two sources in conflict | 2027-02-20 | 2027-03-01, final valuation, 9 days | UNKNOWN |
| Listed 2026-09-01, no date, 2027-03-01 | 2026-09-02 | not settled: observation 2 | UNKNOWN |
| Listed 2026-09-01, no date, 2027-03-01 | 2027-03-01 | today, primary | UNKNOWN |
| Listed 2026-09-01, no date, 2027-03-01 | 2027-03-02 | not settled: final valuation missing | UNKNOWN |
| Listed, the third is 2027-03-01 or 2027-03-03 | 2027-03-02 | not settled: observation 3 | UNKNOWN |
| Listed 2026-09-01, 2026-12-01, 2027-03-01, final valuation 2027-02-26 | 2026-10-01 | dates clash: observation 3 and final valuation | UNKNOWN |
| Listed 2026-09-01, 2026-12-01, 2027-03-01, final valuation 2027-02-26 | 2027-02-27 | dates clash: observation 3 and final valuation | UNKNOWN |
| First observation 2026-09-01 or 2026-09-03 | 2026-08-31 | not settled: observation 1 | NOT CALLED |
| First observation 2026-09-01 or 2026-09-03 | 2026-09-02 | not settled: later observations | UNKNOWN |
| First observation unknown, listed 2026-09-01, 2026-12-01 | 2026-08-31 | 2026-09-01, primary, 1 day | NOT CALLED |
| First observation unknown, listed no date, 2026-12-01, 2027-03-01 | 2026-09-02 | not settled: observation 1 | UNKNOWN |
| First observation 2031-04-01 | 2026-10-01 | dates clash: first observation and maturity | UNKNOWN |
| First observation 2030-05-22 | 2027-02-01 | 2030-05-22, primary, 1,206 days | NOT CALLED |
| Call frequency unknown | 2026-12-23 | not settled: later observations | UNKNOWN |
| Maturity unknown | 2026-12-23 | not settled: later observations | UNKNOWN |
| Maturity 2031-03-03 or 2031-03-04, final valuation 2031-02-26 | 2026-09-02 | not settled: later observations | UNKNOWN |

In the last row both maturity dates would give the same next observation. keel's schedule stops at any input in conflict, and v0.1.0 leaves that as it is.

Three of the rows that are not settled show Two possible dates: `example-autocall.yaml` on 2031-07-10, the final valuation 2030-11-29 or 2031-02-26 on 2030-09-04, and the first observation 2026-09-01 or 2026-09-03 on 2026-08-31. The other rows that are not settled, and the rows where dates clash, show Date not known.

## Scope

- `packages/core/src/next/` with the rule, its types and its tests, including a purity test like the schedule's. `packages/core/src/index.ts` exports `nextDate`. Two tests pin the list of exports, `packages/core/src/index.test.ts` and `tools/acceptance/test/core-entry.test.mjs`, and both gain that one name.
- `keelScreen` in `CoreSession.swift` takes today's date and returns the answer beside the summary and the schedule. `keelParityLine` and `apps/ios/bundle/oracle.mjs` take the same day and print the same answer. The app's `core.js` is built again and committed.
- `KeelCoreHost`: the New York day, the clock and refresh, the four file states in `SnapshotStore.swift`, the opening screen's words and buttons, the list page's dates and the fit rules, each with tests. The fit rules take the measured widths of the words as inputs.
- `apps/ios/Keel`: the opening screen, its sentences in `Copy.swift`, the way to S91's page and back, and the import button for a damaged or refused file.
- In the Verification build only, which S91 made for runs on the iPhone, a way to start the app's clock at a chosen minute. It runs on from there. Its code stands behind the same build flag as S91's log, so the normal build has no such switch.
- Two new made-up terms files from the generator. `next-far.yaml` settles on 2026-05-22, allows no call for 48 months and has its first observation on 2030-05-22, so keel's engine accepts it. `next-two-dates.yaml` has a first observation with two candidates in 2028.
- Those two files join the generator's manifest. `ParityTests.swift` pins the number of terms files at 33. It becomes 35, and the test also names the two new files, so none of the old ones can go missing.
- One test in `packages/plugin-mln`, `next-date.test.ts`, that compares the rule with the engine.
- `tools/ios/allowlist.txt`: keel checks the finished app against a list of allowed names. A new line for a name that the new screen needs carries its reason, as S91's lines do. No ban changes.
- `GLOSSARY.md` gains next date and not settled, and says that not settled is a word of the rule and never stands on a screen.

## What it does not do

- No closes, no CALLED, no distances and no levels.
- No picture, film, typeface file or icon.
- No change to the first open, to the import or to the look of S91's list page. Its dates and its new lines are the ones in Decisions 5 to 7.
- No Levels button and no sentence that names it, no reminders and no widget.
- No payoff engine on the phone, no network, no new dependency and no version number.
- No change to `packages/store`, `schemas` or the engine's own code, and none in `tools/ios` beyond the allowlist.

## Acceptance criteria

Each is checked at the head of the pull request, with `KEEL_DATA_DIR` set to an empty `mktemp -d`. A command that fails to run fails the criterion.

1. `pnpm install --frozen-lockfile && pnpm verify` exits 0 on both Node versions that CI runs, 24 and 26.
2. `pnpm --filter @keel/core test` exits 0. It covers every row under Worked examples, every reason code with every input it can carry, and every day from 2026-03-01 to 2031-08-10 on `minimal.yaml` and `example-autocall.yaml`. On that walk no next date lies in the past, and a settled next date stays the same until its day has passed.
3. The same command runs the outcome test on at least 2,000 made-up notes from a fixed seed, with dates in conflict and dates missing, the first observation included. The test resolves each open date in every allowed way and checks four promises:
   - When the rule says a date is settled, every outcome gives that date.
   - When a date carries the mark of rule 6, every outcome gives it, except those whose final valuation comes before it.
   - When a date in conflict leaves the next date open, two combinations of the candidates give different next dates. Missing dates and later observations that keel cannot work out are exempt.
   - When the rule says NOT CALLED, no outcome has an observation today or earlier.

   The test prints how many notes fell under each promise and fails when one has none.
4. `pnpm --filter @keel/plugin-mln test` exits 0 with the new test, which compares the rule with the engine in three ways:
   - It walks all 13 golden notes, each from its trade date to its maturity date, both included. That is 22,154 days. With the stored closes the engine names a next date on 10,050 days. The rule names the same date on 9,960 of them, and the other 90 are observation days whose closes are in. Without closes the engine says live on 2,200 days, unknown on 18,126 and refuses the note on 1,828. NOT CALLED stands on exactly those 2,200 days. The refused days all belong to `g12-listed-after-final`, where the rule says that the dates clash. The walk counts its days up to maturity, because `g13-year-10000-slot` ends with the year 9999.
   - On at least 2,000 made-up notes the rule says that dates clash exactly when no combination of the candidates passes the engine's own checks of the date order.
   - On the same notes, where the engine says live, NOT CALLED stands, with the one exception under The call status without closes. Where NOT CALLED stands and the engine does not say live, the engine's reason is one of these: an input in conflict or unknown, a listed or final valuation date off the cycle, months before the first call that do not match, a feature it does not support, or a first observation without a settled date. Any other reason fails.

   The test names all 13 notes and fails when one is missing, when it skips a note, when one of these numbers changes, or when the engine says live on none of the made-up notes.
5. `swift test --package-path apps/ios/KeelCoreHost` exits 0. Its tests hold:
   - the New York day at 2027-03-01T04:59:59Z (February 28), 2027-03-01T05:00:00Z (March 1), 2027-06-01T03:59:59Z (May 31) and 2027-06-01T04:00:00Z (June 1), with the device set to Tokyo and to Los Angeles;
   - two days from 2027-03-13 to 2027-03-15, across the clock change;
   - midnight in New York with the screen open, and midnight while the app is in the background: on `minimal.yaml` the words change from "Tomorrow" and NOT CALLED to "Today, Sep 1, 2026" and UNKNOWN both times;
   - every situation under The words, letter by letter, and a sentence for every reason code; the big line for two dates, for three, for two dates of which one has passed, and for one day from two sources; and that no words on the opening screen contain "settled" or "Levels";
   - ESTIMATE on every estimated date, and no date in the big line that only a candidate gives;
   - the four file states, each across a new start of the app: a file that could not be read comes back when it can be read again, an unreadable protection mark deletes nothing, and every state but ready shows no date, no tag and no NOT CALLED. A damaged or refused file offers Import a terms file and nothing else. A file that is not readable right now offers Whole term and no import;
   - the list page and the opening screen on the same note and day: a note with final valuation 2027-03-01 shows no later observation on either page, and the list page counts the dates it left out;
   - the fit rules at widths 375, 390, 402 and 440 with Wed, May 22, 2030 and 68, 999 and 1,206 days, with both buttons, and the rule for the last line on every sentence under The words;
   - the same line from the phone's JavaScript and from Node, the next-date answer included, for every terms file under `fixtures/synthetic/terms/`, all 35 of them, on two different days. The test fails when the answer is missing, or when it is the same on both days for `minimal.yaml`.
6. `node tools/verify/one.mjs determinism` exits 0. It makes every generated file again and checks each step's own result. `git ls-files --error-unmatch fixtures/synthetic/terms/valid/next-far.yaml fixtures/synthetic/terms/valid/next-two-dates.yaml` exits 0 too.
7. `node tools/verify/one.mjs copy` and `node tools/verify/one.mjs ios-inline` exit 0.
8. The pull request changes nothing outside this list. The command below, on one line, exits 0 and prints nothing. It fails when a file is not on the list and when the diff is empty.

   `changed=$(git diff --name-only origin/main...HEAD) && test -n "$changed" && ! grep -vE '^(packages/core/src/next/|packages/core/src/index(\.test)?\.ts$|packages/plugin-mln/src/next-date\.test\.ts$|apps/ios/|tools/acceptance/test/core-entry\.test\.mjs$|tools/ios/allowlist\.txt$|tools/generators/terms/generate\.mjs$|fixtures/synthetic/terms/|GLOSSARY\.md$)' <<< "$changed"`
9. `node tools/tripwire/cli.mjs .` exits 0 with no output.
10. `sha=$(git rev-parse HEAD) && gh api "repos/BeniCheni/keel/commits/$sha/check-runs" --jq '[.check_runs[] | select(.conclusion == "success") | .name] | sort | join(" ")'` prints a line that contains both `macos` and `verify`.
11. Beni's run on the iPhone, from the head of the pull request. Runs a to g use the Verification build with its clock started at noon on December 23, 2026 in New York, so the words below are exact.
    - a. `minimal.yaml` shows Mon, Mar 1, 2027, ESTIMATE, In 68 days and UNKNOWN.
    - b. `next-far.yaml` shows Wed, May 22, 2030, From a primary source, In 1,246 days and NOT CALLED.
    - c. `next-two-dates.yaml` shows Two possible dates and NOT CALLED, and names both dates.
    - d. Whole term opens the list page, and Back returns.
    - e. With the largest text size, nothing is cut off and the button works.
    - f. VoiceOver reads in the order given under The layout.
    - g. With the iPhone's time zone set to Tokyo, the days stay the same.
    - h. With the clock started at 11:58 PM on February 28, 2027 and `minimal.yaml` on screen, "Tomorrow" turns into "Today, Mar 1, 2027" while the app stays open. The same happens after a second start when the app is in the background at midnight.
    - i. The normal build shows the words for the day of the run, which the builder's comment gives with that date. After a forced quit and a new start, the opening screen comes back.
12. The builder damages the stored file in the iPhone Simulator, and the pull request shows a picture of the result: Cannot be read, UNKNOWN, the sentence, and Import a terms file as the only button. Pressing it opens the file picker. After a good import the new file's date appears.

## Boundaries and mutants

This slice's required boundaries are the day before a date, the day itself and the day after, for an observation, the final valuation and the maturity. The four level boundaries of `AGENTS.md` (95.00%, 94.99%, 60.00% and 59.99%) cannot occur, because the slice reads no level. Each line below is a claim, with the mutants that the suite must kill at least. The pull request names the test that kills each one.

1. **The next date is right.** Today counts as passed. A candidate is picked. An open date is ignored, one mutant for each of the five kinds in rule 5. An undated first observation is ignored. An estimated observation after the final valuation is kept, or the cut uses the earliest candidate and not the latest. A passed candidate of the final valuation is ignored. A candidate on the settled day itself makes that day unsettled. Dates that clash are not noticed.
2. **The screen says how sure the date is.** ESTIMATE is dropped, or a primary date gets it. On a day with two things, the more certain source is named. The mark of rule 6 is dropped. An uncertain name is shown as Next observation date. A candidate is dropped from the sentence. Two possible dates stands although one of them has passed. The big line counts sources and not days. A missing date reads as possible dates.
3. **The call status claims no more than the dates prove.** NOT CALLED still stands on the first observation day. UNKNOWN stands the day before it. A missing first observation date counts as not called. Only the latest candidate is compared with today. Dates that clash keep NOT CALLED.
4. **The day is today's, in New York.** The day comes from the iPhone's own time zone. The clock is read once, when the app opens. The day is not worked out again when the app becomes active. The timer is missing while the app is open.
5. **An unreadable file is never shown as no file.** A failed read opens the list page as if nothing was stored. An unreadable protection mark deletes the pair. A damaged file leaves the last date on the screen. A damaged file offers no import. A file that is not readable right now offers one.
6. **Both pages agree.** The list page takes its dates from the raw schedule. The number of dates left out is missing. The line about the missing final valuation date is missing.
7. **The comparison with the engine is real.** A note that the engine refuses is skipped. The next-date answer is left out of the line that Node and the phone compare. The two use different days.

## Dependencies, seats and claims

No new dependency. The seats are those that `AGENTS.md` pins for a sensitive-path pull request on the day the build starts. The pull request lists each acceptance criterion with its command and result.
