# Pass 0 brief: PR #110 (one `macos` job on `xcode-27` for all of CI's macOS work, issue #99)

Written by the PM on 2026-12-22 (America/New_York), from a fresh read of the PR at `0ac4bea5ac448c573d5891653ac74cfe3766e19d`. Kept at `~/code/keel-receipts/issue-99/pr-110-pass-0.md`, not pushed; it lands in #110's records PR as `docs/reviews/pr-110-pass-0.md`.

This PM session wrote the options, the build brief and this brief, and no line of #110. It takes no review pass on this PR. The build brief's design was the PM's proposal, so do not lean on it: the requirement is what Beni ruled, below.

## Seat for Pass 1

Codex, a fresh session, GPT-6.3 Astra Extra High: the Pass 1 reviewer row's pin for a sensitive-path PR that Claude built (`AGENTS.md:22`). No fallback.

## Seat for Pass 2

Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High (`AGENTS.md:23`). No fallback.

## Scope

- Spec: the PR amends `docs/specs/s00-tooling.md` (Decisions 1, 5 and 9, AC1, AC8) and `docs/specs/s91-ios-foundation.md` (item 4, criterion 11), the two specs that describe CI. Design brief: none.
- Beni's rulings, quoted word for word. Rulings 1, 2 and 5 were given to the PM in chat. Rulings 3 and 4 were given in the builder's session: the PM has them from the builder's report and the PR body, and did not see them given.
  1. 2026-12-21, 19:10 EST, **"Yes, write the brief"**, to "Should I go with option 1 and write the build brief?". Option 1 was "One macOS job on `xcode-27` (recommended). It runs `pnpm verify` on both Nodes, then the Swift checks, so nothing stops being tested and the gate stays as strict." The options not taken: automatic re-runs; both; no longer requiring the macOS cells. The PM told Beni with option 1 that a green run would take an estimated 6 to 7 minutes instead of 3 to 4, and that all macOS testing would rely on one runner type. The PM's words "nothing stops being tested" left out one thing, and the PM did not name it as a cost before the ruling: `pnpm verify` stops running on macOS 26. The PM put that to Beni on 2026-12-22, when it handed over this brief. Any answer goes in the Pass 1.5 brief.
  2. 2026-12-21, 19:17 EST, **"Yes, none waiting"**, to whether to start the Fable build, with no Fable cold review waiting.
  3. 2026-12-21, **"Accept it"**, on the one regex change in `tools/ios/test/unsigned-apps.test.mjs` that goes past the build brief.
  4. 2026-12-21, **"Add the step"**, to adding a step to each Node part that fails the job when the part leaves the checkout changed.
  5. 2026-12-21, 23:14 EST, **"Yes, do it all"**, to "Should I clear npm's download cache and tell the builder yes to both additions?". The additions were "Add a step after each Node's checks that fails the job if they left the checkout changed?" and "Fix the job's name in ideas row 83? It still says `swift`, which this PR renames to `macos`."
  - Older and public: S91's ruling 6, **"Yes, keep required"** (`docs/specs/s91-ios-foundation.md:23`), which keeps the Swift job required through `verify`.
