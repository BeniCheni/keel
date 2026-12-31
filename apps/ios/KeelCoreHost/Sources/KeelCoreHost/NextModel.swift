import Foundation

/// Where one single day comes from, from least to most certain.
public enum DaySource: String, Equatable, Sendable {
    case estimate
    case assumed
    case user
    case advisor
    case document
    case primary
}

/// A place in the order that the dates keep. The last three are the dates in play.
public enum DateName: String, Equatable, Sendable {
    case trade
    case settlement
    case firstObservation = "first-observation"
    case observation
    case finalValuation = "final-valuation"
    case maturity
}

/// One date by its name. An observation carries its place in the schedule, from 0.
public struct DateRef: Equatable, Sendable {
    public var what: DateName
    public var index: Int?

    public init(_ what: DateName, index: Int? = nil) {
        self.what = what
        self.index = index
    }
}

/// One day that the terms give for a date in conflict.
public struct CandidateDay: Equatable, Sendable {
    public var date: String
    public var fits: Bool
    public var passed: Bool

    public init(date: String, fits: Bool = true, passed: Bool = false) {
        self.date = date
        self.fits = fits
        self.passed = passed
    }
}

/// A date that may fall on the settled day as well.
public enum SameDay: Equatable, Sendable {
    case conflict(DateRef, days: [CandidateDay])
    case finalValuationMissing
}

public struct SettledDate: Equatable, Sendable {
    public var date: String
    public var daysAway: Int
    /// What is certain to happen on that day. Empty when nothing has a certain name.
    public var names: [DateName]
    public var source: DaySource
    public var observationMarked: Bool
    public var dayMarked: Bool
    public var sameDay: SameDay?

    public init(
        date: String, daysAway: Int, names: [DateName], source: DaySource,
        observationMarked: Bool = false, dayMarked: Bool = false, sameDay: SameDay? = nil
    ) {
        self.date = date
        self.daysAway = daysAway
        self.names = names
        self.source = source
        self.observationMarked = observationMarked
        self.dayMarked = dayMarked
        self.sameDay = sameDay
    }
}

/// The three inputs of the core's schedule, by their paths in the terms.
public enum ScheduleInput: String, Equatable, Sendable, CaseIterable {
    case firstObservation = "dates.first_call_observation"
    case maturity = "dates.maturity"
    case frequency = "call.frequency"
}

/// One reason from the core's schedule: twelve payloads in all.
public enum ScheduleReason: Equatable, Sendable {
    case inputUnknown(ScheduleInput)
    case inputConflict(ScheduleInput)
    case inputInvalid(ScheduleInput)
    case anchorAfterMaturity
    case outsideCalendar(date: String)
    case calendarCollision
}

/// The first thing that keeps the next day open.
public enum OpenDate: Equatable, Sendable {
    case conflict(DateRef, days: [CandidateDay])
    case missing(DateRef, earliest: String)
    case laterObservations(ScheduleReason, earliest: String)
}

/// Two dates that cannot both stand, or dates that fail only together.
public enum Clash: Equatable, Sendable {
    case after(first: DateRef, firstDay: String, second: DateRef, secondDay: String)
    case sameDay(first: DateRef, second: DateRef, day: String)
    case pair(first: DateRef, second: DateRef)
    case together
}

public enum NextDate: Equatable, Sendable {
    case settled(SettledDate)
    case open(OpenDate)
    case clash(Clash)
    case noLater
}

public enum CallStatus: Equatable, Sendable {
    case notCalled
    case noCloses
    case noClosesToday
    case firstObservationUnconfirmed
    case unfitPassed(DateRef, date: String)
}

public enum DayState: String, Equatable, Sendable {
    case passed
    case next
    case ahead
    case open
    case leftOut = "left-out"
}

/// One of the dates in play, with its state on the day asked.
public struct NoteDay: Equatable, Sendable {
    public var ref: DateRef
    public var origin: String
    /// `day`, `conflict` or `missing`.
    public var given: String
    public var date: String?
    public var source: DaySource?
    public var state: DayState

    public init(ref: DateRef, origin: String, given: String, date: String?, source: DaySource?, state: DayState) {
        self.ref = ref
        self.origin = origin
        self.given = given
        self.date = date
        self.source = source
        self.state = state
    }
}

