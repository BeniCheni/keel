import KeelCoreHost

enum Copy {
    static let screen = ScreenCopy(
        fileProvider: "The app stores the file only in its own sandbox. It makes no network request and runs no connector. A file picked from a cloud provider such as iCloud Drive may be downloaded by that provider, outside the app, before the app receives it.",
        disclaimer: """
        keel is information only. It is not investment, tax or legal advice, and it does not recommend buying, selling or holding any security.

        The offering documents for each instrument govern. keel's display of terms, dates, levels and scenarios may be incomplete or wrong, especially where a term is marked as unverified. Any figure labelled ESTIMATE comes from a model or an assumption and is not a forecast or a value.

        keel does not know your full financial situation. Talk to your own advisor before acting on anything it shows.
        """,
        picker: "Import a terms file",
        title: "Keel",
        noFile: "No terms file is imported yet.",
        about: "About",
        arrived: "One terms file arrived.",
        omitted: "No observation, close or alert arrived with this file, so this screen shows no figure.",
        summaryHeading: "Terms summary",
        verifiedFormat: "%d of %d verified",
        unverifiedHeading: "Unverified paths",
        scheduleHeading: "Observation schedule",
        failureRead: "The file could not be read.",
        failureUTF8: "The bytes are not valid UTF-8.",
        failureCore: "The core failed to run.",
        failureInvalid: "The terms are invalid.",
        failureStore: "The file could not be stored with both attributes.",
        diagnostics: [
            "yaml-syntax": "The terms text is not valid YAML",
            "schema-line": "Line 1 is not the schema marker mln-terms/0.1 or mln-terms/0.2",
            "duplicate-key": "This key is repeated in the same mapping",
            "alias": "An anchor or alias is present in the terms text",
            "unknown-key": "This key is not defined by the terms schema",
            "missing-required": "A required field is missing",
            "wrong-type": "This value is the wrong type",
            "out-of-range": "This value is outside the accepted range",
            "invalid-date": "This value is not a real calendar date",
            "unknown-status": "This status is not a known term status",
            "status-fields": "The fields on this term do not match its status",
            "conflict-candidates": "A conflict lists fewer than two candidates",
            "source-missing": "This source is not listed in sources",
            "source-kind": "This source kind does not match the term status",
            "source-path": "This source path is not a portable relative path",
            "schedule-order": "These observation dates are not strictly increasing",
            "cusip-check-digit": "The CUSIP check digit does not match",
            "duplicate-ticker": "This ticker is repeated in the basket",
        ],
        diagnosticFallback: "This code has no message in the app (%@).",
        reasons: [
            "input-unknown": "This input is unknown.",
            "input-conflict": "This input is in conflict.",
            "input-invalid": "This input is not usable.",
            "anchor-after-maturity": "The first call observation is after maturity.",
            "outside-calendar": "This date is outside the calendar.",
            "calendar-collision": "This date collides with an earlier date.",
        ],
        reasonFallback: "This reason has no message in the app (%@).",
        importedLabel: "Imported",
        fileLabel: "File"
    )

    static let stored = StoredCopy(
        notReadable: "keel cannot read the stored terms file right now, so it shows no date.",
        damaged: "The stored terms file is damaged, so keel shows no date.",
        refused: "The stored terms file is not valid in this build, so keel shows no date.",
        lostProtection: "The stored terms file lost its protection, so keel removed it."
    )

