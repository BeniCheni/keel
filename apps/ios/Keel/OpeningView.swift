import KeelCoreHost
import SwiftUI

/// The colours of the approved page.
enum Paint {
    static let ground = tone(0x020504)
    static let line = tone(0xCFCBBD)
    static let strong = tone(0xDAD6C8)
    static let quiet = tone(0xB4B0A3)
    static let unknown = tone(0xE3B96D)
    static let estimate = tone(0x8C887D)
    static let outline = tone(0x6A6861)

    private static func tone(_ hex: Int) -> Color {
        Color(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

/// The sizes of the four kinds of text, at the text size in use.
struct TextSizes: Equatable {
    var small: CGFloat = 13
    var large: CGFloat = 30
    var middle: CGFloat = 16
    var text: CGFloat = 15
}

/// The opening screen: the next date of the stored terms file, on the flat dark background.
struct OpeningView: View {
    let words: OpeningWords
    let months: [String]
    let open: () -> Void

    // All text follows the text size set on the iPhone.
    @ScaledMetric(relativeTo: .footnote) private var small: CGFloat = 13
    @ScaledMetric(relativeTo: .title) private var large: CGFloat = 30
    @ScaledMetric(relativeTo: .callout) private var middle: CGFloat = 16
    @ScaledMetric(relativeTo: .subheadline) private var text: CGFloat = 15

    var body: some View {
        GeometryReader { screen in
            // The block stands at the bottom. When it is taller than the screen, the page scrolls.
            ScrollView {
                OpeningBlock(
                    words: words, months: months, sizes: TextSizes(small: small, large: large, middle: middle, text: text),
                    screen: screen.size.width, open: open
                )
                .frame(minHeight: screen.size.height, alignment: .bottomLeading)
            }
        }
        .ignoresSafeArea(.container, edges: .bottom)
        .background(Paint.ground.ignoresSafeArea())
    }
}

/// The block of words and its button, for a screen of a given width.
struct OpeningBlock: View {
    let words: OpeningWords
    let months: [String]
    let sizes: TextSizes
    let screen: CGFloat
    let open: () -> Void

    /// The block ends this far above the bottom of the screen.
    static let foot: CGFloat = 34

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopLines(screen: screen) {
                Text(words.above)
                    .font(.system(size: sizes.small))
                    .foregroundStyle(Paint.line)
                    .layoutValue(key: Part.self, value: .above)
                    .accessibilitySortPriority(7)
                if let tag = words.tag {
                    tagView(tag)
                        .layoutValue(key: Part.self, value: .tag)
                        .accessibilitySortPriority(6)
                }
                Text(words.big)
                    .font(.system(size: sizes.large))
                    .foregroundStyle(Paint.strong)
                    .layoutValue(key: Part.self, value: .big)
                    .accessibilityLabel(Text(words.bigSpoken))
                    .accessibilitySortPriority(5)
                if let days = words.days {
                    Text(days)
                        .font(.system(size: sizes.middle))
                        .foregroundStyle(Paint.line)
                        .layoutValue(key: Part.self, value: .days)
                        .accessibilitySortPriority(4)
                }
            }
            callStatus
                .padding(.top, 12)
                .padding(.horizontal, Fit.margin)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(words.callSpoken))
                .accessibilitySortPriority(3)
            SentenceAndButton(screen: screen) {
                sentence
                    .layoutValue(key: Part.self, value: .sentence)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(Text(words.sentence))
                    .accessibilitySortPriority(2)
                button
                    .layoutValue(key: Part.self, value: .button)
                    .accessibilitySortPriority(1)
            }
            .padding(.top, 3)
        }
        .padding(.bottom, OpeningBlock.foot)
        .frame(width: screen, alignment: .leading)
        .accessibilityElement(children: .contain)
    }

    @ViewBuilder
    private func tagView(_ tag: String) -> some View {
        let label = Text(tag).font(.system(size: sizes.small)).foregroundStyle(Paint.quiet)
        if words.tagIsEstimate {
            // An estimate stands in a dashed outline with fully rounded ends.
            label
                .padding(.horizontal, 5)
                .padding(.vertical, 1)
                .overlay(
                    Capsule()
                        .strokeBorder(Paint.estimate, style: StrokeStyle(lineWidth: 1, dash: [3, 2]))
                )
        } else {
            label
        }
    }

