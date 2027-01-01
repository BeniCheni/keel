import KeelCoreHost
import SwiftUI
import XCTest

/// The app's own layout code from `OpeningView.swift`, which this test target compiles through a symbolic
/// link, laid out by SwiftUI on the Mac with three pixels to a point. `FitRulesTests` goes through the rules
/// as plain numbers. These tests ask the views that use them.
@MainActor
final class OpeningLayoutTests: XCTestCase {
    /// What SwiftUI gave one sentence: its own size, and the frame of each word inside it.
    private final class Seen {
        var size = CGSize.zero
        var words: [Int: CGRect] = [:]

        /// The tops of the lines that the words were placed in.
        var tops: [CGFloat] {
            Array(Set(words.values.map { ($0.minY * 3).rounded() / 3 })).sorted()
        }
    }

    private func note(_ seen: Seen, size: CGSize) -> Color {
        seen.size = size
        return Color.clear
    }

    private func note(_ seen: Seen, word: Int, frame: CGRect) -> Color {
        seen.words[word] = frame
        return Color.clear
    }

    /// Lays the view out as an iPhone with three pixels to a point does.
    private func layOut(_ view: some View) {
        let renderer = ImageRenderer(content: view)
        renderer.scale = 3
        XCTAssertNotNil(renderer.cgImage)
    }

    /// The sentence's layout with boxes of given widths for its words, in a room.
    private func boxes(_ widths: [Double], space: Double, room: Double, pitch: Double = 20) -> Seen {
        let seen = Seen()
        let view = SentenceLines(pitch: pitch) {
            Color.clear.frame(width: 20, height: 1).layoutValue(key: Part.self, value: .joined)
            Color.clear.frame(width: 20 + space, height: 1).layoutValue(key: Part.self, value: .spaced)
            ForEach(Array(widths.enumerated()), id: \.offset) { item in
                Color.clear.frame(width: item.element, height: 10)
                    .background(GeometryReader { proxy in self.note(seen, word: item.offset, frame: proxy.frame(in: .named("sentence"))) })
                    .layoutValue(key: Part.self, value: .word)
            }
        }
        .background(GeometryReader { proxy in self.note(seen, size: proxy.size) })
        .coordinateSpace(.named("sentence"))
        .frame(width: room, alignment: .leading)
        layOut(view)
        return seen
    }

    /// The sentence's layout with the real words of a sentence at a text size, in a room.
    private func sentence(_ sentence: String, size: Double, room: Double) -> Seen {
        let seen = Seen()
        let units = Fit.units(sentence, months: Copy.next.monthsShort)
        let view = SentenceLines(pitch: size * 4 / 3) {
            Text(verbatim: "nn").font(.system(size: size)).hidden().layoutValue(key: Part.self, value: .joined)
            Text(verbatim: "n n").font(.system(size: size)).hidden().layoutValue(key: Part.self, value: .spaced)
            ForEach(Array(units.enumerated()), id: \.offset) { item in
                Text(item.element).font(.system(size: size))
                    .background(GeometryReader { proxy in self.note(seen, word: item.offset, frame: proxy.frame(in: .named("sentence"))) })
                    .layoutValue(key: Part.self, value: .word)
            }
        }
        .background(GeometryReader { proxy in self.note(seen, size: proxy.size) })
        .coordinateSpace(.named("sentence"))
        .frame(width: room, alignment: .leading)
        layOut(view)
        return seen
    }

    func testTheSentenceIsPlacedInTheLinesThatItWasMeasuredIn() {
        // Word widths in thirds of a point, as three pixels to a point give them. In a room of 184 these six
        // words take two lines, and the wider line measures 168.33333333333331. Broken again in that width, as
        // if it were the room, they would take three, and the third would run past the measured height.
        let widths = [170.0 / 3, 226.0 / 3, 85.0 / 3, 45, 158.0 / 3, 125.0 / 3]
        XCTAssertEqual(Fit.lines(widths: widths, space: 4, room: 184), [0..<3, 3..<6])
        XCTAssertEqual(Fit.lines(widths: widths, space: 4, room: 168.33333333333331).count, 3)
        let seen = boxes(widths, space: 4, room: 184)
        XCTAssertEqual(seen.words.count, 6)
        XCTAssertEqual(seen.size.height, 40)
        XCTAssertEqual(seen.tops, [0, 20])
        XCTAssertEqual(seen.words.values.map(\.maxY).max() ?? 0, 30, accuracy: 0.01)
    }