/// The core's answer to `nextDate`, as the app reads it.
public struct NextAnswer: Equatable, Sendable {
    public var today: String
    public var next: NextDate
    public var call: CallStatus
    public var dates: [NoteDay]
    public var leftOut: Int

    public init(today: String, next: NextDate, call: CallStatus, dates: [NoteDay] = [], leftOut: Int = 0) {
        self.today = today
        self.next = next
        self.call = call
        self.dates = dates
        self.leftOut = leftOut
    }
}

public enum NextDecodeError: Error {
    case malformed
}

/// Reads the answer from the core's JSON. Anything it does not know makes it throw, so an
/// answer that this build cannot read is never shown as another one.
public enum NextDecode {
    public static func answer(_ value: Any?) throws -> NextAnswer {
        let object = try dictionary(value)
        guard try bool(object["ok"]) else { throw NextDecodeError.malformed }
        let rows = try array(object["dates"])
        let answer = NextAnswer(
            today: try day(object["today"]),
            next: try next(object["next"]),
            call: try call(object["call"]),
            dates: try rows.map(noteDay),
            leftOut: try integer(object["leftOut"])
        )
        guard agrees(answer) else { throw NextDecodeError.malformed }
        return answer
    }

    /// The lists of names that a settled day can have: what is certain to happen on it, in the
    /// order of the dates. An observation on the final valuation's own day is the final valuation.
    private static let nameLists: [[DateName]] = [
        [], [.observation], [.finalValuation], [.maturity], [.observation, .maturity], [.finalValuation, .maturity],
    ]

    /// Whether the parts of one answer say the same. The words count places and days from the
    /// answer's numbers and lists, so an answer whose parts disagree is one that this build
    /// cannot read: a place that the answer's own dates do not have,
    /// a count of days that is not the days from its today to its date, names in a list that
    /// has no words, the days of a date in conflict that are fewer than two, out of order, or
    /// passed on the wrong side of today, and an unfit day that is still ahead.
    private static func agrees(_ answer: NextAnswer) -> Bool {
        guard let today = CivilDay(answer.today)?.number else { return false }
        // The dates: the observations at the places 0, 1, 2 and so on, each once, then the final valuation, then the maturity.
        let observations = answer.dates.prefix { $0.ref.what == .observation }
        guard observations.enumerated().allSatisfy({ $0.element.ref.index == $0.offset }),
              answer.dates.dropFirst(observations.count).map(\.ref) == [DateRef(.finalValuation), DateRef(.maturity)]
        else { return false }
        var named: [DateRef] = []
        switch answer.next {
        case .settled(let settled):
            // The count is the days from today to the date. The decoder takes no count below 0, so the date is today or ahead.
            guard let day = CivilDay(settled.date)?.number, settled.daysAway == day - today,
                  nameLists.contains(settled.names)
            else { return false }
            if case .conflict(let ref, let days)? = settled.sameDay {
                guard candidates(days, today) else { return false }
                named.append(ref)
            }
        case .open(.conflict(let ref, let days)):
            guard candidates(days, today) else { return false }
            named.append(ref)
        case .open(.missing(let ref, _)):
            named.append(ref)
        case .open(.laterObservations), .noLater, .clash(.together):
            break
        case .clash(.after(let first, let firstDay, let second, let secondDay)):
            // The sentence says that the first date comes after the second.
            guard let early = CivilDay(secondDay)?.number, let late = CivilDay(firstDay)?.number, late > early else { return false }
            named += [first, second]
        case .clash(.sameDay(let first, let second, _)), .clash(.pair(let first, let second)):
            named += [first, second]
        }
        // A clash is between two dates.
        if case .clash = answer.next, named.count == 2, named[0] == named[1] { return false }
        if case .unfitPassed(let ref, let date) = answer.call {
            // An unfit day counts from its own day on: a day ahead is no reason yet.
            guard let day = CivilDay(date)?.number, day <= today else { return false }
            named.append(ref)
        }
        // Every place of an observation that the answer names is a place in its own dates. Only an observation has a place.
        return named.allSatisfy { ref in ref.index.map { $0 < observations.count } ?? true }
    }