    private var callStatus: some View {
        let label = Text(words.callLabel).font(.system(size: sizes.text)).foregroundStyle(Paint.line)
        let value = Text(words.callValue).font(.system(size: sizes.text)).foregroundStyle(words.callIsUnknown ? Paint.unknown : Paint.strong)
        return ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                label.fixedSize()
                value.fixedSize()
            }
            VStack(alignment: .leading, spacing: 0) {
                label
                value
            }
        }
    }

    /// The sentence, one view for each word, so the fit rules can break its lines. A date counts as one word.
    private var sentence: some View {
        SentenceLines(pitch: sizes.text * 4 / 3) {
            // Two views that only measure the width of a space between words.
            Text(verbatim: Probe.joined).font(.system(size: sizes.text)).hidden().layoutValue(key: Part.self, value: .joined)
            Text(verbatim: Probe.spaced).font(.system(size: sizes.text)).hidden().layoutValue(key: Part.self, value: .spaced)
            ForEach(Array(Fit.units(words.sentence, months: months).enumerated()), id: \.offset) { unit in
                Text(unit.element)
                    .font(.system(size: sizes.text))
                    .foregroundStyle(Paint.quiet)
                    .layoutValue(key: Part.self, value: .word)
            }
        }
    }

    private var button: some View {
        Button(action: open) {
            Text(words.buttonTitle)
                .font(.system(size: sizes.text))
                .foregroundStyle(Paint.line)
                .padding(.horizontal, 8)
                .frame(
                    minWidth: words.button == .importFile ? Fit.importWidth : Fit.wholeTermWidth,
                    minHeight: Fit.buttonHeight
                )
                .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(Paint.outline, lineWidth: 1))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// Two letters with and without a space between them. Their widths differ by one space.
private enum Probe {
    static let letter = Character(UnicodeScalar(110))
    static let joined = String([letter, letter])
    static let spaced = String([letter, Character(UnicodeScalar(32)), letter])
}

/// What a view is to the layout that places it.
enum PartName: Sendable {
    case other
    case above
    case tag
    case big
    case days
    case sentence
    case button
    case word
    case joined
    case spaced
}

struct Part: LayoutValueKey {
    static let defaultValue = PartName.other
}

private extension LayoutSubviews {
    func first(_ name: PartName) -> LayoutSubview? {
        first { $0[Part.self] == name }
    }
}

/// A view's size when it gets at most `room` across. A view wider than the room wraps. Nothing is cut.
private func fitted(_ view: LayoutSubview, room: CGFloat) -> CGSize {
    let ideal = view.sizeThatFits(.unspecified)
    return ideal.width <= room ? ideal : view.sizeThatFits(ProposedViewSize(width: room, height: nil))
}

private func firstBaseline(_ view: LayoutSubview, _ size: CGSize) -> CGFloat {
    view.dimensions(in: ProposedViewSize(size))[VerticalAlignment.firstTextBaseline]
}

private func lastBaseline(_ view: LayoutSubview, _ size: CGSize) -> CGFloat {
    view.dimensions(in: ProposedViewSize(size))[VerticalAlignment.lastTextBaseline]
}

/// The line above with its tag, the big line and the days. The days stand beside the big line
/// if they fit, else at the right end of the line above, else on their own line under the date.
struct TopLines: Layout {
    let screen: CGFloat
    /// Between the line above and the big line.
    private let gap: CGFloat = 6

    private struct Placed {
        var view: LayoutSubview
        var origin: CGPoint
        var size: CGSize
    }

    private func arrange(_ subviews: LayoutSubviews) -> (placed: [Placed], height: CGFloat) {
        let margin = CGFloat(Fit.margin)
        let room = screen - 2 * margin
        var placed: [Placed] = []
        var y: CGFloat = 0
        guard let above = subviews.first(.above), let big = subviews.first(.big) else { return ([], 0) }
        let tag = subviews.first(.tag)
        let days = subviews.first(.days)
        let aboveSize = fitted(above, room: room)
        let tagSize = tag.map { fitted($0, room: room) }
        let bigSize = fitted(big, room: room)
        let daysSize = days.map { fitted($0, room: room) }
        let place = daysSize.map {
            Fit.daysPlace(
                screen: Double(screen), big: Double(big.sizeThatFits(.unspecified).width), days: Double($0.width),
                above: Double(above.sizeThatFits(.unspecified).width), tag: tag.map { Double($0.sizeThatFits(.unspecified).width) }
            )
        }

        // The line above, the tag 8 points after it, and the days at the right end when they stand here.
        var row: [(LayoutSubview, CGFloat, CGSize)] = [(above, margin, aboveSize)]
        var under: (LayoutSubview, CGSize)?
        if let tag, let tagSize {
            if aboveSize.width + CGFloat(Fit.tagGap) + tagSize.width <= room {
                row.append((tag, margin + aboveSize.width + CGFloat(Fit.tagGap), tagSize))
            } else {
                under = (tag, tagSize)
            }
        }
        if place == .lineAbove, let days, let daysSize {
            row.append((days, screen - margin - daysSize.width, daysSize))
        }
        let baseline = row.map { firstBaseline($0.0, $0.2) }.max() ?? 0
        var bottom: CGFloat = 0
        for (view, x, size) in row {
            let top = y + baseline - firstBaseline(view, size)
            placed.append(Placed(view: view, origin: CGPoint(x: x, y: top), size: size))
            bottom = max(bottom, top + size.height)
        }
        y = bottom
        if let under {
            placed.append(Placed(view: under.0, origin: CGPoint(x: margin, y: y + 2), size: under.1))
            y += 2 + under.1.height
        }

        // The big line, and the days beside it on the same baseline.
        y += gap
        if place == .beside, let days, let daysSize {
            let line = max(lastBaseline(big, bigSize), firstBaseline(days, daysSize))
            let bigTop = y + line - lastBaseline(big, bigSize)
            let daysTop = y + line - firstBaseline(days, daysSize)
            placed.append(Placed(view: big, origin: CGPoint(x: margin, y: bigTop), size: bigSize))
            placed.append(Placed(
                view: days, origin: CGPoint(x: margin + bigSize.width + CGFloat(Fit.daysGap), y: daysTop), size: daysSize
            ))
            y = max(bigTop + bigSize.height, daysTop + daysSize.height)
        } else {
            placed.append(Placed(view: big, origin: CGPoint(x: margin, y: y), size: bigSize))
            y += bigSize.height
            if place == .ownLine, let days, let daysSize {
                placed.append(Placed(view: days, origin: CGPoint(x: margin, y: y + 2), size: daysSize))
                y += 2 + daysSize.height
            }
        }
        return (placed, y)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: screen, height: arrange(subviews).height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for item in arrange(subviews).placed {
            item.view.place(
                at: CGPoint(x: bounds.origin.x + item.origin.x, y: bounds.origin.y + item.origin.y),
                anchor: .topLeading, proposal: ProposedViewSize(item.size)
            )
        }
    }
}

/// The words of the sentence in lines, broken by the fit rules: nothing is cut, and the last
/// line does not hold one word alone when another break gives the same number of lines.
struct SentenceLines: Layout {
    /// From the top of one line to the top of the next.
    let pitch: CGFloat

    private struct Lines {
        var rows: [[(view: LayoutSubview, x: CGFloat, size: CGSize)]] = []
        var heights: [CGFloat] = []
        var width: CGFloat = 0
        var widest: CGFloat = 0

        var height: CGFloat {
            heights.reduce(0, +)
        }
    }

    private func arrange(_ subviews: LayoutSubviews, room: CGFloat?) -> Lines {
        let words = subviews.filter { $0[Part.self] == .word }
        let ideal = words.map { $0.sizeThatFits(.unspecified) }
        var space: CGFloat = 0
        if let joined = subviews.first(.joined), let spaced = subviews.first(.spaced) {
            space = max(0, spaced.sizeThatFits(.unspecified).width - joined.sizeThatFits(.unspecified).width)
        }
        var lines = Lines()
        lines.widest = ideal.map(\.width).max() ?? 0
        let across = room ?? .infinity
        let ranges = Fit.lines(widths: ideal.map { Double($0.width) }, space: Double(space), room: Double(across))
        for range in ranges {
            var x: CGFloat = 0
            var row: [(view: LayoutSubview, x: CGFloat, size: CGSize)] = []
            var tall = pitch
            for index in range {
                let size = fitted(words[index], room: across)
                row.append((words[index], x, size))
                x += size.width + space
                tall = max(tall, size.height)
            }
            lines.rows.append(row)
            lines.heights.append(tall)
            lines.width = max(lines.width, x - space)
        }
        return lines
    }

    /// The room that a proposal gives the lines. Measuring and placing both break the lines in it, so the
    /// words are placed in the lines that were measured. The measured width is no room: sums of word widths
    /// in thirds of a point can differ in their last digit, and the widest line would then not fit itself.
    private func room(_ proposal: ProposedViewSize) -> CGFloat? {
        guard let width = proposal.width, width > 0 else { return nil }
        return width
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let lines = arrange(subviews, room: room(proposal))
        // Asked for no width at all, the sentence answers with its widest word.
        if let width = proposal.width, width <= 0 {
            return CGSize(width: lines.widest, height: lines.height)
        }
        return CGSize(width: proposal.width.map { min($0, max(lines.width, 0)) } ?? lines.width, height: lines.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let lines = arrange(subviews, room: room(proposal))
        var y = bounds.origin.y
        for (row, height) in zip(lines.rows, lines.heights) {
            for item in row {
                item.view.place(at: CGPoint(x: bounds.origin.x + item.x, y: y), anchor: .topLeading, proposal: ProposedViewSize(item.size))
            }
            y += height
        }
        for probe in subviews where probe[Part.self] != .word {
            probe.place(at: bounds.origin, anchor: .topLeading, proposal: .unspecified)
        }
    }
}

/// The sentence and the button. The button stands beside the sentence while both columns fit.
/// When they do not, it moves under the sentence, and is never wider than the block.
struct SentenceAndButton: Layout {
    let screen: CGFloat
    /// Between the sentence and the button under it.
    private let under: CGFloat = 16

    private struct Plan {
        var sentence: CGRect = .zero
        var button: CGRect = .zero
        var height: CGFloat = 0
    }

    private func arrange(_ subviews: LayoutSubviews) -> Plan {
        guard let sentence = subviews.first(.sentence), let button = subviews.first(.button) else { return Plan() }
        let margin = CGFloat(Fit.margin)
        let ideal = button.sizeThatFits(.unspecified)
        let widest = sentence.sizeThatFits(ProposedViewSize(width: 0, height: nil)).width
        let beside = Fit.buttonBeside(screen: Double(screen), button: Double(ideal.width), widestWord: Double(widest))
        let room = CGFloat(Fit.sentenceRoom(screen: Double(screen), beside: beside))
        // Under the sentence the button has the block's whole width at most. Wider words wrap inside it.
        let buttonSize = beside ? ideal : fitted(button, room: room)
        let size = sentence.sizeThatFits(ProposedViewSize(width: room, height: nil))
        var plan = Plan()
        if beside {
            // Both end on the same line, so a longer sentence pushes the block up.
            plan.height = max(size.height, buttonSize.height)
            plan.sentence = CGRect(x: margin, y: plan.height - size.height, width: room, height: size.height)
            plan.button = CGRect(
                origin: CGPoint(x: margin + CGFloat(Fit.sentenceWidth + Fit.columnGap), y: plan.height - buttonSize.height),
                size: buttonSize
            )
        } else {
            plan.height = size.height + under + buttonSize.height
            plan.sentence = CGRect(x: margin, y: 0, width: room, height: size.height)
            plan.button = CGRect(origin: CGPoint(x: margin, y: size.height + under), size: buttonSize)
        }
        return plan
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: screen, height: arrange(subviews).height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let plan = arrange(subviews)
        subviews.first(.sentence)?.place(
            at: CGPoint(x: bounds.origin.x + plan.sentence.origin.x, y: bounds.origin.y + plan.sentence.origin.y),
            anchor: .topLeading, proposal: ProposedViewSize(plan.sentence.size)
        )
        subviews.first(.button)?.place(
            at: CGPoint(x: bounds.origin.x + plan.button.origin.x, y: bounds.origin.y + plan.button.origin.y),
            anchor: .topLeading, proposal: ProposedViewSize(plan.button.size)
        )
    }
}
