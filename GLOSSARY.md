# keel glossary

The words keel uses for the note it tracks, the data it reads, and the way it is built. Each entry
says what a word means in this repository and adds no rule of its own. [`AGENTS.md`](AGENTS.md) owns
the rules and the specs in [`docs/specs/`](docs/specs/) are the build authority, so where this file
disagrees with either, they win and this file is wrong.

## The note and its data

**Note**:
A market-linked note: an investment whose payout its terms define from the **closes** of its
**underlyings**, with no exchange price. Milestone 1 tracks one structure, a worst-of autocall
(`autocall-snowball-worst-of`), and `mln` stays as its id in code, schema and package names.
_Avoid_: MLN, product, instrument

**Underlying**:
One of the names, listed in the **terms file** by ticker, whose daily **closes** decide a **note**'s
payout.

**Terms file**:
The YAML file that states one **note**'s terms in the `mln-terms` schema, with a **term status** on
every term. A user's terms files, and the source documents they cite, stay in the **data folder**.

**Term status**:
The provenance every term carries: `primary` (the pricing supplement or final terms), `document` (a
confirmation or statement), `advisor` (an adviser's screenshot or email), `user` (typed, with no
source), `estimate` (an **estimate**), `assumed` (an explicit default), `unknown`, or `conflict`. A
conflict keeps two or more candidates side by side, and nothing picks a winner.

**Estimate**:
The **term status** of a term that a named rule generated, so that no source has confirmed it yet;
the term carries that rule. An estimate is never **verified**, and it is not **model output**.

**Verified**:
Said of a payoff term whose **term status** is `primary`. No other status verifies a term, and a
conflict stays unverified even between two `primary` candidates; keel shows how many of a **note**'s
payoff terms are verified, and the payoff engine calls a result provisional when a payoff term it
reads is unverified.

**Initial level**:
An **underlying**'s starting level in the terms, which each of its **closes** is divided by to give
its **ratio**. It carries a **term status** like any other term.

**Close**:
One **underlying**'s closing value on one date, with its source. keel reads the Close column of a
CSV file, never Adj Close, and uses only a close dated exactly on the date it needs, never one
carried forward or back.

**Ratio**:
An **underlying**'s **close** divided by its **initial level**, rounded by the terms'
performance-rounding rule. keel keeps every ratio as an exact fraction, never as a floating-point
number.

**Worst-of**:
The lowest rounded **ratio** among a **note**'s **underlyings** on one date, and the name that has
it; a tie goes to the first tied name in the terms' order. The **call** and **barrier** tests read
the worst-of.

**Observation date**:
A **note**'s scheduled check: a date on which its terms test the **worst-of**, against the call
level on a call observation date, and against the call level and then the **barrier** on the final
valuation date. The terms list the call observation dates, or keel estimates them by stepping from
the first call observation at the call frequency up to maturity; an estimated date is never
**verified**. The final valuation date is a term of its own, with its own **term status**, and
nothing infers it.

**Next date**:
The earliest of a **note**'s **observation dates**, its final valuation date and its maturity date
that is today or later, as the terms give it or keel's schedule estimates it. keel shows it with
its **term status** when the date is one single day, and says so when it is **not settled** or when
the dates clash. Today counts as ahead, and no **close** is read to find it.

**Possible day**:
A day on which one of a **note**'s dates can fall, given the order that the dates keep: the day
itself for a date with one single day, each candidate that fits for a date in conflict, and every
day that the order leaves for a date that the terms do not give. When keel cannot work out the
later **observation dates**, their possible days run from the day after the first observation's
earliest possible day to the day before the final valuation's latest one. They start with that
earliest day itself when the terms give no first observation date, and end with the maturity's
latest possible day when the terms give no final valuation date. It is a word of the rule behind
the **next date** and never stands on a screen.

**Not settled**:
Said of the **next date** when a date in conflict, or one that the terms do not give, has a
**possible day** from today on and before the earliest date that is one single day. When no date is
one single day, every possible day from today on counts. The later **observation dates** count in
the same way when keel cannot work out their dates. keel then names what is open and shows no day
as the next one. There are two exceptions. When the terms give no final valuation date, an
observation date from keel's schedule still stands as the next date, with ESTIMATE, although a
final valuation could come before it. And when such an observation is alone on the earliest single
day, a possible day of a final valuation date in conflict counts although it has passed, because
that observation exists only if a later candidate is right. It is a word of the rule and never
stands on a screen.

**Call**:
The early end of a **note**: on a call observation date, a **worst-of** at or above the call level
ends it, and it pays its principal plus its **premium**. The terms set the call level, the non-call
months before the first call observation, and how often the call is observed after that.

**Barrier**:
The **ratio** that decides what a **note** repays on the final valuation date when the **worst-of**
is below the call level. The call level is tested first: at or above it, the note pays its principal
plus its **premium**. Below the call level, a worst-of at or above the barrier repays the principal,
and one below it repays the principal times the worst-of ratio. The schema's other below-barrier
choice, physical delivery, is unsupported.

