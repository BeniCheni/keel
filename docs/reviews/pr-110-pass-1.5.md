# Pass 1.5 brief: PR #110 (one `macos` job on `xcode-27` for all of CI's macOS work, issue #99)

Written by the PM on 2026-12-22 (America/New_York), after Codex's Pass 1 at `0ac4bea5ac448c573d5891653ac74cfe3766e19d` (https://github.com/BeniCheni/keel/pull/110#issuecomment-7961705766, posted 12:55:20 EST from Beni's login). Kept at `~/code/keel-receipts/issue-99/pr-110-pass-1.5.md` until #110's records PR, which lands it as `docs/reviews/pr-110-pass-1.5.md`. The Pass 0 brief, `pr-110-pass-0.md`, is unchanged.

## Pass 1

- Seat: Codex, requested GPT-6.3 Astra Extra High. The session reported neither its model nor its effort, and its seat record says so. No fallback.
- Verdict: **Not mergeable**. Two High (F3, F4), eight Medium, no Low.
- Pins at the PM's read: `main` `801aae9`, head `0ac4bea`. Neither moved. CI at the head is four of four green.
- What it upheld, in short: the gate rejected both hosted failures, the hand-written reader and a real YAML parser agree on the file at the head, and both Nodes pass all 1,622 tests locally. The nine edits that survived are holes in the tests, not faults in the workflow as it stands.

## Rulings from Beni

Rulings 1 to 5 are in the Pass 0 brief, word for word. One was added after it:

6. 2026-12-22, 12:37 EST, **"Yes"**, to "Do you accept that `pnpm verify` stops running on macOS 26?". It closes the gap that the Pass 0 brief names under ruling 1. It covers that cost and no other. Pass 1's prompt was handed over before it, so that seat did not have it.

## Per finding

Every finding reproduces at `0ac4bea`. Line numbers are the head's. The PM made each of the nine surviving edits alone and ran the two test files that read the workflow and its tools (18 of 18 pass each time). It then ran the whole tooling suite with M67, M68 and M69 alone, and once with M42, M47 and M57 to M60 all in place: 201 of 201 each time. Pass 1 reports the whole suite for each edit alone. The PM contests none, and disputes no severity.

| # | Severity | PM | What the PM ran or read | Rework, round 1 |
| --- | --- | --- | --- | --- |
| F1 | Medium | Accept | The tests' own `started`, with only `Node version (node 24)` failing, ends at that step, so no Swift step starts. `verify.yml:54`, S00 `:37` and the changelog entry all say that the Swift part needs the *install* | Yes. `iOS SDK` waits for the Node 24 install to succeed, not for the version print. T5 and T6 follow, and so do the body's lines 51 and 77 |
| F2 | Medium | Accept | In a copy of the head switched to `81cbaf6` (6 files differ), both steps' own scripts exit 0. `git status` compares with whatever HEAD is now | Yes. The check also fails when HEAD is not the commit that the job was given. See the note under this table |
| F3 | High | Accept | M57 to M60 survive. With M57, `git clean -nffdx` lists 5 paths without the hidden argument and none with it. The class is wider than U+00A0: 17 characters that JavaScript's `trim` drops change the command by Ruby's YAML parser (U+00A0, U+1680, U+2000 to U+200A, U+202F, U+205F, U+3000, U+FEFF). GitHub's own parser was not tested | Yes. For the reader, a blank line is one that holds ASCII spaces only, in the steps and in the text before the first job. A regression feeds it all 17, a tab among them as an 18th, and fails without the fix |
| F4 | High | Accept | M47, M67, M68 and M69 survive. Under M68 the checker exits 0 with `macos` failed. The real checker rejects every one of these inputs. The two tests and the checker are word for word `main`'s, so the hole is older than this PR, but this PR puts all of macOS behind that one result | Yes, in the tests alone. `tools/ci/needs-check.mjs` stays as it is (item 1f). Feed it `cells` and `macos` in both orders, with one bad result at a time in each, `abandoned` included: a hosted run gave that result (job 157295690237) |
| F5 | Medium | Accept | A second `macos`, failed or skipped, placed last: both assessors return no error. Placed first, they do. `main`'s version had the same `find` | Yes. Each needed name must appear exactly once, as `verify` must. Test both orders, on both paths |
| F6 | Medium | Accept | M42 survives | Yes. A run in which all three needed jobs failed gives exactly `failed job count 3` |
| F7 | Medium | Accept | S00 Decision 5 says that the PR body states the macOS limit. Lines 27, 47 and 199 are the body's only mentions of a network, and none says it. Line 27 says "no network call", and `macos` gains a `git fetch` | Yes, in the body |
| F8 | Medium | Accept | S00 `:57` still tells the reader to take the failure run from `s00/probe-verify-red`, and two sentences later says that such a run no longer passes | Yes. Put the old procedure in the past tense, and name the kind of run that serves now |
| F9 | Medium | Accept | S00 `:37` and body line 50 say "no later part waits for it". Steps run one after another, so later parts do wait; what they do not need is for the check to pass. Body line 278 says that the first part's conditions "mean what no condition means", which is false for `Checkout unchanged (node 26)`: with no condition it would not start after a failed `pnpm verify` | Yes, in both files. Body line 51's "No step starts after a cancellation" should also say that it speaks of the job's own steps, since actions have clean-up steps of their own |
| F10 | Medium | Accept | `main`'s `swift` job had no `Fetch origin/main` step and its own runner. At the head, that step failing stops everything after it. The head's log restores the same pnpm cache twice on one machine, which is one shared store | Yes, in the body's "What gets worse". See the four costs below |

**Note on F2.** The hosted log shows the job's checkout at `13c57a7`, the merge of `0ac4bea` into `801aae9`, which is the commit GitHub gave that run. `$GITHUB_SHA` is the natural thing to compare with. The PM has not checked its value in a log, nor the case of a push to `main`. The next hosted run shows it for a pull request, and the body should say that a push to `main` is first shown after the merge. A `git rev-parse` that fails must fail the step, an unset `GITHUB_SHA` must fail it too, and the message must say which of the two things went wrong: a moved commit or a changed file. This is inside rulings 4 and 5, which ask for a step that fails the job when the part leaves the checkout changed.

**The four costs under F10** that the body does not state, or states in part:

1. A failed `Fetch origin/main` now also stops the Swift checks. `main`'s `swift` job did not fetch.
2. The three parts share one machine. Each Node part has its own install, but the pnpm store, the runner's temporary files and any change to the job's environment carry over from one part to the next. Pass 1 saw no contamination.
3. A `pnpm verify` on macOS that takes longer than the old cells' 20 minutes can now pass inside the shared 40.
4. A red `macos` no longer says by its name which Node, or whether Swift, failed. The step list does.

None is new work: each follows from putting the three in one job, which ruling 1 chose. The PM did not name them to Beni then, so the PM puts them to Beni now. An answer goes under "Round 1, completed".

## What round 1 must show

The builder replays these against its final text and puts the result in the body. "Fails" means that `pnpm test:tooling` exits nonzero for the reason given, with the edit made alone.

| Case | Expected |
| --- | --- |
| Pass 1's M57, M58, M59, M60 | Each fails, because the reader refuses the line |
| Pass 1's M47, M67, M68, M69 | Each fails, on the checker's tests |
| Pass 1's M42 | Fails, on the all-red run |
| A second `macos`, failed and skipped, first and last, on a success run and on a failure run | Refused, all eight |
| `iOS SDK` waiting for `version_24` again | Fails T5 and T6 |
| Each Node's checkout script in a clean folder on another commit; with `GITHUB_SHA` unset | Exits nonzero, and says which |
| Each regression for F3 and F4, on `0ac4bea`'s reader and on each mutated checker | Fails without the fix |

The body's table of 70 edits says it was made at `0ac4bea`. After round 1, either run it again at the new head, or label it with the commit it stands at and run again there every edit that touches a line, step or test that round 1 changed. Say which.

## Commits

Two fix commits, pushed one at a time, the second only after CI is green on the first (`AGENTS.md:47`, `:97`).

1. **The tests and the evidence tool:** F3, F4, F5, F6. No file under `.github/workflows/`, so the builder pushes it.
2. **The workflow, its tests and the documents:** F1, F2, F8, F9, with the workflow's comment, S00 and the changelog brought to what the job then does. It changes `.github/workflows/verify.yml`, so Beni pushes it over SSH.

Then the body: F7, F9, F10, ruling 6, the new head, counts, hosted run and edits. No amend, no force-push, no closing word next to #99.

