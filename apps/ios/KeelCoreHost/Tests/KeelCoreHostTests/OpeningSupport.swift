import XCTest
import KeelCoreHost

/// A clock that a test sets and moves.
final class TestClock: DayClock {
    var instant: Date

    init(_ instant: Date) {
        self.instant = instant
    }

    /// A date and a time of day in New York, as 2026-12-23T12:00.
    convenience init(local: String) throws {
        self.init(try XCTUnwrap(NewYorkDay.instant(local: local), local))
    }

    func set(local: String) throws {
        instant = try XCTUnwrap(NewYorkDay.instant(local: local), local)
    }

    func now() -> Date {
        instant
    }
}

enum Made {
    static func fixture(_ path: String) throws -> Data {
        try ByteRead.data(from: Repo.root().appendingPathComponent("fixtures/synthetic/terms/" + path))
    }

    static func text(_ path: String) throws -> String {
        String(decoding: try fixture(path), as: UTF8.self)
    }

    static func core() throws -> CoreSession {
        let bundle = try ByteRead.data(from: Repo.root().appendingPathComponent("apps/ios/Keel/Resources/core.js"))
        return try CoreSession(bundleSource: String(decoding: bundle, as: UTF8.self))
    }

    /// `minimal.yaml` with one piece of its text changed. The change must be there to make.
    static func minimal(replacing old: String, with new: String) throws -> Data {
        let text = try text("valid/minimal.yaml")
        guard text.components(separatedBy: old).count == 2 else { throw MemoryError.injected }
        return Data(text.replacingOccurrences(of: old, with: new).utf8)
    }

    /// `minimal.yaml` in the schema that takes a final valuation date, with that date from a primary source.
    static func minimal(finalValuation: String) throws -> Data {
        let marked = try minimal(replacing: "schema: mln-terms/0.1", with: "schema: mln-terms/0.2")
        let text = String(decoding: marked, as: UTF8.self)
        let old = "  maturity:\n"
        guard text.components(separatedBy: old).count == 2 else { throw MemoryError.injected }
        let added = "  final_valuation:\n    value: \(finalValuation)\n    status: primary\n    source: supplement\n" + old
        return Data(text.replacingOccurrences(of: old, with: added).utf8)
    }
}
