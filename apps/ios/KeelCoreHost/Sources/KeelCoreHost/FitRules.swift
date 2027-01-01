import Foundation

/// The rules for words that do not fit, as plain numbers. The view measures its words and
/// hands their widths in, so tests can go through the rules without a phone.
public enum Fit {
    /// The left and the right edge of the block.
    public static let margin = 21.0
    /// Between the big line and the days beside it.
    public static let daysGap = 11.0
    /// Before the tag, and at least this much before days that stand in the line above.
    public static let tagGap = 8.0
    public static let sentenceWidth = 184.0
    /// Between the sentence and the button beside it.
    public static let columnGap = 14.0
    public static let wholeTermWidth = 92.0
    public static let importWidth = 162.0
    public static let buttonHeight = 44.0

    public enum DaysPlace: Equatable, Sendable {
        case beside
        case lineAbove
        case ownLine
    }

    /// Rule 1: beside the big line if they fit, else at the right end of the line above, else on
    /// their own line under the date.
    public static func daysPlace(screen: Double, big: Double, days: Double, above: Double, tag: Double?) -> DaysPlace {
        let room = screen - 2 * margin
        if big + daysGap + days <= room { return .beside }
        let tagged = above + (tag.map { tagGap + $0 } ?? 0)
        if tagged + tagGap + days <= room { return .lineAbove }
        return .ownLine
    }

    /// Rule 3: the button stands beside the sentence while both columns fit. `button` is the
    /// button's width with its words at the text size in use, and `widestWord` the widest word
    /// of the sentence, a date counting as one word.
    public static func buttonBeside(screen: Double, button: Double, widestWord: Double) -> Bool {
        widestWord <= sentenceWidth && sentenceWidth + columnGap + button <= screen - 2 * margin
    }

    /// The width that the sentence has: its column beside the button, or the whole block.
    public static func sentenceRoom(screen: Double, beside: Bool) -> Double {
        beside ? sentenceWidth : screen - 2 * margin
    }

    /// Rules 4 and 5: the words of a sentence in lines. Nothing is cut: a word wider than the
    /// room gets a line of its own. The last line does not hold one word alone when another
    /// break gives the same number of lines.
    public static func lines(widths: [Double], space: Double, room: Double) -> [Range<Int>] {
        var lines: [Range<Int>] = []
        var start = 0
        var used = 0.0
        for (index, width) in widths.enumerated() {
            if index > start, used + space + width > room {
                lines.append(start..<index)
                start = index
                used = width
            } else {
                used = index == start ? width : used + space + width
            }
        }
        if start < widths.count { lines.append(start..<widths.count) }
        guard lines.count >= 2, let last = lines.last, last.count == 1 else { return lines }
        let before = lines[lines.count - 2]
        // The line before gives its last word, if it keeps one and the two fit together.
        guard before.count >= 2, widths[last.lowerBound - 1] + space + widths[last.lowerBound] <= room else { return lines }
        lines[lines.count - 2] = before.lowerBound..<(before.upperBound - 1)
        lines[lines.count - 1] = (last.lowerBound - 1)..<last.upperBound
        return lines
    }

    /// The words of a sentence, a date counting as one word: "Mar 1, 2027" and "Mar 1, 2027." stay whole.
    public static func units(_ sentence: String, months: [String]) -> [String] {
        let words = sentence.split(separator: " ").map(String.init)
        var units: [String] = []
        var index = 0
        while index < words.count {
            if index + 2 < words.count, months.contains(words[index]), isDay(words[index + 1]), isYear(words[index + 2]) {
                units.append(words[index...index + 2].joined(separator: " "))
                index += 3
            } else {
                units.append(words[index])
                index += 1
            }
        }
        return units
    }

    private static func isDay(_ word: String) -> Bool {
        guard word.hasSuffix(","), let number = Int(word.dropLast()) else { return false }
        return (1...31).contains(number)
    }

    /// The date words write a year without leading zeros, so a year has one to four digits.
    private static func isYear(_ word: String) -> Bool {
        let digits = word.prefix { $0.isNumber }
        return (1...4).contains(digits.count) && word.dropFirst(digits.count).allSatisfy { ".,".contains($0) }
    }
}
