import XCTest
import KeelCoreHost

/// The app target has no tests of its own. These read its source, as S91's test of the
/// Verification log does, and compare the files that join the app to the tested code whole:
/// the model, the entry point, the root view and the list page, and the opening screen's view
/// and block. What those pass on is decided in `KeelCoreHost`, where `ShownTests`,
/// `OpeningFlowTests` and `FileStateTests` run it. The layout types under the opening
/// screen's block are measured by `OpeningLayoutTests`, which draws them.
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

    /// The parts of a file in their order. Together they are the file, and each alone is in it,
    /// so that a failure names the part.
    private func compare(_ code: String, _ parts: [String], _ name: String) {
        for part in parts { XCTAssertTrue(code.contains(part), "\(name): \(part.prefix(70))") }
        XCTAssertEqual(code, parts.joined(), name)
    }

    /// The decisions are `AppFlow`'s, `Shown`'s and `ListSections`', which their own tests run.
    /// The model only passes them on. Its file is compared whole, function by function in its
    /// order: a condition around a line, a filter behind one, bytes that are not the file's, or
    /// a function that this list does not have, is another text.
    func testTheModelOnlyPassesOnWhatTheFlowAndShownDecide() throws {
        let model = try source("Snapshot/AppModel.swift")
        compare(model, [
            // What is shown has one declaration, and the picker's switch one. The flow is private.
            "importFoundationimportKeelCoreHost@MainActorfinalclassAppModel:ObservableObject{@Publishedvarshown=Shown()@Publishedvarpicking=falselettitle:Stringprivateletcopy=Copy.screenprivateletflow:AppFlow",
            // At the start: the damage switch first, then the app's clock, then the first reading, and once a minute
            // while the app is open, for as long as the model lives.
            "init(store:SnapshotStore=SnapshotStore(folder:AppModel.folder(),files:FoundationFiling())){title=copy.titleletsession=AppModel.launch()Switches.damage(in:AppModel.folder())flow=AppFlow(store:store,core:session,clock:Switches.clock())flow.becameActive()refresh()Task{[weakself]inwhileletwait=self?.flow.untilNextMinute(){try?awaitTask.sleep(nanoseconds:UInt64(wait*1_000_000_000))self?.minutePassed()}}}",
            // The picker gave a file, was cancelled, or failed.
            "funcfinishPick(_result:Result<[URL],Error>){switchresult{case.failure(leterror):letns=errorasNSErrorifns.domain==NSCocoaErrorDomain&&ns.code==NSUserCancelledError{return}show(.read)case.success(leturls):guardleturl=urls.firstelse{return}importURL(url)}}",
            // The app became active: the day and the file are read again.
            "funcbecameActive(){flow.becameActive()refresh()}",
            // A minute passed: a refresh only when the day changed.
            "privatefuncminutePassed(){ifflow.tick(){refresh()}}",
            // Whole term, and Import a terms file: both open the list page.
            "funcopenList(){shown=shown.withList()}",
            // S91's launch: the bundled core and the example, measured once.
            #"privatestaticfunclaunch()->CoreSession?{letcount=UserDefaults.standard.integer(forKey:"keel.launch.count")+1UserDefaults.standard.set(count,forKey:"keel.launch.count")guardletcoreURL=Bundle.main.url(forResource:"core",withExtension:"js"),letexampleURL=Bundle.main.url(forResource:"example-autocall",withExtension:"yaml"),letbundle=try?ByteRead.data(from:coreURL),letexample=try?ByteRead.data(from:exampleURL),letsource=String(data:bundle,encoding:.utf8),letexampleText=String(data:example,encoding:.utf8),letmeasured=try?Timing.measure(bundleSource:source,exampleText:exampleText)else{returnnil}letpid=ProcessInfo.processInfo.processIdentifierprint(LaunchLog.line(count:count,pid:pid,sample:measured.0))returnmeasured.1}"#,
            // The file that was picked is read whole, under its security scope, and its bytes and its name go on as they are.
            "privatefuncimportURL(_url:URL){guardurl.isFileURLelse{show(.read)return}letstarted=url.startAccessingSecurityScopedResource()defer{ifstarted{url.stopAccessingSecurityScopedResource()}}do{letbytes=tryByteRead.data(from:url)accept(bytes:bytes,name:url.lastPathComponent)}catch{show(.read)}}",
            // An import that counted, and one that failed: each ends in a refresh. The import time is the one place that reads the time itself.
            "privatefuncaccept(bytes:Data,name:String){letimportedAt=ISO8601DateFormatter().string(from:Date())ifletseal=flow.importFile(bytes:bytes,name:name,importedAt:importedAt){refresh()VerificationLog.record(bytes:bytes,seal:seal)}else{refresh()recordStored()}}",
            // A file that could not be read.
            "privatefuncshow(_kind:FailureKind){flow.fail(kind)refresh()recordStored()}",
            // The stored file goes to the Verification log.
            "privatefuncrecordStored(){ifcase.ready(letfile)=flow.state{VerificationLog.record(bytes:file.terms.bytes,seal:file.terms.seal)}}",
            // Each refresh takes both pages, and the page in front, from the one flow.
            "privatefuncrefresh(){shown=shown.refreshed(from:flow,copy:copy,stored:Copy.stored,words:Copy.next)}",
            // S91's folder for the store.
            #"privatestaticfuncfolder()->URL{letbase=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first??URL(fileURLWithPath:NSTemporaryDirectory(),isDirectory:true)letfolder=base.appendingPathComponent("keel",isDirectory:true)try?FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)returnfolder}"#,
            // Nothing after it.
            "}",
        ], "AppModel.swift")
        // The app's entry point makes that one model and puts the root view in the window, and nothing else.
        XCTAssertEqual(try source("KeelApp.swift"), "importSwiftUI@mainstructKeelApp:App{@StateObjectprivatevarmodel=AppModel()varbody:someScene{WindowGroup{RootView(model:model)}}}")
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
        // The opening screen: its view gives the block the words, the months, the text sizes, the screen's width
        // and the action, as they are.
        XCTAssertEqual(try whole("structOpeningView:View", in: opening), "structOpeningView:View{letwords:OpeningWordsletmonths:[String]letopen:()->Void@ScaledMetric(relativeTo:.footnote)privatevarsmall:CGFloat=13@ScaledMetric(relativeTo:.title)privatevarlarge:CGFloat=30@ScaledMetric(relativeTo:.callout)privatevarmiddle:CGFloat=16@ScaledMetric(relativeTo:.subheadline)privatevartext:CGFloat=15varbody:someView{GeometryReader{screeninScrollView{OpeningBlock(words:words,months:months,sizes:TextSizes(small:small,large:large,middle:middle,text:text),screen:screen.size.width,open:open).frame(minHeight:screen.size.height,alignment:.bottomLeading)}}.ignoresSafeArea(.container,edges:.bottom).background(Paint.ground.ignoresSafeArea())}}")
        // The block, whole. It has one button, whatever its words: no condition stands around it, and
        // nothing after its style can switch it off.
        compare(try whole("structOpeningBlock:View", in: opening), [
            // What the block is given, and how far above the bottom of the screen it ends.
            "structOpeningBlock:View{letwords:OpeningWordsletmonths:[String]letsizes:TextSizesletscreen:CGFloatletopen:()->Voidstaticletfoot:CGFloat=34",
            // The block: the lines above, the call status, then the sentence and the button.
            "varbody:someView{VStack(alignment:.leading,spacing:0){TopLines(screen:screen){Text(words.above).font(.system(size:sizes.small)).foregroundStyle(Paint.line).layoutValue(key:Part.self,value:.above).accessibilitySortPriority(7)iflettag=words.tag{tagView(tag).layoutValue(key:Part.self,value:.tag).accessibilitySortPriority(6)}Text(words.big).font(.system(size:sizes.large)).foregroundStyle(Paint.strong).layoutValue(key:Part.self,value:.big).accessibilityLabel(Text(words.bigSpoken)).accessibilitySortPriority(5)ifletdays=words.days{Text(days).font(.system(size:sizes.middle)).foregroundStyle(Paint.line).layoutValue(key:Part.self,value:.days).accessibilitySortPriority(4)}}callStatus.padding(.top,12).padding(.horizontal,Fit.margin).accessibilityElement(children:.ignore).accessibilityLabel(Text(words.callSpoken)).accessibilitySortPriority(3)SentenceAndButton(screen:screen){sentence.layoutValue(key:Part.self,value:.sentence).accessibilityElement(children:.ignore).accessibilityLabel(Text(words.sentence)).accessibilitySortPriority(2)button.layoutValue(key:Part.self,value:.button).accessibilitySortPriority(1)}.padding(.top,3)}.padding(.bottom,OpeningBlock.foot).frame(width:screen,alignment:.leading).accessibilityElement(children:.contain)}",
            // The tag, with a dashed outline for an estimate.
            "@ViewBuilderprivatefunctagView(_tag:String)->someView{letlabel=Text(tag).font(.system(size:sizes.small)).foregroundStyle(Paint.quiet)ifwords.tagIsEstimate{label.padding(.horizontal,5).padding(.vertical,1).overlay(Capsule().strokeBorder(Paint.estimate,style:StrokeStyle(lineWidth:1,dash:[3,2])))}else{label}}",
            // The call status, on one line where it fits.
            "privatevarcallStatus:someView{letlabel=Text(words.callLabel).font(.system(size:sizes.text)).foregroundStyle(Paint.line)letvalue=Text(words.callValue).font(.system(size:sizes.text)).foregroundStyle(words.callIsUnknown?Paint.unknown:Paint.strong)returnViewThatFits(in:.horizontal){HStack(alignment:.firstTextBaseline,spacing:8){label.fixedSize()value.fixedSize()}VStack(alignment:.leading,spacing:0){labelvalue}}}",
            // The sentence, one view for each word.
            #"privatevarsentence:someView{SentenceLines(pitch:sizes.text*4/3){Text(verbatim:Probe.joined).font(.system(size:sizes.text)).hidden().layoutValue(key:Part.self,value:.joined)Text(verbatim:Probe.spaced).font(.system(size:sizes.text)).hidden().layoutValue(key:Part.self,value:.spaced)ForEach(Array(Fit.units(words.sentence,months:months).enumerated()),id:\.offset){unitinText(unit.element).font(.system(size:sizes.text)).foregroundStyle(Paint.quiet).layoutValue(key:Part.self,value:.word)}}}"#,
            // The one button: its action is the one that the block was given, its title the words', and nothing follows its style.
            "privatevarbutton:someView{Button(action:open){Text(words.buttonTitle).font(.system(size:sizes.text)).foregroundStyle(Paint.line).padding(.horizontal,8).frame(minWidth:words.button==.importFile?Fit.importWidth:Fit.wholeTermWidth,minHeight:Fit.buttonHeight).overlay(RoundedRectangle(cornerRadius:12).strokeBorder(Paint.outline,lineWidth:1)).contentShape(Rectangle())}.buttonStyle(.plain)}}",
        ], "OpeningBlock")
        // The file has no other button. Its other types lay the block out, and `OpeningLayoutTests` measures them.
        XCTAssertEqual(opening.components(separatedBy: "Button(action:").count, 2)
        XCTAssertEqual(opening.components(separatedBy: "Button(").count, 3)
        XCTAssertEqual(opening.components(separatedBy: "SentenceAndButton(screen:screen)").count, 2)
        XCTAssertEqual(opening.components(separatedBy: "Button{").count, 1)
        XCTAssertEqual(opening.components(separatedBy: "open").count, 6)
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