    /// The days of a date in conflict: two or more, each later than the one before, and passed
    /// exactly when before today.
    private static func candidates(_ days: [CandidateDay], _ today: Int) -> Bool {
        let numbers = days.compactMap { CivilDay($0.date)?.number }
        guard numbers.count == days.count, numbers.count >= 2 else { return false }
        guard zip(numbers, numbers.dropFirst()).allSatisfy({ $0 < $1 }) else { return false }
        return zip(days, numbers).allSatisfy { $0.passed == ($1 < today) }
    }

    /// The answer inside the JSON that `keelScreen` returns for terms that load.
    public static func answer(inScreenJSON json: String) throws -> NextAnswer {
        guard let data = json.data(using: .utf8),
              let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { throw NextDecodeError.malformed }
        return try answer(object["next"])
    }

    private static func next(_ value: Any?) throws -> NextDate {
        let object = try dictionary(value)
        switch try string(object["kind"]) {
        case "settled":
            let names = try array(object["names"]).map { try inPlay($0) }
            let daysAway = try integer(object["daysAway"])
            guard daysAway >= 0 else { throw NextDecodeError.malformed }
            return .settled(SettledDate(
                date: try day(object["date"]),
                daysAway: daysAway,
                names: names,
                source: try source(object["source"]),
                observationMarked: try bool(object["observationMarked"]),
                dayMarked: try bool(object["dayMarked"]),
                sameDay: try sameDay(object["sameDay"])
            ))
        case "open":
            return .open(try open(object["first"]))
        case "clash":
            return .clash(try clash(object["clash"]))
        case "none":
            return .noLater
        default:
            throw NextDecodeError.malformed
        }
    }

    private static func sameDay(_ value: Any?) throws -> SameDay? {
        if value == nil || value is NSNull { return nil }
        let object = try dictionary(value)
        switch try string(object["why"]) {
        case "conflict":
            return .conflict(try playRef(object), days: try days(object["days"]))
        case "missing":
            guard try string(object["what"]) == DateName.finalValuation.rawValue else { throw NextDecodeError.malformed }
            return .finalValuationMissing
        default:
            throw NextDecodeError.malformed
        }
    }

    private static func open(_ value: Any?) throws -> OpenDate {
        let object = try dictionary(value)
        if try string(object["what"]) == "later-observations" {
            return .laterObservations(try reason(object["reason"]), earliest: try day(object["earliest"]))
        }
        switch try string(object["why"]) {
        case "conflict":
            return .conflict(try playRef(object), days: try days(object["days"]))
        case "missing":
            return .missing(try playRef(object), earliest: try day(object["earliest"]))
        default:
            throw NextDecodeError.malformed
        }
    }

    private static func reason(_ value: Any?) throws -> ScheduleReason {
        let object = try dictionary(value)
        func input() throws -> ScheduleInput {
            guard let found = ScheduleInput(rawValue: try string(object["path"])) else { throw NextDecodeError.malformed }
            return found
        }
        switch try string(object["code"]) {
        case "input-unknown": return .inputUnknown(try input())
        case "input-conflict": return .inputConflict(try input())
        case "input-invalid": return .inputInvalid(try input())
        case "anchor-after-maturity":
            guard try input() == .firstObservation else { throw NextDecodeError.malformed }
            return .anchorAfterMaturity
        case "outside-calendar": return .outsideCalendar(date: try day(object["date"]))
        case "calendar-collision": return .calendarCollision
        default: throw NextDecodeError.malformed
        }
    }

    private static func clash(_ value: Any?) throws -> Clash {
        let object = try dictionary(value)
        switch try string(object["form"]) {
        case "after":
            return .after(
                first: try ref(object["first"]), firstDay: try day(object["firstDay"]),
                second: try ref(object["second"]), secondDay: try day(object["secondDay"])
            )
        case "same-day":
            let firstDay = try day(object["firstDay"])
            guard try day(object["secondDay"]) == firstDay else { throw NextDecodeError.malformed }
            return .sameDay(first: try ref(object["first"]), second: try ref(object["second"]), day: firstDay)
        case "pair":
            return .pair(first: try ref(object["first"]), second: try ref(object["second"]))
        case "together":
            return .together
        default:
            throw NextDecodeError.malformed
        }
    }

