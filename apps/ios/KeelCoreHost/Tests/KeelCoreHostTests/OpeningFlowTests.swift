import XCTest
import KeelCoreHost

/// A core that changes the real core's JSON before the app reads it.
private struct ChangedCore: ScreenCore {
    let real: CoreSession
    let change: ([String: Any]) -> [String: Any]

    func screenJSON(text: String, file: String, today: String) throws -> String {
        let json = try real.screenJSON(text: text, file: file, today: today)
        let object = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
        return String(decoding: try JSONSerialization.data(withJSONObject: change(object)), as: UTF8.self)
    }
}

/// The opening screen from the bundled core, the store and the clock together.
final class OpeningFlowTests: XCTestCase {
    private let folder = URL(fileURLWithPath: "/synthetic/keel", isDirectory: true)
    private var active: URL { folder.appendingPathComponent("active") }
    private var record: URL { folder.appendingPathComponent("record.json") }

    /// A new start of the app on the same disk.
    private func start(_ files: DeskFiling, _ core: ScreenCore?, _ clock: DayClock) -> AppFlow {
        let flow = AppFlow(store: SnapshotStore(folder: folder, files: files), core: core, clock: clock)
        flow.becameActive()
        return flow
    }

    private func words(_ flow: AppFlow) throws -> OpeningWords {
        try XCTUnwrap(flow.openingWords(copy: Copy.next, stored: Copy.stored))
    }

