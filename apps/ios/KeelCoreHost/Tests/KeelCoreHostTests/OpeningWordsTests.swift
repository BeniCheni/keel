import XCTest
import KeelCoreHost

/// Every situation under The words in the S92 spec, letter by letter, from the app's own `Copy.swift`.
final class OpeningWordsTests: XCTestCase {
    private let copy = Copy.next
    private let stored = Copy.stored

    private func words(_ next: NextDate, call: CallStatus = .noCloses) -> OpeningWords {
        Opening.words(for: NextAnswer(today: "2026-12-23", next: next, call: call), copy: copy)
    }

    private func settled(
        _ date: String, _ daysAway: Int, _ names: [DateName] = [.observation], _ source: DaySource = .primary,
        sameDay: SameDay? = nil
    ) -> NextDate {
        .settled(SettledDate(date: date, daysAway: daysAway, names: names, source: source, sameDay: sameDay))
    }

    private func days(_ dates: String...) -> [CandidateDay] {
        dates.map { CandidateDay(date: $0) }
    }

    func testEveryFieldOfTheWordsIsFilledIn() {
        var fields = 0
        for child in Mirror(reflecting: copy).children {
            let label = child.label ?? "?"
            if let text = child.value as? String {
                XCTAssertFalse(text.isEmpty, label)
                fields += 1
            } else if let list = child.value as? [String] {
                XCTAssertTrue(list.count == 12 || list.count == 7, label)
                XCTAssertTrue(list.allSatisfy { !$0.isEmpty }, label)
                fields += 1
            } else {
                XCTFail("\(label) is neither words nor a list of words")
            }
        }
        XCTAssertEqual(fields, 77)
    }

    func testNoWordOnTheOpeningScreenSaysSettledOrLevels() {
        var all: [String] = [stored.notReadable, stored.damaged, stored.refused, stored.lostProtection]
        for child in Mirror(reflecting: copy).children {
            if let text = child.value as? String { all.append(text) }
            if let list = child.value as? [String] { all += list }
        }
        XCTAssertGreaterThan(all.count, 100)
        for text in all {
            XCTAssertFalse(text.lowercased().contains("settled"), text)
            XCTAssertFalse(text.lowercased().contains("levels"), text)
        }
    }

    func testADateAhead() {
        let shown = words(settled("2027-03-01", 68, [.observation], .estimate))
        XCTAssertEqual(shown.above, "Next observation date")
        XCTAssertEqual(shown.tag, "ESTIMATE")
        XCTAssertTrue(shown.tagIsEstimate)
        XCTAssertEqual(shown.big, "Mon, Mar 1, 2027")
        XCTAssertEqual(shown.bigSpoken, "Monday, March 1, 2027")
        XCTAssertEqual(shown.days, "In 68 days")
        XCTAssertEqual(shown.callLabel, "Call status:")
        XCTAssertEqual(shown.callValue, "UNKNOWN")
        XCTAssertTrue(shown.callIsUnknown)
        XCTAssertEqual(shown.sentence, "No closes yet, so keel cannot tell if the note was called.")
        XCTAssertEqual(shown.button, .wholeTerm)
        XCTAssertEqual(shown.buttonTitle, "Whole term")
        // VoiceOver's order: the line above, the tag, the date in full, the days, the call status, the sentence, the button.
        XCTAssertEqual(shown.spoken, [
            "Next observation date", "ESTIMATE", "Monday, March 1, 2027", "In 68 days", "Call status: UNKNOWN",
            "No closes yet, so keel cannot tell if the note was called.", "Whole term",
        ])
        XCTAssertEqual(shown.shown, [
            "Next observation date", "ESTIMATE", "Mon, Mar 1, 2027", "In 68 days", "Call status:", "UNKNOWN",
            "No closes yet, so keel cannot tell if the note was called.", "Whole term",
        ])
    }

