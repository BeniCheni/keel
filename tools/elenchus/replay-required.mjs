/**
 * What docs/specs/s00.3-seat-records.md requires of the replay, written apart from the cases.
 *
 * replay-cases.mjs builds the reviews and says what each expects. A case that loses its stop, its
 * read-back mark or half of its expectation there, or goes away, would leave a replay that still
 * passes on what is left. So the spec's Replay cases table and its read-back and preflight
 * paragraph are written here a second time, as one list, and the replay sets the cases against it
 * before it runs them: a case, a mark, a stop, a record or a part of a result that one has and the
 * other has not is a difference.
 *
 * One entry is: the case or part; its review's records in the order they are posted, by pass,
 * with `r` after a re-read; the result the spec's table gives it; what its review holds, which
 * those two do not show; and then its marks.
 *   passes, passes: gap, no FAIL        as the table says
 *   FAIL a, b                            `check` prints exactly these rules, with any after `also`
 *   FAIL a on 2#1 to the end             a FAIL of that rule names the first record of Pass 2 from
 *                                        the moment it is posted to the end
 *   NOTICE a, UNVERIFIED a               such a line is printed
 *   status: 1.7                          what `status` names next
 *   after 1.7#1: FAIL a                  what `check` prints right after the first Pass 1.7 record
 *   refused: a, b                        the validator refuses the Pass 1.7 comments for these reasons
 *   readBack                             replayed one record at a time; `allowed` where a preflight
 *                                        meets the one FAIL that Read-back allows
 *   stops                                the records before which the preflight has to stop, each
 *                                        with its FAIL rule and what the validator refuses for
 * The table's 36 rows are here as 93 cases and parts. Case 13b is replayed one record at a time
 * though the spec's paragraph does not name it: it is a review that passes, added beside case 13.
 * Row 17's first half is 16 of them, 17a and 17c to 17q: one for each ordered pair of two different
 * values that `.elenchus.json` lists for one vendor's models or efforts (PAIRS below).
 *
 * What a review holds is written as its story: who builds, and then every commit, move of `main`,
 * note and record in the order they come. `told` reads the same from the built review, from its
 * commits and its records as they are posted and from no mark that a case sets on itself, so a
 * case that is given another review is a difference even where the passes come in the same order
 * and the result is the same. A story says:
 *   Claude build:, Codex build:          whose commits the builder's are
 *   c1, c2                               the branch's commits, in order; `(by the other vendor)`
 *                                        and `(committed by the other vendor)` where the author or
 *                                        the committer is not the builder's
 *   M1                                   `main` moves by one commit
 *   m1                                   a merge of `main` as it then stands into the branch
 *   note                                 a comment that carries no record
 *   1.7(c1..m1 lists c2, m1; F1 fixed)   a record, by its pass, with `r` after a re-read. A Pass
 *                                        1.7 record always says its two SHAs and what it lists.
 *                                        Another record says its SHAs only where they are not
 *                                        both the head, and a list only where it has one
 *   on Codex gpt-6.2-sol high            the record's runtime, requested model and effort, where
 *                                        they are not what AGENTS.md pins for that pass on an
 *                                        ordinary PR of that build (PINNED below)
 *   model not reported, model observed x what the session saw, where it is not what was asked for;
 *   effort observed x                    the same of the effort
 *   opens F1 should-fix, F1 fixed,       what the record's findings say that the last record to
 *   F1 to should-fix, leaves out F1      list them did not; a brief leaves none out
 *   no coverage, skips 1 of 1 files      on Pass 1 and Pass 2.5, where the record does not hold a
 *                                        coverage of every file
 *   posted by x, posted_by x, no verdict another login, another `posted_by`, a field that is missing
 * A story does not say what a record holds in `route`, `verdict` or `reread`, the text around a
 * record, or the SHAs themselves, which differ from review to review.
 *
 * Rows 1 and 31a ask for the same review, one round on an ordinary Claude build under the seats
 * that AGENTS.md pins, so their two stories are one (SAME_REVIEW below).
 *
 * `told` reads each record from the review's own events, and so does everything else here that
 * says what a review holds. `check` and `status` do not: they read the comments that the made-up
 * GitHub serves. `deliveredLine` holds the two together, in every run: the comment served in each
 * record's place is the one its event holds, and the json block that ends it, read with the pinned
 * extractor, says what the record says, field for field.
 */
import { REPO, commentBody, madeUpGitHub } from "./made-up-review.mjs";
import { extractRecord } from "./pinned.mjs";

const ROUND = "0 1 1.5 1.7 2 2.5 3";
const READ = { readBack: true };
const ALLOWED = { readBack: true, allowed: true };

// The stories' common parts: a build with Passes 0, 1 and 1.5, where Pass 1 opens F1; one fix with its record; the three last passes.
const claude = (story) => `Claude build: ${story}`;
const codex = (story) => `Codex build: ${story}`;
const START = "c1 0 1(opens F1 should-fix) 1.5";
const HIGH = "c1 0 1(opens F1 blocking) 1.5";
const FIX = "c2 1.7(c1..c2 lists c2; F1 fixed)";
const ONE = `${START} ${FIX}`;
const END = "2 2.5 3";
// Round two after Pass 2 or Pass 2.5 opens F2: one more fix with its record.
const FIX_TWO = "c3 1.7r(c2..c3 lists c3; F2 fixed)";
// A High that stays open through Pass 2.5: round one's record fixes nothing.
const OPEN_HIGH = `${HIGH} c2 1.7(c1..c2 lists c2) 2 2.5`;
// A redesign that needs no commit: round two's fix, a fresh Pass 1 that opens F3, and the Pass 1.7 record again at the same two SHAs.
const FRESH = `${FIX_TWO} 1r(opens F3 should-fix)`;
const AGAIN = "1.7(c2..c3 lists c3)";
// Seats that a story names.
const SOL = "on Codex gpt-6.2-sol high";
const OPUS_HIGH = "on Claude Code claude-opus-5-6 high";
const OPUS_XHIGH = "on Claude Code claude-opus-5-6 xhigh";
const FABLE_HIGH = "on Claude Code claude-fable-5-2 high";
const FABLE_XHIGH = "on Claude Code claude-fable-5-2 xhigh";
const SONNET = "on Claude Code claude-sonnet-5-6 medium";
const SONNET_HIGH = "on Claude Code claude-sonnet-5-6 high";
const ASTRA_XHIGH = "on Codex gpt-6.3-astra xhigh";

