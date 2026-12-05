# Pass 0 brief: PR #74 (S04 amended after its build)

*Copied from the PM's receipt for this records PR. The receipt's SHA-256 is `99f4c8c9d5642f4c830ad951e34a76cf1103e876e3801f15e0110fa0953f80fc`, taken before this note and the sections after "What to check", which the PM added after each read and after the merge. Nothing above those sections changed.*

Written by the PM on 2026-12-04 (America/New_York; `TZ=America/New_York date` printed 10:29:18 EST), from a fresh read of the PR at `7e7c6d691d73348b8d061254c57bc4b10a405fb9`. The same Claude session wrote the PR and this brief, so the cold review is the only cold read. This brief steers that review and seals nothing. When it was written, PR #74 had no comment (`gh api repos/BeniCheni/keel/issues/74/comments --jq length` printed `0`). The brief is kept in `~/code/keel-receipts/pr-74/`, not on the PR branch, so the PR's diff stays one spec file; it lands in the next records PR, as PR #42's brief did.

## Seat for the cold review

Codex, GPT-6.2 Sol High, a fresh session: `AGENTS.md`'s records and fast-track cold-read seat when Claude wrote the commits (`grep -n '^| Records and fast-track' AGENTS.md`). The PR touches no sensitive path. The seat has no fallback: if it is unavailable, stop and escalate.

## Scope

- **Spec:** this PR amends `docs/specs/s04-closes-store.md` alone. Design brief: none.
- **Sensitive paths touched:** none. `git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers | wc -l` prints `0`.
- **Release:** no. New dependencies: none.
- **Checks that apply:** `verify`. Mutations and Pass M are N/A: no code, test or fixture changes.

## The rulings the PR records

All are Beni's, on PR #68, from question cards in the PM's session. Their full option text is in `docs/reviews/pr-68-pass-1.5.md` on `main` (`grep -n -E '^[0-9]+\. \*\*"' docs/reviews/pr-68-pass-1.5.md`), and a short form in PR #68's body under "Beni's rulings".

- 2026-11-30, about 19:42 EST: ruling 2, "New store-file-orphan (Recommended)"; ruling 3, "Throw, test nothing made (Recommended)"; ruling 4, "New store-version-invalid (Recommended)".
- 2026-11-30, about 21:14 EST: ruling 5, "Version check first (Recommended)".
- 2026-12-01, about 11:24 EST: ruling 7, "Leave it (Recommended)", narrowing ruling 5; and Beni's answer at about 13:18 EST that it allows the empty `-wal`.
- 2026-12-01, about 15:50 EST: ruling 9, "Bound at re-read (Recommended)".
- 2026-12-02, about 13:10 EST: ruling 13, "Name the throw (Recommended)". It says the PM's amendment records the throw beside ruling 3's.
- 2026-12-02, about 18:29 EST: ruling 14, "Fail closed (Recommended)"; ruling 15, "Cap: Known gap (Recommended)".
- 2026-12-02, about 19:57 EST: ruling 16, "Known gap, no round (Recommended)"; ruling 17, "Yes, one issue (Recommended)".

Left out on purpose: rulings 6, 8, 10, 11 and 12, which grant rounds or set severity and change no rule of the slice; and ruling 1, which approved one edit outside Scope (`tools/acceptance/test/determinism.test.mjs`) for that build. The `busyTimeoutMs` range is not a ruling. The builder added it in round 3 (`10992a9`) without being asked; the PM's round 3 brief asked the re-read to judge whether it stayed inside F9 (`grep -n RangeError docs/reviews/pr-68-pass-1.5.md`), no review comment on PR #68 raised it as a finding, and Pass 2.5's comment (7353294300) draws it in its map of `openStore`. The PR body says it is the build's reading. Judge whether it belongs in the spec.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `7e7c6d6` | Claude | Codex |

## Fast-track

Allowed: the diff is docs outside sensitive paths, and this is not a release or a numbering fork. One cold review by Codex replaces Passes 1 to 2.5. Fast-track changes review depth only: Beni still merges in shadow mode, and "fast-track" goes in the squash message. A records or fast-track PR gets at most two re-reads; after the second, whatever is open goes to Beni.

