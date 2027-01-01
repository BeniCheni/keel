import KeelCoreHost
import SwiftUI

struct RootView: View {
    @ObservedObject var model: AppModel
    @Environment(\.scenePhase) private var phase

    var body: some View {
        NavigationStack(path: $model.shown.path) {
            first
                .navigationDestination(for: Page.self) { _ in
                    ListPageView(model: model)
                }
        }
        .onChange(of: phase) { _, now in
            if now == .active { model.becameActive() }
        }
    }

    /// The opening screen when a terms file is stored, and the list page when none is.
    @ViewBuilder
    private var first: some View {
        if let words = model.shown.opening {
            OpeningView(words: words, months: Copy.next.monthsShort, open: model.openList)
                // The dark background is the opening screen's alone, and so is the light status bar over it.
                .toolbarBackground(Paint.ground, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
                .toolbarColorScheme(.dark, for: .navigationBar)
        } else {
            ListPageView(model: model)
        }
    }
}

/// S91's list page, with its import action.
struct ListPageView: View {
    @ObservedObject var model: AppModel

    var body: some View {
        // Which rows stand in front of the import action and which under About is `ListSections`' to say.
        let sections = model.shown.sections
        List {
            ForEach(sections.leading) { row in
                line(row)
            }
            Section {
                ForEach(sections.aboutBody) { row in
                    Text(row.text)
                }
            } header: {
                Text(sections.aboutTitle)
            }
        }
        .navigationTitle(model.title)
        .fileImporter(
            isPresented: $model.picking,
            allowedContentTypes: TermsFilePicker.allowedContentTypes,
            allowsMultipleSelection: false,
            onCompletion: model.finishPick
        )
    }

    @ViewBuilder
    private func line(_ row: ScreenRow) -> some View {
        if row.role == "picker" {
            Button(action: { model.picking = true }) {
                Text(row.text)
            }
        } else {
            Text(row.text)
        }
    }
}
