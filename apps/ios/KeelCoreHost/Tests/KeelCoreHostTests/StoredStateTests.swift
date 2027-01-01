import XCTest
import KeelCoreHost

/// A disk double for the three results of reading a protection mark. A seal read can be made
/// wrong or unreadable for one path, for one step of an import, or for a run of reads, which is
/// what a phone that locks does. A lock can begin at a read of marks or at a read of bytes, and
/// it fails every read of either kind while it lasts. A copy goes through while the bytes cannot
/// be read, as on a disk that clones a file without reading it, so the store cannot lean on a
/// copy to notice a lock. Its whole state is one value, so a test can keep it and compare.
/// A disk that refuses comes in two kinds: single steps that fail for a path, and files that the
/// disk will not change at all, which `SnapshotDiskTests` holds step by step to a real disk.
final class DeskFiling: SnapshotFiling {
    struct File: Equatable {
        var data: Data
        var protected = false
        var excluded = false
    }

    struct State: Equatable {
        var files: [String: File] = [:]
        var folders: Set<String> = []
    }

    enum Fault: Error {
        case injected
        case missing
        case exists
        case locked
        case refused
    }

    /// What a seal read gives, whatever marks the file has.
    enum SealFault: CaseIterable {
        case unprotected
        case backedUp
        case throwing
        case empty

        var isWrong: Bool { self == .unprotected || self == .backedUp }
    }

    var state: State
    var sealFaults: [String: SealFault] = [:]
    var stepFault: (step: StorageStep, fault: SealFault)?
    var failStep: StorageStep?
    var onFailure: (() -> Void)?
    var beforeChange: ((State) -> Void)?
    var movesThatFail: Set<String> = []
    var removesThatFail: Set<String> = []
    /// The disk will not change these files, as a real disk will not change a file that is
    /// marked as unchangeable. It refuses to write over one, mark it, replace it, replace
    /// another file with it, move it and remove it, and to remove a folder that holds one.
    /// It reads one and copies one, and the copy is unchangeable too.
    var unchangeable: Set<String> = []
    /// The marks can be read and the bytes cannot.
    var bytesLocked = false
    /// The bytes of these paths cannot be read, whatever else can.
    var bytesThatFail: Set<String> = []
    /// A copy to one of these paths arrives with other bytes than its original.
    var copiesThatDiffer: Set<String> = []
    private(set) var failed = false
    /// Every read, of marks and of bytes, in the order in which the store makes them.
    private(set) var reads = 0
    private(set) var sealReads = 0
    private(set) var writes = 0
    /// The reads that a lock failed: whether each was a read of bytes, and how many writes came before it.
    private(set) var lockedReads: [(bytes: Bool, writes: Int)] = []
    private var lockStart: Int?
    private var lockLength = 0

    init(_ state: State = State()) {
        self.state = state
    }

    /// The phone locks at the read `offset` reads from now, of marks or of bytes, and `length`
    /// reads of either kind fail.
    func lock(atRead offset: Int, for length: Int) {
        lockStart = reads + offset
        lockLength = length
    }

    func unlock() {
        lockStart = nil
        sealFaults = [:]
        stepFault = nil
        movesThatFail = []
        removesThatFail = []
        unchangeable = []
        bytesLocked = false
        bytesThatFail = []
        copiesThatDiffer = []
    }

    /// Counts one read, and says whether the lock fails it.
    private func lockFailsThisRead(bytes: Bool) -> Bool {
        reads += 1
        guard let lockStart, reads >= lockStart, reads - lockStart < lockLength else { return false }
        lockedReads.append((bytes, writes))
        return true
    }

    private func gate(_ step: StorageStep?) throws {
        guard let step, step == failStep, !failed else { return }
        failed = true
        onFailure?()
        throw Fault.injected
    }

    private func change(_ url: URL) throws {
        if unchangeable.contains(url.path) { throw Fault.refused }
    }

    func write(_ data: Data, to url: URL, step: StorageStep?) throws {
        try gate(step)
        try change(url)
        beforeChange?(state)
        writes += 1
        state.files[url.path] = File(data: data)
    }

    func protect(_ url: URL, step: StorageStep) throws {
        try gate(step)
        try change(url)
        beforeChange?(state)
        guard state.files[url.path] != nil else { throw Fault.missing }
        state.files[url.path]?.protected = true
    }

    func exclude(_ url: URL, step: StorageStep) throws {
        try gate(step)
        try change(url)
        beforeChange?(state)
        guard state.files[url.path] != nil else { throw Fault.missing }
        state.files[url.path]?.excluded = true
    }

    func readSeal(_ url: URL, step: StorageStep?) throws -> FileSeal {
        try gate(step)
        sealReads += 1
        if lockFailsThisRead(bytes: false) { throw Fault.locked }
        guard let file = state.files[url.path] else { throw Fault.missing }
        var fault = sealFaults[url.path]
        if let stepFault, stepFault.step == step { fault = stepFault.fault }
        switch fault {
        case .throwing?:
            throw Fault.injected
        case .empty?:
            return FileSeal(protection: FileSeal.emptyProtection, excludedFromBackup: true)
        case .unprotected?:
            return FileSeal(protection: "none", excludedFromBackup: file.excluded)
        case .backedUp?:
            return FileSeal(protection: file.protected ? "complete" : "none", excludedFromBackup: false)
        case nil:
            return FileSeal(protection: file.protected ? "complete" : "none", excludedFromBackup: file.excluded)
        }
    }

    func replace(temporary: URL, active: URL, step: StorageStep) throws {
        try gate(step)
        try change(active)
        try change(temporary)
        beforeChange?(state)
        guard let file = state.files.removeValue(forKey: temporary.path) else { throw Fault.missing }
        state.files[active.path] = file
    }

    func createDirectory(_ url: URL) throws {
        beforeChange?(state)
        guard !exists(url) else { throw Fault.exists }
        state.folders.insert(url.path)
    }

    func copy(_ source: URL, to destination: URL) throws {
        beforeChange?(state)
        guard let file = state.files[source.path] else { throw Fault.missing }
        guard !exists(destination) else { throw Fault.exists }
        state.files[destination.path] = file
        if unchangeable.contains(source.path) { unchangeable.insert(destination.path) }
        if copiesThatDiffer.contains(destination.path) { state.files[destination.path]?.data = Data(file.data.reversed()) + Data("?".utf8) }
    }

