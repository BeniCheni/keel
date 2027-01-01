import Foundation

/// Every word of the opening screen. The app's `Copy.swift` fills it in, and a test fails when
/// a field is left empty. `%@` marks a place for a name, a date or a number, in order.
public struct NextCopy: Equatable, Sendable {
    // The line above.
    public var aboveObservation = ""
    public var aboveFinalValuation = ""
    public var aboveMaturity = ""
    public var aboveObservationAndMaturity = ""
    public var aboveFinalValuationAndMaturity = ""
    public var aboveNextDate = ""
    public var aboveNoLater = ""
    public var aboveStored = ""
    // The big line.
    public var todayFormat = ""
    public var twoPossible = ""
    public var possibleFormat = ""
    public var notKnown = ""
    public var noLater = ""
    public var cannotRead = ""
    // Beside it.
    public var tomorrow = ""
    public var inDaysFormat = ""
    public var thousands = ""
    // The tag.
    public var tagEstimate = ""
    public var tagPrimary = ""
    public var tagDocument = ""
    public var tagAdvisor = ""
    public var tagUser = ""
    public var tagAssumed = ""
    // The call status.
    public var callLabel = ""
    public var notCalled = ""
    public var unknown = ""
    public var sentenceNotCalled = ""
    public var sentenceNoCloses = ""
    public var sentenceNoClosesToday = ""
    public var sentenceFirstUnconfirmed = ""
    public var unfitPassedFormat = ""
    // A date that is open.
    public var openTwoFormat = ""
    public var openMoreFormat = ""
    public var observationMissingFormat = ""
    public var finalValuationMissing = ""
    public var maturityMissing = ""
    public var inputConflictFormat = ""
    public var inputUnknownFormat = ""
    public var inputInvalidFormat = ""
    public var outsideCalendarFormat = ""
    public var calendarCollision = ""
    public var unfitOneFormat = ""
    public var unfitMoreFormat = ""
    // A date that may fall on the settled day.
    public var sameDayTwoFormat = ""
    public var sameDayMoreFormat = ""
    public var sameDayFinalValuationMissing = ""
    // Dates that clash.
    public var clashAfterFormat = ""
    public var clashSameDayFormat = ""
    public var clashPairFormat = ""
    public var clashTogether = ""
    // Names inside a sentence, and at its start.
    public var nameTrade = ""
    public var nameSettlement = ""
    public var nameFirstObservation = ""
    public var nameObservationFormat = ""
    public var nameFinalValuation = ""
    public var nameMaturity = ""
    public var startObservationFormat = ""
    public var startFinalValuation = ""
    public var startMaturity = ""
    public var inputFirstObservation = ""
    public var inputMaturity = ""
    public var inputFrequency = ""
    public var startInputFirstObservation = ""
    public var startInputMaturity = ""
    public var startInputFrequency = ""
    public var workOutObservationDates = ""
    public var workOutLaterOnes = ""
    // The buttons.
    public var wholeTerm = ""
    public var importFile = ""
    // The list page.
    public var leftOutOne = ""
    public var leftOutFormat = ""
    // Dates.
    public var dateFormat = ""
    public var weekdayDateFormat = ""
    public var monthsShort: [String] = []
    public var monthsFull: [String] = []
    public var weekdaysShort: [String] = []
    public var weekdaysFull: [String] = []

    public init() {}
}

public enum OpeningButton: Equatable, Sendable {
    case wholeTerm
    case importFile
}

/// The words of the opening screen for one answer, with nothing left to the view.
public struct OpeningWords: Equatable, Sendable {
    public var above: String
    public var tag: String?
    public var tagIsEstimate: Bool
    public var big: String
    /// The big line as VoiceOver reads it, with the full weekday and month.
    public var bigSpoken: String
    public var days: String?
    public var callLabel: String
    public var callValue: String
    public var callIsUnknown: Bool
    public var sentence: String
    public var button: OpeningButton
    public var buttonTitle: String

    /// The call status and its value, read as one.
    public var callSpoken: String {
        callLabel + " " + callValue
    }

    /// What VoiceOver reads, in its order.
    public var spoken: [String] {
        [above, tag, bigSpoken, days, callSpoken, sentence, buttonTitle].compactMap { $0 }
    }

    /// Everything a reader can see.
    public var shown: [String] {
        [above, tag, big, days, callLabel, callValue, sentence, buttonTitle].compactMap { $0 }
    }
}