- Requirement lines: items 1 to 4 of the PM's build brief of 2026-12-21, word for word. No tracked file holds them. Line numbers in them are at `main` `801aae9`.

  > Item 1, the workflow. (1a) `cells` runs on `ubuntu-latest` only, on Node 24 and 26, and keeps its two check names, `cell (ubuntu-latest, node 24)` and `cell (ubuntu-latest, node 26)`. Its `Verify` step for other systems goes, since nothing there can reach it. (1b) The `swift` job becomes `macos`, in id and in name, because a TypeScript failure under a check called `swift` would mislead. It stays on `xcode-27` with its 40-minute limit, and gains the `Fetch origin/main` step that the cells have. It has three parts, in this order: `pnpm verify` on Node 26, `pnpm verify` on Node 24, then today's Swift steps on Node 24 (`iOS SDK`, `Swift tests`, `Binary controls`, `Unsigned app`), each with its command unchanged. (1c) Each Node's part starts from an empty checkout: `git clean -ffdx`, its own `pnpm install --frozen-lockfile`, and a line that prints `node --version`. S00's AC1 promises a fresh install on each Node, and one shared install would quietly break it. (1d) Both `pnpm verify` steps set `KEEL_IOS_CONTROLS: required`. `verify:tooling` runs nine iOS binary controls when it finds an iOS 27 SDK and skips them when it does not, so without the setting a missing SDK would read as a skip there. (1e) The parts report independently, as three jobs do today: when one part fails, the later parts still run, and the job still ends red. They do not start after a cancellation. Use no `continue-on-error`, and nothing else that turns a failed command into a passing step. (1f) `verify` needs `cells` and `macos`, and is otherwise unchanged. So is `tools/ci/needs-check.mjs`. The required check on `main` is `verify`, so no repository setting changes.
  >
  > Item 2, the tools and tests. `tools/ci/matrix.mjs` names the jobs that `tools/ci/evidence.mjs` looks for. It must now name the two Ubuntu cells and `macos`, so that the evidence check fails when `macos` is missing, skipped or red. Today it never looks at `swift` at all. In `needs-check.test.mjs`, the workflow test must pin everything in item 1, scoped to the job that each line belongs to, so that a line in the wrong job does not pass. `unsigned-apps.test.mjs:11` finds its job by splitting on `  swift:`; point it at `macos`. In the four `tools/ios/test` files, change only that split, the test titles and the comments that say "the swift job". Weaken no assertion anywhere, and list in the PR body each assertion you removed or replaced, with what now covers it.
  >
  > Item 3, the specs, each amended the way `docs/specs/s04-closes-store.md:3` records an amendment after a build: one dated sentence in the Status line naming this PR and Beni's ruling, and the corrections in place. In S00, Decision 9 (`:37`), AC1 (`:50`) and AC8 (`:57`). In S91, item 4 (`:85`) and criterion 11 (`:120`). Ruling 6 (`:23`) quotes Beni: leave it word for word, and have item 4 say that the job it kept required is now `macos` and also carries both Nodes' `pnpm verify`. Say plainly what follows: an `xcode-27` outage now also stops the TypeScript checks on macOS, and those checks move from macOS 26 to macOS 27. S91:85 says GitHub marks the image a public preview. On 2026-12-21 the PM saw no such mark on its row in the README of `actions/runner-images`. Read it yourself and write only what it says, with the commit you read.
  >
  > Item 4, the ideas file and the changelog. Rows 101, 104 and 108 of `docs/v0.1.0-ideas.md` cite lines of `verify.yml` (`:20`, `:21` and `:97`) that will move, and row 108 names the swift job: correct the citations and the name, and nothing else in those rows. Row 68 says that run 41113925991 works as a failure run for `pnpm test:ci-evidence`. After item 2 it cannot, since that run has no `macos` job, so bring the row up to date with the probe run below. Add one entry to `CHANGELOG.md` under Unreleased, Changed, dated in America/New_York time, with Beni's ruling.

- Known differences from those lines, each stated in the body: rulings 3, 4 and 5; the Node 26 part carries the same explicit conditions as the Node 24 part; S00 Decisions 1 and 5 are corrected too; row 104 gains two citations.
- Builder: Claude Code, Fable 5.2 High (`claude-fable-5-2` at `high` by the app), in a session that is not the PM's.
- Seat pins: on 2026-12-21 Beni ruled that Opus 5.6 and Sonnet 5.6 replace the 5.5 pins at the same efforts. `AGENTS.md` still names 5.5, and a PR of its own will change it. A Claude seat on 5.6 is right, and the stale table is not a finding on #110. No Codex pin changes.
- Sensitive paths touched: `.github/workflows/verify.yml` and four files under `tools/ios/test/`. Beni merges.
- Release: no. New dependencies: none. Bootstrap path: no; `verify` and mutations apply. Pass M: N/A, because no engine, fixture or reference file changes. The demo-mode line is N/A while the README has no demo step.

## Authorship record

From `git log --format='%h %an' 801aae998e0bd51b828830b86297efce0ca708b7..0ac4bea5ac448c573d5891653ac74cfe3766e19d`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `81cbaf6`, the workflow, the tools and the tests | Claude | Codex, Pass 1 |
| `7a65c6d`, S00, S91, the ideas file and the changelog | Claude | Codex, Pass 1 |
| `aa4c6f1`, tighter evidence and workflow-reader tests, document corrections | Claude | Codex, Pass 1 |
| `731bd7a`, one comment in the workflow | Claude | Codex, Pass 1 |
| `0ac4bea`, the `Checkout unchanged` steps and row 83 | Claude | Codex, Pass 1 |

## Fast-track

Not allowed. The diff touches sensitive paths (`AGENTS.md`, Sensitive paths), so the full review applies, and Beni merges.

## What to check, beyond the skill's standing checks