**Barrier observation**:
How the terms observe the **barrier**: `final` (on the final valuation date only), `daily-close` or
`continuous`. The payoff engine supports `final` only, and returns `unsupported` with the reason for
the other two.

**Premium**:
What a **note** pays on top of its principal on a **call**, or on the final valuation date when the
**worst-of** is at or above the call level: its principal times the yearly rate times the months the
terms count to that date, divided by 12, accrued simply and rounded to cents. It snowballs, so a
later call pays more months; compound accrual is unsupported.
_Avoid_: coupon

**Outcome**:
What the payoff engine finds on one **observation date**: `called` or `not-called` on a call
observation date; `final-above-call`, `final-at-or-above-barrier` or `final-below-barrier` on the
final valuation date; or `unknown` when a **close** or **initial level** it needs is missing or in
conflict.

**Mark**:
A dated, sourced value of the **note** itself: a purchase price, a statement price, a dealer bid, a
trade print, or an estimated value a document states. A dollar value appears only when a mark
exists; without one, the value slot reads "No verified mark".

**Model output**:
The result of keel's Monte Carlo simulation, which nothing outside its own package,
`packages/montecarlo`, and the Scenario screen may import. It is always labelled ESTIMATE with its
assumptions, is never a **mark**, and never reaches the value slot, a status or an **alert**.

**Alert**:
One of the twelve alert rules, A1 to A12, in Section 4 of
[`docs/proposals/0001-product-research.md`](docs/proposals/0001-product-research.md), such as
barrier proximity (A1) or stale data (A8). An alert describes state and dates, never advice, and its
footer carries the disclaimer. Its level, Info, Notice, High or Critical, picks its default channel
among those the user enabled, and is not a review **High**. An alert whose inputs are unverified
never goes past the in-app inbox, except A4 (a possible call) and A8 on an observation date.

**End-of-day check**:
keel's evaluation of a **note** and its **alerts** once a day on end-of-day data, so it misses
intraday moves by design. ADR 0007 decides that a headless `check` command, run by an
operating-system scheduler, will run the same alert code as the UI and give the same output for the
same data. Slice S06 builds it; no package has it yet.

**Closes store**:
The SQLite file, specified in [`docs/specs/s04-closes-store.md`](docs/specs/s04-closes-store.md),
that keeps every **close** keel accepts from a CSV file, with its source and import time, in the
**data folder**. It never overwrites or deletes a close, keeps conflicting values side by side, and
flags a possible split without changing any value: a move of more than 40% between an import's
consecutive accepted closes, or between its earliest one and the one eligible close stored before
it. Its code keeps its table names, such as `observations`.
_Avoid_: observation store

**Data folder**:
The user's own folder, in the operating system's app-data location and never under the repository,
that holds their **terms files**, source documents and **closes store**. No agent opens it, and
nothing from it enters the repository.

**Connector**:
An opt-in source of data, such as daily **closes**, that uses the user's own key and makes network
requests. The default configuration has none, and each connector has a provider terms file,
`docs/providers/<id>.md`, reviewed within the last 12 months.

## Building keel

keel's seats record each pass as an elenchus **seat record** at the end of a PR comment, and
elenchus's `status` and `check`, pinned in [`tools/elenchus/`](tools/elenchus/README.md), check
those records against `.elenchus.json`. keel configures no elenchus gate: its **merge gate** is the
one in [`AGENTS.md`](AGENTS.md).
This section only translates keel's review words: each entry gives a word's meaning in keel, then
the term the [elenchus glossary][elenchus] uses for it, or says that none fits.
[`AGENTS.md`](AGENTS.md) owns what each seat and pass does.

**Owner**:
Beni, the human who rules on scope, numbering and forks, rules at **Pass 3**, and merges and tags.
In elenchus terms Beni is the [**Maintainer**][elenchus].

**Planner (PM)**:
The Claude seat that writes slice specs, build prompts, the **Pass 0 brief** and the **Pass 1.5
brief**, and the records, and writes no code. Elenchus: [**Lead**][elenchus]. keel splits that seat:
the PM writes the briefs, and the **Pass 2.5 synthesis** seat gives the synthesis.

**Builder**:
The seat that builds one slice per draft PR and commits every fix that review sends back: Claude
Code by default, Codex on Beni's word for a slice. Elenchus: [**Builder**][elenchus]. The **Pass 1.5
brief** answers the findings, the builder commits the fixes, and **Pass 1.7** is the builder's
record of them.

**Pass 1 reviewer**:
A fresh session from the vendor that did not build the PR, giving the first **cold read**, with
findings only, in one review comment; on a spec PR it is the plan challenge. Elenchus:
[**Reviewer**][elenchus], whose pass is the [**Opener**][elenchus].

**Cold read**:
A read of a PR or of commits by a seat whose vendor wrote none of them; before the **merge gate**,
every commit has one. Elenchus: [**Cold review**][elenchus], which also leaves out earlier
conclusions, while keel's cold read of commits after Pass 1 may see them.