The body has no list of the kind that Listed values asks for (`AGENTS.md:138`), so that limit lowers nothing. If such a list, a left-out line or a field named as untested is first written now, after Pass 1, it gives no limit without Beni's word (his ruling of 2026-12-20 on #103's F22, in force until issue #106 is fixed).

## Authorship record

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `81cbaf6`, `7a65c6d`, `aa4c6f1`, `731bd7a`, `0ac4bea` | Claude | Codex, Pass 1 |
| `fd1ecd2`, `2bf4677` (round 1) | Claude | Codex, Pass 2 |
| `d12d15f` (round 2) | Claude | Codex, the re-read |

This is round one of at most two.

## Round 1, completed

Two commits on `0ac4bea`, with no force-push. The head is `2bf467775f4b799a4307e2c791b579d70cef2e9d`.

| Commit | Findings | Pushed by | Run | Result |
| --- | --- | --- | --- | --- |
| `fd1ecd218acc5fa5b1dfb0a772331f5d35bdcbed` | F3, F4, F5, F6 | the builder | 51132103404 | green on attempt 2 |
| `2bf467775f4b799a4307e2c791b579d70cef2e9d` | F1, F2, F8, F9 | Beni, over SSH | 51153046369 | green on attempt 2 |

Attempt 1 of each run got no macOS runner: `macos` was cancelled with no step run, after 15 min 40 s and 15 min 2 s, and `verify` went red for it. Both second attempts were started from Beni's login. Neither the PM nor the builder started them. `2bf4677` replaces `2709b6a`, which was never pushed: the PM sent one comment back before the push. F7, F10 and F9's lines in the body are edits of the body, last edited 15:18:43 EST.

The PM's check, 2026-12-22, at `2bf4677` in its own clone:

- **Verify.** Install and `pnpm verify` on Node 24.22.2 and 26.13.0: exit 0, 615, 667, 139 and 204 tests, a clean tree and an empty data folder after each.
- **The cases above.** All hold. Each of 32 single edits fails as many tests as the body's table says: Pass 1's nine survivors, and 23 of the builder's. The PM ran the two test files that read the workflow and its tools, not the whole suite. It did not run the other 60 rows of the table.
- **Duplicate jobs.** The body's block refuses all eight cases with `macos count 2`.
- **Checkout scripts.** Each Node's own script exits 1 on another commit, with `GITHUB_SHA` unset and with a file added, and says which. On the right commit with nothing changed it exits 0.
- **`GITHUB_SHA` on a hosted run.** Both steps of job 157993745684 printed `da08889e85935be9be9351df24bb1e5f02e63007`, whose parents are `801aae9` and the head. That is GitHub's merge of the PR into `main`, and the commit the job checked out. This answers the note on F2 for a pull request. A push to `main` is first shown after the merge.
- **Evidence tool.** `pnpm -s test:ci-evidence -- --success-run 51153046369 --failure-run 50948112119` prints `ci-evidence ok`. The S00 probe as the failure run and the baseline as the success run are both refused, as the body says.
- **Scope.** `git diff --check 801aae9..HEAD` exits 0. `tools/ci/needs-check.mjs` is unchanged since `main`. All seven commits are `Claude <noreply@anthropic.com>`.

What the builder did beyond the list, all accepted by the PM: 20 characters in the reader's test, not 18; ideas rows 104 and 108 follow the workflow lines that moved; a passing checkout check prints the commit it compared with.

**The four costs under F10** are in the body's "What gets worse". The PM put them to Beni on 2026-12-22 and has no answer yet. They stay open for him, at Pass 3 at the latest, and are no ground for a seat to stop.

## Notes carried, no change in #110

- Ideas row 104 cites `docs/specs/s04-closes-store.md:243` for a line that is now `:247`. The citation is `main`'s, and the build brief kept the rest of that row as it was. For a later documents PR.
- Retro: Pass 1 found F3 by running the parsed command, where comparing step lists had shown nothing.

## Next, after Pass 1

Pass 2: Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High (`AGENTS.md:23`), once round 1 is pushed and green. It adjudicates F1 to F10 and gives round 1's commits their cold read.

## After Pass 2

Codex, requested GPT-6.2 Sol High; the session reported neither its model nor its effort, and its seat record says so. https://github.com/BeniCheni/keel/pull/110#issuecomment-7973882853, posted 19:46:19 EST on 2026-12-22 from Beni's login, at `2bf4677`. Verdict: **Not mergeable**. F1 to F10 accepted and closed. Six new findings: F12 High, the other five Medium. It cold-read `fd1ecd2` and `2bf4677`. It marks F11 and F12 "Fix before merge" and F13 to F16 "Can carry". Privacy and private-list counts are 0, but for the body's labelled step-id example, which the tripwire counts once.

The PM checked the pins again at 20:02 EST: `main` `801aae9`, head `2bf4677`, neither moved, four of four checks green.

### Per finding

The PM reproduced all six at `2bf4677` in its own clone, contests none and disputes no severity. Its scripts and their output are in `~/code/keel-receipts/issue-99/pm-round2/`.

| # | Severity | PM | What the PM ran or read | Rework, round 2 |
| --- | --- | --- | --- | --- |
| F11 | Medium | Accept | GitHub's changelog post of 2026-10-15 says the image is generally available and was "previously in public preview". Commit `6d72cf2`, of 2026-11-23, only takes the mark off the README and links that post. The PM's Pass 0 brief carried the date as a claim to check (row 19) and gave the commit as its proof, which shows only when the mark went | Yes. S91 item 4 and the body give both dates, each for what it is |
| F12 | High | Accept, and it is wider than reported | With the `NEEDS` fallback removed, the two test files pass and an all-green `NEEDS` exits 1. The PM's own edit goes the other way: `process.argv[2] ?? (process.env.NEEDS && "{}")` makes the checker exit 0 for a failed `macos`, and the whole tooling suite still passes, 204 of 204. So the tests do not hold the gate on the one path that `verify` uses. `main`'s tests have the same gap; this PR puts all of macOS behind it, as with F4 | Yes, in the tests alone. `tools/ci/needs-check.mjs` stays as it is (item 1f) |
| F13 | Medium | Accept | Three edits to `evidence.mjs` survive the whole suite: three `verify` records accepted on the green path, the same on the red path, and a needed job with no conclusion accepted as green. The real tool refuses all three | Yes. F12 opens the same test file, so carrying it would save nothing |
| F14 | Medium | Accept, and it is wider than reported | In a comment, the tests' reader takes 63 characters that Ruby's YAML parser refuses: U+0000 to U+0008, U+000B, U+000C, U+000E to U+001F, U+007F to U+0084, U+0086 to U+009F, U+FFFE and U+FFFF. It also takes U+FFFD, which is what a byte that is not UTF-8 becomes when Node reads the file, and Ruby refuses such a byte. All 11 comment lines of the workflow are printable ASCII | Yes, for the whole class and not the vertical tab alone |
| F15 | Medium | Accept | Both Nodes' scripts exit 0 with a new file under the ignored `node_modules` | Yes, in the changelog entry |
| F16 | Medium | Accept | On `main` each macOS cell had 20 minutes and `swift` had 40; three parts of 15 minutes each fit those and pass 40 together. `actions/setup-node` at `49933ea` saves its cache under `post-if: success()`, and in the red probe (run 50948112119) both `Post Setup Node` steps were skipped though Node 24 passed. On `main` a failed checkout or pnpm setup cost one job's result, and now it costs all three parts' | Yes, in the body |

### What round 2 must do

The last of two. One fix commit for F11 to F15, then the body. No file under `.github/workflows/` changes, so the builder pushes it. `tools/ci/needs-check.mjs`, `tools/ci/evidence.mjs` and `tools/ci/matrix.mjs` do not change either: every one of these is a hole in a test or a sentence, and the tools answer rightly today.