    func move(_ source: URL, to destination: URL) throws {
        if movesThatFail.contains(source.path) { throw Fault.injected }
        try change(source)
        beforeChange?(state)
        guard !exists(destination) else { throw Fault.exists }
        if state.folders.remove(source.path) != nil {
            state.folders.insert(destination.path)
            // A folder moves with what it holds, unchangeable files included.
            for key in state.files.keys.filter({ $0.hasPrefix(source.path + "/") }) {
                let moved = destination.path + key.dropFirst(source.path.count)
                state.files[moved] = state.files.removeValue(forKey: key)
                if unchangeable.remove(key) != nil { unchangeable.insert(moved) }
            }
        } else {
            guard let file = state.files.removeValue(forKey: source.path) else { throw Fault.missing }
            state.files[destination.path] = file
        }
    }

    func remove(_ url: URL) throws {
        if removesThatFail.contains(url.path) { throw Fault.injected }
        try change(url)
        // A folder that holds an unchangeable file does not go. A real disk may remove some of
        // the other files in it first, and the store counts on none of them.
        if state.folders.contains(url.path), unchangeable.contains(where: { $0.hasPrefix(url.path + "/") }) { throw Fault.refused }
        beforeChange?(state)
        state.files[url.path] = nil
        if state.folders.remove(url.path) != nil {
            for key in state.files.keys.filter({ $0.hasPrefix(url.path + "/") }) { state.files[key] = nil }
        }
    }

    func read(_ url: URL) throws -> Data {
        let locked = lockFailsThisRead(bytes: true)
        if locked || bytesLocked || bytesThatFail.contains(url.path) { throw Fault.locked }
        guard let file = state.files[url.path] else { throw Fault.missing }
        return file.data
    }

    func exists(_ url: URL) -> Bool {
        state.files[url.path] != nil || state.folders.contains(url.path)
    }
}

/// Decision 7 of S92: reading the protection of the stored pair has three results, and one that
/// cannot be read never removes a file. Every cell of its table, for the terms file and its record.
final class StoredStateTests: XCTestCase {
    private let folder = URL(fileURLWithPath: "/synthetic/keel", isDirectory: true)
    private let exact = FileSeal(protection: "complete", excludedFromBackup: true)
    private let first = Data("first".utf8)
    private let second = Data("second".utf8)
    private var active: URL { folder.appendingPathComponent("active") }
    private var record: URL { folder.appendingPathComponent("record.json") }
    private var rollback: URL { folder.appendingPathComponent("rollback", isDirectory: true) }
    private var staging: URL { folder.appendingPathComponent("staging", isDirectory: true) }
    private let wrong: [DeskFiling.SealFault] = [.unprotected, .backedUp]
    private let unreadable: [DeskFiling.SealFault] = [.throwing, .empty]

    private func seeded() -> DeskFiling {
        let files = DeskFiling()
        XCTAssertEqual(SnapshotStore(folder: folder, files: files).importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
        return files
    }

    private func importSecond(_ files: DeskFiling) -> StoreOutcome {
        SnapshotStore(folder: folder, files: files).importFile(bytes: second, name: "two.yaml", importedAt: "t2")
    }

    private func names(_ state: DeskFiling.State) -> [String] {
        (Array(state.files.keys) + Array(state.folders)).map { String($0.dropFirst(folder.path.count + 1)) }.sorted()
    }

    private func isPrevious(_ reading: StoredReading) -> Bool {
        guard case .terms(let terms) = reading else { return false }
        return terms.bytes == first && terms.name == "one.yaml" && terms.importedAt == "t1" && terms.seal == exact
    }

    private func isNew(_ reading: StoredReading) -> Bool {
        guard case .terms(let terms) = reading else { return false }
        return terms.bytes == second && terms.name == "two.yaml" && terms.importedAt == "t2" && terms.seal == exact
    }

    /// A new store on the same disk once every read works again: the next start that can read the files.
    private func nextStart(_ files: DeskFiling) -> StoredReading {
        files.unlock()
        return SnapshotStore(folder: folder, files: files).reading()
    }

    /// The states of an import of the second file in which the rollback folder is there.
    private func interrupted() -> [DeskFiling.State] {
        let files = seeded()
        var stops: [DeskFiling.State] = []
        files.beforeChange = { stops.append($0) }
        XCTAssertEqual(importSecond(files), .stored(exact))
        return stops.filter { $0.folders.contains(rollback.path) }
    }

    func testWhatTheDiskReturnsBecomesExactWrongOrUnreadable() throws {
        let complete = "NSURLFileProtectionComplete"
        let other = "NSURLFileProtectionCompleteUntilFirstUserAuthentication"
        XCTAssertEqual(try FileSeal.read(protection: complete, complete: complete, excluded: true).reading, .exact)
        XCTAssertEqual(try FileSeal.read(protection: complete, complete: complete, excluded: true), exact)
        XCTAssertEqual(try FileSeal.read(protection: complete, complete: complete, excluded: false).reading, .wrong)
        XCTAssertThrowsError(try FileSeal.read(protection: complete, complete: complete, excluded: nil))
        for excluded in [true, false, nil] as [Bool?] {
            let seal = try FileSeal.read(protection: other, complete: complete, excluded: excluded)
            XCTAssertEqual(seal.reading, .wrong)
            XCTAssertEqual(seal.protection, other)
        }
        // A protection class that came back empty says nothing, unless the backup mark is wrong.
        XCTAssertEqual(try FileSeal.read(protection: nil, complete: complete, excluded: true).reading, .unreadable)
        XCTAssertEqual(try FileSeal.read(protection: nil, complete: complete, excluded: false).reading, .wrong)
        XCTAssertThrowsError(try FileSeal.read(protection: nil, complete: complete, excluded: nil))
        XCTAssertEqual(FileSeal(protection: "none", excludedFromBackup: true).reading, .wrong)
        XCTAssertEqual(FileSeal(protection: "none", excludedFromBackup: false).reading, .wrong)
        XCTAssertEqual(FileSeal(protection: FileSeal.emptyProtection, excludedFromBackup: true).reading, .unreadable)
    }

    func testAtTheStartAWrongProtectionRemovesThePairAndSaysSo() {
        for url in [active, record] {
            for fault in wrong {
                let label = "\(url.lastPathComponent) \(fault)"
                let files = seeded()
                files.sealFaults[url.path] = fault
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.reading(), .removed, label)
                XCTAssertEqual(names(files.state), [], label)
                XCTAssertNil(store.activeTerms(), label)
                XCTAssertEqual(store.reading(), .removed, label)
                // A new start has nothing to say any more.
                XCTAssertEqual(nextStart(files), StoredReading.none, label)
            }
        }
    }