    func testTomorrowTodayAndTheCountOfDays() {
        let tomorrow = words(settled("2026-09-01", 1), call: .notCalled)
        XCTAssertEqual(tomorrow.big, "Tue, Sep 1, 2026")
        XCTAssertEqual(tomorrow.days, "Tomorrow")
        XCTAssertEqual(tomorrow.callValue, "NOT CALLED")
        XCTAssertFalse(tomorrow.callIsUnknown)
        XCTAssertEqual(tomorrow.sentence, "The first observation date has not come yet.")

        let today = words(settled("2026-09-01", 0), call: .noClosesToday)
        XCTAssertEqual(today.big, "Today, Sep 1, 2026")
        XCTAssertEqual(today.bigSpoken, "Today, Tuesday, September 1, 2026")
        XCTAssertNil(today.days)
        XCTAssertEqual(today.callValue, "UNKNOWN")
        XCTAssertEqual(today.sentence, "No closes for today yet, so keel cannot tell if the note is called.")
        XCTAssertEqual(today.spoken[2], "Today, Tuesday, September 1, 2026")
        XCTAssertEqual(today.spoken[3], "Call status: UNKNOWN")

        for (count, text) in [(2, "In 2 days"), (68, "In 68 days"), (999, "In 999 days"), (1000, "In 1,000 days"), (1206, "In 1,206 days"), (1246, "In 1,246 days"), (1234567, "In 1,234,567 days")] {
            XCTAssertEqual(words(settled("2030-05-22", count)).days, text)
        }
        XCTAssertEqual(words(settled("2030-05-22", 1246)).big, "Wed, May 22, 2030")
    }

    func testDatesAreWrittenFromTheCoresYearMonthAndDay() {
        // Known weekdays, a leap day and the ends of the years that the core can give.
        let known = [
            ("1970-01-01", "Thu, Jan 1, 1970", "Thursday, January 1, 1970"),
            ("2024-02-29", "Thu, Feb 29, 2024", "Thursday, February 29, 2024"),
            ("2026-12-23", "Wed, Dec 23, 2026", "Wednesday, December 23, 2026"),
            ("2027-03-14", "Sun, Mar 14, 2027", "Sunday, March 14, 2027"),
            ("2031-03-03", "Mon, Mar 3, 2031", "Monday, March 3, 2031"),
            ("2028-03-04", "Sat, Mar 4, 2028", "Saturday, March 4, 2028"),
            ("2030-11-29", "Fri, Nov 29, 2030", "Friday, November 29, 2030"),
            ("2026-06-02", "Tue, Jun 2, 2026", "Tuesday, June 2, 2026"),
            ("9999-12-31", "Fri, Dec 31, 9999", "Friday, December 31, 9999"),
            ("0001-01-01", "Mon, Jan 1, 1", "Monday, January 1, 1"),
        ]
        for (iso, short, spoken) in known {
            XCTAssertEqual(DateWords.withWeekday(iso, copy), short)
            XCTAssertEqual(DateWords.spoken(iso, copy), spoken)
        }
        // Every day of 2026 to 2031 follows the day before it, and the weekday goes round.
        var before = try? XCTUnwrap(CivilDay("2025-12-31"))
        var count = 0
        for year in 2026...2031 {
            for month in 1...12 {
                for day in 1...CivilDay.length(of: month, in: year) {
                    let iso = String(format: "%04d-%02d-%02d", year, month, day)
                    guard let now = CivilDay(iso), let last = before else { return XCTFail(iso) }
                    XCTAssertEqual(now.number, last.number + 1, iso)
                    XCTAssertEqual(now.weekday, (last.weekday + 1) % 7, iso)
                    before = now
                    count += 1
                }
            }
        }
        XCTAssertEqual(count, 2191)
        for bad in ["2027-02-29", "2027-13-01", "2027-00-10", "2027-04-31", "2027-3-01", "20270301", "2027-03-01 ", "2027/03/01", "0000-01-01", "٢٠٢٧-٠٣-٠١", "2570-02-30"] {
            XCTAssertNil(CivilDay(bad), bad)
        }
    }

