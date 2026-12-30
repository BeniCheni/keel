import XCTest
import KeelCoreHost

/// What the app shows after each step: both pages, and which of them is in front. The app's
/// model holds one `Shown` and passes it on, which `AppWiringTests` pins, so these tests run
/// the decisions themselves.
final class ShownTests: XCTestCase {
    private let folder = URL(fileURLWithPath: "/synthetic/keel", isDirectory: true)
    private var active: URL { folder.appendingPathComponent("active") }

    /// A new start of the app on the same disk: its flow after the first reading.
    private func start(_ files: DeskFiling, _ clock: DayClock) throws -> AppFlow {
        let flow = AppFlow(store: SnapshotStore(folder: folder, files: files), core: try Made.core(), clock: clock)
        flow.becameActive()
        return flow
    }

    /// What the model does in its `refresh`.
    private func refresh(_ shown: Shown, _ flow: AppFlow) -> Shown {
        shown.refreshed(from: flow, copy: Copy.screen, stored: Copy.stored, words: Copy.next)
    }

    private func texts(_ shown: Shown) -> [String] {
        shown.rows.map(\.text)
    }

    func testTheRowsInFrontOfTheImportActionAndTheRowsUnderAbout() throws {
        let clock = try TestClock(local: "2026-12-23T12:00")
        let minimal = try Made.fixture("valid/minimal.yaml")
        // The page in each state of the stored file, and after an import that failed.
        var pages: [(String, AppFlow)] = []
        pages.append(("nothing stored", try start(DeskFiling(), clock)))
        let refusedImport = try start(DeskFiling(), clock)
        XCTAssertNil(refusedImport.importFile(bytes: try Made.fixture("invalid/missing-required-top.yaml"), name: "bad.yaml", importedAt: "t1"))
        pages.append(("nothing stored, after a refused import", refusedImport))
        let ready = DeskFiling()
        XCTAssertNotNil(try start(ready, clock).importFile(bytes: minimal, name: "minimal.yaml", importedAt: "t1"))
        pages.append(("ready", try start(ready, clock)))
        let damaged = DeskFiling()
        XCTAssertNotNil(try start(damaged, clock).importFile(bytes: minimal, name: "minimal.yaml", importedAt: "t1"))
        damaged.state.files[active.path]?.data = Data([0xFF, 0xFE, 0x00, 0x80])
        pages.append(("damaged", try start(damaged, clock)))
        let refused = DeskFiling()
        XCTAssertNotNil(try start(refused, clock).importFile(bytes: minimal, name: "minimal.yaml", importedAt: "t1"))
        refused.state.files[active.path]?.data = try Made.fixture("invalid/missing-required-top.yaml")
        pages.append(("refused by this build", try start(refused, clock)))
        let locked = DeskFiling()
        XCTAssertNotNil(try start(locked, clock).importFile(bytes: minimal, name: "minimal.yaml", importedAt: "t1"))
        locked.sealFaults[active.path] = .throwing
        pages.append(("not readable right now", try start(locked, clock)))
        let lost = DeskFiling()
        XCTAssertNotNil(try start(lost, clock).importFile(bytes: minimal, name: "minimal.yaml", importedAt: "t1"))
        lost.sealFaults[active.path] = .unprotected
        pages.append(("removed after a lost protection", try start(lost, clock)))
        XCTAssertEqual(pages.count, 7)

        for (label, flow) in pages {
            let rows = flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next)
            let shown = refresh(Shown(), flow)
            XCTAssertEqual(shown.rows, rows, label)
            let sections = shown.sections
            // S91 ends its page with About: its title, then the disclaimer.
            XCTAssertEqual(rows.suffix(2).map(\.role), ["about", "about"], label)
            XCTAssertFalse(rows.dropLast(2).contains { $0.role == "about" }, label)
            // Every other row stands in front, in S91's order, and none is left out.
            XCTAssertEqual(sections.leading, Array(rows.dropLast(2)), label)
            XCTAssertEqual(sections.aboutTitle, Copy.screen.about, label)
            XCTAssertEqual(sections.aboutBody.map(\.text), [Copy.screen.disclaimer], label)
            XCTAssertEqual(sections.leading.count + 1 + sections.aboutBody.count, rows.count, label)
            // S91's words about cloud providers stand first, directly above S91's import action.
            XCTAssertEqual(sections.leading[0].role, "fileProvider", label)
            XCTAssertEqual(sections.leading[0].text, Copy.screen.fileProvider, label)
            XCTAssertEqual(sections.leading[1].role, "picker", label)
            XCTAssertEqual(sections.leading[1].text, "Import a terms file", label)
            XCTAssertEqual(sections.leading.filter { $0.role == "picker" || $0.role == "fileProvider" }.count, 2, label)
        }

