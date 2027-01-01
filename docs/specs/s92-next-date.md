# S92: Next date

- **Status:** Beni approved this text on December 27, 2026, after the corrections from Codex's review. Later that day Beni approved 13 repaired phones, and then the changes that bring this text into line with them. Codex read it three times on the spec pull request, PR #117, on December 28, as the plan challenge and in two re-reads. This text carries the fixes for what it found here.
- **Release:** toward v0.1.0. It ships no version of its own.
- **Branch:** `s92/next-date`, one draft pull request.
- **Stories:** S90's Today screen, and stories 3.4 (estimated dates carry ESTIMATE) and 4.1 (call status, Unknown when closes are missing), each in part.
- **Sensitive paths:** `packages/core/**`, `apps/ios/**`, `packages/plugin-mln/**` for one new test, and `tools/ios/allowlist.txt` for the names that the new screen brings.
- **Design rung:** done. Beni approved the opening screen on December 26, 2026, and its repaired states on December 27. They are phones 1 to 5 on the Pen page Screen · Repairs, and they win where an older page differs. This slice builds the layout and the words, not the picture.
- **Written by:** the PM (Claude, Opus 5.6 Extra High, by Beni's word of 2026-12-26 for this sensitive-path plan), against `main` at `bd020d5`. The base of this spec's pull request is `561368b`. Between the two, no file under `packages/`, `apps/`, `schemas/`, `fixtures/`, `tools/ios/`, `tools/generators/`, `tools/acceptance/` or `tools/tripwire/` changed.
- **Amended:** December 28, 2026, in the pull request that builds this slice, by Beni's ruling of that day ("Yes, on my iPhone"). The damaged file of criterion 12 is checked on Beni's iPhone and not in the iPhone Simulator. The Verification build gains a second switch for it, and this file joins criterion 8's list. Also amended on December 30, 2026, by Beni's ruling of that day ("Yes, fix it in #121"): one step of S91's first import changes.
- **Before the build:** PR #119, which brings keel's records into line with ruling 1 below, merges first. Without it ADR-0009 allows only one iOS slice beside Milestone 1, S91.
- **Not in this repository:** the Pen page, because prototypes stay local, and the old draft named under The rule for the next date, which is the PM's first draft of this slice, of 2026-12-23. The build needs neither: the words, sizes, colours and places are all in this file.

## Goal

When a terms file is stored, keel opens on one screen that answers three questions: what is the next date, how sure is it, and has the note been called. When the terms file leaves the next date open, the screen says so and says why.

## Beni's rulings

Beni gave these to the PM on decision cards, except where the entry says otherwise. Dates are in America/New_York.

1. **"Yes, the iPhone app is v0.1.0"**, 2026-12-23, to "Ship keel on the iPhone as v0.1.0?". The native Mac app becomes v0.2.0. ADR-0001, ADR-0009 and `docs/README.md` gave the older plan, a desktop app first with the iPhone as its companion. PR #119 corrects them.
2. **"Yes, S92 to S98 as listed"**, 2026-12-26, to "Approve S92 to S98 as the seven slices of v0.1.0?". They are S92 Next date, S93 Typefaces, still picture and first open, S94 Film, S95 Whole term, S96 Closes import, S97 Call status and S98 Levels. Each later slice gets its own spec.
3. **"Yes, show it with ESTIMATE"**, 2026-12-27, to "Show the next estimated date when the file lacks a final valuation date?". This is rule 8.
4. **"Yes, when the dates alone prove it"**, 2026-12-27, to "Say NOT CALLED before the first observation, even when the payoff can't be worked out?". The option added: "If the file's dates contradict each other, it says UNKNOWN."
5. **"Approve all 13"**, 2026-12-27, for the 13 repaired phones. Phones 1 to 5 are this slice's.
6. **"Approved!"**, 2026-12-27, in Beni's own message, for the whole text after Codex's review. **"Yes, approve the changes"**, the same day, to "Approve the build spec's changes for the 13 repaired phones?".

## Decisions

1. **The rule lives in the shared core.** A new pure function, `nextDate(terms, calendar, today)` in `packages/core/src/next/`, returns facts and codes, never sentences. Its answer holds the next date, what is open and why, the call status, and every date of the note with its state: passed, next, ahead, open or left out. It reads no clock: the app passes in the day. The Mac app can use the same function later.
2. **The day is New York's, in the Gregorian calendar.** The app works out today's year, month and day with a Gregorian calendar set to the time zone America/New_York, whatever calendar, language, region or time zone the iPhone is set to. A phone on the Buddhist calendar would otherwise pass the year 2570 for 2027. The dates on the screen are written from the core's year, month and day, never through the iPhone's own calendar. The app works the day out again when it becomes active and once a minute while it is open. The clock and this refresh live in `KeelCoreHost`, so tests can set the time and move it past midnight.
3. **Every sentence lives in `Copy.swift`, as in S91.** A pure Swift function turns the core's answer into the words on the screen, so tests can read them without a phone.
4. **No file that is not text.** This slice uses the iPhone's own typefaces and the flat background #020504. S93 brings the approved typefaces and the picture.
5. **Both pages use one answer.** Whole term opens S91's list page, with a way back, until S95 replaces it. The list page keeps its look, but its dates now come from the same answer as the opening screen. An observation from keel's schedule after the final valuation is left out, and a line says how many were. Another line says when the file gives no final valuation date.
6. **A file that cannot be read is not the same as no file.** The stored terms file has four states: none, not readable right now, damaged, or ready.
   - **None.** The app opens on the list page, exactly as today.
   - **Not readable right now.** keel cannot read the file or its protection at this moment, for example while the iPhone is locked. keel keeps the file and tries again each time the app becomes active. The opening screen offers no import, because the file is probably fine. Whole term stays and opens the list page. An import there can fail too, because S91 first copies the old file aside. S91's message says so, and the old file stays. If the trouble never ends, the way out is to delete the app and install it again: the phone's copy can always be imported again.
   - **Damaged.** Its bytes are not text, its record is broken, or this build refuses its terms. keel keeps it until you import another. The opening screen then has one button, Import a terms file. It opens the list page, where S91's words about cloud providers stand above S91's own import action. The iPhone's file picker opens only from there, because S91 asks for those words before the picker.
   - **Ready.** The opening screen shows its date.

   On the list page, S91's line that no terms file is imported yet stands only in the state none. When the file is not readable right now, or damaged, the opening screen's sentence about it stands in that place. When this build refuses its terms, S91's own message and line numbers stand there.

   After a good import the list page shows the new file, and its way back leads to the opening screen with the new file's date. After a refused one it shows S91's message and its line numbers, and the old file stays.
7. **An unreadable protection mark no longer deletes a file.** Today S91's store removes the stored pair, the terms file and its record, when it cannot read the pair's protection. From S92 on, reading the protection of the pair has three results. **Exact:** both files have complete protection and are left out of backups. **Wrong:** keel could read the protection of at least one of the two, and it is not exact. **Cannot be read:** everything else. Each place that reads it follows this table.

   | Where | Exact | Wrong | Cannot be read |
   | --- | --- | --- | --- |
   | The app starts or becomes active | keel reads the file | keel removes the pair, and the list page says so | keel removes nothing. The state is not readable right now |
   | keel finishes an interrupted import, from S91's `rollback` folder | The old pair is back, and the folder goes | keel removes the pair, and the folder goes | keel removes nothing, and the folder stays. The state is not readable right now, and keel tries again when the app becomes active |
   | An import has failed | The old pair is back | keel removes the pair, and the list page says so | keel removes nothing. The state is not readable right now |
   | The copies of the old pair that an import puts aside first, in S91's `staging` folder | The import goes on | The import fails, and the old pair stays in place | The import fails, and the old pair stays in place |
   | The new file and record, during an import | The import counts | The import fails, and the old pair stays or comes back | The import fails, and the old pair stays or comes back |

   While the `rollback` folder is there, the state is never none, and an import is refused. Only one of the two files is no pair, and keel removes it as today.
8. **The Levels button** does not appear until S96, and its place stays empty.

## The rule for the next date

The old draft's rule stays. "Settled" and "not settled" are words of the rule only. The screen never shows them, because readers took "not settled" to mean "not paid". Tests on made-up notes and Codex's reviews added what the last list names.

**The dates**

1. The dates in play are the observation dates, the final valuation date and the maturity date. An observation on the final valuation date is the final valuation. Candidates that all give the same day count as that one day.
2. If the terms file lists the observation dates, the list alone gives them. The separate field for the first observation is then only the earliest day on which an observation can fall. It is never a next date of its own. If the file has no list, that field gives the first observation, and keel's schedule works out the later ones. keel's engine reads the file in the same way.
3. An observation that keel's schedule worked out does not exist when it is later than the final valuation date. When the final valuation date is in conflict, its latest possible day is the limit. An observation that the file itself lists is never removed like this, also when its status is estimate. It keeps its place in rule 4 and can clash.
4. The dates must fit together in this order: trade, settlement, the first observation field, the listed observations, final valuation, maturity. The first observation comes at least one day after the settlement, and each listed observation at least one day after the one before it. Other neighbours may share a day. A date that the file does not give keeps its place in the order, with its distance to both neighbours. So the first listed observation must come after the settlement day even when the first observation field is empty. If no choice among the dates and candidates fits, the dates clash, and keel shows no next date on any day. The screen names the two dates that clash.
5. Each date has its **possible days**. For a date with one single day, that is the day. For a date in conflict, they are the candidates that fit rule 4 with some choice of the other dates. For a date that the file does not give, they are all the days that rule 4 leaves for it. A candidate that does not fit is not a possible day, but the screen still shows it and says that it does not fit. A date in conflict stays in conflict even when only one of its candidates fits.

**The next date**

6. The next settled date is the earliest day, today included, on which a date in play has its one single day.
7. The next date is **not settled** when a date in conflict, or one that the file does not give, has a possible day from today on and before that settled date. The settled day itself does not count. If no date is settled, every possible day from today on counts. The same holds for the later observations when keel cannot work out the schedule. Their possible days run from the day after the first observation's earliest possible day to the day before the final valuation's latest possible day. If the file does not give the first observation date, they start with its own earliest possible day. If it does not give the final valuation date, they end with the maturity's latest possible day.
8. When the file does not give the final valuation date, an observation that keel's schedule worked out still shows, always with ESTIMATE, by Beni's ruling. An earlier final valuation would come first, and it would remove that observation. So the core's answer marks that observation as depending on the final valuation. It marks the day too, as long as a final valuation could still give another next date. For a day with that observation alone, that is always so. For the maturity day it is so until the day itself: that day comes in any case, but an earlier final valuation would come before it. On the maturity day nothing can come first any more, so the day is certain, and only the observation keeps the mark.
9. When the final valuation date is in conflict, a passed candidate can still matter. If the settled day has only an observation that keel's schedule worked out, and a possible day of the final valuation lies before it, the next date is not settled. Say the candidates are October 30, 2030 and February 26, 2031, and today is November 15, 2030. The estimated observation on December 2 exists only if the later candidate is right.
10. When several things are open, the one with the earliest possible day from today on comes first. On the same day the order is observation, later observations, final valuation, maturity. A final valuation date that the file does not give comes after everything else that is open, and a missing maturity date comes last. The opening screen names the first one.
11. After the maturity date, or after its latest possible day, there is no later date.
12. keel never picks a candidate and never fills in a missing date, also when the order leaves only one day for it.

On the list page, a date with one single day is passed, next or ahead. A date in conflict or without a date is open until its last possible day has passed, and then passed. An observation that rule 3 removes is left out. When the dates clash, none of them is next, and the page shows what the file gives, as S91 does.

What this adds to the old draft:

- **A passed candidate can still matter.** That is rule 9.
- **Today is always shown.** When a settled date is today, nothing can come before it, so the screen shows today. Rules 4 and 9 are the only exceptions.
- **A missing final valuation or maturity date waits its turn.** The screen names it only when nothing else is open. It still keeps the next date open: when the last observation may have passed already, the final valuation can be any day from today on.
- **Dates that clash are never shown as a next date.** That is rule 4. keel's engine refuses such a note too.
- **A candidate that cannot be right opens nothing.** That is rule 5. If one source puts the final valuation before the first observation, that candidate does not hide the first observation date.
- **A certain day can have an uncertain name.** Say December 1 is an estimated observation and also a candidate of the final valuation. The day is certain, but not which of the two it is. The line above then reads Next date, and the sentence gives the candidates. When the file does not give the final valuation date, two other days have the same trouble, because that date may be the same day: the last observation in the file's list, and the first observation date of a file without a list.

## The call status without closes

This slice has no closing prices, so it can say only two things. **NOT CALLED** needs proof from the dates alone that no observation can have happened yet:

- the file dates the first observation, in its own field or as the first one listed, and at least one of the two comes from a primary source, a document, an advisor or your own entry. A date whose status is estimate or assumed is a plan and proves nothing. keel's payoff engine draws the same line;
- every observation date and final valuation date that the file gives, with every candidate, is after today. A candidate that does not fit the other dates counts here too, because keel cannot say which source is wrong;
- the dates fit together, as rule 4 asks.

In every other case the status is **UNKNOWN**. A date that is missing never counts as proof.

By Beni's ruling, NOT CALLED stands on this proof even when keel's payoff engine cannot work on the note, for example because its rounding rule is unknown. So the engine and the screen can differ before the first observation. Criterion 4 lists the only reasons allowed for that.

In the other direction there are three exceptions. In each the engine says live, and the screen claims less and stays at UNKNOWN:

- the first observation date has come, but the first listed observation is still ahead;
- a candidate that does not fit the other dates has passed, either of the final valuation date or of a listed observation;
- the dates clash only through a final valuation date or a listed observation in conflict. The engine checks the order of such a date only when it is one single day.

## The words

| Situation | Line above | Big line | Beside it |
| --- | --- | --- | --- |
| A date ahead | Next observation date, Final valuation date or Maturity date | Mon, Mar 1, 2027 | In 68 days, or Tomorrow |
| Two certain things on one day | Next observation and maturity date, or Final valuation and maturity date | Mon, Mar 3, 2031 | In 68 days |
| A certain day on which nothing has a certain name | Next date | Tue, Dec 1, 2026 | In 11 days |
| The day itself | the same | Today, Mar 1, 2027 | nothing |
| Not settled: two different days, both possible, and none has passed | Next observation date, Final valuation date or Maturity date | Two possible dates | nothing |
| Not settled: more different days, all possible, and none has passed | the same | 3 possible dates | nothing |
| Not settled for any other reason | the same, and Next observation date for the later observations | Date not known | nothing |
| Dates that clash | Next date | Date not known | nothing |
| After maturity | These terms have | No later date | nothing |
| The stored file cannot be read, is damaged or is refused | The stored terms file | Cannot be read | nothing |

The line above names only what is certain to happen on that day. By rule 1 an observation on the final valuation date is the final valuation. So an observation is not certain when the final valuation may fall on its day:

- the final valuation date is in conflict, and one of its possible days is that day;
- the file does not give the final valuation date, and the observation is the last one in the file's list. keel's engine leaves the role of that day open too;
- the file has no list and does not give the final valuation date, and the observation is the first one, on the day that the file gives. The order in rule 4 lets the final valuation share that day.

If the maturity is certain on that day, the line then reads Maturity date, and if nothing is, it reads Next date. In a file without a final valuation date, two kinds of observation keep their name. A listed one before the last one does, because the final valuation cannot come before the last. One that keel's schedule worked out does too: Beni's ruling shows it with ESTIMATE, and it has the mark of rule 8. That includes one on the maturity day, as in the row of `minimal.yaml` on 2031-03-03.

A tag stands after the line above only when the big line shows a date. It says where the date comes from: ESTIMATE in its dashed outline, From a primary source, or one of Unverified: document, Unverified: advisor, Unverified: your own entry and Unverified: assumed. When the line names two things, the tag gives the least certain source of the two. Under Next date it gives the source of the date that makes the day certain. From least to most certain, the order is estimate, assumed, your own entry, advisor, document, primary.

One sentence stands under the call status. The first of these that applies gives it: the stored file cannot be shown, the dates clash, the date is not settled, a date in conflict may fall on the settled day, a final valuation date that the file does not give keeps an observation from its name, and then the call status. When several dates in conflict may fall on the settled day, the sentence names the first in the order observation, final valuation, maturity, and of two listed observations the earlier one.

| Situation | Sentence under the call status | Status of the words |
| --- | --- | --- |
| NOT CALLED | The first observation date has not come yet. | new |
| UNKNOWN | No closes yet, so keel cannot tell if the note was called. | approved, without its last part |
| UNKNOWN, and today is an observation before the final valuation | No closes for today yet, so keel cannot tell if the note is called. | approved, without its last part |
| UNKNOWN only because the first observation date is an estimate or an assumption | The first observation date is not confirmed, so keel cannot tell if the note was called. | new |
| UNKNOWN only because a candidate that does not fit has passed | The terms file also puts the final valuation on Aug 3, 2026, so keel cannot tell if the note was called. The same words serve an observation. With several such days, the earliest is named. | new |
| Not settled, two days | The terms file gives two dates, Mar 1, 2027 and Mar 3, 2027. keel picks neither. | approved |
| Not settled, more days | The terms file gives 3 dates, from Mar 1, 2027 to Mar 8, 2027. keel picks none. | new |
| An observation without a date in the file's list | Observation 2 has no date in the terms file, so it may come first. | new |
| Later observations open, an input in conflict | The maturity date is in conflict, so keel cannot work out the observation dates. | approved |
| Later observations open, an input missing | The terms file does not give the call frequency, so keel cannot work out the observation dates. | new |
| No list, and no first observation date | The terms file does not give the first observation date, so keel cannot work out the later ones. | new |
| Final valuation missing | The terms file does not give the final valuation date. | new |
| Maturity missing | The terms file does not give the maturity date. | new |
| A date in conflict may fall on the settled day | The final valuation is on Dec 1, 2026 or Mar 1, 2027. keel picks neither. With more days: The final valuation is on one of 3 dates, from Dec 1, 2026 to Mar 1, 2027. keel picks none. The same words serve observation 3 and the maturity. | new |
| One of the days in conflict does not fit, in each of the three sentences above that give such days | After that sentence: Mar 4, 2031 does not fit the file's other dates. With more: 2 of them do not fit the file's other dates. | new |
| The file does not give the final valuation date, and it may fall on the day of an observation that is not certain | The terms file does not give the final valuation date, which may be this same day. | new |
| Dates that clash, each a single day | The terms file puts observation 3 on Mar 3, 2031, after the final valuation on Feb 26, 2031. | new |
| Two single days that clash because they are the same | The terms file puts settlement and the first observation on the same day, Jun 1, 2026. | new |
| Dates that clash, with a date in conflict or a missing date between them | The dates for the first observation and the final valuation do not fit together. | new |
| Dates that clash only when three or more are taken together | The dates in the terms file do not fit together, so keel shows no date. | new |
| The stored file is not readable right now | keel cannot read the stored terms file right now, so it shows no date. | new |
| The stored file is damaged | The stored terms file is damaged, so keel shows no date. | approved |
| This build refuses the stored terms | The stored terms file is not valid in this build, so keel shows no date. | new |

When the date is not settled, the dates clash or a name is uncertain, the sentence explains the date and not the call status, as on the repaired phones 3 and 4. The number of dates counts different days, not sources, and includes the ones that do not fit. When the date is not settled and one of those days has passed or does not fit, the big line reads Date not known, because that day cannot be the next one. The sentence still gives all the dates. A settled day always stands in the big line, whatever the sentence says about another date. When the first observation date is not confirmed and a day that does not fit has passed as well, the sentence about the first observation date stands. When two dates clash and there are several such pairs, the sentence names the earliest date in rule 4's order that cannot stand, and the nearest one before it that it clashes with. When the stored file cannot be read, the call status is UNKNOWN, and Decision 6 says which button stands. When keel removed a file for its lost protection, the list page says: The stored terms file lost its protection, so keel removed it.

The approved sentences about missing closes end in "Import them under Levels." The Levels button arrives with S96, so S92 shows them without that last part, and S96 adds it.

The core's schedule has six reason codes and three inputs: the first observation date, the maturity date and the call frequency. Every sentence uses the input and the date that the core's reason names. When there are several reasons, the sentence names the first, in the core's order. A test goes through all twelve payloads, the three input codes with each of the three inputs and the other three codes, and fails when one has no sentence of its own.

- **`input-conflict` and `input-unknown`:** the two sentences above, with the input's name.
- **`input-invalid`:** The call frequency is not usable, so keel cannot work out the observation dates. The sentence uses the name of the input that the reason gives, as the other two do.
- For the first observation date all three end in "so keel cannot work out the later ones".
- **`anchor-after-maturity`:** the sentence for dates that clash, because rule 4 finds this first.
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

The tests hold every row. `minimal.yaml` and `example-autocall.yaml` are keel's made-up files. The other rows change or add terms of `minimal.yaml` in the test. A row with a final valuation date uses a copy marked `mln-terms/0.2`, because version 0.1 refuses that field. Every row's terms must first load without an error. `minimal.yaml` gives no final valuation date. In the first column, "an estimate" and "assumed" are the status of the date before them, and the test adds the rule or the note that such a status needs.

The third column gives the whole answer, and a test fails when the core's answer says more or less than its row. A date with nothing named is an observation. *Name uncertain* means that the line above reads Next date. *Marked* means both marks of rule 8, on the observation and on the day, and *observation marked* only the first. *Same day* names the date that the sentence says may be on that day too. A row that is not settled names the open date that comes first and why it is open: it is missing, one of its days does not fit, or else it is in conflict. A row that is not settled reads Date not known, except where it says Two possible dates.

| Made-up terms | Today | Next date | Call status |
| --- | --- | --- | --- |
| minimal.yaml | 2026-08-31 | 2026-09-01, primary, 1 day, name uncertain, same day: final valuation missing | NOT CALLED |
| minimal.yaml | 2026-09-01 | today, primary, name uncertain, same day: final valuation missing | UNKNOWN |
| minimal.yaml | 2026-09-02 | 2026-12-01, ESTIMATE, 90 days, marked | UNKNOWN |
| minimal.yaml | 2026-12-23 | 2027-03-01, ESTIMATE, 68 days, marked | UNKNOWN |
| minimal.yaml | 2031-03-02 | 2031-03-03, observation and maturity, ESTIMATE, 1 day, marked | UNKNOWN |
| minimal.yaml | 2031-03-03 | today, observation and maturity, ESTIMATE, observation marked | UNKNOWN |
| minimal.yaml | 2031-03-04 | no later date | UNKNOWN |
| example-autocall.yaml | 2026-07-31 | 2026-08-01, primary, 1 day | NOT CALLED |
| example-autocall.yaml | 2026-12-23 | not settled: later observations, maturity in conflict | UNKNOWN |
| example-autocall.yaml | 2031-07-09 | today, final valuation, primary | UNKNOWN |
| example-autocall.yaml | 2031-07-10 | not settled: maturity: Two possible dates | UNKNOWN |
| example-autocall.yaml | 2031-07-28 | no later date | UNKNOWN |
| Final valuation 2030-12-02 | 2030-12-02 | today, final valuation, primary | UNKNOWN |
| Final valuation 2030-12-02 | 2030-12-03 | 2031-03-03, maturity, primary, 90 days | UNKNOWN |
| Final valuation unknown | 2026-11-20 | 2026-12-01, ESTIMATE, 11 days, marked | UNKNOWN |
| Final valuation 2030-11-29 or 2031-02-26 | 2030-09-04 | not settled: final valuation: Two possible dates | UNKNOWN |
| Final valuation 2030-10-30 or 2031-02-26 | 2030-11-15 | not settled: final valuation | UNKNOWN |
| Final valuation 2030-11-29 or 2031-02-26 | 2031-02-27 | 2031-03-03, maturity, primary, 4 days | UNKNOWN |
| Final valuation 2026-12-01 or 2027-03-01 | 2026-11-20 | 2026-12-01, ESTIMATE, 11 days, name uncertain, same day: final valuation | UNKNOWN |
| Final valuation 2026-12-01 or 2027-03-01 | 2026-12-01 | today, ESTIMATE, name uncertain, same day: final valuation | UNKNOWN |
| Final valuation 2027-03-01, from two sources in conflict | 2027-02-20 | 2027-03-01, final valuation, primary, 9 days | UNKNOWN |
| Listed 2026-09-01, no date, 2027-03-01 | 2026-09-02 | not settled: observation 2 missing | UNKNOWN |
| Listed 2026-09-01, no date, 2027-03-01 | 2027-03-01 | today, primary, name uncertain, same day: final valuation missing | UNKNOWN |
| Listed 2026-09-01, no date, 2027-03-01 | 2027-03-02 | not settled: final valuation missing | UNKNOWN |
| Listed, the third is 2027-03-01 or 2027-03-03 | 2027-03-02 | not settled: observation 3 | UNKNOWN |
| Listed 2026-09-01, 2026-12-01, 2027-03-01, final valuation 2027-02-26 | 2026-10-01 | dates clash: observation 3 and final valuation | UNKNOWN |
| Listed 2026-09-01, 2026-12-01, 2027-03-01, final valuation 2027-02-26 | 2027-02-27 | dates clash: observation 3 and final valuation | UNKNOWN |
| First observation 2026-09-01 or 2026-09-03 | 2026-08-31 | not settled: observation 1: Two possible dates | NOT CALLED |
| First observation 2026-09-01 or 2026-09-03 | 2026-09-02 | not settled: later observations, first observation in conflict | UNKNOWN |
| First observation unknown, listed 2026-09-01, 2026-12-01 | 2026-08-31 | 2026-09-01, primary, 1 day | NOT CALLED |
| First observation unknown, listed no date, 2026-12-01, 2027-03-01 | 2026-09-02 | not settled: observation 1 missing | UNKNOWN |
| First observation 2031-04-01 | 2026-10-01 | dates clash: first observation and maturity | UNKNOWN |
| First observation 2030-05-22 | 2027-02-01 | 2030-05-22, primary, 1,206 days, name uncertain, same day: final valuation missing | NOT CALLED |
| Call frequency unknown | 2026-12-23 | not settled: later observations, call frequency missing | UNKNOWN |
| Maturity unknown | 2026-12-23 | not settled: later observations, maturity missing | UNKNOWN |
| First observation unknown, listed 2026-03-04, 2026-12-01 | 2026-03-01 | dates clash: settlement and observation 1, the same day | UNKNOWN |
| First observation unknown, listed 2026-03-05, 2026-12-01 | 2026-03-01 | 2026-03-05, primary, 4 days | NOT CALLED |
| First observation 2026-09-01, an estimate | 2026-08-31 | 2026-09-01, ESTIMATE, 1 day, name uncertain, same day: final valuation missing | UNKNOWN |
| First observation 2026-09-01, assumed | 2026-08-31 | 2026-09-01, assumed, 1 day, name uncertain, same day: final valuation missing | UNKNOWN |
| First observation 2026-09-01, your own entry | 2026-08-31 | 2026-09-01, your own entry, 1 day, name uncertain, same day: final valuation missing | NOT CALLED |
| First observation 2026-09-01, an estimate, listed 2026-09-01, 2026-12-01 | 2026-08-31 | 2026-09-01, primary, 1 day | NOT CALLED |
| Listed 2026-09-15, 2026-12-01 | 2026-08-31 | 2026-09-15, primary, 15 days | NOT CALLED |
| Listed 2026-09-15, 2026-12-01 | 2026-09-01 | 2026-09-15, primary, 14 days | UNKNOWN |
| Listed no date, 2026-12-01 | 2026-08-31 | not settled: observation 1 missing | NOT CALLED |
| Listed 2026-09-01, no date, 2026-09-02 | 2026-08-31 | dates clash: observation 1 and observation 3 | UNKNOWN |
| First observation unknown | 2026-08-31 | not settled: later observations, first observation missing | UNKNOWN |
| Final valuation 2026-08-03 or 2031-02-26 | 2026-07-31 | 2026-09-01, primary, 32 days | NOT CALLED |
| Final valuation 2026-08-03 or 2031-02-26 | 2026-08-10 | 2026-09-01, primary, 22 days | UNKNOWN |
| Final valuation 2030-10-30 or 2031-03-03 | 2030-11-15 | not settled: final valuation | UNKNOWN |
| Final valuation 2026-08-03 or 2026-12-01 | 2026-11-20 | 2026-12-01, ESTIMATE, 11 days, name uncertain, same day: final valuation, 2026-08-03 does not fit | UNKNOWN |
| Final valuation 2031-02-26 or 2031-03-04 | 2031-02-20 | not settled: final valuation, 2031-03-04 does not fit | UNKNOWN |
| Final valuation 2031-02-26 or 2031-03-03 | 2031-02-27 | 2031-03-03, maturity, primary, 4 days, same day: final valuation | UNKNOWN |
| Listed 2026-09-01, 2027-02-26 as an estimate, final valuation 2027-02-26 | 2026-10-01 | 2027-02-26, final valuation, primary, 148 days | UNKNOWN |
| Listed 2026-09-01, 2027-03-01 as an estimate, final valuation 2027-02-26 | 2026-10-01 | dates clash: observation 2 and final valuation | UNKNOWN |
| Listed 2026-09-01, 2031-03-01 or 2031-03-03 | 2031-03-02 | not settled: final valuation missing | UNKNOWN |
| Listed 2026-09-20, 2026-09-15 or 2026-09-30, 2026-09-25 | 2026-08-31 | dates clash: only all three together | UNKNOWN |
| Listed 2026-09-01, 2026-12-01 | 2026-11-20 | 2026-12-01, primary, 11 days, name uncertain, same day: final valuation missing | UNKNOWN |
| Listed 2026-09-01, 2031-03-03 | 2031-02-20 | 2031-03-03, maturity, primary, 11 days, same day: final valuation missing | UNKNOWN |
| First observation 2031-03-03 | 2031-02-20 | 2031-03-03, maturity, primary, 11 days, same day: final valuation missing | NOT CALLED |
| Listed 2026-09-01, 2026-12-01, final valuation 2026-12-01, maturity unknown | 2026-12-02 | not settled: maturity missing | UNKNOWN |
| Listed 2026-03-03 or 2026-09-01, 2026-12-01 | 2026-03-04 | not settled: observation 1, 2026-03-03 does not fit | UNKNOWN |
| Listed 2026-09-01, 2026-12-01 or 2026-12-02, final valuation 2026-08-03 or 2026-12-02 | 2026-12-02 | not settled: observation 2 | UNKNOWN |
| Listed 2026-09-01, 2026-12-01 or 2026-12-02, final valuation 2026-12-02, maturity 2026-12-02 or 2026-12-04 | 2026-12-02 | today, final valuation, primary, same day: observation 2 | UNKNOWN |
| Maturity 2031-03-03 or 2031-03-04, final valuation 2031-02-26 | 2026-09-02 | not settled: later observations, maturity in conflict | UNKNOWN |

In the last row both maturity dates would give the same next observation. keel's schedule stops at any input in conflict, and v0.1.0 leaves that as it is.

In the row with the final valuation 2026-08-03 or 2026-12-02, both days of observation 2 give the same next date, because only one day of the final valuation fits. By rule 12 keel does not use that, so the row stays not settled.

## Scope

- `packages/core/src/next/` with the rule, its types and its tests, including a purity test like the schedule's. `packages/core/src/index.ts` exports `nextDate`. Two tests pin the list of exports, `packages/core/src/index.test.ts` and `tools/acceptance/test/core-entry.test.mjs`, and both gain that one name.
- `keelScreen` in `CoreSession.swift` takes today's date and returns the answer beside the summary and the schedule. `keelParityLine` and `apps/ios/bundle/oracle.mjs` take the same day and print the same answer. The app's `core.js` is built again and committed.
- `KeelCoreHost`: the New York day, the clock and refresh, the four file states and the three protection results in `SnapshotStore.swift`, the opening screen's words and buttons, the list page's dates and the fit rules, each with tests. The fit rules take the measured widths of the words as inputs.
- Three S91 tests pin the old deletion of a pair whose protection cannot be read, and S92 turns only that part of each around:
  - `testAThrownSealReadChecksBothFilesAndRendersNoFileWithTheStoreError` in `SnapshotDiskTests.swift`: the pair stays, the state is not readable right now, and the list page shows that sentence and not the line about no file.
  - `testAReadBackThatIsNotExactRemovesBothFiles` in `SnapshotRecoveryTests.swift`: its two cases called "unreadable", one for each file, now keep the pair, and the old file is back after the next start. Its other six cases read a wrong protection and stay as they are.
  - `testFailedImportClearsRemovedFileRowsAndKeepsRowsForASealedFile` in `SnapshotRecoveryTests.swift`: with a protection that cannot be read, the list page shows the sentence of not readable right now, and no line about no file. The old expectation stays in the same test for a protection that reads as wrong.

  Every other S91 storage test stays as it is and passes. If a fourth one has to change, the builder stops and asks. The pull request shows both versions of the three.
- `apps/ios/Keel`: the opening screen, its sentences in `Copy.swift`, the way to S91's page and back, and the button for a damaged or refused file, which opens that page.
- In the Verification build only, which S91 made for runs on the iPhone, two switches at the start of the app. One starts the app's clock at a chosen minute, and it runs on from there. The other damages the stored terms file, for criterion 12. Their code stands behind the same build flag as S91's log, so the normal build has neither.
- Two new made-up terms files from the generator. `next-far.yaml` settles on 2026-05-22, allows no call for 48 months and has its first observation on 2030-05-22, so keel's engine accepts it. `next-two-dates.yaml` has a first observation with two candidates in 2028.
- Those two files join the generator's manifest. `ParityTests.swift` pins the number of terms files at 33. It becomes 35, and the test also names the two new files, so none of the old ones can go missing.
- One test in `packages/plugin-mln`, `next-date.test.ts`, that compares the rule with the engine.
- `tools/ios/allowlist.txt`: keel checks the finished app against a list of allowed names. A new line for a name that the new screen needs carries its reason, as S91's lines do. No ban changes.
- `GLOSSARY.md` gains next date, not settled and possible day, and says that the last two are words of the rule and never stand on a screen.

## What it does not do

- No closes, no CALLED, no distances and no levels.
- No picture, film, typeface file or icon.
- No change to the first open, to the steps of S91's import, except that the record of a first import now reaches its place last (Beni's ruling of December 30, 2026) or to the look of S91's list page. Its dates and its new lines are the ones in Decisions 5 to 7, and what the store does with an unreadable protection is Decision 7.
- No Levels button and no sentence that names it, no reminders and no widget.
- No payoff engine on the phone, no network, no new dependency and no version number.
- No change to `packages/store`, `schemas` or the engine's own code, and none in `tools/ios` beyond the allowlist.

