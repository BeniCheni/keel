# Pass 0 brief: PR #68 (S04: closes import and observation store)

*Records copy, 2026-12-03: pushed in #68's records PR from the PM's receipts folder. The receipts folder was deleted twice on 2026-12-02, and this file was rebuilt both times by replaying the PM's own writes from its transcripts; the rebuilt receipt's SHA-256, taken before this note was added and before the substitution below, matched the value the Pass 2.5 seat recorded (`d2bd24a0…`). This public copy, with the note removed, has a different digest because of that substitution. In it, the folder a seat must keep out is shortened to "private sources"; it is otherwise unchanged.*

Written by the PM on 2026-11-30 (America/New_York), from a fresh read of the PR at `a7add54e6b6eaedfc284abfb66f4d6c1e29bb4fd`. This brief is kept at `~/code/keel-receipts/pr-68/pr-68-pass-0.md` and is not pushed. It lands in #68's records PR. When it was written, PR #68 was a draft with no comment (`gh api repos/BeniCheni/keel/issues/68 --jq .comments` printed `0`).

This PM session wrote S04's spec and its build prompt, and no line of the PR. It takes no review pass on this PR.

## Seat for Pass 1

Codex, a fresh session, because Claude built this PR. `AGENTS.md` pins GPT-6.2 Sol High, since the PR touches no sensitive path (Scope, below). There is no fallback, and a prompt cannot loosen the pin. If the seat is not running GPT-6.2 Sol at High, it stops after reading `AGENTS.md` and asks Beni in one word. Findings only: the seat commits and pushes nothing. It reports each finding with the command that shows it, and the PM routes each one that needs a change to the builder.

## Seat for Pass 2

Codex, a second fresh session, on GPT-6.2 Sol High with no fallback, findings only. It adjudicates Pass 1 and gives the cold read of every Claude commit after Pass 1. Pass M is N/A, below. Pass 1.5 is the PM. Pass 2.5 is a fresh Claude session, not the PM's or the builder's, on Fable 5.2 High with no fallback, because the builder ran on Opus 5.5 (`AGENTS.md`, the Pass 2.5 row). Beni merges.

## Scope

- Spec: `docs/specs/s04-closes-store.md`, unchanged by the PR. Design brief: none.
- Builder: Claude Code, Opus 5.5 at Extra High, in a fresh session that is not the PM's. The PR body's seat line says the same, and the app reports that session as `claude-opus-5-5` at effort `xhigh`. No pre-read, since the build was not on Fable.
- Sensitive paths touched: none. `git diff --name-only origin/main...HEAD -- packages/core packages/plugin-mln schemas tools/tripwire tools/reference 'fixtures/**/expected/**' fixtures/golden docs/providers .github AGENTS.md CLAUDE.md .claude .agents apps tools/ios | wc -l` prints `0`.
- One file outside the spec's Scope: `tools/acceptance/test/determinism.test.mjs`, lines 12 and 13, which now expect `fixtures/synthetic/closes` as the third tree that `pnpm -s fixtures:trees` prints. The PR body says Beni approved this in the build session. It is not a sensitive path.
- Release: no.
- New dependencies: none under hard rule 8. `packages/store/package.json` names two workspace links and `vitest` 5.0.5, and `pnpm-lock.yaml` adds only the `packages/store` importer (AC12).
- Bootstrap path: no. Install, `verify` and mutations apply. Pass M is N/A: the PR changes no file under `packages/plugin-mln`, `packages/core` or `fixtures/golden`. AC9's parity test reads the engine and does not change it. Demo mode is N/A while the README has no demo step (`grep -c -i demo README.md` prints `0`).
- Diff: 55 files, 5416 insertions, 2 deletions (`git diff --shortstat origin/main...HEAD`).
- Base: `ad895b66a513e87356a22b0a931dc5ee66621fa2`, the PR #67 squash, which is also `origin/main` (`git merge-base origin/main HEAD`).
- CI: read it from GitHub at your head.

## The stale Builder line

The spec's Builder line (line 5) names Codex on GPT-6.2 Sol High. Beni's rulings of 2026-11-29 made Claude the default builder, and PR #65 wrote them into `AGENTS.md` (the Builder row: "Opus 5.5 Extra High otherwise"). The build prompt seated Claude, and the PR body says the Builder line is stale. That is not a finding against the PR. Any change to the spec goes in a later PR.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `0bdb884` feat(store): the @keel/store package and storePath (S04) | Claude | Codex, Pass 1 |
| `a124b9e` feat(store): the closes CSV parser, the split flag and their fixtures (S04) | Claude | Codex, Pass 1 |
| `a7add54` feat(store): the SQLite observation store, its import and reads (S04) | Claude | Codex, Pass 1 |

The builder commits every fix after Pass 1. Codex's Pass 2 gives each fix its cold read. At most two rounds of rework follow Pass 1 (`AGENTS.md`, Rounds).

## Fast-track

