import XCTest
import KeelCoreHost

/// The four states of the stored terms file, each across a new start of the app, and the list
/// page in each. The words are the app's own, from `Copy.swift`.
final class FileStateTests: XCTestCase {
    private let folder = URL(fileURLWithPath: "/synthetic/keel", isDirectory: true)
    private let copy = Copy.screen
    private let stored = Copy.stored
    private var active: URL { folder.appendingPathComponent("active") }
    private var record: URL { folder.appendingPathComponent("record.json") }

    private func fixture(_ path: String) throws -> Data {
        try ByteRead.data(from: Repo.root().appendingPathComponent("fixtures/synthetic/terms/" + path))
    }

    private func core() throws -> CoreSession {
        let bundle = try ByteRead.data(from: Repo.root().appendingPathComponent("apps/ios/Keel/Resources/core.js"))
        return try CoreSession(bundleSource: String(decoding: bundle, as: UTF8.self))
    }

    /// A new start of the app on the same disk.
    private func start(_ files: DeskFiling, core: ScreenCore?, today: String? = "2026-12-23") -> AppFlow {
        // Without a day the clock stands in a year that New York's calendar cannot write.
        let clock = TestClock(today.flatMap { NewYorkDay.instant(local: $0 + "T12:00") } ?? Date(timeIntervalSince1970: 1e15))
        let flow = AppFlow(store: SnapshotStore(folder: folder, files: files), core: core, clock: clock)
        XCTAssertEqual(flow.day, today)
        flow.becameActive()
        return flow
    }

    private func texts(_ flow: AppFlow) -> [String] {
        flow.listRows(copy: copy, stored: stored, words: Copy.next).map(\.text)
    }

    /// S91's page with nothing stored, with these lines in place of its line about no file.
    private func plainPage(with lines: [String], failure: FailureKind? = nil) -> [String] {
        ScreenRender.rows(model: ScreenModel(failure: failure), copy: copy).flatMap { row in
            row.role == "empty" ? lines : [row.text]
        }
    }

