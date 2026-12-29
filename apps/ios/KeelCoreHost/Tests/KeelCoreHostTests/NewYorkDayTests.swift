import Foundation
import XCTest
import KeelCoreHost

/// The day keel passes to the core. The device's own settings are set for a child process, the
/// host program, because a test cannot change them for itself.
final class NewYorkDayTests: XCTestCase {
    private let edges: [(stamp: String, day: String)] = [
        ("2027-03-01T04:59:59Z", "2027-02-28"),
        ("2027-03-01T05:00:00Z", "2027-03-01"),
        ("2027-06-01T03:59:59Z", "2027-05-31"),
        ("2027-06-01T04:00:00Z", "2027-06-01"),
    ]

    private struct Device {
        var zone: String
        var locale: String
        var calendar: String
        var year: Int
    }

    private let devices = [
        Device(zone: "Asia/Tokyo", locale: "en_US", calendar: "gregorian", year: 2027),
        Device(zone: "America/Los_Angeles", locale: "en_US", calendar: "gregorian", year: 2027),
        Device(zone: "Asia/Tokyo", locale: "en_US@calendar=buddhist", calendar: "buddhist", year: 2570),
        Device(zone: "America/Los_Angeles", locale: "en_US@calendar=buddhist", calendar: "buddhist", year: 2570),
        Device(zone: "Asia/Tokyo", locale: "ja_JP@calendar=japanese", calendar: "japanese", year: 9),
        Device(zone: "America/Los_Angeles", locale: "ja_JP@calendar=japanese", calendar: "japanese", year: 9),
    ]

    func testTheDayIsNewYorksOnBothSidesOfMidnightInWinterAndInSummer() throws {
        for edge in edges {
            XCTAssertEqual(NewYorkDay.iso(at: try instant(edge.stamp)), edge.day, edge.stamp)
        }
    }

    func testTheDayIsNewYorksAroundBothClockChanges() throws {
        // The clocks go forward on 2027-03-14 and back on 2027-11-07. Before and after each, midnight in New York
        // is at 05:00 or at 04:00 in Greenwich, and through the rest of November it is at 05:00.
        let changes: [(stamp: String, day: String)] = [
            ("2027-03-14T04:59:59Z", "2027-03-13"), ("2027-03-14T05:00:00Z", "2027-03-14"),
            ("2027-03-15T03:59:59Z", "2027-03-14"), ("2027-03-15T04:00:00Z", "2027-03-15"),
            ("2027-11-07T03:59:59Z", "2027-11-06"), ("2027-11-07T04:00:00Z", "2027-11-07"),
            ("2027-11-08T04:00:00Z", "2027-11-07"), ("2027-11-08T04:59:59Z", "2027-11-07"), ("2027-11-08T05:00:00Z", "2027-11-08"),
            ("2027-11-30T04:59:59Z", "2027-11-29"), ("2027-11-30T05:00:00Z", "2027-11-30"),
            ("2027-12-01T04:59:59Z", "2027-11-30"), ("2027-12-01T05:00:00Z", "2027-12-01"),
        ]
        for change in changes {
            XCTAssertEqual(NewYorkDay.iso(at: try instant(change.stamp)), change.day, change.stamp)
        }
    }

    func testTheDeviceZoneAndCalendarDoNotChangeTheDay() throws {
        let host = try hostBinary()
        var ownDayDiffers = 0
        var ownYearDiffers = 0
        for device in devices {
            for edge in edges {
                let label = "\(device.zone) \(device.locale) \(edge.stamp)"
                let seconds = Int(try instant(edge.stamp).timeIntervalSince1970)
                let fields = try dayLine(host: host, device: device, seconds: seconds)
                XCTAssertEqual(fields["day"], edge.day, label)
                // The settings reached the child process, so the line above was not an accident.
                XCTAssertEqual(fields["zone"], device.zone, label)
                XCTAssertEqual(fields["calendar"], device.calendar, label)
                let own = (fields["device"] ?? "").split(separator: "-").map { Int($0) ?? -1 }
                XCTAssertEqual(own.count, 3, label)
                XCTAssertEqual(own.first, device.year, label)
                let day = edge.day.split(separator: "-").map { Int($0) ?? -1 }
                if own.first != day.first { ownYearDiffers += 1 }
                if Array(own.dropFirst()) != Array(day.dropFirst()) { ownDayDiffers += 1 }
            }
        }
        // Tokyo is a day ahead at 04:59:59Z and Los Angeles a day behind at 05:00:00Z, and the
        // Buddhist and Japanese years are not 2027: a day from the device would have differed.
        XCTAssertEqual(ownDayDiffers, 12)
        XCTAssertEqual(ownYearDiffers, 16)
    }

    func testADeviceWithOtherDigitsStillGivesPlainDigits() throws {
        let device = Device(zone: "Asia/Tokyo", locale: "ar_SA", calendar: "islamic-umalqura", year: 1448)
        let seconds = Int(try instant("2027-03-01T05:00:00Z").timeIntervalSince1970)
        let fields = try dayLine(host: try hostBinary(), device: device, seconds: seconds)
        XCTAssertEqual(fields["day"], "2027-03-01")
        XCTAssertEqual(fields["calendar"], device.calendar)
        XCTAssertTrue((fields["device"] ?? "").hasPrefix("1448-"), fields["device"] ?? "")
    }

    func testAnInstantOutsideTheYearsOneTo9999GivesNoDay() {
        XCTAssertNil(NewYorkDay.iso(at: Date(timeIntervalSince1970: -70_000_000_000)))
        XCTAssertNil(NewYorkDay.iso(at: Date(timeIntervalSince1970: 260_000_000_000)))
        XCTAssertEqual(NewYorkDay.iso(at: Date(timeIntervalSince1970: 0)), "1969-12-31")
    }

    private func instant(_ stamp: String) throws -> Date {
        try XCTUnwrap(ISO8601DateFormatter().date(from: stamp), stamp)
    }

    private func dayLine(host: URL, device: Device, seconds: Int) throws -> [String: String] {
        let process = Process()
        process.executableURL = host
        process.arguments = ["-AppleLocale", device.locale, "day", "--instant", String(seconds)]
        var env = ProcessInfo.processInfo.environment
        env["TZ"] = device.zone
        process.environment = env
        let out = Pipe()
        process.standardOutput = out
        process.standardError = Pipe()
        try process.run()
        let data = out.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        XCTAssertEqual(process.terminationStatus, 0)
        let line = String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
        XCTAssertTrue(line.hasPrefix("KEEL v1 day="), line)
        var fields: [String: String] = [:]
        for part in line.split(separator: " ").dropFirst(2) {
            let pair = part.split(separator: "=", maxSplits: 1).map(String.init)
            if pair.count == 2 { fields[pair[0]] = pair[1] }
        }
        return fields
    }
}