    func testWordsInThirdsOfAPointKeepTheirMeasuredLinesInEveryRoom() {
        // Made-up widths, each a whole number of thirds, in the sentence's column and in the whole block.
        var state: UInt64 = 92
        func next(_ below: UInt64) -> UInt64 {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return (state >> 33) % below
        }
        var cases = 0
        var differ = 0
        for room in [Fit.sentenceWidth, 333, 348, 360, 398] {
            for _ in 0..<60 {
                let widths = (0..<(4 + Int(next(9)))).map { _ in Double(40 + next(160)) / 3 }
                let space = Double(9 + next(6)) / 3
                let measured = Fit.lines(widths: widths, space: space, room: room)
                let widest = measured.map { line in widths[line].reduce(0, +) + space * Double(line.count - 1) }.max() ?? 0
                if Fit.lines(widths: widths, space: space, room: widest) != measured { differ += 1 }
                let seen = boxes(widths, space: space, room: room)
                cases += 1
                XCTAssertEqual(seen.tops.count, measured.count, "\(room) \(widths) \(space)")
                XCTAssertEqual(seen.size.height, 20 * Double(measured.count), accuracy: 0.01, "\(room) \(widths) \(space)")
                for (line, range) in measured.enumerated() {
                    for word in range {
                        XCTAssertEqual(seen.words[word]?.minY ?? -1, 20 * Double(line), accuracy: 0.01, "\(room) \(widths) \(space)")
                    }
                }
            }
        }
        XCTAssertEqual(cases, 300)
        // The cases must hold some in which the widest line, taken as the room, would break in another way.
        XCTAssertGreaterThan(differ, 0)
        print("S92-LAYOUT boxes=\(cases) differ=\(differ)")
    }

    func testEverySentenceUnderTheWordsIsPlacedInItsMeasuredLines() {
        // The real words in the Mac's system typeface: the sentence's column and the whole block on each
        // screen, at the standard text size, a larger one and the largest.
        let all = OpeningCases.all().map(\.sentence)
        XCTAssertEqual(all.count, 34)
        var cases = 0
        var lines = 0
        for room in [Fit.sentenceWidth, 333, 348, 360, 398] {
            for size in [15.0, 25, 49] {
                for text in all {
                    let seen = sentence(text, size: size, room: room)
                    let label = "\(room) \(size) \(text)"
                    cases += 1
                    lines += seen.tops.count
                    XCTAssertEqual(seen.words.count, Fit.units(text, months: Copy.next.monthsShort).count, label)
                    // No word stands below the height that the sentence measured, or outside its room.
                    for frame in seen.words.values {
                        XCTAssertLessThanOrEqual(frame.maxY, seen.size.height + 0.01, label)
                        XCTAssertLessThanOrEqual(frame.maxX, room + 0.01, label)
                        XCTAssertGreaterThanOrEqual(frame.minX, -0.01, label)
                    }
                }
            }
        }
        XCTAssertEqual(cases, 510)
        print("S92-LAYOUT sentences=\(all.count) cases=\(cases) lines=\(lines)")
    }

    /// What the other three layouts do with a text: `TopLines` and `SentenceAndButton` measure it in the
    /// block's room, as the view file's `fitted` does, and then place it in the size that it measured.
    private final class Fits: @unchecked Sendable {
        var rows: [(ideal: CGSize, measured: CGSize, placed: CGSize)] = []
    }

    private struct MeasureAndPlace: Layout {
        let room: CGFloat
        let fits: Fits

        func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
            fits.rows = subviews.map { view in
                let ideal = view.sizeThatFits(.unspecified)
                let measured = ideal.width <= room ? ideal : view.sizeThatFits(ProposedViewSize(width: room, height: nil))
                return (ideal, measured, view.sizeThatFits(ProposedViewSize(measured)))
            }
            return CGSize(width: room, height: 1)
        }

