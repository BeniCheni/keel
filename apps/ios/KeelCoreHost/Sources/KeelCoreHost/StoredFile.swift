import Foundation

/// A stored terms file that keel can show.
public struct ReadyFile: Equatable {
    public var terms: StoredTerms
    public var summary: SummaryModel
    public var schedule: ScheduleBody
    /// The core's next-date answer for the day it was asked.
    public var next: NextAnswer

    public init(terms: StoredTerms, summary: SummaryModel, schedule: ScheduleBody, next: NextAnswer) {
        self.terms = terms
        self.summary = summary
        self.schedule = schedule
        self.next = next
    }

    public var document: ActiveDocument {
        ActiveDocument(name: terms.name, importedAt: terms.importedAt, summary: summary, schedule: schedule)
    }
}

/// What the core returns for one terms text on one day.
public enum ScreenLoad: Equatable {
    case invalid([DiagnosticLine])
    case valid(SummaryModel, ScheduleBody, NextAnswer)

    /// Reads the JSON of `keelScreen`. Terms that load need a next-date answer that agrees with
    /// the schedule beside it, or the whole reading fails.
    public static func decode(_ json: String) throws -> ScreenLoad {
        switch try ScreenDecode.load(json) {
        case .invalid(let diagnostics):
            return .invalid(diagnostics)
        case .valid(let summary, let schedule):
            let next = try NextDecode.answer(inScreenJSON: json)
            guard ListPage.leftOut(schedule, next) != nil else { throw NextDecodeError.malformed }
            return .valid(summary, schedule, next)
        }
    }
}

/// The four states of the stored terms file. A file that cannot be read is not the same as no file.
public enum FileState: Equatable {
    /// Nothing is stored. `lostProtection`: keel removed a pair whose protection read as wrong.
    case none(lostProtection: Bool)
    /// A file is there and keel cannot show it right now. `coreFailed`: keel could read the
    /// file, and its own core failed to run on it.
    case notReadable(coreFailed: Bool)
    /// The bytes are not text or the record is broken, or, with `refused`, this build refuses the terms.
    case damaged(refused: [DiagnosticLine]?)
    case ready(ReadyFile)

    /// `load` runs the core on the text. It throws when the core cannot run.
    public static func from(reading: StoredReading, load: (_ text: String, _ file: String) throws -> ScreenLoad) -> FileState {
        switch reading {
        case .none:
            return .none(lostProtection: false)
        case .removed:
            return .none(lostProtection: true)
        case .notReadable:
            return .notReadable(coreFailed: false)
        case .brokenRecord:
            return .damaged(refused: nil)
        case .terms(let terms):
            guard let text = String(data: terms.bytes, encoding: .utf8) else {
                return .damaged(refused: nil)
            }
            guard let loaded = try? load(text, terms.name) else {
                // The file is whole and keel's own core failed, so nothing here says it is damaged.
                return .notReadable(coreFailed: true)
            }
            switch loaded {
            case .invalid(let diagnostics):
                return .damaged(refused: diagnostics)
            case .valid(let summary, let schedule, let next):
                return .ready(ReadyFile(terms: terms, summary: summary, schedule: schedule, next: next))
            }
        }
    }
}

/// The sentences about a stored file that keel cannot show. They live in the app's `Copy.swift`.
public struct StoredCopy: Equatable, Sendable {
    public var notReadable: String
    public var damaged: String
    public var refused: String
    public var lostProtection: String

    public init(notReadable: String, damaged: String, refused: String, lostProtection: String) {
        self.notReadable = notReadable
        self.damaged = damaged
        self.refused = refused
        self.lostProtection = lostProtection
    }
}