## What to check, beyond the skill's standing checks

1. **The code.** Does every sentence the PR adds match `packages/store/src/store.ts`, `sqlite.ts`, `open.test.ts`, `lock.test.ts` and `boundary.test.ts` at `main` (`aa69fd2`)? Check the step order above all: link check, mode check (posix only), orphan check, then creation; the version read on a read-only connection before any pragma; the writer's re-read and its close before the reader's. Check each line number and command in the PR body's Claims.
2. **The rulings.** Is each quoted ruling's name, number, date and time right against `docs/reviews/pr-68-pass-1.5.md` and PR #68's body? Does any sentence say more than its ruling decided?
3. **Agreement.** Do the status line, Opening the store, AC6, AC7 and AC10 agree with each other and with the rest of the spec? Look for a line the amendment left stale: the intro's "each check runs before anything is created" beside step 3's creation sentences and step 4's last sentence; Honesty tests; the Mutation floor (for example "`BEGIN` in place of `BEGIN IMMEDIATE`" and "dropping `recursive_triggers = ON`"); Non-goals; and "What S05 and S06 take from this".
4. **Left out.** Is leaving out rulings 1, 6, 8, 10, 11 and 12 right? Does PR #68 merge any other behaviour that contradicts, not only fills, the spec as amended? PR #68's body lists the builder's readings under "Where the spec leaves room"; those that fit the spec's text are not carried, by design.
5. **AC10.** Does the added text match `boundary.test.ts`'s header comment and its `FORBIDDEN`, `LOADERS` and `RUNS_CODE` sets? Are F20 and F21 described as PR #68's Known gaps describe them? The follow-up issue of ruling 17 is not open yet; does the text claim it is?
6. **The Builder line.** Is it right that PR #65 merged before PR #68's branch forked (`git merge-base` of PR #68 is `ad895b6`, PR #65's records merge)?
7. **Copy.** `pnpm -s verify:copy` is part of `verify`. Report any copy-rule word the PR adds outside a quotation.
8. **Privacy.** This seat runs the owner's private-list check, counts only, over the diff, the commit message, the PR title and body, every comment, this brief and its own proposed comment.

Out of scope: any change to code, tests, fixtures or `AGENTS.md`, and the follow-up issue's text. Findings there go in the comment for the PM to carry.

## After the cold read

Added by the PM on 2026-12-04. Codex's fast-track cold read at `7e7c6d6` ([7416552132](https://github.com/BeniCheni/keel/pull/74#issuecomment-7416552132), posted 10:53 EST) found the PR mergeable after fixes, with seven findings: F1 to F3, F5 and F6 (Medium) and F4 (Low) in the spec, and F7 (Medium) in the PR body. The PM checked each against `packages/store/src` at `aa69fd2` and accepts all seven.

- **F1:** the preamble promised every check before anything is created; the version read comes after creation. It now limits that to steps 1 to 4, and step 3's creation runs after step 4.
- **F2:** step 5 now states the reader's second read before the writer closes on a refusal, and AC6 names the two peer tests (`open.test.ts` lines 331 and 386).
- **F3:** the throw paragraph claimed no file is left on any operating-system failure. It now says the two AC6 throws leave nothing, and a failure after creation leaves what `openStore` made.
- **F4:** step 7 now says version 1 creates no schema, and step 6 may still switch it to WAL.
- **F5:** AC10 now says the pure files load only each other, and how literals are read.
- **F6:** the Release line and the Dependencies paragraph now read as history.
- **F7:** the body's Claims give the code grep's six lines and Codex's `awk` table count.

`defa151` carries F1 to F6. It also changes "hold" to "contain", as the cold read's copy note asked ("may hold closes"), and, on the PM's own reading of the copy rule, the AC10 "holds" to "contains". The body carries F7.

## After re-read 1

Codex's re-read 1 at `defa151` ([7417374970](https://github.com/BeniCheni/keel/pull/74#issuecomment-7417374970), 11:24 EST) found F1 to F4, F6 and F7 closed, F5 open in part, and one new Low, F8. The PM checked both and accepts them.

