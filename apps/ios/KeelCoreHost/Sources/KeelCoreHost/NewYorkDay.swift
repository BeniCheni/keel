import Foundation

/// Today's year, month and day in New York, in the Gregorian calendar, whatever calendar,
/// language, region or time zone the device is set to. The core gets this text and no clock.
public enum NewYorkDay {
    public static let zoneName = "America/New_York"

    public static func iso(at instant: Date) -> String? {
        guard let zone = TimeZone(identifier: zoneName) else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.era, .year, .month, .day], from: instant)
        guard parts.era == 1, let year = parts.year, let month = parts.month, let day = parts.day,
              (1...9999).contains(year) else { return nil }
        return padded(year, 4) + "-" + padded(month, 2) + "-" + padded(day, 2)
    }

    private static func padded(_ number: Int, _ width: Int) -> String {
        let digits = String(number)
        return String(repeating: "0", count: max(0, width - digits.count)) + digits
    }
}