    private static func call(_ value: Any?) throws -> CallStatus {
        let object = try dictionary(value)
        switch try string(object["status"]) {
        case "not-called":
            return .notCalled
        case "unknown":
            switch try string(object["why"]) {
            case "no-closes": return .noCloses
            case "no-closes-today": return .noClosesToday
            case "first-observation-unconfirmed": return .firstObservationUnconfirmed
            case "unfit-passed":
                let found = try ref(object)
                guard [.firstObservation, .observation, .finalValuation].contains(found.what) else {
                    throw NextDecodeError.malformed
                }
                return .unfitPassed(found, date: try day(object["date"]))
            default: throw NextDecodeError.malformed
            }
        default:
            throw NextDecodeError.malformed
        }
    }

    private static func noteDay(_ value: Any) throws -> NoteDay {
        let object = try dictionary(value)
        let given = try string(object["given"])
        guard ["day", "conflict", "missing"].contains(given),
              let state = DayState(rawValue: try string(object["state"]))
        else { throw NextDecodeError.malformed }
        let date = object["date"] is NSNull || object["date"] == nil ? nil : try day(object["date"])
        let from = object["source"] is NSNull || object["source"] == nil ? nil : try source(object["source"])
        return NoteDay(ref: try playRef(object), origin: try string(object["origin"]), given: given, date: date, source: from, state: state)
    }

    private static func days(_ value: Any?) throws -> [CandidateDay] {
        try array(value).map { item in
            let object = try dictionary(item)
            return CandidateDay(date: try day(object["date"]), fits: try bool(object["fits"]), passed: try bool(object["passed"]))
        }
    }

    private static func ref(_ value: Any?) throws -> DateRef {
        let object = try dictionary(value)
        guard let what = DateName(rawValue: try string(object["what"])) else { throw NextDecodeError.malformed }
        if object["index"] == nil || object["index"] is NSNull {
            guard what != .observation else { throw NextDecodeError.malformed }
            return DateRef(what)
        }
        guard what == .observation else { throw NextDecodeError.malformed }
        let index = try integer(object["index"])
        guard index >= 0 else { throw NextDecodeError.malformed }
        return DateRef(what, index: index)
    }

    /// A date in play: an observation, the final valuation or the maturity.
    private static func playRef(_ object: [String: Any]) throws -> DateRef {
        let found = try ref(object)
        guard [.observation, .finalValuation, .maturity].contains(found.what) else { throw NextDecodeError.malformed }
        return found
    }

    private static func inPlay(_ value: Any) throws -> DateName {
        guard let name = DateName(rawValue: try string(value)), [.observation, .finalValuation, .maturity].contains(name) else {
            throw NextDecodeError.malformed
        }
        return name
    }

    private static func source(_ value: Any?) throws -> DaySource {
        guard let found = DaySource(rawValue: try string(value)) else { throw NextDecodeError.malformed }
        return found
    }

    private static func day(_ value: Any?) throws -> String {
        let text = try string(value)
        guard CivilDay(text) != nil else { throw NextDecodeError.malformed }
        return text
    }

    private static func dictionary(_ value: Any?) throws -> [String: Any] {
        guard let object = value as? [String: Any] else { throw NextDecodeError.malformed }
        return object
    }

    private static func array(_ value: Any?) throws -> [Any] {
        guard let list = value as? [Any] else { throw NextDecodeError.malformed }
        return list
    }

    private static func string(_ value: Any?) throws -> String {
        guard let text = value as? String else { throw NextDecodeError.malformed }
        return text
    }

    /// A yes or no. The number 1 is not one.
    private static func bool(_ value: Any?) throws -> Bool {
        guard let number = value as? NSNumber, CFGetTypeID(number) == CFBooleanGetTypeID(), let flag = value as? Bool else {
            throw NextDecodeError.malformed
        }
        return flag
    }

    /// A whole number. A yes or no is not one, and neither is 67.5.
    private static func integer(_ value: Any?) throws -> Int {
        guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID(), let whole = value as? Int else {
            throw NextDecodeError.malformed
        }
        return whole
    }
}
