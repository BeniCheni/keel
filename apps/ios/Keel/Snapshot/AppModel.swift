import Foundation
import KeelCoreHost

/// The pages that the opening screen leads to.
enum Page: Hashable {
    case list
}

@MainActor
final class AppModel: ObservableObject {
    @Published var rows: [ScreenRow] = []
    /// The opening screen's words. Nil when nothing is stored: the app then opens on the list page.
    @Published var opening: OpeningWords?
    @Published var path: [Page] = []
    @Published var picking = false
    let title: String
    private let copy = Copy.screen
    private let flow: AppFlow
    private var started = false

    init(store: SnapshotStore = SnapshotStore(folder: AppModel.folder(), files: FoundationFiling())) {
        title = copy.title
        let session = AppModel.launch()
        Switches.damage(in: AppModel.folder())
        flow = AppFlow(store: store, core: session, clock: Switches.clock())
        flow.becameActive()
        refresh()
        started = true
        // Once a minute while the app is open, just after each whole minute of its clock.
        Task { [weak self] in
            while let wait = self?.flow.untilNextMinute() {
                try? await Task.sleep(nanoseconds: UInt64(wait * 1_000_000_000))
                self?.minutePassed()
            }
        }
    }

    func finishPick(_ result: Result<[URL], Error>) {
        switch result {
        case .failure(let error):
            let ns = error as NSError
            if ns.domain == NSCocoaErrorDomain && ns.code == NSUserCancelledError { return }
            show(.read)
        case .success(let urls):
            guard let url = urls.first else { return }
            importURL(url)
        }
    }

    /// The app became active: the day is worked out again, and the stored file is read again.
    func becameActive() {
        flow.becameActive()
        refresh()
    }

    private func minutePassed() {
        if flow.tick() { refresh() }
    }

    /// Whole term, and Import a terms file: both open the list page.
    func openList() {
        path = [.list]
    }

    private static func launch() -> CoreSession? {
        let count = UserDefaults.standard.integer(forKey: "keel.launch.count") + 1
        UserDefaults.standard.set(count, forKey: "keel.launch.count")
        guard let coreURL = Bundle.main.url(forResource: "core", withExtension: "js"),
              let exampleURL = Bundle.main.url(forResource: "example-autocall", withExtension: "yaml"),
              let bundle = try? ByteRead.data(from: coreURL),
              let example = try? ByteRead.data(from: exampleURL),
              let source = String(data: bundle, encoding: .utf8),
              let exampleText = String(data: example, encoding: .utf8),
              let measured = try? Timing.measure(bundleSource: source, exampleText: exampleText)
        else {
            return nil
        }
        let pid = ProcessInfo.processInfo.processIdentifier
        print(LaunchLog.line(count: count, pid: pid, sample: measured.0))
        return measured.1
    }

    private func importURL(_ url: URL) {
        guard url.isFileURL else {
            show(.read)
            return
        }
        let started = url.startAccessingSecurityScopedResource()
        defer {
            if started { url.stopAccessingSecurityScopedResource() }
        }
        do {
            let bytes = try ByteRead.data(from: url)
            accept(bytes: bytes, name: url.lastPathComponent)
        } catch {
            show(.read)
        }
    }

    private func accept(bytes: Data, name: String) {
        let importedAt = ISO8601DateFormatter().string(from: Date())
        if let seal = flow.importFile(bytes: bytes, name: name, importedAt: importedAt) {
            refresh()
            VerificationLog.record(bytes: bytes, seal: seal)
        } else {
            refresh()
            recordStored()
        }
    }

    private func show(_ kind: FailureKind) {
        flow.fail(kind)
        refresh()
        recordStored()
    }

    private func recordStored() {
        if case .ready(let file) = flow.state {
            VerificationLog.record(bytes: file.terms.bytes, seal: file.terms.seal)
        }
    }

    private func refresh() {
        rows = flow.listRows(copy: copy, stored: Copy.stored, words: Copy.next)
        let had = opening != nil
        opening = flow.openingWords(copy: Copy.next, stored: Copy.stored)
        if opening == nil {
            // Nothing is stored, so the list page is the first page again.
            path = []
        } else if started && !had {
            // A first import: the list page stays in front, and its way back leads to the opening screen.
            path = [.list]
        }
    }

    private static func folder() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory(), isDirectory: true)
        let folder = base.appendingPathComponent("keel", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }
}
