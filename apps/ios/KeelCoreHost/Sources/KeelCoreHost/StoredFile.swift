import Foundation

/// A stored terms file that keel can show.
public struct ReadyFile: Equatable {
    public var terms: StoredTerms
    public var summary: SummaryModel
    public var schedule: ScheduleBody

    public init(terms: StoredTerms, summary: SummaryModel, schedule: ScheduleBody) {
        self.terms = terms
        self.summary = summary
        self.schedule = schedule
    }

    public var document: ActiveDocument {
        ActiveDocument(name: terms.name, importedAt: terms.importedAt, summary: summary, schedule: schedule)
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
    public static func from(reading: StoredReading, load: (_ text: String, _ file: String) throws -> EngineLoad) -> FileState {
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
            case .valid(let summary, let schedule):
                return .ready(ReadyFile(terms: terms, summary: summary, schedule: schedule))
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
    public static func rows(state: FileState, failure: FailureKind?, copy: ScreenCopy, stored: StoredCopy) -> [ScreenRow] {
        var model = ScreenModel(failure: failure)
        var inPlace: [String] = []
        var after: [String] = []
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
                // S91's place, the sentence says which words are about the stored file.
                inPlace = failure == nil ? failureLines(.invalid(refused), copy: copy) : [stored.refused]
            } else {
                inPlace = [stored.damaged]
            }
        case .ready(let file):
            model.active = file.document
        }
        var rows: [ScreenRow] = []
        func add(_ text: String) {
            rows.append(ScreenRow(id: "stored-\(rows.count)", role: "stored", text: text))
        }
        for row in ScreenRender.rows(model: model, copy: copy) {
            guard row.role == "empty" else {
                rows.append(row)
                continue
            }
            if inPlace.isEmpty { rows.append(row) }
            inPlace.forEach(add)
            after.forEach(add)
        }
        return rows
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
    private let core: ScreenCore?
    private let today: () -> String?

    /// `core` is nil when the bundled core failed to start. `today` gives the New York day.
    public init(store: SnapshotStore, core: ScreenCore?, today: @escaping () -> String?) {
        self.store = store
        self.core = core
        self.today = today
    }

    /// Reads the stored file, as the app does when it starts and each time it becomes active.
    public func read() {
        state = FileState.from(reading: store.reading(), load: load)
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

    public func listRows(copy: ScreenCopy, stored: StoredCopy) -> [ScreenRow] {
        ListPage.rows(state: state, failure: failure, copy: copy, stored: stored)
    }

    private func load(_ text: String, _ file: String) throws -> EngineLoad {
        guard let core, let day = today() else { throw CoreError.noContext }
        return try ScreenDecode.load(try core.screenJSON(text: text, file: file, today: day))
    }
}
