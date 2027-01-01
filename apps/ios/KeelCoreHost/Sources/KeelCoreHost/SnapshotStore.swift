import Foundation

public enum StorageStep: String, CaseIterable {
    case writeTemporary
    case protectTemporary
    case excludeTemporary
    case readTemporary
    case replaceActive
    case protectActive
    case excludeActive
    case readActive
    case writeRecord
    case protectRecord
    case excludeRecord
    case readRecord
}

public protocol SnapshotFiling {
    func write(_ data: Data, to url: URL, step: StorageStep?) throws
    func protect(_ url: URL, step: StorageStep) throws
    func exclude(_ url: URL, step: StorageStep) throws
    func readSeal(_ url: URL, step: StorageStep?) throws -> FileSeal
    func replace(temporary: URL, active: URL, step: StorageStep) throws
    func createDirectory(_ url: URL) throws
    func copy(_ source: URL, to destination: URL) throws
    func move(_ source: URL, to destination: URL) throws
    func remove(_ url: URL) throws
    func read(_ url: URL) throws -> Data
    func exists(_ url: URL) -> Bool
}

public struct StoredTerms: Equatable {
    public var bytes: Data
    public var name: String
    public var importedAt: String
    public var seal: FileSeal
}

public enum StoreOutcome: Equatable {
    case stored(FileSeal)
    case failed
}

/// What reading one file's protection gave. A mark that cannot be read is not a wrong mark.
public enum SealReading: Equatable {
    case exact
    case wrong
    case unreadable
}

public enum SealError: Error {
    case unreadable
}

extension FileSeal {
    /// The name a filing gives a protection class that came back empty.
    public static let emptyProtection = "missing"

    /// Builds the seal from what the disk returned, where `nil` is a value that came back empty.
    /// An empty backup mark cannot be read, so it throws, unless the protection class is
    /// readable and already wrong.
    public static func read(protection: String?, complete: String, excluded: Bool?) throws -> FileSeal {
        let name = protection == complete ? "complete" : (protection ?? emptyProtection)
        if let excluded { return FileSeal(protection: name, excludedFromBackup: excluded) }
        if protection != nil, protection != complete { return FileSeal(protection: name, excludedFromBackup: false) }
        throw SealError.unreadable
    }

    public var reading: SealReading {
        if isExact { return .exact }
        // An empty protection class says nothing about the file. A backup mark that reads as
        // not left out is still wrong.
        if protection == Self.emptyProtection, excludedFromBackup { return .unreadable }
        return .wrong
    }
}

/// What the store holds, as far as it can tell without the core.
public enum StoredReading: Equatable {
    /// Nothing is stored.
    case none
    /// Nothing is stored, because keel removed a pair whose protection read as wrong.
    case removed
    /// A pair is there, and keel cannot read it, its protection or the end of an import right now.
    case notReadable
    /// The pair is sealed and readable, and its record does not decode.
    case brokenRecord
    case terms(StoredTerms)
}

public final class SnapshotStore {
    public let folder: URL
    private let files: SnapshotFiling
    private let incoming: URL
    /// Where the record of a first import waits until its marks have been read back.
    private let arriving: URL
    private let active: URL
    private let record: URL
    private let staging: URL
    private let rollback: URL
    private let retired: URL
    private var removedForProtection = false
    /// keel found a wrong mark and has not yet seen both files gone.
    private var removingForProtection = false

    /// Where the stored terms file is, in a store's folder.
    public static func termsFile(in folder: URL) -> URL {
        folder.appendingPathComponent("active")
    }

    public init(folder: URL, files: SnapshotFiling) {
        self.folder = folder
        self.files = files
        incoming = folder.appendingPathComponent("incoming")
        arriving = folder.appendingPathComponent("record.incoming")
        active = SnapshotStore.termsFile(in: folder)
        record = folder.appendingPathComponent("record.json")
        staging = folder.appendingPathComponent("staging", isDirectory: true)
        rollback = folder.appendingPathComponent("rollback", isDirectory: true)
        retired = folder.appendingPathComponent("retired", isDirectory: true)
    }

    public func activeTerms() -> StoredTerms? {
        if case .terms(let terms) = reading() { return terms }
        return nil
    }

