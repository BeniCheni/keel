import Foundation

/// The pages that the opening screen leads to.
public enum Page: Hashable, Sendable {
    case list
}

/// The list page's rows as the page lays them out: those in front of and around the import
/// action, in S91's order, and those under About.
public struct ListSections: Equatable, Sendable {
    public var leading: [ScreenRow]
    public var aboutTitle: String
    public var aboutBody: [ScreenRow]

    public init(rows: [ScreenRow]) {
        let about = rows.filter { $0.role == "about" }
        leading = rows.filter { $0.role != "about" }
        aboutTitle = about.first?.text ?? ""
        aboutBody = Array(about.dropFirst())
    }
}

/// What the app shows: both pages, and which of them stands in front. The app's model holds
/// one of these and only passes it on, so tests can drive every step.
public struct Shown: Equatable {
    public private(set) var rows: [ScreenRow] = []
    /// The opening screen's words. Nil when nothing is stored: the app then opens on the list page.
    public private(set) var opening: OpeningWords?
    /// The pages over the first one. The view writes it when the user goes back.
    public var path: [Page] = []
    /// False until the reading at the app's start.
    private var started = false

    public init() {}

    public var sections: ListSections {
        ListSections(rows: rows)
    }

    /// Both pages from the one flow, after anything that may have changed what it holds.
    public func refreshed(from flow: AppFlow, copy: ScreenCopy, stored: StoredCopy, words: NextCopy) -> Shown {
        var next = self
        next.rows = flow.listRows(copy: copy, stored: stored, words: words)
        next.opening = flow.openingWords(copy: words, stored: stored)
        if next.opening == nil {
            // Nothing is stored, so the list page is the first page again.
            next.path = []
        } else if started && opening == nil {
            // A first import: the list page stays in front, and its way back leads to the opening screen.
            next.path = [.list]
        }
        next.started = true
        return next
    }

    /// Whole term, and Import a terms file: both open the list page.
    public func withList() -> Shown {
        var next = self
        next.path = [.list]
        return next
    }
}