/// S91's list page, with the stored file's state. S91's line that no terms file is imported yet
/// stands only when nothing is stored. In every other state but ready, the words about the
/// stored file stand in that line's place, in rows with the role "stored".
public enum ListPage {
    /// `failure` is what the last import attempt gave, if it failed. Its message keeps S91's place.
    /// The observation dates of a ready file are those of its next-date answer: one that the
    /// answer leaves out has no row, a line counts them, and another line says when the file
    /// gives no final valuation date. Where S91's schedule has no day for an observation and
    /// the answer has one, the page shows the answer's day in S91's form: a listed date keeps
    /// its own status, and the first observation of a schedule that keel cannot work out
    /// stands with its source above S91's reasons. No later observation is made up.
    public static func rows(
        state: FileState, failure: FailureKind?, copy: ScreenCopy, stored: StoredCopy, words: NextCopy
    ) -> [ScreenRow] {
        var model = ScreenModel(failure: failure)
        var inPlace: [String] = []
        var after: [String] = []
        var notes: [String] = []
        var first: [String] = []
        switch state {
        case .none(let lostProtection):
            if lostProtection { after = [stored.lostProtection] }
        case .notReadable(let coreFailed):
            // S91's message says that the core failed. Where a failed import already shows that
            // message, the sentence stands instead of a second copy of it.
            inPlace = [coreFailed && failure != .core ? copy.failureCore : stored.notReadable]
        case .damaged(let refused):
            if let refused {
                // S91's own message and line numbers. After a failed import, whose message has
                // S91's place, a sentence before them says that these words are about the stored file.
                inPlace = (failure == nil ? [] : [stored.refused]) + failureLines(.invalid(refused), copy: copy)
            } else {
                inPlace = [stored.damaged]
            }
        case .ready(let file):
            var document = file.document
            let gone = leftOut(file.schedule, file.next) ?? []
            switch file.schedule {
            case .estimated(let entries):
                if !gone.isEmpty {
                    document.schedule = .estimated(entries: entries.enumerated().filter { !gone.contains($0.offset) }.map(\.element))
                }
            case .listed(let entries):
                document.schedule = .listed(entries: entries.enumerated().map { place, entry in
                    guard entry.date == nil, let day = answerDay(file.next, place: place, origin: "listed") else { return entry }
                    return ScheduleEntry(date: day.date, status: entry.status, origin: entry.origin)
                })
            case .unavailable:
                if let day = answerDay(file.next, place: 0, origin: "stated") {
                    first = ["\(day.date) \(day.source.rawValue)"]
                }
            }
            model.active = document
            if gone.count == 1 { notes.append(words.leftOutOne) }
            if gone.count > 1 { notes.append(Fill.of(words.leftOutFormat, [String(gone.count)])) }
            if file.next.dates.contains(where: { $0.ref.what == .finalValuation && $0.given == "missing" }) {
                notes.append(words.finalValuationMissing)
            }
        }
        var rows: [ScreenRow] = []
        func add(_ role: String, _ text: String) {
            rows.append(ScreenRow(id: "\(role)-note-\(rows.count)", role: role, text: text))
        }
        let plain = ScreenRender.rows(model: model, copy: copy)
        let firstSchedule = plain.firstIndex { $0.role == "schedule" }
        let lastSchedule = plain.lastIndex { $0.role == "schedule" }
        for (index, row) in plain.enumerated() {
            if row.role == "empty" {
                if inPlace.isEmpty { rows.append(row) }
                inPlace.forEach { add("stored", $0) }
                after.forEach { add("stored", $0) }
            } else {
                rows.append(row)
            }
            // S91's heading is its first schedule row, and its reasons follow.
            if index == firstSchedule { first.forEach { add("schedule", $0) } }
            if index == lastSchedule { notes.forEach { add("schedule", $0) } }
        }
        return rows
    }

    /// The places in keel's schedule that the answer leaves out. Nil when the two do not agree:
    /// each of them must be a generated entry on the same date, and their number the answer's count.
    public static func leftOut(_ schedule: ScheduleBody, _ next: NextAnswer) -> Set<Int>? {
        let days = next.dates.filter { $0.state == .leftOut }
        guard days.count == next.leftOut else { return nil }
        if days.isEmpty { return [] }
        guard case .estimated(let entries) = schedule else { return nil }
        var places: Set<Int> = []
        for day in days {
            guard day.ref.what == .observation, let index = day.ref.index, entries.indices.contains(index),
                  entries[index].origin == "generated", entries[index].date == day.date, day.date != nil
            else { return nil }
            places.insert(index)
        }
        return places.count == days.count ? places : nil
    }