    private func texts(_ flow: AppFlow) -> [String] {
        flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).map(\.text)
    }

    private func opened(_ bytes: Data, name: String, at local: String) throws -> (AppFlow, TestClock, DeskFiling) {
        let clock = try TestClock(local: local)
        let files = DeskFiling()
        let flow = start(files, try Made.core(), clock)
        XCTAssertNotNil(flow.importFile(bytes: bytes, name: name, importedAt: "t1"))
        return (flow, clock, files)
    }

    func testTheThreeFilesOfTheIPhoneRunAtNoonOnDecember23() throws {
        let minimal = try words(try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-12-23T12:00").0)
        XCTAssertEqual(minimal.above, "Next observation date")
        XCTAssertEqual(minimal.tag, "ESTIMATE")
        XCTAssertEqual(minimal.big, "Mon, Mar 1, 2027")
        XCTAssertEqual(minimal.days, "In 68 days")
        XCTAssertEqual(minimal.callValue, "UNKNOWN")
        XCTAssertEqual(minimal.sentence, "No closes yet, so keel cannot tell if the note was called.")

        let far = try words(try opened(try Made.fixture("valid/next-far.yaml"), name: "next-far.yaml", at: "2026-12-23T12:00").0)
        XCTAssertEqual(far.above, "Next date")
        XCTAssertEqual(far.tag, "From a primary source")
        XCTAssertEqual(far.big, "Wed, May 22, 2030")
        XCTAssertEqual(far.days, "In 1,246 days")
        XCTAssertEqual(far.callValue, "NOT CALLED")
        XCTAssertEqual(far.sentence, "The terms file does not give the final valuation date, which may be this same day.")

        let two = try words(try opened(try Made.fixture("valid/next-two-dates.yaml"), name: "next-two-dates.yaml", at: "2026-12-23T12:00").0)
        XCTAssertEqual(two.above, "Next observation date")
        XCTAssertNil(two.tag)
        XCTAssertEqual(two.big, "Two possible dates")
        XCTAssertNil(two.days)
        XCTAssertEqual(two.callValue, "NOT CALLED")
        XCTAssertEqual(two.sentence, "The terms file gives two dates, Mar 1, 2028 and Mar 3, 2028. keel picks neither.")
    }

    func testOneDayFromTwoSourcesIsThatDayAndADateThatOnlyACandidateGivesIsNotShown() throws {
        // Two sources in conflict that give the same day: the day stands, with the less certain source.
        let text = try Made.text("valid/next-two-dates.yaml")
        XCTAssertEqual(text.components(separatedBy: "2028-03-03").count, 2)
        let same = Data(text.replacingOccurrences(of: "2028-03-03", with: "2028-03-01").utf8)
        let one = try words(try opened(same, name: "same-day.yaml", at: "2026-12-23T12:00").0)
        XCTAssertEqual(one.big, "Wed, Mar 1, 2028")
        XCTAssertEqual(one.tag, "Unverified: advisor")
        XCTAssertEqual(one.days, "In 434 days")
        XCTAssertEqual(one.callValue, "NOT CALLED")
        // Two different days: neither stands in the big line, on any day up to the first of them.
        let (flow, clock, _) = try opened(try Made.fixture("valid/next-two-dates.yaml"), name: "next-two-dates.yaml", at: "2026-12-23T12:00")
        for day in ["2026-12-23T12:00", "2028-02-29T23:59", "2028-03-01T00:00", "2028-03-02T12:00", "2028-03-03T12:00"] {
            try clock.set(local: day)
            flow.becameActive()
            let shown = try words(flow)
            XCTAssertNil(shown.tag, day)
            XCTAssertNil(shown.days, day)
            XCTAssertTrue(["Two possible dates", "Date not known"].contains(shown.big), "\(day) \(shown.big)")
            XCTAssertFalse(shown.big.contains("2028"), day)
        }
        try clock.set(local: "2028-03-01T00:00")
        flow.becameActive()
        XCTAssertEqual(try words(flow).big, "Two possible dates")
        XCTAssertEqual(try words(flow).callValue, "UNKNOWN")
    }

    func testEveryEstimatedDateOfTheWholeTermCarriesEstimate() throws {
        // minimal.yaml on the first day of each month of its term: a date in the big line has a
        // tag, and the tag is ESTIMATE exactly when the core says that the date is an estimate.
        let (flow, clock, _) = try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-03-02T12:00")
        var estimates = 0
        var others = 0
        for year in 2026...2031 {
            for month in 1...12 {
                let day = String(format: "%04d-%02d-01", year, month)
                try clock.set(local: day + "T12:00")
                flow.becameActive()
                guard case .ready(let file) = flow.state else { return XCTFail(day) }
                let shown = try words(flow)
                guard case .settled(let settled) = file.next.next else {
                    XCTAssertNil(shown.tag, day)
                    continue
                }
                XCTAssertEqual(shown.tag == "ESTIMATE", settled.source == .estimate, day)
                XCTAssertEqual(shown.tagIsEstimate, settled.source == .estimate, day)
                XCTAssertNotNil(shown.tag, day)
                if settled.source == .estimate { estimates += 1 } else { others += 1 }
            }
        }
        XCTAssertEqual(estimates, 54)
        // January to September 2026: the first observation date, from a primary source.
        XCTAssertEqual(others, 9)
    }

    func testMidnightInNewYorkWithTheScreenOpen() throws {
        let (flow, clock, _) = try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-08-31T23:59")
        XCTAssertEqual(flow.day, "2026-08-31")
        var shown = try words(flow)
        XCTAssertEqual(shown.days, "Tomorrow")
        XCTAssertEqual(shown.big, "Tue, Sep 1, 2026")
        XCTAssertEqual(shown.callValue, "NOT CALLED")
        // A minute that stays in the same day changes nothing.
        clock.instant += 59
        XCTAssertFalse(flow.tick())
        XCTAssertEqual(try words(flow), shown)
        try clock.set(local: "2026-09-01T00:00")
        XCTAssertTrue(flow.tick())
        XCTAssertEqual(flow.day, "2026-09-01")
        shown = try words(flow)
        XCTAssertEqual(shown.big, "Today, Sep 1, 2026")
        XCTAssertNil(shown.days)
        XCTAssertEqual(shown.callValue, "UNKNOWN")
        XCTAssertFalse(flow.tick())
    }

    /// A tick compares whole days. A clock that moved a month, or a year, lands on the same
    /// day of the month, and the screen moves with it without any other refresh.
    func testATickAfterTheClockJumpedAMonthOrAYearChangesTheDayAndTheWords() throws {
        let (flow, clock, _) = try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-08-01T12:00")
        XCTAssertEqual(flow.day, "2026-08-01")
        var shown = try words(flow)
        XCTAssertEqual(shown.big, "Tue, Sep 1, 2026")
        XCTAssertEqual(shown.days, "In 31 days")
        XCTAssertEqual(shown.callValue, "NOT CALLED")
        try clock.set(local: "2026-09-01T12:00")
        XCTAssertTrue(flow.tick())
        XCTAssertEqual(flow.day, "2026-09-01")
        shown = try words(flow)
        XCTAssertEqual(shown.big, "Today, Sep 1, 2026")
        XCTAssertNil(shown.days)
        XCTAssertEqual(shown.callValue, "UNKNOWN")
        XCTAssertFalse(flow.tick())
        // A year on, the same day of the same month.
        try clock.set(local: "2027-09-01T12:00")
        XCTAssertTrue(flow.tick())
        XCTAssertEqual(flow.day, "2027-09-01")
        XCTAssertEqual(try words(flow).big, "Today, Sep 1, 2027")
        // And back by a month, to the day before the first observation's month.
        try clock.set(local: "2026-08-01T12:00")
        XCTAssertTrue(flow.tick())
        XCTAssertEqual(flow.day, "2026-08-01")
        XCTAssertEqual(try words(flow).days, "In 31 days")
        XCTAssertEqual(try words(flow).callValue, "NOT CALLED")
    }

    func testAClockThatGoesBackADayTakesTheScreenBackToo() throws {
        // The day is the clock's in either direction: an iPhone's clock can be set back.
        let (flow, clock, _) = try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-09-01T00:00")
        XCTAssertEqual(flow.day, "2026-09-01")
        XCTAssertEqual(try words(flow).big, "Today, Sep 1, 2026")
        try clock.set(local: "2026-08-31T23:59")
        XCTAssertTrue(flow.tick())
        XCTAssertEqual(flow.day, "2026-08-31")
        let shown = try words(flow)
        XCTAssertEqual(shown.big, "Tue, Sep 1, 2026")
        XCTAssertEqual(shown.days, "Tomorrow")
        XCTAssertEqual(shown.callValue, "NOT CALLED")
        XCTAssertFalse(flow.tick())
    }

    func testMidnightWhileTheAppIsInTheBackground() throws {
        let (flow, clock, files) = try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-08-31T23:59")
        let before = try words(flow)
        XCTAssertEqual(before.days, "Tomorrow")
        XCTAssertEqual(before.callValue, "NOT CALLED")
        // In the background nothing ticks. The words stand until the app becomes active.
        try clock.set(local: "2026-09-01T00:00")
        XCTAssertEqual(try words(flow), before)
        flow.becameActive()
        let after = try words(flow)
        XCTAssertEqual(after.big, "Today, Sep 1, 2026")
        XCTAssertNil(after.days)
        XCTAssertEqual(after.callValue, "UNKNOWN")
        // A second start of the app after midnight shows the same.
        XCTAssertEqual(try words(start(files, try Made.core(), clock)), after)
    }

    func testTwoDaysAcrossTheClockChange() throws {
        let bytes = try Made.minimal(replacing: "    value: 2026-09-01\n", with: "    value: 2027-03-15\n")
        let (flow, clock, _) = try opened(bytes, name: "minimal.yaml", at: "2027-03-13T12:00")
        // New York's clocks go forward on March 14, 2027, so these two noons are 47 hours apart.
        let from = try XCTUnwrap(NewYorkDay.instant(local: "2027-03-13T12:00"))
        let to = try XCTUnwrap(NewYorkDay.instant(local: "2027-03-15T12:00"))
        XCTAssertEqual(to.timeIntervalSince(from), 47 * 3600)
        var shown = try words(flow)
        XCTAssertEqual(shown.big, "Mon, Mar 15, 2027")
        XCTAssertEqual(shown.days, "In 2 days")
        try clock.set(local: "2027-03-13T23:59")
        XCTAssertFalse(flow.tick())
        try clock.set(local: "2027-03-14T00:00")
        XCTAssertTrue(flow.tick())
        XCTAssertEqual(try words(flow).days, "Tomorrow")
        try clock.set(local: "2027-03-14T03:30")
        XCTAssertFalse(flow.tick())
        try clock.set(local: "2027-03-14T23:59")
        XCTAssertFalse(flow.tick())
        XCTAssertEqual(try words(flow).days, "Tomorrow")
        try clock.set(local: "2027-03-15T00:00")
        XCTAssertTrue(flow.tick())
        shown = try words(flow)
        XCTAssertEqual(shown.big, "Today, Mar 15, 2027")
        XCTAssertNil(shown.days)
    }

    func testTheNextTickIsDueJustAfterTheClocksNextWholeMinute() throws {
        let clock = try TestClock(local: "2026-08-31T23:59")
        let flow = start(DeskFiling(), try Made.core(), clock)
        XCTAssertEqual(flow.untilNextMinute(), 60.05, accuracy: 0.001)
        clock.instant += 20
        XCTAssertEqual(flow.untilNextMinute(), 40.05, accuracy: 0.001)
        clock.instant += 39.5
        XCTAssertEqual(flow.untilNextMinute(), 0.55, accuracy: 0.001)
        // Waiting that long from any second of the minute before midnight lands in the new day.
        for second in stride(from: 0.0, to: 60.0, by: 0.25) {
            try clock.set(local: "2026-08-31T23:59")
            clock.instant += second
            XCTAssertEqual(NewYorkDay.iso(at: clock.now()), "2026-08-31")
            clock.instant += flow.untilNextMinute()
            XCTAssertEqual(NewYorkDay.iso(at: clock.now()), "2026-09-01", "\(second)")
            XCTAssertLessThan(clock.now().timeIntervalSince(try XCTUnwrap(NewYorkDay.instant(local: "2026-09-01T00:00"))), 0.1)
        }
    }

    func testAnAppWithNoClockHasNoDayAndShowsNoDate() throws {
        let files = DeskFiling()
        let good = start(files, try Made.core(), try TestClock(local: "2026-12-23T12:00"))
        XCTAssertNotNil(good.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"))
        let whole = files.state
        let flow = AppFlow(store: SnapshotStore(folder: folder, files: files), core: try Made.core(), clock: nil)
        flow.becameActive()
        XCTAssertNil(flow.day)
        XCTAssertFalse(flow.tick())
        XCTAssertEqual(flow.untilNextMinute(), 60)
        XCTAssertEqual(flow.state, .notReadable(coreFailed: true))
        let shown = try words(flow)
        XCTAssertEqual(shown.shown, [
            "The stored terms file", "Cannot be read", "Call status:", "UNKNOWN",
            "keel cannot read the stored terms file right now, so it shows no date.", "Whole term",
        ])
        XCTAssertEqual(shown.callSpoken, "Call status: UNKNOWN")
        // The file stays, and the next start with a clock shows its date.
        XCTAssertEqual(files.state, whole)
        XCTAssertEqual(try words(start(files, try Made.core(), try TestClock(local: "2026-12-23T12:00"))).big, "Mon, Mar 1, 2027")
    }

    func testAClockStartedAtAChosenMinuteRunsOn() throws {
        let pace = TestClock(Date(timeIntervalSince1970: 1_000_000))
        let start = try XCTUnwrap(NewYorkDay.instant(local: "2027-02-28T23:58"))
        XCTAssertEqual(start, Date(timeIntervalSince1970: 1_803_877_080))
        let clock = StartedClock(start: start, pace: pace)
        XCTAssertEqual(clock.now(), start)
        XCTAssertEqual(NewYorkDay.iso(at: clock.now()), "2027-02-28")
        pace.instant += 119
        XCTAssertEqual(NewYorkDay.iso(at: clock.now()), "2027-02-28")
        pace.instant += 1
        XCTAssertEqual(clock.now(), start.addingTimeInterval(120))
        XCTAssertEqual(NewYorkDay.iso(at: clock.now()), "2027-03-01")
        // Noon on December 23, 2026 in New York is 17:00 in Greenwich, and noon in June is 16:00.
        XCTAssertEqual(NewYorkDay.instant(local: "2026-12-23T12:00"), Date(timeIntervalSince1970: 1_798_045_200))
        XCTAssertEqual(NewYorkDay.instant(local: "2027-06-01T12:00"), Date(timeIntervalSince1970: 1_811_865_600))
        // A value that is no date and time of New York gives no clock.
        let bad = [
            "", "2026-12-23", "2026-12-23T", "2026-12-23T12", "2026-12-23T12:0", "2026-12-23T12:000", "2026-12-23T24:00",
            "2026-12-23T12:60", "2026-12-23 12:00", "2026-12-23T12:00:00", "2026-02-30T12:00", "2026-13-01T12:00",
            "2026-12-23T1:200", "2026-12-23T::::", "2026-12-23T12-00", "2027-03-14T02:30", "12:00", "tomorrow",
            "2026-12-23T12:00Z", "20261223T1200",
        ]
        for text in bad { XCTAssertNil(NewYorkDay.instant(local: text), text) }
    }

    func testTheFourFileStatesEachAcrossANewStart() throws {
        let core = try Made.core()
        let clock = try TestClock(local: "2026-12-23T12:00")
        let files = DeskFiling()
        // None: no opening screen, so the app opens on the list page.
        XCTAssertNil(start(files, core, clock).openingWords(copy: Copy.next, stored: Copy.stored))
        XCTAssertEqual(start(files, core, clock).state, .none(lostProtection: false))

        // Ready: the date, also after a new start.
        XCTAssertNotNil(start(files, core, clock).importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"))
        let ready = try words(start(files, core, clock))
        XCTAssertEqual(ready.big, "Mon, Mar 1, 2027")
        XCTAssertEqual(ready.button, .wholeTerm)

        // Not readable right now: no date, no tag and no NOT CALLED. Whole term and no import.
        for url in [active, record] {
            files.sealFaults[url.path] = .throwing
            let locked = start(files, core, clock)
            XCTAssertEqual(locked.state, .notReadable(coreFailed: false))
            let shown = try words(locked)
            XCTAssertEqual(shown.shown, [
                "The stored terms file", "Cannot be read", "Call status:", "UNKNOWN",
                "keel cannot read the stored terms file right now, so it shows no date.", "Whole term",
            ])
            XCTAssertEqual(shown.button, .wholeTerm)
            XCTAssertEqual(try words(start(files, core, clock)), shown)
            // It comes back when it can be read again, in the same run and after a new start.
            files.unlock()
            locked.becameActive()
            XCTAssertEqual(try words(locked), ready)
            XCTAssertEqual(try words(start(files, core, clock)), ready)
        }

        // The core does not run: the same words, and the file stays.
        let whole = files.state
        let failed = start(files, nil, clock)
        XCTAssertEqual(failed.state, .notReadable(coreFailed: true))
        XCTAssertEqual(try words(failed).sentence, "keel cannot read the stored terms file right now, so it shows no date.")
        XCTAssertEqual(try words(failed).button, .wholeTerm)
        XCTAssertTrue(texts(failed).contains("The core failed to run."))
        XCTAssertFalse(texts(failed).contains("No terms file is imported yet."))
        XCTAssertEqual(files.state, whole)

        // Refused by this build: Import a terms file and nothing else.
        files.state.files[active.path]?.data = try Made.fixture("invalid/missing-required-top.yaml")
        let refused = try words(start(files, core, clock))
        XCTAssertEqual(refused.shown, [
            "The stored terms file", "Cannot be read", "Call status:", "UNKNOWN",
            "The stored terms file is not valid in this build, so keel shows no date.", "Import a terms file",
        ])
        XCTAssertEqual(refused.button, .importFile)

        // Damaged: the same button, also after a new start, until another file is imported.
        files.state.files[active.path]?.data = Data([0xFF, 0xFE, 0x00, 0x80])
        let damaged = start(files, core, clock)
        let shown = try words(damaged)
        XCTAssertEqual(shown.shown, [
            "The stored terms file", "Cannot be read", "Call status:", "UNKNOWN",
            "The stored terms file is damaged, so keel shows no date.", "Import a terms file",
        ])
        XCTAssertEqual(shown.button, .importFile)
        XCTAssertEqual(try words(start(files, core, clock)), shown)
        // The button leads to the list page, with S91's words about cloud providers above its import action.
        let rows = damaged.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
        let provider = try XCTUnwrap(rows.firstIndex { $0.role == "fileProvider" })
        let picker = try XCTUnwrap(rows.firstIndex { $0.role == "picker" })
        XCTAssertEqual(rows[provider].text, Copy.screen.fileProvider)
        XCTAssertEqual(rows[picker].text, "Import a terms file")
        XCTAssertLessThan(provider, picker)
        // After a good import the way back leads to the opening screen with the new file's date.
        XCTAssertNotNil(damaged.importFile(bytes: try Made.fixture("valid/next-far.yaml"), name: "next-far.yaml", importedAt: "t2"))
        XCTAssertEqual(try words(damaged).big, "Wed, May 22, 2030")
        XCTAssertEqual(try words(start(files, core, clock)).big, "Wed, May 22, 2030")
    }

    /// The app stays open while the stored file changes under it. At the next reading the last
    /// date leaves the screen: when the app becomes active, and when the day changes.
    func testAFileThatTurnsUnreadableWhileTheAppIsOpenLosesItsDate() throws {
        let minimal = try Made.fixture("valid/minimal.yaml")
        let cases: [(String, Data?, String, OpeningButton)] = [
            ("damaged", Data([0xFF, 0xFE, 0x00, 0x80]), "The stored terms file is damaged, so keel shows no date.", .importFile),
            ("refused", try Made.fixture("invalid/missing-required-top.yaml"), "The stored terms file is not valid in this build, so keel shows no date.", .importFile),
            ("locked", nil, "keel cannot read the stored terms file right now, so it shows no date.", .wholeTerm),
        ]
        for (label, bytes, sentence, button) in cases {
            for wake in ["active", "midnight"] {
                let (flow, clock, files) = try opened(minimal, name: "minimal.yaml", at: "2027-02-28T23:59")
                XCTAssertEqual(try words(flow).big, "Mon, Mar 1, 2027", label)
                XCTAssertEqual(try words(flow).days, "Tomorrow", label)
                if let bytes {
                    files.state.files[active.path]?.data = bytes
                } else {
                    files.sealFaults[active.path] = .throwing
                }
                // Nothing has read the file again yet.
                XCTAssertEqual(try words(flow).big, "Mon, Mar 1, 2027", label)
                if wake == "active" {
                    flow.becameActive()
                } else {
                    try clock.set(local: "2027-03-01T00:00")
                    XCTAssertTrue(flow.tick(), label)
                }
                let shown = try words(flow)
                XCTAssertEqual(shown.shown, ["The stored terms file", "Cannot be read", "Call status:", "UNKNOWN", sentence, shown.buttonTitle], "\(label) \(wake)")
                XCTAssertEqual(shown.button, button, "\(label) \(wake)")
                XCTAssertNil(shown.tag, "\(label) \(wake)")
                XCTAssertNil(shown.days, "\(label) \(wake)")
                let rows = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
                XCTAssertFalse(rows.contains { $0.role == "schedule" || $0.role == "empty" }, "\(label) \(wake)")
                XCTAssertFalse(rows.contains { $0.text.contains("2027") }, "\(label) \(wake)")
            }
        }
    }

    func testTheListPageAndTheOpeningScreenAgreeOnTheSameNoteAndDay() throws {
        let (flow, clock, _) = try opened(try Made.minimal(finalValuation: "2027-03-01"), name: "minimal.yaml", at: "2026-12-23T12:00")
        guard case .ready(let file) = flow.state else { return XCTFail("\(flow.state)") }
        // The opening screen: the observation on the final valuation date is the final valuation.
        let shown = try words(flow)
        XCTAssertEqual(shown.above, "Final valuation date")
        XCTAssertEqual(shown.big, "Mon, Mar 1, 2027")
        XCTAssertEqual(shown.tag, "From a primary source")

        // The list page: S91's rows for the dates that the answer keeps, and a count of the rest.
        let s91 = ScreenRender.rows(model: ScreenModel(active: file.document), copy: Copy.screen).filter { $0.role == "schedule" }.map(\.text)
        let rows = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.map(\.text)
        let leftOut = file.next.leftOut
        XCTAssertEqual(leftOut, 16)
        XCTAssertEqual(file.next.dates.filter { $0.state == .leftOut }.count, leftOut)
        XCTAssertEqual(rows.count, s91.count - leftOut + 1)
        XCTAssertEqual(Array(rows.dropLast()), Array(s91.prefix(rows.count - 1)))
        XCTAssertEqual(rows.last, "16 observation dates after the final valuation are left out.")
        let dated = rows.filter { $0.hasPrefix("20") }.map { String($0.prefix(10)) }
        XCTAssertEqual(dated, ["2026-09-01", "2026-12-01", "2027-03-01"])
        let kept = file.next.dates.filter { $0.ref.what == .observation && $0.state != .leftOut }.compactMap(\.date)
        XCTAssertEqual(kept, dated)
        XCTAssertFalse(rows.contains("The terms file does not give the final valuation date."))

        // The day after the final valuation, neither page shows a later observation.
        try clock.set(local: "2027-03-02T00:00")
        XCTAssertTrue(flow.tick())
        let later = try words(flow)
        XCTAssertEqual(later.above, "Maturity date")
        XCTAssertEqual(later.big, "Mon, Mar 3, 2031")
        let after = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.map(\.text)
        XCTAssertEqual(after, rows)

        // One date left out has its own words.
        let (one, _, _) = try opened(try Made.minimal(finalValuation: "2030-12-02"), name: "minimal.yaml", at: "2026-12-23T12:00")
        guard case .ready(let oneFile) = one.state else { return XCTFail("\(one.state)") }
        XCTAssertEqual(oneFile.next.leftOut, 1)
        XCTAssertEqual(one.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.last?.text,
                       "1 observation date after the final valuation is left out.")

        // Two dates left out are counted with the words for several.
        let (two, _, _) = try opened(try Made.minimal(finalValuation: "2030-09-03"), name: "minimal.yaml", at: "2026-12-23T12:00")
        guard case .ready(let twoFile) = two.state else { return XCTFail("\(two.state)") }
        XCTAssertEqual(twoFile.next.leftOut, 2)
        XCTAssertEqual(two.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.last?.text,
                       "2 observation dates after the final valuation are left out.")
    }

    /// `minimal.yaml` with pieces of its text changed. Each piece must be there once.
    private func minimal(_ changes: [(String, String)]) throws -> Data {
        var text = try Made.text("valid/minimal.yaml")
        for (old, new) in changes {
            guard text.components(separatedBy: old).count == 2 else { throw MemoryError.injected }
            text = text.replacingOccurrences(of: old, with: new)
        }
        return Data(text.utf8)
    }

    /// Decision 5: the list page's dates come from the same answer as the opening screen's.
    /// In each of these notes S91's schedule has no day for the first observation, and the
    /// answer has one. The list page shows that day, in S91's form, on the day when the
    /// opening screen shows it.
    /// Reading 29's seven notes: S91's schedule has no day for the first observation, and the
    /// answer has one. Each with the opening screen's tag and the row of the list page.
    private func notesWhereS91HasNoDay() throws -> [(label: String, bytes: Data, tag: String, row: String)] {
        let firstField = "  first_call_observation:\n    value: 2026-09-01\n    status: primary\n    source: supplement\n"
        let maturityField = "  maturity:\n    value: 2031-03-03\n    status: primary\n    source: supplement\n"
        let frequencyField = "  frequency:\n    value: \"quarterly\"\n    status: primary\n    source: supplement\n"
        let sources = "sources:\n  supplement:\n    kind: primary\n    file: sources/supplement.pdf\n"
        let more = (sources, sources + "  confirm-a:\n    kind: document\n    file: sources/confirm-a.pdf\n  email-b:\n    kind: advisor\n    file: sources/email-b.txt\n")
        // One term with two candidates, from a document and from an advisor.
        func two(_ name: String, _ document: String, _ advisor: String) -> String {
            [
                "  \(name):", "    status: conflict", "    candidates:",
                "      - value: \(document)", "        status: document", "        source: confirm-a",
                "      - value: \(advisor)", "        status: advisor", "        source: email-b", "",
            ].joined(separator: "\n")
        }
        let list = firstField + [
            "  observation_schedule:",
            "    - status: conflict", "      candidates:",
            "        - value: 2026-09-01", "          status: document", "          source: confirm-a",
            "        - value: 2026-09-01", "          status: advisor", "          source: email-b",
            "    - value: 2026-12-01", "      status: primary", "      source: supplement",
            "    - status: conflict", "      candidates:",
            "        - value: 2027-03-01", "          status: document", "          source: confirm-a",
            "        - value: 2027-03-03", "          status: advisor", "          source: email-b",
            "    - value: null", "      status: unknown",
            "    - value: 2027-09-01", "      status: primary", "      source: supplement", "",
        ].joined(separator: "\n")
        // The note, the opening screen's tag, and the row of the list page.
        let cases: [(String, [(String, String)], String, String)] = [
            ("the first observation field with one day from two sources", [(firstField, two("first_call_observation", "2026-09-01", "2026-09-01")), more], "Unverified: advisor", "2026-09-01 advisor"),
            ("a listed observation with one day from two sources", [(firstField, list), more], "Unverified: advisor", "2026-09-01 conflict"),
            ("a call frequency that is unknown", [(frequencyField, "  frequency:\n    value: null\n    status: unknown\n")], "From a primary source", "2026-09-01 primary"),
            ("a maturity that is unknown", [(maturityField, "  maturity:\n    value: null\n    status: unknown\n")], "From a primary source", "2026-09-01 primary"),
            ("a maturity in conflict", [(maturityField, two("maturity", "2031-03-03", "2031-03-05")), more], "From a primary source", "2026-09-01 primary"),
            ("a maturity with one day from two sources", [(maturityField, two("maturity", "2031-03-03", "2031-03-03")), more], "From a primary source", "2026-09-01 primary"),
            ("a schedule that runs past keel's calendar", [(maturityField, maturityField.replacingOccurrences(of: "2031-03-03", with: "2091-03-03"))], "From a primary source", "2026-09-01 primary"),
        ]
        return try cases.map { (label: $0.0, bytes: try minimal($0.1), tag: $0.2, row: $0.3) }
    }

    func testTheListPageShowsTheDayThatTheOpeningScreenShowsWhereS91sScheduleHasNone() throws {
        let firstField = OpeningFlowTests.firstField
        let sources = "sources:\n  supplement:\n    kind: primary\n    file: sources/supplement.pdf\n"
        let more = (sources, sources + "  confirm-a:\n    kind: document\n    file: sources/confirm-a.pdf\n  email-b:\n    kind: advisor\n    file: sources/email-b.txt\n")
        func two(_ name: String, _ document: String, _ advisor: String) -> String {
            [
                "  \(name):", "    status: conflict", "    candidates:",
                "      - value: \(document)", "        status: document", "        source: confirm-a",
                "      - value: \(advisor)", "        status: advisor", "        source: email-b", "",
            ].joined(separator: "\n")
        }
        for (label, bytes, tag, row) in try notesWhereS91HasNoDay() {
            let (flow, clock, _) = try opened(bytes, name: "changed.yaml", at: "2026-08-01T12:00")
            guard case .ready(let file) = flow.state else { XCTFail("\(label): \(flow.state)"); continue }
            // The opening screen on August 1, 2026.
            let shown = try words(flow)
            XCTAssertEqual(shown.big, "Tue, Sep 1, 2026", label)
            XCTAssertEqual(shown.days, "In 31 days", label)
            XCTAssertEqual(shown.tag, tag, label)
            // S91's schedule for the same note has no row with that day.
            let s91 = ScreenRender.rows(model: ScreenModel(active: file.document), copy: Copy.screen).filter { $0.role == "schedule" }.map(\.text)
            XCTAssertFalse(s91.contains { $0.contains("2026-09-01") }, label)
            let rows = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.map(\.text)
            XCTAssertEqual(rows.filter { $0.hasPrefix("2026-09-01") }, [row], label)
            XCTAssertEqual(rows.first, Copy.screen.scheduleHeading, label)
            // S91's rows stay as they are, in their order: its reasons, and its other dates.
            if case .listed = file.schedule {
                XCTAssertEqual(s91[1], "conflict", label)
                var expected = s91
                expected[1] = row
                XCTAssertEqual(rows, expected + ["The terms file does not give the final valuation date."], label)
                // A listed date with two different days, and one that is unknown, get no day.
                XCTAssertEqual(Array(rows[2...5]), ["2026-12-01 primary", "conflict", "unknown", "2027-09-01 primary"], label)
            } else {
                guard case .unavailable(let reasons) = file.schedule else { XCTFail("\(label): \(file.schedule)"); continue }
                XCTAssertFalse(reasons.isEmpty, label)
                XCTAssertEqual(s91.count, 1 + reasons.count, label)
                XCTAssertEqual(rows, [s91[0], row] + Array(s91.dropFirst()) + ["The terms file does not give the final valuation date."], label)
            }
            // No later observation is made up: one row has a day of 2026, on the day itself and after it too.
            for day in ["2026-09-01T12:00", "2026-12-23T12:00"] {
                try clock.set(local: day)
                XCTAssertTrue(flow.tick(), label)
                let later = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.map(\.text)
                XCTAssertEqual(later, rows, "\(label) \(day)")
            }
            XCTAssertEqual(Set(flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).map(\.id)).count,
                           flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).count, label)
        }
        // A first observation field with two different days has no day in the answer, and gets no row.
        let (open, _, _) = try opened(try minimal([(firstField, two("first_call_observation", "2026-09-01", "2026-09-03")), more]), name: "changed.yaml", at: "2026-08-01T12:00")
        XCTAssertEqual(try words(open).big, "Two possible dates")
        let none = open.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.role == "schedule" }.map(\.text)
        XCTAssertFalse(none.contains { $0.hasPrefix("20") })
        guard case .ready(let openFile) = open.state else { return XCTFail("\(open.state)") }
        let plain = ScreenRender.rows(model: ScreenModel(active: openFile.document), copy: Copy.screen).filter { $0.role == "schedule" }.map(\.text)
        XCTAssertEqual(none, plain + ["The terms file does not give the final valuation date."])
    }

    func testAFileWithoutAFinalValuationDateSaysSoOnTheListPage() throws {
        let (flow, _, _) = try opened(try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", at: "2026-12-23T12:00")
        guard case .ready(let file) = flow.state else { return XCTFail("\(flow.state)") }
        let s91 = ScreenRender.rows(model: ScreenModel(active: file.document), copy: Copy.screen)
        let rows = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
        XCTAssertEqual(file.next.leftOut, 0)
        // S91's page as it was, with one line after its schedule.
        let lastSchedule = try XCTUnwrap(s91.lastIndex { $0.role == "schedule" })
        var expected = s91.map(\.text)
        expected.insert("The terms file does not give the final valuation date.", at: lastSchedule + 1)
        XCTAssertEqual(rows.map(\.text), expected)
        XCTAssertEqual(rows[lastSchedule + 1].role, "schedule")
        XCTAssertEqual(Set(rows.map(\.id)).count, rows.count)

        // A file that gives it has no such line. Its maturity is in conflict, so keel cannot work
        // out its schedule: the one row added is the first observation's day, above S91's reason.
        let (given, _, _) = try opened(try Made.fixture("valid/example-autocall.yaml"), name: "example-autocall.yaml", at: "2026-12-23T12:00")
        guard case .ready(let givenFile) = given.state else { return XCTFail("\(given.state)") }
        let givenS91 = ScreenRender.rows(model: ScreenModel(active: givenFile.document), copy: Copy.screen)
        let heading = try XCTUnwrap(givenS91.firstIndex { $0.role == "schedule" })
        XCTAssertEqual(givenS91.filter { $0.role == "schedule" }.map(\.text), ["Observation schedule", "This input is in conflict. dates.maturity"])
        var givenTexts = givenS91.map(\.text)
        givenTexts.insert("2026-08-01 primary", at: heading + 1)
        let givenRows = given.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
        XCTAssertEqual(givenRows.map(\.text), givenTexts)
        XCTAssertEqual(givenRows[heading + 1].role, "schedule")
        XCTAssertEqual(Set(givenRows.map(\.id)).count, givenRows.count)
        XCTAssertFalse(givenTexts.contains("The terms file does not give the final valuation date."))
        // A file with a schedule that keel works out and a final valuation date is S91's page as it was.
        let (whole, _, _) = try opened(try Made.minimal(finalValuation: "2031-03-03"), name: "minimal.yaml", at: "2026-12-23T12:00")
        guard case .ready(let wholeFile) = whole.state else { return XCTFail("\(whole.state)") }
        XCTAssertEqual(whole.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next),
                       ScreenRender.rows(model: ScreenModel(active: wholeFile.document), copy: Copy.screen))

        // A file that gives two days for it does give it: the line stands only for a date that is not given.
        let marked = try Made.minimal(replacing: "schema: mln-terms/0.1", with: "schema: mln-terms/0.2")
        let block = [
            "  final_valuation:", "    status: conflict", "    candidates:",
            "      - value: 2030-12-02", "        status: primary", "        source: supplement",
            "      - value: 2030-12-04", "        status: user", "  maturity:", "",
        ].joined(separator: "\n")
        let text = String(decoding: marked, as: UTF8.self)
        XCTAssertEqual(text.components(separatedBy: "  maturity:\n").count, 2)
        let conflict = Data(text.replacingOccurrences(of: "  maturity:\n", with: block).utf8)
        let (both, _, _) = try opened(conflict, name: "minimal.yaml", at: "2026-12-23T12:00")
        guard case .ready(let bothFile) = both.state else { return XCTFail("\(both.state)") }
        XCTAssertEqual(bothFile.next.dates.first { $0.ref.what == .finalValuation }?.given, "conflict")
        // Its later day leaves one date of keel's schedule out, and that is the only line under the schedule.
        let notes = both.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next).filter { $0.id.contains("-note-") }.map(\.text)
        XCTAssertEqual(notes, ["1 observation date after the final valuation is left out."])
    }

    func testAnAnswerThatThisBuildCannotReadIsNotShownAsAnother() throws {
        let real = try Made.core()
        let clock = try TestClock(local: "2026-12-23T12:00")
        func next(_ object: [String: Any], _ change: (inout [String: Any]) -> Void) -> [String: Any] {
            var object = object
            var answer = object["next"] as? [String: Any] ?? [:]
            change(&answer)
            object["next"] = answer
            return object
        }
        func inner(_ answer: inout [String: Any], _ key: String, _ change: (inout [String: Any]) -> Void) {
            var part = answer[key] as? [String: Any] ?? [:]
            change(&part)
            answer[key] = part
        }
        let changes: [(String, ([String: Any]) -> [String: Any])] = [
            ("no answer", { var object = $0; object["next"] = nil; return object }),
            ("today is no real day", { var object = $0; object["next"] = ["ok": false, "code": "today-invalid"]; return object }),
            ("a count of left-out dates that the dates do not show", { next($0) { $0["leftOut"] = 1 } }),
            ("no list of dates", { next($0) { $0["dates"] = nil } }),
            ("a kind of next date that this build does not know", { next($0) { inner(&$0, "next") { $0["kind"] = "paid" } } }),
            ("a source that this build does not know", { next($0) { inner(&$0, "next") { $0["source"] = "guess" } } }),
            ("a date that is no real day", { next($0) { inner(&$0, "next") { $0["date"] = "2027-02-30" } } }),
            ("a date in another form", { next($0) { inner(&$0, "next") { $0["date"] = "Mar 1, 2027" } } }),
            ("days in the past", { next($0) { inner(&$0, "next") { $0["daysAway"] = -1 } } }),
            ("days that are no whole number", { next($0) { inner(&$0, "next") { $0["daysAway"] = 67.5 } } }),
            ("days as words", { next($0) { inner(&$0, "next") { $0["daysAway"] = "68" } } }),
            ("a name that is no date in play", { next($0) { inner(&$0, "next") { $0["names"] = ["observation", "settlement"] } } }),
            ("one day more than from today to the date", { next($0) { inner(&$0, "next") { $0["daysAway"] = 69 } } }),
            ("one day fewer than from today to the date", { next($0) { inner(&$0, "next") { $0["daysAway"] = 67 } } }),
            ("no days to a date that is not today", { next($0) { inner(&$0, "next") { $0["daysAway"] = 0 } } }),
            ("one day to a date that is not tomorrow", { next($0) { inner(&$0, "next") { $0["daysAway"] = 1 } } }),
            ("the days to another date than its own", { next($0) { inner(&$0, "next") { $0["date"] = "2027-03-02" } } }),
            ("a next date the day before today, with its count", { next($0) { inner(&$0, "next") { $0["date"] = "2026-12-22"; $0["daysAway"] = -1 } } }),
            ("a next date a year before today, with its count", { next($0) { inner(&$0, "next") { $0["date"] = "2025-12-23"; $0["daysAway"] = -365 } } }),
            ("a name twice", { next($0) { inner(&$0, "next") { $0["names"] = ["observation", "observation"] } } }),
            ("the maturity named before the observation", { next($0) { inner(&$0, "next") { $0["names"] = ["maturity", "observation"] } } }),
            ("an observation named beside the final valuation", { next($0) { inner(&$0, "next") { $0["names"] = ["observation", "final-valuation"] } } }),
            ("all three names", { next($0) { inner(&$0, "next") { $0["names"] = ["observation", "final-valuation", "maturity"] } } }),
            ("a mark that is no yes or no", { next($0) { inner(&$0, "next") { $0["dayMarked"] = 1 } } }),
            ("a call status that this build does not know", { next($0) { inner(&$0, "call") { $0["status"] = "called" } } }),
            ("a reason for the call status that this build does not know", { next($0) { inner(&$0, "call") { $0["why"] = "later" } } }),
            ("an answer for another day's words", { next($0) { $0["today"] = "yesterday" } }),
            ("an answer for the day before", { next($0) { $0["today"] = "2026-12-22" } }),
            ("an answer for the day after", { next($0) { $0["today"] = "2026-12-24" } }),
            ("an answer for the same day a year on", { next($0) { $0["today"] = "2027-12-23" } }),
            ("a mark of success that is the number 1", { next($0) { $0["ok"] = 1 } }),
            ("a mark of success that is a word", { next($0) { $0["ok"] = "true" } }),
        ]
        for (label, change) in changes {
            let files = DeskFiling()
            let good = start(files, real, clock)
            XCTAssertNotNil(good.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"), label)
            let whole = files.state
            let flow = start(files, ChangedCore(real: real, change: change), clock)
            XCTAssertEqual(flow.state, .notReadable(coreFailed: true), label)
            let shown = try words(flow)
            XCTAssertEqual(shown.big, "Cannot be read", label)
            XCTAssertNil(shown.tag, label)
            XCTAssertEqual(shown.button, .wholeTerm, label)
            XCTAssertEqual(files.state, whole, label)
            // No import counts either, and the file stays.
            XCTAssertNil(flow.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "again.yaml", importedAt: "t2"), label)
            XCTAssertEqual(flow.failure, .core, label)
            XCTAssertEqual(files.state, whole, label)
        }
        // The same core unchanged shows the date.
        let files = DeskFiling()
        let flow = start(files, ChangedCore(real: real, change: { $0 }), clock)
        XCTAssertNotNil(flow.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"))
        XCTAssertEqual(try words(flow).big, "Mon, Mar 1, 2027")

        // An answer that leaves dates out must agree with the schedule beside it: each of them is
        // a date that keel's schedule worked out, at its own place, on its own day.
        func leftOut(_ object: [String: Any], _ change: (inout [String: Any]) -> Void) -> [String: Any] {
            next(object) { answer in
                var dates = answer["dates"] as? [[String: Any]] ?? []
                guard let at = dates.firstIndex(where: { $0["state"] as? String == "left-out" }) else { return }
                change(&dates[at])
                answer["dates"] = dates
            }
        }
        let disagreements: [(String, ([String: Any]) -> [String: Any])] = [
            ("a date left out on another day than the schedule's", { leftOut($0) { $0["date"] = "2027-06-02" } }),
            ("a date left out at the place of the first observation, which the file states", { leftOut($0) { $0["index"] = 0; $0["date"] = "2026-09-01" } }),
            ("a date left out at a place that the schedule does not have", { leftOut($0) { $0["index"] = 999 } }),
            ("a date left out that is no observation", { leftOut($0) { $0["what"] = "maturity"; $0["index"] = NSNull() } }),
        ]
        let cut = try Made.minimal(finalValuation: "2027-03-01")
        for (label, change) in disagreements {
            let files = DeskFiling()
            XCTAssertNotNil(start(files, real, clock).importFile(bytes: cut, name: "cut.yaml", importedAt: "t1"), label)
            let whole = files.state
            let flow = start(files, ChangedCore(real: real, change: change), clock)
            XCTAssertEqual(flow.state, .notReadable(coreFailed: true), label)
            XCTAssertEqual(try words(flow).big, "Cannot be read", label)
            XCTAssertFalse(texts(flow).contains { $0.contains("left out") }, label)
            XCTAssertEqual(files.state, whole, label)
        }
        // Unchanged, that note leaves 16 dates out on both pages.
        let cutFiles = DeskFiling()
        let cutFlow = start(cutFiles, ChangedCore(real: real, change: { leftOut($0) { _ in } }), clock)
        XCTAssertNotNil(cutFlow.importFile(bytes: cut, name: "cut.yaml", importedAt: "t1"))
        XCTAssertTrue(texts(cutFlow).contains("16 observation dates after the final valuation are left out."))
    }

    private static let firstField = "  first_call_observation:\n    value: 2026-09-01\n    status: primary\n    source: supplement\n"

    private static func plain(_ day: String) -> [String] {
        ["    - value: \(day)", "      status: primary", "      source: supplement"]
    }

    /// One listed observation with two candidates, from a document and from an advisor.
    private static func two(_ document: String, _ advisor: String) -> [String] {
        [
            "    - status: conflict", "      candidates:",
            "        - value: \(document)", "          status: document", "          source: confirm-a",
            "        - value: \(advisor)", "          status: advisor", "          source: email-b",
        ]
    }

    private static let unknown = ["    - value: null", "      status: unknown"]

    /// `minimal.yaml` with a list of observations, and with a final valuation date where one is given.
    private func listed(_ list: [[String]], finalValuation: String? = nil) throws -> Data {
        let sources = "sources:\n  supplement:\n    kind: primary\n    file: sources/supplement.pdf\n"
        let more = sources + "  confirm-a:\n    kind: document\n    file: sources/confirm-a.pdf\n  email-b:\n    kind: advisor\n    file: sources/email-b.txt\n"
        let block = OpeningFlowTests.firstField + (["  observation_schedule:"] + list.flatMap { $0 } + [""]).joined(separator: "\n")
        var changes = [(OpeningFlowTests.firstField, block), (sources, more)]
        if let finalValuation {
            changes.append(("schema: mln-terms/0.1", "schema: mln-terms/0.2"))
            changes.append(("  maturity:\n", "  final_valuation:\n    value: \(finalValuation)\n    status: primary\n    source: supplement\n  maturity:\n"))
        }
        return try minimal(changes)
    }

    /// One part of the core's JSON, by the keys that lead to it, changed.
    private func part(_ object: [String: Any], _ path: ArraySlice<String>, _ change: (inout [String: Any]) -> Void) -> [String: Any] {
        var object = object
        guard let key = path.first else {
            change(&object)
            return object
        }
        object[key] = part(object[key] as? [String: Any] ?? [:], path.dropFirst(), change)
        return object
    }

    /// The answer's list of dates, changed.
    private func lines(_ object: [String: Any], _ change: (inout [[String: Any]]) -> Void) -> [String: Any] {
        part(object, ["next"]) { answer in
            var dates = answer["dates"] as? [[String: Any]] ?? []
            change(&dates)
            answer["dates"] = dates
        }
    }

    private func observations(_ object: [String: Any]) -> Int {
        let answer = object["next"] as? [String: Any] ?? [:]
        return (answer["dates"] as? [[String: Any]] ?? []).filter { $0["what"] as? String == "observation" }.count
    }

    /// A note on a day, a part of its answer that names the place of an observation, the place
    /// that the real core names there, and the sentence that the opening screen makes of it.
    private struct NamedPlace {
        var label: String
        var bytes: Data
        var day: String
        var path: [String]
        var place: Int
        var sentence: String
    }

    private func namedPlaces() throws -> [NamedPlace] {
        let plain = OpeningFlowTests.plain
        let two = OpeningFlowTests.two
        let conflict = try listed([plain("2026-09-01"), plain("2026-12-01"), two("2027-03-01", "2027-03-03"), OpeningFlowTests.unknown, plain("2027-09-01")])
        let missing = try listed([plain("2026-09-01"), OpeningFlowTests.unknown, plain("2027-09-01")])
        let sameDay = try listed([plain("2026-09-01"), two("2026-12-01", "2027-03-01")], finalValuation: "2027-03-01")
        let after = try listed([plain("2026-09-01"), plain("2026-12-01"), two("2026-11-02", "2026-11-02")])
        let oneDay = try listed([plain("2026-09-01"), two("2026-09-01", "2026-09-01"), plain("2027-03-01")])
        let pair = try listed([plain("2026-09-01"), two("2026-08-03", "2026-08-17"), plain("2027-03-01")])
        let pastMaturity = try listed([plain("2026-09-01"), plain("2031-06-02")])
        let unfit = try listed([plain("2026-09-01"), two("2026-03-01", "2027-03-01")], finalValuation: "2027-03-01")
        let noon = "2026-12-23T12:00"
        return [
            NamedPlace(label: "the next date, in conflict", bytes: conflict, day: noon, path: ["next", "next", "first"], place: 2,
                       sentence: "The terms file gives two dates, Mar 1, 2027 and Mar 3, 2027. keel picks neither."),
            NamedPlace(label: "the next date, not given", bytes: missing, day: noon, path: ["next", "next", "first"], place: 1,
                       sentence: "Observation 2 has no date in the terms file, so it may come first."),
            NamedPlace(label: "the same-day sentence", bytes: sameDay, day: noon, path: ["next", "next", "sameDay"], place: 1,
                       sentence: "Observation 2 is on Dec 1, 2026 or Mar 1, 2027. keel picks neither."),
            NamedPlace(label: "a clash, the date that comes after", bytes: after, day: noon, path: ["next", "next", "clash", "first"], place: 1,
                       sentence: "The terms file puts observation 2 on Dec 1, 2026, after observation 3 on Nov 2, 2026."),
            NamedPlace(label: "a clash, the date that it comes after", bytes: after, day: noon, path: ["next", "next", "clash", "second"], place: 2,
                       sentence: "The terms file puts observation 2 on Dec 1, 2026, after observation 3 on Nov 2, 2026."),
            NamedPlace(label: "a clash on one day, its first date", bytes: oneDay, day: noon, path: ["next", "next", "clash", "first"], place: 0,
                       sentence: "The terms file puts observation 1 and observation 2 on the same day, Sep 1, 2026."),
            NamedPlace(label: "a clash of two dates that do not fit, its second date", bytes: pair, day: noon, path: ["next", "next", "clash", "second"], place: 1,
                       sentence: "The dates for observation 1 and observation 2 do not fit together."),
            NamedPlace(label: "a clash with the maturity", bytes: pastMaturity, day: noon, path: ["next", "next", "clash", "first"], place: 1,
                       sentence: "The terms file puts observation 2 on Jun 2, 2031, after the maturity on Mar 3, 2031."),
            NamedPlace(label: "an unfit day", bytes: unfit, day: "2026-06-15T12:00", path: ["next", "call"], place: 1,
                       sentence: "The terms file also puts observation 2 on Mar 1, 2026, so keel cannot tell if the note was called."),
        ]
    }

    /// The app with a core whose JSON is changed, on a file that the real core stored: the
    /// answer is one that this build cannot read, and neither page shows a date.
    private func unreadable(_ label: String, _ bytes: Data, on day: String, _ real: CoreSession, _ change: @escaping ([String: Any]) -> [String: Any]) throws {
        let clock = try TestClock(local: day)
        let files = DeskFiling()
        XCTAssertNotNil(start(files, real, clock).importFile(bytes: bytes, name: "note.yaml", importedAt: "t1"), label)
        let whole = files.state
        let flow = start(files, ChangedCore(real: real, change: change), clock)
        XCTAssertEqual(flow.state, .notReadable(coreFailed: true), label)
        let shown = try words(flow)
        XCTAssertEqual(shown.shown, ["The stored terms file", "Cannot be read", "Call status:", "UNKNOWN", Copy.stored.notReadable, "Whole term"], label)
        XCTAssertFalse(texts(flow).contains { $0.hasPrefix("20") || $0.contains("bservation 2") }, label)
        XCTAssertEqual(files.state, whole, label)
    }

    /// The sentence that the app shows with the core's JSON as it is, or changed.
    private func sentence(_ bytes: Data, on day: String, _ real: CoreSession, _ change: @escaping ([String: Any]) -> [String: Any] = { $0 }) throws -> String {
        let files = DeskFiling()
        let flow = start(files, ChangedCore(real: real, change: change), try TestClock(local: day))
        XCTAssertNotNil(flow.importFile(bytes: bytes, name: "note.yaml", importedAt: "t1"))
        return try words(flow).sentence
    }

    /// The observations in the answer's own dates stand at the places 0, 1, 2 and so on, each
    /// once, and every other place that the answer names is one of them. An answer that names
    /// another place is one that this build cannot read, in each part that names a place.
    func testAPlaceThatTheAnswersOwnDatesDoNotHaveMakesTheAnswerUnreadable() throws {
        let real = try Made.core()
        var rows = 0
        for named in try namedPlaces() {
            // As the core gives it, the app shows the sentence, with the place counted from 1.
            XCTAssertEqual(try sentence(named.bytes, on: named.day, real), named.sentence, named.label)
            let path = ArraySlice(named.path)
            let other = named.place == 0 ? 1 : 0
            let changes: [(String, ([String: Any]) -> [String: Any])] = [
                ("the first place after the last", { object in self.part(object, path) { $0["index"] = self.observations(object) } }),
                ("a place far after the last", { object in self.part(object, path) { $0["index"] = 999 } }),
                ("a negative place", { object in self.part(object, path) { $0["index"] = -1 } }),
                ("a place that is no whole number", { object in self.part(object, path) { $0["index"] = 1.5 } }),
                ("no place", { object in self.part(object, path) { $0["index"] = NSNull() } }),
                ("its place twice in the dates", { object in self.lines(object) { $0[other]["index"] = named.place } }),
                ("its place missing from the dates", { object in self.lines(object) { $0.remove(at: named.place) } }),
            ]
            for (label, change) in changes {
                try unreadable("\(named.label): \(label)", named.bytes, on: named.day, real, change)
                rows += 1
            }
            // The last place that the dates have is one that the answer may name. In a clash it may be the other date's.
            if !named.path.contains("clash") {
                let last: ([String: Any]) -> [String: Any] = { object in self.part(object, path) { $0["index"] = self.observations(object) - 1 } }
                XCTAssertNotEqual(try sentence(named.bytes, on: named.day, real, last), Copy.stored.notReadable, named.label)
            }
        }
        XCTAssertEqual(rows, 9 * 7)

        // A clash is between two dates: one place named twice is no clash.
        let after = try listed([OpeningFlowTests.plain("2026-09-01"), OpeningFlowTests.plain("2026-12-01"), OpeningFlowTests.two("2026-11-02", "2026-11-02")])
        for (label, key, place) in [("the second date at the first one's place", "second", 1), ("the first date at the second one's place", "first", 2)] {
            try unreadable("a clash: \(label)", after, on: "2026-12-23T12:00", real) { self.part($0, ["next", "next", "clash", key]) { $0["index"] = place } }
        }
        // The sentence says that the first date comes after the second. Days that say otherwise are no such clash.
        try unreadable("a clash: the days the other way round", after, on: "2026-12-23T12:00", real) {
            self.part($0, ["next", "next", "clash"]) { $0["firstDay"] = "2026-11-02"; $0["secondDay"] = "2026-12-01" }
        }
        try unreadable("a clash: both dates on one day, said as one after the other", after, on: "2026-12-23T12:00", real) {
            self.part($0, ["next", "next", "clash"]) { $0["secondDay"] = "2026-12-01" }
        }

        // An unfit day is the reason from its own day on. One that is still ahead is no reason.
        let unfit = try listed([OpeningFlowTests.plain("2026-09-01"), OpeningFlowTests.two("2026-03-01", "2027-03-01")], finalValuation: "2027-03-01")
        for (label, date) in [("the day after today", "2026-06-16"), ("a year ahead", "2027-06-15"), ("no real day", "2026-02-30")] {
            try unreadable("an unfit day: \(label)", unfit, on: "2026-06-15T12:00", real) { self.part($0, ["next", "call"]) { $0["date"] = date } }
        }
        // Today and the day before are such days.
        for (date, words) in [("2026-06-15", "Jun 15, 2026"), ("2026-06-14", "Jun 14, 2026")] {
            let moved: ([String: Any]) -> [String: Any] = { self.part($0, ["next", "call"]) { $0["date"] = date } }
            XCTAssertEqual(try sentence(unfit, on: "2026-06-15T12:00", real, moved),
                           "The terms file also puts observation 2 on \(words), so keel cannot tell if the note was called.")
        }

        // The dates themselves, on a note with a list and on one with keel's schedule.
        let list = try listed([OpeningFlowTests.plain("2026-09-01"), OpeningFlowTests.unknown, OpeningFlowTests.plain("2027-09-01")])
        for (name, bytes) in [("a list", list), ("keel's schedule", try Made.fixture("valid/minimal.yaml"))] {
            let changes: [(String, ([String: Any]) -> [String: Any])] = [
                ("the first place after the last, at the last observation", { object in self.lines(object) { $0[self.observations(object) - 1]["index"] = self.observations(object) } }),
                ("a negative place", { object in self.lines(object) { $0[0]["index"] = -1 } }),
                ("a place twice", { object in self.lines(object) { $0[1]["index"] = 0 } }),
                ("the last place twice", { object in self.lines(object) { $0[self.observations(object) - 2]["index"] = self.observations(object) - 1 } }),
                ("two places the other way round", { object in self.lines(object) { $0.swapAt(0, 1) } }),
                ("the places counted from 1", { object in self.lines(object) { dates in
                    for at in dates.indices where dates[at]["what"] as? String == "observation" { dates[at]["index"] = at + 1 }
                } }),
                ("an observation without a place", { object in self.lines(object) { $0[1]["index"] = NSNull() } }),
                ("no line for the final valuation", { object in self.lines(object) { $0.remove(at: self.observations(object)) } }),
                ("no line for the maturity", { object in self.lines(object) { $0.removeLast() } }),
                ("the maturity before the final valuation", { object in self.lines(object) { $0.swapAt($0.count - 1, $0.count - 2) } }),
                ("the maturity twice", { object in self.lines(object) { $0.append($0[$0.count - 1]) } }),
                ("an observation after the final valuation", { object in self.lines(object) { $0.swapAt(self.observations(object) - 1, self.observations(object)) } }),
                ("no dates", { object in self.lines(object) { $0 = [] } }),
            ]
            for (label, change) in changes {
                try unreadable("the dates of \(name): \(label)", bytes, on: "2026-12-23T12:00", real, change)
            }
        }
    }

    /// The largest whole number as a place: the answer is one that this build cannot read, in
    /// each part that names a place, and the app does not stop. `Int.max` is what Swift reads
    /// from 9223372036854775807 in the core's JSON.
    func testTheLargestWholeNumberAsAPlaceStopsNothing() throws {
        let real = try Made.core()
        XCTAssertEqual(try JSONSerialization.jsonObject(with: Data("[9223372036854775807]".utf8)) as? [Int], [Int.max])
        for named in try namedPlaces() {
            try unreadable("\(named.label): the largest whole number", named.bytes, on: named.day, real) { self.part($0, ArraySlice(named.path)) { $0["index"] = Int.max } }
        }
        for (name, bytes) in [("a list", try listed([OpeningFlowTests.plain("2026-09-01"), OpeningFlowTests.plain("2027-09-01")])), ("keel's schedule", try Made.fixture("valid/minimal.yaml"))] {
            try unreadable("the dates of \(name): the largest whole number", bytes, on: "2026-12-23T12:00", real) { object in
                self.lines(object) { $0[self.observations(object) - 1]["index"] = Int.max }
            }
        }
    }

    /// The days of a date in conflict stand in the answer in their order, two or more, each
    /// marked as passed exactly when it is before today. The opening screen counts them and
    /// names the first and the last, so a list that says otherwise is one that this build cannot read.
    func testTheDaysOfADateInConflictThatDoNotAgreeMakeTheAnswerUnreadable() throws {
        let real = try Made.core()
        let places = try namedPlaces()
        for named in [places[0], places[2]] {
            let path = ArraySlice(named.path)
            func days(_ change: @escaping (inout [[String: Any]]) -> Void) -> ([String: Any]) -> [String: Any] {
                { object in
                    self.part(object, path) { part in
                        var days = part["days"] as? [[String: Any]] ?? []
                        XCTAssertEqual(days.count, 2, named.label)
                        change(&days)
                        part["days"] = days
                    }
                }
            }
            let changes: [(String, ([String: Any]) -> [String: Any])] = [
                ("no days", days { $0 = [] }),
                ("one day", days { $0.removeLast() }),
                ("the other day alone", days { $0.removeFirst() }),
                ("the days the other way round", days { $0.swapAt(0, 1) }),
                ("one day twice", days { $0[1] = $0[0] }),
                ("the later day marked as passed", days { $0[1]["passed"] = true }),
                ("the earlier day marked the other way", days { $0[0]["passed"] = !($0[0]["passed"] as? Bool ?? false) }),
                ("a day that is no real day", days { $0[1]["date"] = "2027-02-30" }),
                ("a mark that is no yes or no", days { $0[1]["fits"] = 1 }),
            ]
            for (label, change) in changes {
                try unreadable("\(named.label): \(label)", named.bytes, on: named.day, real, change)
            }
            // A third day in its order, with its mark on the right side of today, is an answer that the app shows.
            let third = try sentence(named.bytes, on: named.day, real, days { $0.append(["date": "2027-06-01", "fits": false, "passed": false]) })
            XCTAssertTrue(third.contains("3 dates, from") && third.contains("to Jun 1, 2027"), "\(named.label): \(third)")
        }
    }

    /// The day `offset` days after a day, both as the core writes days.
    private func day(_ iso: String, _ offset: Int) throws -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        let date = try XCTUnwrap(formatter.date(from: iso), iso)
        return formatter.string(from: date.addingTimeInterval(Double(offset) * 86_400))
    }

    private func kind(_ call: CallStatus) -> String {
        switch call {
        case .notCalled: return "not called"
        case .noCloses: return "no closes"
        case .noClosesToday: return "no closes today"
        case .firstObservationUnconfirmed: return "first observation unconfirmed"
        case .unfitPassed: return "unfit passed"
        }
    }

    /// Claim 6. The list page's rows for a stored file do not depend on the day, or on the call
    /// status of that day. Each file is asked on the day before, the day of and the day after
    /// its first observation, a later observation, its final valuation and its maturity, where
    /// the answer has one day for them, and around each day that a date in conflict may fall
    /// on. On each of those days the whole list of rows is the list of the first day asked,
    /// its dated rows are the days that the same day's answer keeps, and the line about dates
    /// left out says that answer's count.
    func testTheListPagesRowsAreTheSameOnEveryDayAndUnderEveryCallStatus() throws {
        let assumed = OpeningFlowTests.firstField.replacingOccurrences(of: "    status: primary\n    source: supplement\n", with: "    status: assumed\n    note: \"Recorded first observation.\"\n")
        let cut = String(decoding: try Made.minimal(finalValuation: "2027-03-01"), as: UTF8.self)
        let unconfirmed = Data(cut.replacingOccurrences(of: OpeningFlowTests.firstField, with: assumed).utf8)
        XCTAssertNotEqual(unconfirmed, Data(cut.utf8))
        let finalField = "  final_valuation:\n    value: 2027-03-01\n    status: primary\n    source: supplement\n"
        let finalInConflict = [
            "  final_valuation:", "    status: conflict", "    candidates:",
            "      - value: 2026-03-01", "        status: primary", "        source: supplement",
            "      - value: 2027-03-01", "        status: user", "",
        ].joined(separator: "\n")
        XCTAssertEqual(cut.components(separatedBy: finalField).count, 2)
        let unfit = Data(cut.replacingOccurrences(of: finalField, with: finalInConflict).utf8)
        // The file, the days that a date in conflict of it may fall on, and the dates that its answer leaves out.
        var notes: [(label: String, bytes: Data, extra: [String], leftOut: Int)] = [
            ("minimal.yaml", try Made.fixture("valid/minimal.yaml"), [], 0),
            ("next-far.yaml", try Made.fixture("valid/next-far.yaml"), [], 0),
            ("next-two-dates.yaml", try Made.fixture("valid/next-two-dates.yaml"), ["2028-03-01", "2028-03-03"], 0),
            ("example-autocall.yaml", try Made.fixture("valid/example-autocall.yaml"), ["2031-07-14", "2031-07-27"], 0),
            ("minimal.yaml with a final valuation on 2027-03-01", Data(cut.utf8), [], 16),
            ("minimal.yaml with a final valuation on 2030-12-02", try Made.minimal(finalValuation: "2030-12-02"), [], 1),
            ("minimal.yaml with a final valuation on 2030-09-03", try Made.minimal(finalValuation: "2030-09-03"), [], 2),
            ("16 left out, and a first observation that is assumed", unconfirmed, [], 16),
            ("16 left out, and a final valuation with a passed day that does not fit", unfit, ["2026-03-01", "2027-03-01"], 16),
        ]
        for note in try notesWhereS91HasNoDay() {
            let extra = note.label == "a maturity in conflict" ? ["2031-03-03", "2031-03-05"] : []
            notes.append(("reading 29, \(note.label)", note.bytes, extra, 0))
        }
        XCTAssertEqual(notes.count, 16)

        var callsWithDatesLeftOut: Set<String> = []
        var calls: Set<String> = []
        var asked = 0
        for note in notes {
            let (flow, clock, _) = try opened(note.bytes, name: "note.yaml", at: "2026-06-15T12:00")
            guard case .ready(let first) = flow.state else { XCTFail("\(note.label): \(flow.state)"); continue }
            XCTAssertEqual(first.next.leftOut, note.leftOut, note.label)
            // The days to ask around: the first observation, a later one that is kept, the final valuation and the maturity.
            let observations = first.next.dates.filter { $0.ref.what == .observation && $0.state != .leftOut && $0.date != nil }
            var around = [observations.first?.date, observations.dropFirst().first?.date]
            around.append(first.next.dates.first { $0.ref.what == .finalValuation }?.date)
            around.append(first.next.dates.first { $0.ref.what == .maturity }?.date)
            let days = try (around.compactMap { $0 } + note.extra).flatMap { [try day($0, -1), $0, try day($0, 1)] }
            // Each file has a first observation with one day, at least.
            XCTAssertGreaterThanOrEqual(days.count, 3, note.label)
            XCTAssertEqual(days.count % 3, 0, note.label)
            if note.label == "minimal.yaml with a final valuation on 2027-03-01" {
                XCTAssertEqual(days, [
                    "2026-08-31", "2026-09-01", "2026-09-02", "2026-11-30", "2026-12-01", "2026-12-02",
                    "2027-02-28", "2027-03-01", "2027-03-02", "2031-03-02", "2031-03-03", "2031-03-04",
                ])
            }
            let rows = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
            XCTAssertEqual(Set(rows.map(\.id)).count, rows.count, note.label)
            for today in days {
                let label = "\(note.label) on \(today)"
                try clock.set(local: today + "T12:00")
                flow.becameActive()
                guard case .ready(let file) = flow.state else { XCTFail("\(label): \(flow.state)"); continue }
                XCTAssertEqual(file.next.today, today, label)
                asked += 1
                // The whole list: every row with its place, its role and its words.
                let now = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
                XCTAssertEqual(now, rows, label)
                // The dated rows are the days that this day's answer keeps, in its order.
                let kept = file.next.dates.filter { $0.ref.what == .observation && $0.state != .leftOut }.compactMap(\.date)
                let dated = now.filter { $0.role == "schedule" && CivilDay(String($0.text.prefix(10))) != nil }.map { String($0.text.prefix(10)) }
                XCTAssertEqual(dated, kept, label)
                // No row has a day that the answer leaves out, and one line gives their count.
                let gone = file.next.dates.filter { $0.state == .leftOut }.compactMap(\.date)
                XCTAssertEqual(gone.count, note.leftOut, label)
                XCTAssertEqual(file.next.leftOut, note.leftOut, label)
                for date in gone { XCTAssertFalse(now.contains { $0.text.contains(date) }, "\(label) \(date)") }
                let counts = now.map(\.text).filter { $0.contains("left out") }
                switch note.leftOut {
                case 0: XCTAssertEqual(counts, [], label)
                case 1: XCTAssertEqual(counts, ["1 observation date after the final valuation is left out."], label)
                default: XCTAssertEqual(counts, ["\(note.leftOut) observation dates after the final valuation are left out."], label)
                }
                calls.insert(kind(file.next.call))
                if note.leftOut > 0 { callsWithDatesLeftOut.insert(kind(file.next.call)) }
            }
        }
        // Every call status was met, also on a note whose answer leaves dates out.
        let all: Set<String> = ["not called", "no closes", "no closes today", "first observation unconfirmed", "unfit passed"]
        XCTAssertEqual(calls, all)
        XCTAssertEqual(callsWithDatesLeftOut, all)
        print("list page rows: \(notes.count) notes, \(asked) days asked")
    }
}
