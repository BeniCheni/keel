/**
 * The lines that each run of the replay prints, written by hand: one row for each kind of line,
 * with how such a line begins and how many lines begin so. `PLAIN` is for `replay.mjs`, and
 * `MUTANTS` for `replay.mjs --mutants`.
 *
 * At its end a run sets every line it printed against its rows (replay.mjs, `againstList`). A line
 * belongs to the row with the longest beginning that fits it, and a row with no beginning fits the
 * empty line alone. A line that no row fits, a row met more or fewer times than is written here,
 * and a line printed twice are each a difference: the run names it, with the number written and the
 * number found, and exits 1. One run does not name them: a run that failed above exits 1 as it is,
 * and since its lines are not the ones written here, it counts these differences in one line, kind
 * by kind, and does not set them out. So a check that no longer prints its line, a kind of edit
 * that is no longer made, a mutant or a control that is gone, and a list that feeds fewer lines
 * than it did each show here, where the run that lost them would count what is left and pass.
 *
 * Where a line carries a tally, or counts what the run held, the row holds the number: "16 of 16
 * such edits", "0 of 129 lines differ". Each case that is replayed one record at a time says how
 * many records and preflights it ran, the records counted as each is validated and read back and
 * the preflights by the preflight itself once both of its checks have answered, so those 23 lines
 * are written out, one row each, and so are the 7 preflight stops. A number is counted where the
 * thing it counts is done, or once that has answered: the sequences of Pass 1.7 records once the
 * validator has answered for each, the objects of the two builds by the comparisons that look at
 * them, and the edits of the made-up value once both looks at each are done. The four lines of
 * the commands say how many times each comparison was made, the controls of a rule what the rule
 * answered each time, and each `left out` line how many lines were judged under its pairs. The
 * largest tables are held by a shared beginning and the number of their lines instead: the cases,
 * the validator's comments, the forms of the command's arguments, the conditions, and the
 * validator's parts, whose 513 lines are held by the condition each is filed under and no part by
 * its own count of lines. For the parts together the count that ends the mutants run gives how many
 * lines were judged under them and how many of those differ, summed from the runs, and its row
 * holds both. Nothing here is the machine's: the one line that prints Git's version and how many
 * names that Git lists is held up to there, and both Nodes print the same lines.
 *
 * Nothing derives these rows, prints them to be pasted here, or updates them. A change that moves
 * a number moves it here by hand, in the same diff, and a reader of that diff is the one check of
 * this list: no line of either run holds it (docs/specs/s00.3-seat-records.md, Mutation floor).
 * An edit that keeps its line and its count, and no longer does what its name says, shows here no
 * more than it does anywhere else.
 */

