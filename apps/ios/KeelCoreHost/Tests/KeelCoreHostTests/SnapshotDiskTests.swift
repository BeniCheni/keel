import XCTest
import KeelCoreHost

private final class ObservedFiling: SnapshotFiling {
    let disk = FoundationFiling()
    var before: ((StorageStep) throws -> Void)?
    var after: (() throws -> Void)?
    var onSeal: ((URL, StorageStep?) throws -> Void)?
    var onWrite: ((URL) -> Void)?
    var onCopy: ((URL) throws -> Void)?

    private func perform(_ step: StorageStep?, _ operation: () throws -> Void) throws {
        if let step { try before?(step) }
        try operation()
        try after?()
    }

    func write(_ data: Data, to url: URL, step: StorageStep?) throws {
        try perform(step) {
            onWrite?(url)
            try disk.write(data, to: url, step: step)
        }
    }

    func protect(_ url: URL, step: StorageStep) throws {
        try perform(step) { try disk.protect(url, step: step) }
    }

    func exclude(_ url: URL, step: StorageStep) throws {
        try perform(step) { try disk.exclude(url, step: step) }
    }

    func readSeal(_ url: URL, step: StorageStep?) throws -> FileSeal {
        try onSeal?(url, step)
        if let step { try before?(step) }
        let seal = try disk.readSeal(url, step: step)
        try after?()
        return seal
    }

    func replace(temporary: URL, active: URL, step: StorageStep) throws {
        try perform(step) { try disk.replace(temporary: temporary, active: active, step: step) }
    }

    func createDirectory(_ url: URL) throws {
        try perform(nil) { try disk.createDirectory(url) }
    }

    func copy(_ source: URL, to destination: URL) throws {
        try perform(nil) {
            try disk.copy(source, to: destination)
            try onCopy?(destination)
        }
    }

    func move(_ source: URL, to destination: URL) throws {
        try perform(nil) { try disk.move(source, to: destination) }
    }

    func remove(_ url: URL) throws {
        try perform(nil) { try disk.remove(url) }
    }

    func read(_ url: URL) throws -> Data { try disk.read(url) }
    func exists(_ url: URL) -> Bool { disk.exists(url) }
}

final class SnapshotDiskTests: XCTestCase {
    private let exact = FileSeal(protection: "complete", excludedFromBackup: true)
    private let first = Data("first".utf8)
    private let second = Data("second".utf8)

    override func setUpWithError() throws {
        try super.setUpWithError()
        try withFolder { folder in
            // Probe Foundation directly so a regression in FoundationFiling still fails.
            let scratch = folder.appendingPathComponent("protection-probe")
            try Data("probe".utf8).write(to: scratch)
            try (scratch as NSURL).setResourceValue(URLFileProtection.complete, forKey: .fileProtectionKey)
            let fresh = URL(fileURLWithPath: scratch.path)
            let protection = try fresh.resourceValues(forKeys: [.fileProtectionKey]).fileProtection
            guard protection == .complete else {
                let host = ProcessInfo.processInfo.operatingSystemVersionString
                let actual = protection?.rawValue ?? "missing"
                throw XCTSkip("macOS \(host) read \(actual) after requesting .complete on a scratch file.")
            }
        }
    }

    private func withFolder(_ body: (URL) throws -> Void) throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("keel-store-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
        defer { try? FileManager.default.removeItem(at: folder) }
        try body(folder)
    }

    private func files(in folder: URL) -> [URL] {
        ["active", "record.json"].map { folder.appendingPathComponent($0) }
    }

    private func inode(_ url: URL) throws -> NSNumber {
        try XCTUnwrap(FileManager.default.attributesOfItem(atPath: url.path)[.systemFileNumber] as? NSNumber)
    }

    private func verifyPrevious(_ terms: StoredTerms?, _ label: String) {
        XCTAssertEqual(terms?.bytes, first, label)
        XCTAssertEqual(terms?.name, "one.yaml", label)
        XCTAssertEqual(terms?.importedAt, "t1", label)
    }