## Acceptance criteria

Each is checked at the head of the pull request, with `KEEL_DATA_DIR` set to an empty `mktemp -d`. A command that fails to run fails the criterion.

1. `pnpm install --frozen-lockfile && pnpm verify` exits 0 on both Node versions that CI runs, 24 and 26.
2. `pnpm --filter @keel/core test` exits 0. It covers every row under Worked examples with everything that its answer gives, all twelve reason payloads, and every day from 2026-03-01 to 2031-08-10 on `minimal.yaml` and `example-autocall.yaml`. On that walk no next date lies in the past, and a settled next date stays the same until its day has passed.
3. The same command runs the outcome test on at least 2,000 made-up notes from a fixed seed, half with a list and half without, with dates in conflict, dates missing and one day from two sources, the first observation field included. It samples no outcomes. For each note it goes through **every** set of single dates that the note allows: every candidate of a date in conflict, and for a missing date every day of a window. The window starts one day before the earliest date in the note and ends far enough after the latest one for every missing date to fall after it. It keeps the sets that pass a plain check of rule 4's order, written apart from the rule. The notes are short, so that the windows stay small: about five weeks with a list, and about seven months without one. Two shapes are made on purpose, because chance gives them too rarely: no final valuation date with an estimated observation on the maturity day, and no final valuation date with a last observation in conflict that may have passed already. A note with a list is asked on every day of its window, and a note without one on the day before, the day of and the day after its dates. The test checks these promises against the plain earliest date of each set:
   - When a date is settled, every set gives that date. When there is no later date, no set gives one.
   - When the day carries the mark of rule 8, every set gives that day, except those whose final valuation comes before it, and there is at least one of those. When only the observation carries it, every set gives the day.
   - When a date in conflict or a missing date leaves the next date open, two sets give different next dates. A note is exempt while any of its open dates has only one possible day left, because rule 12 keeps such a date open, whichever date the answer names first. The row with the final valuation 2026-08-03 or 2026-12-02 shows it. Later observations that keel cannot work out are exempt too.
   - The possible days that the core gives for the first open thing are the ones that the sets hold: every candidate that fits, or the earliest day from today on.
   - Everything that the line above would name happens on that day in every set. An observation on the final valuation date counts as the final valuation here, as rule 1 says. Only an observation with the mark of rule 8 is exempt, and it happens on that day in every set whose final valuation comes later.
   - The date that the same-day sentence names falls on that day in at least one set. When a date in conflict falls on that day in some sets and not in others, there is such a sentence.
   - When the big line counts possible dates, each of them is today or later, and some set holds it. When a sentence gives the days of a date in conflict and no set holds one of them, the sentence says that it does not fit.
   - The dates clash exactly when no set is left.
   - When the rule says NOT CALLED, no set has an observation or a final valuation today or earlier.

   The test prints how many notes and days fell under each promise and fails when one has none. Three control runs must make it fail: one that also keeps sets that break the order, one that leaves out, for each missing date, the first day that the order allows for it, and one with a broken rule that counts one day from two sources as two days. The notes are split over several test cases, so that each stays under Vitest's limit of five seconds.
