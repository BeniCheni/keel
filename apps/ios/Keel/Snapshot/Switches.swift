import Foundation
import KeelCoreHost

/// The two switches at the start of the Verification build, for runs on the iPhone. They are
/// launch arguments. The normal build has neither.
enum Switches {
    /// The app's clock. In the Verification build a launch argument can start it at a chosen
    /// minute in New York, and it runs on from there. A value that is no such minute gives no
    /// clock at all, so it never passes as today's date.
    static func clock() -> DayClock? {
        #if VERIFICATION
        let name = "--keel-clock-start="
        if let argument = CommandLine.arguments.first(where: { $0.hasPrefix(name) }) {
            let value = String(argument.dropFirst(name.count))
            guard let start = NewYorkDay.instant(local: value) else {
                print("S92-CLOCK refused: the value is no date and time in New York, so the app has no day")
                return nil
            }
            print("S92-CLOCK start=" + value)
            return StartedClock(start: start, pace: SystemClock())
        }
        #endif
        return SystemClock()
    }

    /// In the Verification build a launch argument damages the stored terms file before the app
    /// reads it: bytes that are no text, written in place, so the file keeps its protection.
    static func damage(in folder: URL) {
        #if VERIFICATION
        guard CommandLine.arguments.contains("--keel-damage-terms") else { return }
        let file = SnapshotStore.termsFile(in: folder)
        guard FileManager.default.fileExists(atPath: file.path) else {
            print("S92-DAMAGE nothing stored")
            return
        }
        do {
            try Data([0xFF, 0xFE, 0x00, 0x80]).write(to: file, options: [.completeFileProtection])
            print("S92-DAMAGE done")
        } catch {
            print("S92-DAMAGE failed")
        }
        #endif
    }
}
