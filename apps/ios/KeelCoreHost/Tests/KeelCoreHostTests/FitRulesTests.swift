import XCTest
import KeelCoreHost

/// The rules for words that do not fit. The view hands in measured widths. Here the widths are
/// plain numbers, about what the iPhone's own typeface gives at the layout's sizes.
final class FitRulesTests: XCTestCase {
    private let copy = Copy.next
    private let screens = [375.0, 390.0, 402.0, 440.0]
    /// "Wed, May 22, 2030" at size 30.
    private let big = 262.0
    /// "In 68 days", "In 999 days" and "In 1,206 days" at size 16.
    private let days = [83.0, 91.0, 108.0]

    func testTheDaysStandBesideTheDateInTheLineAboveOrOnTheirOwnLine() {
        // "Next date" with the tag "From a primary source", at size 13.
        let expected: [[Fit.DaysPlace]] = [
            [.lineAbove, .lineAbove, .lineAbove],
            [.lineAbove, .lineAbove, .lineAbove],
            [.beside, .lineAbove, .lineAbove],
            [.beside, .beside, .beside],
        ]
        for (row, screen) in screens.enumerated() {
            for (column, width) in days.enumerated() {
                let place = Fit.daysPlace(screen: screen, big: big, days: width, above: 59, tag: 142)
                XCTAssertEqual(place, expected[row][column], "\(screen) \(width)")
            }
        }
        // "Next observation and maturity date" with ESTIMATE in its outline leaves no room in the line above.
        let long: [[Fit.DaysPlace]] = [
            [.ownLine, .ownLine, .ownLine],
            [.ownLine, .ownLine, .ownLine],
            [.beside, .ownLine, .ownLine],
            [.beside, .beside, .beside],
        ]
        for (row, screen) in screens.enumerated() {
            for (column, width) in days.enumerated() {
                XCTAssertEqual(Fit.daysPlace(screen: screen, big: big, days: width, above: 230, tag: 70), long[row][column], "\(screen) \(width)")
            }
        }
        // The edges: one point decides, and the tag's gap counts only with a tag.
        XCTAssertEqual(Fit.daysPlace(screen: 402, big: 262, days: 87, above: 59, tag: 142), .beside)
        XCTAssertEqual(Fit.daysPlace(screen: 402, big: 262, days: 87.5, above: 59, tag: 142), .lineAbove)
        XCTAssertEqual(Fit.daysPlace(screen: 402, big: 300, days: 100, above: 252, tag: nil), .lineAbove)
        XCTAssertEqual(Fit.daysPlace(screen: 402, big: 300, days: 100, above: 252.5, tag: nil), .ownLine)
        XCTAssertEqual(Fit.daysPlace(screen: 402, big: 300, days: 100, above: 100, tag: 144), .lineAbove)
        XCTAssertEqual(Fit.daysPlace(screen: 402, big: 300, days: 100, above: 100, tag: 144.5), .ownLine)
    }

    func testTheButtonStandsBesideTheSentenceWhileBothColumnsFit() {
        // Whole term, 92 wide, fits beside the sentence on every screen.
        for screen in screens {
            XCTAssertTrue(Fit.buttonBeside(screen: screen, button: Fit.wholeTermWidth, widestWord: 90), "\(screen)")
        }
        // Import a terms file, 162 wide: on a screen 375 wide it always moves under the sentence.
        XCTAssertEqual(screens.map { Fit.buttonBeside(screen: $0, button: Fit.importWidth, widestWord: 90) }, [false, false, true, true])
        for wider in stride(from: Fit.importWidth, through: 400, by: 7) {
            XCTAssertFalse(Fit.buttonBeside(screen: 375, button: wider, widestWord: 10))
        }
        // The edge at 402: 184 and 14 and 162 are the whole room.
        XCTAssertTrue(Fit.buttonBeside(screen: 402, button: 162, widestWord: 184))
        XCTAssertFalse(Fit.buttonBeside(screen: 402, button: 162.5, widestWord: 184))
        XCTAssertFalse(Fit.buttonBeside(screen: 402, button: 162, widestWord: 184.5))
        // At the largest text size the button's words are wider, and it moves under on every screen.
        for screen in screens {
            XCTAssertFalse(Fit.buttonBeside(screen: screen, button: 250, widestWord: 150), "\(screen)")
            XCTAssertFalse(Fit.buttonBeside(screen: screen, button: Fit.wholeTermWidth, widestWord: 240), "\(screen)")
            XCTAssertEqual(Fit.sentenceRoom(screen: screen, beside: true), 184)
            XCTAssertEqual(Fit.sentenceRoom(screen: screen, beside: false), screen - 42)
        }
    }