    private func imported(_ files: DeskFiling, _ session: CoreSession) throws -> AppFlow {
        let flow = start(files, core: session)
        XCTAssertNotNil(flow.importFile(bytes: try fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"))
        return flow
    }

    func testTheStoredSentencesLetterByLetter() {
        XCTAssertEqual(stored.notReadable, "keel cannot read the stored terms file right now, so it shows no date.")
        XCTAssertEqual(stored.damaged, "The stored terms file is damaged, so keel shows no date.")
        XCTAssertEqual(stored.refused, "The stored terms file is not valid in this build, so keel shows no date.")
        XCTAssertEqual(stored.lostProtection, "The stored terms file lost its protection, so keel removed it.")
        XCTAssertEqual(copy.noFile, "No terms file is imported yet.")
    }

    func testNothingStoredIsS91sPageAsItWas() throws {
        let flow = start(DeskFiling(), core: try core())
        XCTAssertEqual(flow.state, .none(lostProtection: false))
        XCTAssertEqual(flow.listRows(copy: copy, stored: stored, words: Copy.next), ScreenRender.rows(model: ScreenModel(), copy: copy))
        XCTAssertTrue(texts(flow).contains(copy.noFile))
    }

    func testAReadyFileComesBackAfterANewStartAndShowsS91sRows() throws {
        let session = try core()
        let files = DeskFiling()
        let first = try imported(files, session)
        guard case .ready(let file) = first.state else { return XCTFail("\(first.state)") }
        XCTAssertEqual(file.terms.name, "minimal.yaml")
        XCTAssertNil(first.failure)
        let again = start(files, core: session)
        XCTAssertEqual(again.state, first.state)
        // S91's rows as they were. The lines that S92 adds after the schedule have their own test.
        let rows = again.listRows(copy: copy, stored: stored, words: Copy.next)
        XCTAssertEqual(rows.filter { !$0.id.contains("-note-") }, ScreenRender.rows(model: ScreenModel(active: file.document), copy: copy))
        XCTAssertEqual(rows.filter { $0.id.contains("-note-") }.map(\.text), [Copy.next.finalValuationMissing])
        XCTAssertFalse(texts(again).contains(copy.noFile))
    }

    func testAFileThatCannotBeReadIsNotShownAsNoFileAndComesBack() throws {
        let session = try core()
        for fault in [DeskFiling.SealFault.throwing, .empty] {
            for url in [active, record] {
                let label = "\(url.lastPathComponent) \(fault)"
                let files = DeskFiling()
                let ready = try imported(files, session).state
                let before = files.state
                files.sealFaults[url.path] = fault
                let locked = start(files, core: session)
                XCTAssertEqual(locked.state, .notReadable(coreFailed: false), label)
                XCTAssertEqual(texts(locked), plainPage(with: [stored.notReadable]), label)
                XCTAssertFalse(texts(locked).contains(copy.noFile), label)
                XCTAssertEqual(files.state, before, label)
                // keel tries again each time the app becomes active.
                locked.read()
                XCTAssertEqual(locked.state, .notReadable(coreFailed: false), label)
                files.unlock()
                locked.read()
                XCTAssertEqual(locked.state, ready, label)
                XCTAssertEqual(start(files, core: session).state, ready, label)
            }
        }
        let files = DeskFiling()
        let ready = try imported(files, session).state
        files.bytesLocked = true
        XCTAssertEqual(start(files, core: session).state, .notReadable(coreFailed: false))
        files.unlock()
        XCTAssertEqual(start(files, core: session).state, ready)
    }

    func testAnImportWhileTheFileCannotBeReadFailsWithS91sMessageAndKeepsTheFile() throws {
        let session = try core()
        let files = DeskFiling()
        let ready = try imported(files, session).state
        let before = files.state
        files.sealFaults[active.path] = .throwing
        let flow = start(files, core: session)
        XCTAssertNil(flow.importFile(bytes: try fixture("valid/example-autocall.yaml"), name: "example-autocall.yaml", importedAt: "t2"))
        XCTAssertEqual(flow.failure, .store)
        XCTAssertEqual(flow.state, .notReadable(coreFailed: false))
        XCTAssertEqual(files.state, before)
        XCTAssertEqual(texts(flow), plainPage(with: [stored.notReadable], failure: .store))
        XCTAssertTrue(texts(flow).contains(copy.failureStore))
        XCTAssertFalse(texts(flow).contains(copy.noFile))
        files.unlock()
        XCTAssertEqual(start(files, core: session).state, ready)
    }

    func testADamagedFileStaysUntilAnotherIsImported() throws {
        let session = try core()
        let damages: [(String, (DeskFiling) -> Void)] = [
            ("bytes that are not text", { $0.state.files[self.active.path]?.data = Data([0xFF, 0xFE, 0x00, 0x80]) }),
            ("a broken record", { $0.state.files[self.record.path]?.data = Data("{".utf8) }),
            // A record that is whole JSON and lacks one of its two fields is broken too.
            ("a record without its import time", { $0.state.files[self.record.path]?.data = Data(#"{"name":"minimal.yaml"}"#.utf8) }),
            ("a record without its name", { $0.state.files[self.record.path]?.data = Data(#"{"importedAt":"t1"}"#.utf8) }),
            ("a record whose import time is no text", { $0.state.files[self.record.path]?.data = Data(#"{"name":"minimal.yaml","importedAt":1}"#.utf8) }),
        ]
        for (label, damage) in damages {
            let files = DeskFiling()
            _ = try imported(files, session)
            damage(files)
            let damaged = files.state
            let flow = start(files, core: session)
            XCTAssertEqual(flow.state, .damaged(refused: nil), label)
            XCTAssertEqual(files.state, damaged, label)
            XCTAssertEqual(start(files, core: session).state, .damaged(refused: nil), label)
            let rows = flow.listRows(copy: copy, stored: stored, words: Copy.next)
            XCTAssertEqual(rows.map(\.text), plainPage(with: [stored.damaged]), label)
            XCTAssertFalse(rows.map(\.text).contains(copy.noFile), label)
            // S91's words about cloud providers stand above its import action.
            let provider = try XCTUnwrap(rows.firstIndex { $0.role == "fileProvider" && $0.text == copy.fileProvider }, label)
            let picker = try XCTUnwrap(rows.firstIndex { $0.role == "picker" && $0.text == copy.picker }, label)
            XCTAssertLessThan(provider, picker, label)
            // A refused import leaves it, with S91's message. A good one replaces it.
            XCTAssertNil(flow.importFile(bytes: try fixture("invalid/missing-required-top.yaml"), name: "bad.yaml", importedAt: "t2"), label)
            XCTAssertEqual(flow.state, .damaged(refused: nil), label)
            XCTAssertEqual(files.state, damaged, label)
            XCTAssertTrue(texts(flow).contains(copy.failureInvalid), label)
            XCTAssertTrue(texts(flow).contains(stored.damaged), label)
            XCTAssertNotNil(flow.importFile(bytes: try fixture("valid/next-far.yaml"), name: "next-far.yaml", importedAt: "t3"), label)
            guard case .ready(let file) = flow.state else { return XCTFail("\(label) \(flow.state)") }
            XCTAssertEqual(file.terms.name, "next-far.yaml", label)
            XCTAssertNil(flow.failure, label)
            XCTAssertFalse(texts(flow).contains(stored.damaged), label)
        }
    }

    func testTermsThatThisBuildRefusesShowS91sMessageAndLineNumbers() throws {
        let session = try core()
        let files = DeskFiling()
        _ = try imported(files, session)
        files.state.files[active.path]?.data = try fixture("invalid/missing-required-top.yaml")
        let refusedState = files.state
        let flow = start(files, core: session)
        guard case .damaged(let refused) = flow.state else { return XCTFail("\(flow.state)") }
        let diagnostics = try XCTUnwrap(refused)
        XCTAssertFalse(diagnostics.isEmpty)
        XCTAssertEqual(files.state, refusedState)
        XCTAssertEqual(start(files, core: session).state, flow.state)
        // S91's own message and line numbers stand where the line about no file stood.
        let s91 = ScreenRender.rows(model: ScreenModel(failure: .invalid(diagnostics)), copy: copy)
        let lines = s91.filter { $0.role == "failure" }.map(\.text)
        XCTAssertEqual(lines.first, copy.failureInvalid)
        XCTAssertTrue(lines.dropFirst().allSatisfy { line in diagnostics.contains { line.hasPrefix("\($0.line) ") } })
        XCTAssertEqual(lines.count, diagnostics.count + 1)
        let rows = flow.listRows(copy: copy, stored: stored, words: Copy.next)
        XCTAssertEqual(rows.filter { $0.role == "stored" }.map(\.text), lines)
        XCTAssertEqual(rows.map(\.text), plainPage(with: lines))
        XCTAssertFalse(rows.contains { $0.role == "failure" || $0.role == "arrived" })
        XCTAssertFalse(rows.map(\.text).contains(copy.noFile))
        // After a failed import, its message has S91's place. The stored file keeps its message and line
        // numbers, and a sentence before them says that they are about the stored file.
        flow.fail(.read)
        let after = flow.listRows(copy: copy, stored: stored, words: Copy.next)
        XCTAssertEqual(after.filter { $0.role == "failure" }.map(\.text), [copy.failureRead])
        XCTAssertEqual(after.filter { $0.role == "stored" }.map(\.text), [stored.refused] + lines)
        XCTAssertEqual(after.map(\.text), plainPage(with: [stored.refused] + lines, failure: .read))
        XCTAssertFalse(after.map(\.text).contains(copy.noFile))
        // A refused import has line numbers of its own, in S91's place, and the stored file's stay under the sentence.
        XCTAssertNil(flow.importFile(bytes: try fixture("invalid/missing-required-top.yaml"), name: "bad.yaml", importedAt: "t2"))
        let twice = flow.listRows(copy: copy, stored: stored, words: Copy.next)
        XCTAssertEqual(twice.filter { $0.role == "failure" }.map(\.text), lines)
        XCTAssertEqual(twice.filter { $0.role == "stored" }.map(\.text), [stored.refused] + lines)
    }

    func testWhenTheCoreFailsToRunTheFileStaysAndThePageSaysSo() throws {
        let session = try core()
        let files = DeskFiling()
        let ready = try imported(files, session).state
        let before = files.state
        for (label, flow) in [("no core", start(files, core: nil)), ("no day", start(files, core: session, today: nil))] {
            XCTAssertEqual(flow.state, .notReadable(coreFailed: true), label)
            XCTAssertEqual(files.state, before, label)
            XCTAssertEqual(texts(flow), plainPage(with: [copy.failureCore]), label)
            // No import is possible without the core, and the file stays.
            XCTAssertNil(flow.importFile(bytes: try fixture("valid/next-far.yaml"), name: "next-far.yaml", importedAt: "t2"), label)
            XCTAssertEqual(flow.failure, .core, label)
            XCTAssertEqual(flow.state, .notReadable(coreFailed: true), label)
            XCTAssertEqual(files.state, before, label)
            let rows = flow.listRows(copy: copy, stored: stored, words: Copy.next)
            XCTAssertEqual(rows.filter { $0.role == "failure" }.map(\.text), [copy.failureCore], label)
            XCTAssertEqual(rows.filter { $0.role == "stored" }.map(\.text), [stored.notReadable], label)
            XCTAssertFalse(rows.map(\.text).contains(copy.noFile), label)
        }
        XCTAssertEqual(start(files, core: session).state, ready)
    }

    func testAPairThatLostItsProtectionIsRemovedAndTheListPageSaysSo() throws {
        let session = try core()
        for fault in [DeskFiling.SealFault.unprotected, .backedUp] {
            let files = DeskFiling()
            _ = try imported(files, session)
            files.sealFaults[active.path] = fault
            let flow = start(files, core: session)
            XCTAssertEqual(flow.state, .none(lostProtection: true))
            XCTAssertTrue(files.state.files.isEmpty)
            let rows = flow.listRows(copy: copy, stored: stored, words: Copy.next)
            let empty = try XCTUnwrap(rows.firstIndex { $0.text == copy.noFile })
            XCTAssertEqual(rows[empty + 1].text, stored.lostProtection)
            var plain = ScreenRender.rows(model: ScreenModel(), copy: copy).map(\.text)
            plain.insert(stored.lostProtection, at: empty + 1)
            XCTAssertEqual(rows.map(\.text), plain)
        }
    }

    /// The list page says that keel removed the file only once both files are gone. While the
    /// disk keeps one of them, the page has the sentence of not readable right now, and neither
    /// the line about no file nor the one about a lost protection.
    func testAFileThatLostItsProtectionAndCannotBeRemovedIsNotShownAsRemoved() throws {
        let session = try core()
        for stuck in [active, record] {
            for fault in [DeskFiling.SealFault.unprotected, .backedUp] {
                let label = "\(stuck.lastPathComponent) stays, \(fault)"
                let files = DeskFiling()
                _ = try imported(files, session)
                files.sealFaults[active.path] = fault
                files.removesThatFail = [stuck.path]
                let flow = start(files, core: session)
                for _ in 0..<2 {
                    XCTAssertEqual(flow.state, .notReadable(coreFailed: false), label)
                    XCTAssertTrue(files.exists(stuck), label)
                    XCTAssertEqual(texts(flow), plainPage(with: [stored.notReadable]), label)
                    XCTAssertFalse(texts(flow).contains(stored.lostProtection), label)
                    XCTAssertFalse(texts(flow).contains(copy.noFile), label)
                    let words = try XCTUnwrap(flow.openingWords(copy: Copy.next, stored: stored), label)
                    XCTAssertEqual(words.sentence, stored.notReadable, label)
                    flow.becameActive()
                }
                // A new start says the same.
                XCTAssertEqual(texts(start(files, core: session)), plainPage(with: [stored.notReadable]), label)
                // Once the disk removes files again, the page says that keel removed the file.
                files.removesThatFail = []
                flow.becameActive()
                XCTAssertEqual(flow.state, .none(lostProtection: true), label)
                XCTAssertTrue(files.state.files.isEmpty, label)
                XCTAssertTrue(texts(flow).contains(stored.lostProtection), label)
                XCTAssertNil(flow.openingWords(copy: Copy.next, stored: stored), label)
            }
        }
    }

    /// A first import whose last check fails, on a disk that removes neither file: the import
    /// says that it failed, and no later read shows the file.
    func testAFirstImportThatFailedAtItsLastCheckIsNotShownAtTheNextRead() throws {
        let session = try core()
        for kept in [[active, record], [active], [record]] {
            let label = "\(kept.map(\.lastPathComponent))"
            let files = DeskFiling()
            files.stepFault = (.readRecord, .throwing)
            files.removesThatFail = Set(kept.map(\.path))
            let flow = start(files, core: session)
            XCTAssertNil(flow.importFile(bytes: try fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"), label)
            XCTAssertEqual(flow.failure, .store, label)
            // `fail` has read the stored file again already. More reads, and a new start, say the same.
            // The terms file had arrived. Where the disk keeps it, it is a file without a record:
            // not readable, and never the note.
            let termsStay = kept.contains(active)
            XCTAssertEqual(files.exists(active), termsStay, label)
            let stored: FileState = termsStay ? .notReadable(coreFailed: false) : .none(lostProtection: false)
            for other in [flow, flow, start(files, core: session)] {
                other.becameActive()
                XCTAssertEqual(other.state, stored, label)
                let shown = texts(other)
                XCTAssertFalse(shown.contains { $0.contains("minimal.yaml") }, label)
                XCTAssertFalse(other.listRows(copy: copy, stored: self.stored, words: Copy.next).contains { $0.role == "schedule" || $0.role == "arrived" }, label)
                let words = other.openingWords(copy: Copy.next, stored: self.stored)
                if termsStay {
                    XCTAssertEqual(words?.big, "Cannot be read", label)
                    XCTAssertEqual(words?.sentence, "keel cannot read the stored terms file right now, so it shows no date.", label)
                    XCTAssertNil(try XCTUnwrap(words).tag, label)
                } else {
                    XCTAssertNil(words, label)
                }
            }
            XCTAssertTrue(texts(flow).contains(copy.failureStore), label)
            XCTAssertFalse(files.exists(record), label)
            // A later good import counts.
            files.stepFault = nil
            XCTAssertNotNil(flow.importFile(bytes: try fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t2"), label)
            XCTAssertTrue(texts(flow).contains("\(copy.fileLabel) minimal.yaml"), label)
            XCTAssertTrue(texts(start(files, core: session)).contains("\(copy.fileLabel) minimal.yaml"), label)
        }
    }

    func testARefusedImportKeepsTheOldFileAndAGoodOneShowsTheNewFile() throws {
        let session = try core()
        let files = DeskFiling()
        let flow = try imported(files, session)
        let before = files.state
        let ready = flow.state
        XCTAssertNil(flow.importFile(bytes: try fixture("invalid/missing-required-top.yaml"), name: "bad.yaml", importedAt: "t2"))
        XCTAssertEqual(flow.state, ready)
        XCTAssertEqual(files.state, before)
        guard case .invalid(let diagnostics)? = flow.failure else { return XCTFail("\(String(describing: flow.failure))") }
        let shown = texts(flow)
        XCTAssertTrue(shown.contains(copy.failureInvalid))
        XCTAssertTrue(shown.contains { $0.hasPrefix("\(diagnostics[0].line) ") })
        XCTAssertTrue(shown.contains("\(copy.fileLabel) minimal.yaml"))
        XCTAssertNil(flow.importFile(bytes: Data([0xFF, 0xFE]), name: "bytes.yaml", importedAt: "t2"))
        XCTAssertEqual(flow.failure, .utf8)
        XCTAssertEqual(flow.state, ready)
        XCTAssertNotNil(flow.importFile(bytes: try fixture("valid/next-two-dates.yaml"), name: "next-two-dates.yaml", importedAt: "t3"))
        XCTAssertNil(flow.failure)
        XCTAssertTrue(texts(flow).contains("\(copy.fileLabel) next-two-dates.yaml"))
        XCTAssertFalse(texts(flow).contains(copy.failureInvalid))
    }
}