const LIST = [
  ["1", ROUND, "passes", claude(`${ONE} ${END}`), READ],
  ["2", ROUND, "passes", claude(`c1 0 1 1.5 1.7(c1..c1 lists nothing) ${END}`), READ],
  ["3", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes", claude(`${ONE} 2(opens F2 should-fix) ${FIX_TWO} 2r 2.5 3`), READ],
  ["4", "0 1 1.5 1.7 2 2.5 1.7r 2r 2.5r 3", "passes", claude(`${ONE} 2 2.5(opens F2 should-fix) ${FIX_TWO} 2r 2.5r 3`), READ],
  ["5", "0 1 1.5 1.7 1r 1.7r 2 2.5 3", "passes", claude(`${HIGH} ${FIX} 1r(opens F2 should-fix) ${FIX_TWO} ${END}`), READ],
  ["6", "0 1 1.5 1.7 2 2.5 1.7r 2.5r 3", "passes", codex(`${ONE} 2 2.5(opens F2 should-fix) ${FIX_TWO} 2.5r 3`), READ],
  ["7", ROUND, "passes", claude(`${START} M1 c2 m1 1.7(c1..m1 lists c2, m1; F1 fixed) ${END}`), READ],
  ["8", ROUND, "passes; UNVERIFIED route", claude(`${ONE} 2(model not reported) 2.5 3`), READ],
  ["9", "0 1 1.5 1.7 1.7 2 2.5 3", "no FAIL; NOTICE record replacement", claude(`${START} c2 1.7(c1..c2 lists c2) 1.7(c1..c2 lists c2; F1 fixed) ${END}`)],
  ["10", "0 1 1.5 2 2.5 3", "FAIL sequence, sha-chain; status: 1.7", claude(`${START} c2 2(F1 fixed) 2.5 3`)],
  ["11a", ROUND, "FAIL commits", claude(`${START} c2 c3 1.7(c1..c3 lists c3; F1 fixed) ${END}`)],
  ["11b", ROUND, "FAIL commits", claude(`${START} M1 c2 m1 1.7(c1..m1 lists c2; F1 fixed) ${END}`)],
  ["12a", ROUND, "FAIL finding-carry", claude(`${START} c2 1.7(c1..c2 lists c2; leaves out F1) 2(F1 fixed) 2.5 3`)],
  ["12b", ROUND, "FAIL finding-carry", claude(`${ONE} 2(opens F2 note) 2.5(leaves out F2) 3`)],
  ["12c", ROUND, "FAIL finding-carry", claude(`${ONE} 2(leaves out F1) 2.5 3`)],
  ["12d", ROUND, "FAIL finding-carry", claude(`${ONE} 2 2.5 3(leaves out F1)`)],
  ["13", ROUND, "FAIL authors", claude(`${START} c2(by the other vendor) 1.7(c1..c2 lists c2; F1 fixed) ${END}`)],
  ["13b", ROUND, "passes", claude(`${START} c2(committed by the other vendor) 1.7(c1..c2 lists c2; F1 fixed) ${END}`), READ],
  ["13c", ROUND, "FAIL authors; refused: chain-authors", claude(`${START} c2(by the other vendor, committed by the builder's vendor) 1.7(c1..c2 lists c2; F1 fixed) ${END}`)],
  ["14a", ROUND, "FAIL commits", claude(`c1 c2 0(c1..c2 lists c2) 1(opens F1 should-fix) 1.5 c3 1.7(c2..c3 lists c3; F1 fixed) ${END}`)],
  ["14b", ROUND, "FAIL commits", claude(`c1 0 c2(by the other vendor) 1(c1..c2 lists c2; opens F1 should-fix) 1.5 c3 1.7(c2..c3 lists c3; F1 fixed) ${END}`)],
  ["14c", ROUND, "FAIL commits", claude(`c1 0 1(opens F1 should-fix) c2 1.5(c1..c2 lists c2) c3 1.7(c2..c3 lists c3; F1 fixed) ${END}`)],
  ["14d", ROUND, "FAIL commits", claude(`${ONE} c3(by the other vendor) 2(c2..c3 lists c3) 2.5 3`)],
  ["14e", ROUND, "FAIL commits", claude(`${ONE} 2 c3 2.5(c2..c3 lists c3) 3`)],
  ["14f", ROUND, "FAIL commits", claude(`${ONE} 2(lists c2) 2.5 3`)],
  ["15a", ROUND, "FAIL coverage", claude(`c1 0 1(no coverage; opens F1 should-fix) 1.5 ${FIX} ${END}`)],
  ["15b", ROUND, "FAIL coverage", claude(`${ONE} 2 2.5(no coverage) 3`)],
  ["16a", ROUND, "FAIL route", claude(`c1 0(${SOL}) 1(opens F1 should-fix) 1.5 ${FIX} ${END}`)],
  ["16b", ROUND, "FAIL route", claude(`c1 0 1(opens F1 should-fix) 1.5(${SOL}) ${FIX} ${END}`)],
  ["16c", ROUND, "FAIL route", claude(`${ONE} 2 2.5(${SOL}) 3`)],
  ["16d", ROUND, "FAIL route", claude(`${ONE} 2 2.5 3(${SOL})`)],
  ["17a", ROUND, "FAIL route", codex(`${ONE} 2 2.5(model observed claude-sonnet-5-6) 3`)],
  ["17b", ROUND, "FAIL route", claude(`c1 0(on Claude Code claude-haiku-5-5 high) 1(opens F1 should-fix) 1.5 ${FIX} ${END}`)],
  ["17c", ROUND, "FAIL route", claude(`${ONE} 2 2.5(model observed claude-opus-5-6) 3`)],
  ["17d", ROUND, "FAIL route", codex(`c1 0(${OPUS_XHIGH}) 1(${FABLE_XHIGH}; model observed claude-sonnet-5-6; opens F1 should-fix) 1.5(${OPUS_XHIGH}) ${FIX} 2(${FABLE_XHIGH}) 2.5(${FABLE_HIGH}) 3(${OPUS_XHIGH})`)],
  ["17e", ROUND, "FAIL route", claude(`c1 0(model observed claude-fable-5-2) 1(opens F1 should-fix) 1.5 ${FIX} ${END}`)],
  ["17f", ROUND, "FAIL route", claude(`c1 0(${SONNET_HIGH}) 1(opens F1 should-fix) 1.5(${SONNET_HIGH}; model observed claude-fable-5-2) ${FIX} 2 2.5 3(${SONNET_HIGH})`)],
  ["17g", ROUND, "FAIL route", claude(`c1 0(${SONNET_HIGH}) 1(opens F1 should-fix) 1.5(${SONNET_HIGH}) ${FIX} 2 2.5 3(${SONNET_HIGH}; model observed claude-opus-5-6)`)],
  ["17h", ROUND, "FAIL route", claude(`c1 0(${SONNET}; effort observed high) 1(opens F1 should-fix) 1.5(${SONNET}) ${FIX} 2 2.5 3(${SONNET})`)],
  ["17i", ROUND, "FAIL route", claude(`c1 0(${SONNET}) 1(opens F1 should-fix) 1.5(${SONNET}; effort observed xhigh) ${FIX} 2 2.5 3(${SONNET})`)],
  ["17j", ROUND, "FAIL route", codex(`${ONE} 2(effort observed medium) 2.5 3`)],
  ["17k", ROUND, "FAIL route", claude(`${ONE} 2 2.5(effort observed xhigh) 3`)],
  ["17l", ROUND, "FAIL route", claude(`${START} c2 1.7(effort observed medium; c1..c2 lists c2; F1 fixed) ${END}`)],
  ["17m", ROUND, "FAIL route", claude(`c1 0(${OPUS_XHIGH}) 1(${ASTRA_XHIGH}; opens F1 should-fix) 1.5(${OPUS_XHIGH}) c2 1.7(${FABLE_HIGH}; c1..c2 lists c2; F1 fixed) 2 2.5(${OPUS_XHIGH}) 3(${OPUS_XHIGH}; effort observed high)`)],
  ["17n", ROUND, "FAIL route", claude(`c1 0(${OPUS_XHIGH}) 1(${ASTRA_XHIGH}; model observed gpt-6.2-sol; opens F1 should-fix) 1.5(${OPUS_XHIGH}) c2 1.7(${FABLE_HIGH}; c1..c2 lists c2; F1 fixed) 2 2.5(${OPUS_XHIGH}) 3(${OPUS_XHIGH})`)],
  ["17o", ROUND, "FAIL route", claude(`${ONE} 2(model observed gpt-6.3-astra) 2.5 3`)],
  ["17p", ROUND, "FAIL route", codex(`${START} c2 1.7(effort observed xhigh; c1..c2 lists c2; F1 fixed) ${END}`)],
  ["17q", ROUND, "FAIL route", claude(`c1 0(${OPUS_XHIGH}) 1(${ASTRA_XHIGH}; effort observed high; opens F1 should-fix) 1.5(${OPUS_XHIGH}) c2 1.7(${FABLE_HIGH}; c1..c2 lists c2; F1 fixed) 2 2.5(${OPUS_XHIGH}) 3(${OPUS_XHIGH})`)],
  ["18", "0", "NOTICE record_authors; status: 0", claude("c1 0(posted by another-login)")],
  ["18b", ROUND, "FAIL posted_by", claude(`c1 0(posted_by another-login) 1(opens F1 should-fix) 1.5 ${FIX} ${END}`)],
  ["19a", "0 1 1.5 1.7 2 2.5", "FAIL head", claude(`${ONE} 2 2.5 c3`)],
  ["19b", ROUND, "FAIL head", claude(`${ONE} ${END} c3`)],
  ["20", ROUND, "status: 3", claude(`${OPEN_HIGH} 3(F1 to should-fix)`)],
  ["21", "0 1 1.5 1.7 2 2.5 2.5 3", "passes; NOTICE record replacement", claude(`${OPEN_HIGH} 2.5(F1 to should-fix) 3`)],
  ["22a", "0 1 1.5 1.7 2 2r 2.5 3", "passes: gap; refused: chain-end, output-sha", claude(`${ONE} 2(opens F2 should-fix) c3 2r(F2 fixed) 2.5 3`)],
  ["22b", "0 1 1.5 1.7 2 1.7r 2.5 3", "passes: gap", claude(`${ONE} 2(opens F2 should-fix) ${FIX_TWO} 2.5 3`)],
  ["22c", "0 1 1.5 1.7 2 2.5 2.5r 3", "passes: gap; refused: chain-end, output-sha", claude(`${ONE} 2 2.5(opens F2 should-fix) c3 2.5r(F2 fixed) 3`)],
  ["22d", "0 1 1.5 1.7 2 1.7r 1r 2.5 3", "passes: gap", codex(`${ONE} 2(opens F2 blocking) ${FIX_TWO} 1r 2.5 3`)],
  ["23", ROUND, "FAIL sha-chain", claude(`${ONE} 2(opens F2 should-fix) c3 2.5(F2 fixed) 3`)],
  ["24a", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes: gap; after 1.7#1: FAIL commits; refused: chain-commits", claude(`${START} c2 1.7(c1..c2 lists nothing; F1 fixed) 2(opens F2 should-fix) ${FIX_TWO} 2r 2.5 3`), { stops: [["2#1", "commits", "chain-commits"]] }],
  ["24b", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes: gap; after 1.7#1: FAIL authors; refused: chain-authors", claude(`${START} c2(by the other vendor) 1.7(c1..c2 lists c2; F1 fixed) 2(opens F2 should-fix) ${FIX_TWO} 2r 2.5 3`)],
  ["24c", "0 1 1.5 1.7 2 1.7r 2r 2.5 3", "passes: gap; after 1.7#2: no FAIL; refused: chain-link", claude(`${ONE} 2(opens F2 should-fix) c3 c4 1.7r(c3..c4 lists c4; F2 fixed) 2r 2.5 3`)],
  ["24d", ROUND, "passes: gap; after 1.7#1: no FAIL; refused: chain-authors, chain-runtime", claude(`${START} c2(by the other vendor) 1.7(${SOL}; c1..c2 lists c2; F1 fixed) ${END}`)],
  ["24e", "0 1 1.5 1r 1.7 2 2.5 3", "passes: gap; after 1.7#1: no FAIL; refused: chain-start", claude(`${HIGH} c2 1r(F1 fixed; opens F2 should-fix) c3 1.7(c2..c3 lists c3; F2 fixed) ${END}`)],
  ["24f", "0 1 1.5 1r 1.7 2 2.5 3", "passes: gap; after 1.7#1: no FAIL; refused: chain-start", codex(`${HIGH} c2 1r(F1 fixed; opens F2 should-fix) c3 1.7(c2..c3 lists c3; F2 fixed) ${END}`)],
  ["25a", "0 1 1.5 1.7 2 2 2.5 3", "passes; NOTICE record replacement", claude(`${ONE} 2(opens F2 blocking) note 2(F2 fixed) 2.5 3`), READ],
  ["25b", "0 1 1.5 1.7 2 2.5 2.5 3", "passes; NOTICE record replacement", claude(`${ONE} 2 2.5(opens F2 blocking) note 2.5(F2 fixed) 3`), READ],
  ["26a", "0 1 1.5 1.7 2 1.7r 2.5 3", "FAIL schema", claude(`${ONE} 2(opens F2 blocking) 1.7r(c2..c2 lists nothing; F2 fixed) 2.5 3`)],
  ["26b", "0 1 1.5 1.7 2 2.5 2 3", "FAIL schema", claude(`${ONE} 2 2.5(opens F2 blocking) 2(F2 fixed) 3`)],
  ["27a", "0 1 1.5 1.7 2 2.5 3 2.5", "FAIL schema; status: 3", claude(`${OPEN_HIGH} 3(F1 to should-fix) 2.5`)],
  ["27b", ROUND, "passes", claude(`${OPEN_HIGH} 3(F1 fixed)`), READ],
  ["28a", ROUND, "FAIL sha-chain", claude(`c1 0 1(opens F1 should-fix) c2 1.5 c3 1.7(c1..c3 lists c2, c3; F1 fixed) ${END}`)],
  ["28b", ROUND, "passes", claude(`c1 c2 0 1(opens F1 should-fix) 1.5 c3 1.7(c2..c3 lists c3; F1 fixed) ${END}`), READ],
  ["29a", ROUND, "passes: gap", claude(`c1 0 1(skips 1 of 1 files, each with a reason; opens F1 should-fix) 1.5 ${FIX} ${END}`)],
  ["29b", ROUND, "passes: gap", claude(`c1 0 1(${OPUS_HIGH}; opens F1 should-fix) 1.5 ${FIX} 2(${OPUS_HIGH}) 2.5(${OPUS_XHIGH}) 3`)],
  ["30a", "0 0", "FAIL retries; status: 0", claude("c1 0(no verdict) 0(no verdict)")],
  ["30b", "0 0 0", "FAIL retries; status: escalate to Beni", claude("c1 0(no verdict) 0(no verdict) 0(no verdict)")],
  ["31a", ROUND, "passes", claude(`${ONE} ${END}`), READ],
  ["31b", ROUND, "passes", claude(`c1 0(${OPUS_XHIGH}) 1(on Codex gpt-6.3-astra xhigh; opens F1 should-fix) 1.5(${OPUS_XHIGH}) c2 1.7(${FABLE_HIGH}; c1..c2 lists c2; F1 fixed) 2 2.5(${OPUS_XHIGH}) 3(${OPUS_XHIGH})`), READ],
  ["31c", ROUND, "passes", codex(`${ONE} ${END}`), READ],
  ["31d", ROUND, "passes", codex(`c1 0(${OPUS_XHIGH}) 1(${FABLE_XHIGH}; opens F1 should-fix) 1.5(${OPUS_XHIGH}) ${FIX} 2(${FABLE_XHIGH}) 2.5(${FABLE_HIGH}) 3(${OPUS_XHIGH})`), READ],
  ["31e", ROUND, "passes", claude(`c1 0(${SONNET}) 1(opens F1 should-fix) 1.5(${SONNET}) ${FIX} 2 2.5 3(${SONNET})`), READ],
  ["31f", ROUND, "passes", claude(`c1 0(on Cowork claude-opus-5-6 high) 1(opens F1 should-fix) 1.5(on Cowork claude-opus-5-6 high) ${FIX} 2 2.5(on Cowork claude-fable-5-2 high) 3(on Cowork claude-opus-5-6 high)`), READ],
  ["32a", "0 1 1.5 1.7 2 1.7r 1r 1.7 2r 2.5 3", "passes; NOTICE record replacement", claude(`${ONE} 2(opens F2 blocking) ${FRESH} ${AGAIN} 2r 2.5 3`), ALLOWED],
  ["32b", "0 1 1.5 1.7 2 2.5 1.7r 1r 1.7 2r 2.5r 3", "passes; NOTICE record replacement", claude(`${ONE} 2 2.5(opens F2 blocking) ${FRESH} ${AGAIN} 2r 2.5r 3`), ALLOWED],
  ["32c", "0 1 1.5 1.7 2 2.5 1.7r 1r 1.7 2r 2.5r 3", "passes; NOTICE record replacement", codex(`${ONE} 2 2.5(opens F2 blocking) ${FRESH} ${AGAIN} 2r 2.5r 3`), ALLOWED],
  ["32d", "0 1 1.5 1.7 2 2.5 1.7r 1r 2r 2.5r 3", "passes", codex(`${ONE} 2 2.5(opens F2 blocking) ${FIX_TWO} 1r 2r 2.5r 3`), ALLOWED],
  ["33a", "0 1 1.5 1.7 2 1.7r 1r 1.7 2.5 3", "FAIL finding-carry", claude(`${ONE} 2(opens F2 blocking) ${FRESH} ${AGAIN} 2.5 3`), { stops: [["2.5#1", "finding-carry"]] }],
  ["33b", "0 1 1.5 1.7 2 1.7r 1r 1.7r 2r 2.5 3", "FAIL schema; also FAIL finding-carry", claude(`${ONE} 2(opens F2 blocking) ${FRESH} 1.7r(c2..c3 lists c3) 2r 2.5 3`)],
  ["34a", "0 1 1.5 2 1.7 2 2.5 3", "FAIL sequence; FAIL sequence on 2#1 to the end; NOTICE record replacement", claude(`c1 0 1 1.5 2 1.7(c1..c1 lists nothing) ${END}`), { stops: [["2#2", "sequence"]] }],
  ["34b", "0 1 1.5 2 1.7 1.7r 2r 2.5 3", "FAIL sequence; FAIL sequence on 2#1 to the end", claude("c1 0 1 1.5 2(opens F2 should-fix) 1.7(c1..c1 lists nothing) c2 1.7r(c1..c2 lists c2; F2 fixed) 2r 2.5 3"), { stops: [["2#2", "sequence"]] }],
  ["35", "0 1 1.5 1.7 2 1r 1.7r 2r 2.5 3", "FAIL sha-chain; FAIL sha-chain on 1.7#2 to the end", claude(`${ONE} 2(opens F2 blocking) c3 1r(F2 fixed; opens F3 should-fix) c4 1.7r(c2..c4 lists c3, c4; F3 fixed) 2r 2.5 3`), { stops: [["2#2", "sha-chain"]] }],
  ["36", "0 1 1.5 1.7 2 1.7r 1r 2r 2.5 3", "FAIL finding-carry; FAIL finding-carry on 2#1 to the end", claude(`c1 0 1(opens F1 blocking; opens F2 should-fix) 1.5 c2 1.7(c1..c2 lists c2; F2 fixed) 2(leaves out F2) c3 1.7r(c2..c3 lists c3; F1 fixed) 1r 2r 2.5 3`), { stops: [["1#2", "finding-carry"], ["2#2", "finding-carry"]] }],
];

/** The spec's table has this many rows, numbered from 1. */
export const ROWS = 36;

const stopText = ([before, rule, ...refused]) => `before ${before}: FAIL ${rule}${refused.length ? `; refused: ${refused.join(", ")}` : ""}`;

/** The list, one entry per case or part, in the form `stated` gives a built case. */
export const REQUIRED = Object.freeze(LIST.map(([id, records, expect, holds, marks = {}]) => Object.freeze({
  id,
  records,
  expect,
  holds,
  readBack: Boolean(marks.readBack),
  allowed: Boolean(marks.allowed),
  stops: Object.freeze((marks.stops ?? []).map(stopText)),
})));

/** The cases whose rows ask for one and the same review, each pair with why: the list cannot tell them apart, and need not. */
export const SAME_REVIEW = Object.freeze([
  Object.freeze({ ids: Object.freeze(["1", "31a"]), why: "row 1's one round and row 31's ordinary Claude build are the same review: one fix, on a Claude build, under the seats AGENTS.md pins" }),
]);

/**
 * Row 17's first half, pair by pair. `.elenchus.json` lists the models and the efforts that each
 * vendor's seats may ask for, and a record that asks for one of them and reports another of the
 * same list is a `FAIL route`. Each ordered pair has one case, and no two share one: the pair, its
 * case, and the pass of the one record that asks for the first value and reports the second. The
 * case's entry in the list above tells the review whole, with who builds and with that record's
 * seat wherever it is not the one that AGENTS.md pins for its pass on an ordinary PR.
 * The pairs are written here by hand, and so is their number: the replay builds the same pairs
 * from the configuration's own lists (replay-mutants.mjs), and `pairsLine` sets the two against
 * each other, so a model or an effort that the configuration gains or loses is a difference until
 * this table, the count under it and the cases are brought into line.
 */
export const PAIRS = Object.freeze([
  ["claude", "models", "claude-fable-5-2", "claude-opus-5-6", "17c", "2.5"],
  ["claude", "models", "claude-fable-5-2", "claude-sonnet-5-6", "17d", "1"],
  ["claude", "models", "claude-opus-5-6", "claude-fable-5-2", "17e", "0"],
  ["claude", "models", "claude-opus-5-6", "claude-sonnet-5-6", "17a", "2.5"],
  ["claude", "models", "claude-sonnet-5-6", "claude-fable-5-2", "17f", "1.5"],
  ["claude", "models", "claude-sonnet-5-6", "claude-opus-5-6", "17g", "3"],
  ["claude", "efforts", "medium", "high", "17h", "0"],
  ["claude", "efforts", "medium", "xhigh", "17i", "1.5"],
  ["claude", "efforts", "high", "medium", "17j", "2"],
  ["claude", "efforts", "high", "xhigh", "17k", "2.5"],
  ["claude", "efforts", "xhigh", "medium", "17l", "1.7"],
  ["claude", "efforts", "xhigh", "high", "17m", "3"],
  ["codex", "models", "gpt-6.3-astra", "gpt-6.2-sol", "17n", "1"],
  ["codex", "models", "gpt-6.2-sol", "gpt-6.3-astra", "17o", "2"],
  ["codex", "efforts", "high", "xhigh", "17p", "1.7"],
  ["codex", "efforts", "xhigh", "high", "17q", "1"],
].map(([vendor, field, requested, observed, id, pass]) => Object.freeze({ vendor, field, requested, observed, id, pass })));

/**
 * How many pairs each list gives, and how many there are in all: a list of n values gives n times
 * n - 1. `pairsLine` asks for a number under each list that gives pairs and under `all`, whatever
 * names are written here, and for none under a list that gives no pair.
 */
export const PAIR_COUNT = Object.freeze({ "claude models": 6, "claude efforts": 6, "codex models": 2, "codex efforts": 2, all: 16 });

// Whose each runtime is, written here and not read from `.elenchus.json`.
const VENDOR_OF = { "Claude Code": "claude", Cowork: "claude", Codex: "codex" };
const RECORD_FIELD = { models: "model", efforts: "effort" };
const samePair = (one, other) => one.vendor === other.vendor && one.field === other.field && one.requested === other.requested && one.observed === other.observed;
const pairText = ({ vendor, field, requested, observed }) => `${requested} reported as ${observed}, of ${vendor}'s ${field}`;

/** The names a count is written under: each list that the pairs given or the count itself names, and then `all`. */
const countNames = (listed, count) => [...new Set([...listed.map(({ vendor, field }) => `${vendor} ${field}`), ...Object.keys(count).filter((name) => name !== "all")]), "all"];

/** The case that the table names for a pair, if it names one. */
export const pairCase = (pair) => PAIRS.find((row) => samePair(row, pair))?.id;

/** Every record of a built review that reports another model or effort than it asks for, as the table says a pair. */
function mismatches(review) {
  const found = [];
  for (const { pass, record } of recordsOf(review)) {
    for (const [field, name] of Object.entries(RECORD_FIELD)) {
      const value = record[name] ?? {};
      if (value.observed !== value.requested) found.push({ vendor: VENDOR_OF[record.runtime] ?? `the runtime ${record.runtime}`, field, requested: value.requested, observed: value.observed, pass });
    }
  }
  return found;
}

/**
 * The line that sets the pairs the configuration under test gives (`listed`, built from its own
 * lists) against the table and its count, and each case that the table names against its built
 * review: one record of it, of the pass named, asks for the first value and reports the second,
 * under a runtime of that vendor, no other record of it reports anything but what it asks for,
 * and the list above expects `FAIL route` of it and nothing else. No other case holds a record
 * that reports another model or effort than it asks for, so no pair has a second case that the
 * table does not name; a record that reports nothing, as in case 8, is no such record.
 *
 * The mutants run asks the same of the pairs whose mutants it holds (`mutants: true`), so a pair
 * whose mutant is not among them, or is there twice, is a difference too. `pairsEdits` gives the
 * table, the count and the list in place of the ones written here, each with one thing wrong.
 */
export function pairsLine(cases, listed, { mutants = false, list = REQUIRED, table = PAIRS, count = PAIR_COUNT } = {}) {
  const found = [];
  const from = mutants ? "the mutants run" : "the configuration";
  const counted = new Map();
  for (const { vendor, field } of listed) counted.set(`${vendor} ${field}`, (counted.get(`${vendor} ${field}`) ?? 0) + 1);
  // Each list that the pairs given or the count names, and then all of them. The names are not taken from the count alone:
  // a count that is not written, the one of all pairs included, is a difference and not one comparison fewer.
  for (const key of countNames(listed, count)) {
    const got = key === "all" ? listed.length : (counted.get(key) ?? 0);
    const said = key === "all" ? "in all" : `of ${key}`;
    if (!Number.isInteger(count[key])) found.push(`${from} gives ${got} pairs ${said}, and no number is written here for them`);
    else if (got !== count[key]) found.push(`${from} gives ${got} pairs ${said}, and the count written here is ${count[key]}`);
    else if (got === 0 && key !== "all") found.push(`the count written here for ${key} is 0, and a list that gives no pair has no count`);
  }
  for (const [index, pair] of listed.entries()) {
    if (listed.findIndex((other) => samePair(other, pair)) !== index) found.push(`${pairText(pair)}: ${from} gives it more than once`);
    const rows = table.filter((row) => samePair(row, pair));
    if (rows.length !== 1) found.push(`${pairText(pair)}: the table names ${rows.length} cases for it`);
  }
  for (const row of table) {
    if (!listed.some((pair) => samePair(row, pair))) found.push(`${pairText(row)}: the table names case ${row.id} for it, and ${from} gives no such pair`);
    const shared = table.filter((other) => other.id === row.id);
    if (shared.length > 1 && shared[0] === row) found.push(`case ${row.id} is named for ${shared.length} pairs, and each pair has a case of its own`);
    const wanted = list.find(({ id }) => id === row.id);
    if (wanted?.expect !== "FAIL route") found.push(`case ${row.id}: the list expects "${wanted?.expect ?? "nothing, since it has no such case"}" of it, and a pair's case expects "FAIL route"`);
    const item = cases.find(({ id }) => id === row.id);
    if (!item) {
      found.push(`case ${row.id} is named for ${pairText(row)} and is not built`);
      continue;
    }
    const held = mismatches(item.review);
    const said = held.map((one) => `Pass ${one.pass} with ${pairText(one)}`).join("; ") || "no record that reports another value than it asks for";
    if (held.length !== 1 || !samePair(held[0], row) || held[0].pass !== row.pass) found.push(`case ${row.id}: its review holds ${said}, and the table names it for Pass ${row.pass} with ${pairText(row)} alone`);
  }
  for (const item of cases.filter(({ id }) => !table.some((row) => row.id === id))) {
    const held = mismatches(item.review).filter(({ observed }) => observed !== null);
    if (held.length) found.push(`case ${item.id}: its review holds ${held.map((one) => `Pass ${one.pass} with ${pairText(one)}`).join("; ")}, and the table does not name it`);
  }
  const each = Object.entries(count).filter(([key]) => key !== "all").map(([key, wanted]) => `${wanted} of ${key}`).join(", ");
  return {
    ok: found.length === 0,
    // What the mutants run reads to know this line among the others: its label is for the reader.
    pairs: true,
    label: mutants
      ? "mutants: the pairs of listed values whose mutants this run holds, set against the pairs written apart from them, their count and the one case named for each"
      : "spec: each ordered pair of two different values that the configuration lists for one vendor's models or efforts, set against the pairs written apart from it, their count and the one case named for each",
    expected: `${count.all} pairs (${each}), each ${mutants ? "once and " : ""}with a case of its own, in which one record, of the pass named, asks for the first value and reports the second, and no other record reports anything but what it asks for; no other case holds such a record`,
    got: `${found.length} differ`,
    output: found.join("\n"),
  };
}

/** The same review with one record's model or effort given another reported value. Nothing is run on it. */
const reporting = (review, event, name, observed) => Object.create(review, {
  events: { value: review.events.map((one) => (one === event ? { ...one, record: { ...one.record, [name]: { ...one.record[name], observed } } } : one)) },
});

/**
 * What `pairsLine` reads, with one thing wrong at a time: the pairs it is given, the table, the
 * count, one too many and then taken out, the list's result for a pair's case, and the cases
 * themselves. Each has to be a difference on that line, so each thing it says it holds is shown
 * to be held. Each edit is { kind, name, cases, listed, against }, where `against` is what the
 * line takes in place of the table, the count or the list written here; no built case is changed,
 * only copied. Nothing is run.
 */
export function pairsEdits(cases, listed, list = REQUIRED) {
  const edits = [];
  const edit = (kind, name, { to = cases, given = listed, ...against } = {}) => edits.push({ kind, name, cases: to, listed: given, against: { list, ...against } });
  const swap = (item, to) => cases.map((one) => (one === item ? to : one));
  for (const pair of listed) {
    edit("a pair left out of the pairs given", `without ${pairText(pair)}`, { given: listed.filter((one) => one !== pair) });
    edit("a pair given twice", `${pairText(pair)} twice`, { given: [...listed, pair] });
  }
  edit("a pair given that the table does not name", "high reported as low, of claude's efforts", { given: [...listed, { vendor: "claude", field: "efforts", requested: "high", observed: "low" }] });
  // The counts are named as the line names them, from the pairs given too, so a count that is not written still has its edits.
  for (const key of countNames(listed, PAIR_COUNT)) {
    const said = `the count of ${key === "all" ? "all pairs" : key}`;
    edit("a count that is one too many", said, { count: { ...PAIR_COUNT, [key]: PAIR_COUNT[key] + 1 } });
    edit("a count taken out", `without ${said}`, { count: without(PAIR_COUNT, key) });
  }
  for (const [index, row] of PAIRS.entries()) {
    const said = `case ${row.id}, for ${pairText(row)}`;
    const next = PAIRS[(index + 1) % PAIRS.length];
    edit("a row taken out of the table", `without the row of ${said}`, { table: PAIRS.filter((one) => one !== row) });
    edit("a row that names another row's case", `${said}, naming case ${next.id}`, { table: PAIRS.map((one) => (one === row ? { ...row, id: next.id } : one)) });
    edit("a row that names another pass", `${said}, on Pass ${row.pass === "2" ? "1" : "2"}`, { table: PAIRS.map((one) => (one === row ? { ...row, pass: row.pass === "2" ? "1" : "2" } : one)) });
    edit("another result in the list for a pair's case", `${said}, expected to pass`, { list: list.map((one) => (one.id === row.id ? { ...one, expect: "passes" } : one)) });
    const item = cases.find(({ id }) => id === row.id);
    if (!item) throw new Error(`pairsEdits: case ${row.id} is named for a pair and is not built`);
    const records = recordsOf(item.review);
    const [name, own] = [RECORD_FIELD[row.field], records.find((event) => event.pass === row.pass)];
    const other = records.find((event) => event !== own);
    if (!own || !other) throw new Error(`pairsEdits: case ${row.id} lacks a record of Pass ${row.pass}, or any other`);
    edit("a pair's case taken out", `without ${said}`, { to: cases.filter((one) => one !== item) });
    edit("a pair's case that reports what it asks for", said, { to: swap(item, { ...item, review: reporting(item.review, own, name, own.record[name].requested) }) });
    edit("a pair's case with a second record that reports another value", `${said}, in its record of Pass ${other.pass} too`, { to: swap(item, { ...item, review: reporting(item.review, other, "effort", "a made-up effort") }) });
    edit("a second case that holds a pair's mismatch", `${said}, built once more as a case the table does not name`, { to: [...cases, { ...item, id: `${row.id}, again` }] });
  }
  return edits;
}

const say = (value) => JSON.stringify(value) ?? "nothing";
const plain = (value) => value !== null && typeof value === "object";
/** Every field in which what a served comment says is not what the record says, each with its path. */
function apart(served, held, path = []) {
  if (plain(served) && plain(held) && Array.isArray(served) === Array.isArray(held)) {
    return [...new Set([...Object.keys(served), ...Object.keys(held)])].flatMap((key) => apart(served[key], held[key], [...path, key]));
  }
  return Object.is(served, held) ? [] : [`${path.join(".") || "the record"} is ${say(served)} in the comment served, and ${say(held)} in the record`];
}
const posts = (event) => event.kind === "record" || event.kind === "note";
/** How many records the list holds, over all its cases and parts. */
const recordsIn = (list) => list.reduce((sum, { records }) => sum + records.split(" ").filter(Boolean).length, 0);

/**
 * The line that holds what the made-up GitHub serves to what each review's events hold. The story
 * of a review, the pairs' line, the validator's own comments and the judge's look for the record
 * that a FAIL names all read an event: its record, its comment and its address. `check` and
 * `status` read the comments that the made-up GitHub serves, so a comment that says something
 * else than its record would be judged by one and told by the other. For every built case, at the
 * end of its review:
 *   each record and each note, and no other event, adds one comment to the ones that stand;
 *   the comment served in a record's place is the very one its event holds, at the address its
 *   event names;
 *   the json block that ends it, read with the pinned extractor, is JSON and says what the record
 *   says, field for field;
 *   a note is served with no such block; and as many comments are served as the events post.
 * The records compared are as many as the list holds, so a case or a record that this line does
 * not reach is a difference too. A case whose review throws when asked for its state marks the
 * line as a run that threw, where nothing else differs.
 */
export async function deliveredLine(cases, list = REQUIRED) {
  const found = [];
  const thrown = [];
  let compared = 0;
  for (const { id, review } of cases) {
    const here = [];
    try {
      const served = await madeUpGitHub(review.at()).get(`/repos/${REPO}/issues/${review.pr}/comments?per_page=100`);
      const all = recordsOf(review);
      let stand = review.start.comments;
      for (const [index, event] of review.events.entries()) {
        const what = event.kind === "record" ? `record ${all.indexOf(event) + 1} of ${all.length}, of Pass ${event.pass}` : `event ${index + 1} of ${review.events.length}`;
        const adds = posts(event) ? 1 : 0;
        if (event.after.comments !== stand + adds) here.push(`${what}: ${event.after.comments} comments stand after it and ${stand} before it, and it posts ${adds}`);
        stand = event.after.comments;
        if (!adds) continue;
        const comment = served[stand - 1];
        if (event.kind === "record") compared += 1;
        if (!comment) {
          here.push(`${what}: no comment is served in its place`);
          continue;
        }
        const raw = extractRecord(comment.body);
        if (event.kind === "note") {
          if (raw !== null) here.push(`${what}: it is a note, and the comment served in its place ends with a json block`);
          continue;
        }
        if (comment !== event.comment) here.push(`${what}: the comment served in its place is not the one its event holds`);
        if (comment.html_url !== event.url) here.push(`${what}: its event names ${event.url}, and the comment served in its place is ${comment.html_url}`);
        if (raw === null) {
          here.push(`${what}: the comment served ends with no json block`);
          continue;
        }
        let said;
        try {
          said = JSON.parse(raw);
        } catch {
          here.push(`${what}: the json block of the comment served is not JSON`);
          continue;
        }
        here.push(...apart(said, event.record).map((text) => `${what}: ${text}`));
      }
      if (served.length !== stand) here.push(`${served.length} comments are served, and its events post ${stand}`);
    } catch (error) {
      thrown.push(`case ${id}: error: ${error.message}`);
    }
    found.push(...here.map((text) => `case ${id}: ${text}`));
  }
  const wanted = recordsIn(list);
  // Not counted where a review threw: its records were not reached, and the line says that.
  if (thrown.length === 0 && compared !== wanted) found.push(`${compared} records are compared, and the list holds ${wanted}`);
  return {
    ok: found.length + thrown.length === 0,
    ...(thrown.length && found.length === 0 ? { threw: true } : {}),
    // What a run reads to know that it made this line: its label is for the reader.
    delivered: true,
    label: "cases: each comment as the made-up GitHub serves it at the end of its review, its record read with the pinned extractor, set against the events that the review's story is told from",
    expected: `${wanted} records of ${list.length} cases and parts, each served in its place as the comment its event holds, with a json block that says what the record says, field for field; a note served with no record; no other comment`,
    got: `${found.length + thrown.length} differ`,
    output: [...found, ...thrown].join("\n"),
  };
}

/**
 * The line that holds a run of the reviews to having made `deliveredLine`, once. Every other line
 * of a run reads the events or what `check` prints, and none would show that line gone.
 */
export function deliveredOnceLine(lines) {
  const made = lines.filter((line) => line.delivered).length;
  return {
    ok: made === 1,
    label: "run: the line that holds the comments served to the events, among the lines of this run of the reviews",
    expected: "there once",
    got: `there ${made} times`,
    output: "",
  };
}

/** The same review with other comments served, and other events, in place of its own. Nothing is run on it. */
const serving = (review, comments, events = review.events) => Object.create(review, { comments: { value: comments }, events: { value: events } });
/** An event with as many more comments standing after it. */
const later = (event, more) => ({ ...event, after: { ...event.after, comments: event.after.comments + more } });

/**
 * What `deliveredLine` reads, with one thing wrong at a time, for each record of each built case:
 * the comment served in its place says another reported model, asks for another effort, lacks a
 * field or holds one more, has no json block or one that is not JSON, while the record that the
 * story is told from stays as it is and its event holds that comment; the comment served is a copy
 * of the one its event holds; its event names another address; its comment is not served; a
 * comment that no event posts is served before it; and the record is left out with its comment,
 * so that what is left agrees and only the count differs. And for each note, the comment served
 * in its place carries a record. Each has to be a difference on that line. Each edit is
 * { kind, name, cases }; no built case is changed, only copied.
 */
export function deliveredEdits(cases) {
  const edits = [];
  for (const item of cases) {
    const { review } = item;
    const all = recordsOf(review);
    const edit = (kind, name, comments, events) => edits.push({ kind, name: `case ${item.id}, ${name}`, cases: cases.map((one) => (one === item ? { ...item, review: serving(review, comments, events) } : one)) });
    for (const event of review.events.filter(posts)) {
      const at = review.events.indexOf(event);
      const own = review.comments[event.after.comments - 1];
      if (event.kind === "note") {
        const other = all[0];
        if (!other) throw new Error(`deliveredEdits: case ${item.id} has a note and no record`);
        edit("a note served with a record in it", `the note that is event ${at + 1} of ${review.events.length}`, review.comments.map((one) => (one === own ? { ...own, body: other.comment.body } : one)));
        continue;
      }
      const { record } = event;
      const said = `record ${all.indexOf(event) + 1} of ${all.length}, of Pass ${event.pass}`;
      // The comment with another body, served in its place and held by its event, as an edit of the comment in place would leave it.
      const bodied = (kind, body) => {
        const comment = { ...own, body };
        edit(kind, said, review.comments.map((one) => (one === own ? comment : one)), review.events.map((one) => (one === event ? { ...event, comment } : one)));
      };
      const saying = (kind, changed) => bodied(kind, commentBody(event.pass, changed));
      const last = Object.keys(record).at(-1);
      saying("a comment served that reports another model than its record", { ...record, model: { ...record.model, observed: "a-made-up-model" } });
      saying("a comment served that asks for another effort than its record", { ...record, effort: { ...record.effort, requested: "a-made-up-effort" } });
      saying("a comment served without a field of its record", without(record, last));
      saying("a comment served with a field that its record has not", { ...record, made_up: true });
      bodied("a comment served with no json block", `Made-up Pass ${event.pass} comment for the replay, without its record.\n`);
      bodied("a comment served whose json block is not JSON", `Made-up Pass ${event.pass} comment for the replay.\n\n\`\`\`json\n{\n\`\`\`\n`);
      edit("a comment served that is a copy of the one its event holds", said, review.comments.map((one) => (one === own ? { ...own } : one)));
      edit("a record whose event names another address than its comment's", said, review.comments, review.events.map((one) => (one === event ? { ...event, url: `${event.url}-made-up` } : one)));
      edit("a record's comment that is not served", said, review.comments.filter((one) => one !== own));
      const stray = { ...own, id: own.id + 5000, html_url: `${own.html_url}-stray`, body: "Made-up comment that no event posts.\n" };
      edit("a comment served that no event posts", `before ${said}`, review.comments.flatMap((one) => (one === own ? [stray, own] : [one])), review.events.map((one, index) => (index >= at ? later(one, 1) : one)));
      edit("a record left out with its comment", said, review.comments.filter((one) => one !== own), review.events.flatMap((one, index) => (index === at ? [] : [index > at ? later(one, -1) : one])));
    }
  }
  return edits;
}

// The lists that `observedLine` reads. `observedEdits` and `unlistedName` do not read this: each writes the two out
// itself, so that a list cut here leaves edits of it that the line no longer notices.
const LISTS = ["models", "efforts"];

/**
 * The line that holds each model and each effort that a configuration lists to one report: a seat
 * that asks for it may report that value, and no other. It says how many values it read, list by
 * list, so that a list it stops reading changes what it prints. `check` sets what a record reports
 * against what the configuration accepts for the value it asked for, so a second value there lets
 * a seat that ran on something else pass. Where that second value is another listed one, the
 * pair's own case shows it. Where no list holds it, such as a model that the seats have moved off,
 * no case reports it for a listed request, and this line is what holds the configuration. It reads
 * the configuration as written, before elenchus parses it.
 */
export function observedLine(config) {
  const found = [];
  const read = [];
  let listed = 0;
  for (const [vendor, lists] of Object.entries(config.vendors ?? {})) {
    for (const field of LISTS) {
      read.push(`${Object.keys(lists[field] ?? {}).length} of ${vendor}'s ${field}`);
      for (const [requested, accepted] of Object.entries(lists[field] ?? {})) {
        listed += 1;
        if (!Array.isArray(accepted)) found.push(`${requested}, of ${vendor}'s ${field}: what a seat may report for it is not a list`);
        else if (accepted.length !== 1 || accepted[0] !== requested) found.push(`${requested}, of ${vendor}'s ${field}: a seat may report ${accepted.join(", or ") || "nothing"}`);
      }
    }
  }
  if (listed === 0) found.push("the configuration lists no model and no effort");
  return {
    ok: found.length === 0,
    label: "configuration: what a seat may report for each model and each effort that it may ask for",
    expected: `that value itself, and no other, for each of ${listed} listed values (${read.join(", ")})`,
    got: `${found.length} differ`,
    output: found.join("\n"),
  };
}

/**
 * A configuration with one thing wrong in what a seat may report for one listed value, one at a
 * time: a second value that the same list holds, a second value that no list holds, another
 * listed value in its place, and nothing at all. The first and the third are made only where the
 * list holds another value. Each has to be a difference on `observedLine`, and none leaves the
 * configuration as it was. Each edit is { kind, name, config }, a copy: the configuration given
 * is not changed. The lists are written out here and not read from `LISTS`, which the line reads.
 * The second value that no list holds is built for the configuration given (`unlistedName`), and
 * before each such edit is made it is looked up again in every list of that configuration: if one
 * holds it, this throws, since the edit would no longer be what its name says.
 */
export function observedEdits(config) {
  const edits = [];
  const unlisted = unlistedName(config);
  for (const [vendor, lists] of Object.entries(config.vendors ?? {})) {
    for (const field of ["models", "efforts"]) {
      const values = Object.keys(lists[field] ?? {});
      for (const [index, requested] of values.entries()) {
        const edit = (kind, said, accepted) => {
          const copy = structuredClone(config);
          copy.vendors[vendor][field][requested] = accepted;
          edits.push({ kind, name: `${requested}, of ${vendor}'s ${field}, ${said}`, config: copy });
        };
        const next = values[(index + 1) % values.length];
        for (const other of values.filter((value) => value !== requested)) edit("a second value that the same list holds", `reported as ${other} too`, [requested, other]);
        if (listsHolding(config, unlisted).length) throw new Error(`the value ${unlisted}, built as one that no list holds, is held by ${listsHolding(config, unlisted).join(" and ")}`);
        edit("a second value that no list holds", "reported as a made-up value too", [requested, unlisted]);
        // A list of one value has no other: the value after it is the value itself, and putting it in its place would change nothing.
        if (next !== requested) edit("another listed value in its place", `reported as ${next} alone`, [next]);
        edit("nothing in its place", "reported as nothing", []);
      }
    }
  }
  return edits;
}

/** The lists of a configuration that hold a value, as one a seat may ask for or as one it may report: "claude's models" and the like. */
export function listsHolding(config, value) {
  const holding = [];
  for (const [vendor, lists] of Object.entries(config.vendors ?? {})) {
    for (const field of ["models", "efforts"]) {
      const entries = Object.entries(lists[field] ?? {});
      if (entries.some(([requested, accepted]) => requested === value || (Array.isArray(accepted) && accepted.includes(value)))) holding.push(`${vendor}'s ${field}`);
    }
  }
  return holding;
}

/**
 * A name that no list of the configuration holds: `a-made-up-value`, or that name with `-more`
 * added until none of the values written in the configuration's lists is it. It does not ask
 * `listsHolding`, so that the look-up before each edit is a second reading and not the same one.
 */
export function unlistedName(config) {
  const written = new Set(Object.values(config.vendors ?? {}).flatMap((lists) => ["models", "efforts"].flatMap((field) => Object.entries(lists[field] ?? {}).flatMap(([requested, accepted]) => [requested, ...(Array.isArray(accepted) ? accepted : [])]))));
  let name = "a-made-up-value";
  while (written.has(name)) name += "-more";
  return name;
}

// What keel's rules ask of every record, written here and not read from the cases or from `.elenchus.json`.
const POSTED_BY = "BeniCheni";
const COVERED = ["1", "2.5"];
const BRIEFS = ["0", "1.5"];
const FIELDS = ["pr", "pass", "runtime", "model", "effort", "route", "input_sha", "output_sha", "commits", "findings", "verdict"];
// The seats AGENTS.md pins for each pass on an ordinary PR, by who builds: runtime, requested model and effort.
const PM = "Claude Code claude-opus-5-6 high";
const PINNED = {
  claude: { "0": PM, "1": "Codex gpt-6.2-sol high", "1.5": PM, "1.7": "Claude Code claude-opus-5-6 xhigh", "2": "Codex gpt-6.2-sol high", "2.5": "Claude Code claude-fable-5-2 high", "3": PM },
  codex: { "0": PM, "1": PM, "1.5": PM, "1.7": "Codex gpt-6.2-sol high", "2": PM, "2.5": PM, "3": PM },
};

/**
 * What a built review holds, as its story (the header says how one reads). Everything here is
 * read from the review's own commits and from its records as they are posted.
 */
export function told(review) {
  const names = new Map([[review.start.main, "M0"]]);
  const count = { c: 0, m: 0, M: 0 };
  const name = (sha) => names.get(sha) ?? "a commit the review does not hold";
  const whose = (identity) => (identity === review.identities[review.build] ? "the builder's vendor" : identity === review.identities[review.other] ? "the other vendor" : identity);
  // Each finding as the last record to list it gave it.
  const known = new Map();
  const record = (event) => {
    const { pass, record: held, comment } = event;
    const said = [];
    const seat = `${held.runtime} ${held.model?.requested} ${held.effort?.requested}`;
    if (seat !== PINNED[review.build]?.[pass]) said.push(`on ${seat}`);
    for (const field of ["model", "effort"]) {
      const value = held[field] ?? {};
      if (value.observed === null) said.push(`${field} not reported`);
      else if (value.observed !== value.requested) said.push(`${field} observed ${value.observed}`);
      if (value.source !== (value.observed === null ? "not reported" : "session")) said.push(`${field} source ${value.source}`);
    }
    const lists = !Array.isArray(held.commits) ? "no list of commits" : held.commits.length ? `lists ${held.commits.map(name).join(", ")}` : "lists nothing";
    const atHead = held.input_sha === held.output_sha && held.output_sha === event.after.head;
    const span = [...(pass === "1.7" || !atHead ? [`${name(held.input_sha)}..${name(held.output_sha)}`] : []), ...(pass === "1.7" || lists !== "lists nothing" ? [lists] : [])];
    if (span.length) said.push(span.join(" "));
    const { coverage } = held;
    if (coverage === undefined || coverage === null) {
      if (COVERED.includes(pass)) said.push("no coverage");
    } else {
      if (!COVERED.includes(pass)) said.push("a coverage");
      const skipped = Array.isArray(coverage.skipped) ? coverage.skipped : [];
      if (skipped.length) said.push(`skips ${skipped.length} of ${coverage.total} files${skipped.every(({ reason }) => typeof reason === "string" && reason !== "") ? ", each with a reason" : ""}`);
      else if (coverage.reviewed !== coverage.total) said.push(`reviews ${coverage.reviewed} of ${coverage.total} files`);
    }
    if (Array.isArray(held.findings)) {
      for (const { id, severity, status } of held.findings) {
        const before = known.get(id);
        if (!before) said.push(`opens ${id} ${severity}${status === "open" ? "" : ` as ${status}`}`);
        else {
          if (before.severity !== severity) said.push(`${id} to ${severity}`);
          if (before.status !== status) said.push(`${id} ${status}`);
        }
        known.set(id, { severity, status });
      }
      if (!BRIEFS.includes(pass)) for (const id of known.keys()) if (!held.findings.some((finding) => finding.id === id)) said.push(`leaves out ${id}`);
    }
    if (comment.user.login !== POSTED_BY) said.push(`posted by ${comment.user.login}`);
    if (held.posted_by !== POSTED_BY) said.push(`posted_by ${held.posted_by}`);
    if (held.pr !== review.pr) said.push(`of PR ${held.pr}`);
    for (const field of FIELDS) if (held[field] === undefined) said.push(`no ${field}`);
    return `${pass}${event.reread ? "r" : ""}${said.length ? `(${said.join("; ")})` : ""}`;
  };
  const story = [];
  for (const event of review.events) {
    if (event.kind === "record") story.push(record(event));
    else if (event.kind === "note") story.push("note");
    else if (event.kind === "main") {
      names.set(event.after.main, `M${(count.M += 1)}`);
      story.push(name(event.after.main));
    } else if (names.has(event.after.head)) story.push(`back to ${name(event.after.head)}`);
    else {
      const commit = review.commits.get(event.after.head);
      const merge = commit.parents.length > 1;
      names.set(commit.sha, merge ? `m${(count.m += 1)}` : `c${(count.c += 1)}`);
      const said = [];
      if (merge && commit.parents[1] !== event.before.main) said.push(`of ${name(commit.parents[1])}`);
      if (commit.author !== review.identities[review.build]) said.push(`by ${whose(commit.author)}`);
      if (commit.committer !== commit.author) said.push(`committed by ${whose(commit.committer)}`);
      story.push(`${name(commit.sha)}${said.length ? `(${said.join(", ")})` : ""}`);
    }
  }
  return `${review.build === "codex" ? "Codex" : "Claude"} build: ${story.join(" ")}`;
}

const recordsOf = (review) => review.events.filter((event) => event.kind === "record");
const sorted = (values) => [...values].sort().join(", ");
const EXPECT_KEYS = ["passes", "noFail", "fail", "also", "failOn", "notice", "unverified", "step", "after", "refused"];
const CASE_KEYS = ["id", "title", "review", "expect", "readBack", "allowed", "gap", "stops"];

/** A record of a review as the list names it: its pass, and which record of that pass it is. */
const nthOf = (review) => {
  const all = recordsOf(review);
  return (record) => {
    const same = all.filter((event) => event.pass === record.pass);
    return same.includes(record) ? `${record.pass}#${same.indexOf(record) + 1}` : "a record that is not in the review";
  };
};
/** One stop of a review, said the way the list says it: the record it stops before, the rule, and what the validator refuses for. */
const stopOf = (review, { before, rule, refused = [] }) => stopText([nthOf(review)(before), rule, ...[...refused].sort()]);

/** One built case, said the way the list says it. `unread` names what the case holds that this form cannot say. */
export function stated(item) {
  const all = recordsOf(item.review);
  const nth = nthOf(item.review);
  const { expect } = item;
  const parts = [];
  if (expect.passes === true) parts.push(item.gap ? "passes: gap" : "passes");
  if (expect.noFail === true) parts.push("no FAIL");
  if (expect.fail) parts.push(`FAIL ${sorted(expect.fail)}`);
  if (expect.also) parts.push(`also FAIL ${sorted(expect.also)}`);
  if (expect.failOn) parts.push(`FAIL ${expect.failOn.rule} on ${nth(expect.failOn.record)} to the end`);
  if (expect.notice) parts.push(`NOTICE ${sorted(expect.notice)}`);
  if (expect.unverified) parts.push(`UNVERIFIED ${sorted(expect.unverified)}`);
  if (expect.step !== undefined) parts.push(`status: ${expect.step}`);
  for (const { record, fail } of expect.after ?? []) parts.push(`after ${nth(record)}: ${fail.length ? `FAIL ${sorted(fail)}` : "no FAIL"}`);
  if (expect.refused) parts.push(`refused: ${sorted(expect.refused)}`);
  const unread = [
    ...Object.keys(item).filter((key) => !CASE_KEYS.includes(key)).map((key) => `the mark ${key}`),
    ...Object.keys(expect).filter((key) => !EXPECT_KEYS.includes(key)).map((key) => `the expectation ${key}`),
    ...(item.gap && expect.passes !== true ? ["a gap mark on a case that is not expected to pass"] : []),
    ...(item.allowed && !item.readBack ? ["an allowed mark on a case that is not replayed one record at a time"] : []),
  ];
  return {
    id: item.id,
    records: all.map((event) => `${event.pass}${event.reread ? "r" : ""}`).join(" "),
    expect: parts.join("; "),
    holds: told(item.review),
    readBack: Boolean(item.readBack),
    allowed: Boolean(item.allowed),
    stops: (item.stops ?? []).map((stop) => stopOf(item.review, stop)),
    unread,
  };
}

const number = (id) => Number.parseInt(id, 10);

/** Every difference between the built cases and the list, each as one sentence. An empty answer means they say the same. */
export function differences(cases, list = REQUIRED) {
  const found = [];
  const ids = cases.map(({ id }) => id);
  for (const id of new Set(ids.filter((one, index) => ids.indexOf(one) !== index))) found.push(`case ${id} is built more than once`);
  const rows = new Set(list.map(({ id }) => number(id)));
  for (let row = 1; row <= ROWS; row += 1) if (!rows.has(row)) found.push(`the list has no entry for row ${row} of the spec's table`);
  for (const row of rows) if (!(row >= 1 && row <= ROWS)) found.push(`the list has an entry for row ${row}, and the spec's table has rows 1 to ${ROWS}`);
  for (const { ids } of SAME_REVIEW) {
    const [one, other] = ids.map((id) => list.find((entry) => entry.id === id));
    if (one && other && (one.records !== other.records || one.holds !== other.holds)) found.push(`cases ${ids.join(" and ")} are named as asking for one review, and the list gives them two`);
  }
  for (const wanted of list) {
    const item = cases.find(({ id }) => id === wanted.id);
    if (!item) {
      found.push(`case ${wanted.id} is in the list and is not built`);
      continue;
    }
    const got = stated(item);
    for (const what of got.unread) found.push(`case ${wanted.id} has ${what}, which the list cannot say`);
    if (got.records !== wanted.records) found.push(`case ${wanted.id}: its records are ${got.records || "none"}, and the list has ${wanted.records}`);
    if (got.expect !== wanted.expect) found.push(`case ${wanted.id}: it expects "${got.expect}", and the list has "${wanted.expect}"`);
    if (got.holds !== wanted.holds) found.push(`case ${wanted.id}: its review holds "${got.holds}", and the list has "${wanted.holds}"`);
    if (got.readBack !== wanted.readBack) found.push(`case ${wanted.id}: it is ${got.readBack ? "" : "not "}replayed one record at a time, and in the list it is${wanted.readBack ? "" : " not"}`);
    if (got.allowed !== wanted.allowed) found.push(`case ${wanted.id}: it is ${got.allowed ? "" : "not "}marked as meeting the FAIL that Read-back allows, and in the list it is${wanted.allowed ? "" : " not"}`);
    for (const stop of wanted.stops.filter((one) => !got.stops.includes(one))) found.push(`case ${wanted.id}: the list has a stop "${stop}", and the case has not`);
    for (const stop of got.stops.filter((one) => !wanted.stops.includes(one))) found.push(`case ${wanted.id}: it has a stop "${stop}", and the list has not`);
    if (got.stops.length !== new Set(got.stops).size) found.push(`case ${wanted.id}: it has one stop twice`);
  }
  for (const id of new Set(ids)) if (!list.some((wanted) => wanted.id === id)) found.push(`case ${id} is built and is not in the list`);
  return found;
}

/** What the list holds, counted. */
export function counts(list = REQUIRED) {
  return {
    cases: list.length,
    rows: new Set(list.map(({ id }) => number(id))).size,
    readBack: list.filter(({ readBack }) => readBack).length,
    allowed: list.filter(({ allowed }) => allowed).length,
    stops: list.reduce((sum, { stops }) => sum + stops.length, 0),
  };
}

/** The line of the replay that sets the built cases against the list, before any of them is run. */
export function requiredLine(cases, list = REQUIRED) {
  const found = differences(cases, list);
  const has = counts(list);
  return {
    ok: found.length === 0,
    label: "spec: the cases as they are built, set against the list written from the spec's Replay cases and its read-back and preflight paragraph, before any is run",
    expected: `${has.cases} cases and parts of rows 1 to ${ROWS}, each with its records, its result and what its review holds; ${has.readBack} replayed one record at a time, ${has.allowed} of them with the FAIL that Read-back allows; ${has.stops} preflight stops`,
    got: `${found.length} differ`,
    output: found.join("\n"),
  };
}

/**
 * The line that holds the run to the list: one judged line for each case, each read-back and each
 * stop the list names. A stop is held by what it is, the record it stops before, its rule and what
 * the validator refuses for, as the judged line itself says them (`stop`), and each once: a case
 * with two stops is not held by two lines for one of them.
 */
export function judgedLine(parts, list = REQUIRED) {
  const found = [];
  const tally = (lines, word) => {
    const seen = new Map();
    for (const { label } of lines) {
      const id = label.match(new RegExp(`^${word} ([0-9]+[a-z]?):`))?.[1] ?? `a line that names no case (${label})`;
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    return seen;
  };
  const compare = (name, seen, wanted) => {
    for (const [id, times] of wanted) if ((seen.get(id) ?? 0) !== times) found.push(`${name} ${id}: ${seen.get(id) ?? 0} lines, and the list asks for ${times}`);
    for (const [id, times] of seen) if (!wanted.has(id)) found.push(`${name} ${id}: ${times} lines, and the list asks for none`);
  };
  compare("case", tally(parts.cases, "case"), new Map(list.map(({ id }) => [id, 1])));
  compare("read-back", tally(parts.readBack, "read-back"), new Map(list.filter(({ readBack }) => readBack).map(({ id }) => [id, 1])));
  const stopped = new Map();
  for (const { label, stop } of parts.stops) {
    const said = stop ? `preflight ${stop.id}, ${stopOf(stop.review, stop)}` : `a preflight line that names no stop (${label})`;
    stopped.set(said, (stopped.get(said) ?? 0) + 1);
  }
  compare("stop:", stopped, new Map(list.flatMap(({ id, stops }) => stops.map((stop) => [`preflight ${id}, ${stop}`, 1]))));
  const has = counts(list);
  return {
    ok: found.length === 0,
    label: "spec: the run itself, set against the same list",
    expected: `one line for each of the ${has.cases} cases and parts, one for each of the ${has.readBack} replayed one record at a time, and one for each of the ${has.stops} preflight stops, each stop by the record it stops before, its rule and what the validator refuses for`,
    got: `${found.length} differ`,
    output: found.join("\n"),
  };
}

const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
/** The same review with one of its events left out, for a look at what `stated` says of it. Nothing is run on it. */
const lacking = (review, event) => Object.create(review, { events: { value: review.events.filter((one) => one !== event) } });

/**
 * The built cases with one thing taken out or made weaker, one at a time: a case, a mark, a stop
 * or a part of one, a part of a result, a record of a review, and the whole review, with each
 * other case's in its place. Each has to be a difference against the list. Each edit is
 * { kind, name, cases }; no built case is changed, only copied.
 */
export function caseEdits(cases) {
  const edits = [];
  const swap = (kind, name, item, to) => edits.push({ kind, name: `case ${item.id}, ${name}`, cases: cases.map((one) => (one === item ? to : one)) });
  for (const item of cases) {
    edits.push({ kind: "a case taken out", name: `case ${item.id} taken out`, cases: cases.filter((one) => one !== item) });
    for (const mark of ["readBack", "allowed", "gap"]) if (item[mark]) swap(`a mark taken out`, `without its ${mark} mark`, item, without(item, mark));
    const all = recordsOf(item.review);
    for (const [index, stop] of (item.stops ?? []).entries()) {
      const rest = item.stops.filter((one) => one !== stop);
      const here = `its stop before Pass ${stop.before.pass}${item.stops.length > 1 ? ` (${index + 1} of ${item.stops.length})` : ""}`;
      swap("a stop taken out", `without ${here}`, item, { ...item, stops: rest });
      if (stop.refused) swap("a stop made weaker", `${here} without what the validator refuses for`, item, { ...item, stops: [...rest, without(stop, "refused")] });
      swap("a stop made weaker", `${here} with another rule`, item, { ...item, stops: [...rest, { ...stop, rule: stop.rule === "schema" ? "sequence" : "schema" }] });
      for (const other of all.filter((event) => event !== stop.before && event.pass === stop.before.pass && !item.stops.some((one) => one.before === event))) {
        swap("a stop made weaker", `${here} moved to another record of that pass`, item, { ...item, stops: [...rest, { ...stop, before: other }] });
      }
    }
    const { expect } = item;
    const weaker = (name, to) => swap("a result made weaker", name, item, { ...item, expect: to });
    for (const key of Object.keys(expect)) {
      if (key === "passes") weaker("no FAIL in place of passes", { ...without(expect, "passes"), noFail: true });
      weaker(`without ${key} in its result`, without(expect, key));
      if (Array.isArray(expect[key]) && expect[key].length > 1) {
        for (const [index] of expect[key].entries()) weaker(`without part ${index + 1} of ${key} in its result`, { ...expect, [key]: expect[key].filter((_, at) => at !== index) });
      }
    }
    if (expect.failOn) {
      const other = all.find((event) => event !== expect.failOn.record && event.pass === expect.failOn.record.pass);
      if (other) weaker("its FAIL to the end on another record of that pass", { ...expect, failOn: { ...expect.failOn, record: other } });
    }
    for (const [index, entry] of (expect.after ?? []).entries()) {
      const others = expect.after.filter((_, at) => at !== index);
      if (entry.fail.length) weaker("no FAIL right after its record", { ...expect, after: [...others, { ...entry, fail: [] }] });
      const other = all.find((event) => event !== entry.record && event.pass === entry.record.pass);
      if (other) weaker("its result right after another record of that pass", { ...expect, after: [...others, { ...entry, record: other }] });
    }
    for (const [index, event] of all.entries()) {
      // A record that a stop or a result names is left in: without it that name says nothing.
      const named = [...(item.stops ?? []).map(({ before }) => before), expect.failOn?.record, ...(expect.after ?? []).map(({ record }) => record)];
      if (named.includes(event)) continue;
      swap("a record taken out", `without record ${index + 1} of ${all.length}, of Pass ${event.pass}`, item, { ...item, review: lacking(item.review, event) });
    }
    // The case with the review of each other case in place of its own, but where the spec asks the same review of both rows.
    for (const other of cases) {
      if (other === item || SAME_REVIEW.some(({ ids }) => ids.includes(item.id) && ids.includes(other.id))) continue;
      swap("another case's review", `with the review of case ${other.id}`, item, { ...item, review: other.review });
    }
  }
  return edits;
}

/**
 * The built cases with one part of what they expect made wrong, one at a time: a FAIL, a NOTICE
 * or an UNVERIFIED that the case does not print, another step for `status` to name, another
 * reason for the validator, another rule on a stop, and the mark that says whether a replay one
 * record at a time meets the FAIL that Read-back allows, turned over. Where `caseEdits` asks
 * whether the list reads each part of a case, this asks whether the judge does: each edited case
 * is judged, and has to differ. Each edit is { kind, name, how, item }, where `how` names the
 * judge: "case", "stops" or "readBack". No built case is changed, only copied.
 */
export function wrongEdits(cases) {
  const edits = [];
  const other = (held, ...from) => from.find((value) => !(held ?? []).includes(value));
  for (const item of cases) {
    const { expect } = item;
    const wrong = (kind, name, to) => edits.push({ kind, name: `case ${item.id}, ${name}`, how: "case", item: { ...item, expect: to } });
    const rule = other([...(expect.fail ?? []), ...(expect.also ?? [])], "schema", "sequence");
    wrong("a FAIL that the case does not print", `expecting FAIL ${rule} too`, { ...expect, fail: [...(expect.fail ?? []), rule] });
    for (const index of (expect.fail ?? []).keys()) {
      wrong("a FAIL of the case left out of its result", `without FAIL ${expect.fail[index]}`, { ...expect, fail: expect.fail.filter((_, at) => at !== index) });
    }
    const notice = other(expect.notice, "merged", "config");
    wrong("a NOTICE that the case does not print", `expecting NOTICE ${notice} too`, { ...expect, notice: [...(expect.notice ?? []), notice] });
    const unverified = other(expect.unverified, "route", "commits");
    wrong("an UNVERIFIED that the case does not print", `expecting UNVERIFIED ${unverified} too`, { ...expect, unverified: [...(expect.unverified ?? []), unverified] });
    wrong("another step for status to name", "expecting status to name a step that no configuration has", { ...expect, step: "no such step" });
    const reason = other(expect.refused, "pr", "pass");
    wrong("another reason for the validator", `expecting the validator to refuse for ${reason} too`, { ...expect, refused: [...(expect.refused ?? []), reason] });
    if (expect.failOn) {
      const named = other([expect.failOn.rule], "schema", "sequence");
      wrong("another rule to the end", `expecting FAIL ${named} on its record to the end`, { ...expect, failOn: { ...expect.failOn, rule: named } });
    }
    for (const [index, entry] of (expect.after ?? []).entries()) {
      const more = other(entry.fail, "schema", "sequence");
      const rest = expect.after.filter((_, at) => at !== index);
      wrong("a FAIL that is not printed right after a record", `expecting FAIL ${more} too right after its record ${index + 1}`, { ...expect, after: [...rest, { ...entry, fail: [...entry.fail, more] }] });
    }
    for (const [index, stop] of (item.stops ?? []).entries()) {
      const rest = item.stops.filter((one) => one !== stop);
      const here = `its stop before Pass ${stop.before.pass}${item.stops.length > 1 ? ` (${index + 1} of ${item.stops.length})` : ""}`;
      const named = other([stop.rule], "schema", "sequence");
      edits.push({ kind: "another rule on a stop", name: `case ${item.id}, ${here} on FAIL ${named}`, how: "stops", item: { ...item, stops: [...rest, { ...stop, rule: named }] } });
      const refused = other(stop.refused, "pr", "pass");
      edits.push({ kind: "another reason for the validator on a stop", name: `case ${item.id}, ${here} with the validator refusing for ${refused} too`, how: "stops", item: { ...item, stops: [...rest, { ...stop, refused: [...(stop.refused ?? []), refused] }] } });
    }
    if (item.readBack) {
      edits.push({ kind: "the mark for the FAIL that Read-back allows, turned over", name: `case ${item.id}, ${item.allowed ? "not " : ""}marked as meeting it`, how: "readBack", item: { ...item, allowed: !item.allowed } });
    }
  }
  return edits;
}

/**
 * Four steps of the run, each left out in turn: the judging of one case, the replay of one case
 * one record at a time, the stops of one case, and one stop of a case with two, where the run
 * judges the other twice in its place and so judges as many lines as before. `leftOut(step, item)`
 * says whether the run skips that step for that case, and `stopsOf(item)` gives the case whose
 * stops the run judges in place of that case's own. The line that holds the run to the list has to name each.
 */
export function stepsLeftOut(cases, list = REQUIRED) {
  const last = (wanted) => list.filter(wanted).at(-1)?.id;
  const only = (step, id) => (at, item) => at === step && item.id === id;
  const [judged, replayed, stopped, twice] = [last(() => true), last(({ readBack }) => readBack), last(({ stops }) => stops.length), last(({ stops }) => stops.length > 1)];
  if (![judged, replayed, stopped, twice].every((id) => cases.some((item) => item.id === id))) throw new Error("stepsLeftOut: the cases lack one that the list names");
  const doubled = (item) => (item.id === twice ? { ...item, stops: item.stops.map(() => item.stops[0]) } : item);
  return [
    { name: `case ${judged} is not judged`, leftOut: only("case", judged) },
    { name: `case ${replayed} is not replayed one record at a time`, leftOut: only("readBack", replayed) },
    { name: `the stops of case ${stopped} are not run`, leftOut: only("stops", stopped) },
    { name: `the first stop of case ${twice} is judged twice, in place of its second`, leftOut: () => false, stopsOf: doubled },
  ];
}