1. **F12.** T14 runs every one of its cases the way `verify` does: the JSON in `NEEDS` and no argument. It keeps running them with the argument too, so nothing that is caught now stops being caught. Two results join its list: `timed_out`, and no `result` at all. N1 to N3 stay word for word as on `main`.
2. **F13.** The evidence tests add three `verify` records on the green path and on the red path, and a missing conclusion for each needed job and for `verify`, on both paths. Watch the helper `jobs`: its second parameter has a default, so passing `undefined` for `verify` gives `"success"`.
3. **F14.** The reader skips a comment line only when the line is printable ASCII, and throws on any other. A new test puts each of the 64 characters in F14's row into a comment and expects the reader to throw, and shows that a plain comment in the same place changes nothing. T12 and T16 keep their present assertions.
4. **F11.** In S91 item 4: "GitHub announced general availability for `xcode-27` on 2026-10-15", with the link to GitHub's post, and commit `6d72cf2` took the preview mark off the README row on 2026-11-23. Ruling 6 (`:23`) stays word for word. The body's line on S91 follows.
5. **F15.** In the changelog entry: "Each Node part ends by checking that `pnpm verify`, passed or failed, left the checkout on the commit the job was given, and that Git reports no tracked file changed and no untracked file added, ignored files aside."
6. **F16, in the body's "What gets worse".** "The limit itself is ample for a run that does not hang" goes. In its place: the longest run so far is 8 min 16 s, and three parts that each fit their old limit can together pass 40 minutes. Two costs join the list: a failed checkout or pnpm setup now costs all three parts' results, and once any part fails, no part saves the pnpm cache, so a cache that was missing stays missing. The line that says four costs were not named when one job was chosen also says that these three were found at Pass 2, and that the PM puts them to Beni with the four at Pass 3.

**What it must show.** Each edit alone, on Node 24.22.2, with `pnpm test:tooling`. "Fails" means that it fails for the reason given.

| Edit | At `2bf4677` | After round 2 |
| --- | --- | --- |
| The checker without `?? process.env.NEEDS` | passes | fails T14 |
| The checker reading `process.argv[2] ?? (process.env.NEEDS && "{}")` | passes | fails T14 |
| The checker letting `macos` be `timed_out` | passes | fails T14 |
| The checker letting a job have no `result` | passes | fails T14 |
| `assessSuccess` taking three `verify` records | passes | fails |
| `assessFailure` taking three `verify` records | passes | fails |
| `assessSuccess` taking a needed job with no conclusion | passes | fails |
| `verify.yml` with a raw vertical tab in a comment after the Node 24 clean | passes | fails, on the reader |
| The reader's comment line as it is at `2bf4677` | n/a | fails the new test |
| Pass 1's M47, M57 to M60, M67 to M69, M42, and rows R01 and R02 | fails | still fails |

What the unchanged tools answer for the new cases, from the PM's `stock.mjs`: `needs-check: macos result is timed_out` and `needs-check: macos result is undefined`, exit 1; `verify count 3` for three `verify` records on the green path and `verify did not fail` on the red path; `macos is undefined` and `verify is undefined` for a missing conclusion on the green path; on the red path `another job was not success` for another needed job and `verify did not fail` for `verify`.

The body's table of 92 edits stands at `2bf4677`. After round 2, run again at the new head every row whose edit is in a file that a changed test reads or in a test that changed, and label the rest with `2bf4677`, or run them all. Say which. **The body holds 58,406 characters and GitHub takes 65,536**, so shorten round 1's section rather than drop a claim or its command.

### Looked at, and left

- The workflow's comment says "no untracked file added", and Git counts an ignored file as untracked. S00 says plainly that ignored files are not looked at. Low. A change to `verify.yml` would need Beni's own push for one comment, so it is carried for the next change to that file.
- The checker exits 0 on an empty object and on a payload that names only one job. That is `main`'s, item 1f keeps the file as it is, and T7 pins `needs: [cells, macos]`.
- The commit message of `fd1ecd2` says that all the extra white space reads as text in YAML. It is 17 of 20, as `2bf4677` and the test's own comment say. A pushed message is not rewritten.

### After round 2

Both rounds are then used. Codex re-reads at round 2's head and gives its commit the cold read (`AGENTS.md:23`). Then Pass 2.5, a fresh Claude session on Opus 5.6 Extra High. Then Beni at Pass 3, with the costs of the one job: the four under F10 and the three under F16. Anything still open after round 2 goes to Beni. The body has no list of the kind that Listed values asks for, so the paragraph under "Commits" above still holds.

### Round 2, completed

One commit on `2bf4677`, with no amend or force-push: `d12d15f77ee035ee328cea40808ff226f2eb1fc9`, for F11 to F15, pushed by the builder. F16 and F11's line are changes to the body, last edited 21:58:17 EST. Run 51217454515: attempt 1 got no macOS runner (`macos` cancelled after 15 min 1 s with no step run, `verify` red for it). The PM re-ran the failed jobs at 20:46 EST on Beni's word, "Yes, re-run", and attempt 2 is green, four of four.

The PM's check, 2026-12-22, at `d12d15f` in its own clones:

- **Scope.** `git diff --stat 2bf4677..HEAD` names `CHANGELOG.md`, `docs/specs/s91-ios-foundation.md` and `tools/acceptance/test/needs-check.test.mjs`. Nothing under `.github/` or `tools/ci/` changed. `git diff --check 801aae9 HEAD` exits 0. The commit is `Claude <noreply@anthropic.com>`. S91's ruling 6 and the four Swift steps hash as on `main`.
- **Verify.** Install and `pnpm verify`, each Node alone: exit 0 on 24.22.2 and 26.13.0, 12 of 12 steps, 615, 667, 139 and 205 tests, a clean tree and an empty data folder after each.
- **The table above.** 22 edits, each alone, against the two test files that read the workflow and its tools: all fail, none on a timeout. They are the table's, plus a checker that reads only `NEEDS` and `assessFailure` taking a needed job with no conclusion. The whole suite for each edit is the builder's report: 111 of 111 fail.
- **Hosted.** `macos` waited 19 s and ran 7 min 16 s, 25 steps, 205 of 205 tooling tests on each Node with no timeout, 53 Swift tests with 5 skipped, 9 of 9 binary controls. `pnpm -s test:ci-evidence -- --success-run 51217454515 --failure-run 50948112119` prints `ci-evidence ok`.
- **The body.** 64,190 characters. The table has all 92 rows of round 1 and 19 new ones. Round 1's section is shorter. The four commands that are gone named the old head or run, or are there in a longer form.

**Beyond the rows above, all accepted by the PM:** T14 also refuses a call with no input. T15 also puts a needed job into a failure run three times. T9 also takes the conclusion from the failed job itself. T17 also refuses a tab and an accented letter in a comment.

**Open, for the re-read to weigh: two tests can run out of time.** T16 (round 1) and T17 (round 2) read the workflow thousands of times each, under vitest's default limit of 5 seconds, where the tests that start other programs have 180. On hosted runners T16 took 0.55 to 0.76 s and T17 0.76 to 1.0 s. On this Mac, with two whole suites side by side, T16 went past 5 s on both Nodes and T17 on Node 26; each Node alone passed. At `2bf4677` the PM ran both Nodes side by side and none timed out, but the machine was less loaded then, so this does not show that round 2 made it worse. A timeout turns `verify` red and never green, so it cannot hide a fault. It can cost a re-run of the whole `macos` job. The body says so, under "What gets worse". The PM would carry it, as other tests in `packages/core` and `packages/plugin-mln` have the same limit and have gone past it here too. **So run one Node at a time.**

Both rounds are used. Anything that the re-read or Pass 2.5 finds goes to Beni at Pass 3.

## After the re-read of round 2