1. **Is the gate as strict as before?** That is what Beni was told. List each check that `cells` and `swift` made on `main`, and find what makes it now. Look for a way that `macos` ends green, or `verify` ends green, when `main`'s workflow would have ended red: a skipped step, an outcome read wrongly, a missing `id`, a cancelled or timed-out job, a needs result that `needs-check.mjs` does not see.
2. **The start rules.** Is each `if:` right by GitHub's own documentation of `cancelled()`, `outcome` and the implicit `success()`? The tests work out which steps start with a small model of their own (`started`, `tools/acceptance/test/needs-check.test.mjs`). Does that model match GitHub's rules, and does the red probe (run 50948112119) agree with it? Name what no hosted run shows.
3. **The workflow reader.** The tests read `verify.yml` with a hand-written reader, not a YAML parser. Compare its result with a real YAML parser's on the file at the head. Then look for an edit that changes what GitHub would run while the reader's result, and so the tests, stay the same.
4. **Can the tests fail?** Make at least three edits of your own for each claim in the appendix that a test carries, none of them from the body's table, and re-run a sample of the 70 in that table. Say how many you ran.
5. **`Checkout unchanged`.** Does it do what rulings 4 and 5 asked, no more and no less? Is the reason given for it true: could a Node part change a tracked file, pass, and leave the Swift part to test another tree? Are its stated limits complete (ignored files, nothing put back, later parts still run)?
6. **A fresh install on each Node.** Does `git clean -ffdx` with its own install give what S00's AC1 promises? What else carries over from one part to the next on the same machine, outside the checkout, and does the body say so?
7. **The evidence check.** `assessSuccess` and `assessFailure` now judge `macos` too. Is any run accepted that should not be, or refused that should pass? Run the command in claim 13.
8. **The assertions removed or replaced.** Check the body's two tables against the old tests at `801aae9`. Is anything looser than before, `macos-latest` included?
9. **The two specs.** Is every statement in S00 Decision 9, AC1 and AC8, and in S91 item 4 and criterion 11, true at the head? Is ruling 6 word for word as it was? Check the two `actions/runner-images` commits that S91 cites. Do the spec, the workflow's comment, the changelog and the body say the same thing about when the parts start?
10. **What gets worse.** The body lists the costs. Is one missing or understated? Beni chose option 1 on the PM's summary, quoted in ruling 1, so name every cost that the summary did not give him, macOS 26 included.
11. **The rate.** The body gives 19.6% before and expects something near 4.7%. Does it, a commit message or a tracked file anywhere state that as a result? #99 stays open until the PM measures it, so look also for any closing word next to an issue number.
12. **Leftovers.** Does any tracked file outside `docs/reviews/**` still describe the old jobs as current? The body names what it left on purpose (S91 `:6` and `:81`, S90 `:306`).
13. **Privacy.** The tripwire and the owner's private-list check, counts only, over the diff, all five commit messages, the title and body, this brief and your draft comment.

**Severity.** The body has no list of the kind that Listed values asks for (`AGENTS.md:138`), so that limit lowers nothing here: rate a surviving mutant by the Severity table. If such a list, a left-out line or a field named as untested is first written after Pass 1, it gives no limit without Beni's word (his ruling of 2026-12-20 on #103's F22, in force until issue #106 is fixed).

Out of scope: automatic re-runs; pinned Node patch versions (idea 104); zsh on the Ubuntu cells (idea 101); the `mktemp` template (idea 108); pinning the actions to commits (idea 1); whether to drop the repeated `Binary controls` step; issues #79, #101, #104 and #106; PR #109, which changes the review skill and `AGENTS.md` and shares only `CHANGELOG.md` with this PR. Report anything you find there as a note for the PM to carry.

## The PM's own runs at `0ac4bea`, 2026-12-22

