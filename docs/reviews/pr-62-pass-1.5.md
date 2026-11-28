# Pass 1.5 brief: PR #62 (idea 97: guard the review skill's data folder setup)

Written by the PM on 2026-11-27 (America/New_York), after reading Codex's Pass 1 comment, [7234277986](https://github.com/BeniCheni/keel/pull/62#issuecomment-7234277986), at head `6c34b76e82c9a02d72f61c547d19f171132d1564`. Pass 1 found one High and one Medium, committed nothing and did not edit the PR body. The Pass 2 seat, Codex on GPT-6.2 Sol Extra High, receives this brief.

## How this brief adjudicated

Every disposition rests on a run in this session, in bash and zsh on macOS, inside the app's command sandbox, in folders under the sandbox's `$TMPDIR`. "Old" is step 3's guard at `6c34b76`, "new" the guard at this brief's commit, read from line 21 of the skill. A synthetic non-empty folder, `full`, held one empty file. Each case ran `<setup>; <guard>; echo reached` in a child shell.

| Case (setup) | Old, bash and zsh | New, bash and zsh |
| --- | --- | --- |
| A writable absolute `TMPDIR` | reached, with an empty `keel-data.*` folder | reached, with an empty `keel-data.*` folder, exported (`env \| grep -c '^KEEL_DATA_DIR=/'` prints `1`) |
| `mktemp` stubbed to print `full` and return 1 (F1) | reached, with `KEEL_DATA_DIR` set to `full` | exit 1, not reached |
| `mktemp` stubbed to print `full` and return 0 | reached | exit 1, not reached: the folder is not empty |
| A writable relative `TMPDIR=relative` (F2) | reached, with `relative/keel-data.*` | exit 1, not reached |
| A missing `TMPDIR` | exit 1 | exit 1 |
| `mktemp` stubbed to print nothing and return 0 | exit 1 | exit 1 |
| An absolute `TMPDIR` with a trailing slash | reached | reached |

## Per finding

| Pass 1 # | Severity | PM disposition | Reason | Fixed by |
| --- | --- | --- | --- | --- |
| F1 | High | accept | Reproduced, above: `export` returns 0 whatever the substitution returned, so `test -d` was the only check, and an existing folder passed it. | Step 3 assigns `KEEL_DATA_DIR` without `export`, so the assignment carries `mktemp`'s exit status, then requires an empty folder (`ls -A`, captured the same way so a failed `ls` stops it too), and exports only after every check. |
| F2 | Medium | accept | Reproduced, above. S04's `storePath` returns `data-dir-relative` for a relative value (`docs/specs/s04-closes-store.md`, its location table). | Step 3 requires an absolute path (`case "$KEEL_DATA_DIR" in /*) ;; *) false ;; esac`) before it exports. It refuses a relative value rather than making it absolute, so a seat's `TMPDIR` is never rewritten. |

Idea 97's row under "Taken up or ruled out" said the PR used "the guard the seat prompts already use". Pass 1's answer to the brief's question 7 noted that it needed F1's correction: the seat prompts' guard has F1's flaw too. The row now states what step 3 does.

## Carried, not fixed here

- **The seat prompts' guard.** Every PM-written seat prompt to date, including this PR's Pass 1 prompt, uses `export KEEL_DATA_DIR="$(mktemp -d)" && test -d "$KEEL_DATA_DIR" || exit`, which has F1's flaw. Prompts live in chat and in receipts, not in the repo, so no file here changes. From this brief on, the PM's prompts use step 3's guard.
- **Linux, and the Claude Code and Cursor shell wrappers.** Pass 1 and this brief ran bash and zsh on macOS only. The Pass 2 seat runs what it can and says what it could not.

## Authorship record