    func testFailedImportPreservesBothSealsAndLeavesUntouchedFilesInPlace() throws {
        for failure in StorageStep.allCases {
            try withFolder { folder in
                let filing = ObservedFiling()
                let store = SnapshotStore(folder: folder, files: filing)
                XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
                let urls = files(in: folder)
                let before = try urls.map(inode)
                var failed = false
                var writesAfterFailure = 0
                var savedInodes: [String: NSNumber] = [:]
                filing.onWrite = { _ in
                    if failed { writesAfterFailure += 1 }
                }
                filing.onCopy = { saved in
                    savedInodes[saved.lastPathComponent] = try self.inode(saved)
                }
                filing.before = { step in
                    if step == failure && !failed {
                        failed = true
                        throw MemoryError.injected
                    }
                }

                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed, failure.rawValue)
                XCTAssertTrue(failed, failure.rawValue)
                XCTAssertEqual(writesAfterFailure, 0, failure.rawValue)
                for (index, url) in urls.enumerated() {
                    let fresh = URL(fileURLWithPath: url.path)
                    XCTAssertEqual(try filing.disk.readSeal(fresh, step: .readActive), exact, failure.rawValue)
                    switch failure {
                    case .writeTemporary, .protectTemporary, .excludeTemporary, .readTemporary, .replaceActive:
                        XCTAssertEqual(try inode(fresh), before[index], failure.rawValue)
                    default:
                        XCTAssertEqual(try inode(fresh), savedInodes[fresh.lastPathComponent], failure.rawValue)
                    }
                }
                verifyPrevious(SnapshotStore(folder: folder, files: filing.disk).activeTerms(), failure.rawValue)
                XCTAssertEqual(FileManager.default.enumerator(atPath: folder.path)?.allObjects.compactMap { $0 as? String }.sorted(), ["active", "record.json"])
            }
        }
    }

    func testFailedReadBackRemovesBothFiles() throws {
        for damagedIndex in [0, 1] {
            try withFolder { folder in
                let filing = ObservedFiling()
                let store = SnapshotStore(folder: folder, files: filing)
                XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
                let urls = files(in: folder)
                var failed = false
                var readAfterFailure: Set<String> = []
                filing.before = { step in
                    if step == .writeTemporary && !failed {
                        // Atomic replacement drops the backup flag on the stored inode.
                        let url = urls[damagedIndex]
                        try filing.disk.write(filing.disk.read(url), to: url, step: nil)
                        failed = true
                        throw MemoryError.injected
                    }
                }
                filing.onSeal = { url, _ in
                    if failed { readAfterFailure.insert(url.path) }
                }
                XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed)
                XCTAssertEqual(readAfterFailure, Set(urls.map(\.path)))
                XCTAssertTrue(urls.allSatisfy { !filing.disk.exists($0) })
                XCTAssertNil(SnapshotStore(folder: folder, files: filing.disk).activeTerms())
            }
        }
    }

    func testAThrownSealReadChecksBothFilesAndRendersNoFileWithTheStoreError() throws {
        try withFolder { folder in
            let filing = ObservedFiling()
            let store = SnapshotStore(folder: folder, files: filing)
            XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
            let urls = files(in: folder)
            var failed = false
            var readBack: Set<String> = []
            filing.before = { step in
                if step == .writeTemporary {
                    failed = true
                    throw MemoryError.injected
                }
            }
            filing.onSeal = { url, _ in
                guard failed else { return }
                readBack.insert(url.path)
                if url.path == urls[0].path { throw MemoryError.injected }
            }
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed)
            XCTAssertEqual(readBack, Set(urls.map(\.path)))
            // S92: a protection that cannot be read removes nothing, and the state is not
            // readable right now.
            XCTAssertEqual(store.reading(), .notReadable)
            XCTAssertNil(store.activeTerms())
            XCTAssertTrue(urls.allSatisfy { filing.disk.exists($0) })
            let state = FileState.from(reading: store.reading()) { _, _ in throw MemoryError.injected }
            XCTAssertEqual(state, .notReadable(coreFailed: false))
            let copy = Copy.screen
            let rows = ListPage.rows(state: state, failure: .store, copy: copy, stored: Copy.stored, words: Copy.next)
            XCTAssertFalse(rows.contains { $0.text == copy.noFile })
            XCTAssertTrue(rows.contains { $0.text == Copy.stored.notReadable })
            XCTAssertTrue(rows.contains { $0.text == copy.failureStore })
            // The old file is back at the next start that can read it.
            verifyPrevious(SnapshotStore(folder: folder, files: filing.disk).activeTerms(), "the next start")
        }
    }

    func testSealReadIgnoresAURLValueCachedBeforeAtomicReplacement() throws {
        try withFolder { folder in
            let filing = FoundationFiling()
            let url = folder.appendingPathComponent("example")
            try filing.write(first, to: url, step: nil)
            try filing.protect(url, step: .protectActive)
            try filing.exclude(url, step: .excludeActive)
            XCTAssertEqual(try filing.readSeal(url, step: .readActive), exact)
            // Keep the resource values cached on the URL used by the next read.
            XCTAssertEqual(try url.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
            try filing.write(second, to: url, step: nil)
            XCTAssertFalse(try filing.readSeal(URL(fileURLWithPath: url.path), step: .readActive).excludedFromBackup)
            XCTAssertFalse(try filing.readSeal(url, step: .readActive).excludedFromBackup)
        }
    }

    func testRelaunchAfterEachStorageStepShowsAWholeImportOrNothing() throws {
        try withFolder { work in
            let live = work.appendingPathComponent("live", isDirectory: true)
            let manager = FileManager.default
            try manager.createDirectory(at: live, withIntermediateDirectories: false)
            let filing = ObservedFiling()
            let store = SnapshotStore(folder: live, files: filing)
            XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
            var checkpoints: [URL] = []
            // Keep a real filesystem image after each operation, with attributes preserved.
            let checkpoint = {
                let image = work.appendingPathComponent("checkpoint-\(checkpoints.count)", isDirectory: true)
                try manager.copyItem(at: live, to: image)
                checkpoints.append(image)
            }
            filing.after = checkpoint
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact))
            XCTAssertGreaterThanOrEqual(checkpoints.count, StorageStep.allCases.count)

            for image in checkpoints {
                let label = image.lastPathComponent
                let reopened = SnapshotStore(folder: image, files: FoundationFiling())
                guard let terms = reopened.activeTerms() else {
                    XCTAssertTrue(files(in: image).allSatisfy { !filing.disk.exists($0) }, label)
                    continue
                }
                if terms.bytes == first {
                    verifyPrevious(terms, label)
                } else {
                    XCTAssertEqual(terms.bytes, second, label)
                    XCTAssertEqual(terms.name, "two.yaml", label)
                    XCTAssertEqual(terms.importedAt, "t2", label)
                }
                for url in files(in: image) {
                    XCTAssertEqual(try filing.disk.readSeal(URL(fileURLWithPath: url.path), step: .readActive), exact, label)
                }
            }
        }
    }

    /// Marks a file of the real disk as one that the disk will not change, as `chflags uchg` does.
    private func refuse(_ url: URL) throws {
        var target = URL(fileURLWithPath: url.path)
        var values = URLResourceValues()
        values.isUserImmutable = true
        try target.setResourceValues(values)
    }

    /// Takes that mark from everything under a folder, so that the folder can go.
    private func allow(under folder: URL) {
        let found = FileManager.default.enumerator(atPath: folder.path)?.allObjects.compactMap { $0 as? String } ?? []
        for name in found {
            var target = folder.appendingPathComponent(name)
            var values = URLResourceValues()
            values.isUserImmutable = false
            try? target.setResourceValues(values)
        }
    }

    private func names(in folder: URL) -> [String] {
        (FileManager.default.enumerator(atPath: folder.path)?.allObjects.compactMap { $0 as? String } ?? []).sorted()
    }

    /// What a disk does at each step of a filing with a file that it will not change.
    private static let refusedSteps: [String: Bool] = [
        "write over it": true,
        "protect it": true,
        "exclude it": true,
        "read its marks": false,
        "read its bytes": false,
        "replace it": true,
        "replace another file with it": true,
        "remove it": true,
        "move it": true,
        "copy it": false,
        "remove its copy": true,
        "move the folder that holds it": false,
        "remove it where its folder went": true,
        "remove the folder that holds it": true,
    ]

    /// Runs each step on a marked file, in a folder of its own, and says which of them the disk
    /// refused. After a step that the disk refused the file is there with its bytes, and for a
    /// file that the disk will not change (`unchanged`) after every step.
    private func refusals(_ files: SnapshotFiling, root: URL, unchanged: Bool = true, refuse: (URL) throws -> Void) throws -> [String: Bool] {
        var result: [String: Bool] = [:]
        let kept = Data("kept".utf8)
        func step(_ name: String, _ run: (_ folder: URL, _ file: URL, _ other: URL) throws -> Void) throws {
            let folder = root.appendingPathComponent("step-\(result.count)", isDirectory: true)
            let moved = root.appendingPathComponent("moved-\(result.count)", isDirectory: true)
            try files.createDirectory(folder)
            let file = folder.appendingPathComponent("file")
            let other = folder.appendingPathComponent("other")
            try files.write(kept, to: file, step: nil)
            try files.write(Data("other".utf8), to: other, step: nil)
            try refuse(file)
            do {
                try run(folder, file, other)
                result[name] = false
            } catch {
                result[name] = true
            }
            guard unchanged || result[name] == true else { return }
            // Where the step moved the folder, the file is in it.
            let place = files.exists(moved) ? moved.appendingPathComponent("file") : file
            XCTAssertTrue(files.exists(place), name)
            XCTAssertEqual(try files.read(place), kept, name)
        }
        try step("write over it") { _, file, _ in try files.write(Data("new".utf8), to: file, step: .writeRecord) }
        try step("protect it") { _, file, _ in try files.protect(file, step: .protectActive) }
        try step("exclude it") { _, file, _ in try files.exclude(file, step: .excludeActive) }
        try step("read its marks") { _, file, _ in _ = try files.readSeal(file, step: nil) }
        try step("read its bytes") { _, file, _ in _ = try files.read(file) }
        try step("replace it") { _, file, other in try files.replace(temporary: other, active: file, step: .replaceActive) }
        try step("replace another file with it") { _, file, other in try files.replace(temporary: file, active: other, step: .replaceActive) }
        try step("remove it") { _, file, _ in try files.remove(file) }
        try step("move it") { folder, file, _ in try files.move(file, to: folder.appendingPathComponent("elsewhere")) }
        try step("copy it") { folder, file, _ in try files.copy(file, to: folder.appendingPathComponent("copy")) }
        try step("remove its copy") { folder, file, _ in
            let copy = folder.appendingPathComponent("copy")
            try files.copy(file, to: copy)
            defer { if unchanged { XCTAssertEqual(try? files.read(copy), kept) } }
            try files.remove(copy)
        }
        try step("move the folder that holds it") { folder, _, _ in try files.move(folder, to: root.appendingPathComponent("moved-\(result.count)")) }
        try step("remove it where its folder went") { folder, _, _ in
            let moved = root.appendingPathComponent("moved-\(result.count)")
            try files.move(folder, to: moved)
            try files.remove(moved.appendingPathComponent("file"))
        }
        try step("remove the folder that holds it") { folder, _, _ in try files.remove(folder) }
        return result
    }

    /// The fake disk of `StoredStateTests` and the real one refuse the same steps for a file
    /// that the disk will not change. The real file carries the mark that `chflags uchg` sets.
    func testTheFakeDiskRefusesWhatARealDiskRefusesForAFileThatItWillNotChange() throws {
        XCTAssertEqual(SnapshotDiskTests.refusedSteps.count, 14)
        try withFolder { folder in
            defer { allow(under: folder) }
            let real = try refusals(FoundationFiling(), root: folder, refuse: refuse)
            XCTAssertEqual(real, SnapshotDiskTests.refusedSteps)
        }
        let fake = DeskFiling()
        let made = try refusals(fake, root: URL(fileURLWithPath: "/synthetic/steps", isDirectory: true)) { fake.unchangeable.insert($0.path) }
        XCTAssertEqual(made, SnapshotDiskTests.refusedSteps)
        // A fake disk that only refuses to remove a file, as round 1's tests use it, lets the other steps through.
        let removing = DeskFiling()
        let only = try refusals(removing, root: URL(fileURLWithPath: "/synthetic/steps", isDirectory: true), unchanged: false) { removing.removesThatFail.insert($0.path) }
        XCTAssertEqual(only.filter { $0.value }.map(\.key), ["remove it"])
    }

    /// A first import over a single terms file that a real disk will neither remove nor
    /// replace: the import fails and leaves nothing of the new file, the state is not readable
    /// right now, on the same store and after a new start, and once the disk changes the file
    /// again a good import counts.
    func testOnARealDiskAFirstImportOverAFileThatCanNeitherGoNorBeReplacedFails() throws {
        try withFolder { folder in
            defer { allow(under: folder) }
            let filing = FoundationFiling()
            let active = SnapshotStore.termsFile(in: folder)
            let left = Data("left behind".utf8)
            try filing.write(left, to: active, step: nil)
            try refuse(active)
            let store = SnapshotStore(folder: folder, files: filing)
            XCTAssertEqual(store.reading(), .notReadable)
            XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .failed)
            XCTAssertEqual(names(in: folder), ["active"])
            XCTAssertEqual(try filing.read(active), left)
            XCTAssertEqual(store.reading(), .notReadable)
            XCTAssertNil(store.activeTerms())
            XCTAssertEqual(SnapshotStore(folder: folder, files: filing).reading(), .notReadable)
            XCTAssertEqual(SnapshotStore(folder: folder, files: filing).importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .failed)
            XCTAssertEqual(names(in: folder), ["active"])
            XCTAssertEqual(try filing.read(active), left)
            // The disk changes the file again: it is no pair and goes, and a good import counts.
            allow(under: folder)
            XCTAssertEqual(store.reading(), StoredReading.none)
            XCTAssertEqual(names(in: folder), [])
            XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
            verifyPrevious(store.activeTerms(), "after the disk allows it")
            verifyPrevious(SnapshotStore(folder: folder, files: filing).activeTerms(), "after a new start")
        }
    }

    /// An import over a pair whose terms file a real disk will not replace: the import fails,
    /// and the old pair stays, byte for byte, in the same two files with the same marks. keel
    /// shows it as before. The copy that the failed import made is unchangeable too, so it
    /// stays beside the pair until the disk removes it, and a second try fails as well.
    func testOnARealDiskAnImportOverAPairWhoseReplacementIsRefusedFailsAndThePairStays() throws {
        try withFolder { folder in
            defer { allow(under: folder) }
            let filing = FoundationFiling()
            let store = SnapshotStore(folder: folder, files: filing)
            XCTAssertEqual(store.importFile(bytes: first, name: "one.yaml", importedAt: "t1"), .stored(exact))
            let urls = files(in: folder)
            let bytes = try urls.map { try filing.read($0) }
            let inodes = try urls.map(inode)
            try refuse(urls[0])
            func same(_ label: String) throws {
                XCTAssertEqual(try urls.map { try filing.read($0) }, bytes, label)
                XCTAssertEqual(try urls.map(inode), inodes, label)
                for url in urls { XCTAssertEqual(try filing.readSeal(url, step: .readActive), exact, label) }
            }
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed)
            try same("after the import")
            verifyPrevious(store.activeTerms(), "same store")
            verifyPrevious(SnapshotStore(folder: folder, files: filing).activeTerms(), "new start")
            XCTAssertFalse(filing.exists(folder.appendingPathComponent("rollback")))
            // A second try on the same disk fails too. Nothing is lost, and the state is never no file.
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .failed)
            try same("after a second import")
            XCTAssertNotEqual(store.reading(), StoredReading.none)
            XCTAssertNotEqual(store.reading(), .removed)
            // The disk changes files again: what the failed imports left goes, and keel shows the old pair.
            allow(under: folder)
            verifyPrevious(store.activeTerms(), "after the disk allows it")
            XCTAssertEqual(names(in: folder), ["active", "record.json"])
            try same("after the disk allows it")
            XCTAssertEqual(store.importFile(bytes: second, name: "two.yaml", importedAt: "t2"), .stored(exact))
            XCTAssertEqual(store.activeTerms()?.bytes, second)
        }
    }
}