Not allowed. The diff is code, tests and fixtures, not docs, UI copy or tokens.

## What to check, beyond the skill's standing checks

Each is a question, not a finding.

1. **The spec, exactly.** Do the frozen values hold as written: the location cases, the split boundaries, the dates and the lockfile block? Does any test assert something weaker than its acceptance criterion, such as a subset where the spec says deep-equal, or a count where it says text?
2. **The builder's readings.** The PR body's "Where the spec leaves room" lists eight readings. Is each one inside the spec, or does any one change behaviour the spec fixes? In particular:
   - `no-rows`: a file whose only data lines are invalid gets those reasons, not `no-rows`.
   - `store-newer`: any `user_version` other than 0 or 1 gives `store-newer`, negative values included, where the spec says "any higher version".
   - `conflicts[].values` includes every equal-fraction duplicate.
3. **Opening the store.** `openStore` runs its checks from `lstat` results, then opens SQLite by path.
   - What happens when the database file is missing but a `0o600` `-wal` or `-shm` is present? The spec covers only the `0o644` case.
   - Can any path through `openStore` create a file, or let SQLite open one, before the mode check runs?
   - Which file-system failures throw rather than return an error code (an unreadable parent, a regular file where a directory belongs)? Do any of them leave a file behind?
4. **All or nothing.** Can any error between `BEGIN IMMEDIATE` and `COMMIT` leave rows behind, including a failure in `afterBegin` or a busy error on `COMMIT`? Does `store-busy` ever come back after a partial write?
5. **Append-only.** Do the honesty tests cover every write form the spec lists, on both connections, against every primary and unique key? Is there a statement form the triggers miss, for example `INSERT … SELECT` or an upsert that names a different conflict target?
6. **Tests that cannot fail.** AC10's checker reads tokens rather than parsing TypeScript; the PR body names that as a limit. Can a load of `node:sqlite`, or a forbidden identifier in a pure file, get past it in a form a builder could write by accident? Under Severity, a boundary test that cannot fail is High.
7. **Mutants.** The PR body lists 97 killed mutants and maps every required one. Re-run a sample at the head, with every boundary mutant among them (P1, P2, P3, O9 to O12, K1, L1). Report any survivor.
8. **Data folder safety.** Does every test that opens a store use a new directory under `os.tmpdir()`? Does anything call `storePath` with the real environment and open the result? Does any test or tool read `KEEL_DATA_DIR`, other than AC13's count?
9. **The change outside Scope.** Is the `determinism.test.mjs` edit the smallest change the new registry entry needs? Does the determinism check still cover `fixtures/synthetic/closes` (`pnpm fixtures:regen`, then `git status --porcelain --untracked-files=all -- fixtures/synthetic/closes`)?
10. **Fixtures.** Do the closes fixtures hold only synthetic tickers and seeded values? Does `pnpm fixtures:regen` rewrite them byte for byte? Is any file typed by hand?
11. **The PR body.** Does every figure carry its command, and does every row name its head? Is anything claimed as run that could not have been run?

Out of scope: S05 and S06, a command-line import, and Windows CI (spec non-goals). The spec's stale Builder line is also out of scope. List any such finding in your comment, and the PM carries it.

## Sealed appendix: builder claims to verify independently

Do your own read before opening this. Everything here is a claim, not a fact. Re-derive each one; report any that do not reproduce.

### Claims, from the PR body at `a7add54`

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | AC1: 9 tests pass | `pnpm --filter @keel/store exec vitest run --config vitest.config.mjs src/location.test.ts` |
| 2 | AC2: 22 tests pass | the same, `src/csv.test.ts` |
| 3 | AC3: 11 tests pass | the same, `src/split.test.ts` |
| 4 | AC4: 13 tests pass | the same, `src/import.test.ts` |
| 5 | AC5: 6 tests pass | the same, `src/read.test.ts` |
| 6 | AC6: 20 tests pass | the same, `src/open.test.ts` |
| 7 | AC7: 5 tests pass | the same, `src/lock.test.ts` |
| 8 | AC8: 13 honesty tests pass | the same, `src/store.honesty.test.ts` |
| 9 | AC9: 3 tests pass | the same, `src/parity.test.ts` |
| 10 | AC10: 5 tests pass | the same, `src/boundary.test.ts` |
| 11 | AC11: 2 tests pass | the same, `src/node.test.ts` |
| 12 | AC12: nothing else changes, by the seven commands in the PR body's AC12 rows | the spec's AC12 commands |
| 13 | AC13: `pnpm verify` exits 0 on Node 24.22.2 and 26.13.0, every step ok; `git status` prints nothing outside `node_modules`; `KEEL_DATA_DIR` holds 0 entries | `pnpm install --frozen-lockfile && pnpm verify`, each with a fresh empty `KEEL_DATA_DIR` |
| 14 | The whole store suite: 13 files, 112 tests | `pnpm --filter @keel/store test` |
| 15 | The tripwire is clean | `node tools/tripwire/cli.mjs .` |
| 16 | 97 mutants, all killed, every restore clean; the spec's required mutants map to the listed ids | the PR body's Mutation list |
| 17 | Each of the three CI runs missed a macOS runner on attempt 1 and passed all 6 jobs on attempt 2 | `gh run list --repo BeniCheni/keel --commit <sha> --json databaseId,workflowName,status,conclusion,attempt`, and the check runs' annotations |
| 18 | The fixtures directory holds 27 files | `ls fixtures/synthetic/closes \| wc -l` |

