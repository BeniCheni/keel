import XCTest
import KeelCoreHost

/// The app target has no tests of its own. These read its source, as S91's test of the
/// Verification log does, and pin the functions that join the app to the tested code, each
/// one whole. What those functions pass on is decided in `KeelCoreHost`, where `ShownTests`,
/// `OpeningFlowTests` and `FileStateTests` run it.
final class AppWiringTests: XCTestCase {
    /// A file of the app, without its comments and without any white space.
    private func source(_ path: String) throws -> String {
        let text = String(decoding: try ByteRead.data(from: Repo.root().appendingPathComponent("apps/ios/Keel/" + path)), as: UTF8.self)
        let code = text.split(separator: "\n", omittingEmptySubsequences: false).map { line -> Substring in
            guard let comment = line.range(of: "//") else { return line }
            return line[..<comment.lowerBound]
        }
        return code.joined().filter { !$0.isWhitespace }
    }

    /// One declaration of that text whole, from its first word to the brace that closes it.
    /// It must be there exactly once.
    private func whole(_ start: String, in code: String) throws -> String {
        XCTAssertEqual(code.components(separatedBy: start).count, 2, start)
        let from = try XCTUnwrap(code.range(of: start), start).lowerBound
        var depth = 0
        var index = from
        while index < code.endIndex {
            if code[index] == "{" { depth += 1 }
            if code[index] == "}" {
                depth -= 1
                if depth == 0 { return String(code[from...index]) }
            }
            index = code.index(after: index)
        }
        XCTFail("\(start) does not close")
        return ""
    }

    /// The decisions are `AppFlow`'s, `Shown`'s and `ListSections`', which their own tests run.
    /// The model only passes them on, and each function that does so is compared whole: a
    /// condition around a line, or a filter behind one, is another text.
    func testTheModelOnlyPassesOnWhatTheFlowAndShownDecide() throws {
        let model = try source("Snapshot/AppModel.swift")
        // At the start: the damage switch first, then the app's clock, then the first reading,
        // and once a minute while the app is open, for as long as the model lives.
        XCTAssertEqual(try whole("init(store:", in: model), "init(store:SnapshotStore=SnapshotStore(folder:AppModel.folder(),files:FoundationFiling())){title=copy.titleletsession=AppModel.launch()Switches.damage(in:AppModel.folder())flow=AppFlow(store:store,core:session,clock:Switches.clock())flow.becameActive()refresh()Task{[weakself]inwhileletwait=self?.flow.untilNextMinute(){try?awaitTask.sleep(nanoseconds:UInt64(wait*1_000_000_000))self?.minutePassed()}}}")
        XCTAssertEqual(try whole("funcbecameActive()", in: model), "funcbecameActive(){flow.becameActive()refresh()}")
        XCTAssertEqual(try whole("privatefuncminutePassed()", in: model), "privatefuncminutePassed(){ifflow.tick(){refresh()}}")
        // Each refresh takes both pages, and the page in front, from the one flow.
        XCTAssertEqual(try whole("privatefuncrefresh()", in: model), "privatefuncrefresh(){shown=shown.refreshed(from:flow,copy:copy,stored:Copy.stored,words:Copy.next)}")
        XCTAssertEqual(try whole("funcopenList()", in: model), "funcopenList(){shown=shown.withList()}")
        // An import that counted, one that failed, and a file that could not be read: each ends in a refresh.
        XCTAssertEqual(try whole("privatefuncaccept(", in: model), "privatefuncaccept(bytes:Data,name:String){letimportedAt=ISO8601DateFormatter().string(from:Date())ifletseal=flow.importFile(bytes:bytes,name:name,importedAt:importedAt){refresh()VerificationLog.record(bytes:bytes,seal:seal)}else{refresh()recordStored()}}")
        XCTAssertEqual(try whole("privatefuncshow(", in: model), "privatefuncshow(_kind:FailureKind){flow.fail(kind)refresh()recordStored()}")
        XCTAssertEqual(try whole("funcfinishPick(", in: model), "funcfinishPick(_result:Result<[URL],Error>){switchresult{case.failure(leterror):letns=errorasNSErrorifns.domain==NSCocoaErrorDomain&&ns.code==NSUserCancelledError{return}show(.read)case.success(leturls):guardleturl=urls.firstelse{return}importURL(url)}}")
        // What is shown has one declaration, and nothing but `openList` and `refresh` writes it.
        XCTAssertTrue(model.contains("@Publishedvarshown=Shown()@Publishedvarpicking=false"))
        XCTAssertEqual(model.components(separatedBy: "shown").count, 6)
        XCTAssertEqual(model.components(separatedBy: "@Published").count, 3)
        // The flow is used in those functions and where the stored file is logged, and nowhere else.
        XCTAssertEqual(model.components(separatedBy: "flow.").count, 8)
        XCTAssertTrue(model.contains("privatefuncrecordStored(){ifcase.ready(letfile)=flow.state{VerificationLog.record(bytes:file.terms.bytes,seal:file.terms.seal)}}"))
        // No other clock: the import time is the one place that reads the time itself.
        XCTAssertEqual(model.components(separatedBy: "Date()").count, 2)
    }