    /// Reads the stored pair, as the app does when it starts or becomes active.
    public func reading() -> StoredReading {
        switch open() {
        case .none: return removedForProtection ? .removed : .none
        case .sealUnreadable, .held: return .notReadable
        case .brokenRecord: return .brokenRecord
        case .terms(let terms): return .terms(terms)
        }
    }

    private func open() -> Opened {
        try? files.remove(retired)
        if files.exists(rollback) {
            recoverPrevious()
            // While the rollback folder is there, the state is never none.
            guard !files.exists(rollback) else { return .held }
        }
        cleanTemporaryFiles()
        return keepSealedTerms()
    }

    public func importFile(bytes: Data, name: String, importedAt: String) -> StoreOutcome {
        let opened = open()
        guard !files.exists(rollback) else { return .failed }
        // An import over a pair whose protection cannot be read fails, and the pair stays.
        if case .sealUnreadable = opened { return .failed }
        // A sealed pair can survive the opening read even if its contents are unavailable.
        let hadPrevious = files.exists(active) && files.exists(record)
        // An orphan record must be removed before a fresh import can replace active.
        guard hadPrevious || !files.exists(record) else { return .failed }
        do {
            try files.write(bytes, to: incoming, step: .writeTemporary)
            try files.protect(incoming, step: .protectTemporary)
            try files.exclude(incoming, step: .excludeTemporary)
            let temporarySeal = try files.readSeal(incoming, step: .readTemporary)
            guard temporarySeal.isExact else { throw StoreError.seal }
            if hadPrevious { try preservePrevious() }
            try files.replace(temporary: incoming, active: active, step: .replaceActive)
            try files.protect(active, step: .protectActive)
            try files.exclude(active, step: .excludeActive)
            let activeSeal = try files.readSeal(active, step: .readActive)
            guard activeSeal.isExact else { throw StoreError.seal }
            let body: [String: String] = ["importedAt": importedAt, "name": name]
            let recordBytes = try JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])
            // Over a pair the record is written in its place, under the rollback folder. A first
            // import has no such folder, so its record waits in a temporary place: a failure
            // before the last step then leaves no pair, whatever the disk will not remove.
            let recordPlace = hadPrevious ? record : arriving
            try files.write(recordBytes, to: recordPlace, step: .writeRecord)
            try files.protect(recordPlace, step: .protectRecord)
            try files.exclude(recordPlace, step: .excludeRecord)
            let recordSeal = try files.readSeal(recordPlace, step: .readRecord)
            guard recordSeal.isExact else { throw StoreError.seal }
            if hadPrevious {
                // Retiring the rollback directory is the commit point for both files.
                try files.move(rollback, to: retired)
            } else {
                // The arrival of the sealed record at its place is the commit point of a first import.
                try files.move(arriving, to: record)
            }
            cleanTemporaryFiles()
            removedForProtection = false
            removingForProtection = false
            return .stored(activeSeal)
        } catch {
            if files.exists(rollback) {
                recoverPrevious()
                guard !files.exists(rollback) else { return .failed }
            } else if !hadPrevious {
                removeActivePair()
            }
            _ = keepSealedTerms()
            cleanTemporaryFiles()
            return .failed
        }
    }

    private func preservePrevious() throws {
        try files.createDirectory(staging)
        let savedActive = staging.appendingPathComponent("active")
        let savedRecord = staging.appendingPathComponent("record.json")
        try files.copy(active, to: savedActive)
        try files.copy(record, to: savedRecord)
        guard case .exact = pairReading(savedActive, savedRecord) else { throw StoreError.seal }
        // The copies are the way back only if each holds what its original holds. Reading all four
        // also fails the import while the bytes of the pair cannot be read.
        guard try files.read(active) == files.read(savedActive), try files.read(record) == files.read(savedRecord) else {
            throw StoreError.seal
        }
        // A relaunch sees the rollback directory only after both copies are sealed.
        try files.move(staging, to: rollback)
    }

    private func recoverPrevious() {
        let savedActive = rollback.appendingPathComponent("active")
        let savedRecord = rollback.appendingPathComponent("record.json")
        do {
            // If replacement failed without consuming incoming, the original pair
            // can stay in place provided its bytes and record are still unchanged.
            if try !originalsInPlace(savedActive, savedRecord) {
                try restore(savedActive, to: active)
                try restore(savedRecord, to: record)
            }
            var removing = false
            if files.exists(active), files.exists(record) {
                switch pairReading(active, record) {
                case .exact:
                    // A pair that reads exact again was not removed, and carries no notice.
                    removingForProtection = false
                case .wrong:
                    removingForProtection = true
                    removing = true
                case .unreadable:
                    // Nothing is removed, and the folder stays for the next try.
                    return
                }
            } else {
                // Only one of the two files is no pair.
                removing = true
            }
            if removing {
                removeActivePair()
                // While either file is still there, the folder stays, and the next read tries again.
                guard !files.exists(active), !files.exists(record) else { return }
            }
            // The read goes on in the normal path, which says removed once neither file is there.
            try files.move(rollback, to: retired)
        } catch {
            // The remaining rollback copies and restored files record where to resume.
        }
    }

    private func originalsInPlace(_ savedActive: URL, _ savedRecord: URL) throws -> Bool {
        guard files.exists(incoming), files.exists(savedActive), files.exists(savedRecord),
              files.exists(active), files.exists(record) else { return false }
        return try files.read(active) == files.read(savedActive) && files.read(record) == files.read(savedRecord)
    }

    private func restore(_ saved: URL, to destination: URL) throws {
        // An absent copy was already renamed during an interrupted rollback.
        guard files.exists(saved) else { return }
        try files.remove(destination)
        try files.move(saved, to: destination)
    }

    /// Both files are always read. Exact: both are. Wrong: at least one could be read and is
    /// not exact. Cannot be read: everything else.
    private func pairReading(_ bytes: URL, _ metadata: URL) -> PairReading {
        let first = try? files.readSeal(bytes, step: nil)
        let second = try? files.readSeal(metadata, step: nil)
        let readings = [first?.reading ?? .unreadable, second?.reading ?? .unreadable]
        if let first, readings == [.exact, .exact] { return .exact(first) }
        return readings.contains(.wrong) ? .wrong : .unreadable
    }

    private func keepSealedTerms() -> Opened {
        guard files.exists(active), files.exists(record) else {
            // Only one of the two files is no pair.
            removeActivePair()
            // While either file is still there, keel does not say that nothing is stored, and it
            // tries again at the next read.
            guard !files.exists(active), !files.exists(record) else { return .held }
            if removingForProtection {
                removingForProtection = false
                removedForProtection = true
            }
            return .none
        }
        let seal: FileSeal
        switch pairReading(active, record) {
        case .exact(let exact):
            // A pair that reads exact again was not removed, and carries no notice.
            removingForProtection = false
            seal = exact
        case .wrong:
            removingForProtection = true
            removeActivePair()
            // keel removed the pair only when neither file is there any more.
            guard !files.exists(active), !files.exists(record) else { return .held }
            removingForProtection = false
            removedForProtection = true
            return .none
        case .unreadable:
            // Nothing is removed: keel cannot say that the protection is wrong.
            return .sealUnreadable
        }
        // An exactly sealed file can be unreadable while the device is locked.
        guard let bytes = try? files.read(active), let recordBytes = try? files.read(record) else {
            return .held
        }
        guard let object = try? JSONSerialization.jsonObject(with: recordBytes) as? [String: Any],
              let name = object["name"] as? String, let importedAt = object["importedAt"] as? String else {
            return .brokenRecord
        }
        return .terms(StoredTerms(bytes: bytes, name: name, importedAt: importedAt, seal: seal))
    }

    private func removeActivePair() {
        try? files.remove(record)
        try? files.remove(active)
    }

    private func cleanTemporaryFiles() {
        try? files.remove(incoming)
        try? files.remove(arriving)
        try? files.remove(staging)
        try? files.remove(retired)
    }
}

private enum StoreError: Error {
    case seal
}

private enum PairReading {
    case exact(FileSeal)
    case wrong
    case unreadable
}

/// `held`: a pair or the end of an import is there and is not shown, and an import may go on.
private enum Opened {
    case none
    case sealUnreadable
    case held
    case brokenRecord
    case terms(StoredTerms)
}