    /// A pair whose protection reads as wrong, and that the disk will not remove, is still
    /// there: the state is not readable right now, and never no file.
    func testAWrongPairThatCannotBeRemovedIsNotShownAsNoFile() {
        for url in [active, record] {
            for fault in wrong {
                let label = "\(url.lastPathComponent) \(fault)"
                let files = seeded()
                let whole = files.state
                files.sealFaults[url.path] = fault
                files.removesThatFail = [active.path, record.path]
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.reading(), .notReadable, label)
                XCTAssertEqual(files.state, whole, label)
                XCTAssertNil(store.activeTerms(), label)
                // A new start on the same disk finds the same.
                XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
                XCTAssertEqual(files.state, whole, label)
                // No import counts over it either, and the state stays not readable right now.
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                XCTAssertEqual(store.reading(), .notReadable, label)
                XCTAssertNil(store.activeTerms(), label)
                XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
                // Once the disk removes files again, the wrong pair goes, and keel says so.
                files.removesThatFail = []
                XCTAssertEqual(store.reading(), .removed, label)
                XCTAssertEqual(names(files.state), [], label)
                XCTAssertEqual(nextStart(files), StoredReading.none, label)
            }
        }
    }

    /// An import over a wrong pair that the disk will not remove fails in two ways. When only
    /// the read of the original gives the wrong mark, the copies read as exact, and the failed
    /// import leaves S91's rollback folder. When the file itself carries the wrong mark, so does
    /// its copy, and the import fails before there is a folder. Either way nothing is lost.
    func testAnImportOverAWrongPairThatCannotBeRemovedFailsWithOrWithoutARollbackFolder() {
        let marks: [(String, (inout DeskFiling.File) -> Void)] = [("unprotected", { $0.protected = false }), ("backed up", { $0.excluded = false })]
        var runs = 0
        for url in [active, record] {
            for fault in wrong {
                let label = "\(url.lastPathComponent) reads \(fault)"
                let files = seeded()
                let whole = files.state
                files.sealFaults[url.path] = fault
                files.removesThatFail = [active.path, record.path]
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                // The old pair is whole in the rollback folder, and no read shows the new file.
                XCTAssertEqual(names(files.state), ["active", "record.json", "rollback", "rollback/active", "rollback/record.json"], label)
                XCTAssertEqual(files.state.files[rollback.appendingPathComponent("active").path], whole.files[active.path], label)
                XCTAssertEqual(files.state.files[rollback.appendingPathComponent("record.json").path], whole.files[record.path], label)
                XCTAssertEqual(store.reading(), .notReadable, label)
                XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
                // Once the disk removes files again, the wrong pair goes, and keel says so.
                files.removesThatFail = []
                XCTAssertEqual(store.reading(), .removed, label)
                XCTAssertEqual(names(files.state), [], label)
                runs += 1
            }
            for (name, change) in marks {
                let label = "\(url.lastPathComponent) is \(name)"
                let files = seeded()
                change(&files.state.files[url.path]!)
                let whole = files.state
                files.removesThatFail = [active.path, record.path]
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                // No folder was made, and the disk holds what it held.
                XCTAssertFalse(files.exists(rollback), label)
                XCTAssertEqual(files.state, whole, label)
                XCTAssertEqual(store.reading(), .notReadable, label)
                XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
                XCTAssertEqual(files.state, whole, label)
                files.removesThatFail = []
                XCTAssertEqual(store.reading(), .removed, label)
                XCTAssertEqual(names(files.state), [], label)
                runs += 1
            }
        }
        XCTAssertEqual(runs, 8)
    }

    /// keel says that it removed the pair only when neither file is there any more. While one
    /// of the two is left after keel tried to remove it, the state is not readable right now.
    func testAWrongPairOfWhichOneFileCannotBeRemovedIsNotShownAsRemoved() {
        var runs = 0
        for stuck in [active, record] {
            for url in [active, record] {
                for fault in wrong {
                    let label = "\(stuck.lastPathComponent) stays, \(url.lastPathComponent) \(fault)"
                    let files = seeded()
                    files.sealFaults[url.path] = fault
                    files.removesThatFail = [stuck.path]
                    let store = SnapshotStore(folder: folder, files: files)
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    XCTAssertEqual(names(files.state), [stuck.lastPathComponent], label)
                    // The next read on the same store tries again and finds the same.
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    XCTAssertNil(store.activeTerms(), label)
                    XCTAssertEqual(names(files.state), [stuck.lastPathComponent], label)
                    // A new start finds one file left behind, and that is not no file either.
                    let restarted = SnapshotStore(folder: folder, files: files)
                    XCTAssertEqual(restarted.reading(), .notReadable, label)
                    XCTAssertEqual(restarted.reading(), .notReadable, label)
                    XCTAssertEqual(names(files.state), [stuck.lastPathComponent], label)
                    // Once the disk removes files again, the last file goes. The store that found the
                    // wrong mark says that it removed the pair, and a new start has nothing to say.
                    files.removesThatFail = []
                    XCTAssertEqual(store.reading(), .removed, label)
                    XCTAssertEqual(names(files.state), [], label)
                    XCTAssertEqual(store.reading(), .removed, label)
                    XCTAssertEqual(restarted.reading(), StoredReading.none, label)
                    XCTAssertEqual(nextStart(files), StoredReading.none, label)
                    runs += 1
                }
            }
        }
        XCTAssertEqual(runs, 8)
    }

    /// The same after a new start, before the disk removes files again: the store that only ever
    /// saw one file left behind removes it and says nothing about a lost protection.
    func testAFileLeftBehindThatCannotBeRemovedIsNotShownAsNoFile() {
        for stuck in [active, record] {
            let label = stuck.lastPathComponent
            let files = seeded()
            files.state.files[(stuck == active ? record : active).path] = nil
            files.removesThatFail = [stuck.path]
            let store = SnapshotStore(folder: folder, files: files)
            XCTAssertEqual(store.reading(), .notReadable, label)
            XCTAssertEqual(store.reading(), .notReadable, label)
            XCTAssertNil(store.activeTerms(), label)
            XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
            XCTAssertEqual(names(files.state), [stuck.lastPathComponent], label)
            files.removesThatFail = []
            XCTAssertEqual(store.reading(), StoredReading.none, label)
            XCTAssertEqual(names(files.state), [], label)
            XCTAssertEqual(nextStart(files), StoredReading.none, label)
        }
    }

    /// An import over a terms file that was left behind goes on as in S91, and one over a record
    /// that was left behind is refused as in S91.
    func testAnImportOverAFileLeftBehindGoesAsBefore() {
        for fault in wrong {
            let files = seeded()
            files.sealFaults[record.path] = fault
            files.removesThatFail = [active.path]
            let store = SnapshotStore(folder: folder, files: files)
            XCTAssertEqual(store.reading(), .notReadable, "\(fault)")
            XCTAssertEqual(names(files.state), ["active"], "\(fault)")
            files.sealFaults = [:]
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact), "\(fault)")
            XCTAssertTrue(isNew(store.reading()), "\(fault)")
            XCTAssertTrue(isNew(nextStart(files)), "\(fault)")

            let other = seeded()
            other.sealFaults[active.path] = fault
            other.removesThatFail = [record.path]
            let second = SnapshotStore(folder: folder, files: other)
            XCTAssertEqual(second.reading(), .notReadable, "\(fault)")
            XCTAssertEqual(names(other.state), ["record.json"], "\(fault)")
            let writes = other.writes
            XCTAssertEqual(second.importFile(bytes: self.second, name: "two.yaml", importedAt: "t2"), .failed, "\(fault)")
            XCTAssertEqual(other.writes, writes, "\(fault)")
            XCTAssertEqual(second.reading(), .notReadable, "\(fault)")
            XCTAssertEqual(names(other.state), ["record.json"], "\(fault)")
        }
    }

    func testAtTheStartAProtectionThatCannotBeReadRemovesNothing() {
        for url in [active, record] {
            for fault in unreadable {
                let label = "\(url.lastPathComponent) \(fault)"
                let files = seeded()
                let before = files.state
                files.sealFaults[url.path] = fault
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.reading(), .notReadable, label)
                XCTAssertNil(store.activeTerms(), label)
                XCTAssertEqual(files.state, before, label)
                // An import over a pair that cannot be read fails and leaves both files byte for byte.
                let writes = files.writes
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                XCTAssertEqual(files.writes, writes, label)
                XCTAssertEqual(files.state, before, label)
                XCTAssertTrue(isPrevious(nextStart(files)), label)
                XCTAssertEqual(files.state, before, label)
            }
        }
    }

    func testOneWrongFileOutweighsOneThatCannotBeRead() {
        for (wrongURL, otherURL) in [(active, record), (record, active)] {
            for fault in wrong {
                for other in unreadable {
                    let files = seeded()
                    files.sealFaults[wrongURL.path] = fault
                    files.sealFaults[otherURL.path] = other
                    XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .removed)
                    XCTAssertEqual(names(files.state), [])
                }
            }
        }
        let files = seeded()
        files.sealFaults[active.path] = .throwing
        files.sealFaults[record.path] = .empty
        XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable)
        XCTAssertEqual(names(files.state), ["active", "record.json"])
    }

    func testFinishingAnInterruptedImportFollowsTheProtectionOfThePair() {
        let stops = interrupted()
        XCTAssertEqual(stops.count, 7)
        for (index, stop) in stops.enumerated() {
            let plain = DeskFiling(stop)
            XCTAssertTrue(isPrevious(SnapshotStore(folder: folder, files: plain).reading()), "stop \(index)")
            XCTAssertEqual(names(plain.state), ["active", "record.json"], "stop \(index)")
            for url in [active, record] {
                for fault in wrong {
                    let label = "stop \(index) \(url.lastPathComponent) \(fault)"
                    let files = DeskFiling(stop)
                    files.sealFaults[url.path] = fault
                    XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .removed, label)
                    XCTAssertEqual(names(files.state), [], label)
                }
                for fault in unreadable {
                    let label = "stop \(index) \(url.lastPathComponent) \(fault)"
                    let files = DeskFiling(stop)
                    files.sealFaults[url.path] = fault
                    let store = SnapshotStore(folder: folder, files: files)
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    XCTAssertTrue(files.exists(rollback), label)
                    // While the folder is there the state is not none, and an import is refused.
                    let held = files.state
                    let writes = files.writes
                    XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                    XCTAssertEqual(files.writes, writes, label)
                    XCTAssertEqual(files.state, held, label)
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    XCTAssertTrue(isPrevious(nextStart(files)), label)
                    XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                }
            }
        }
    }

    func testAfterAFailedImportTheOldPairFollowsItsProtection() {
        for step in StorageStep.allCases {
            for url in [active, record] {
                for fault in DeskFiling.SealFault.allCases {
                    let label = "\(step.rawValue) \(url.lastPathComponent) \(fault)"
                    let files = seeded()
                    files.failStep = step
                    // The trouble arrives with the failure, after the import's opening read.
                    files.onFailure = { files.sealFaults[url.path] = fault }
                    let store = SnapshotStore(folder: folder, files: files)
                    XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                    XCTAssertTrue(files.failed, label)
                    if fault.isWrong {
                        XCTAssertEqual(store.reading(), .removed, label)
                        XCTAssertEqual(names(files.state), [], label)
                    } else {
                        XCTAssertEqual(store.reading(), .notReadable, label)
                        XCTAssertTrue(isPrevious(nextStart(files)), label)
                        XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                    }
                }
            }
        }
    }

    func testCopiesOfTheOldPairThatAreNotExactFailTheImportAndLeaveThePairInPlace() {
        for name in ["active", "record.json"] {
            for fault in DeskFiling.SealFault.allCases {
                let label = "\(name) \(fault)"
                let files = seeded()
                let before = files.state
                files.sealFaults[staging.appendingPathComponent(name).path] = fault
                XCTAssertEqual(importSecond(files), .failed, label)
                XCTAssertEqual(files.state, before, label)
                XCTAssertTrue(isPrevious(SnapshotStore(folder: folder, files: files).reading()), label)
            }
        }
    }

    /// An import over a pair that cannot be read fails and leaves both old files byte for byte,
    /// also when the marks of the pair and of its copies read as exact.
    func testAnImportOverAPairWhoseBytesCannotBeReadFailsAndLeavesThePair() {
        let files = seeded()
        let before = files.state
        files.bytesLocked = true
        let store = SnapshotStore(folder: folder, files: files)
        XCTAssertEqual(store.reading(), .notReadable)
        XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed)
        XCTAssertEqual(files.state, before)
        XCTAssertEqual(store.reading(), .notReadable)
        // It keeps failing for as long as the bytes cannot be read, on a new store too.
        XCTAssertEqual(importSecond(files), .failed)
        XCTAssertEqual(files.state, before)
        XCTAssertTrue(isPrevious(nextStart(files)))
        XCTAssertEqual(files.state, before)
    }

    /// Before the copies become the way back, keel reads both originals and both copies, and each
    /// copy must hold what its original holds.
    func testCopiesOfTheOldPairThatCannotBeReadOrDifferFailTheImportAndLeaveThePair() {
        let copies = ["active", "record.json"].map { staging.appendingPathComponent($0) }
        // The opening already reads the originals, so an original that cannot be read is tried with
        // the opening's read failing too, which S91 lets pass, and the import must still fail.
        for url in [active, record] + copies {
            let label = "bytes of \(url.path.dropFirst(folder.path.count + 1)) cannot be read"
            let files = seeded()
            let before = files.state
            files.bytesThatFail = [url.path]
            XCTAssertEqual(importSecond(files), .failed, label)
            XCTAssertEqual(files.state, before, label)
            XCTAssertTrue(isPrevious(nextStart(files)), label)
            XCTAssertEqual(files.state, before, label)
        }
        for url in copies {
            let label = "the copy \(url.lastPathComponent) differs"
            let files = seeded()
            let before = files.state
            files.copiesThatDiffer = [url.path]
            XCTAssertEqual(importSecond(files), .failed, label)
            XCTAssertEqual(files.state, before, label)
            XCTAssertTrue(isPrevious(nextStart(files)), label)
        }
    }

    /// A first import's record reaches its place last, after its marks were read back as exact
    /// in a temporary place. So a first import that fails leaves no pair, whatever the disk
    /// will not remove: it is never shown, on the same store or after a new start, and a later
    /// good import counts.
    func testAFirstImportThatFailsIsNeverShownWhateverCannotBeRemoved() throws {
        let arriving = folder.appendingPathComponent("record.incoming")
        let incoming = folder.appendingPathComponent("incoming")
        let stuck: [[URL]] = [[active, record], [active], [record], [arriving], [active, record, arriving, incoming]]
        // Every step that can throw, each read with each of its four faults, and the last step, the
        // record's arrival. With each: whether the terms file had reached its place by then.
        let steps = StorageStep.allCases
        let termsArrive = try XCTUnwrap(steps.firstIndex(of: .replaceActive))
        XCTAssertEqual(steps.map(\.rawValue), ["writeTemporary", "protectTemporary", "excludeTemporary", "readTemporary", "replaceActive", "protectActive", "excludeActive", "readActive", "writeRecord", "protectRecord", "excludeRecord", "readRecord"])
        var failures: [(String, Bool, (DeskFiling) -> Void)] = []
        for (at, step) in steps.enumerated() {
            failures.append(("\(step.rawValue) throws", at > termsArrive, { $0.failStep = step }))
        }
        for step in [StorageStep.readTemporary, .readActive, .readRecord] {
            for fault in DeskFiling.SealFault.allCases {
                failures.append(("\(step.rawValue) reads \(fault)", step != .readTemporary, { $0.stepFault = (step, fault) }))
            }
        }
        failures.append(("the record's arrival fails", true, { $0.movesThatFail = [arriving.path] }))
        var runs = 0
        var leftBehind = 0
        for (name, termsArrived, apply) in failures {
            for kept in stuck {
                // The terms file stays behind only when it had arrived and the disk will not remove it.
                let termsStay = termsArrived && kept.contains(active)
                let label = "\(name), the disk keeps \(kept.map(\.lastPathComponent))"
                let files = DeskFiling()
                apply(files)
                files.removesThatFail = Set(kept.map(\.path))
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                // The record never reached its place, so no pair is there.
                XCTAssertFalse(files.exists(record), label)
                // Every temporary place is cleaned: what is left is only what the disk keeps.
                XCTAssertTrue(Set(names(files.state)).isSubset(of: Set(kept.map(\.lastPathComponent))), "\(label): \(names(files.state))")
                // The same store twice, a new start, and all of them again once every read works:
                // nothing, or not readable right now while the terms file is left behind. Never the file.
                for round in 0..<2 {
                    let readings = [store.reading(), store.reading(), SnapshotStore(folder: folder, files: files).reading()]
                    for reading in readings {
                        XCTAssertEqual(reading, termsStay ? .notReadable : StoredReading.none, "\(label), round \(round)")
                    }
                    XCTAssertEqual(files.exists(active), termsStay, "\(label), round \(round)")
                    files.stepFault = nil
                    files.movesThatFail = []
                }
                if termsStay { leftBehind += 1 }
                XCTAssertFalse(files.exists(record), label)
                // A later good import counts, while the disk still removes none of those files.
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact), label)
                XCTAssertTrue(isNew(store.reading()), label)
                XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                XCTAssertTrue(isNew(nextStart(files)), label)
                runs += 1
            }
        }
        XCTAssertEqual(failures.count, 25)
        XCTAssertEqual(runs, 125)
        // In 16 of the 25 failures the terms file had arrived, and three of the five disks keep it.
        XCTAssertEqual(failures.filter { $0.1 }.count, 16)
        XCTAssertEqual(leftBehind, 48)
    }

    /// A stop before any change of a first import shows nothing at the next start, and no notice
    /// of a lost protection either. The pair is there only once the last change is made, and
    /// that change is the arrival of the record, sealed, at its place.
    func testTheRecordOfAFirstImportReachesItsPlaceLast() throws {
        let arriving = folder.appendingPathComponent("record.incoming")
        let files = DeskFiling()
        var stops: [DeskFiling.State] = []
        files.beforeChange = { stops.append($0) }
        let store = SnapshotStore(folder: folder, files: files)
        XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact))
        files.beforeChange = nil
        let whole = files.state
        XCTAssertEqual(names(whole), ["active", "record.json"])
        // The record is at its place from one stop on. Before it, a new start has nothing, and
        // says nothing of a lost protection.
        let arrived = try XCTUnwrap(stops.firstIndex { $0.files[record.path] != nil })
        XCTAssertGreaterThanOrEqual(arrived, 9)
        for (index, stop) in stops[..<arrived].enumerated() {
            let start = SnapshotStore(folder: folder, files: DeskFiling(stop))
            XCTAssertEqual(start.reading(), StoredReading.none, "stop \(index)")
            XCTAssertEqual(start.reading(), StoredReading.none, "stop \(index)")
        }
        // The change that brought it there is the last one that changes anything: the sealed
        // record leaves its temporary place for its own, and what follows only cleans up.
        let last = stops[arrived - 1]
        let sealed = try XCTUnwrap(last.files[arriving.path])
        XCTAssertTrue(sealed.protected && sealed.excluded)
        XCTAssertEqual(names(last), ["active", "record.incoming"])
        XCTAssertEqual(whole.files[record.path], sealed)
        XCTAssertEqual(whole.files[active.path], last.files[active.path])
        for (index, stop) in stops[arrived...].enumerated() {
            XCTAssertEqual(stop, whole, "after the arrival, stop \(index)")
        }
        XCTAssertTrue(isNew(SnapshotStore(folder: folder, files: DeskFiling(whole)).reading()))

        // An import over a pair keeps S91's steps: its record is written at its own place,
        // under the rollback folder, and the temporary place is never used.
        let over = seeded()
        var places: [[String]] = []
        over.beforeChange = { places.append(self.names($0)) }
        XCTAssertEqual(importSecond(over), .stored(exact))
        XCTAssertFalse(places.contains { $0.contains("record.incoming") })
        XCTAssertTrue(places.contains(["active", "record.json", "rollback", "rollback/active", "rollback/record.json"]))
    }

    func testANewFileWhoseProtectionIsNotExactDoesNotCount() {
        for step in [StorageStep.readTemporary, .readActive, .readRecord] {
            for fault in DeskFiling.SealFault.allCases {
                let label = "\(step.rawValue) \(fault)"
                let files = seeded()
                files.stepFault = (step, fault)
                XCTAssertEqual(importSecond(files), .failed, label)
                // The old pair stays, or comes back.
                XCTAssertTrue(isPrevious(SnapshotStore(folder: folder, files: files).reading()), label)
                XCTAssertEqual(names(files.state), ["active", "record.json"], label)

                let empty = DeskFiling()
                empty.stepFault = (step, fault)
                XCTAssertEqual(importSecond(empty), .failed, label)
                XCTAssertEqual(SnapshotStore(folder: folder, files: empty).reading(), StoredReading.none, label)
                XCTAssertEqual(names(empty.state), [], label)
            }
        }
    }

    func testThePhoneLocksAtEachReadOfAnImport() {
        let clean = seeded()
        let start = clean.reads
        let sealStart = clean.sealReads
        XCTAssertEqual(importSecond(clean), .stored(exact))
        let reads = clean.reads - start
        // Marks: the pair at the start, the new file, the two copies, the new file in place, the new record.
        XCTAssertEqual(clean.sealReads - sealStart, 7)
        // Bytes: the pair at the start, and both originals with both copies before the rollback folder is there.
        XCTAssertEqual(reads, 13)
        var runs = 0
        var counted: [String] = []
        for read in 0..<reads {
            for length in [1, 2, 4, Int.max] {
                let label = "locked at read \(read + 1) for \(length == Int.max ? "the rest" : String(length))"
                let files = seeded()
                let before = files.state
                let writes = files.writes
                files.lock(atRead: read + 1, for: length)
                let store = SnapshotStore(folder: folder, files: files)
                let outcome = store.importFile(bytes: second, name: "two.yaml", importedAt: "t2")
                XCTAssertFalse(files.lockedReads.isEmpty, label)
                // S91 lets an import go on after the opening could not read the bytes of a sealed pair.
                // So a lock that fails nothing but such reads, before the import's first write, is over
                // in time, and the import counts. Any other lock fails it. This is read from the reads
                // that the lock failed, and not from what the import answered.
                let overInTime = files.lockedReads.allSatisfy { $0.bytes && $0.writes == writes }
                if overInTime {
                    XCTAssertEqual(outcome, .stored(exact), label)
                    XCTAssertTrue(isNew(store.reading()), label)
                    XCTAssertTrue(isNew(nextStart(files)), label)
                    XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                    counted.append(label)
                } else {
                    XCTAssertEqual(outcome, .failed, label)
                    let during = store.reading()
                    XCTAssertNotEqual(during, StoredReading.none, label)
                    XCTAssertNotEqual(during, .removed, label)
                    if length == Int.max { XCTAssertEqual(during, .notReadable, label) }
                    // After the next start that can read the files, the old pair is back whole.
                    XCTAssertTrue(isPrevious(nextStart(files)), label)
                    XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                    XCTAssertEqual(files.state.files[active.path], before.files[active.path], label)
                    XCTAssertEqual(files.state.files[record.path], before.files[record.path], label)
                }
                runs += 1
            }
        }
        XCTAssertEqual(runs, 52)
        // The opening reads the bytes of the terms file and then of its record, as reads 3 and 4.
        XCTAssertEqual(counted, ["locked at read 3 for 1", "locked at read 4 for 1"])
    }

    func testThePhoneLocksAtEachReadOfAnInterruptedImportsRecovery() {
        var runs = 0
        var readsByStop: [Int] = []
        for (index, stop) in interrupted().enumerated() {
            let clean = DeskFiling(stop)
            XCTAssertTrue(isPrevious(SnapshotStore(folder: folder, files: clean).reading()))
            XCTAssertEqual(clean.sealReads, 4, "stop \(index)")
            let reads = clean.reads
            readsByStop.append(reads)
            for read in 0..<reads {
                for length in [1, 2, 4, Int.max] {
                    let label = "stop \(index), locked at read \(read + 1) for \(length == Int.max ? "the rest" : String(length))"
                    let files = DeskFiling(stop)
                    files.lock(atRead: read + 1, for: length)
                    let store = SnapshotStore(folder: folder, files: files)
                    let during = store.reading()
                    XCTAssertFalse(files.lockedReads.isEmpty, label)
                    XCTAssertEqual(during, .notReadable, label)
                    if length == Int.max { XCTAssertEqual(store.reading(), .notReadable, label) }
                    XCTAssertTrue(isPrevious(nextStart(files)), label)
                    XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                    runs += 1
                }
            }
        }
        // Four reads of marks at each stop, two reads of bytes for the pair, and four more of bytes
        // where the new file has not replaced the old one yet and the originals are compared with their copies.
        XCTAssertEqual(readsByStop, [10, 6, 6, 6, 6, 6, 6])
        XCTAssertEqual(runs, 184)
    }

    func testALockAfterAnImportThatCountedKeepsTheNewPair() {
        let files = seeded()
        var stops: [DeskFiling.State] = []
        files.beforeChange = { stops.append($0) }
        XCTAssertEqual(importSecond(files), .stored(exact))
        let retired = folder.appendingPathComponent("retired", isDirectory: true)
        // From the move that retires the rollback folder on, the import counts: the stops before
        // each of the four removals that clean up after it, and the end.
        let counted = stops.filter { $0.folders.contains(retired.path) } + [files.state]
        XCTAssertEqual(counted.count, 5)
        var runs = 0
        for (index, stop) in counted.enumerated() {
            XCTAssertTrue(isNew(SnapshotStore(folder: folder, files: DeskFiling(stop)).reading()), "stop \(index)")
            // The marks of the two files, then their bytes.
            for read in 0..<4 {
                for length in [1, 2, 4, Int.max] {
                    let label = "stop \(index), locked at read \(read + 1) for \(length == Int.max ? "the rest" : String(length))"
                    let locked = DeskFiling(stop)
                    locked.lock(atRead: read + 1, for: length)
                    let store = SnapshotStore(folder: folder, files: locked)
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    XCTAssertEqual(locked.state.files[active.path], stop.files[active.path], label)
                    XCTAssertEqual(locked.state.files[record.path], stop.files[record.path], label)
                    XCTAssertTrue(isNew(nextStart(locked)), label)
                    XCTAssertEqual(names(locked.state), ["active", "record.json"], label)
                    runs += 1
                }
            }
        }
        XCTAssertEqual(runs, 80)
    }

    func testWhileTheRollbackFolderIsThereTheStateIsNotNoneAndAnImportIsRefused() {
        for name in ["active", "record.json"] {
            let files = seeded()
            files.failStep = .protectActive
            files.movesThatFail = [rollback.appendingPathComponent(name).path]
            let store = SnapshotStore(folder: folder, files: files)
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, name)
            XCTAssertTrue(files.exists(rollback), name)
            XCTAssertEqual(store.reading(), .notReadable, name)
            let held = files.state
            let writes = files.writes
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, name)
            XCTAssertEqual(files.writes, writes, name)
            XCTAssertEqual(files.state, held, name)
            XCTAssertTrue(isPrevious(nextStart(files)), name)
            XCTAssertFalse(files.exists(rollback), name)
        }
    }

    func testOnlyOneOfTheTwoFilesIsNoPairAndGoesAsBefore() {
        for url in [active, record] {
            let files = seeded()
            files.state.files[url.path] = nil
            XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), StoredReading.none, url.lastPathComponent)
            XCTAssertEqual(names(files.state), [], url.lastPathComponent)
        }
    }

    func testABrokenRecordAndBytesThatCannotBeReadKeepThePair() {
        let files = seeded()
        let before = files.state
        files.state.files[record.path]?.data = Data("{".utf8)
        let broken = files.state
        XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .brokenRecord)
        XCTAssertEqual(files.state, broken)
        files.state = before
        // The marks read as exact and the bytes do not come: the phone locked after the marks were read.
        files.bytesLocked = true
        XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable)
        XCTAssertEqual(files.state, before)
        XCTAssertTrue(isPrevious(nextStart(files)))
    }

    func testAGoodImportAfterALostProtectionClearsTheNotice() {
        let files = seeded()
        files.sealFaults[active.path] = .unprotected
        let store = SnapshotStore(folder: folder, files: files)
        XCTAssertEqual(store.reading(), .removed)
        files.unlock()
        XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact))
        XCTAssertTrue(isNew(store.reading()))
        files.state.files = [:]
        XCTAssertEqual(store.reading(), StoredReading.none)
    }

    /// The states in which the rollback folder is there: each stop of an import over a pair,
    /// where both copies are still in the folder, and the end of a rollback, where both files
    /// are back in place and the folder is empty.
    private func withRollbackFolder() -> [(String, DeskFiling.State)] {
        var states = interrupted().enumerated().map { ("copies in the folder, stop \($0.offset)", $0.element) }
        var back = seeded().state
        back.folders.insert(rollback.path)
        states.append(("both back in place", back))
        return states
    }

    /// A wrong pair in the rollback folder's path, of which the disk removes one file and not
    /// the other: the state is not readable right now while a file is left, and the read at
    /// which the last file goes says removed, as on the normal path. So does every later read
    /// on the same store, until an import counts.
    func testAWrongPairBehindTheRollbackFolderThatGoesInTwoReadsKeepsItsNotice() {
        var runs = 0
        for (name, state) in withRollbackFolder() {
            for url in [active, record] {
                for fault in wrong {
                    for kept in [active, record] {
                        let label = "\(name), \(url.lastPathComponent) reads \(fault), \(kept.lastPathComponent) stays"
                        let files = DeskFiling(state)
                        files.sealFaults[url.path] = fault
                        files.removesThatFail = [kept.path]
                        let store = SnapshotStore(folder: folder, files: files)
                        XCTAssertEqual(store.reading(), .notReadable, label)
                        XCTAssertTrue(files.exists(kept), label)
                        XCTAssertTrue(files.exists(rollback), label)
                        XCTAssertNil(store.activeTerms(), label)
                        // The same store again, and a new start on the same disk: a file is left, so not readable right now.
                        let left = files.state
                        XCTAssertEqual(store.reading(), .notReadable, label)
                        XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
                        XCTAssertEqual(files.state, left, label)
                        // No import counts while the folder is there, and none changes a file.
                        XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, label)
                        XCTAssertEqual(files.state, left, label)
                        // The disk removes files again: the rest goes, and keel says that it removed the pair.
                        files.removesThatFail = []
                        XCTAssertEqual(store.reading(), .removed, label)
                        XCTAssertEqual(names(files.state), [], label)
                        XCTAssertEqual(store.reading(), .removed, label)
                        XCTAssertNil(store.activeTerms(), label)
                        XCTAssertEqual(store.reading(), .removed, label)
                        // A new start has nothing to say, as before.
                        XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), StoredReading.none, label)
                        // An import that counts clears the notice, on this store too.
                        files.unlock()
                        XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact), label)
                        XCTAssertTrue(isNew(store.reading()), label)
                        files.state.files = [:]
                        XCTAssertEqual(store.reading(), StoredReading.none, label)
                        runs += 1
                    }
                }
            }
        }
        XCTAssertEqual(runs, 8 * 2 * 2 * 2)
    }

    /// The same, when the last file goes at a new start: that store never saw the wrong mark of
    /// a pair, only one file that is no pair, and has nothing to say, as before.
    func testANewStartThatFindsOneFileBehindAnEmptyRollbackFolderSaysNothing() {
        for url in [active, record] {
            for fault in wrong {
                for kept in [active, record] {
                    let label = "\(url.lastPathComponent) reads \(fault), \(kept.lastPathComponent) stays"
                    var state = seeded().state
                    state.folders.insert(rollback.path)
                    let files = DeskFiling(state)
                    files.sealFaults[url.path] = fault
                    files.removesThatFail = [kept.path]
                    XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable, label)
                    XCTAssertEqual(names(files.state), [kept.lastPathComponent, "rollback"], label)
                    files.removesThatFail = []
                    XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), StoredReading.none, label)
                    XCTAssertEqual(names(files.state), [], label)
                }
            }
        }
    }

    /// A pair that read as wrong and reads exact again was not removed, and carries no notice:
    /// not then, and not when its files are gone later by another hand. In the rollback
    /// folder's path the copies bring back the file that went. In the normal path the disk
    /// removed neither file.
    func testAPairThatReadsExactAgainCarriesNoNotice() {
        for url in [active, record] {
            for fault in wrong {
                // The rollback folder's path: the record goes, the terms file stays, and the copies are in the folder.
                for (name, state) in withRollbackFolder().dropLast() {
                    let label = "\(name), \(url.lastPathComponent) reads \(fault)"
                    let files = DeskFiling(state)
                    files.sealFaults[url.path] = fault
                    files.removesThatFail = [active.path]
                    let store = SnapshotStore(folder: folder, files: files)
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    // The mark reads exact again, and the folder cannot be retired yet.
                    files.sealFaults = [:]
                    files.removesThatFail = []
                    files.movesThatFail = [rollback.path]
                    XCTAssertEqual(store.reading(), .notReadable, label)
                    XCTAssertEqual(files.state.files[active.path]?.data, first, label)
                    XCTAssertTrue(files.exists(record) && files.exists(rollback), label)
                    // Both files go by another hand before the folder does: keel removed neither.
                    let pair = files.state
                    files.state.files = [:]
                    files.movesThatFail = []
                    XCTAssertEqual(store.reading(), StoredReading.none, label)
                    XCTAssertEqual(names(files.state), [], label)
                    // With the files left alone, the same store shows the old pair, and says nothing after it either.
                    files.state = pair
                    XCTAssertTrue(isPrevious(store.reading()), label)
                    XCTAssertEqual(names(files.state), ["active", "record.json"], label)
                    files.state.files = [:]
                    XCTAssertEqual(store.reading(), StoredReading.none, label)
                }
                // The normal path: the disk removes neither file, and then the mark reads exact again.
                let label = "normal path, \(url.lastPathComponent) reads \(fault)"
                let files = seeded()
                files.sealFaults[url.path] = fault
                files.removesThatFail = [active.path, record.path]
                let store = SnapshotStore(folder: folder, files: files)
                XCTAssertEqual(store.reading(), .notReadable, label)
                files.sealFaults = [:]
                files.removesThatFail = []
                XCTAssertTrue(isPrevious(store.reading()), label)
                files.state.files = [:]
                XCTAssertEqual(store.reading(), StoredReading.none, label)
            }
        }
    }

    /// A first import over a single terms file that the disk will neither remove nor replace
    /// fails, and nothing of the new file stays. The state is not readable right now, on the
    /// same store and after a new start. Once the disk changes the file again, it goes at the
    /// next read, and a good import counts.
    func testAFirstImportOverAFileThatCanNeitherGoNorBeReplacedFails() {
        let files = DeskFiling()
        files.state.files[active.path] = DeskFiling.File(data: Data("left behind".utf8), protected: true, excluded: true)
        files.unchangeable = [active.path]
        let orphan = files.state
        let store = SnapshotStore(folder: folder, files: files)
        XCTAssertEqual(store.reading(), .notReadable)
        XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .failed)
        XCTAssertEqual(files.state, orphan)
        XCTAssertEqual(store.reading(), .notReadable)
        XCTAssertNil(store.activeTerms())
        XCTAssertEqual(SnapshotStore(folder: folder, files: files).reading(), .notReadable)
        // A second try fails in the same way.
        XCTAssertEqual(SnapshotStore(folder: folder, files: files).importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .failed)
        XCTAssertEqual(files.state, orphan)
        // On a disk that only refuses to remove the file, the import replaces it and counts.
        let removing = DeskFiling(orphan)
        removing.removesThatFail = [active.path]
        XCTAssertEqual(SnapshotStore(folder: folder, files: removing).importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
        // The disk changes the file again: it is no pair and goes, and a good import counts.
        files.unchangeable = []
        XCTAssertEqual(store.reading(), StoredReading.none)
        XCTAssertEqual(names(files.state), [])
        XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
        XCTAssertTrue(isPrevious(store.reading()))
        XCTAssertTrue(isPrevious(SnapshotStore(folder: folder, files: files).reading()))
    }

    /// An import over a pair of which the disk will not change one file fails, and the old pair
    /// stays, byte for byte and mark for mark. Where the terms file is the one, its replacement
    /// is refused before anything changed, and keel shows the old pair as before. Where the
    /// record is the one, the new terms file was already in place: the old one comes back, the
    /// way back cannot be finished while the disk refuses, and the state is not readable right
    /// now until it can. The copy of an unchangeable file is unchangeable too, so what the
    /// failed import leaves beside the pair stays until the disk removes it.
    func testAnImportOverAPairWhoseReplacementIsRefusedFailsAndThePairStays() {
        for url in [active, record] {
            let label = url.lastPathComponent
            let files = seeded()
            let pair = files.state
            files.unchangeable = [url.path]
            let store = SnapshotStore(folder: folder, files: files)
            XCTAssertTrue(isPrevious(store.reading()), label)
            XCTAssertEqual(importSecond(files), .failed, label)
            XCTAssertEqual(files.state.files[active.path], pair.files[active.path], label)
            XCTAssertEqual(files.state.files[record.path], pair.files[record.path], label)
            for reader in [store, SnapshotStore(folder: folder, files: files)] {
                if url == active {
                    XCTAssertTrue(isPrevious(reader.reading()), label)
                    XCTAssertFalse(files.exists(rollback), label)
                } else {
                    XCTAssertEqual(reader.reading(), .notReadable, label)
                    XCTAssertTrue(files.exists(rollback), label)
                }
                XCTAssertEqual(files.state.files[active.path], pair.files[active.path], label)
                XCTAssertEqual(files.state.files[record.path], pair.files[record.path], label)
            }
            // A second try fails too, and the pair stays.
            XCTAssertEqual(importSecond(files), .failed, label)
            XCTAssertEqual(files.state.files[active.path], pair.files[active.path], label)
            XCTAssertEqual(files.state.files[record.path], pair.files[record.path], label)
            XCTAssertNotEqual(store.reading(), StoredReading.none, label)
            XCTAssertNotEqual(store.reading(), .removed, label)
            // The disk changes files again: what the failed imports left goes, and keel shows the old pair.
            files.unlock()
            XCTAssertTrue(isPrevious(store.reading()), label)
            XCTAssertEqual(files.state, pair, label)
            XCTAssertEqual(importSecond(files), .stored(exact), label)
            XCTAssertTrue(isNew(store.reading()), label)
            XCTAssertEqual(names(files.state), ["active", "record.json"], label)
        }
    }
}