- In a fresh clone, outside the app's command sandbox, with `KEEL_IOS_CONTROLS=required`: `CI=true pnpm install --frozen-lockfile && pnpm verify` exits 0 on Node 26.13.0 and 24.22.2, with 615 core, 667 plugin-mln, 139 store and 201 tooling tests. `git status --porcelain --untracked-files=all | wc -l` and `ls -Aq "$KEEL_DATA_DIR" | wc -l` give 0 after each.
- `gh api repos/BeniCheni/keel/commits/0ac4bea5ac448c573d5891653ac74cfe3766e19d/check-runs`: four of four completed with `success` (both Ubuntu cells, `macos`, `verify`), run 50979143424, attempt 1. The `macos` job shows 25 steps, all `success`.
- `pnpm -s test:ci-evidence -- --success-run 50979143424 --failure-run 50948112119` prints `ci-evidence ok` and exits 0.
- The command under Why in the body printed `214 runs; no runner for macos-latest 37, xcode-27 10, either 42`.
- `gh api repos/actions/runner-images/commits/6d72cf2` gives "[MacOS] Remove preview label for Xcode 27 image (#14947)", 2026-11-23, and the README at `068ac41` has the row that S91 quotes.
- Not run by the PM: the 70 single edits, the red probe, and the local run in which a planted test left a tracked file changed.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one, and report any that does not reproduce. They are the body's at `0ac4bea`. In the table, `\|` stands for a plain `|` in the command.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | 12 files, 584 insertions, 80 deletions | `git diff --shortstat 801aae9..HEAD` |
| 2 | Five commits, all Claude's | `git log --format='%h %an' origin/main..HEAD` |
| 3 | Of 214 runs from 2026-11-30 to 2026-12-21T20:50:53Z, on first attempts, 42 lost a runner: 37 for `macos-latest`, 10 for `xcode-27`, 5 in both counts | The command under Why in the body |
| 4 | `needs-check.mjs`, `ci-evidence.mjs`, `AGENTS.md`, `GLOSSARY.md`, the skill and S90 are unchanged | `git diff --quiet 801aae9..HEAD -- tools/ci/needs-check.mjs tools/ci/ci-evidence.mjs AGENTS.md GLOSSARY.md .claude docs/specs/s90-ios-core-spike.md` |
| 5 | The four Swift steps' commands are the same at both commits, apart from their new `id:` and `if:` lines | `for r in 801aae9 HEAD; do git show $r:.github/workflows/verify.yml \| sed -n '/- name: iOS SDK/,/^  verify:/p' \| grep -v -E '^ {8}(id\|if): ' \| shasum -a 256; done` |
| 6 | S91's ruling 6 is word for word as it was | `sed -n 23p docs/specs/s91-ios-foundation.md \| shasum` at both commits |
| 7 | `needs-check.test.mjs` goes from 5 tests to 15 | `grep -c '^test(' tools/acceptance/test/needs-check.test.mjs` at both commits |
| 8 | A failed Node 26 part stops nothing after it; a failed `pnpm verify` or checkout check on Node 24 does not stop the Swift part; a Node 24 part that fails before `pnpm verify` does; no step starts after a cancellation | `pnpm test:tooling -- needs-check`; `.github/workflows/verify.yml` |
| 9 | All 70 single edits fail the whole tooling suite of 201 tests, and none survives | Each edit alone at `0ac4bea`, then `pnpm test:tooling` |
| 10 | No assertion is weakened; one is removed (`macos-latest`), and one regex now allows an `if:` line | `git show 801aae9:tools/acceptance/test/needs-check.test.mjs`; `git diff 801aae9..HEAD -- tools/ios/test/unsigned-apps.test.mjs` |
| 11 | `pnpm verify` exits 0 at each of the five commits on both Nodes, 12 of 12 steps, with a clean tree and an empty data folder; 615, 667, 139 and 201 tests at the head | `CI=true pnpm install --frozen-lockfile && pnpm verify` |
| 12 | At the head each Node part on the hosted runner passed 615, 667 and 139 tests and 201 of 201 tooling tests with none skipped, where the baseline skipped 9; the Swift part ran 53 tests with 5 skipped, and 9 of 9 binary controls passed | `gh api --allow-escape-sequences repos/BeniCheni/keel/actions/jobs/157382761665/logs`; baseline run 50872618125, attempt 3 |
| 13 | The evidence check accepts the head's run with the probe, and refuses the S00 probe as a failure run and the baseline as a success run | `pnpm -s test:ci-evidence -- --success-run 50979143424 --failure-run 50948112119`; the same with 41113925991, and with 50872618125 |
| 14 | In the red probe only `Verify (node 26)` failed; the Node 24 part and the Swift part ran and passed; `macos` and `verify` were red | `gh api 'repos/BeniCheni/keel/actions/runs/50948112119/jobs?per_page=50'` |
| 15 | PR #111, the probe, is closed unmerged and its branch is deleted | `gh pr view 111 --json state,mergedAt`; `git ls-remote origin 'refs/heads/s00/*'` |
| 16 | With a planted test that changes a tracked file, `pnpm verify` printed `verify ok` and exited 0, and the step's script then exited 1 and named the file | The local run described under "What changed"; no command given |
| 17 | `macos` got a runner in six of seven starts; the seventh, attempt 1 of run 50950306817, was cancelled after 15 minutes with no step run | `gh api 'repos/BeniCheni/keel/actions/runs/50950306817/attempts/1/jobs?per_page=50'` and the table under Hosted proof (d) |
| 18 | Every commit was pushed only after CI was green on the one before, and the builder re-ran and cancelled nothing | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` |
| 19 | `xcode-27` left preview on 2026-11-23 | `gh api repos/actions/runner-images/commits/6d72cf2` |
