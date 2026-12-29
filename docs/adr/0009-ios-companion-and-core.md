# ADR-0009: A native iOS companion, with its own storage, data path and notifications

- Status: Accepted on 2026-11-06, when Beni ruled Path A on S90's results (`docs/specs/s90-ios-core-spike-results.md`). Drafted 2026-11-02 as Proposed.
- Amended 2026-11-16: Beni ruled that one narrow iOS slice, S91 (`docs/specs/s91-ios-foundation.md`), may build alongside Milestone 1. Until the export slice defines the desktop's export, S91's phone imports one terms file through the Files app as an interim data path, and says that no observation, close or alert came with it. Desktop stays the system of record, the companion's release stays after Milestone 1, and the rest of this ADR stands.
- Amended 2026-12-28, by Beni's rulings of 2026-12-23 and 2026-12-26: the iPhone app is keel's first release, `v0.1.0`, and no longer a companion that follows the desktop app. The section "Amendment of 2026-12-28" says what changes and what stands. Where it differs from the amendment of 2026-11-16 or from the text after it, the section wins. That text stays as it was written.
- Deciders: Beni (owner), on the PM's recommendation.

## Amendment of 2026-12-28: the iPhone app first

Beni ruled on 2026-12-23, "Yes, the iPhone app is v0.1.0", to "Ship keel on the iPhone as v0.1.0?". The option added that the native Mac app becomes `v0.2.0`. On 2026-12-26 Beni ruled "Yes, S92 to S98 as listed", to "Approve S92 to S98 as the seven slices of v0.1.0?", and "One file, replaced at each import", to "Choose the closing prices file that you import on your iPhone".

**Order.** The rulings of 2026-11-01 and 2026-11-16, which this ADR records below and above, no longer set the order. The desktop is not the first shell, and S91 is not the only iOS slice that may build before a desktop app. Seven slices build `v0.1.0`: S92 Next date, S93 Typefaces, still picture and first open, S94 Film, S95 Whole term, S96 Closes import, S97 Call status and S98 Levels. Each has its own spec, and each spec merges before its build starts. S92's spec is PR #117.

**Role.** In `v0.1.0` the phone works alone, with no desktop app behind it as the system of record. The record is the owner's own files, and the phone reads and explains the ones that its owner imports. It still edits no terms and writes nothing back.

**Data path.** Still files only, through the Files app, with no network, no account and no sync service. An import still replaces the stored file only after validation succeeds. Two files arrive: the terms file, which S91 already imports, and from S96 one CSV file of closes for all the note's shares, with the columns Date, Ticker and Close. Each new closes file replaces the one before it. `v0.1.0` needs no desktop export, so S91's import of a terms file is no longer an interim path. Whether the Mac app exports to the phone is settled with `v0.2.0`.

**Storage.** Still no SQLite on the phone, for a new reason: the app keeps only the latest closes file that passed its checks, and never adds one import to another, so there is nothing for a database to collect. How many days that one file covers is for S96's spec. The phone's copy stays disposable, because its owner can import the same files again.

**Core.** Path A stands. Today a guard in `tools/ios/` keeps both the payoff engine and the Monte Carlo package out of the phone's bundle. Monte Carlo stays out, because "Not offered" below still holds. Whether the payoff engine comes to the phone for call status, and what that changes in the guard and in the time to start, is for S97's spec.

**Notifications.** The design stands, and none of it ships in `v0.1.0`. Reminders and a widget are outside it, and they have no slice numbers yet. So `v0.1.0` tells its owner nothing while the app is closed. This ADR leaves barrier and call events to the desktop's notifications, and until a desktop app ships that channel does not exist either. Under "Strongest argument against", that gap is therefore wider in `v0.1.0`, not narrower.

**What stands.** The keychain, "Not offered", the complete file protection, the backup exclusion, and the rule that an App Store listing is a separate question. ADR-0001 no longer stands unchanged for the desktop; its own status says why. ADR-0002, ADR-0003, ADR-0005, ADR-0006 and ADR-0008 stand, for the phone too. ADR-0004 and ADR-0007 stand for a computer, and two of their decisions do not reach the iPhone app: the SQLite file, because of "Storage" above, and the `check` command that a scheduler runs, because iOS has no equivalent. So where ADR-0007 says that alerts work without the app open, that is not true of `v0.1.0`.

**Which story goes where.** Under "Role" below, this ADR sends its reader to the journey table in S90's spec. That table is history. It splits the stories between a desktop app and a phone that reads the desktop's export, and `v0.1.0` has neither. What `v0.1.0` does is in S91's spec and in the specs of S92 to S98: S91's requirements for the import, the stored file and the guards hold until one of the later specs changes them, and those seven say what the release adds or changes.

## Context

Beni wants a native iOS companion that he uses himself, and wants to learn the iOS build and release cycle by building it. He ruled on 2026-11-01 that the iOS app does not replace the Tauri desktop app for Milestone 1: desktop stays the M1 shell and the system of record, and iOS is a post-M1 companion. The research's floor for the phone is "a read-only responsive view of Today and the instrument summary".

The phone cannot do what the desktop does for alerts. iOS gives an app no timed background run it can rely on, so ADR-0007's scheduled `check` command has no equivalent there, and a close reaches the phone only by import.

This ADR is additive. It supersedes nothing. ADR-0001, ADR-0004 and ADR-0007 stand unchanged for desktop. ADR-0002 stands too: iOS is a runtime that can pass time and data in, on either core path. ADR-0003, ADR-0005, ADR-0006 and ADR-0008 apply to the phone as written.

## Decision

