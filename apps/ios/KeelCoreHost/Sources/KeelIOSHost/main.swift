import Foundation
import KeelCoreHost

struct HostArgs {
    var command = ""
    var bundle = ""
    var inputs = ""
    var reversed = false
    var today = ""
    var instant = ""
}

func parseArgs() -> HostArgs {
    let raw = Array(CommandLine.arguments.dropFirst())
    var index = 0
    var cleaned: [String] = []
    while index < raw.count {
        let arg = raw[index]
        if arg == "-AppleLanguages" || arg == "-AppleLocale" {
            index += 2
            continue
        }
        cleaned.append(arg)
        index += 1
    }
    var args = HostArgs()
    var cursor = 0
    func take() -> String? {
        guard cursor < cleaned.count else { return nil }
        let value = cleaned[cursor]
        cursor += 1
        return value
    }
    args.command = take() ?? ""
    while let flag = take() {
        switch flag {
        case "--bundle":
            args.bundle = take() ?? ""
        case "--inputs":
            args.inputs = take() ?? ""
        case "--reversed":
            args.reversed = true
        case "--today":
            args.today = take() ?? ""
        case "--instant":
            args.instant = take() ?? ""
        default:
            break
        }
    }
    return args
}

func runParity(_ args: HostArgs) throws {
    let source = String(decoding: try ByteRead.data(from: URL(fileURLWithPath: args.bundle)), as: UTF8.self)
    let payload = try ByteRead.data(from: URL(fileURLWithPath: args.inputs))
    guard let rows = try JSONSerialization.jsonObject(with: payload) as? [[String: Any]] else {
        throw CoreError.exception
    }
    let session = try CoreSession(bundleSource: source, reversedComparator: args.reversed)
    let locale = try session.locale()
    print("KEEL v1 locale=\(locale)")
    for row in rows {
        guard let file = row["file"] as? String, let text = row["text"] as? String else { throw CoreError.exception }
        print(try session.parityLine(text: text, file: file, today: args.today))
    }
}

/// Prints the New York day beside the day the device's own calendar and time zone give, so a
/// test can set those for this process and see that the first does not follow them.
func runDay(_ args: HostArgs) throws {
    guard let seconds = Double(args.instant) else { throw CoreError.exception }
    let instant = Date(timeIntervalSince1970: seconds)
    let device = Calendar.current
    let parts = device.dateComponents([.year, .month, .day], from: instant)
    let own = "\(parts.year ?? 0)-\(parts.month ?? 0)-\(parts.day ?? 0)"
    let day = NewYorkDay.iso(at: instant) ?? "none"
    print("KEEL v1 day=\(day) device=\(own) calendar=\(device.identifier) zone=\(TimeZone.current.identifier)")
}

let args = parseArgs()
do {
    if args.command == "parity", !args.today.isEmpty {
        try runParity(args)
    } else if args.command == "day" {
        try runDay(args)
    } else {
        fputs("usage: keel-ios-host parity --bundle PATH --inputs PATH --today DAY | day --instant SECONDS\n", stderr)
        exit(2)
    }
} catch {
    fputs("keel-ios-host failed\n", stderr)
    exit(1)
}