    func testTheLineAboveNamesWhatIsCertainOnTheDay() {
        let cases: [([DateName], String)] = [
            ([.observation], "Next observation date"),
            ([.finalValuation], "Final valuation date"),
            ([.maturity], "Maturity date"),
            ([.observation, .maturity], "Next observation and maturity date"),
            ([.finalValuation, .maturity], "Final valuation and maturity date"),
            ([], "Next date"),
        ]
        for (names, above) in cases {
            XCTAssertEqual(words(settled("2031-03-03", 68, names)).above, above)
            XCTAssertEqual(words(settled("2031-03-03", 0, names)).above, above)
        }
        // A final valuation that is in conflict or missing may share the day: the core then leaves
        // the observation out of the names, and the sentence says why.
        let conflict = SameDay.conflict(DateRef(.finalValuation), days: days("2026-12-01", "2027-03-01"))
        let uncertain = words(settled("2026-12-01", 11, [], .estimate, sameDay: conflict))
        XCTAssertEqual(uncertain.above, "Next date")
        XCTAssertEqual(uncertain.tag, "ESTIMATE")
        XCTAssertEqual(uncertain.sentence, "The final valuation is on Dec 1, 2026 or Mar 1, 2027. keel picks neither.")
        let missing = words(settled("2031-03-03", 11, [.maturity], .primary, sameDay: .finalValuationMissing))
        XCTAssertEqual(missing.above, "Maturity date")
        XCTAssertEqual(missing.sentence, "The terms file does not give the final valuation date, which may be this same day.")
        let none = words(settled("2026-09-01", 1, [], .primary, sameDay: .finalValuationMissing))
        XCTAssertEqual(none.above, "Next date")
        XCTAssertEqual(none.tag, "From a primary source")
    }

    func testTheTagSaysWhereTheDateComesFrom() {
        let tags: [(DaySource, String)] = [
            (.estimate, "ESTIMATE"), (.primary, "From a primary source"), (.document, "Unverified: document"),
            (.advisor, "Unverified: advisor"), (.user, "Unverified: your own entry"), (.assumed, "Unverified: assumed"),
        ]
        for (source, tag) in tags {
            let shown = words(settled("2027-03-01", 68, [.observation], source))
            XCTAssertEqual(shown.tag, tag)
            XCTAssertEqual(shown.tagIsEstimate, source == .estimate)
            XCTAssertEqual(words(settled("2027-03-01", 0, [.observation], source)).tag, tag)
        }
    }

    func testADateThatIsOpenCountsItsDaysOnlyWhenEachCanBeNext() {
        let two = words(.open(.conflict(DateRef(.observation, index: 0), days: days("2027-03-01", "2027-03-03"))), call: .notCalled)
        XCTAssertEqual(two.above, "Next observation date")
        XCTAssertEqual(two.big, "Two possible dates")
        XCTAssertNil(two.tag)
        XCTAssertNil(two.days)
        XCTAssertEqual(two.callValue, "NOT CALLED")
        XCTAssertEqual(two.sentence, "The terms file gives two dates, Mar 1, 2027 and Mar 3, 2027. keel picks neither.")

        let three = words(.open(.conflict(DateRef(.finalValuation), days: days("2027-03-01", "2027-03-03", "2027-03-08"))))
        XCTAssertEqual(three.above, "Final valuation date")
        XCTAssertEqual(three.big, "3 possible dates")
        XCTAssertEqual(three.sentence, "The terms file gives 3 dates, from Mar 1, 2027 to Mar 8, 2027. keel picks none.")

        let passed = [CandidateDay(date: "2030-10-30", passed: true), CandidateDay(date: "2031-02-26")]
        let onePassed = words(.open(.conflict(DateRef(.finalValuation), days: passed)))
        XCTAssertEqual(onePassed.big, "Date not known")
        XCTAssertEqual(onePassed.sentence, "The terms file gives two dates, Oct 30, 2030 and Feb 26, 2031. keel picks neither.")

        let unfit = [CandidateDay(date: "2031-02-26"), CandidateDay(date: "2031-03-04", fits: false)]
        let oneUnfit = words(.open(.conflict(DateRef(.maturity), days: unfit)))
        XCTAssertEqual(oneUnfit.above, "Maturity date")
        XCTAssertEqual(oneUnfit.big, "Date not known")
        XCTAssertEqual(oneUnfit.sentence, "The terms file gives two dates, Feb 26, 2031 and Mar 4, 2031. keel picks neither. Mar 4, 2031 does not fit the file's other dates.")

        let more = [CandidateDay(date: "2026-03-03", fits: false), CandidateDay(date: "2026-09-01"), CandidateDay(date: "2031-04-01", fits: false)]
        let twoUnfit = words(.open(.conflict(DateRef(.observation, index: 0), days: more)))
        XCTAssertEqual(twoUnfit.big, "Date not known")
        XCTAssertEqual(twoUnfit.sentence, "The terms file gives 3 dates, from Mar 3, 2026 to Apr 1, 2031. keel picks none. 2 of them do not fit the file's other dates.")
        for shown in [two, three, onePassed, oneUnfit, twoUnfit] {
            XCTAssertNil(shown.tag)
            XCTAssertNil(shown.days)
            XCTAssertEqual(shown.bigSpoken, shown.big)
        }
    }