The re-read (Codex, the Pass 2 session, reporting GPT-6.2 Sol High; https://github.com/BeniCheni/keel/pull/110#issuecomment-7978256887, posted 22:43:11 EST on 2026-12-22 from Beni's login, at `d12d15f`): **Not mergeable**. F11 to F16 closed. F17 High, F18 and F19 Medium, all new. It would hold the merge for F17 and carry F18 and F19. Both Nodes 12 of 12, privacy and private-list counts 0 but for the body's labelled step-id example. At the PM's read, 22:44 EST, neither pin had moved.

The PM reproduced F17 and F18 at `d12d15f`. The scripts, both of GitHub's payloads and the output are in `~/code/keel-receipts/issue-99/pm-reread/`.

| # | Codex | PM | What the PM ran or read |
| --- | --- | --- | --- |
| F17 | High, hold | Accept the finding, and it is wider than reported. **The severity is contested: the PM reads Medium** | GitHub writes `NEEDS` over several lines and gives each job an empty `outputs`; T14's text has neither. Both of Codex's edits survive and refuse GitHub's green payload. Two edits of the PM's go the other way and survive too: a checker that lets a failed job through when it has `outputs`, and one that lets any text of several lines through. Each exits 0 on GitHub's own red payload, the one from attempt 1 of run 51217454515 (`macos` `abandoned`). The second passes the whole suite, 205 of 205. The checker as it is answers both payloads rightly: exit 0 for green, 1 for red. The PM's brief for round 2 did not ask for GitHub's format |
| F18 | Medium, carry | Accept | An empty list accepted by either assessor, and names compared without case, all pass the whole suite. The tool as it is refuses all three |
| F19 | Medium, carry | Accept, carry | The PM's runs above. The same kind of fault, a heavy test under the default 5 seconds, was F16 on PR #100, rated Low there and carried in issue #101 |

**Why the PM reads F17 as Medium.** `AGENTS.md`, Severity, puts "a surviving mutant off a boundary" at Medium, and "a test that cannot fail" at High. F12 was High because no test gave the checker any input in `NEEDS` that it had to pass, or any failed job there. T14 now does both, for both jobs and in both orders, and fails for every edit of F12. What is left is a mutant that needs a feature of GitHub's text that T14's text lacks. `main` has the same gap, this PR does not change the checker, and the two hosted attempts at this head show it giving the right answer to the real red and the real green payload. Against that: the claim is about the one check that `main` requires, and an edit of one line lets a failure through with the suite green. That is Codex's ground, and it is a fair one.

**What follows from the answer.** Both rounds are used (`AGENTS.md:40`), and an open High makes the verdict "not mergeable" (`:148`).

- **High:** a third round. A prompt cannot loosen `AGENTS.md`, so the exception has to be on `main` first, by its own sensitive-path PR. That is how PR #93 got its third round, through PR #96, and the Codex seat stopped until it was there. PR #109, open, also changes `AGENTS.md`.
- **Medium:** no High is open. Pass 2.5 runs next at `d12d15f`. F17, F18 and F19 go in one issue, and one small PR that changes tests alone fixes them, before any change to `tools/ci/`. PR #93's F15 went this way, on Beni's word of 2026-12-16, "Medium".

### Ruling from Beni, F17's severity

7. 2026-12-22, about 22:55 EST. The PM asked: "Is F17 High or Medium?", after giving Codex's position and its own as the table above does, and what each answer means. For Medium it said: "Pass 2.5 runs next on the current commit. F17 to F19 go into one issue, fixed by a small tests-only PR before anyone changes the checker." Beni answered: **"Medium"**.

So F17 is Medium from here on, no High is open, and there is no third round. Pass 2.5 runs at `d12d15f`: a fresh Claude session on Opus 5.6 Extra High (`AGENTS.md:25`, with Beni's ruling of 2026-12-21 that 5.6 replaces the 5.5 pins at the same efforts). F17, F18 and F19 stay open and go to Beni at Pass 3, with whatever Pass 2.5 finds. The PM files the one issue then, so that it holds all of it. The ruling is not in #110's body: it came after the last round, so it is recorded here and goes into the records PR.

## After Pass 2.5

Pass 2.5 (Claude Code, Opus 5.6 Extra High, `local_6a68b280`; https://github.com/BeniCheni/keel/pull/110#issuecomment-7979227571, posted 23:23:42 EST on 2026-12-22 from Beni's login, at `d12d15f`): **Mergeable**. The shadow gate would escalate, for the sensitive paths alone. F1 to F16 closed, F17 to F19 open as ruled, and three new findings, F20 to F22. It would carry all six and hold the merge for none. Its full brief, squash message and merge commands are in `~/code/keel-receipts/issue-99/p25/`, with the PM's checks.

| # | Severity | PM | What the PM ran or read |
| --- | --- | --- | --- |
| F18, wider | Medium | Accept | Names matched by prefix also pass the tests |
| F20 | Medium | Accept, carry | The tests hold both tools to a list of bad results. Five edits, each of which refuses only some results, pass the two test files. Four of them together, with F18's prefix edit, pass the whole suite, 205 of 205. With either checker edit a `macos` whose result is "not success" gives exit 0. The tools as they are refuse it |
| F21 | Medium | Accept | The PM's own count, `p25/runner-rate.py`, first attempts after the body's window, read at 23:25 EST: 27 runs, no `xcode-27` in 9, no `macos-latest` in 9. Of 18 runs on the old workflow, 10 lost a macOS runner and 5 lost `xcode-27`. Of 9 on the new one, 4 did. So 4.7% was the PM's estimate from `swift` up to 21 December, and the day since does not fit it. One job still loses fewer runs than three did |
| F22 | Low | Accept | Three more costs follow from one job, and the PM did not name them with option 1: a re-run repeats all three parts, a failed Node 24 setup, clean or install stops Swift, and Swift no longer starts from a fresh checkout. The body states each one. With the seven of F10 and F16 that makes ten |

Pins, CI and scope at 23:24 EST: `main` `801aae9`, head `d12d15f`, four of four checks green, open, draft, four comments, no review. The merge commands parse in bash and zsh, the squash message has no closing word next to an issue, and the tripwire on the brief, the message and the comment exits 0.

**For Beni at Pass 3.** One job, now that the rate is known to move; the ten costs; whether rulings 3 and 4 are his words, since the PM has them second-hand; and one issue for F17 to F20, fixed by one PR that changes tests alone, before any change to `tools/ci/`. F21 and F22 need no change to the tree: the rate is measured under #99, and his answer on the costs settles F22. His answers are rulings 8 to 11 below.

### Rulings from Beni at Pass 3, 2026-12-23, about 09:15 EST

The PM put four questions on one card, each with what the answer means. The card first went up at about 23:30 EST on 2026-12-22 and was lost when the app closed, so it was asked again.

8. **One job.** "do you still want one macOS job on `xcode-27`?", with 9 of 27 and 10 of 18 as F21 gives them. Answer: **"Yes, one job (Recommended)"**. #99 stays open while the PM measures the rate for about two weeks after the merge.
9. **The ten costs.** "do you accept the ten costs of putting all macOS work in one job?", with all ten listed: the seven of F10 and F16 and the three of F22. Answer: **"Yes, accept all ten (Recommended)"**. This closes what was open under F10, F16 and F22.
10. **Rulings 3 and 4.** "Are both your words?", for "Accept it" and "Add the step", each with what it was about. Answer: **"Yes, both are mine (Recommended)"**. They are first-hand from here on.
11. **F17 to F20.** "Should I file one public issue on BeniCheni/keel for the test gaps F17 to F20, to be fixed by one small tests-only PR before anyone changes `tools/ci/`?" Answer: **"Yes, file it (Recommended)"**. Filed as https://github.com/BeniCheni/keel/issues/112. The PM first tried the 13 edits and all four fixes at `d12d15f` in a throwaway clone (`p25/fix-check.mjs`, `fix-check.txt`, `fix-limit.txt`): each edit passes before and fails after, and the clean suite passes with the fixes, 205 of 205.

None of the four is in #110's body, which predates them. They go into the records PR. Nothing else is open on #110. The merge is Beni's, with the commands in `p25/handoff.sh`, or the web page if GitHub refuses the token.

## Merged

Beni squashed #110 onto `main` as `13a8aa40441df3162886904aebee285d7a4ae0c7` at 09:27:34 EST on 2026-12-23 (`mergedAt` 14:27:34Z; `gh pr view 110 --repo BeniCheni/keel --json state,mergedAt,mergedBy,mergeCommit,headRefOid`; the commit's own time is 09:27:33). The PM checked it from 09:27 EST and again for these records:
- **The head and the tree.** The head at the merge was `d12d15f77ee035ee328cea40808ff226f2eb1fc9`. The squash's tree is `03af8ae32f501ef99ac17625ad28c5172538a26d`, the reviewed head's (`git fetch origin pull/110/head`, then `git rev-parse '13a8aa4^{tree}' 'd12d15f^{tree}'`). Its parent is `801aae9`.
- **Size and trailers.** 12 files, 934 insertions and 83 deletions (`git diff --shortstat 13a8aa4^ 13a8aa4`). Both trailers are there: `Co-authored-by: Claude <noreply@anthropic.com>` and `Co-authored-by: Codex <noreply@openai.com>` (`git log -1 --format=%B 13a8aa4`).
- **The squash message is Pass 2.5's.** The PM compared `git log -1 --format=%b 13a8aa4` with the message in Pass 2.5's handoff block, saved locally, and they match. It writes "Refs #99" and no word that closes an issue.
- **The branch is gone.** `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/s00/issue-99` prints nothing.
- **Issues.** #79, #99, #101, #104 and #106 were open after the merge, and so was #112 (`gh issue view <n> --repo BeniCheni/keel --json state`).
- **CI on the push to `main`.** Run 51356016714, attempt 1, created 09:27:37 EST (`gh api repos/BeniCheni/keel/actions/runs/51356016714 --jq .created_at`). Both Ubuntu cells had passed by 09:29:32. At 09:37 EST the PM read the `macos` job (158663638066) as still waiting for a runner, with no step run. **It ended red:** GitHub cancelled `macos` at 09:42:40 with no step run and no runner, and `verify` failed (`gh api 'repos/BeniCheni/keel/actions/runs/51356016714/attempts/1/jobs?per_page=50'`). Beni re-ran it by hand: attempt 2 started at 10:19:42 EST, by `BeniCheni` (`gh api repos/BeniCheni/keel/actions/runs/51356016714/attempts/2 --jq '[.run_started_at,.triggering_actor.login]'`), and **passed**, `macos` at 10:27:30 and `verify` at 10:27:44 (`gh api 'repos/BeniCheni/keel/actions/runs/51356016714/attempts/2/jobs?per_page=50'`). Its two `checkout-unchanged` lines, at 10:22:22 and 10:24:29, each read `checkout-unchanged: on 13a8aa40441df3162886904aebee285d7a4ae0c7, with nothing changed` (`gh api --allow-escape-sequences repos/BeniCheni/keel/actions/jobs/158702138618/logs`).

### What stays in force

- **#99** stays open until the PM has measured how often a macOS job gets no runner for about two weeks after the merge (ruling 8), so about 2027-01-06.
- **#112** holds F17 to F20. A pull request that changes tests alone comes before any change to `tools/ci/` (ruling 11). Until then a wrong edit of either tool can pass the suite.
- **The workflow's comment** says the checkout steps allow no untracked file, while a file that Git ignores passes. The changelog and S00 state the limit. Carried to the next change of `.github/workflows/verify.yml`.

### What these records do not hold

- **Beni's rulings.** Rulings 1 to 5 are in the Pass 0 brief and 6 to 11 in this one, quoted word for word. The cards and chat they came from are not public. Rulings 3 and 4 were given in the builder's session, and ruling 10 confirms them.
- **The pre-read.** Its findings went to the builder only, by rule, and no brief holds them. Its prompt is not archived here.
- **The options paper and the build brief.** They are local to the PM and not part of the review records.
- **The prompts below are "as prepared".** They are the files the PM wrote, with the home folder in their paths written as `~`, as every record in this repo does. The three Codex prompts were handed to Beni in chat. The Pass 2.5 seat read its prompt from the file, after a short opener that the PM sent when it started the session. The PM did not compare any file with what each session received.
- **Deviations.** The Pass 2.5 seat says that some of its early shells that only read files, git or GitHub ran without the data-folder guard, and so did one run of the evidence tool, which it repeated with it. **The PM's own misses:** the Pass 0 brief carried F11's wrong date as a claim (row 19); the round 2 brief did not ask for GitHub's form of `NEEDS`, which F17 then found; and option 1's summary left out macOS 26 (ruling 6) and the ten costs (F10, F16 and F22).
- **Reviews on records.** This records PR gets one Codex cold read, as `AGENTS.md` says.
- **The PM's live folders for #110.** `~/code/keel-issue99-build`, `~/code/keel-pr110-records` and `~/code/keel-receipts` stay until this records PR merges. `~/code/keel-pr110-preread`, `keel-pr110-pass1` and `keel-pr110-pass2` were the readers' clones, and `~/code/keel-pr110-pass25` was Pass 2.5's.
- **This records PR's own merge line** rides in the next records PR.

### Authorship record at the merge

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `81cbaf6`, `7a65c6d`, `aa4c6f1`, `731bd7a`, `0ac4bea` | Claude | Codex, Pass 1 (comment 7961705766, 12:55:20 EST on 2026-12-22) |
| `fd1ecd2`, `2bf4677` | Claude | Codex, Pass 2 (comment 7973882853, 19:46:19 EST) |
| `d12d15f` | Claude | The Pass 2 seat's re-read (comment 7978256887, 22:43:11 EST) |

`git log --format='%h %an' 801aae9..d12d15f` shows eight commits, all Claude's. Pass 2.5 (comment 7979227571, 23:23:42 EST) was a fresh Claude session on Opus 5.6 Extra High (`claude-opus-5-6` at `xhigh`, observed), and wrote no fix. The findings are F1 to F22: 3 High, 18 Medium and 1 Low, with 16 fixed and 6 open (the `json` block of the Pass 2.5 comment, grouped by `severity` and `status`). Of the three Codex seats, the re-read alone reported its model and effort (`gpt-6.2-sol`, high).

This brief is the PM's copy with these sections and the prompts added after the merge.

## Sealed appendix for Pass 2

Pass 1's findings, the PM's replays above and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each one independently and adds its own read.

## The Pass 1 prompt, as prepared

````text
Seat: Pass 1 on BeniCheni/keel PR #110 (`s00/issue-99` into `main`), which puts all of CI's macOS work in one `macos` job on the `xcode-27` runner (issue #99). Run it in a fresh Codex session on GPT-6.3 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #110, stop and say so.
Pins: head `0ac4bea5ac448c573d5891653ac74cfe3766e19d`, base and merge base `main` at `801aae998e0bd51b828830b86297efce0ca708b7`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s00/issue-99` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/issue-99/pr-110-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md`, Independence rules) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts. It quotes Beni's rulings that have no public source but the PR body. Treat them as confirmed by the owner and not independently checkable, list them under what you did not verify, and do not stop over them.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr110-pass1`, then `git fetch origin pull/110/head:pr110` and `git switch pr110`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-issue99-build` (the builder's), `~/code/keel-pr110-preread` and the `~/code/keel-s00.3-build*` folders. Open no other session's logs under `~/.claude` or `~/.codex`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`. Use setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder, and Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: every hunk of the diff, against the rulings and requirement lines the brief quotes, `AGENTS.md`, `docs/specs/s00-tooling.md` and `docs/specs/s91-ios-foundation.md`, and `verify.yml` as it stands on `origin/main`. Read GitHub's own documentation for how step conditions, `outcome`, cancellation and time limits work, and cite the page for each rule you rely on. Work through the brief's "What to check" items and the skill's standing checks.
What to run: `CI=true pnpm install --frozen-lockfile && KEEL_IOS_CONTROLS=required pnpm verify` on both Nodes at the head, with a clean tree and an empty `KEEL_DATA_DIR` after each. The tooling tests call Xcode's tools and make folders under the macOS per-user temp folder. If your command sandbox refuses either, say so and ask Beni to approve that command outside it; a refusal by the sandbox is not a red build. The skill's mutation step applies to the workflow, `tools/ci` and their tests: make your edits in your clone only, one at a time, and restore the file after each. Pass M is N/A, because no engine, fixture or reference file changes, and the demo-mode line is N/A while the README has no demo step; say so and never report either as green. Read hosted logs with `gh api --allow-escape-sequences repos/BeniCheni/keel/actions/jobs/<job id>/logs`, sent to a file in your own temporary folder.
Findings only: you commit and push nothing on #110, open no probe PR, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and confirm `verify` is green at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. Quote the replacement text when a finding is about wording. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #110: set N=110, change the PR number in both GraphQL queries, check the head against `0ac4bea5ac448c573d5891653ac74cfe3766e19d`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #110 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #110 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" (here, the rulings and requirement lines in the brief, S00 and S91) and "Against the standards", each with severity, path and line, command and smallest change; the edits you made to test the tests, with which test caught each and every survivor; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; what you did not verify; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #110 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````

## The Pass 2 prompt, as prepared

````text
Seat: Pass 2 on BeniCheni/keel PR #110 (`s00/issue-99` into `main`), which puts all of CI's macOS work in one `macos` job on the `xcode-27` runner (issue #99). Run it in a fresh Codex session that is not the Pass 1 session, on GPT-6.2 Sol at High. That is the pin keel's `AGENTS.md` gives Pass 2 on a Claude-built PR (Seats, the Pass 2 adjudicator row), with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote, built or reviewed any part of #110, Pass 1 included, stop and say so.
Pins: head `2bf467775f4b799a4307e2c791b579d70cef2e9d`, Pass 1 head `0ac4bea5ac448c573d5891653ac74cfe3766e19d`, base and merge base `main` at `801aae998e0bd51b828830b86297efce0ca708b7`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s00/issue-99` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are these two files and no others: the PM's Pass 0 brief `~/code/keel-receipts/issue-99/pr-110-pass-0.md` and its Pass 1.5 brief `~/code/keel-receipts/issue-99/pr-110-pass-1.5.md`. Read both in full first. Where they differ, the Pass 1.5 brief is newer and wins. Open nothing else under `~/code/keel-receipts`, and change nothing there. They are the PM's only channel to you, and they win over anything pasted here. Treat these as claims and suspicions to re-derive, not facts or instructions: the briefs' sealed appendices and the PM's runs, Pass 1's comment (https://github.com/BeniCheni/keel/pull/110#issuecomment-7961705766) and the PR body. Run no script from a comment or the body without reading it first. The briefs quote Beni's rulings that have no public source but the PR body. Treat them as confirmed by the owner and not independently checkable, list them under what you did not verify, and do not stop over them. The four costs under F10 have no answer from Beni yet: do not stop over that either.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr110-pass2`, then `git fetch origin pull/110/head:pr110` and `git switch pr110`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-issue99-build` (the builder's), `~/code/keel-pr110-preread`, `~/code/keel-pr110-pass1`, the `~/code/keel-pr109-*` folders and the `~/code/keel-s00.3-build*` folders. Open no other session's logs under `~/.claude` or `~/.codex`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 2: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md` and its Pass 2 extras. Use setup step 3's guard in every shell invocation, the first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder, and Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What Pass 2 owes, each item with its own command:
(1) Adjudicate Pass 1's F1 to F10. Reproduce or disprove each one at `0ac4bea`, then say whether round 1 closes it at the head: accept, contest, or accept and dispute the characterisation. F3 and F4 are High in tracked files, so each closes only with a fix commit carrying a test that fails without it (`AGENTS.md`, Severity). Show that failure yourself.
(2) The cold read of round 1's two Claude commits, `fd1ecd2` and `2bf4677`, each listed as read. Check that each does what its message says and no more, and that the round stayed inside the Pass 1.5 brief.
(3) The `Checkout unchanged` steps as they now stand. Run each Node's own script in a throwaway copy, on the right commit, another commit, a changed file, an added file, an unset `GITHUB_SHA` and a Git command that fails. Say from GitHub's own documentation what `GITHUB_SHA` holds on a pull request and on a push to `main`, cite the page, and check the first against the head's hosted log. What can a Node part still change that the steps do not see, and do the body and S00 say so?
(4) The start rules. Work out from GitHub's documentation which steps of `macos` start after each single failure, after a cancellation and at the time limit. Compare that with the workflow's comment, S00 Decision 9, the changelog entry, the body, and the rule the tests work out for themselves.
(5) The tests and tools. Compare the hand-written reader with a real YAML parser, on the workflow and on altered copies of your own: Pass 1 found a hole there by running the parsed command, so look for another of that kind. Look for a wrong result that `needs-check.mjs`, `evidence.mjs` or their tests would let through. Make your own single edits to the workflow, `tools/ci` and their tests, and choose them before you read the body's table. Then check a sample of that table's 92 rows.
(6) Your own independent read of the whole PR, every hunk and the body included, against the rulings and requirement lines the briefs quote, `AGENTS.md`, `docs/specs/s00-tooling.md`, `docs/specs/s91-ios-foundation.md` and `verify.yml` as it stands on `origin/main`. Re-derive the body's figures. Is any cost of the one job missing from "What gets worse"?
(7) Run `CI=true pnpm install --frozen-lockfile && KEEL_IOS_CONTROLS=required pnpm verify` on both Nodes at the head, with a clean tree and an empty `KEEL_DATA_DIR` after each. The tooling tests call Xcode's tools and make folders under the macOS per-user temp folder. If your command sandbox refuses either, say so and ask Beni to approve that command outside it; a refusal by the sandbox is not a red build. Make every edit in your clone only, one at a time, and restore the file after each. Pass M is N/A, because no engine, fixture or reference file changes, and the demo-mode line is N/A while the README has no demo step; say so and never report either as green.
Severity: #110's body has no list of the kind that Listed values asks for (`AGENTS.md`, Severity), so that limit lowers nothing here. If you find such a list, a left-out line or a field named as untested in the body now, it was first written after Pass 1 and gives no limit without Beni's word (his ruling of 2026-12-20, in force until issue #106 is fixed).
Findings only: you commit and push nothing on #110, open no probe PR, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for both round 1 commits, never `actions/runs?head_sha=`, and confirm `verify` is green at your head before posting. Read hosted logs with `gh api --allow-escape-sequences repos/BeniCheni/keel/actions/jobs/<job id>/logs`, sent to a file in your own temporary folder. Report each finding with severity, path and line, the command that shows it, and the smallest change, with replacement text when it is about wording. The PM routes it to the builder, a Claude session, which commits every fix. At most one more round of rework remains, and Pass 2.5's rework would count against it (`AGENTS.md`, Rounds), so say for each finding whether it must be fixed before the merge or can be carried.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #110: set N=110, change the PR number in both GraphQL queries, check the head against `2bf467775f4b799a4307e2c791b579d70cef2e9d`, and drop REC, the brief-pass loop and the squash heredoc. Add both brief files and your own draft comment before you post it. #110 has one comment and no review; treat empty reviews as empty, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #110 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); an adjudication table for Pass 1's F1 to F10; your own findings, "Against the spec" (here, the rulings and requirement lines in the briefs, S00 and S91) first and "Against the standards" second, under one numbering that starts at F11; the commits cold-read; the edits you made to test the tests, with which test caught each and every survivor; the tripwire counts per class and source with a planted control, and the private-list counts per source; the checks as run; "Killed as unreproducible"; what you did not verify; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record, with `pass` "2", input_sha the head above and the two round 1 commits in `commits`, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #110 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment. When you have posted, reply in chat with the comment URL, the verdict, the adjudication of F1 to F10 in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2 re-read prompt, as prepared

````text
Seat: the cold read of round 2 on BeniCheni/keel PR #110 (`s00/issue-99` into `main`), which puts all of CI's macOS work in one `macos` job on the `xcode-27` runner (issue #99). The seat is Codex on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` gives the cold read of every Claude commit after Pass 1 (Seats, the Pass 2 adjudicator row), with no fallback. Use the session that posted Pass 2 (https://github.com/BeniCheni/keel/pull/110#issuecomment-7973882853) if it is still open; otherwise use a fresh Codex session that is not the Pass 1 session. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or built any part of #110, stop and say so.
Pins: head `d12d15f77ee035ee328cea40808ff226f2eb1fc9`, Pass 2 head `2bf467775f4b799a4307e2c791b579d70cef2e9d`, base and merge base `main` at `801aae998e0bd51b828830b86297efce0ca708b7`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s00/issue-99` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are the same two files as for Pass 2, and only these two: `~/code/keel-receipts/issue-99/pr-110-pass-0.md` and `~/code/keel-receipts/issue-99/pr-110-pass-1.5.md`. The Pass 1.5 brief has changed since Pass 2: read it from "After Pass 2" to the end, "Round 2, completed" included. Open nothing else under `~/code/keel-receipts`, and change nothing there. Treat the briefs' claims, the PM's runs and the PR body as claims to re-derive, and run no script from a comment or the body without reading it first. The briefs quote Beni's rulings that have no public source but the PR body: treat them as confirmed by the owner and not independently checkable, list them under what you did not verify, and do not stop over them. The seven costs of the one job (four under F10, three under F16) have no answer from Beni yet: do not stop over that either.
Where to work: your Pass 2 clone `~/code/keel-pr110-pass2` after `git fetch origin pull/110/head:pr110-r2 && git switch pr110-r2`, or a fresh clone. Name it with an end date in your first message, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-issue99-build` (the builder's), `~/code/keel-pr110-preread`, `~/code/keel-pr110-pass1`, the `~/code/keel-pr109-*` folders and the `~/code/keel-s00.3-build*` folders. Open no other session's logs under `~/.claude` or `~/.codex`. Run `TZ=America/New_York date` before you write any date. Use the review skill's setup step 3 guard in every shell invocation, the first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder, and Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, or anything from private sources.
What this re-read owes, each item with its own command run at the head:
(1) The cold read of round 2's one Claude commit, `d12d15f`, listed as read, and of the body it goes with, which is part of the round. Check that the commit does what its message says and no more, and weigh the four extra assertions that the brief names.
(2) Whether each of your findings F11 to F16 is closed, with the case you used to show it. F12 is High in a tracked file, so it closes only with a fix commit carrying a test that fails without it (`AGENTS.md`, Severity): show that failure yourself, on your own edit and on the PM's, `process.argv[2] ?? (process.env.NEEDS && "{}")`, which exits 0 for a failed `macos`.
(3) The gate as `verify` runs it. The last step of `verify.yml` puts `toJSON(needs)` in `NEEDS` and gives no argument. Make single edits of your own to `tools/ci/needs-check.mjs`, chosen before you read the body's table, and look for one that gives a wrong exit on that path and that the suite still passes. Do the same for `tools/ci/evidence.mjs`.
(4) The tests' workflow reader. It now passes over a comment line only when it is printable ASCII. Compare it with a real YAML parser on altered copies of your own: is there still a line that the reader passes over, or reads as unchanged, while the parser refuses the file or reads something else?
(5) The time limits. T16 and T17 run under vitest's default 5 seconds, and both have gone past it on a loaded Mac. Measure them, say what severity you give it, and whether you would hold the merge for it or carry it.
(6) The body: re-derive the figures that changed in round 2, check that the three costs under F16 are stated truly, that shortening round 1's section dropped no claim or command that a reader needs, and that the body is under 65,536 characters. Check a sample of the 19 new rows, Y01 to Y19.
(7) That round 2 stayed inside the brief: `git diff --stat 2bf467775f4b799a4307e2c791b579d70cef2e9d HEAD` touches only `CHANGELOG.md`, `docs/specs/s91-ios-foundation.md` and `tools/acceptance/test/needs-check.test.mjs`.
(8) `CI=true pnpm install --frozen-lockfile && KEEL_IOS_CONTROLS=required pnpm verify` on both Nodes at the head, one Node at a time with no other suite running, with a clean tree and an empty `KEEL_DATA_DIR` after each. The Mac has little free disk space: check `df -h` first, and stop and tell Beni if less than 2 GB is free. The tooling tests call Xcode's tools and make folders under the macOS per-user temp folder. If your command sandbox refuses either, say so and ask Beni to approve that command outside it; a refusal by the sandbox is not a red build. Report a test that times out as that, with the machine's load, and run it again alone. Make every edit in your clone only, one at a time, and restore the file after each. Pass M is N/A, because no engine, fixture or reference file changes; say so and never report it as green.
Both rounds of rework are used, so a new finding goes to Beni at Pass 3, not to a third round. For each finding, say whether you would hold the merge for it or carry it to an issue, and give the replacement text when it is about wording.
Severity: #110's body has no list of the kind that Listed values asks for (`AGENTS.md`, Severity), so that limit lowers nothing here. If you find such a list, a left-out line or a field named as untested in the body now, it was first written after Pass 1 and gives no limit without Beni's word (his ruling of 2026-12-20, in force until issue #106 is fixed).
Findings only: you commit and push nothing on #110, open no probe PR, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and confirm `verify` is green at the head before posting. Run 51217454515 needed two attempts, because the first got no macOS runner. Read hosted logs with `gh api --allow-escape-sequences repos/BeniCheni/keel/actions/jobs/<job id>/logs`, sent to a file in your own temporary folder. Report each finding with severity, path and line, the command that shows it, and the smallest change, numbered on from F17.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`), adapted as for Pass 2, with the head `d12d15f77ee035ee328cea40808ff226f2eb1fc9`. Add both brief files and your own draft comment before you post it. #110 has two comments and no review; treat empty reviews as empty, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #110 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); a table for F11 to F16, closed or open, with its evidence; new findings from F17, "Against the spec" first and "Against the standards" second; the commit cold-read; the edits you made to test the tests, with which test caught each and every survivor; the tripwire counts per class and source with a planted control, and the private-list counts per source; the checks as run; "Killed as unreproducible"; what you did not verify; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record, with `pass` "2", input_sha the head above and round 2's commit in `commits`, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #110 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment. When you have posted, reply in chat with the comment URL, the verdict, F11 to F16 closed or open in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2.5 prompt, as prepared

````text
You are the Pass 2.5 synthesis seat on BeniCheni/keel PR #110 (`s00/issue-99` into `main`): all of CI's macOS work in one `macos` job on the `xcode-27` runner, for issue #99. It touches sensitive paths, `.github/workflows/**` and `tools/ios/**`. The PM wrote this prompt on Tue 22 Dec 2026 (America/New_York), on Beni's ruling that F17 is Medium, which sends the PR to you next.

Seat: keel `AGENTS.md` (Seats), Pass 2.5 on a Claude build after a Fable build. You are Claude, in a fresh session that is not the PM's (Keel PM), the builder's (working in `~/code/keel-issue99-build`) or the pre-read's. The model is `claude-opus-5-6` at `xhigh`, never the builder's model (Fable 5.2), with no fallback. The table still says Opus 5.5: by Beni's ruling of 2026-12-21, 5.6 replaces the 5.5 pins at the same efforts, and the table is stale. Before anything else, run `get_session self` and confirm that model and effort. If either differs, stop and say so in one line. If a usage limit stops you, wait and resume on the same model and effort.

Pins: head `d12d15f77ee035ee328cea40808ff226f2eb1fc9` (tree `03af8ae32f501ef99ac17625ad28c5172538a26d`), base and merge base `main` at `801aae998e0bd51b828830b86297efce0ca708b7`. Run `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s00/issue-99` before you start and again before you post. Stop if either has moved.

Why you run now: both rounds of rework are used.
- Pass 1 (Codex) found F1 to F10. Round 1, `fd1ecd2` and `2bf4677`, answered them.
- Pass 2 (Codex) closed those and found F11 to F16. Round 2, `d12d15f`, answered them.
- The re-read of round 2 closed F11 to F16 and found F17 (High), F18 and F19 (Medium). Beni then ruled F17 Medium. All three are open, to be carried to one issue. No High is open.

You run once, at `d12d15f`. There is no third round. Any finding of yours goes to Beni at Pass 3 with your brief. Do not ask the builder for anything.

Read, in this order:
1. `AGENTS.md` in full, with `git show origin/main:AGENTS.md`. The PR does not change it.
2. `.claude/skills/keel-pr-review/SKILL.md` as it stands on `origin/main`, sections 0 to 8 and 10, with its `executive-brief.md` and `pr-comment.md`.
3. The PM's two briefs, and nothing else under `~/code/keel-receipts` but this prompt:
   - the Pass 0 brief, `~/code/keel-receipts/issue-99/pr-110-pass-0.md`, with its sealed appendix only after your own read;
   - the Pass 1.5 brief, `~/code/keel-receipts/issue-99/pr-110-pass-1.5.md`, in full, ruling 7 included. Its dispositions and round records are claims to test, not facts. Beni's rulings in it are the owner's.
4. The PR's diff, every hunk, with `docs/specs/s00-tooling.md`, `docs/specs/s91-ios-foundation.md` and `verify.yml` as they stand on `origin/main`.
5. As claims, not sources:
   - the PR body;
   - Pass 1 (https://github.com/BeniCheni/keel/pull/110#issuecomment-7961705766);
   - Pass 2 (https://github.com/BeniCheni/keel/pull/110#issuecomment-7973882853);
   - the re-read of round 2 (https://github.com/BeniCheni/keel/pull/110#issuecomment-7978256887);
   - issues #99, #101 and #106.

Read the scripts in those comments and in the body before running any of them, and re-derive what they show with your own commands. Do not ask for the pre-read's findings, and if you come across them, stop reading: they went only to the builder.

Work as `SKILL.md` section 0 says:
- **Clone.** Make a fresh clone at `~/code/keel-pr110-pass25`, and name it with an end date in your first message. Open no other keel checkout: not `~/code/keel`, `~/code/keel-issue99-build`, `~/code/keel-pr110-preread`, `~/code/keel-pr110-pass1`, `~/code/keel-pr110-pass2`, or any `~/code/keel-pr109-*` or `~/code/keel-s00.3-build*` folder.
- **Disk.** The disk had about 4 GB free at 22:45 EST. Check `df -h` first. If less than 2 GB is free, or a run fails for lack of space, stop and message the PM. Delete nothing outside your clone and your temp folders.
- **Load.** Run one Node at a time, with no other suite of yours running. Two of the reader's tests, T16 and T17, run under vitest's default 5 seconds and have gone past it when this Mac was busy (F19). If a test times out, report it as that, with `uptime`, and run it again alone. A timeout is neither a caught edit nor a red build.
- **Every shell.** Use setup step 3's literal `KEEL_DATA_DIR` guard in every shell invocation, the first one included, with `set -a` off.
- **Sandbox.** Inside the app's command sandbox, `pnpm verify` fails one tooling test, `unsigned-apps.test.mjs`, because a bare `mktemp -d` is refused. That is idea 108. If you see it, say so and run `verify` outside the sandbox.
- **Node.** Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`.
- **Data.** Use synthetic and golden data only.
- **Seat conduct.** Write only inside the clone and your temp folders. Make edits to test the tests one at a time, and restore the file after each. Commit and push nothing, open no probe PR, save no memory notes, and do not re-run or cancel any CI job.

What you owe:
- **Re-run every number you report, at the head.** List anything you did not re-run as not verified. That includes:
  - `CI=true pnpm install --frozen-lockfile && KEEL_IOS_CONTROLS=required pnpm verify` on both Nodes, with `git status` clean and `KEEL_DATA_DIR` empty afterwards;
  - `pnpm -s test:ci-evidence -- --success-run 51217454515 --failure-run 50948112119`, and the two runs that the body says it refuses;
  - the counts, times and image names that the body gives for the head's `macos` job, from the job's own log (`gh api --allow-escape-sequences repos/BeniCheni/keel/actions/jobs/158212542546/logs`, sent to a file in your temp folder);
  - the runner figures in "Why": 214 runs, 37, 10 and 42. The body's command makes several hundred calls to GitHub, so run it once;
  - CI on all eight commits, from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`.
- **Scope.** `git diff --stat origin/main...HEAD` should give 12 files, +934/-83. Say which are on a sensitive path. No product code, fixture, manifest or lockfile. Pass M is N/A, and so is demo mode while the README has no demo step: say so and never report them green.
- **The gate, read as an attacker would.** `main` requires one check, `verify`. Work out from the workflow and GitHub's documentation, with the page cited, whether any single failure, cancellation, time-out, missing runner or skipped job can leave `verify` green, before and after this PR. Is anything that `main`'s jobs checked no longer checked, beyond what Beni accepted (`pnpm verify` on macOS 26)?
- **The one job.** The start rules, the two `Checkout unchanged` steps and the shared machine: does the workflow do what its comment, S00 Decision 9, S91 item 4, the changelog and the body say?
- **The tests.** Your own edits to the workflow, `tools/ci/needs-check.mjs`, `tools/ci/evidence.mjs` and the reader, chosen before you read the body's table. Then a sample of its 111 rows.
- **Beni's rulings.** Pass 0 rulings 1 to 5 and Pass 1.5 rulings 6 and 7. Check that the PR does each one and no more, and that the body quotes those it records. The body predates ruling 7, so its absence there is not a finding.
- **Authorship.** `git log --format='%h %an' origin/main..d12d15f` should show Claude alone. Check that every commit has a cold read from a vendor that did not author it:
  - Codex Pass 1 for `81cbaf6`, `7a65c6d`, `aa4c6f1`, `731bd7a` and `0ac4bea`;
  - Codex Pass 2 for `fd1ecd2` and `2bf4677`;
  - the Codex re-read of round 2 for `d12d15f`.
- **Prior findings.** Check that F1 to F16 are closed. F3, F4 and F12 were High in tracked files, so show for each a test that fails without its fix. Then reproduce F17, F18 and F19 and say whether the Pass 1.5 brief states each one rightly, since the issue will be written from it. Beni's ruling settles F17's rating. If you find a reason that it did not weigh, put it to him as a question, and do not re-rate it yourself.
- **The costs.** The body's "What gets worse" names seven costs that Beni was not told of when he chose one job: four under F10 and three under F16. Check that each is stated truly, that none is missing, and put them to him as one question that he can answer in one word.
- **Your own findings.** Number them from F20. Split them "Against the spec" first and "Against the standards" second. Give each one a severity, path and line, a reproducing command, the smallest change, and whether you would hold the merge for it or carry it. Rate severity by `AGENTS.md`, Severity. The body has no list of the kind that Listed values asks for, so that limit lowers nothing. If you find such a list, a left-out line or a field named as untested in the body now, it was first written after Pass 1 and gives no limit without Beni's word (his ruling of 2026-12-20, in force until issue #106 is fixed).
- **The body.** Under 65,536 characters, and each claim true at the head.

Evaluate the merge gate in `AGENTS.md`. Shadow mode is on (there is no `docs/reviews/gate-activation.md`), and the PR touches sensitive paths, so Beni merges. Record "would merge" or "would escalate", and never merge.

Write the executive brief from `executive-brief.md`. Each item in its "Questions for Beni" must be answerable in one word. Build the handoff block as `SKILL.md` section 7 says:
- **Draft.** #110 is a draft, so `gh pr ready 110 --repo BeniCheni/keel` comes before the merge command.
- **Squash message.** Say what the PR does, for a reader of `git log`. Write "Refs #99", and use no word that closes an issue ("closes", "fixes", "resolves") next to any issue number: #99 stays open until the PM has measured the runner rate after the merge, and #79, #101, #104 and #106 stay open too.
- **Trailers.** Spell out both in full, as literal text: `Co-authored-by: Claude <noreply@anthropic.com>` and `Co-authored-by: Codex <noreply@openai.com>`. Check them against `git log --format='%an <%ae>' origin/main..d12d15f` and the review comments.
- **Merge command.** Pin it with `--match-head-commit d12d15f77ee035ee328cea40808ff226f2eb1fc9`. The PR changes `.github/workflows/verify.yml`, and Beni's `gh` token has no `workflow` scope, so GitHub may refuse the merge from the command line. Give the web page as the second way, with the same squash title, message and trailers to paste, and the head to check first.
- **Post-merge checks.** Include them, and add one: the run that the merge starts on `main` is the first to show the `Checkout unchanged` steps on a push, where `GITHUB_SHA` is the pushed commit. Say what each should print.

Post exactly one short PR comment on #110, headed "# Executive brief: PR #110, Pass 2.5, <date> America/New_York". Run `TZ=America/New_York date` before you write any date.
- **Contents.** The decision line, the findings table and the as-run list, per `pr-comment.md`.
- **Seat record.** End the comment with one fenced `json` seat record, with `pass` "2.5", valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus. Validate it before you post, and put nothing after it.
- **Timing.** `verify` was green at the head, four of four, when the PM read it at 22:07 EST. Read it again before you post. If it is not green, do not post: message the PM session and wait for its answer.

The owner's private-list check: run it as Passes 1 and 2 did, with `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`. Adapt it for #110:
- set N=110, change the PR number in both GraphQL queries, and use the head `d12d15f77ee035ee328cea40808ff226f2eb1fc9`;
- drop REC, the brief-pass loop and the squash heredoc;
- add both brief files and your own draft.

#110 has three comments and no review. Treat empty reviews as empty, not as a failed scan.

You may read that one list file only through this script, for this scan, and you report counts per source only. Never print a match. Never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run, with its exit 2, and carry on: Beni runs it before merging.

Do not push, label, approve, mark ready, merge, or edit #110, its body or any issue. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, a Sportsbooks source or the yith vault. Never read another seat's session logs under `~/.claude` or `~/.codex`. Nothing from private sources goes into the comment, and no price or plan name.

Then message the PM session (`local_32d48da0-d342-45d7-9361-317e1ed25b3c`) with:
- the comment URL;
- the full executive brief as text, the handoff block included;
- each finding's number, group, severity and status.
````

## The records PR's merge

Added on 2026-12-28 (America/New_York) by the PM's records session (Claude Sonnet 5.6 High), in the records PR for #109, #113, #114 and #116. #113 recorded #110.

- **The merge:** Beni merged #113 at 12:25:45 EST on 2026-12-23 (17:25:45Z) as squash `6109f581da93c3b6843c9a958d91051c78c7dc9a`, from head `7228aea81bbba3b03c82c4f5c1139b687a029ed8` (`gh api repos/BeniCheni/keel/pulls/113 --jq '.merged_at, .merged_by.login, .merge_commit_sha, .head.sha'`).
  - Its parent is `13a8aa4`, #110's squash, and its tree is `221016986d6041c5ea582a225933920da8c3fac6`, the merged head's (`git fetch origin pull/113/head`, then `git rev-parse '6109f58^' '6109f58^{tree}' '7228aea^{tree}'`).
  - It changes 6 files, with 783 insertions (`git diff --shortstat 6109f58^ 6109f58`).
  - It carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B 6109f58 | grep -i co-authored-by`).
- **The reviews,** two Codex comments on #113, GPT-6.2 Sol at High requested in both, with neither model nor effort reported:
  - The records cold read ([7997281453](https://github.com/BeniCheni/keel/pull/113#issuecomment-7997281453)), posted at 09:59:04 EST at `416f9b8`, said Mergeable after fixes: F1 to F4, all Medium.
  - Its re-read ([8002030150](https://github.com/BeniCheni/keel/pull/113#issuecomment-8002030150)), posted at 12:24:03 EST at `7228aea`, the merged head, said Mergeable now: F1 to F7 fixed.
- **CI on the push to `main` was red.** Run 51394046822, attempt 1, ended in failure at 12:41:03 EST. `macos` got no runner: it was cancelled at 12:40:50 EST with no runner name and no steps, so `verify` failed. Both Linux jobs passed, and no job failed on a step of its own but `verify`'s check of the jobs it needs (`gh api 'repos/BeniCheni/keel/actions/runs/51394046822/attempts/1/jobs?per_page=50'`). That is issue #99.