    func testTheViewsShowWhatShownHoldsAndThePickerOpensOnlyOnTheListPage() throws {
        let root = try source("RootView.swift")
        let opening = try source("OpeningView.swift")
        // The opening screen when a terms file is stored and the list page when none is, the
        // list page over it, and the day worked out again when the app becomes active.
        XCTAssertEqual(try whole("structRootView:View", in: root), #"structRootView:View{@ObservedObjectvarmodel:AppModel@Environment(\.scenePhase)privatevarphasevarbody:someView{NavigationStack(path:$model.shown.path){first.navigationDestination(for:Page.self){_inListPageView(model:model)}}.onChange(of:phase){_,nowinifnow==.active{model.becameActive()}}}@ViewBuilderprivatevarfirst:someView{ifletwords=model.shown.opening{OpeningView(words:words,months:Copy.next.monthsShort,open:model.openList).toolbarBackground(Paint.ground,for:.navigationBar).toolbarBackground(.visible,for:.navigationBar).toolbarColorScheme(.dark,for:.navigationBar)}else{ListPageView(model:model)}}}"#)
        // The list page: every row that `ListSections` puts in front, in its order, the rows
        // under About, and the iPhone's file picker behind S91's import action.
        XCTAssertEqual(try whole("structListPageView:View", in: root), #"structListPageView:View{@ObservedObjectvarmodel:AppModelvarbody:someView{letsections=model.shown.sectionsList{ForEach(sections.leading){rowinline(row)}Section{ForEach(sections.aboutBody){rowinText(row.text)}}header:{Text(sections.aboutTitle)}}.navigationTitle(model.title).fileImporter(isPresented:$model.picking,allowedContentTypes:TermsFilePicker.allowedContentTypes,allowsMultipleSelection:false,onCompletion:model.finishPick)}@ViewBuilderprivatefuncline(_row:ScreenRow)->someView{ifrow.role=="picker"{Button(action:{model.picking=true}){Text(row.text)}}else{Text(row.text)}}}"#)
        // The file has those two views and nothing else.
        XCTAssertEqual(root, "importKeelCoreHostimportSwiftUI" + (try whole("structRootView:View", in: root)) + (try whole("structListPageView:View", in: root)))
        // The opening screen has one button, whatever its words, and it opens the list page.
        XCTAssertEqual(opening.components(separatedBy: "Button(action:").count, 2)
        XCTAssertTrue(opening.contains("Button(action:open){Text(words.buttonTitle)"))
        // The iPhone's file picker belongs to the list page alone.
        XCTAssertFalse(opening.contains("fileImporter"))
        XCTAssertFalse(opening.contains("picking"))
    }

    func testTheSwitchesStandBehindTheVerificationFlag() throws {
        let text = String(decoding: try ByteRead.data(from: Repo.root().appendingPathComponent("apps/ios/Keel/Snapshot/Switches.swift")), as: UTF8.self)
        // The file's lines without their indents, comments and empty lines: those outside the flag, and those inside it.
        var outside: [String] = []
        var inside: [String] = []
        var gated = false
        var blocks = 0
        for line in text.split(separator: "\n", omittingEmptySubsequences: false) {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if trimmed == "#if VERIFICATION" {
                XCTAssertFalse(gated)
                gated = true
                blocks += 1
                inside.append("#if")
            } else if trimmed == "#endif" {
                XCTAssertTrue(gated)
                gated = false
            } else if trimmed.hasPrefix("//") || trimmed.isEmpty {
                continue
            } else if gated {
                inside.append(trimmed)
            } else {
                XCTAssertFalse(trimmed.hasPrefix("#"), trimmed)
                outside.append(trimmed)
            }
        }
        XCTAssertFalse(gated)
        XCTAssertEqual(blocks, 2)
        // Outside the flag, whole: the system's clock and nothing else. No launch argument, no
        // name of a switch, no log line and no write, and no condition that could hold one.
        XCTAssertEqual(outside, [
            "import Foundation",
            "import KeelCoreHost",
            "enum Switches {",
            "static func clock() -> DayClock? {",
            "return SystemClock()",
            "}",
            "static func damage(in folder: URL) {",
            "}",
            "}",
        ])
        // Inside it, whole: the two switches by name. A value that is no minute in New York
        // gives no clock, and the log says so. The damage is written in place, into a file
        // that is there, and nowhere else.
        XCTAssertEqual(inside, [
            "#if",
            "let name = \"--keel-clock-start=\"",
            "if let argument = CommandLine.arguments.first(where: { $0.hasPrefix(name) }) {",
            "let value = String(argument.dropFirst(name.count))",
            "guard let start = NewYorkDay.instant(local: value) else {",
            "print(\"S92-CLOCK refused: the value is no date and time in New York, so the app has no day\")",
            "return nil",
            "}",
            "print(\"S92-CLOCK start=\" + value)",
            "return StartedClock(start: start, pace: SystemClock())",
            "}",
            "#if",
            "guard CommandLine.arguments.contains(\"--keel-damage-terms\") else { return }",
            "let file = SnapshotStore.termsFile(in: folder)",
            "guard FileManager.default.fileExists(atPath: file.path) else {",
            "print(\"S92-DAMAGE nothing stored\")",
            "return",
            "}",
            "do {",
            "try Data([0xFF, 0xFE, 0x00, 0x80]).write(to: file, options: [.completeFileProtection])",
            "print(\"S92-DAMAGE done\")",
            "} catch {",
            "print(\"S92-DAMAGE failed\")",
            "}",
        ])
        XCTAssertNil(String(data: Data([0xFF, 0xFE, 0x00, 0x80]), encoding: .utf8))
        // No other file of the app names a switch or reads a launch argument.
        for path in ["Snapshot/AppModel.swift", "Snapshot/Verification.swift", "RootView.swift", "OpeningView.swift", "KeelApp.swift", "Copy.swift"] {
            let other = try source(path)
            for word in ["CommandLine", "--keel", "S92-", "ProcessInfo.processInfo.arguments"] {
                XCTAssertFalse(other.contains(word), "\(path) \(word)")
            }
        }
    }
}