    static let next: NextCopy = {
        var copy = NextCopy()
        copy.aboveObservation = "Next observation date"
        copy.aboveFinalValuation = "Final valuation date"
        copy.aboveMaturity = "Maturity date"
        copy.aboveObservationAndMaturity = "Next observation and maturity date"
        copy.aboveFinalValuationAndMaturity = "Final valuation and maturity date"
        copy.aboveNextDate = "Next date"
        copy.aboveNoLater = "These terms have"
        copy.aboveStored = "The stored terms file"
        copy.todayFormat = "Today, %@"
        copy.twoPossible = "Two possible dates"
        copy.possibleFormat = "%@ possible dates"
        copy.notKnown = "Date not known"
        copy.noLater = "No later date"
        copy.cannotRead = "Cannot be read"
        copy.tomorrow = "Tomorrow"
        copy.inDaysFormat = "In %@ days"
        copy.thousands = ","
        copy.tagEstimate = "ESTIMATE"
        copy.tagPrimary = "From a primary source"
        copy.tagDocument = "Unverified: document"
        copy.tagAdvisor = "Unverified: advisor"
        copy.tagUser = "Unverified: your own entry"
        copy.tagAssumed = "Unverified: assumed"
        copy.callLabel = "Call status:"
        copy.notCalled = "NOT CALLED"
        copy.unknown = "UNKNOWN"
        copy.sentenceNotCalled = "The first observation date has not come yet."
        copy.sentenceNoCloses = "No closes yet, so keel cannot tell if the note was called."
        copy.sentenceNoClosesToday = "No closes for today yet, so keel cannot tell if the note is called."
        copy.sentenceFirstUnconfirmed = "The first observation date is not confirmed, so keel cannot tell if the note was called."
        copy.unfitPassedFormat = "The terms file also puts %@ on %@, so keel cannot tell if the note was called."
        copy.openTwoFormat = "The terms file gives two dates, %@ and %@. keel picks neither."
        copy.openMoreFormat = "The terms file gives %@ dates, from %@ to %@. keel picks none."
        copy.observationMissingFormat = "Observation %@ has no date in the terms file, so it may come first."
        copy.finalValuationMissing = "The terms file does not give the final valuation date."
        copy.maturityMissing = "The terms file does not give the maturity date."
        copy.inputConflictFormat = "%@ is in conflict, so keel cannot work out %@."
        copy.inputUnknownFormat = "The terms file does not give %@, so keel cannot work out %@."
        copy.inputInvalidFormat = "%@ is not usable, so keel cannot work out %@."
        copy.outsideCalendarFormat = "keel's calendar does not reach %@, so it cannot work out the observation dates."
        copy.calendarCollision = "Two observation dates fall on the same open day, so keel cannot work out the dates."
        copy.unfitOneFormat = "%@ does not fit the file's other dates."
        copy.unfitMoreFormat = "%@ of them do not fit the file's other dates."
        copy.sameDayTwoFormat = "%@ is on %@ or %@. keel picks neither."
        copy.sameDayMoreFormat = "%@ is on one of %@ dates, from %@ to %@. keel picks none."
        copy.sameDayFinalValuationMissing = "The terms file does not give the final valuation date, which may be this same day."
        copy.clashAfterFormat = "The terms file puts %@ on %@, after %@ on %@."
        copy.clashSameDayFormat = "The terms file puts %@ and %@ on the same day, %@."
        copy.clashPairFormat = "The dates for %@ and %@ do not fit together."
        copy.clashTogether = "The dates in the terms file do not fit together, so keel shows no date."
        copy.nameTrade = "trade"
        copy.nameSettlement = "settlement"
        copy.nameFirstObservation = "the first observation"
        copy.nameObservationFormat = "observation %@"
        copy.nameFinalValuation = "the final valuation"
        copy.nameMaturity = "the maturity"
        copy.startObservationFormat = "Observation %@"
        copy.startFinalValuation = "The final valuation"
        copy.startMaturity = "The maturity"
        copy.inputFirstObservation = "the first observation date"
        copy.inputMaturity = "the maturity date"
        copy.inputFrequency = "the call frequency"
        copy.startInputFirstObservation = "The first observation date"
        copy.startInputMaturity = "The maturity date"
        copy.startInputFrequency = "The call frequency"
        copy.workOutObservationDates = "the observation dates"
        copy.workOutLaterOnes = "the later ones"
        copy.wholeTerm = "Whole term"
        copy.importFile = "Import a terms file"
        copy.leftOutOne = "1 observation date after the final valuation is left out."
        copy.leftOutFormat = "%@ observation dates after the final valuation are left out."
        copy.dateFormat = "%@ %@, %@"
        copy.weekdayDateFormat = "%@, %@"
        copy.monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        copy.monthsFull = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ]
        copy.weekdaysShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        copy.weekdaysFull = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        return copy
    }()
}