        func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {}
    }

    func testATextPlacedInTheSizeThatItMeasuredKeepsItsLines() {
        // Every text of the block but the sentence, which has its own layout: the line above, the tag, the big
        // line, the days, the call status and the button's words, at every size that the three settings give.
        var texts = Set<String>()
        for words in OpeningCases.all() {
            texts.formUnion([words.above, words.big, words.callLabel, words.callValue, words.buttonTitle])
            texts.formUnion([words.tag, words.days].compactMap { $0 })
        }
        let all = texts.sorted()
        XCTAssertGreaterThan(all.count, 12)
        var probes = 0
        var wrapped = 0
        for room in [333.0, 348, 360, 398] {
            for size in [13.0, 15, 16, 30, 23, 25, 26, 47, 44, 49, 51, 62] {
                let fits = Fits()
                layOut(MeasureAndPlace(room: room, fits: fits) {
                    ForEach(all, id: \.self) { Text(verbatim: $0).font(.system(size: size)) }
                })
                XCTAssertEqual(fits.rows.count, all.count)
                for (index, row) in fits.rows.enumerated() {
                    let label = "\(room) \(size) \(all[index])"
                    probes += 1
                    if row.ideal.width > room { wrapped += 1 }
                    XCTAssertEqual(row.placed.height, row.measured.height, accuracy: 0.01, label)
                    XCTAssertEqual(row.placed.width, row.measured.width, accuracy: 0.01, label)
                }
            }
        }
        XCTAssertEqual(probes, all.count * 48)
        XCTAssertGreaterThan(wrapped, 0)
        print("S92-LAYOUT texts=\(all.count) probes=\(probes) wrapped=\(wrapped)")
    }

    /// The whole block as the app draws it, at three pixels to a point: how many pixels of ink lie in the left
    /// margin, in the right margin and in the foot under the block. One point of each is left for the edge of a letter.
    private func inkOutside(_ words: OpeningWords, sizes: TextSizes, screen: Double) throws -> (left: Int, right: Int, foot: Int, height: Double) {
        let view = OpeningBlock(words: words, months: Copy.next.monthsShort, sizes: sizes, screen: screen, open: {})
        let renderer = ImageRenderer(content: view)
        renderer.scale = 3
        let image = try XCTUnwrap(renderer.cgImage)
        let width = image.width
        let height = image.height
        XCTAssertEqual(width, Int(screen) * 3)
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
            guard let context = CGContext(
                data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        XCTAssertTrue(drawn)
        let margin = (Int(Fit.margin) - 1) * 3
        let foot = (Int(OpeningBlock.foot) - 1) * 3
        var left = 0
        var right = 0
        var under = 0
        pixels.withUnsafeBufferPointer { buffer in
            for row in 0..<height {
                let start = row * width * 4 + 3
                if row >= height - foot {
                    for column in 0..<width where buffer[start + column * 4] > 16 { under += 1 }
                    continue
                }
                for column in 0..<margin where buffer[start + column * 4] > 16 { left += 1 }
                for column in (width - margin)..<width where buffer[start + column * 4] > 16 { right += 1 }
            }
        }
        return (left, right, under, Double(height) / 3)
    }

    func testNothingIsDrawnInTheMarginsOrTheFootAtAnyTextSize() throws {
        // Every sentence under The words, and four more with long lines above the sentence, on each screen at
        // the standard text size, a larger one and the largest, which are the sizes that the iPhone's settings
        // give the four kinds of text.
        let copy = Copy.next
        func settled(_ names: [DateName], _ away: Int, _ source: DaySource = .estimate) -> OpeningWords {
            let date = SettledDate(date: "2030-05-22", daysAway: away, names: names, source: source)
            return Opening.words(for: NextAnswer(today: "2026-12-23", next: .settled(date), call: .noCloses), copy: copy)
        }
        let all = OpeningCases.all() + [
            settled([.observation, .maturity], 1206), settled([.finalValuation, .maturity], 1, .primary),
            settled([.observation], 0), settled([], 999, .document),
        ]
        XCTAssertEqual(all.count, 38)
        let sizes = [
            TextSizes(small: 13, large: 30, middle: 16, text: 15),
            TextSizes(small: 23, large: 47, middle: 26, text: 25),
            TextSizes(small: 44, large: 62, middle: 51, text: 49),
        ]
        var drawn = 0
        var tallest = 0.0
        for screen in [375.0, 390, 402, 440] {
            for size in sizes {
                for words in all {
                    let ink = try inkOutside(words, sizes: size, screen: screen)
                    let label = "\(screen) \(size.text) \(words.shown)"
                    drawn += 1
                    tallest = max(tallest, ink.height)
                    XCTAssertEqual(ink.left, 0, "left margin: \(label)")
                    XCTAssertEqual(ink.right, 0, "right margin: \(label)")
                    XCTAssertEqual(ink.foot, 0, "foot: \(label)")
                }
            }
        }
        XCTAssertEqual(drawn, 456)
        // The words of Import a terms file at the largest text size are wider than three of the four screens
        // leave room for, so the button must wrap them. This is the width that the test would miss without them.
        let label = NSAttributedString(string: copy.importFile, attributes: [.font: NSFont.systemFont(ofSize: 49)])
        let button = Double(label.size().width) + 16
        XCTAssertEqual([375.0, 390, 402, 440].map { button > $0 - 2 * Fit.margin }, [true, true, true, false])
        print("S92-LAYOUT blocks=\(drawn) tallest=\(Int(tallest)) button=\(Int(button.rounded()))")
    }
}