The Pass 0 record, extended with every fix commit since. Every commit needs a cold read from a vendor that did not author it.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `059dbd7`, the skill fix and the ideas move | Claude | Codex, Pass 1 |
| `6c34b76`, the Pass 0 brief and its `docs/README.md` row | Claude | Codex, Pass 1 |
| The commit that adds this brief, with F1's and F2's fix (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-62-pass-1.5.md`) | Claude | Codex, Pass 2 |

## Rulings from Beni

None since the Pass 0 brief. R60.2 and the risk-tier ruling still govern.

## Sealed appendix for Pass 2

Pass 1's findings and this brief's fixes are suspicions to re-derive, not conclusions. Reproduce or disprove each one independently, and add your own read.

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | The new guard stops in every F1 and F2 case above, in bash and zsh, and reaches the next command on the absolute and trailing-slash cases | The table above, with the guard taken from line 21 of `.claude/skills/keel-pr-review/SKILL.md` (``sed -n 21p .claude/skills/keel-pr-review/SKILL.md \| sed -e 's/^   `//' -e 's/`$//'``) |
| 2 | On success the value is exported, absolute and an empty folder | `env \| grep -c '^KEEL_DATA_DIR=/'`; `ls -A "$KEEL_DATA_DIR" \| wc -l` |
| 3 | A plain assignment from a failed command substitution returns that command's status in bash and zsh; `export` with one does not | `bash -c 'x="$(false)"; echo $?; export y="$(false)"; echo $?'`, and the same in `zsh` |
| 4 | Idea 97's row no longer claims the seat prompts' guard | `grep -c 'seat prompts already use' docs/v0.1.0-ideas.md` prints `0` |

## After Pass 2

Written by the PM on 2026-11-28 (America/New_York), after Codex's Pass 2 ([issuecomment-7241031474](https://github.com/BeniCheni/keel/pull/62#issuecomment-7241031474), posted at 09:54:40 EST), which read `48a8f2f72bfdf313b5fb64dd3c34009ce577b65a` and added `4734b326e6de338d5576090d29adc5c5aec932a8`. Where this addendum differs from the text above, it wins.

Pass 2's verdict is "mergeable after fixes". It reproduced F1 and F2 on `6c34b76` and found both fixed at `48a8f2f`. Under ruling 1, below, it closed F1 with its own regression commit, `4734b32`: `tools/acceptance/test/review-data-dir-guard.test.mjs` reads step 3's guard from the skill and runs six cases in bash and six in zsh, and Pass 2 reports that a copy of the old guard fails eight of them. It found three Mediums, F3 to F5, and one Low, F6. Its seat record validates against `schema/seat-record-1.1.json`, with six finding ids, and GitHub lists no edit to the comment (`userContentEdits` gives a `totalCount` of 0). All six hosted checks passed at `4734b32`.

The PM reproduced F3 to F6 with Pass 2's own commands and accepts all four. They are fixed in one Claude commit, the one that adds this section (`git log -1 --format='%h %an' -- docs/reviews/pr-62-pass-1.5.md`). F3 and F4 sit in the guard the PM wrote at `48a8f2f`. F5 sits in both of the PM's briefs and in the PM's Pass 2 prompt, which named the same function.

| # | Severity | PM disposition | Reason | Answer |
| --- | --- | --- | --- | --- |
| F3 | Medium | accept | Reproduced. With a synthetic folder holding only a file named by a newline, and `mktemp` stubbed to print that folder and return 0, the guard at `48a8f2f` reaches the next command in bash and zsh. The command substitution strips `ls -A`'s whole output, which is two newlines. | Step 3 lists with `ls -Aq`, which prints every non-printing character as `?`, so any entry leaves at least one character other than a newline, which command substitution keeps. In both shells the case now exits 1 before the next command, and so does a folder holding a file named by a space. |
| F4 | Medium | accept | Reproduced. With `KEEL_DATA_DIR` already exported, the plain assignment keeps the export attribute, so `ls` and every command before the final `export` see the new path in their environment, in bash and zsh. The skill said it was exported only after the checks. | Step 3 starts with `unset KEEL_DATA_DIR keel_entries`, which drops the attribute. Pass 2's `ls` stub now leaves no marker in either shell, and a read-only `KEEL_DATA_DIR` makes `unset` fail, so the guard exits 1. |
| F5 | Medium | accept | Reproduced. Both briefs named S04's function `resolveDataDir`; S04's spec names it `storePath` (`docs/specs/s04-closes-store.md`, its file table and "Where the store lives"). The error codes the briefs cite are right. | Both briefs now name `storePath`, and so does the skill's explanation. Outside this section the old name is gone: `git grep -n resolveDataDir` prints only lines of this section. |
| F6 | Low | accept | Reproduced. The index row said the PM fixed both of Pass 1's findings, but F1 closed only with Codex's test in `4734b32`. | The row credits the PM's fix and Codex's test, and names the re-read and Pass 2.5 next. The PR body's Review log does the same. |

### Rulings from Beni

The first ruling recorded for this PR. Cite it outside this record as R62.1.

1. **"No"**, to Pass 2's stop question, "Does the tracked Pass 1.5 probe table satisfy that requirement for closing F1? Yes / No", where the requirement is `AGENTS.md`'s rule that a High in tracked files closes only with a fix commit carrying a test that fails without it. Beni brought the question to the PM's session at 08:14:15 EST, the PM drafted the answer at 08:15:32 EST, and Beni pasted it into Codex's session, which made it his word. It asked Pass 2 to add that test as one Codex commit, shown failing against `6c34b76`'s guard and passing at its own commit, and to say that Pass 2.5 still owes its cold read.

### Authorship record, extended

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `4734b32` test(tooling): the guard's regression test | Codex | Claude, Pass 2.5 |
| The commit that adds this section, with F3 to F6's fixes | Claude | Codex, Pass 2's re-read |

### Process notes

- **The PM missed the closing rule.** The Pass 1.5 brief offered a probe table for F1, which nothing runs, so F1 could not close on it under `AGENTS.md`. The brief should have asked Pass 2 for the test. Ruling 1 did that after the fact.
- **A sub-agent.** Pass 2 ran in a fresh Codex sub-agent on GPT-6.2 Sol Extra High. Its record gives model and effort observed `null`, "not reported", and mode observed `workspace-write`, as requested.
- **Paths.** Pass 2 names every path it opened outside its clone: the owner's private list, its own temporary folders and their guarded data folders, and the installed Node runners. All are within its prompt.
- **Length.** Pass 2's comment is 13,914 characters, with its seat record last.

### Carried, not fixed here

- **`set -a`.** In a shell with `allexport` on, every assignment exports, so the new path is in the environment before the checks run. The guard still stops on a failed check. The seats' shells do not set it. The re-read's F7, below, puts this in step 3's wording.
- **Linux, and the Claude Code and Cursor shell wrappers.** Still unverified, as Pass 2 says.

### What Pass 2's re-read does

Codex, on GPT-6.2 Sol Extra High, in a fresh clone:

1. Give the PM's commit its cold read (`git diff 4734b32 HEAD`). Does it fix F3 to F6 and change nothing else?
2. Say with a command whether each of F3 to F6 closes at the head. Confirm that F1 and F2 stand as Pass 2 left them.
3. Add F3's and F4's cases to `review-data-dir-guard.test.mjs` in one Codex commit, shown failing against `4734b32`'s guard and passing at the head. Pass 2.5 gives that commit its cold read with `4734b32`.
4. Read this addendum's account of Pass 2, and the PM's body edit against GitHub's edit history.

Pass M stays N/A, and demo mode stays N/A under idea 50.

### Sealed appendix for Pass 2's re-read

Pass 2's findings and the PM's fixes are suspicions to re-derive, not conclusions.

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | In bash and zsh, F3's newline-named entry and a space-named entry each make the guard exit 1 before the next command; at `4734b32` the newline case reaches it | F3's setup from Pass 2's record, with the guard read by `sed -n 21p .claude/skills/keel-pr-review/SKILL.md \| sed -e 's/^   .//' -e 's/.$//'` at each ref |
| 2 | With `KEEL_DATA_DIR=synthetic` exported first, Pass 2's `ls` stub leaves no marker at the head in either shell, and leaves one at `4734b32` | F4's setup from Pass 2's record |
| 3 | A read-only `KEEL_DATA_DIR` makes the guard exit 1 in both shells | `bash -c 'readonly KEEL_DATA_DIR=/x; <guard>; echo reached'`, and the same in `zsh` |
| 4 | Codex's regression test passes all twelve cases at the head on both pinned Nodes | `pnpm test:tooling -- review-data-dir-guard.test.mjs` |
| 5 | Only this section names `resolveDataDir`, in F5's row and this claim | `git grep -n resolveDataDir` |

## After Pass 2's re-read

Written by the PM on 2026-11-28 (America/New_York), after Codex's re-read of Pass 2 ([issuecomment-7242984735](https://github.com/BeniCheni/keel/pull/62#issuecomment-7242984735), posted at 12:23:52 EST), which read `502a9cc05e6f9ec989efa867ff54951e58a84792` and added `13e8d4aba77297c9dca2b64c935a98e472d8d909`. Where this section differs from the text above, it wins.

The re-read's verdict is "mergeable after fixes". It found F1 to F6 fixed at its head. Its commit `13e8d4a` adds F3's and F4's cases to Codex's regression test, which now runs eight cases in each shell; the re-read reports that each new case fails against `4734b32`'s guard and that six targeted mutations each fail two cases. It found one Medium, F7, and two Lows, F8 and F9. Its seat record validates against `schema/seat-record-1.1.json`, with nine finding ids, and GitHub lists no edit to the comment (`userContentEdits` gives a `totalCount` of 0). All six hosted checks passed at `13e8d4a`.

The PM reproduced F7 to F9 with the re-read's own commands and accepts all three. They are fixed in one Claude commit, the one that adds this section (`git log -1 --format='%h %an' -- docs/reviews/pr-62-pass-1.5.md`), and in the PR body. All three sit in the PM's own text: F7 in step 3's explanation at `502a9cc`, F8 and F9 in the body's claims table.

| # | Severity | PM disposition | Reason | Answer |
| --- | --- | --- | --- | --- |
| F7 | Medium | accept | Reproduced. With `set -a` on before the guard, the F4 probe's `ls` stub finds the new absolute path in its environment, in bash and zsh, though step 3 says the path stays unexported until every check passes. This brief carried it; the skill did not say it. | Step 3 now says to run it with `set -a` off, because under it every assignment exports, the new path included. Wording only; the guard is unchanged. |
| F8 | Low | accept | Reproduced. The body's sensitive-path command left out `tools/ios`, which `AGENTS.md` lists, and its dependency command checked only the root `package.json`, not the three workspace manifests. With both added, the results are the same. | Body v5 adds `tools/ios` to the first command and `':(glob)**/package.json'` to the second. |
| F9 | Low | accept | Reproduced. The body said to run `<setup>; $G; echo reached` in a child shell. Read literally, as `bash -c '$G'`, the child expands `$G` but does not parse its operators: bash returns 1 and zsh 127. The PM's runs expanded it in the parent, as `bash -c "$G"`, which returns 0. | Body v5 gives the form: `bash -c "<setup>; $G; echo reached"`, and the same in `zsh`, so the parent shell puts the guard into the child's script. |

### Rulings from Beni

2. **"Yes"**, to the re-read's stop question, "Do you confirm the two R62.1 handoff times in After Pass 2? Yes / No". Beni brought it to the PM's session at 12:13:26 EST, the PM drafted the answer at 12:13:46 EST, citing this session's own message times for both of R62.1's, and Beni pasted it into Codex's session. Cite it outside this record as R62.2.

### Authorship record, extended

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `13e8d4a` test(tooling): F3's and F4's cases | Codex | Claude, Pass 2.5 |
| The commit that adds this section, with F7's fix | Claude | Codex, Pass 2's second re-read |

The PM's body edits for F8 and F9 are also Claude's text after the re-read, and the second re-read reads them too.

### Process notes

- **The same chat, a new sub-agent.** The re-read ran in a fresh sub-agent in the chat that gave Pass 2. Its record's session id differs from Pass 2's. It reports model and effort observed `null`, "not reported".
- **The PM's brief cut the sensitive-path list short.** The PM read `AGENTS.md`'s list for body v4 from a line range that ended before `tools/ios/**`, the source of F8's first half.

### What Pass 2's second re-read does

Codex, on GPT-6.2 Sol Extra High, in a fresh clone:

1. Give the PM's commit its cold read (`git diff 13e8d4a HEAD`). Does it fix F7 and change nothing else?
2. Say with a command whether F7 closes at the head, and whether body v5 closes F8 and F9, read against GitHub's edit history. Confirm that F1 to F6 stand as the re-read left them.
3. Commit nothing unless a finding needs a test: F7's fix is wording, and the guard is unchanged (`git diff -U0 13e8d4a HEAD -- .claude` shows one hunk, at line 22).

Pass M stays N/A, and demo mode stays N/A under idea 50.

### Sealed appendix for Pass 2's second re-read

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | The guard on line 21 is the same at `13e8d4a` and at the head | `git diff -U0 13e8d4a HEAD -- .claude/skills/keel-pr-review/SKILL.md` shows one hunk, `@@ -22 +22 @@` |
| 2 | With `set -a` on, the F4 probe still finds the path early in both shells; step 3 now tells seats to run it with `set -a` off | F4's probe with `set -a` first; `grep -c 'set -a' .claude/skills/keel-pr-review/SKILL.md` prints `1` |
| 3 | Body v5's two commands give the same clean results | The body's sensitive-path and dependency rows |
| 4 | Codex's regression test passes all sixteen cases at the head on both pinned Nodes | `pnpm test:tooling -- review-data-dir-guard.test.mjs` |

## After Pass 2's second re-read

Written by the PM on 2026-11-28 (America/New_York), after Codex's second re-read of Pass 2 ([issuecomment-7243855776](https://github.com/BeniCheni/keel/pull/62#issuecomment-7243855776), posted at 13:31:32 EST) at `99c38701e8e2e5cadc985d17ce75d9188bf2d090`. Where this section differs from the text above, it wins.

The second re-read's verdict is "mergeable after fixes", with no commit. It found F1 to F9 fixed and one new Medium, F10. Its seat record validates against `schema/seat-record-1.1.json`, with ten finding ids, and GitHub lists no edit to the comment (`userContentEdits` gives a `totalCount` of 0). All six hosted checks passed at `99c3870`.

The PM reproduced F10 with the seat's own commands and accepts it. It is fixed in one Claude commit, the one that adds this section (`git log -1 --format='%h %an' -- docs/reviews/pr-62-pass-1.5.md`). It sits in wording the PM wrote at `502a9cc`, in the skill and in this brief's F3 row.

| # | Severity | PM disposition | Reason | Answer |
| --- | --- | --- | --- | --- |
| F10 | Medium | accept | Reproduced. For a folder holding only a file named by one space, `LC_ALL=C ls -Aq` prints bytes 32 and 10, a space and a newline, so the skill's "at least one visible character" was false. Command substitution keeps the space, `test -n` passes, and the guard exits 1 in bash and zsh, so the behavior was right and only the wording was wrong. | Step 3 now says that `ls -Aq` prints each non-printing character, a newline included, as `?`, so every entry leaves output that command substitution keeps. This brief's F3 row says the same. The guard on line 21 is unchanged, and `git grep -n -i 'visible character' -- ':!docs/reviews/pr-62-pass-1.5.md'` exits 1. Corrected for F11, below: without the pathspec the grep finds this brief's own lines. |

### Authorship record, extended

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| The commit that adds this section, with F10's fix | Claude | Codex, Pass 2's third re-read |

### Process notes

- **The same chat, a new sub-agent.** The second re-read ran in a fresh sub-agent in the chat that gave Pass 2 and the re-read. Its record gives the session id, model and effort as "not reported".
- **The PM's scratch folder was cleared again** between the push of `99c3870` and this section. Nothing pushed was lost. The PM re-cloned keel and rebuilt `tablecols.py` from `docs/reviews/pr-32-pass-2.5.md`, with a control that exits 1.

### What Pass 2's third re-read does

Codex, on GPT-6.2 Sol Extra High, in a fresh clone:

1. Give the PM's commit its cold read (`git diff 99c3870 HEAD`). Does it fix F10 and change nothing else?
2. Say with a command whether F10 closes at the head, and confirm that F1 to F9 stand as the second re-read left them.
3. Commit nothing: F10's fix is wording, and the guard is unchanged.

Pass M and mutations stay N/A, and demo mode stays N/A under idea 50.

### Sealed appendix for Pass 2's third re-read

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | The guard on line 21 is the same at `99c3870` and at the head | `git diff -U0 99c3870 HEAD -- .claude/skills/keel-pr-review/SKILL.md` shows one hunk, `@@ -22 +22 @@` |
| 2 | No file in the PR still claims a visible character | `git grep -n -i 'visible character'` exits 1. False as stated: see F11, below |
| 3 | A folder holding only a space-named file stops the guard in both shells | F10's setup from the second re-read's record, with the guard read from line 21 |
| 4 | Codex's regression test passes all sixteen cases at the head on both pinned Nodes | `pnpm test:tooling -- review-data-dir-guard.test.mjs` |

## After Pass 2.5

Written by the PM on 2026-11-28 (America/New_York), after Pass 2.5 ([issuecomment-7245352470](https://github.com/BeniCheni/keel/pull/62#issuecomment-7245352470), posted at 15:31:48 EST) at `9634b69bdc6a6a32c489d58e9a55fad9c955bedf`. Where this section differs from the text above, it wins.

Pass 2.5 ran in a fresh Claude Code session on `claude-fable-5-2` at effort `high`, which by its own report it read from its own transcript over 128 of 128 replies. *Corrected on 2026-11-28, after the fourth re-read's F16: this sentence had given the seat's count as the PM's fact.* Its verdict is "mergeable after fixes", with no commit, and its shadow gate says "would escalate", because the PR touches a sensitive path. It gave Codex's `4734b326e6de338d5576090d29adc5c5aec932a8` and `13e8d4aba77297c9dca2b64c935a98e472d8d909` their cold read: of eighteen mutants of the guard on line 21, fourteen die, two survive as equivalent and two survive as findings. It found F1 to F10 fixed, re-derived F11, and found F12 to F15. GitHub lists no edit to the comment (`created_at` equals `updated_at`), and its seat record validates against `schema/seat-record-1.1.json`.

The PM reproduced F12, F13 and F15 and accepts all five open findings. F11 is fixed in one Claude commit, the one that adds this section (`git log -1 --format='%h %an' -- docs/reviews/pr-62-pass-1.5.md`).

| # | Severity | PM disposition | Reason | Answer |
| --- | --- | --- | --- | --- |
| F11 | Medium | accept | Carried under R62.3. At `9634b69` the grep that line 182 and sealed claim 2 give exits 0 on those two lines of this brief. | Line 182 now gives the grep with the pathspec `':!docs/reviews/pr-62-pass-1.5.md'`, and it exits 1. Sealed claim 2 keeps its text, marked false, because a sealed appendix records what the PM claimed. |
| F12 | Medium | accept | Reproduced. With `ls -q` for `ls -Aq` on line 21 the guard test passes 16 of 16; with `mktemp` stubbed to print a folder holding only `.hidden`, that guard reaches the next command in bash and zsh, and the head's guard exits 1. Beni kept it Medium (R62.5). | Codex adds a dot-entry case in each shell (R62.4). |
| F13 | Medium | accept | Reproduced. With `"$TMPDIR"` for `"${TMPDIR:-/tmp}"` on line 21 the guard test passes 16 of 16, because every case sets `TMPDIR`. | Codex adds a case in each shell with `TMPDIR` unset (R62.4). |
| F14 | Low | accept | Not re-run by the PM: the helper's `timeout` reaches `spawnSync`, and nothing checks it. | Not in this round, which R62.4 limits to F12 and F13; carried to the ideas note at the merge line. |
| F15 | Low | accept | Reproduced from the log of job 141078835126 (Ubuntu, Node 24): the guard test file shows 16 tests with 8 skipped. | Body v8 says that the hosted Ubuntu cells skip the zsh cases, so Linux evidence is bash only. |

### Rulings from Beni

- **R62.3, "Carry it"**, 2026-11-28, asked at 14:12:45 EST and answered at 14:13:12 EST, to "Fix F11 now, or carry it into Pass 2.5?". This is its first tracked record.
- **R62.4, "Yes (Recommended)"**, 2026-11-28, answered by 16:38:35 EST, to whether F12 and F13 go back to Codex before the merge, with the PM's commit fixing F11, two new test cases, Codex's re-read of the PM's commit, and the same Pass 2.5 seat's re-run at the new head.
- **R62.5, "Yes (Recommended)"**, the same time, to whether Medium is the right severity for F12.
- **R62.6, "Leave (Recommended)"**, the same time, to leaving the Pass 2.5 comment as posted. Its seat record's `session.log` is a transcript path whose project folder name holds the local account name, which is the owner's public handle in lower case. The PM's prompt asked for that path; later Claude seat prompts ask for the session id only.

### Authorship record, extended

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| The commit that adds this section, with F11's fix | Claude | Codex, at the next round's re-read |
| Codex's commit with F12's and F13's cases | Codex | Pass 2.5's re-run, the same seat |

### Process notes

- **The guard off read-only commands.** By its own report, Pass 2.5 ran step 3's guard in every invocation that ran repository code, and left it off about ten read-only ones (`cat`, `sed`, `grep`, `gh`, `jq`). Its prompt said every shell invocation. No repository code ran in them, so this is a note, not a finding.
- **F14 and the ideas note.** F14 and the seat's four "deliberately not done" items (refusing to run under `set -a`, zsh on the Ubuntu cells, the fast-track wording in `AGENTS.md`, and a timeout signal from `run`) go to the ideas note at the merge line.

### What the next round does

Codex, on GPT-6.2 Sol Extra High, in a fresh clone:

1. Give the PM's commit its cold read (`git diff 9634b69 HEAD`). Does it fix F11 and change nothing else?
2. Add to `tools/acceptance/test/review-data-dir-guard.test.mjs` a case in each shell for a folder whose only entry is a dot entry (F12) and a case in each shell with `TMPDIR` unset (F13). Show that each new case fails against its mutant of line 21 and passes at the head, and that the other sixteen still pass.
3. Commit as Codex. That commit gets Pass 2.5's re-run.

Pass M stays N/A, and demo mode stays N/A under idea 50.

### Sealed appendix for the next round

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | The skill is unchanged since `9634b69` | `git diff --exit-code 9634b69 HEAD -- .claude` exits 0 |
| 2 | The commit touches only this brief and the index | `git diff --name-only 9634b69 HEAD` prints `docs/README.md` and `docs/reviews/pr-62-pass-1.5.md` |
| 3 | No file in the PR but this brief holds the retired wording | `git grep -n -i 'visible character' -- ':!docs/reviews/pr-62-pass-1.5.md'` exits 1 |
| 4 | Codex's regression test passes all sixteen cases at the PM's head on both pinned Nodes | `pnpm test:tooling -- review-data-dir-guard.test.mjs` |

## After Pass 2's fourth re-read, Pass 2.5's re-run and the merge

Written by the PM on 2026-11-28 (America/New_York), for the records PR of this PR's merge line. Where this section differs from the text above, it wins.

**Pass 2's fourth re-read** (Codex, [issuecomment-7246485978](https://github.com/BeniCheni/keel/pull/62#issuecomment-7246485978), posted at 17:05:14 EST) read `138afd1078302d222a343f932b1ea72d77ae336a`, gave it its cold read, and added `6070ea7bf0515d1a83532911a0ed536afdc969cc`, Codex's cases for F12 and F13. Its verdict was "mergeable after fixes": F11 to F13 and F15 fixed, F14 carried under R62.4, and two new Lows for the PM. Its model and effort were configured as GPT-6.2 Sol Extra High in a sub-agent and are not reported. Before editing, it stopped to ask who the two self-reported counts in "After Pass 2.5" belonged to; Beni's answer, from the PM, was that they are Pass 2.5's own statements in its comment, which became F16.

**Pass 2.5's re-run** (the same Claude session, [issuecomment-7246996011](https://github.com/BeniCheni/keel/pull/62#issuecomment-7246996011), posted at 17:48:25 EST) read `6070ea7`, gave it its cold read, and found it "mergeable after fixes", with no High open and one new Medium, F18. Its seat record reports `claude-fable-5-2` at effort `high` over 69 of 69 replies since the re-run prompt; that count is the seat's own report. Both Pass 2.5 executive briefs are in `docs/reviews/pr-62-pass-2.5.md`, with the merge's checks in its records note.

The PM reproduced F16, F17 and F18 and accepts all three.

| # | Severity | PM disposition | Reason | Answer |
| --- | --- | --- | --- | --- |
| F14 | Low | accept | Carried by R62.4. | To the ideas rows. |
| F16 | Low | accept | "After Pass 2.5" stated two of Pass 2.5's self-reported counts, the 128 of 128 replies and about ten unguarded read-only commands, as facts. | Carried by R62.7 to this commit. Both sentences now say they are the seat's report, under a dated correction note. |
| F17 | Low | accept | Body v8's test row said "a missing `TMPDIR`" for the case whose `TMPDIR` names a missing folder. | Fixed in body v9. |
| F18 | Medium | accept | Reproduced. With `${TMPDIR-/tmp}` for `${TMPDIR:-/tmp}` on line 21 the guard test passes 20 of 20; with `TMPDIR` set and empty, that guard asks `mktemp` for `/keel-data.XXXXXX` in bash and zsh, and the head's asks for `/tmp/keel-data.XXXXXX`. The mutant stops the setup rather than passing a wrong folder. | Carried by R62.8 to the ideas rows. |

### Rulings from Beni

- **R62.7, "Carry it (Recommended)"**, 2026-11-28, answered by 17:28:15 EST, to whether F16 is carried to the merge-line records PR, as R62.3 carried F11.
- **R62.8, "No (Recommended)"**, 2026-11-28, answered by 18:09:06 EST, to whether F18 goes back to Codex before the merge.

### Authorship record, extended

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `6070ea7`, F12's and F13's cases | Codex | Pass 2.5's re-run, the same seat |
| The records PR's commit, with F16's fix | Claude | Codex, the records cold read |

### To the ideas rows

F14, F18, and Pass 2.5's four "deliberately not done" items (refusing to run step 3 under `set -a`, zsh on the Ubuntu cells, the fast-track wording in `AGENTS.md`, and a timeout signal from `run`) go to the ideas rows in a PR of their own.