    func testADateThatTheFileDoesNotGive() {
        let observation = words(.open(.missing(DateRef(.observation, index: 1), earliest: "2026-09-02")))
        XCTAssertEqual(observation.above, "Next observation date")
        XCTAssertEqual(observation.big, "Date not known")
        XCTAssertEqual(observation.sentence, "Observation 2 has no date in the terms file, so it may come first.")
        let final = words(.open(.missing(DateRef(.finalValuation), earliest: "2027-03-02")))
        XCTAssertEqual(final.above, "Final valuation date")
        XCTAssertEqual(final.sentence, "The terms file does not give the final valuation date.")
        let maturity = words(.open(.missing(DateRef(.maturity), earliest: "2026-12-02")))
        XCTAssertEqual(maturity.above, "Maturity date")
        XCTAssertEqual(maturity.big, "Date not known")
        XCTAssertEqual(maturity.sentence, "The terms file does not give the maturity date.")
    }

    func testASentenceForEachOfTheTwelveReasonPayloads() {
        let payloads: [(ScheduleReason, String)] = [
            (.inputConflict(.firstObservation), "The first observation date is in conflict, so keel cannot work out the later ones."),
            (.inputConflict(.maturity), "The maturity date is in conflict, so keel cannot work out the observation dates."),
            (.inputConflict(.frequency), "The call frequency is in conflict, so keel cannot work out the observation dates."),
            (.inputUnknown(.firstObservation), "The terms file does not give the first observation date, so keel cannot work out the later ones."),
            (.inputUnknown(.maturity), "The terms file does not give the maturity date, so keel cannot work out the observation dates."),
            (.inputUnknown(.frequency), "The terms file does not give the call frequency, so keel cannot work out the observation dates."),
            (.inputInvalid(.firstObservation), "The first observation date is not usable, so keel cannot work out the later ones."),
            (.inputInvalid(.maturity), "The maturity date is not usable, so keel cannot work out the observation dates."),
            (.inputInvalid(.frequency), "The call frequency is not usable, so keel cannot work out the observation dates."),
            (.anchorAfterMaturity, "The dates for the first observation and the maturity do not fit together."),
            (.outsideCalendar(date: "2061-03-30"), "keel's calendar does not reach Mar 30, 2061, so it cannot work out the observation dates."),
            (.calendarCollision, "Two observation dates fall on the same open day, so keel cannot work out the dates."),
        ]
        XCTAssertEqual(payloads.count, 12)
        XCTAssertEqual(ScheduleInput.allCases.count, 3)
        var sentences: Set<String> = []
        for (reason, sentence) in payloads {
            let shown = words(.open(.laterObservations(reason, earliest: "2026-09-02")))
            XCTAssertEqual(shown.sentence, sentence)
            XCTAssertEqual(Opening.reasonSentence(reason, copy), sentence)
            XCTAssertEqual(shown.above, "Next observation date")
            XCTAssertEqual(shown.big, "Date not known")
            sentences.insert(shown.sentence)
        }
        // Each payload has a sentence of its own.
        XCTAssertEqual(sentences.count, 12)
    }