4. `pnpm --filter @keel/plugin-mln test` exits 0 with the new test, which compares the rule with the engine in three ways:
   - It walks all 13 golden notes, each from its trade date to its maturity date, both included. That is 22,154 days. With the stored closes the engine names a next date on 10,050 days. The rule names the same date on 9,960 of them, and the other 90 are observation days whose closes are in. Without closes the engine says live on 2,200 days, unknown on 18,126 and refuses the note on 1,828. NOT CALLED stands on exactly those 2,200 days. The refused days all belong to `g12-listed-after-final`, where the rule says that the dates clash. The walk counts its days up to maturity, because `g13-year-10000-slot` ends with the year 9999.
   - On at least 2,000 made-up notes on which every date is given, as one day or in conflict, by sources that the engine accepts as evidence (primary, another document, the advisor or your own entry), the rule says that dates clash exactly when no combination of the candidates passes the engine's own checks of the date order. Those are the engine's reasons `settlement-before-trade`, `first-call-before-settlement`, `final-valuation-before-first-call`, `final-valuation-after-maturity`, `observation-before-first-call`, `listed-after-maturity` and `listed-after-final-valuation`, and `anchor-after-maturity` inside `schedule-unavailable`. A combination whose listed dates do not rise is refused by the loader and counts as one that does not pass. Notes with a missing date, or with a date that is only an estimate or assumed, are left to criterion 3, because the engine reports that input before it looks at the order.
   - On at least 4,000 made-up notes, which also have missing dates, dates that are an estimate or assumed, and a schedule that runs past keel's calendar: where the engine says live, NOT CALLED stands, except in the three cases under The call status without closes. The test makes notes of each case and counts them apart, the last two cases both through the final valuation date and through a listed observation. Where NOT CALLED stands and the engine does not say live, the engine's reason is one of these: `input-conflict`, `input-unknown`, `input-unevidenced`, `listed-off-cycle`, `final-valuation-off-cycle`, `non-call-months-mismatch`, `date-unknown`, a feature it does not support, or `schedule-unavailable` with only `outside-calendar` or `calendar-collision` inside. Any other reason fails.

   The test names all 13 notes and fails when one is missing, when it skips a note, when one of these numbers changes, or when one of the exceptions, counted as above, or the engine's live has no made-up note.
