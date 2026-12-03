# Executive brief: PR #68, Pass 2.5, 2026-12-02 America/New_York

*Copied by the PM from the Pass 2.5 comment, [7353294300](https://github.com/BeniCheni/keel/pull/68#issuecomment-7353294300), posted at 12:25:44 EST at `74f6ec5cdb3137be646b6f2b874ac654c77bb97a`. This copy holds the comment's Executive brief section only, its subheadings raised one level. The findings tables, the re-derivations, the As run list, the Retro and the seat record stay in the comment. Beni's answers to its two questions are rulings 11 and 12 in `pr-68-pass-1.5.md`, "Rulings 11 to 13". Its handoff block was pinned to `74f6ec5` and was never used: rounds 6 and 7 followed, and #68 merged from `694aa3f`, as the last section of `pr-68-pass-1.5.md` records.*

Every number below comes from a command run in this session. A number taken from a PR body or comment is labelled as that vendor's claim.

## Decision

Shadow mode: the gate says "would escalate", because F13, a High found at this pass, is open: a mutant survives the AC10 boundary checker with `verify` green. Every rework round is used, so F13 goes to Beni at Pass 3, not to the builder. Beni merges.

## What ships

- keel can take a CSV of daily closes for one underlying and keep every close it accepts, with its source and import time, in one SQLite file outside the repo, and read the closes back per ticker as of a date.
- A stored close is never changed or removed. A conflicting value for the same date is kept beside the first, and the import result names the date.
- A close-to-close jump the size of a split is flagged, by exact fractions. Nothing is adjusted.
- `openStore` refuses rather than guesses: a path inside a repository, a linked file, a loose file mode, a side file without its database, and a schema version it does not know are each refused, and a refused database and its `-wal` keep their bytes.
- It still declines to fetch a price, to make any request, or to show a dollar value. Nothing reads the store yet: no other package imports `@keel/store`.

## The change, drawn

```text
packages/store/src
  location.ts   storePath                         pure
  csv.ts        parseClosesCsv                    pure
  split.ts      splitFlags, exact fractions       pure
  sqlite.ts     the only file that loads node:sqlite
  store.ts      openStore, importCloses, closesFor, latestCloseDates, closeStore

openStore(file)
  busyTimeoutMs out of range          -> RangeError, nothing created
  inside a repository, a link, a mode -> store-in-repository, store-file-unsafe, store-file-mode
  -wal or -shm without a database     -> store-file-orphan
  create folders 0700 and file 0600
  reader, read-only: user_version     -> below 0 store-version-invalid, above 1 store-newer
  writer opens and re-reads           -> on a refusal: reader reads again, writer closes, reader closes
  pragmas, then schema 1 on a new file -> the store
```

## Merge danger

- Door: two-way. A revert removes the package, its 27 synthetic fixtures and two `verify` wiring lines; no tag, no golden fixture and no file under `schemas/` changes. Schema 1 of the store becomes a one-way door only when a release first writes a user's store, and this is a non-release.
- Blast radius: `packages/store` and the `typecheck` and `tests` steps of `verify`. Outside the package, only the spec and `tools/verify/steps.mjs` name `@keel/store` (`git grep -l '@keel/store' -- . ':!packages/store' ':!pnpm-lock.yaml'` prints those 2). A wrong merge would leave an AC10 checker that can pass an impure pure file (F13) for S05 and S06 to build on.

## What the passes found

The two groups are this seat's sorting of F1 to F12; Codex's comments predate them.

#### Against the spec

- Pass 1 (Codex, `a7add54`): F2, High, built wrong: the boundary checker missed two ways to load `node:sqlite`. F3, Medium, missing or partial: AC9 did not check each close's source. F5, Medium: a negative version read as `store-newer`.
- Pass 2 (Codex, `d02bb42`, then four re-reads): accepted F1 to F6 as fixed. Found F7, High: escaped names and a regex after a condition passed the checker. Found F8, F10 and F12, Medium: a refused store's bytes changed, in three successive forms. Closed F7 at `42327c7`, F8 at `55a47ed`, F10 at `f884564` and F12 at `74f6ec5`.
- Pass 2.5 (Claude, `74f6ec5`): F2, F3, F5, F7, F8, F10 and F12 re-derived as fixed. New: F13, High, built wrong: a `/` after `!`, `++` or `--` is read as a regex, so a mutant survives the checker. F15, Low, missing or partial: one honesty assertion covers the symbolic link only.

#### Against the standards

- Pass 1: F1, High: an orphaned `-wal` was discarded by a new database. F4, Medium: OS failures threw with no test. F6, Low: a wrong CI tally in the PR body.
- Pass 2: accepted F1, F4 and F6 as fixed. Found F9, Medium: the version read did not wait for a lock, closed at `55a47ed`. Found F11, Medium: a refusal test did not check what the side files were, closed at `f884564`.
- Pass 2.5: F1, F4, F6, F9 and F11 re-derived as fixed. New: F14, Medium: a hot rollback journal makes `openStore` throw errcode 776 on every call. F16 and F17, Low: two comments that overclaim. F18, Low: three stale lines in the PR body.

#### Contested

Nothing between vendors. Codex's verdict at `74f6ec5` is "mergeable" and this pass's is "not mergeable"; the difference is F13, which Codex has not seen. Its severity is Question 2.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | exit 0 on Node 24.22.2 and on 26.13.0 |
| Verify | `pnpm verify` (Node floor and current) | exit 0 on both, 12 of 12 steps ok; the same on the tree merged with main |
| Determinism | `pnpm fixtures:regen`, then `git status --porcelain --untracked-files=all` over each tree from `pnpm -s fixtures:trees` | exit 0, nothing printed, 3 trees |
| Zero network | the `verify:network` step of `pnpm verify` | ok on both Nodes |
| Mutations | the body's 162 rows and 10 working-tree mutants, as local edits | 162 of 162 and 10 of 10 killed; 3 of this seat's 3 new AC10 mutants survive (F13) |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | N/A: no engine file in the diff |
| UI matrix | none | N/A: no UI in the diff |

Not re-run, and why: the owner's private-list check (Codex's claim of zero matches at every pass; Beni runs it before the merge); Windows; Linux outside CI. Codex's effective model and effort were unreported at every pass (6 seat records, each with `observed` null). The PM's own runs in the two briefs are the PM's claims.