    func testADateCountsAsOneWord() {
        let sentence = "The terms file gives two dates, Mar 1, 2027 and Mar 3, 2027. keel picks neither."
        XCTAssertEqual(Fit.units(sentence, months: copy.monthsShort), [
            "The", "terms", "file", "gives", "two", "dates,", "Mar 1, 2027", "and", "Mar 3, 2027.", "keel", "picks", "neither.",
        ])
        let clash = "The terms file puts observation 3 on Mar 3, 2031, after the final valuation on Feb 26, 2031."
        XCTAssertEqual(Fit.units(clash, months: copy.monthsShort).filter { $0.contains("203") }, ["Mar 3, 2031,", "Feb 26, 2031."])
        XCTAssertEqual(Fit.units("May 22, 2030", months: copy.monthsShort), ["May 22, 2030"])
        // Words that only look like the start of a date stay apart.
        XCTAssertEqual(Fit.units("The file may 3, be 2027 late", months: copy.monthsShort).count, 7)
        XCTAssertEqual(Fit.units("Observation 3 is on Dec 1, 2026 or Dec 2, 2026. keel picks neither.", months: copy.monthsShort).count, 10)
    }

    func testTheLastLineDoesNotHoldOneWordAloneWhenAnotherBreakGivesTheSameLines() {
        // Three words fill the first line, and the fourth would stand alone.
        XCTAssertEqual(Fit.lines(widths: [50, 50, 50, 50], space: 5, room: 160), [0..<2, 2..<4])
        XCTAssertEqual(Fit.lines(widths: [50, 50, 50, 50], space: 5, room: 220), [0..<4])
        XCTAssertEqual(Fit.lines(widths: [50, 50, 50, 50, 50], space: 5, room: 160), [0..<3, 3..<5])
        // No other break gives two lines here, so the word stays alone.
        XCTAssertEqual(Fit.lines(widths: [100, 50, 120], space: 5, room: 160), [0..<2, 2..<3])
        XCTAssertEqual(Fit.lines(widths: [100, 150, 100], space: 5, room: 160), [0..<1, 1..<2, 2..<3])
        // Nothing is cut: a word wider than the room has a line of its own.
        XCTAssertEqual(Fit.lines(widths: [300, 20], space: 5, room: 160), [0..<1, 1..<2])
        XCTAssertEqual(Fit.lines(widths: [], space: 5, room: 160), [])
        XCTAssertEqual(Fit.lines(widths: [40], space: 5, room: 160), [0..<1])
    }

    /// Every sentence under The words, with values of the lengths that they take.
    private func sentences() -> [String] {
        func words(_ next: NextDate, _ call: CallStatus = .noCloses) -> String {
            Opening.words(for: NextAnswer(today: "2026-12-23", next: next, call: call), copy: copy).sentence
        }
        let two = [CandidateDay(date: "2027-03-01"), CandidateDay(date: "2027-03-03")]
        let three = [CandidateDay(date: "2026-12-01"), CandidateDay(date: "2026-12-15", fits: false), CandidateDay(date: "2027-03-01")]
        let four = three + [CandidateDay(date: "2031-04-01", fits: false)]
        let plain = NextDate.settled(SettledDate(date: "2027-03-01", daysAway: 68, names: [.observation], source: .estimate))
        func same(_ sameDay: SameDay) -> NextDate {
            .settled(SettledDate(date: "2027-03-01", daysAway: 68, names: [], source: .estimate, sameDay: sameDay))
        }
        var all = [
            words(plain, .notCalled), words(plain, .noCloses), words(plain, .noClosesToday), words(plain, .firstObservationUnconfirmed),
            words(plain, .unfitPassed(DateRef(.finalValuation), date: "2026-08-03")),
            words(plain, .unfitPassed(DateRef(.observation, index: 11), date: "2026-11-23")),
            words(.open(.conflict(DateRef(.observation, index: 0), days: two))),
            words(.open(.conflict(DateRef(.observation, index: 0), days: three))),
            words(.open(.conflict(DateRef(.observation, index: 0), days: four))),
            words(.open(.missing(DateRef(.observation, index: 1), earliest: "2026-09-02"))),
            words(.open(.missing(DateRef(.finalValuation), earliest: "2026-09-02"))),
            words(.open(.missing(DateRef(.maturity), earliest: "2026-09-02"))),
            words(same(.conflict(DateRef(.finalValuation), days: two))),
            words(same(.conflict(DateRef(.observation, index: 2), days: three))),
            words(same(.conflict(DateRef(.maturity), days: four))),
            words(same(.finalValuationMissing)),
            words(.clash(.after(first: DateRef(.observation, index: 2), firstDay: "2031-03-03", second: DateRef(.finalValuation), secondDay: "2031-02-26"))),
            words(.clash(.sameDay(first: DateRef(.settlement), second: DateRef(.firstObservation), day: "2026-06-01"))),
            words(.clash(.pair(first: DateRef(.firstObservation), second: DateRef(.finalValuation)))),
            words(.clash(.together)),
            Copy.stored.notReadable, Copy.stored.damaged, Copy.stored.refused,
        ]
        for input in ScheduleInput.allCases {
            all.append(words(.open(.laterObservations(.inputConflict(input), earliest: "2026-09-02"))))
            all.append(words(.open(.laterObservations(.inputUnknown(input), earliest: "2026-09-02"))))
            all.append(words(.open(.laterObservations(.inputInvalid(input), earliest: "2026-09-02"))))
        }
        all.append(words(.open(.laterObservations(.outsideCalendar(date: "2061-03-30"), earliest: "2026-09-02"))))
        all.append(words(.open(.laterObservations(.calendarCollision, earliest: "2026-09-02"))))
        return all
    }

