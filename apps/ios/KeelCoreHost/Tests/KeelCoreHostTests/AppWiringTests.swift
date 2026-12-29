import XCTest
import KeelCoreHost

/// The app target has no tests of its own. These read its source, as S91's test of the
/// Verification log does, and pin the few lines that join the app to the tested code.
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

    func testTheDayIsWorkedOutAgainWhenTheAppBecomesActiveAndOnceAMinute() throws {
        let model = try source("Snapshot/AppModel.swift")
        // At the start: the damage switch first, then the app's clock, then the first reading.
        let start = "letsession=AppModel.launch()Switches.damage(in:AppModel.folder())flow=AppFlow(store:store,core:session,clock:Switches.clock())flow.becameActive()refresh()started=true"
        XCTAssertTrue(model.contains(start))
        // Once a minute while the app is open, for as long as the model lives.
        let minute = "Task{[weakself]inwhileletwait=self?.flow.untilNextMinute(){try?awaitTask.sleep(nanoseconds:UInt64(wait*1_000_000_000))self?.minutePassed()}}"
        XCTAssertTrue(model.contains(start + minute))
        XCTAssertTrue(model.contains("privatefuncminutePassed(){ifflow.tick(){refresh()}}"))
        XCTAssertTrue(model.contains("funcbecameActive(){flow.becameActive()refresh()}"))
        // Each refresh takes both pages from the one flow.
        XCTAssertTrue(model.contains("rows=flow.listRows(copy:copy,stored:Copy.stored,words:Copy.next)"))
        XCTAssertTrue(model.contains("opening=flow.openingWords(copy:Copy.next,stored:Copy.stored)"))
        // No other clock: the import time is the one place that reads the time itself.
        XCTAssertEqual(model.components(separatedBy: "Date()").count, 2)
        XCTAssertTrue(model.contains("letimportedAt=ISO8601DateFormatter().string(from:Date())"))

        let root = try source("RootView.swift")
        XCTAssertTrue(root.contains(".onChange(of:phase){_,nowinifnow==.active{model.becameActive()}}"))
        XCTAssertTrue(root.contains("@Environment(\\.scenePhase)privatevarphase"))
    }

    func testBothButtonsOpenTheListPageAndThePickerOpensOnlyThere() throws {
        let root = try source("RootView.swift")
        let model = try source("Snapshot/AppModel.swift")
        let opening = try source("OpeningView.swift")
        // The opening screen has one button, whatever its words, and it opens the list page.
        XCTAssertTrue(root.contains("OpeningView(words:words,months:Copy.next.monthsShort,open:model.openList)"))
        XCTAssertTrue(model.contains("funcopenList(){path=[.list]}"))
        XCTAssertTrue(root.contains(".navigationDestination(for:Page.self){_inListPageView(model:model)}"))
        XCTAssertEqual(opening.components(separatedBy: "Button(action:").count, 2)
        XCTAssertTrue(opening.contains("Button(action:open){Text(words.buttonTitle)"))
        // With nothing stored the app opens on the list page.
        XCTAssertTrue(root.contains("ifletwords=model.opening{OpeningView("))
        XCTAssertTrue(root.contains("}else{ListPageView(model:model)}"))
        // The iPhone's file picker belongs to the list page alone, under S91's rows.
        XCTAssertFalse(opening.contains("fileImporter"))
        XCTAssertFalse(opening.contains("picking"))
        XCTAssertEqual(root.components(separatedBy: ".fileImporter(").count, 2)
        let list = try XCTUnwrap(root.range(of: "structListPageView:View{"))
        let importer = try XCTUnwrap(root.range(of: ".fileImporter("))
        XCTAssertLessThan(list.lowerBound, importer.lowerBound)
        XCTAssertEqual(root.components(separatedBy: "model.picking=true").count, 2)
        XCTAssertTrue(root.contains("ifrow.role==\"picker\"{Button(action:{model.picking=true})"))
    }

    func testTheSwitchesStandBehindTheVerificationFlag() throws {
        let text = String(decoding: try ByteRead.data(from: Repo.root().appendingPathComponent("apps/ios/Keel/Snapshot/Switches.swift")), as: UTF8.self)
        var outside = ""
        var inside = ""
        var gated = false
        var blocks = 0
        for line in text.split(separator: "\n", omittingEmptySubsequences: false) {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if trimmed == "#if VERIFICATION" {
                XCTAssertFalse(gated)
                gated = true
                blocks += 1
            } else if trimmed == "#endif" {
                XCTAssertTrue(gated)
                gated = false
            } else if trimmed.hasPrefix("//") {
                continue
            } else if gated {
                inside += trimmed + "\n"
            } else {
                outside += trimmed + "\n"
            }
        }
        XCTAssertFalse(gated)
        XCTAssertEqual(blocks, 2)
        // Outside the flag: no launch argument, no name of a switch, no log line and no write.
        for word in ["CommandLine", "--keel", "S92-", "arguments", "write(", "StartedClock", "print("] {
            XCTAssertFalse(outside.contains(word), word)
        }
        XCTAssertTrue(outside.contains("return SystemClock()"))
        // Inside it: the two switches by name.
        XCTAssertTrue(inside.contains("let name = \"--keel-clock-start=\""))
        XCTAssertTrue(inside.contains("guard CommandLine.arguments.contains(\"--keel-damage-terms\") else { return }"))
        // A value that is no minute in New York gives no clock, and the log says so.
        XCTAssertTrue(inside.contains("guard let start = NewYorkDay.instant(local: value) else {\nprint(\"S92-CLOCK refused: the value is no date and time in New York, so the app has no day\")\nreturn nil\n}"))
        XCTAssertTrue(inside.contains("return StartedClock(start: start, pace: SystemClock())"))
        // The damage is written in place, into a file that is there, and nowhere else.
        XCTAssertTrue(inside.contains("let file = SnapshotStore.termsFile(in: folder)\nguard FileManager.default.fileExists(atPath: file.path) else {"))
        XCTAssertTrue(inside.contains("try Data([0xFF, 0xFE, 0x00, 0x80]).write(to: file, options: [.completeFileProtection])"))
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