## Estimates and model output

None. The closes fixtures are seeded synthetic walks, not estimates.

## Risks and accepted costs

- Rulings 2 to 5, 7 and 9, and F4's throw, go beyond the spec. The PM owes the amendment; this PR edits neither the spec nor `AGENTS.md`.
- Five rounds of rework, three beyond the two `AGENTS.md` allows, each a one-off grant (rulings 6, 8 and 10). By ruling 10, a finding that needs another program to change the file while `openStore` runs is a known gap. None is recorded and this pass found none.
- `openStore` promises only the version it read on the connection it returns (ruling 9).
- AC10's checker reads tokens and does not parse TypeScript. F13 is that cost showing up.
- `node:sqlite` is a release candidate, run on two Node versions only. Windows is untested beyond `storePath`.
- Two opens throw rather than return a code: a hot rollback journal (F14) and a write lock on a DELETE-mode file, which SQLite will not wait for (PR body, Not verified; reproduced here, errcode 5 after 0 ms).

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Yes |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | No: F13 is open, so the verdict is "not mergeable". F1, F2 and F7 are closed by fix commits whose tests fail without them. |
| Nothing contested | Yes: no finding is contested |
| `verify` green at tip; every number re-run | Yes, at the tip and on the tree merged with main; every number in this comment was re-run. The private-list check is not this seat's. |
| No sensitive path, dependency or schema change | Yes: 0 sensitive paths; no dependency from outside the workspace beyond `vitest` 5.0.5, already in the lockfile; no file under `schemas/` |
| Every commit cold-read by a non-author vendor (authorship record) | Yes: 13 Claude commits, each read by Codex |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

Also true, outside the clauses: the PR is still a draft, and every rework round is used.

## Questions for Beni

Each answerable in one word.

1. Does F13 stay High, as F2 and F7 were on the same checker? Read as a mutant off a boundary it would be Medium, and the verdict "mergeable after fixes".
2. Does F13 get one more one-off round with the builder?

No ruling was recorded second-hand at this pass: rulings 1 to 10 and the 13:18 answer are quoted in the Pass 1.5 brief and match the PR body.

## Handoff block

For use only if Beni rules that #68 merges at this head. A fix commit for F13 moves the head, and then this pin no longer applies. The PM's handoff to Beni adds the private-list check, `gh pr ready` and the post-merge checks.

```text
gh pr merge 68 --repo BeniCheni/keel --squash --match-head-commit 74f6ec5cdb3137be646b6f2b874ac654c77bb97a --subject 'feat(store): the S04 closes import and observation store (#68)' --body 'S04 adds @keel/store (packages/store): storePath, the closes CSV parser, the split flag with exact fractions, and a node:sqlite store at schema 1 with openStore, importCloses, closesFor, latestCloseDates and closeStore. Every table is STRICT and append-only by trigger, and an import is one BEGIN IMMEDIATE transaction. openStore refuses a path inside a repository, a linked file, a loose file mode, an orphaned -wal or -shm (store-file-orphan) and a schema version it does not know (store-newer, store-version-invalid). It reads the version before any pragma, and a refused database and its -wal keep their bytes. The closes generator (seed keel-s04-closes-1) writes 27 synthetic files under fixtures/synthetic/closes, and verify typechecks and tests the package. No sensitive path, no new dependency, no terms-schema change.

Review: Pass 1 (Codex, a7add54) found F1 to F6. Pass 2 (Codex, d02bb42) closed them and found F7 and F8; its four re-reads (42327c7, 55a47ed, f884564, 74f6ec5) found F9 to F12 and closed F7 to F12. Rework took five rounds: the two AGENTS.md allows, then rounds 3, 4 and 5 as one-off grants by rulings 6, 8 and 10, with the cap of ruling 10. Pass 2.5 (Claude, 74f6ec5) re-ran every number, re-derived F1 to F12 as fixed, and found F13 to F18, which are open at this head and went to Beni at Pass 3. Rulings 2 to 5, 7 and 9 go beyond the spec; the spec amendment is owed by the PM.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>'
```