    func testTheRuleForTheLastLineOnEverySentenceUnderTheWords() {
        let all = sentences()
        XCTAssertEqual(all.count, 34)
        XCTAssertEqual(Set(all).count, 34)
        var alone = 0
        var moved = 0
        var lineCount = 0
        // The sentence's column, and the whole block on each screen, at three sizes of the letters.
        for room in [Fit.sentenceWidth] + screens.map({ $0 - 2 * Fit.margin }) {
            for letter in [7.2, 9.5, 14.0] {
                for sentence in all {
                    let label = "\(room) \(letter) \(sentence)"
                    let units = Fit.units(sentence, months: copy.monthsShort)
                    XCTAssertEqual(units.joined(separator: " "), sentence, label)
                    let widths = units.map { Double($0.count) * letter }
                    let space = letter * 0.5
                    let lines = Fit.lines(widths: widths, space: space, room: room)
                    lineCount += lines.count
                    // Nothing is shortened or cut: every word stands once, in its order.
                    XCTAssertEqual(lines.flatMap { Array($0) }, Array(units.indices), label)
                    for line in lines {
                        let width = widths[line].reduce(0, +) + space * Double(line.count - 1)
                        XCTAssertTrue(width <= room || line.count == 1, label)
                    }
                    // The plain fill, word after word, never needs fewer lines.
                    let plain = fill(widths, space, room)
                    XCTAssertEqual(lines.count, plain.count, label)
                    if plain.last?.count == 1, lines.last?.count != 1 { moved += 1 }
                    guard lines.count >= 2, let last = lines.last, last.count == 1 else { continue }
                    alone += 1
                    // One word alone stays only when no other break gives the same number of lines:
                    // with the word before it, the lines before would need one line more.
                    let pairFits = widths[last.lowerBound - 1] + space + widths[last.lowerBound] <= room
                    let before = fill(Array(widths[..<(last.lowerBound - 1)]), space, room).count
                    XCTAssertFalse(pairFits && before + 1 == lines.count, label)
                }
            }
        }
        XCTAssertEqual(lineCount > 1000, true)
        XCTAssertGreaterThan(moved, 0)
        print("S92-FIT sentences=\(all.count) lines=\(lineCount) moved=\(moved) alone=\(alone)")
    }

    /// Word after word, with no rule for the last line.
    private func fill(_ widths: [Double], _ space: Double, _ room: Double) -> [Range<Int>] {
        var lines: [Range<Int>] = []
        var start = 0
        var used = 0.0
        for (index, width) in widths.enumerated() {
            if index > start, used + space + width > room {
                lines.append(start..<index)
                start = index
                used = width
            } else {
                used = index == start ? width : used + space + width
            }
        }
        if start < widths.count { lines.append(start..<widths.count) }
        return lines
    }
}