5. `swift test --package-path apps/ios/KeelCoreHost` exits 0. Its tests hold:
   - the New York day at 2027-03-01T04:59:59Z (February 28), 2027-03-01T05:00:00Z (March 1), 2027-06-01T03:59:59Z (May 31) and 2027-06-01T04:00:00Z (June 1), with the device set to Tokyo and to Los Angeles, and with the device's own calendar set to the Buddhist one, where 2027 is 2570, and to the Japanese one;
   - two days from 2027-03-13 to 2027-03-15, across the clock change;
   - midnight in New York with the screen open, and midnight while the app is in the background: on `minimal.yaml` the words change from "Tomorrow" and NOT CALLED to "Today, Sep 1, 2026" and UNKNOWN both times;
   - every situation under The words, letter by letter, and a sentence for all twelve reason payloads; the order of the sentences where two of them could stand, and the date that the same-day sentence names where two could; the big line for two dates, for three, for two dates of which one has passed or does not fit, and for one day from two sources; the line above for every set of things that can share a day, with a final valuation that is given, in conflict or missing; and that no words on the opening screen contain "settled" or "Levels";
   - ESTIMATE on every estimated date, and no date in the big line that only a candidate gives;
   - the four file states, each across a new start of the app: a file that could not be read comes back when it can be read again, and every state but ready shows no date, no tag and no NOT CALLED. A damaged or refused file offers Import a terms file and nothing else, and the button leads to the list page with S91's words about cloud providers above its import action. A file that is not readable right now offers Whole term and no import;
   - the list page in each of the four file states: S91's line about no file only when nothing is stored, and the sentence for the other states in its place;
   - every cell of the table in Decision 7, for the terms file and for its record: a protection that reads as wrong removes the pair, and one that cannot be read removes nothing. The phone locks at each read of an import and of an interrupted import's recovery, for one read, for several and until the next start. After the next start that can read the files, the old pair is back whole, or the new one when the import counted. While the `rollback` folder is there, the state is not none and an import is refused. An import over a pair that cannot be read, or whose copies cannot be read, fails and leaves both old files byte for byte. A new file whose protection cannot be read back does not count, and the old pair comes back;
   - the list page and the opening screen on the same note and day: a note with final valuation 2027-03-01 shows no later observation on either page, and the list page counts the dates it left out;
   - the fit rules at widths 375, 390, 402 and 440 with Wed, May 22, 2030 and 68, 999 and 1,206 days, with both buttons, and the rule for the last line on every sentence under The words;
   - the same line from the phone's JavaScript and from Node for every terms file under `fixtures/synthetic/terms/`, all 35 of them. For the 4 files that the loader accepts, the line holds the next-date answer on two different days, and the test fails when an answer is missing, or when it is the same on both days for `minimal.yaml`. For the 31 that the loader refuses, the line holds the loader's diagnostics and no next-date answer, and the test fails when a refused file has one. The test counts both groups.