/// Fills the places of a format, in order. Unlike `String(format:)` it knows no locale.
enum Fill {
    static func of(_ format: String, _ parts: [String]) -> String {
        var pieces = format.components(separatedBy: "%@")
        var text = pieces.removeFirst()
        for (index, piece) in pieces.enumerated() {
            text += (index < parts.count ? parts[index] : "") + piece
        }
        return text
    }
}

/// Dates in words, written from the core's year, month and day and never through the device's calendar.
public enum DateWords {
    /// Mar 1, 2027
    public static func short(_ iso: String, _ copy: NextCopy) -> String {
        guard let day = CivilDay(iso), copy.monthsShort.count == 12 else { return iso }
        return Fill.of(copy.dateFormat, [copy.monthsShort[day.month - 1], String(day.day), String(day.year)])
    }

    /// Mon, Mar 1, 2027
    public static func withWeekday(_ iso: String, _ copy: NextCopy) -> String {
        guard let day = CivilDay(iso), copy.weekdaysShort.count == 7 else { return iso }
        return Fill.of(copy.weekdayDateFormat, [copy.weekdaysShort[day.weekday], short(iso, copy)])
    }

    /// March 1, 2027
    public static func long(_ iso: String, _ copy: NextCopy) -> String {
        guard let day = CivilDay(iso), copy.monthsFull.count == 12 else { return iso }
        return Fill.of(copy.dateFormat, [copy.monthsFull[day.month - 1], String(day.day), String(day.year)])
    }

    /// Monday, March 1, 2027
    public static func spoken(_ iso: String, _ copy: NextCopy) -> String {
        guard let day = CivilDay(iso), copy.weekdaysFull.count == 7 else { return iso }
        return Fill.of(copy.weekdayDateFormat, [copy.weekdaysFull[day.weekday], long(iso, copy)])
    }

    /// 1,246
    public static func count(_ number: Int, _ copy: NextCopy) -> String {
        let digits = Array(String(number))
        var text = ""
        for (index, digit) in digits.enumerated() {
            if index > 0, (digits.count - index) % 3 == 0 { text += copy.thousands }
            text.append(digit)
        }
        return text
    }
}

/// Turns the core's answer into the words on the opening screen. It picks nothing and adds
/// nothing: every branch reads one fact from the answer.
public enum Opening {
    /// Nil when nothing is stored: the app then opens on the list page.
    public static func words(for state: FileState, copy: NextCopy, stored: StoredCopy) -> OpeningWords? {
        switch state {
        case .none:
            return nil
        case .notReadable:
            return unreadable(sentence: stored.notReadable, button: .wholeTerm, copy: copy)
        case .damaged(let refused):
            return unreadable(sentence: refused == nil ? stored.damaged : stored.refused, button: .importFile, copy: copy)
        case .ready(let file):
            return words(for: file.next, copy: copy)
        }
    }

    public static func words(for answer: NextAnswer, copy: NextCopy) -> OpeningWords {
        var words = OpeningWords(
            above: copy.aboveNextDate, tag: nil, tagIsEstimate: false, big: copy.notKnown, bigSpoken: copy.notKnown,
            days: nil, callLabel: copy.callLabel,
            callValue: answer.call == .notCalled ? copy.notCalled : copy.unknown,
            callIsUnknown: answer.call != .notCalled,
            sentence: callSentence(answer.call, copy), button: .wholeTerm, buttonTitle: copy.wholeTerm
        )
        switch answer.next {
        case .settled(let settled):
            words.above = above(settled.names, copy)
            words.tag = tag(settled.source, copy)
            words.tagIsEstimate = settled.source == .estimate
            if settled.daysAway == 0 {
                words.big = Fill.of(copy.todayFormat, [DateWords.short(settled.date, copy)])
                words.bigSpoken = Fill.of(copy.todayFormat, [DateWords.spoken(settled.date, copy)])
            } else {
                words.big = DateWords.withWeekday(settled.date, copy)
                words.bigSpoken = DateWords.spoken(settled.date, copy)
                words.days = settled.daysAway == 1
                    ? copy.tomorrow
                    : Fill.of(copy.inDaysFormat, [DateWords.count(settled.daysAway, copy)])
            }
            if let sameDay = settled.sameDay { words.sentence = sameDaySentence(sameDay, copy) }
        case .open(let open):
            words.above = above(open, copy)
            words.big = big(open, copy)
            words.bigSpoken = words.big
            words.sentence = openSentence(open, copy)
        case .clash(let clash):
            words.sentence = clashSentence(clash, copy)
        case .noLater:
            words.above = copy.aboveNoLater
            words.big = copy.noLater
            words.bigSpoken = copy.noLater
        }
        return words
    }