    /// The single day and its source that the answer has for the observation at one place.
    private static func answerDay(_ next: NextAnswer, place: Int, origin: String) -> (date: String, source: DaySource)? {
        let found = next.dates.filter { $0.ref.what == .observation && $0.ref.index == place && $0.origin == origin }
        guard found.count == 1, let date = found[0].date, let source = found[0].source else { return nil }
        return (date, source)
    }

    /// S91's lines for a failure, as its own page writes them.
    private static func failureLines(_ failure: FailureKind, copy: ScreenCopy) -> [String] {
        ScreenRender.rows(model: ScreenModel(failure: failure), copy: copy).filter { $0.role == "failure" }.map(\.text)
    }
}

/// What the app needs from the bundled core. A test can pass its own.
public protocol ScreenCore {
    func screenJSON(text: String, file: String, today: String) throws -> String
}

extension CoreSession: ScreenCore {}

/// The stored file's state and the import, apart from the views, so tests can drive them.
public final class AppFlow {
    public private(set) var state: FileState = .none(lostProtection: false)
    /// What the last import attempt gave, if it failed.
    public private(set) var failure: FailureKind?
    private let store: SnapshotStore
    /// The New York day that the screen stands on. Nil when the clock gives no such day.
    public private(set) var day: String?
    private let core: ScreenCore?
    private let clock: DayClock?

    /// `core` is nil when the bundled core failed to start. `clock` is nil when the app has no
    /// clock that it may use: it then has no day, and shows no date.
    public init(store: SnapshotStore, core: ScreenCore?, clock: DayClock?) {
        self.store = store
        self.core = core
        self.clock = clock
        day = today()
    }

    private func today() -> String? {
        clock.flatMap { NewYorkDay.iso(at: $0.now()) }
    }

    /// The seconds from now to just after the clock's next whole minute, when `tick` is due.
    /// New York's time is a whole number of minutes from Greenwich's, so its midnight is one of them.
    public func untilNextMinute() -> Double {
        guard let clock else { return 60 }
        let seconds = clock.now().timeIntervalSince1970
        let into = seconds - (seconds / 60).rounded(.down) * 60
        return 60 - into + 0.05
    }

    /// Reads the stored file on the day that stands.
    public func read() {
        state = FileState.from(reading: store.reading(), load: load)
    }

    /// The app starts or becomes active: the day is worked out again, and the file is read again.
    public func becameActive() {
        day = today()
        read()
    }

    /// Once a minute while the app is open. Returns whether the day changed.
    @discardableResult
    public func tick() -> Bool {
        let now = today()
        guard now != day else { return false }
        day = now
        read()
        return true
    }

    /// An import attempt failed. The stored file is read again, since the attempt may have changed it.
    public func fail(_ kind: FailureKind) {
        failure = kind
        read()
    }

    /// Returns the new file's seal when the import counted.
    public func importFile(bytes: Data, name: String, importedAt: String) -> FileSeal? {
        guard let text = String(data: bytes, encoding: .utf8) else {
            fail(.utf8)
            return nil
        }
        guard let loaded = try? load(text, name) else {
            fail(.core)
            return nil
        }
        switch loaded {
        case .invalid(let diagnostics):
            fail(.invalid(diagnostics))
            return nil
        case .valid:
            switch store.importFile(bytes: bytes, name: name, importedAt: importedAt) {
            case .failed:
                fail(.store)
                return nil
            case .stored(let seal):
                failure = nil
                read()
                return seal
            }
        }
    }

    public func listRows(copy: ScreenCopy, stored: StoredCopy, words: NextCopy) -> [ScreenRow] {
        ListPage.rows(state: state, failure: failure, copy: copy, stored: stored, words: words)
    }

    public func openingWords(copy: NextCopy, stored: StoredCopy) -> OpeningWords? {
        Opening.words(for: state, copy: copy, stored: stored)
    }

    private func load(_ text: String, _ file: String) throws -> ScreenLoad {
        guard let core, let day else { throw CoreError.noContext }
        let loaded = try ScreenLoad.decode(try core.screenJSON(text: text, file: file, today: day))
        // An answer for another day than the one asked is an answer that this build cannot read.
        if case .valid(_, _, let next) = loaded, next.today != day { throw NextDecodeError.malformed }
        return loaded
    }
}
