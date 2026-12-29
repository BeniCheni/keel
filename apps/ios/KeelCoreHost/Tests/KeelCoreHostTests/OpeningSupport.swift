import XCTest
import KeelCoreHost

/// A clock that a test sets and moves.
final class TestClock: DayClock {
    var instant: Date

    init(_ instant: Date) {
        self.instant = instant
    }

    /// A date and a time of day in New York, as 2026-12-23T12:00.
    convenience init(local: String) throws {
        self.init(try XCTUnwrap(NewYorkDay.instant(local: local), local))
    }

    func set(local: String) throws {
        instant = try XCTUnwrap(NewYorkDay.instant(local: local), local)
    }

    func now() -> Date {
        instant
    }
}

enum Made {
    static func fixture(_ path: String) throws -> Data {
        try ByteRead.data(from: Repo.root().appendingPathComponent("fixtures/synthetic/terms/" + path))
    }

    static func text(_ path: String) throws -> String {
        String(decoding: try fixture(path), as: UTF8.self)
    }

    static func core() throws -> CoreSession {
        let bundle = try ByteRead.data(from: Repo.root().appendingPathComponent("apps/ios/Keel/Resources/core.js"))
        return try CoreSession(bundleSource: String(decoding: bundle, as: UTF8.self))
    }

    /// `minimal.yaml` with one piece of its text changed. The change must be there to make.
    static func minimal(replacing old: String, with new: String) throws -> Data {
        let text = try text("valid/minimal.yaml")
        guard text.components(separatedBy: old).count == 2 else { throw MemoryError.injected }
        return Data(text.replacingOccurrences(of: old, with: new).utf8)
    }

    /// `minimal.yaml` in the schema that takes a final valuation date, with that date from a primary source.
    static func minimal(finalValuation: String) throws -> Data {
        let marked = try minimal(replacing: "schema: mln-terms/0.1", with: "schema: mln-terms/0.2")
        let text = String(decoding: marked, as: UTF8.self)
        let old = "  maturity:\n"
        guard text.components(separatedBy: old).count == 2 else { throw MemoryError.injected }
        let added = "  final_valuation:\n    value: \(finalValuation)\n    status: primary\n    source: supplement\n" + old
        return Data(text.replacingOccurrences(of: old, with: added).utf8)
    }
}

/// Every sentence under The words, with values of the lengths that they take, as the opening screen's words.
enum OpeningCases {
    static func all() -> [OpeningWords] {
        let copy = Copy.next
        func words(_ next: NextDate, _ call: CallStatus = .noCloses) -> OpeningWords {
            Opening.words(for: NextAnswer(today: "2026-12-23", next: next, call: call), copy: copy)
        }
        func stored(_ state: FileState) -> [OpeningWords] {
            Opening.words(for: state, copy: copy, stored: Copy.stored).map { [$0] } ?? []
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
        ]
        all += stored(.notReadable(coreFailed: false)) + stored(.damaged(refused: nil)) + stored(.damaged(refused: []))
        for input in ScheduleInput.allCases {
            all.append(words(.open(.laterObservations(.inputConflict(input), earliest: "2026-09-02"))))
            all.append(words(.open(.laterObservations(.inputUnknown(input), earliest: "2026-09-02"))))
            all.append(words(.open(.laterObservations(.inputInvalid(input), earliest: "2026-09-02"))))
        }
        all.append(words(.open(.laterObservations(.outsideCalendar(date: "2061-03-30"), earliest: "2026-09-02"))))
        all.append(words(.open(.laterObservations(.calendarCollision, earliest: "2026-09-02"))))
        return all
    }
}