    private static func unreadable(sentence: String, button: OpeningButton, copy: NextCopy) -> OpeningWords {
        OpeningWords(
            above: copy.aboveStored, tag: nil, tagIsEstimate: false, big: copy.cannotRead, bigSpoken: copy.cannotRead,
            days: nil, callLabel: copy.callLabel, callValue: copy.unknown, callIsUnknown: true,
            sentence: sentence, button: button, buttonTitle: button == .wholeTerm ? copy.wholeTerm : copy.importFile
        )
    }

    private static func above(_ names: [DateName], _ copy: NextCopy) -> String {
        switch names {
        case [.observation]: return copy.aboveObservation
        case [.finalValuation]: return copy.aboveFinalValuation
        case [.maturity]: return copy.aboveMaturity
        case [.observation, .maturity]: return copy.aboveObservationAndMaturity
        case [.finalValuation, .maturity]: return copy.aboveFinalValuationAndMaturity
        // Nothing on that day has a certain name, or the names are a set this build does not know.
        default: return copy.aboveNextDate
        }
    }

    private static func above(_ open: OpenDate, _ copy: NextCopy) -> String {
        switch open {
        case .laterObservations: return copy.aboveObservation
        case .conflict(let ref, _), .missing(let ref, _):
            switch ref.what {
            case .finalValuation: return copy.aboveFinalValuation
            case .maturity: return copy.aboveMaturity
            default: return copy.aboveObservation
            }
        }
    }

    private static func tag(_ source: DaySource, _ copy: NextCopy) -> String {
        switch source {
        case .estimate: return copy.tagEstimate
        case .assumed: return copy.tagAssumed
        case .user: return copy.tagUser
        case .advisor: return copy.tagAdvisor
        case .document: return copy.tagDocument
        case .primary: return copy.tagPrimary
        }
    }

    /// The big line counts possible dates only when each of them can still be the next one.
    private static func big(_ open: OpenDate, _ copy: NextCopy) -> String {
        guard case .conflict(_, let days) = open, days.count >= 2,
              days.allSatisfy({ $0.fits && !$0.passed })
        else { return copy.notKnown }
        return days.count == 2 ? copy.twoPossible : Fill.of(copy.possibleFormat, [String(days.count)])
    }

    private static func callSentence(_ call: CallStatus, _ copy: NextCopy) -> String {
        switch call {
        case .notCalled: return copy.sentenceNotCalled
        case .noCloses: return copy.sentenceNoCloses
        case .noClosesToday: return copy.sentenceNoClosesToday
        case .firstObservationUnconfirmed: return copy.sentenceFirstUnconfirmed
        case .unfitPassed(let ref, let date):
            return Fill.of(copy.unfitPassedFormat, [inside(ref, copy), DateWords.short(date, copy)])
        }
    }

    private static func openSentence(_ open: OpenDate, _ copy: NextCopy) -> String {
        switch open {
        case .conflict(_, let days):
            guard let first = days.first, let last = days.last, days.count >= 2 else { return copy.clashTogether }
            let sentence = days.count == 2
                ? Fill.of(copy.openTwoFormat, [DateWords.short(first.date, copy), DateWords.short(last.date, copy)])
                : Fill.of(copy.openMoreFormat, [String(days.count), DateWords.short(first.date, copy), DateWords.short(last.date, copy)])
            return sentence + unfit(days, copy)
        case .missing(let ref, _):
            switch ref.what {
            case .finalValuation: return copy.finalValuationMissing
            case .maturity: return copy.maturityMissing
            default: return Fill.of(copy.observationMissingFormat, [number(ref)])
            }
        case .laterObservations(let reason, _):
            return reasonSentence(reason, copy)
        }
    }