        // The split by itself, on rows that are not S91's.
        func row(_ role: String, _ text: String) -> ScreenRow { ScreenRow(id: text, role: role, text: text) }
        let mixed = ListSections(rows: [row("about", "A"), row("picker", "p"), row("about", "B"), row("fileProvider", "f"), row("about", "C")])
        XCTAssertEqual(mixed.leading.map(\.text), ["p", "f"])
        XCTAssertEqual(mixed.aboutTitle, "A")
        XCTAssertEqual(mixed.aboutBody.map(\.text), ["B", "C"])
        let bare = ListSections(rows: [row("fileProvider", "f"), row("picker", "p")])
        XCTAssertEqual(bare.leading.map(\.text), ["f", "p"])
        XCTAssertEqual(bare.aboutTitle, "")
        XCTAssertEqual(bare.aboutBody, [])
        XCTAssertEqual(ListSections(rows: [row("about", "A")]), ListSections(rows: [row("about", "A")]))
        XCTAssertEqual(ListSections(rows: [row("about", "A")]).aboutBody, [])
    }

    func testThePageInFrontAfterAStartAFirstImportALaterImportAndAFileThatWentAway() throws {
        let clock = try TestClock(local: "2026-12-23T12:00")
        let files = DeskFiling()
        let flow = try start(files, clock)

        // A start with nothing stored: no opening screen, so the list page is the first page.
        var shown = refresh(Shown(), flow)
        XCTAssertNil(shown.opening)
        XCTAssertEqual(shown.path, [])
        XCTAssertTrue(texts(shown).contains("No terms file is imported yet."))

        // An import that fails changes neither: the list page stays the first page.
        XCTAssertNil(flow.importFile(bytes: try Made.fixture("invalid/missing-required-top.yaml"), name: "bad.yaml", importedAt: "t0"))
        shown = refresh(shown, flow)
        XCTAssertNil(shown.opening)
        XCTAssertEqual(shown.path, [])

        // A first import: the list page stays in front, with the new file, and its way back
        // leads to the opening screen with the new file's date.
        XCTAssertNotNil(flow.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t1"))
        shown = refresh(shown, flow)
        XCTAssertEqual(shown.path, [.list])
        XCTAssertEqual(shown.opening?.big, "Mon, Mar 1, 2027")
        XCTAssertTrue(texts(shown).contains("File minimal.yaml"))
        XCTAssertFalse(texts(shown).contains("No terms file is imported yet."))

        // The user goes back, and the app becomes active: the opening screen stays in front.
        shown.path = []
        flow.becameActive()
        shown = refresh(shown, flow)
        XCTAssertEqual(shown.path, [])
        XCTAssertEqual(shown.opening?.big, "Mon, Mar 1, 2027")

        // The button opens the list page, and nothing else changes.
        let opened = shown.withList()
        XCTAssertEqual(opened.path, [.list])
        XCTAssertEqual(opened.rows, shown.rows)
        XCTAssertEqual(opened.opening, shown.opening)
        shown = opened

        // A later import: the list page stays in front, and both pages show the new file.
        XCTAssertNotNil(flow.importFile(bytes: try Made.fixture("valid/next-far.yaml"), name: "next-far.yaml", importedAt: "t2"))
        shown = refresh(shown, flow)
        XCTAssertEqual(shown.path, [.list])
        XCTAssertEqual(shown.opening?.big, "Wed, May 22, 2030")
        XCTAssertTrue(texts(shown).contains("File next-far.yaml"))
        XCTAssertFalse(texts(shown).contains("File minimal.yaml"))
        XCTAssertEqual(shown.rows, flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next))

        // A later import that fails keeps the page in front, and the list page says why.
        XCTAssertNil(flow.importFile(bytes: Data([0xFF, 0xFE]), name: "bytes.yaml", importedAt: "t3"))
        shown = refresh(shown, flow)
        XCTAssertEqual(shown.path, [.list])
        XCTAssertEqual(shown.opening?.big, "Wed, May 22, 2030")
        XCTAssertTrue(shown.rows.contains { $0.role == "failure" })

        // A later import from the opening screen's side, the list page not in front: it stays so.
        shown.path = []
        XCTAssertNotNil(flow.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "again.yaml", importedAt: "t4"))
        shown = refresh(shown, flow)
        XCTAssertEqual(shown.path, [])
        XCTAssertEqual(shown.opening?.big, "Mon, Mar 1, 2027")
        XCTAssertTrue(texts(shown).contains("File again.yaml"))

        // The file turns unreadable: the opening screen stays, without a date, and so does the page in front.
        for path in [[Page](), [.list]] {
            shown.path = path
            files.sealFaults[active.path] = .throwing
            flow.becameActive()
            shown = refresh(shown, flow)
            XCTAssertEqual(shown.path, path)
            XCTAssertEqual(shown.opening?.big, "Cannot be read")
            XCTAssertFalse(texts(shown).contains { $0.contains("again.yaml") })
            files.unlock()
            flow.becameActive()
            shown = refresh(shown, flow)
            XCTAssertEqual(shown.path, path)
            XCTAssertEqual(shown.opening?.big, "Mon, Mar 1, 2027")
        }

        // The file goes away, from either page: no opening screen, and the list page is the first page again.
        for path in [[Page](), [.list]] {
            shown.path = path
            files.sealFaults[active.path] = .unprotected
            flow.becameActive()
            shown = refresh(shown, flow)
            XCTAssertNil(shown.opening)
            XCTAssertEqual(shown.path, [])
            XCTAssertTrue(texts(shown).contains("The stored terms file lost its protection, so keel removed it."))
            XCTAssertTrue(files.state.files.isEmpty)
            // The next import is a first import again.
            files.unlock()
            XCTAssertNotNil(flow.importFile(bytes: try Made.fixture("valid/minimal.yaml"), name: "minimal.yaml", importedAt: "t5"))
            shown = refresh(shown, flow)
            XCTAssertEqual(shown.path, [.list])
            XCTAssertEqual(shown.opening?.big, "Mon, Mar 1, 2027")
        }

        // A new start with a file stored opens on the opening screen, whatever the file's state.
        let again = refresh(Shown(), try start(files, clock))
        XCTAssertEqual(again.path, [])
        XCTAssertEqual(again.opening?.big, "Mon, Mar 1, 2027")
        files.state.files[active.path]?.data = Data([0xFF, 0xFE, 0x00, 0x80])
        let damaged = refresh(Shown(), try start(files, clock))
        XCTAssertEqual(damaged.path, [])
        XCTAssertEqual(damaged.opening?.button, .importFile)
        // Its button leads to the list page, where a good import is no first import: the list
        // page stays in front, and its way back leads to the opening screen with the new date.
        let flowAfter = try start(files, clock)
        var after = refresh(Shown(), flowAfter).withList()
        XCTAssertNotNil(flowAfter.importFile(bytes: try Made.fixture("valid/next-far.yaml"), name: "next-far.yaml", importedAt: "t6"))
        after = refresh(after, flowAfter)
        XCTAssertEqual(after.path, [.list])
        XCTAssertEqual(after.opening?.big, "Wed, May 22, 2030")
        XCTAssertTrue(texts(after).contains("File next-far.yaml"))
    }

    func testBothPagesChangeAtATickAndWhenTheAppBecomesActive() throws {
        let clock = try TestClock(local: "2027-02-28T23:59")
        let files = DeskFiling()
        let flow = try start(files, clock)
        XCTAssertNotNil(flow.importFile(bytes: try Made.minimal(finalValuation: "2027-03-01"), name: "cut.yaml", importedAt: "t1"))
        var shown = refresh(refresh(Shown(), flow), flow)
        XCTAssertEqual(shown.opening?.days, "Tomorrow")
        XCTAssertEqual(shown.opening?.above, "Final valuation date")
        // Midnight: the model refreshes when the tick says that the day changed.
        try clock.set(local: "2027-03-02T00:00")
        XCTAssertTrue(flow.tick())
        shown = refresh(shown, flow)
        XCTAssertEqual(shown.opening?.above, "Maturity date")
        XCTAssertEqual(shown.opening?.big, "Mon, Mar 3, 2031")
        XCTAssertEqual(shown.rows, flow.listRows(copy: Copy.screen, stored: Copy.stored, words: Copy.next))
        // The file changes under the open app: at the next refresh both pages lose it.
        files.state.files[active.path]?.data = Data([0xFF, 0xFE, 0x00, 0x80])
        flow.becameActive()
        let before = shown
        shown = refresh(shown, flow)
        XCTAssertNotEqual(shown.rows, before.rows)
        XCTAssertEqual(shown.opening?.big, "Cannot be read")
        XCTAssertTrue(texts(shown).contains("The stored terms file is damaged, so keel shows no date."))
        XCTAssertFalse(texts(shown).contains { $0.contains("cut.yaml") })
    }
}