**Role.** A companion. The phone reads and explains what the desktop's data produces, and schedules its own date-based reminders. It writes nothing back. The story-by-story split is the journey table in `docs/specs/s90-ios-core-spike.md`.

**Core.** Path A: the phone runs the TypeScript `@keel/core` inside JavaScriptCore, as one bundled script built from the core as merged, with no Node built-ins and no host shim. Beni ruled it on 2026-11-06, as S90's pre-registered rule selected. On macOS and on his iPhone the bundle's output matched Node's byte for byte on every terms fixture and the tie input. On the phone, creating the context and evaluating the bundle took a median of 105 ms, and the first `loadTerms` 13.5 ms, against limits of 500 ms and 50 ms. The bundle ships inside the app and nothing downloads, which S90 read as no App Review blocker; App Review has the final word. Path B, a full Swift port, is not taken. S90 measured the terms loader only, because the engine, schedule and alert rules do not exist yet, so the core's growth stays a reason to revisit. Two limits carry over: JavaScriptCore defines no `URL`, and a deep but valid document can fail in Node, which runs out of stack, while it loads in JavaScriptCore. The results file has the measurements and their commands.

**Data path.** Files only. The desktop's export reaches the phone through the Files app, by a route the owner chooses: AirDrop and USB stay between the owner's devices, and iCloud Drive leaves them, which the phone names. No network, no account, no sync service. Each import replaces the previous snapshot only after validation succeeds; a rejected import leaves the previous snapshot intact. `loadTerms` validates each terms document only. Validation of observations, alerts and their cross-references belongs to the later export/import contract, not to that API or this terms-loader spike. What the export omits, the phone says it omits, and it shows no empty state that claims more. The newest observation date means only the latest observation present. Each holding and series keeps its applicable dates, and a newer close for one cannot freshen another. With no observations, the phone says no observation date is present. The terms format has no provenance date today, an alert firing on the desktop has a firing time, and an observation date cannot date terms. The import screen separately shows when the phone imported the files; neither that time nor a file's modification time stands in for source freshness.

**Storage.** The app's sandbox, in `Application Support`: the imported files, unchanged, plus anything derived, which can be rebuilt from them. No SQLite on the phone at first, because there is no history to keep that the desktop does not hold. Files are excluded from device and iCloud backup and use complete file protection, with both attributes applied and checked after each import or replacement. The phone's copy is disposable, and the next import restores it.

**Notifications.** Local only, scheduled ahead from dates known at import: A3 reminders, A5, A8 as a timer each import resets, A9 and a weekly digest. Severity keeps Section 4's meaning, and quiet hours shift fire times. Each notification's first line says it comes from the imported snapshot and names the applicable data dates, which S90's spec defines rule by rule, or says no observation date is present. Its title, subtitle and body describe only that snapshot and its recorded dates. None claims a current desktop state: an observation still ahead, a note not called, a close missing on the desktop, terms still unverified, or a current rating. Amounts and CUSIPs stay out. The detail page carries the disclaimer, by Beni's ruling of 2026-11-02 on hard rule 12. A test that fails without this wording rule lands with the app, before any notification text ships. S90's harness test does not count for that, because its code never merges. The app selects the soonest requests itself within the system's pending limit and refills its rolling window on each open and import. Without an open or import before that window ends, no later reminder is promised. Rules that need a new close (A1, A2, A4, A7, A11) appear after import and do not notify a closed app.

**Keychain.** Not used. No connector runs on the phone, so there is no key to hold.

**Not offered.** Push, email, webhook, Monte Carlo, document storage, editing terms.

## Consequences

The phone stays honest and private by construction: no network path, nothing to sync, nothing it can make disagree with the desktop except by being out of date. Its state is only as fresh as the last import. The import screen says when that was, and each screen names the data dates that apply to it.

A scheduled notification fires whatever has happened since. A note called on the desktop keeps its reminders on the phone until the next import cancels them. The wording above limits that to a stale reminder that says it is one, and does not remove it. Under complete file protection, a detail page opened from the lock screen also waits for unlock before it can read the snapshot.

Story 9.1's story sentence names terms, observations and alerts, which is not enough for the floor. Marks, positions, ratings, the change log, alert settings, acknowledged alert state and documents do not travel, so the phone must say so. Idea 32 carries that to the export slice. No M1 plan changes here.

Copy lint and the zero-network test do not cover Swift today. The import-boundary check scans Swift text, including comments and string literals; it does not analyze native APIs or prove the bundle's dependency graph. Those coverage gaps must close before an app merges, along with new sensitive paths and a Swift CI job. S90 lists each one, and adds none, because its code never merges.

An App Store listing is a separate question from this architecture. Guidelines 3.2.1(viii) and 5.1.1(ix) could affect a holdings monitor from an individual on either core path.

## Strongest argument against

A hand-carried file is the weakest part of a monitor whose job is "never be surprised by a date, a barrier or a call". The sharper failure is a reminder for a note that was called after the last import: it arrives looking current, however carefully it is worded. Its other half is silence. The events that matter most, a barrier band or a call, are exactly the ones this design cannot deliver to a closed app, and a person who forgets to import gets calendar reminders and a stale-data warning, and nothing else. A push channel from the desktop (story 6.11), or a sync service, would close that gap at the cost of a third party seeing metadata. Tauri on iOS would also save a second UI. This ADR accepts the gap to keep "nothing leaves your machines", and leaves desktop notifications as the channel for those events.

## Revisit when

A stale phone misses an event in Beni's own use; the export slice settles what travels; story 6.11 or any sync is taken up; Apple's rules on bundled code, the notification limit or the Personal Team change; an App Store listing is wanted; or the core's size or dependencies change enough to invalidate S90's load times.