- **F5, in part:** AC10 said literals are read "never as code". A template's `${…}` expressions are code (`boundary.test.ts`'s header comment), and a `/` read both ways changes what is read as code.
- **F8:** ruling 3's attribution followed the sentence on what a failure after creation leaves, so that behavior read as part of the ruling. Ruling 3 covers the throws that make nothing (`docs/reviews/pr-68-pass-1.5.md` line 41).

`c85faab` carries both, and the body records the re-read.

## After re-read 2

Codex's re-read 2 at `c85faab` ([7419846696](https://github.com/BeniCheni/keel/pull/74#issuecomment-7419846696), 13:03 EST) found F8 closed, F5 still open in part, and three new findings: F9 and F10 (Medium) and F11 (Low), all in the PR body. The PM checked each and accepts them.

- **F5, in part:** AC10 said the dividing reading reads the other reading's regular expression as code. In a shipped control (`boundary.test.ts` lines 804 to 808) that reading takes the `/*` inside `/[/*]/` for a comment and skips it (lines 344 to 350). AC10 now says each reading lexes the text after the `/` in its own way, as code, a comment or another literal.
- **F9:** the PM's Claims row for the template controls cited lines 637 and 638; they are 638 and 639.
- **F10:** the body's AC10 bullet kept the old wording.
- **F11:** the body said `defa151` fixed all six spec findings while recording that re-read 1 left F5 open in part. It now says "addresses".

`7dfcabf` carries F5, and the body carries F9 to F11. Both re-reads were used, so Beni ruled at about 13:08 EST (`TZ=America/New_York date` printed 13:08:15 when the PM acted): "Yes, no re-read", to merge `7dfcabf` without a third. No read checked `7dfcabf` itself. The PM ran `pnpm verify` at it on Node 24.22.2 and 26.13.0: exit 0 on both, 178, 212, 139 and 191 tests, with `KEEL_DATA_DIR` holding 0 entries and the tripwire exiting 0 after.

## Merged

Beni merged #74 at 20:51:59Z (15:51:59 EST) on 2026-12-04 as `3848ff30af651be45efc1cc7849bf4606dbb88e2`, from head `7dfcabf` (`gh pr view 74 --repo BeniCheni/keel --json mergedAt,mergeCommit,mergedBy,headRefOid`). The diff is `docs/specs/s04-closes-store.md` alone, 16 insertions and 12 deletions (`git diff --shortstat aa69fd2...7dfcabf`). The squash message records "fast-track", the three reads and the ruling, with `Co-authored-by` lines for Claude and Codex.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `7e7c6d6` | Claude | Codex (cold read) |
| `defa151` | Claude | Codex (re-read 1) |
| `c85faab` | Claude | Codex (re-read 2) |
| `7dfcabf` | Claude | none; Beni's ruling of 13:08 EST |

- **CI:** run 47394499099 at `7dfcabf` needed three re-runs. GitHub found no macOS runner within 15 minutes for both macOS cells in attempts 1 and 2 and for the Node 26 cell in attempt 3, and cancelled them ("The job was not acquired by Runner of type hosted even after multiple attempts", from `gh api repos/BeniCheni/keel/check-runs/<id>/annotations` for jobs 145256294620 and 145256294731 in attempt 1, 145285423654 and 145285424343 in attempt 2, and 145305306286 in attempt 3), so `verify` failed closed each time. Attempt 4 passed all six jobs (`gh api repos/BeniCheni/keel/actions/runs/47394499099/attempts/<n>/jobs`). Nothing in the PR failed.
- **Still owed:** the follow-up issue of ruling 17, which opens on Beni's word.

#74's records PR, #75, merged at 21:03:22 EST on 2026-12-04 as squash `263350d`, from reviewed head `8ecaddd`
(`gh pr view 75 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`). Its records cold read
([7429393041](https://github.com/BeniCheni/keel/pull/75#issuecomment-7429393041), Codex) found two Lows in this
file: it credited both copy edits to the cold read's note, which named only `hold`, and its merge and CI lines cited
commands that left out the reviewed head, the diff totals and the runner error. `8ecaddd` fixed both. Re-read 1
([7429656065](https://github.com/BeniCheni/keel/pull/75#issuecomment-7429656065)) found both fixed and nothing new.
This merge line rides in #76's records PR.