    func testADateInConflictThatMayFallOnTheSettledDay() {
        let final = SameDay.conflict(DateRef(.finalValuation), days: days("2026-12-01", "2027-03-01"))
        XCTAssertEqual(words(settled("2026-12-01", 11, [], .estimate, sameDay: final)).sentence,
                       "The final valuation is on Dec 1, 2026 or Mar 1, 2027. keel picks neither.")
        let three = SameDay.conflict(DateRef(.finalValuation), days: days("2026-12-01", "2026-12-15", "2027-03-01"))
        XCTAssertEqual(words(settled("2026-12-01", 11, [], .estimate, sameDay: three)).sentence,
                       "The final valuation is on one of 3 dates, from Dec 1, 2026 to Mar 1, 2027. keel picks none.")
        let observation = SameDay.conflict(DateRef(.observation, index: 2), days: days("2026-12-01", "2026-12-02"))
        XCTAssertEqual(words(settled("2026-12-02", 0, [.finalValuation], .primary, sameDay: observation)).sentence,
                       "Observation 3 is on Dec 1, 2026 or Dec 2, 2026. keel picks neither.")
        let maturity = SameDay.conflict(DateRef(.maturity), days: days("2031-03-03", "2031-03-04"))
        XCTAssertEqual(words(settled("2031-03-03", 4, [.finalValuation], .primary, sameDay: maturity)).sentence,
                       "The maturity is on Mar 3, 2031 or Mar 4, 2031. keel picks neither.")
        let unfit = SameDay.conflict(DateRef(.finalValuation), days: [CandidateDay(date: "2026-08-03", fits: false, passed: true), CandidateDay(date: "2026-12-01")])
        let shown = words(settled("2026-12-01", 11, [], .estimate, sameDay: unfit))
        XCTAssertEqual(shown.sentence, "The final valuation is on Aug 3, 2026 or Dec 1, 2026. keel picks neither. Aug 3, 2026 does not fit the file's other dates.")
        // A settled day always stands in the big line, whatever the sentence says about another date.
        XCTAssertEqual(shown.big, "Tue, Dec 1, 2026")
        XCTAssertEqual(shown.days, "In 11 days")
        let several = SameDay.conflict(DateRef(.finalValuation), days: [
            CandidateDay(date: "2026-08-03", fits: false), CandidateDay(date: "2026-12-01"), CandidateDay(date: "2031-04-01", fits: false),
        ])
        XCTAssertEqual(words(settled("2026-12-01", 11, [], .estimate, sameDay: several)).sentence,
                       "The final valuation is on one of 3 dates, from Aug 3, 2026 to Apr 1, 2031. keel picks none. 2 of them do not fit the file's other dates.")
    }

    func testTheOrderOfTheSentencesWhereTwoCouldStand() {
        let conflict = SameDay.conflict(DateRef(.finalValuation), days: days("2026-12-01", "2027-03-01"))
        let callSentences = [copy.sentenceNotCalled, copy.sentenceNoCloses, copy.sentenceNoClosesToday, copy.sentenceFirstUnconfirmed]
        for call in [CallStatus.notCalled, .noCloses, .noClosesToday, .firstObservationUnconfirmed, .unfitPassed(DateRef(.finalValuation), date: "2026-08-03")] {
            // The dates clash, then the date is open, then a date may fall on the settled day,
            // then a missing final valuation, and only then the call status.
            let clash = words(.clash(.together), call: call).sentence
            XCTAssertEqual(clash, "The dates in the terms file do not fit together, so keel shows no date.")
            let open = words(.open(.missing(DateRef(.finalValuation), earliest: "2027-03-02")), call: call).sentence
            XCTAssertEqual(open, "The terms file does not give the final valuation date.")
            let same = words(settled("2026-12-01", 11, [], .estimate, sameDay: conflict), call: call).sentence
            XCTAssertEqual(same, "The final valuation is on Dec 1, 2026 or Mar 1, 2027. keel picks neither.")
            let missing = words(settled("2026-12-01", 11, [], .primary, sameDay: .finalValuationMissing), call: call).sentence
            XCTAssertEqual(missing, "The terms file does not give the final valuation date, which may be this same day.")
            let plain = words(settled("2026-12-01", 11), call: call).sentence
            XCTAssertFalse([clash, open, same, missing].contains(plain))
            XCTAssertEqual(words(.noLater, call: call).sentence, plain)
            if case .unfitPassed = call {
                XCTAssertEqual(plain, "The terms file also puts the final valuation on Aug 3, 2026, so keel cannot tell if the note was called.")
            } else {
                XCTAssertTrue(callSentences.contains(plain))
            }
        }
    }

