import Foundation

/// The app's clock. Tests set the time and move it past midnight.
public protocol DayClock {
    func now() -> Date
}

public struct SystemClock: DayClock {
    public init() {}

    public func now() -> Date {
        Date()
    }
}

/// A clock that starts at a chosen instant and runs on from there at the pace of another clock.
public struct StartedClock: DayClock {
    private let start: Date
    private let since: Date
    private let pace: DayClock

    public init(start: Date, pace: DayClock) {
        self.start = start
        self.pace = pace
        since = pace.now()
    }

    public func now() -> Date {
        start.addingTimeInterval(pace.now().timeIntervalSince(since))
    }
}

extension NewYorkDay {
    /// The instant of a date and a time of day in New York, written as 2026-12-23T12:00. Nil
    /// when the text is not such a date and time, or when New York's clocks skip that minute.
    public static func instant(local text: String) -> Date? {
        let parts = text.split(separator: "T", omittingEmptySubsequences: false).map(String.init)
        guard parts.count == 2, let day = CivilDay(parts[0]) else { return nil }
        let time = Array(parts[1].utf8)
        guard time.count == 5, time[2] == 58, time.allSatisfy({ $0 == 58 || ($0 >= 48 && $0 <= 57) }) else { return nil }
        let hour = Int(time[0] - 48) * 10 + Int(time[1] - 48)
        let minute = Int(time[3] - 48) * 10 + Int(time[4] - 48)
        guard time[0] != 58, time[1] != 58, time[3] != 58, time[4] != 58, hour < 24, minute < 60,
              let zone = TimeZone(identifier: zoneName)
        else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        var wanted = DateComponents()
        wanted.era = 1
        wanted.year = day.year
        wanted.month = day.month
        wanted.day = day.day
        wanted.hour = hour
        wanted.minute = minute
        guard let found = calendar.date(from: wanted) else { return nil }
        // A time that the clocks skip comes back moved, so it is read again and compared.
        let back = calendar.dateComponents([.era, .year, .month, .day, .hour, .minute], from: found)
        guard back.era == 1, back.year == day.year, back.month == day.month, back.day == day.day,
              back.hour == hour, back.minute == minute
        else { return nil }
        return found
    }
}