    /// One sentence for each of the twelve payloads of the core's schedule.
    public static func reasonSentence(_ reason: ScheduleReason, _ copy: NextCopy) -> String {
        switch reason {
        case .inputConflict(let input):
            return Fill.of(copy.inputConflictFormat, [startInput(input, copy), workOut(input, copy)])
        case .inputUnknown(let input):
            return Fill.of(copy.inputUnknownFormat, [insideInput(input, copy), workOut(input, copy)])
        case .inputInvalid(let input):
            return Fill.of(copy.inputInvalidFormat, [startInput(input, copy), workOut(input, copy)])
        case .anchorAfterMaturity:
            return clashSentence(.pair(first: DateRef(.firstObservation), second: DateRef(.maturity)), copy)
        case .outsideCalendar(let date):
            return Fill.of(copy.outsideCalendarFormat, [DateWords.short(date, copy)])
        case .calendarCollision:
            return copy.calendarCollision
        }
    }

    private static func sameDaySentence(_ sameDay: SameDay, _ copy: NextCopy) -> String {
        switch sameDay {
        case .finalValuationMissing:
            return copy.sameDayFinalValuationMissing
        case .conflict(let ref, let days):
            guard let first = days.first, let last = days.last, days.count >= 2 else { return copy.clashTogether }
            let name = start(ref, copy)
            let sentence = days.count == 2
                ? Fill.of(copy.sameDayTwoFormat, [name, DateWords.short(first.date, copy), DateWords.short(last.date, copy)])
                : Fill.of(copy.sameDayMoreFormat, [name, String(days.count), DateWords.short(first.date, copy), DateWords.short(last.date, copy)])
            return sentence + unfit(days, copy)
        }
    }

    /// The sentence after one that gives the days of a date in conflict, when some do not fit.
    private static func unfit(_ days: [CandidateDay], _ copy: NextCopy) -> String {
        let unfit = days.filter { !$0.fits }
        switch unfit.count {
        case 0: return ""
        case 1: return " " + Fill.of(copy.unfitOneFormat, [DateWords.short(unfit[0].date, copy)])
        default: return " " + Fill.of(copy.unfitMoreFormat, [String(unfit.count)])
        }
    }

    private static func clashSentence(_ clash: Clash, _ copy: NextCopy) -> String {
        switch clash {
        case .after(let first, let firstDay, let second, let secondDay):
            return Fill.of(copy.clashAfterFormat, [
                inside(first, copy), DateWords.short(firstDay, copy), inside(second, copy), DateWords.short(secondDay, copy),
            ])
        case .sameDay(let first, let second, let day):
            return Fill.of(copy.clashSameDayFormat, [inside(first, copy), inside(second, copy), DateWords.short(day, copy)])
        case .pair(let first, let second):
            return Fill.of(copy.clashPairFormat, [inside(first, copy), inside(second, copy)])
        case .together:
            return copy.clashTogether
        }
    }

    /// An observation's number as the terms file's reader counts it, from 1. The sum is made in
    /// a wider kind of number, so no place stops the app, whatever answer it is given.
    private static func number(_ ref: DateRef) -> String {
        String(UInt(max(ref.index ?? 0, 0)) + 1)
    }

    private static func inside(_ ref: DateRef, _ copy: NextCopy) -> String {
        switch ref.what {
        case .trade: return copy.nameTrade
        case .settlement: return copy.nameSettlement
        case .firstObservation: return copy.nameFirstObservation
        case .observation: return Fill.of(copy.nameObservationFormat, [number(ref)])
        case .finalValuation: return copy.nameFinalValuation
        case .maturity: return copy.nameMaturity
        }
    }

    private static func start(_ ref: DateRef, _ copy: NextCopy) -> String {
        switch ref.what {
        case .finalValuation: return copy.startFinalValuation
        case .maturity: return copy.startMaturity
        default: return Fill.of(copy.startObservationFormat, [number(ref)])
        }
    }

    private static func insideInput(_ input: ScheduleInput, _ copy: NextCopy) -> String {
        switch input {
        case .firstObservation: return copy.inputFirstObservation
        case .maturity: return copy.inputMaturity
        case .frequency: return copy.inputFrequency
        }
    }

    private static func startInput(_ input: ScheduleInput, _ copy: NextCopy) -> String {
        switch input {
        case .firstObservation: return copy.startInputFirstObservation
        case .maturity: return copy.startInputMaturity
        case .frequency: return copy.startInputFrequency
        }
    }

    private static func workOut(_ input: ScheduleInput, _ copy: NextCopy) -> String {
        input == .firstObservation ? copy.workOutLaterOnes : copy.workOutObservationDates
    }
}