6. `node tools/verify/one.mjs determinism` exits 0. It makes every generated file again and checks each step's own result. `git ls-files --error-unmatch fixtures/synthetic/terms/valid/next-far.yaml fixtures/synthetic/terms/valid/next-two-dates.yaml` exits 0 too.
7. `node tools/verify/one.mjs copy` and `node tools/verify/one.mjs ios-inline` exit 0.
8. The pull request changes nothing outside this list. The command below, on one line, exits 0 and prints nothing. It prints each file that is not on the list and exits 1. It also fails when the diff is empty or when `awk` cannot run.

   `set -o pipefail; git diff --name-only origin/main...HEAD | awk '$0 !~ "^(packages/core/src/next/.|packages/core/src/index([.]test)?[.]ts$|packages/plugin-mln/src/next-date[.]test[.]ts$|apps/ios/Keel/([A-Za-z]+/)?[A-Za-z]+[.]swift$|apps/ios/Keel/Resources/core[.]js$|apps/ios/Keel[.]xcodeproj/project[.]pbxproj$|apps/ios/KeelCoreHost/(Sources|Tests)/[A-Za-z]+/[A-Za-z]+[.]swift$|apps/ios/bundle/oracle[.]mjs$|tools/acceptance/test/core-entry[.]test[.]mjs$|tools/ios/allowlist[.]txt$|tools/generators/terms/generate[.]mjs$|fixtures/synthetic/terms/(manifest[.]json|valid/next-(far|two-dates)[.]yaml)$|GLOSSARY[.]md$|docs/specs/s92-next-date[.]md$)" { print; bad = 1 } END { exit bad || NR == 0 }'`