### PM runs at `a7add54`

In a fresh clone at `a7add54e6b6eaedfc284abfb66f4d6c1e29bb4fd`, on 2026-11-30, outside the app's command sandbox, with `KEEL_DATA_DIR` set by setup step 3's guard:

- `pnpm install --frozen-lockfile && pnpm verify` exited 0 on Node v24.22.2 (started 19:20:25 EST), and then on v26.13.0 (19:20:57 EST) in the same clone. The second install re-ran over the first one's `node_modules`, since the cleanup between the runs did not run. All 12 steps were `ok` on both Nodes, with the same test counts: core 178, plugin 212, store 112 (13 files) and tooling 191. Afterwards `git status --porcelain --untracked-files=all` printed nothing outside `node_modules`, and `ls -Aq "$KEEL_DATA_DIR" | wc -l` printed `0`.
- Three mutants were run on Node 24.22.2 as local edits, with the file restored after each: P1 (`>=` at 7/5) and P2 (`<=` at 3/5) in `split.ts`, and K1 (`BEGIN` for `BEGIN IMMEDIATE` in `importCloses`) in `store.ts`. `src/split.test.ts` exited 1 for P1 and P2, and `src/lock.test.ts` exited 1 for K1, so all three were killed. Afterwards `git status --porcelain --untracked-files=all` printed nothing.

- AC12's seven checks reproduced. Both `git diff` forms printed nothing. The `node -e` line printed the spec's JSON. `grep -c` printed `1`. The awk block was byte-identical (`cmp`) to the spec's 12-line block. The lockfile without that block matched `origin/main`'s (`diff`, run on two temporary files, since the sandbox blocks process substitution). All 27 closes files start with `# synthetic: true`.

Under Beni's ruling "Cut to pointers" on PR #48, the reviewer runs and reports the per-class tripwire counts, the scan of the PR body with a planted control, and the owner's private-list check.

## The Pass 1 prompt, as delivered

Delivered in chat on 2026-11-30, one line per paragraph. This copy is the archive.

````text
You are the Pass 1 seat for keel PR #68 (S04: closes import and observation store), running as a fresh Codex session on GPT-6.2 Sol at High. If you are not that seat, or you wrote or reviewed any part of #68, stop and say so.
Your brief is the Pass 0 brief at ~/code/keel-receipts/pr-68/pr-68-pass-0.md. Read that one file, open nothing else in that folder, and change nothing there. The brief wins over anything pasted here. Read its sealed appendix only after your own read.
Where to work. Make a fresh clone, and in your first message name it with an end date: git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr68-pass1, then git fetch origin pull/68/head:pr68 and git switch pr68, and confirm the full SHA is a7add54e6b6eaedfc284abfb66f4d6c1e29bb4fd. If it has moved, say so and read the new commits. Open no other keel checkout, including ~/code/keel-s04, the builder's. Run TZ=America/New_York date before you write any date.
Method. Follow the review skill on main: .agents/skills/keel-pr-review/SKILL.md points you to .claude/skills/keel-pr-review/SKILL.md and its templates. Run setup step 3's guard in every shell invocation, with set -a off, so that KEEL_DATA_DIR is always an empty temp folder. Never open the user's data folder, the app-data folder keel would use on this machine, or anything from private sources. Use Node 24.22.2 and 26.13.0, from ~/.nvm/versions/node. Synthetic data only.
Findings only. You commit and push nothing on #68. Report each finding with the command that shows it and the smallest change that addresses it. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check. Use the script private-scan-46.sh in docs/reviews/pr-46-pass-2.5.md on origin/main (git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'). It takes the list from KEEL_PRIVATE_LIST or its default, checks that the file is readable and not empty, and exits 2 on any failed fetch or scan, 1 on hits and 0 when clean. Adapt it for #68: set N=68, change the PR number in both GraphQL queries, and check the head against a7add54e6b6eaedfc284abfb66f4d6c1e29bb4fd. Drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #68 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file, only through this script, for this scan, with counts per source only. Never print a match. Never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run, with its exit 2, and carry on: Beni runs it before merging.
Deliverable: one PR comment in pr-comment.md's shape, ending with its seat record, then stop. Every figure carries the command that reproduces it, run in your session, and names the head it ran at. Name the private-list check you ran, never where it is kept.
Limits: no push, no PR, no label change, no merge, approval or review beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment, and no price or plan name.
````