    func testTheCallStatusAndItsSentences() {
        let sentences: [(CallStatus, String, String)] = [
            (.notCalled, "NOT CALLED", "The first observation date has not come yet."),
            (.noCloses, "UNKNOWN", "No closes yet, so keel cannot tell if the note was called."),
            (.noClosesToday, "UNKNOWN", "No closes for today yet, so keel cannot tell if the note is called."),
            (.firstObservationUnconfirmed, "UNKNOWN", "The first observation date is not confirmed, so keel cannot tell if the note was called."),
            (.unfitPassed(DateRef(.finalValuation), date: "2026-08-03"), "UNKNOWN",
             "The terms file also puts the final valuation on Aug 3, 2026, so keel cannot tell if the note was called."),
            (.unfitPassed(DateRef(.observation, index: 1), date: "2026-03-03"), "UNKNOWN",
             "The terms file also puts observation 2 on Mar 3, 2026, so keel cannot tell if the note was called."),
            (.unfitPassed(DateRef(.firstObservation), date: "2026-03-03"), "UNKNOWN",
             "The terms file also puts the first observation on Mar 3, 2026, so keel cannot tell if the note was called."),
        ]
        for (call, value, sentence) in sentences {
            let shown = words(settled("2027-03-01", 68), call: call)
            XCTAssertEqual(shown.callLabel, "Call status:")
            XCTAssertEqual(shown.callValue, value)
            XCTAssertEqual(shown.callIsUnknown, value == "UNKNOWN")
            XCTAssertEqual(shown.sentence, sentence)
        }
    }

    func testDatesThatClash() {
        let after = words(.clash(.after(first: DateRef(.observation, index: 2), firstDay: "2031-03-03", second: DateRef(.finalValuation), secondDay: "2031-02-26")))
        XCTAssertEqual(after.sentence, "The terms file puts observation 3 on Mar 3, 2031, after the final valuation on Feb 26, 2031.")
        let sameDay = words(.clash(.sameDay(first: DateRef(.settlement), second: DateRef(.firstObservation), day: "2026-06-01")))
        XCTAssertEqual(sameDay.sentence, "The terms file puts settlement and the first observation on the same day, Jun 1, 2026.")
        let pair = words(.clash(.pair(first: DateRef(.firstObservation), second: DateRef(.finalValuation))))
        XCTAssertEqual(pair.sentence, "The dates for the first observation and the final valuation do not fit together.")
        let together = words(.clash(.together))
        XCTAssertEqual(together.sentence, "The dates in the terms file do not fit together, so keel shows no date.")
        let names = words(.clash(.after(first: DateRef(.trade), firstDay: "2026-03-05", second: DateRef(.settlement), secondDay: "2026-03-04")))
        XCTAssertEqual(names.sentence, "The terms file puts trade on Mar 5, 2026, after settlement on Mar 4, 2026.")
        let last = words(.clash(.pair(first: DateRef(.observation, index: 0), second: DateRef(.maturity))))
        XCTAssertEqual(last.sentence, "The dates for observation 1 and the maturity do not fit together.")
        for shown in [after, sameDay, pair, together, names, last] {
            XCTAssertEqual(shown.above, "Next date")
            XCTAssertEqual(shown.big, "Date not known")
            XCTAssertNil(shown.tag)
            XCTAssertNil(shown.days)
            XCTAssertEqual(shown.callValue, "UNKNOWN")
        }
    }

    func testAfterMaturity() {
        let shown = words(.noLater)
        XCTAssertEqual(shown.above, "These terms have")
        XCTAssertEqual(shown.big, "No later date")
        XCTAssertNil(shown.tag)
        XCTAssertNil(shown.days)
        XCTAssertEqual(shown.callValue, "UNKNOWN")
        XCTAssertEqual(shown.sentence, "No closes yet, so keel cannot tell if the note was called.")
        XCTAssertEqual(shown.spoken, ["These terms have", "No later date", "Call status: UNKNOWN", shown.sentence, "Whole term"])
    }