9. `node tools/tripwire/cli.mjs .` exits 0 with no output.
10. The command below, on one line, prints `macos and verify passed` and exits 0. It exits 1 when either name is missing, is still running or did not succeed.

   `sha=$(git rev-parse HEAD) && gh api "repos/BeniCheni/keel/commits/$sha/check-runs?per_page=100" --jq '[.check_runs[] | select(.name == "macos" or .name == "verify")] | if (map(.name) | unique) == ["macos", "verify"] and all(.[]; .conclusion == "success") then "macos and verify passed" else error("macos and verify have not both passed") end'`
11. Beni's run on the iPhone, from the head of the pull request. Runs a to g use the Verification build with its clock started at noon on December 23, 2026 in New York, so the words below are exact.
    - a. `minimal.yaml` shows Mon, Mar 1, 2027, ESTIMATE, In 68 days and UNKNOWN.
    - b. `next-far.yaml` shows Wed, May 22, 2030, From a primary source, In 1,246 days and NOT CALLED.
    - c. `next-two-dates.yaml` shows Two possible dates and NOT CALLED, and names both dates.
    - d. Whole term opens the list page, and Back returns.
    - e. With the largest text size, nothing is cut off and the button works.
    - f. VoiceOver reads in the order given under The layout.
    - g. With the iPhone's time zone set to Tokyo, the days stay the same. With its calendar set to Buddhist, the date and the days stay the same too.
    - h. With the clock started at 11:58 PM on February 28, 2027 and `minimal.yaml` on screen, "Tomorrow" turns into "Today, Mar 1, 2027" while the app stays open. The same happens after a second start when the app is in the background at midnight.
    - i. The normal build shows the words for the day of the run, which the builder's comment gives with that date. After a forced quit and a new start, the opening screen comes back.