export const PLAIN = [
  // The run of the reviews: the cases set against the spec's list before any is run, the pairs of listed values, the comments
  // served, and the run itself set against the same list. Each is made by a call of its own.
  ["ok    spec: the cases as they are built, set against the list written from the spec's Replay cases and its read-back and preflight paragraph, before any is run -> 93 cases and parts of rows 1 to 36, each with its records, its result and what its review holds; 23 replayed one record at a time, 4 of them with the FAIL that Read-back allows; 7 preflight stops", 1],
  ["ok    spec: each ordered pair of two different values that the configuration lists for one vendor's models or efforts, set against the pairs written apart from it, their count and the one case named for each -> 16 pairs (6 of claude models, 6 of claude efforts, 2 of codex models, 2 of codex efforts), each with a case of its own, in which one record, of the pass named, asks for the first value and reports the second, and no other record reports anything but what it asks for; no other case holds such a record", 1],
  ["ok    cases: each comment as the made-up GitHub serves it at the end of its review, its record read with the pinned extractor, set against the events that the review's story is told from -> 697 records of 93 cases and parts, each served in its place as the comment its event holds, with a json block that says what the record says, field for field; a note served with no record; no other comment", 1],
  ["ok    spec: the run itself, set against the same list -> one line for each of the 93 cases and parts, one for each of the 23 replayed one record at a time, and one for each of the 7 preflight stops, each stop by the record it stops before, its rule and what the validator refuses for", 1],
  // One line for each case and part. Then one row for each case replayed one record at a time, whose line says how many
  // records and preflights it ran, and one row for each preflight stop.
  ["ok    case ", 93],
  ["ok    read-back 1: one round: 0, 1, 1.5, 1.7, 2, 2.5, 3 -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 2: no finding, and an empty 1.7 -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 3: second round sent by Pass 2 -> 9 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 3 preflights, none with a FAIL", 1],
  ["ok    read-back 4: second round sent by Pass 2.5 -> 10 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 4 preflights, none with a FAIL", 1],
  ["ok    read-back 5: redesign: round one, fresh Pass 1, round two -> 9 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 3 preflights, none with a FAIL", 1],
  ["ok    read-back 6: Codex builds, Claude reviews, Pass 2.5 sends one round back -> 9 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 3 preflights, none with a FAIL", 1],
  ["ok    read-back 7: main merged in during round one, and listed -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 8: a Codex Pass 2 that cannot see its model -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 13b: a commit Claude wrote and Codex committed, under a Claude 1.7 record -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 25a: a High in the PR body closed with no commit: Pass 2 corrects its record before 2.5's -> 8 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 3 preflights, none with a FAIL", 1],
  ["ok    read-back 25b: a High in the PR body closed with no commit: 2.5 corrects its own record before 3's -> 8 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 3 preflights, none with a FAIL", 1],
  ["ok    read-back 27b: a High still open at 2.5: Pass 3 gives it fixed -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 28b: a brief committed before Pass 0's record -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 31a: the seats as AGENTS.md pins them: an ordinary Claude build -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 31b: the seats as AGENTS.md pins them: a sensitive-path Claude build -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 31c: the seats as AGENTS.md pins them: an ordinary Codex build -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 31d: the seats as AGENTS.md pins them: a sensitive-path Codex build -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 31e: the seats as AGENTS.md pins them: the PM on Sonnet Medium -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 31f: the seats as AGENTS.md pins them: the PM and Pass 2.5 in Cowork -> 7 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 2 preflights, none with a FAIL", 1],
  ["ok    read-back 32a: a redesign sent by Pass 2 on a Claude build opens a finding and needs no commit -> 11 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 4 preflights, with the one FAIL that Read-back allows before Pass 2 (comment 1008)", 1],
  ["ok    read-back 32b: a redesign sent by 2.5 on a Claude build opens a finding and needs no commit -> 12 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 5 preflights, with the one FAIL that Read-back allows before Pass 2 (comment 1009) and before Pass 2.5 (comment 1010)", 1],
  ["ok    read-back 32c: a redesign sent by 2.5 on a Codex build opens a finding and needs no commit -> 12 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 5 preflights, with the one FAIL that Read-back allows before Pass 2 (comment 1009) and before Pass 2.5 (comment 1010)", 1],
  ["ok    read-back 32d: a redesign sent by 2.5 on a Codex build opens no finding, so 1.7 needs no correction -> 11 records, each accepted by the validator and named by no FAIL once posted; no FAIL after a Pass 2.5 record; 5 preflights, with the one FAIL that Read-back allows before Pass 2 (comment 1008)", 1],
  ["ok    preflight 24a: stops before Pass 2 (comment 1004) -> FAIL commits; the validator refuses (chain-commits)", 1],
  ["ok    preflight 33a: stops before Pass 2.5 (comment 1008) -> FAIL finding-carry", 1],
  ["ok    preflight 34a: stops before Pass 2 (comment 1005) -> FAIL sequence", 1],
  ["ok    preflight 34b: stops before Pass 2 again (comment 1006) -> FAIL sequence", 1],
  ["ok    preflight 35: stops before Pass 2 again (comment 1007) -> FAIL sha-chain", 1],
  ["ok    preflight 36: stops before Pass 1 again (comment 1006) -> FAIL finding-carry", 1],
  ["ok    preflight 36: stops before Pass 2 again (comment 1007) -> FAIL finding-carry", 1],
  // The configuration, held to the one login and the two authors that the made-up reviews use.
  ["ok    configuration: the logins whose comments may carry a record -> BeniCheni alone, on every pass", 1],
  ["ok    configuration: each vendor's commit authors -> Claude <noreply@anthropic.com> alone for claude, Codex <noreply@openai.com> alone for codex", 1],
  // The line that holds the comments served, there once among the lines above. Then what a seat may report, with the number of
  // values it read from each list.
  ["ok    run: the line that holds the comments served to the events, among the lines of this run of the reviews -> there once", 1],
  ["ok    configuration: what a seat may report for each model and each effort that it may ask for -> that value itself, and no other, for each of 10 listed values (3 of claude's models, 3 of claude's efforts, 2 of codex's models, 2 of codex's efforts)", 1],
  // The validator's comments, one line each: every line of the validator that no longer beginning below fits.
  ["ok    validator: ", 924],
  // The comments that need no Git, judged again with one other field moved: one line for each of the ten good values, with
  // the number of comments judged.
  ["ok    validator: the comments that need no Git, each judged again with the model not reported, where that moves a field its own case leaves alone -> 305 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with the effort not reported, where that moves a field its own case leaves alone -> 314 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with the model and the effort not reported, where that moves a field its own case leaves alone -> 265 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with route.recommended_by PM, where that moves a field its own case leaves alone -> 354 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with route.recommended_by null, where that moves a field its own case leaves alone -> 354 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with route.confirmed_by Beni, where that moves a field its own case leaves alone -> 353 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with no findings, where that moves a field its own case leaves alone -> 243 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with reread the other way, where that moves a field its own case leaves alone -> 366 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with a next_route that .elenchus.json lists, where that moves a field its own case leaves alone -> 254 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  ["ok    validator: the comments that need no Git, each judged again with Cowork in place of Claude Code, where that moves a field its own case leaves alone -> 178 comments, each accepted or refused for the same reasons as before, with ok true only where it names no reason", 1],
  // The command's arguments, one line for each misuse and each form they take. Then one line for each condition: a bad comment
  // names it.
  ["ok    validator: the command given ", 21],
  ["ok    validator: condition ", 29],
  // Every sequence of up to three Pass 1.7 records, and the same with one fault planted, for each build.
  ["ok    validator: every sequence of up to three Pass 1.7 records over 5 commits (40 records, 65640 sequences), on a Claude build -> 73 pass, and none of them leaves a commit in no record that stands", 1],
  ["ok    validator: the same run with one fault planted, a validator that also counts a replaced record's commits, on a Claude build -> reports commits left out (9 of the 28 sequences it passes)", 1],
  ["ok    validator: every sequence of up to three Pass 1.7 records over 5 commits (40 records, 65640 sequences), on a Codex build -> 73 pass, and none of them leaves a commit in no record that stands", 1],
  ["ok    validator: the same run with one fault planted, a validator that also counts a replaced record's commits, on a Codex build -> reports commits left out (9 of the 28 sequences it passes)", 1],
  // The names that start with GIT_. The row holds how many of them the replay writes out, which comes first on the line, and
  // stops before this machine's Git: its version and how many names it lists.
  ["ok    validator: of the 27 names that start with GIT_ and are written in the replay, ", 1],
  // The commands, each run as a seat runs it.
  ["ok    command: the pinned command itself, with a stand-in gh, at the end of all 93 cases and parts; compared, check: its exit code 93 times, what it prints 93 times; status: its exit code 93 times, what it prints 93 times -> check and status print what the replay's own run printed, with the same exit code", 1],
  ["ok    command: validate.mjs in a clone of its own, run from another clone's folder with no name in its environment that says where a repository is but the ones a case sets, given each of 916 validator comments as a file, all but the ones whose Git the replay makes fail, and 20 of those judged again with one other field moved, one accepted and one refused for each of the 10 good values; compared, a comment: its exit code 916 times, the reasons it names 916 times, its ok line and no other where it accepts 157 times, an error stream with nothing on it where it exits 1 759 times, no line but refusals where it refuses 759 times, what its case looks at after the run 4 times; one judged again and accepted: its exit code 10 times, the reasons it names 10 times, its ok line and no other where it accepts 10 times; one judged again and refused: an error stream with nothing on it where it exits 1 10 times, its exit code 10 times, the reasons it names 10 times, no line but refusals where it refuses 10 times; a misuse: exit 2 with the usage line 15 times, nothing printed 15 times -> exits 0 or 1 and names the reasons the replay's own run named, by its own clone's commits; exits 2 with its usage line when misused", 1],
  ["ok    command: validate.mjs itself, named through a symlinked folder, on a bad comment and on a good one; compared, a bad comment: an error stream with nothing on it where it exits 1 once, its exit code once, what it prints once; a good comment: its exit code once, what it prints once -> exits 1 with nothing on its error stream and no line but refusals for one-block, and exits 0 with its ok line", 1],
  ["ok    command: validate.mjs in a copy of the repository, with keel's .elenchus.json and with one that is missing, is not JSON or lacks its passes; compared, keel's own .elenchus.json: its exit code once, its ok line and no other once; no .elenchus.json: its exit code once, nothing printed once, one line that says nothing was checked once; an .elenchus.json that is not JSON: its exit code once, nothing printed once, one line that says nothing was checked once; an .elenchus.json without its passes: its exit code once, nothing printed once, one line that says nothing was checked once -> exits 0 with its ok line, and exits 2 with one line and no record checked", 1],
  // The walk through two builds, and what the walk takes for unchangeable.
  ["ok    isolation: two builds of the 93 cases and of the 3910 validator comments, those judged again with one other field moved among them, walked through every object they hold (24428 of one build looked for in the other, and 4223 that an expectation holds and that can be changed looked for under the expectations before it) -> no object that can be changed is held by both builds, and no two cases of one build hold one expectation or a part of one", 1],
  ["ok    isolation: a frozen plain object, a frozen list, a frozen Map, a frozen Set, a frozen instance of a class and a frozen list of a class of its own, each held by two made-up builds and by two items of one -> the Map, the Set, the instance and the list of a class of its own are named, each still changed in place though frozen, and the plain object and the list are not", 1],
  // The empty line, and the count that ends the run.
  ["", 1],
  ["93 cases and parts of 36 cases; 23 replayed one record at a time; 7 preflight stops; 924 validator comments, and 2986 more judged with one other field moved to another good value; 0 differences", 1],
];

export const MUTANTS = [
  // What the run judges before its first mutant, none of it printed: the number of lines, and how many of each kind by the
  // first word of their labels. The one of `mutants` is the line that holds the pairs this run has mutants for.
  ["control   the replay as it stands, before the first mutant: 0 of 1118 lines differ (3 of spec, 1 of cases, 93 of case, 23 of read-back, 7 of preflight, 3 of configuration, 1 of run, 1 of mutants, 984 of validator, 2 of isolation)", 1],
  // The first control of state left between runs, and the two of a run that throws.
  ["control   keel's own configuration, after the validator's cases: 0 of 129 lines differ", 1],
  ["control   a validator that throws for every comment: 955 of 984 lines differ, each marked as a run that threw, so it kills nothing", 1],
  ["control   cases whose review throws when asked for its state: 124 of 129 lines differ, each marked as a run that threw, so it kills nothing", 1],
  // The configuration mutants that are written out. A run of the reviews judges 129 lines, under keel's configuration and
  // under each of these, and each row holds how many of them differ.
  ["killed    configuration, remove Pass 1.7: elenchus refuses the configuration (config.finding_flow.carries must name a configured pass)", 1],
  ["killed    configuration, remove Pass 1.7, from carries too: 116 of 129 lines differ, first case 1: one round: 0, 1, 1.5, 1.7, 2, 2.5, 3", 1],
  ["killed    configuration, make Pass 1.7 read-only: 102 of 129 lines differ, first case 1: one round: 0, 1, 1.5, 1.7, 2, 2.5, 3", 1],
  ["killed    configuration, make Pass 1.7 read-only and optional and take it out of carries: 114 of 129 lines differ, first case 1: one round: 0, 1, 1.5, 1.7, 2, 2.5, 3", 1],
  ["killed    configuration, only take Pass 1.7 out of carries: 2 of 129 lines differ, first case 12a: 1.7 leaves out a finding", 1],
  ["killed    configuration, only take Pass 2 out of carries: 8 of 129 lines differ, first case 12c: Pass 2 leaves out a finding", 1],
  ["killed    configuration, make Pass 0 writing: 1 of 129 lines differ, first case 14a: Pass 0 pushes a commit and lists it", 1],
  ["killed    configuration, make Pass 1 writing: 1 of 129 lines differ, first case 14b: Pass 1 pushes a commit and lists it", 1],
  ["killed    configuration, make Pass 1.5 writing: 1 of 129 lines differ, first case 14c: Pass 1.5 pushes a commit and lists it", 1],
  ["killed    configuration, make Pass 2 writing: 1 of 129 lines differ, first case 14d: Pass 2 pushes a commit and lists it", 1],
  ["killed    configuration, make Pass 2.5 writing: 1 of 129 lines differ, first case 14e: Pass 2.5 pushes a commit and lists it", 1],
  ["killed    configuration, turn carry_every_id off: 3 of 129 lines differ, first case 12b: 2.5 leaves out a finding that Pass 2 opened", 1],
  ["killed    configuration, remove ruling: 3 of 129 lines differ, first case 12d: Pass 3 leaves out a finding", 1],
  ["killed    configuration, remove coverage from Pass 1: 1 of 129 lines differ, first case 15a: Pass 1 without coverage", 1],
  ["killed    configuration, weaken coverage on Pass 1 from \"required\" to true: 1 of 129 lines differ, first case 15a: Pass 1 without coverage", 1],
  ["killed    configuration, remove coverage from Pass 2.5: 1 of 129 lines differ, first case 15b: Pass 2.5 without coverage", 1],
  ["killed    configuration, require coverage of Pass 2: 111 of 129 lines differ, first case 1: one round: 0, 1, 1.5, 1.7, 2, 2.5, 3", 1],
  ["killed    configuration, remove the route from Pass 0: 1 of 129 lines differ, first case 16a: Codex posts Pass 0", 1],
  ["killed    configuration, remove the route from Pass 1.5: 1 of 129 lines differ, first case 16b: Codex posts Pass 1.5", 1],
  ["killed    configuration, remove the route from Pass 2.5: 1 of 129 lines differ, first case 16c: Codex posts Pass 2.5", 1],
  ["killed    configuration, remove the route from Pass 3: 1 of 129 lines differ, first case 16d: Codex posts Pass 3", 1],
  ["killed    configuration, take Cowork off Pass 2.5: 2 of 129 lines differ, first case 31f: the seats as AGENTS.md pins them: the PM and Pass 2.5 in Cowork", 1],
  ["killed    configuration, take Cowork off Pass 0: 2 of 129 lines differ, first case 31f: the seats as AGENTS.md pins them: the PM and Pass 2.5 in Cowork", 1],
  ["killed    configuration, take Cowork off Pass 1.5: 2 of 129 lines differ, first case 31f: the seats as AGENTS.md pins them: the PM and Pass 2.5 in Cowork", 1],
  ["killed    configuration, take Cowork off Pass 3: 2 of 129 lines differ, first case 31f: the seats as AGENTS.md pins them: the PM and Pass 2.5 in Cowork", 1],
  ["killed    configuration, take Cowork off Passes 0, 1.5 and 3: 2 of 129 lines differ, first case 31f: the seats as AGENTS.md pins them: the PM and Pass 2.5 in Cowork", 1],
  ["killed    configuration, set retry_cap to 1: 1 of 129 lines differ, first case 30a: Pass 0's record refused twice", 1],
  ["killed    configuration, set retry_cap to 3: 1 of 129 lines differ, first case 30b: Pass 0's record refused a third time", 1],
  ["killed    configuration, name someone else in escalate_to: 1 of 129 lines differ, first case 30b: Pass 0's record refused a third time", 1],
  ["killed    configuration, swap the two vendors' commit authors: 110 of 129 lines differ, first case 1: one round: 0, 1, 1.5, 1.7, 2, 2.5, 3", 1],
  // One mutant for each ordered pair of listed values, killed by the line of its own case and no other.
  ["killed    configuration, accept a request for claude-fable-5-2 observed as claude-opus-5-6, of claude's models: 1 of 129 lines differs, its own case and no other, case 17c: the observed value is not the requested one: Pass 2.5 asks for Fable and reports Opus", 1],
  ["killed    configuration, accept a request for claude-fable-5-2 observed as claude-sonnet-5-6, of claude's models: 1 of 129 lines differs, its own case and no other, case 17d: the observed value is not the requested one: Claude's Pass 1 on a sensitive-path Codex build asks for Fable and reports Sonnet", 1],
  ["killed    configuration, accept a request for claude-opus-5-6 observed as claude-fable-5-2, of claude's models: 1 of 129 lines differs, its own case and no other, case 17e: the observed value is not the requested one: Pass 0 asks for Opus and reports Fable", 1],
  ["killed    configuration, accept a request for claude-opus-5-6 observed as claude-sonnet-5-6, of claude's models: 1 of 129 lines differs, its own case and no other, case 17a: the observed model is not the requested one: Pass 2.5 on a Codex build asks for Opus and reports Sonnet", 1],
  ["killed    configuration, accept a request for claude-sonnet-5-6 observed as claude-fable-5-2, of claude's models: 1 of 129 lines differs, its own case and no other, case 17f: the observed value is not the requested one: Pass 1.5, with the PM on Sonnet High, asks for Sonnet and reports Fable", 1],
  ["killed    configuration, accept a request for claude-sonnet-5-6 observed as claude-opus-5-6, of claude's models: 1 of 129 lines differs, its own case and no other, case 17g: the observed value is not the requested one: Pass 3, with the PM on Sonnet High, asks for Sonnet and reports Opus", 1],
  ["killed    configuration, accept a request for medium observed as high, of claude's efforts: 1 of 129 lines differs, its own case and no other, case 17h: the observed value is not the requested one: Pass 0, with the PM on Sonnet Medium, asks for Medium and reports High", 1],
  ["killed    configuration, accept a request for medium observed as xhigh, of claude's efforts: 1 of 129 lines differs, its own case and no other, case 17i: the observed value is not the requested one: Pass 1.5, with the PM on Sonnet Medium, asks for Medium and reports Extra High", 1],
  ["killed    configuration, accept a request for high observed as medium, of claude's efforts: 1 of 129 lines differs, its own case and no other, case 17j: the observed value is not the requested one: Claude's Pass 2 on a Codex build asks for High and reports Medium", 1],
  ["killed    configuration, accept a request for high observed as xhigh, of claude's efforts: 1 of 129 lines differs, its own case and no other, case 17k: the observed value is not the requested one: Pass 2.5 asks for High and reports Extra High", 1],
  ["killed    configuration, accept a request for xhigh observed as medium, of claude's efforts: 1 of 129 lines differs, its own case and no other, case 17l: the observed value is not the requested one: Claude's Pass 1.7 asks for Extra High and reports Medium", 1],
  ["killed    configuration, accept a request for xhigh observed as high, of claude's efforts: 1 of 129 lines differs, its own case and no other, case 17m: the observed value is not the requested one: Pass 3 on a sensitive-path Claude build asks for Extra High and reports High", 1],
  ["killed    configuration, accept a request for gpt-6.3-astra observed as gpt-6.2-sol, of codex's models: 1 of 129 lines differs, its own case and no other, case 17n: the observed value is not the requested one: Codex's Pass 1 on a sensitive-path Claude build asks for Astra and reports Sol", 1],
  ["killed    configuration, accept a request for gpt-6.2-sol observed as gpt-6.3-astra, of codex's models: 1 of 129 lines differs, its own case and no other, case 17o: the observed value is not the requested one: Codex's Pass 2 asks for Sol and reports Astra", 1],
  ["killed    configuration, accept a request for high observed as xhigh, of codex's efforts: 1 of 129 lines differs, its own case and no other, case 17p: the observed value is not the requested one: Codex's Pass 1.7 on a Codex build asks for High and reports Extra High", 1],
  ["killed    configuration, accept a request for xhigh observed as high, of codex's efforts: 1 of 129 lines differs, its own case and no other, case 17q: the observed value is not the requested one: Codex's Pass 1 on a sensitive-path Claude build asks for Extra High and reports High", 1],
  // The two that list a value no pair is written for, each named in full, killed by the line that holds the pairs.
  ["killed    configuration, list low among claude's efforts, where no pair is written for it: 1 of 129 lines differ, the line that holds the pairs of listed values among them", 1],
  ["killed    configuration, list gpt-6.1-made-up among codex's models, where no pair is written for it: 1 of 129 lines differ, the line that holds the pairs of listed values among them", 1],
  // A second login and a second author.
  ["killed    configuration, accept a second record author: 2 of 129 lines differ, first case 18: a record posted by another login", 1],
  ["killed    configuration, accept a second record author whom no case names: 1 of 129 lines differ, first configuration: the logins whose comments may carry a record", 1],
  ["killed    configuration, accept a second record author on Pass 2 alone: 1 of 129 lines differ, first configuration: the logins whose comments may carry a record", 1],
  ["killed    configuration, accept a second commit author for Claude: 1 of 129 lines differ, first configuration: each vendor's commit authors", 1],
  ["killed    configuration, accept a second commit author for Codex: 1 of 129 lines differ, first configuration: each vendor's commit authors", 1],
  // The controls of the two rules above, and the one line that no configuration mutant moves.
  ["control   the rule for a run under a changed configuration that judges other lines than the run under keel's own, asked for each of 53 configuration mutants with keel's own 129 lines: given keel's own lines without the last, 53 count as unlike; given keel's own lines with one more past the last, 53 count as unlike; given keel's own lines with another label on the first, 53 count as unlike; given keel's own lines as they stand, 53 count as survived", 1],
  ["control   the rule for a pair's mutant, asked for each of 16 pairs: given the lines of the pair the other way round, 16 count as survived; given its own lines with that pair's beside them, 16 count as survived; given lines of which none differs, 16 count as survived; given its own lines with its own case's line marked as a run that threw, 16 count as a run that threw", 1],
  ["control   the rule for a mutant that lists a value no pair is written for, asked for each of 2 such mutants: given the lines of a pair's mutant, in which a case's line differs and the line of the pairs does not, 2 count as survived; given lines of which none differs, 2 count as survived; given its own lines with the line of the pairs marked as a run that threw, 2 count as a run that threw", 1],
  ["no configuration mutant changes: preflight 35: stops before Pass 2 again (comment 1007)", 1],
  // The validator's cases with each condition dropped in turn.
  ["killed    validator, drop the condition one-block: 20 of 431 lines differ, first validator: a comment that goes on after its json block", 1],
  ["killed    validator, drop the condition schema: 45 of 431 lines differ, first validator: a block that is not JSON", 1],
  ["killed    validator, drop the condition pr: 21 of 431 lines differ, first validator: another PR's number", 1],
  ["killed    validator, drop the condition pass: 30 of 431 lines differ, first validator: a Pass 2.5 record given as Pass 2's", 1],
  ["killed    validator, drop the condition pass-configured: 13 of 431 lines differ, first validator: a pass .elenchus.json does not have", 1],
  ["killed    validator, drop the condition output-sha: 21 of 431 lines differ, first validator: a head that is not the record's", 1],
  ["killed    validator, drop the condition posted-by: 23 of 431 lines differ, first validator: posted_by another login", 1],
  ["killed    validator, drop the condition recommended-by: 20 of 431 lines differ, first validator: route.recommended_by naming Beni", 1],
  ["killed    validator, drop the condition confirmed-by: 23 of 431 lines differ, first validator: route.confirmed_by naming the PM", 1],
  ["killed    validator, drop the condition runtime: 22 of 431 lines differ, first validator: a runtime .elenchus.json does not list", 1],
  ["killed    validator, drop the condition model: 59 of 431 lines differ, first validator: a model .elenchus.json does not list", 1],
  ["killed    validator, drop the condition effort: 58 of 431 lines differ, first validator: an effort .elenchus.json does not list", 1],
  ["killed    validator, drop the condition source: 30 of 431 lines differ, first validator: an unseen model with the source session", 1],
  ["killed    validator, drop the condition coverage: 17 of 431 lines differ, first validator: Pass 1 without coverage", 1],
  ["killed    validator, drop the condition no-commits: 21 of 431 lines differ, first validator: Pass 2 listing a commit", 1],
  ["killed    validator, drop the condition same-sha: 24 of 431 lines differ, first validator: Pass 2 with two different SHAs", 1],
  ["killed    validator, drop the condition finding-ids: 31 of 431 lines differ, first validator: the finding id H1", 1],
  ["killed    validator, drop the condition next-route: 28 of 431 lines differ, first validator: a next_route with a runtime .elenchus.json does not list", 1],
  ["killed    validator, drop the condition brief-findings: 20 of 431 lines differ, first validator: a Pass 0 record with a finding", 1],
  ["killed    validator, drop the condition brief-verdict: 20 of 431 lines differ, first validator: a Pass 1.5 record with another verdict", 1],
  ["killed    validator, drop the condition brief-fields: 35 of 431 lines differ, first validator: a Pass 0 record with a runtime_version", 1],
  ["killed    validator, drop the condition chain-arguments: 33 of 431 lines differ, first validator: a Pass 2 record given as Pass 1.7's, with no more arguments", 1],
  ["killed    validator, drop the condition earlier-records: 1 of 376 lines differ, first validator: an earlier Pass 1.7 comment of another PR, on a Claude build", 1],
  ["killed    validator, drop the condition chain-start: 1 of 385 lines differ, first validator: a late start, on a Claude build", 1],
  ["killed    validator, drop the condition chain-link: 1 of 386 lines differ, first validator: a round two that starts after a commit no record lists, on a Claude build", 1],
  ["killed    validator, drop the condition chain-end: 1 of 388 lines differ, first validator: a commit after the last record, on a Claude build", 1],
  ["killed    validator, drop the condition chain-commits: 1 of 380 lines differ, first validator: a commit left out of the last round, on a Claude build", 1],
  ["killed    validator, drop the condition chain-authors: 1 of 389 lines differ, first validator: a commit by the other vendor under the builder's record, on a Claude build", 1],
  ["killed    validator, drop the condition chain-runtime: 1 of 390 lines differ, first validator: a commit by the other vendor under its own runtime, on a Claude build", 1],
  // Each condition that needs no Git, skipped where another field has one value, and the pairs that cannot apply.
  ["killed    validator, the condition one-block skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition schema skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition pr skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition pass skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition pass-configured skipped where another field has one value: 20 of 20 such pairs move a case; 7 more cannot apply", 1],
  ["killed    validator, the condition output-sha skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition posted-by skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition recommended-by skipped where another field has one value: 24 of 24 such pairs move a case; 3 more cannot apply", 1],
  ["killed    validator, the condition confirmed-by skipped where another field has one value: 25 of 25 such pairs move a case; 2 more cannot apply", 1],
  ["killed    validator, the condition runtime skipped where another field has one value: 24 of 24 such pairs move a case; 3 more cannot apply", 1],
  ["killed    validator, the condition model skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition effort skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition source skipped where another field has one value: 27 of 27 such pairs move a case", 1],
  ["killed    validator, the condition coverage skipped where another field has one value: 22 of 22 such pairs move a case; 5 more cannot apply", 1],
  ["killed    validator, the condition no-commits skipped where another field has one value: 26 of 26 such pairs move a case; 1 more cannot apply", 1],
  ["killed    validator, the condition same-sha skipped where another field has one value: 26 of 26 such pairs move a case; 1 more cannot apply", 1],
  ["killed    validator, the condition finding-ids skipped where another field has one value: 26 of 26 such pairs move a case; 1 more cannot apply", 1],
  ["killed    validator, the condition next-route skipped where another field has one value: 26 of 26 such pairs move a case; 1 more cannot apply", 1],
  ["killed    validator, the condition brief-findings skipped where another field has one value: 21 of 21 such pairs move a case; 6 more cannot apply", 1],
  ["killed    validator, the condition brief-verdict skipped where another field has one value: 22 of 22 such pairs move a case; 5 more cannot apply", 1],
  ["killed    validator, the condition brief-fields skipped where another field has one value: 22 of 22 such pairs move a case; 5 more cannot apply", 1],
  ["left out  validator, 7 pairs that cannot apply, since the rule is broken only by a pass that .elenchus.json does not have: pass-configured, each skipped where the pass given is 0, or where the pass given is 1, or where the pass given is 1.5, or where the pass given is 1.7, or where the pass given is 2, or where the pass given is 2.5, or where the pass given is 3; 7 of them judged, and 0 of the 3017 lines judged under them differ", 1],
  ["left out  validator, 3 pairs that cannot apply, since the rule is broken only by another value than these three: recommended-by, each skipped where route.recommended_by is null, or where route.recommended_by is AGENTS.md, or where route.recommended_by is PM; 3 of them judged, and 0 of the 1293 lines judged under them differ", 1],
  ["left out  validator, 2 pairs that cannot apply, since the rule is broken only by another value than these two: confirmed-by, each skipped where route.confirmed_by is null, or where route.confirmed_by is Beni; 2 of them judged, and 0 of the 862 lines judged under them differ", 1],
  ["left out  validator, 3 pairs that cannot apply, since the rule is broken only by a runtime that .elenchus.json does not list: runtime, each skipped where the runtime is Claude Code, or where the runtime is Cowork, or where the runtime is Codex; 3 of them judged, and 0 of the 1293 lines judged under them differ", 1],
  ["left out  validator, 5 pairs that cannot apply, since coverage is asked only on a pass that .elenchus.json marks for it: coverage, each skipped where the pass given is 0, or where the pass given is 1.5, or where the pass given is 1.7, or where the pass given is 2, or where the pass given is 3; 5 of them judged, and 0 of the 2155 lines judged under them differ", 1],
  ["left out  validator, 2 pairs that cannot apply, since the rule is asked only on a pass that does not write: no-commits, same-sha, each skipped where the pass given is 1.7; 2 of them judged, and 0 of the 862 lines judged under them differ", 1],
  ["left out  validator, 2 pairs that cannot apply, since a record with no findings breaks neither rule: finding-ids, brief-findings, each skipped where the record has no findings; 2 of them judged, and 0 of the 862 lines judged under them differ", 1],
  ["left out  validator, 1 pairs that cannot apply, since a record with no next_route does not break the rule: next-route, each skipped where the record has no next_route; 1 of them judged, and 0 of the 431 lines judged under them differ", 1],
  ["left out  validator, 15 pairs that cannot apply, since a brief's rule is asked on Pass 0 and Pass 1.5 only: brief-findings, brief-verdict, brief-fields, each skipped where the pass given is 1, or where the pass given is 1.7, or where the pass given is 2, or where the pass given is 2.5, or where the pass given is 3; 15 of them judged, and 0 of the 6465 lines judged under them differ", 1],
  // The validator with one part changed: 513 lines, held by the condition each part is filed under and the number of parts filed
  // there. No row holds one part's own count of lines.
  ["killed    validator, one part changed, one-block: ", 2],
  ["killed    validator, one part changed, schema: ", 4],
  ["killed    validator, one part changed, pass: ", 12],
  ["killed    validator, one part changed, pass-configured: ", 1],
  ["killed    validator, one part changed, pr: ", 11],
  ["killed    validator, one part changed, output-sha: ", 12],
  ["killed    validator, one part changed, posted-by: ", 12],
  ["killed    validator, one part changed, recommended-by: ", 15],
  ["killed    validator, one part changed, confirmed-by: ", 15],
  ["killed    validator, one part changed, runtime: ", 11],
  ["killed    validator, one part changed, model: ", 43],
  ["killed    validator, one part changed, effort: ", 39],
  ["killed    validator, one part changed, model and effort: ", 7],
  ["killed    validator, one part changed, source: ", 22],
  ["killed    validator, one part changed, coverage: ", 6],
  ["killed    validator, one part changed, no-commits: ", 7],
  ["killed    validator, one part changed, same-sha: ", 10],
  ["killed    validator, one part changed, no-commits and same-sha: ", 3],
  ["killed    validator, one part changed, finding-ids: ", 22],
  ["killed    validator, one part changed, briefs: ", 4],
  ["killed    validator, one part changed, brief-verdict: ", 4],
  ["killed    validator, one part changed, brief-fields: ", 12],
  ["killed    validator, one part changed, next-route: ", 21],
  ["killed    validator, one part changed, chain-arguments: ", 3],
  ["killed    validator, one part changed, earlier-records: ", 31],
  ["killed    validator, one part changed, standing: ", 7],
  ["killed    validator, one part changed, chain-start: ", 7],
  ["killed    validator, one part changed, chain-link: ", 11],
  ["killed    validator, one part changed, chain-end: ", 5],
  ["killed    validator, one part changed, chain-commits: ", 64],
  ["killed    validator, one part changed, chain-authors: ", 31],
  ["killed    validator, one part changed, chain-runtime: ", 14],
  ["killed    validator, one part changed, git: ", 30],
  ["killed    validator, one part changed, arguments: ", 11],
  ["killed    validator, one part changed, brief-findings: ", 2],
  ["killed    validator, one part changed, ok: ", 2],
  // The cases with one thing taken out or made weaker, set against the spec's list: one line for each kind of edit.
  ["killed    cases, a case taken out: 93 of 93 such edits are differences against the spec's list", 1],
  ["killed    cases, a mark taken out: 39 of 39 such edits are differences against the spec's list", 1],
  ["killed    cases, a result made weaker: 180 of 180 such edits are differences against the spec's list", 1],
  ["killed    cases, a record taken out: 680 of 680 such edits are differences against the spec's list", 1],
  ["killed    cases, another case's review: 8554 of 8554 such edits are differences against the spec's list", 1],
  ["killed    cases, a stop taken out: 7 of 7 such edits are differences against the spec's list", 1],
  ["killed    cases, a stop made weaker: 14 of 14 such edits are differences against the spec's list", 1],
  // What the line of the pairs reads, with one thing wrong at a time.
  ["killed    pairs, a pair left out of the pairs given: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a pair given twice: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a pair given that the table does not name: 1 of 1 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a count that is one too many: 5 of 5 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a count taken out: 5 of 5 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a row taken out of the table: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a row that names another row's case: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a row that names another pass: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, another result in the list for a pair's case: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a pair's case taken out: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a pair's case that reports what it asks for: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a pair's case with a second record that reports another value: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  ["killed    pairs, a second case that holds a pair's mismatch: 16 of 16 such edits are differences on the line that holds the pairs", 1],
  // What the line of the comments served reads, with one thing wrong at a time.
  ["killed    comments served, a comment served that reports another model than its record: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served that asks for another effort than its record: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served without a field of its record: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served with a field that its record has not: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served with no json block: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served whose json block is not JSON: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served that is a copy of the one its event holds: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a record whose event names another address than its comment's: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a record's comment that is not served: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a comment served that no event posts: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a record left out with its comment: 697 of 697 such edits are differences on the line that holds the comments served", 1],
  ["killed    comments served, a note served with a record in it: 2 of 2 such edits are differences on the line that holds the comments served", 1],
  // What a seat may report, with one thing wrong at a time, and the two controls of those edits.
  ["killed    reported values, a second value that the same list holds: 16 of 16 such edits are differences on the line that holds what a seat may report", 1],
  ["killed    reported values, a second value that no list holds: 10 of 10 such edits are differences on the line that holds what a seat may report", 1],
  ["killed    reported values, another listed value in its place: 10 of 10 such edits are differences on the line that holds what a seat may report", 1],
  ["killed    reported values, nothing in its place: 10 of 10 such edits are differences on the line that holds what a seat may report", 1],
  ["control   the edits of what a seat may report, built for keel's configuration with one list cut to its first value, 4 lists in turn: 0 of 146 leave the configuration as it was, and 146 of 146 are a difference on the line", 1],
  ["control   the edits of the kind \"a second value that no list holds\", built for keel's configuration with a-made-up-value listed as a model of Claude's: each of 11 adds one value, a-made-up-value-more, which is written in none of that configuration's lists, and each is a difference on the line", 1],
  // The cases with one part of what they expect made wrong, each judged.
  ["killed    cases, a FAIL that the case does not print: 93 of 93 such edits differ when the case is judged", 1],
  ["killed    cases, a NOTICE that the case does not print: 93 of 93 such edits differ when the case is judged", 1],
  ["killed    cases, an UNVERIFIED that the case does not print: 93 of 93 such edits differ when the case is judged", 1],
  ["killed    cases, another step for status to name: 93 of 93 such edits differ when the case is judged", 1],
  ["killed    cases, another reason for the validator: 93 of 93 such edits differ when the case is judged", 1],
  ["killed    cases, the mark for the FAIL that Read-back allows, turned over: 23 of 23 such edits differ when the case is judged", 1],
  ["killed    cases, a FAIL of the case left out of its result: 55 of 55 such edits differ when the case is judged", 1],
  ["killed    cases, a FAIL that is not printed right after a record: 6 of 6 such edits differ when the case is judged", 1],
  ["killed    cases, another rule on a stop: 7 of 7 such edits differ when the case is judged", 1],
  ["killed    cases, another reason for the validator on a stop: 7 of 7 such edits differ when the case is judged", 1],
  ["killed    cases, another rule to the end: 4 of 4 such edits differ when the case is judged", 1],
  // The run with one step left out, and the planted fault for each build.
  ["killed    run, case 36 is not judged: 1 of 128 lines differ, first spec: the run itself, set against the same list", 1],
  ["killed    run, case 32d is not replayed one record at a time: 1 of 128 lines differ, first spec: the run itself, set against the same list", 1],
  ["killed    run, the stops of case 36 are not run: 1 of 127 lines differ, first spec: the run itself, set against the same list", 1],
  ["killed    run, the first stop of case 36 is judged twice, in place of its second: 1 of 129 lines differ, first spec: the run itself, set against the same list", 1],
  ["killed    validator, also count a replaced record's commits, on a Claude build: 9 of the 28 sequences it passes leave a commit in no record that stands", 1],
  ["killed    validator, also count a replaced record's commits, on a Codex build: 9 of the 28 sequences it passes leave a commit in no record that stands", 1],
  // The second control of state left between runs, after the last run's own cases and comments are spoiled.
  ["control   keel's own configuration, after every mutant and with the last run's own 93 cases and 924 validator comments spoiled, inside each expectation and as a whole, with the validator's cases: 0 of 1113 lines differ", 1],
  // The empty line, and the count that ends the run.
  ["", 1],
  ["53 configuration mutants, 16 of them one for each pair of listed values and 2 that list a value no pair is written for, 29 validator conditions dropped, 527 pairs of a condition and another field's value, 513 validator parts changed, with 5788 of the 233968 lines judged under them differing, 9567 edits of the cases, 171 edits of what the pairs' line reads, 7669 edits of the comments served, 46 edits of what a seat may report, 567 expected results made wrong, 4 steps of the run left out, 1 planted fault; 0 survived; 0 caught only by a run that threw; 2 controls, no line differs; 2 controls of a run that throws, each line marked; 1 control of the rule for a pair's mutant, asked 64 times; 1 control of the rule for a mutant that lists a value, asked 6 times; 1 control of the edits of what a seat may report, on 4 lists cut to one value; 1 control of the lines judged before the first mutant, 1118 of them; 0 runs under a changed configuration that judge other lines than the run under keel's own; 1 control of the rule for such a run, asked 212 times; 1 control of the value that no list holds, on 11 edits", 1],
];