    func testAStoredFileThatCannotBeShown() throws {
        let states: [(FileState, String, OpeningButton, String)] = [
            (.notReadable(coreFailed: false), "keel cannot read the stored terms file right now, so it shows no date.", .wholeTerm, "Whole term"),
            (.notReadable(coreFailed: true), "keel cannot read the stored terms file right now, so it shows no date.", .wholeTerm, "Whole term"),
            (.damaged(refused: nil), "The stored terms file is damaged, so keel shows no date.", .importFile, "Import a terms file"),
            (.damaged(refused: [DiagnosticLine(line: 3, code: "missing-required")]), "The stored terms file is not valid in this build, so keel shows no date.", .importFile, "Import a terms file"),
        ]
        for (state, sentence, button, title) in states {
            let shown = try XCTUnwrap(Opening.words(for: state, copy: copy, stored: stored))
            XCTAssertEqual(shown.above, "The stored terms file")
            XCTAssertEqual(shown.big, "Cannot be read")
            XCTAssertEqual(shown.bigSpoken, "Cannot be read")
            // No date, no tag and no NOT CALLED.
            XCTAssertNil(shown.tag)
            XCTAssertNil(shown.days)
            XCTAssertEqual(shown.callValue, "UNKNOWN")
            XCTAssertTrue(shown.callIsUnknown)
            XCTAssertEqual(shown.sentence, sentence)
            XCTAssertEqual(shown.button, button)
            XCTAssertEqual(shown.buttonTitle, title)
            XCTAssertEqual(shown.spoken, ["The stored terms file", "Cannot be read", "Call status: UNKNOWN", sentence, title])
            XCTAssertFalse(shown.shown.contains { $0.contains("202") || $0.contains("NOT CALLED") })
        }
        // Nothing stored: the app opens on the list page.
        XCTAssertNil(Opening.words(for: .none(lostProtection: false), copy: copy, stored: stored))
        XCTAssertNil(Opening.words(for: .none(lostProtection: true), copy: copy, stored: stored))
    }

    /// The decoder refuses an answer that names a place outside its own dates, so the words get
    /// small places only. Made by hand with the largest whole number as a place, an answer
    /// still gets its words in each sentence that counts a place, and nothing stops.
    func testNoPlaceOfAnObservationStopsTheWords() {
        let far = DateRef(.observation, index: Int.max)
        XCTAssertEqual(words(.open(.missing(far, earliest: "2026-12-23"))).sentence,
                       "Observation 9223372036854775808 has no date in the terms file, so it may come first.")
        XCTAssertEqual(words(settled("2027-03-01", 68, sameDay: .conflict(far, days: days("2027-03-01", "2027-03-03")))).sentence,
                       "Observation 9223372036854775808 is on Mar 1, 2027 or Mar 3, 2027. keel picks neither.")
        XCTAssertEqual(words(.clash(.pair(first: far, second: DateRef(.maturity)))).sentence,
                       "The dates for observation 9223372036854775808 and the maturity do not fit together.")
        XCTAssertEqual(words(.noLater, call: .unfitPassed(far, date: "2026-03-01")).sentence,
                       "The terms file also puts observation 9223372036854775808 on Mar 1, 2026, so keel cannot tell if the note was called.")
    }

    /// The first place is counted as 1, and the words count no place lower: no sentence gets
    /// a 0 or a minus sign, whatever answer the words are given.
    func testAPlaceIsCountedFromOne() {
        for (place, number) in [(0, "1"), (1, "2"), (15, "16"), (-1, "1"), (-5, "1"), (Int.min, "1")] {
            let ref = DateRef(.observation, index: place)
            XCTAssertEqual(words(.open(.missing(ref, earliest: "2026-12-23"))).sentence,
                           "Observation \(number) has no date in the terms file, so it may come first.")
            XCTAssertEqual(words(.clash(.pair(first: ref, second: DateRef(.maturity)))).sentence,
                           "The dates for observation \(number) and the maturity do not fit together.")
            XCTAssertEqual(words(.noLater, call: .unfitPassed(ref, date: "2026-03-01")).sentence,
                           "The terms file also puts observation \(number) on Mar 1, 2026, so keel cannot tell if the note was called.")
        }
    }
}
