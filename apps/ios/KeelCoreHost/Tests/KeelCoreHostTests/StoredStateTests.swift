import XCTest
import KeelCoreHost

/// A disk double for the three results of reading a protection mark. A seal read can be made
/// wrong or unreadable for one path, for one step of an import, or for a run of reads, which is
/// what a phone that locks does. A lock can begin at a read of marks or at a read of bytes, and
/// it fails every read of either kind while it lasts. A copy goes through while the bytes cannot
/// be read, as on a disk that clones a file without reading it, so the store cannot lean on a
/// copy to notice a lock. Its whole state is one value, so a test can keep it and compare.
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

    func write(_ data: Data, to url: URL, step: StorageStep?) throws {
        try gate(step)
        beforeChange?(state)
        writes += 1
        state.files[url.path] = File(data: data)
    }

    func protect(_ url: URL, step: StorageStep) throws {
        try gate(step)
        beforeChange?(state)
        guard state.files[url.path] != nil else { throw Fault.missing }
        state.files[url.path]?.protected = true
    }

    func exclude(_ url: URL, step: StorageStep) throws {
        try gate(step)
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
        if copiesThatDiffer.contains(destination.path) { state.files[destination.path]?.data = Data(file.data.reversed()) + Data("?".utf8) }
    }

    func move(_ source: URL, to destination: URL) throws {
        if movesThatFail.contains(source.path) { throw Fault.injected }
        beforeChange?(state)
        guard !exists(destination) else { throw Fault.exists }
        if state.folders.remove(source.path) != nil {
            state.folders.insert(destination.path)
            for key in state.files.keys.filter({ $0.hasPrefix(source.path + "/") }) {
                state.files[destination.path + key.dropFirst(source.path.count)] = state.files.removeValue(forKey: key)
            }
        } else {
            guard let file = state.files.removeValue(forKey: source.path) else { throw Fault.missing }
            state.files[destination.path] = file
        }
    }

    func remove(_ url: URL) throws {
        if removesThatFail.contains(url.path) { throw Fault.injected }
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
        // From the move that retires the rollback folder on, the import counts.
        let counted = stops.filter { $0.folders.contains(retired.path) } + [files.state]
        XCTAssertEqual(counted.count, 4)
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
        XCTAssertEqual(runs, 64)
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
}