**Pass 2 adjudicator**:
A second fresh session from the vendor that did not build the PR. It reproduces or disproves each
Pass 1 finding, adds its own read, runs Pass M (the reference implementation in `tools/reference`)
on engine PRs, and gives the **cold read** of the builder's commits after Pass 1, with findings
only; on a Codex build, rework that a Pass 2.5 finding sends back gets its cold read from the **Pass
2.5 synthesis** seat instead. Elenchus: a [**Carrying pass**][elenchus], since it carries Pass 1's
findings forward; not the [**Ruling**][elenchus], which is the maintainer's pass and in keel is
**Pass 3**.

**Pass 2.5 synthesis**:
A fresh Claude session, never the PM's or the builder's and never on the builder's model, that
re-runs every number at the head, gives the **cold read** of any Codex commit, writes the executive
brief and evaluates the **merge gate**. Elenchus: [**Synthesis**][elenchus].

**Pass 0 brief**:
The PM's record, `docs/reviews/pr-<N>-pass-0.md`, of what to check, the sealed appendix of the
builder's claims, and whether **fast-track** is allowed. Elenchus: [**Brief**][elenchus].

**Pass 1.5 brief**:
The PM's answer to Pass 1, `docs/reviews/pr-<N>-pass-1.5.md`: accept, contest, or accept and
dispute, for each finding, with every finding that needs a change sent to the **builder** as rework.
The PM posts a **seat record** for it that holds no finding. Elenchus: a [**Brief**][elenchus]
holding each finding's [**Disposition**][elenchus], which in elenchus the builder gives in the
[**Rebuttal**][elenchus]; keel's **Pass 1.7** records the rework without them.

**Pass 1.7**:
The **builder**'s record of its rework, on a PR that runs all six passes and on no other: one PR
comment, posted when a round's last fix commit is green and before any **cold read** of it starts,
whose **seat record** lists every commit since Pass 1's head, or since the last Pass 1.7 record,
that is not on `main`. It is not a review, and it is owed, with an empty list, even where the **Pass
1.5 brief** routes no rework. On a spec PR the PM, who wrote it, posts it. Elenchus:
[**Rebuttal**][elenchus], without the dispositions, which the **Pass 1.5 brief** keeps.

**Pass 3**:
The **owner**'s rulings on contested items and on what the second round of rework leaves open, then
the merge. Elenchus: [**Ruling**][elenchus].

**Merge gate**:
The conditions under which the **Pass 2.5 synthesis** seat may merge a PR itself, once Beni
activates it; until `v0.1.0` ships it runs in shadow mode, and Beni merges every PR. Elenchus:
[**Gate**][elenchus].

**Fast-track**:
A lighter review for a diff of docs, UI copy or tokens outside sensitive paths, allowed only when
the **Pass 0 brief** names it and never for a release or a numbering fork. One **cold read** by the
records and fast-track cold-read seat replaces Passes 1 to 2.5, and who merges does not change.
Elenchus has no equivalent term.

**Records PR**:
A PR that only adds or corrects review records under `docs/reviews/**` and their rows in
`docs/README.md`. `docs/reviews/gate-activation.md` is Beni's record and never lands as a records
PR. A records PR gets one **cold read** and writes no review records of its own, though that cold
read ends with a **seat record**. Elenchus has no equivalent term.

**Seat record**:
The fenced JSON block that ends a pass's PR comment, valid under elenchus's schema v1.2 at the
pinned commit and accepted by `tools/elenchus/validate.mjs` before it is posted. A PR that runs all
six passes has one for each of Passes 0, 1, 1.5, 1.7, 2, 2.5 and 3; the PM posts those of Passes 0,
1.5 and 3, and the **builder** that of **Pass 1.7**. A cold read of a records PR, of a fast-track
PR, or of a spec PR that Beni gives a shorter review, and a fast-track re-read, record as pass `"1"`
(`.claude/skills/keel-pr-review/SKILL.md`, section 7, Records). Elenchus:
[**Seat record**][elenchus].

**Verdict**:
A review seat's conclusion on a PR: "mergeable", "mergeable after fixes" or "not mergeable".
Elenchus: [**Verdict**][elenchus].

**High**:
The top severity of a keel finding, such as a confident falsehood to the reader, a personal-data
leak, a weakened honesty test or a red build. Elenchus: blocking, a value of
[**Severity**][elenchus], since an open High makes the **verdict** "not mergeable". Separately, the
**merge gate** needs every High closed, among its other conditions. It is not an **alert**'s High
level.

**Medium**:
The middle severity, such as a wrong or stale claim in docs or UI copy, a missed edge case or a
layout defect. Elenchus: should-fix, a value of [**Severity**][elenchus]; an open Medium does not by
itself make the **verdict** "not mergeable".

**Low**:
The lowest severity: tidiness, or a comment that overclaims. Elenchus: note, a value of
[**Severity**][elenchus], not the **note** keel tracks.

[elenchus]: https://github.com/BeniCheni/elenchus/blob/d492bccc7c986a357252ed7908bb981432585d9b/GLOSSARY.md