12. Beni's check of a damaged file, on the iPhone, in the same run as criterion 11, with the Verification build and `minimal.yaml` stored. The app is started once with the switch that damages the stored file. The opening screen shows Cannot be read, UNKNOWN, the sentence, and Import a terms file as the only button. Pressing it opens the list page, with S91's words about cloud providers above its import action. After a good import, the way back leads to the opening screen with the new file's date. This criterion first asked for a picture from the iPhone Simulator. The machine that builds keel has none, and the Simulator may not keep a file's protection.

## Boundaries and mutants

This slice's required boundaries are the day before a date, the day itself and the day after, for an observation, the final valuation and the maturity. For the order of the dates they are also the settlement day and the day after it, for the first observation, with the first observation field given and missing. The four level boundaries of `AGENTS.md` (95.00%, 94.99%, 60.00% and 59.99%) cannot occur, because the slice reads no level. Each line below is a claim, with the mutants that the suite must kill at least. A mutant is killed when a test fails an assertion about it: a row under Worked examples, a promise of criterion 3 or a named test. An output that only changes kills nothing. The pull request names the test that kills each one.

1. **The next date is right.** Today counts as passed. A candidate is picked. An open date is ignored, one mutant each for an observation without a date, a conflict, the later observations, the final valuation and the maturity. The first observation field shows as a next date although the file has a list. A missing first observation field drops the day between settlement and the first listed observation. A missing listed date drops its day between its neighbours. A candidate that does not fit opens the next date. A date in conflict counts as settled when only one candidate fits. An observation from keel's schedule after the final valuation is kept, or the cut uses the earliest possible day and not the latest. An observation that the file lists as an estimate is removed like one from keel's schedule. A passed candidate of the final valuation is ignored. A missing final valuation waits for a conflicting observation that may have passed already. A candidate on the settled day itself makes that day unsettled. Dates that clash are not noticed.
2. **The screen says how sure the date is.** ESTIMATE is dropped, or a primary date gets it. On a day with two things, the more certain source is named. The mark of rule 8 is dropped from the observation, dropped from the day, dropped from the day before the maturity day, or kept on the day itself when that is the maturity day. An uncertain name is shown as Next observation date, one mutant each for a final valuation in conflict, for one that a file with a list does not give, and for one that a file without a list does not give. The same-day sentence is dropped, hides that one of its days does not fit, or names the later of two dates in conflict. A candidate is dropped from the sentence. Two possible dates stands although one of them has passed, or although one does not fit. The sentence does not say which date does not fit. The big line counts sources and not days. A missing date reads as possible dates.
3. **The call status claims no more than the dates prove.** NOT CALLED still stands on the first observation day. UNKNOWN stands the day before it. A missing first observation date counts as not called. A first observation that is an estimate or an assumption proves NOT CALLED, one mutant each. A passed candidate that does not fit is ignored. Only the latest candidate is compared with today. Dates that clash keep NOT CALLED.
4. **The day is today's, in New York.** The day comes from the iPhone's own time zone. The year comes from the iPhone's own calendar. The clock is read once, when the app opens. The day is not worked out again when the app becomes active. The timer is missing while the app is open.
5. **An unreadable file is never shown as no file.** A failed read opens the list page as if nothing was stored. An unreadable protection mark deletes the pair, one mutant each for the start, the recovery and a failed import. An import goes on although the copies of the old pair cannot be read back. The list page says that nothing is stored although a file is. An unfinished recovery shows as no file. A new file counts although its protection cannot be read back. A damaged file leaves the last date on the screen. A damaged file offers no import, or opens the picker without S91's words about cloud providers. A file that is not readable right now offers one.
6. **Both pages agree.** The list page takes its dates from the raw schedule. The number of dates left out is missing. The line about the missing final valuation date is missing.
7. **The comparison with the engine is real.** A note that the engine refuses is skipped. One of the three exceptions swallows every other difference, or covers only the final valuation date and not a listed observation. The next-date answer is left out of the line that Node and the phone compare. The two use different days.

## Dependencies, seats and claims

No new dependency. The seats are those that `AGENTS.md` pins for a sensitive-path pull request on the day the build starts. The pull request lists each acceptance criterion with its command and result.
