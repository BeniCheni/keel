This is the comment that Pass 2.5 posted on the PR ([8102174217](https://github.com/BeniCheni/keel/pull/109#issuecomment-8102174217)), copied in the records PR because the brief as given in chat was not to hand. What follows is the comment's text.

# Executive brief: PR #109, Pass 2.5, 2026-12-26 America/New_York

**Shadow mode: the gate says "would escalate", because the PR touches sensitive paths and pins a new dependency. Beni merges.**

Verdict: **mergeable** at `04de10bb08fce7d6edb138d25f936eba1a1c9eec`. No High is open. In every case I tried, the shipped validator refused each record that it has to refuse. I would carry everything that is open.

- Seat: Claude Code, `claude-opus-5-6` at `xhigh`, read from the session itself; no fallback. This session holds no other seat on this PR and held none on #114.
- Fresh clone, with `KEEL_DATA_DIR` at an empty temporary folder in every shell that ran keel's code.
- Rules: `AGENTS.md` and the skill on `main` at `e46640c`. Three rounds were allowed (R109.9) and three were used. The third changed nothing outside its nine findings.
- Diff: 29 files, +6,726 and -40. Sensitive paths under `main`'s rules: `AGENTS.md` and both copies of the skill.

## Findings

### Against the spec

| # | Severity | Kind | Finding | Spec line | How verified | Smallest change |
| --- | --- | --- | --- | --- | --- | --- |
| 34 | Medium, carry | missing or partial | `.claude/skills/keel-pr-review/SKILL.md:97` and `:102`, and `executive-brief.md:85`: Pass 2.5 hands Beni a merge block that is ready to paste, and none of the three says that Pass 3's record comes first. Beni can merge before the PM posts it. | "After Beni rules and before he merges" (spec, Records, line 94) | A made-up PR merged with no Pass 3 record: the pinned `check` prints `NOTICE merged` and no `FAIL`. Only `status` still names Pass 3. | One sentence in both files: on a PR that posts the full set, the block starts by saying to paste it after Pass 3's record is up |
| 35 | Medium, carry | missing or partial | `SKILL.md:182` still asks for two Retro lines before the record "in every comment". Pass 0 and Pass 1.5 comments may hold nothing but the record. | "A short comment that carries only the record" (spec, Records, line 88) | `validate.mjs` accepts, with exit 0, a Pass 0 comment that has a sentence of the brief and two Retro lines above its record. | "In every comment but those of Passes 0 and 1.5" |

### Against the standards

| # | Severity | Finding | How verified | Smallest change |
| --- | --- | --- | --- | --- |
| 36 | Low, carry | `SKILL.md:117` and `:120`: no line says what Pass 1.7 or Pass 3 writes in `verdict`, a field that the schema requires. | `grep -n verdict` over the skill, its templates, `AGENTS.md` and the spec finds words for Passes 0 and 1.5 and for reviews only. Any text is accepted. | Fixed words for both, such as `rework recorded` and `ruled` |

### Open by Beni's rulings, reproduced at this head

F7 goes to a PR of its own for the 5.6 models. The nine below go to one issue (R109.16), and I found nothing that the ruling did not weigh. The Pass 1.5 brief states six of them as I measured them. **F23, F27 and F28 need the change named here before the issue is written.**

| # | Severity | What I measured |
| --- | --- | --- |
| 22 | Medium by ruling | As the brief says. The same gap shows where a record's two SHAs are one: 0 of 976 lines differ |
| 23 | Medium | **Wider than the brief.** On Pass 1.7 alone, the observed model, the requested effort and the requested model survive too, each 0 of 976. The issue needs a case for each of the four fields |
| 26 | Medium | As the brief says |
| 27 | Medium by ruling | **The brief is wrong on one form and lacks four.** A tab inside a plain `..` is caught. These pass: a tab inside a coded dot, a line break before `..`, a tab in or right after the repository's name, and a closing bracket right after the ref |
| 28 | Medium by ruling | **Narrower than the brief.** Only an `ok` line after the refusals passes. One before them is caught |
| 29, 30 | Medium | As the brief says |
| 32, 33 | Medium | As the brief says |

F1 to F6, F8 to F21, F24, F25 and F31 are closed at this head. For each that was High (F1, F2, F6, F10, F11, F13, F17, F18, F19) I saw a committed test or replay line fail without its fix. The record names each one.

## As run

Everything ran at this head unless the line says otherwise, on Git 2.54.0 and pnpm 10.28.2.

- Both installs with `--frozen-lockfile`, on Node 24.22.2: exit 0.
- `pnpm verify`, alone, on Node 24.22.2 and 26.13.0: exit 0, `verify ok`, with 615, 667, 139 and 647 tests passed on each.
- `node tools/elenchus/replay.mjs`, on both: exit 0, 1,099 `ok`, 0 `DIFF`. Under keel's network guard, on Node 24.22.2: exit 0, the same 1,099 and the same last line.
- `node tools/elenchus/replay.mjs --mutants`, on both: exit 0, 623 `killed`, 0 `SURVIVED`, 0 `THREW`, 4 `control`.
- `pnpm test:tooling -- elenchus-pin`, on both: 442 of 442.
- AC1 to AC10, each by its own command: pass. AC7 prints 22 lines and no `NOTICE config`.
- `git merge-tree --write-tree origin/main HEAD`: exit 0, tree `35250158ee6dae31d272603249e1ea1deb3dff3b`. `pnpm verify` on that tree, on Node 24.22.2: exit 0, the same four counts. CI has not run on it.
- My own 243 comments through `validate.mjs`, chosen before I read its tests: every record that had to be refused was refused. They leave out a commit, list one that is not owed, start or end at the wrong commit, or name the wrong vendor's model, among others.
- 14 made-up reviews through the pinned `check` and `status`, read at 18 points (one round, two rounds, a round with no commit, a redesign before and after Pass 2, on each vendor's build): no `FAIL`.
- 8 take-outs of the pin test's own rules, 442 tests each: every one fails, and the control passes.
- `git log --format='%h %an <%ae>' origin/main..HEAD`: 38 commits, all by Claude, each listed once as read cold in one of Codex's four comments.
- `node tools/tripwire/cli.mjs`: exit 0 over the files and commit messages, and over the PR body, its comments and this comment. The owner's private-list check: 0 matching lines in each of 11 sources (the diff, commit messages, body and its 12 versions, comments, reviews, both briefs, this comment and the squash message).
- CI at this head: `verify` 160663554399, both Ubuntu cells and `macos` succeeded.
- N/A: Pass M and the UI matrix (`git diff --name-only origin/main...HEAD -- packages fixtures schemas tools/reference apps` prints nothing) and demo mode (`grep -c -i demo README.md` prints 0).
- The PR body: 63,942 characters. The claims that I tested hold, but for the lines that `main`'s move and the last re-read made old.

Not verified: the four items in the record's `not_verified`.

## Retro

- Caught: reading the merged rules as the next seat would found two older lines left beside new ones that they contradict (F34, F35). (*standard*)
- Missed or wasted: the Mac restarted partway and emptied the temporary folder with the first logs, so part of the evidence was run twice. Receipts belong in a folder that a restart keeps. (*standard*)

## Seat record

```json
{
 "seat_record": 1,
 "pr": 109,
 "pass": "2.5",
 "runtime": "Claude Code",
 "model": {
  "requested": "claude-opus-5-6",
  "observed": "claude-opus-5-6",
  "source": "session"
 },
 "effort": {
  "requested": "xhigh",
  "observed": "xhigh",
  "source": "session"
 },
 "route": {
  "recommended_by": "AGENTS.md",
  "confirmed_by": null
 },
 "posted_by": "BeniCheni",
 "input_sha": "04de10bb08fce7d6edb138d25f936eba1a1c9eec",
 "output_sha": "04de10bb08fce7d6edb138d25f936eba1a1c9eec",
 "commits": [],
 "findings": [
  {
   "id": "F1",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 110,
   "evidence": "Fixed. At the head --mutants kills 'git: a grafts file is read' (1 of 589 lines differs: the record that a grafts file hides a commit from)."
  },
  {
   "id": "F2",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 177,
   "evidence": "Fixed. --mutants kills 'git: a clone with no origin/main is asked for the name all the same' (1 of 579), 'a symbolic origin/main is taken as it is' (1 of 585) and 'a ref under origin/main is taken for it' (1 of 584)."
  },
  {
   "id": "F3",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 110,
   "evidence": "Fixed. --mutants kills 'git: a commit the clone lacks is fetched' (1 of 597)."
  },
  {
   "id": "F4",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 430,
   "evidence": "Fixed. --mutants kills the dropped condition earlier-records (1 of 376)."
  },
  {
   "id": "F5",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 313,
   "evidence": "Fixed. --mutants kills the dropped condition next-route (28 of 431)."
  },
  {
   "id": "F6",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/acceptance/test/elenchus-pin.test.mjs",
   "start_line": 96,
   "evidence": "Fixed. Pin test with the lockfile's resolution not compared: 12 of 442 fail. With the owner's name read in one case only: 10 fail. With commits of 4 to 6 digits unread: 10 fail."
  },
  {
   "id": "F7",
   "severity": "should-fix",
   "status": "open",
   "path": ".elenchus.json",
   "start_line": 15,
   "evidence": "Open by Beni's ruling of 2026-12-22, for a PR of its own. At the head validate() refuses a Pass 0 record that names claude-opus-5-6 or claude-sonnet-5-6, for model."
  },
  {
   "id": "F8",
   "severity": "should-fix",
   "status": "fixed",
   "path": ".claude/skills/keel-pr-review/SKILL.md",
   "start_line": 89,
   "evidence": "Fixed. AGENTS.md, Seat conduct, and SKILL.md, section 7 step 2, allow one review comment and then only the corrections and re-reads that Records names."
  },
  {
   "id": "F9",
   "severity": "should-fix",
   "status": "fixed",
   "path": ".agents/skills/keel-pr-review/SKILL.md",
   "start_line": 11,
   "evidence": "Fixed. The .agents pointer names the spec PR that Beni gives a shorter review, both where it routes Pass 2 and where it speaks of the read-back."
  },
  {
   "id": "F10",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/elenchus/replay-validator.mjs",
   "start_line": 270,
   "evidence": "Fixed. --mutants kills 'effort: the observed effort is not checked' (26 of 431), and the same on each pass alone."
  },
  {
   "id": "F11",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/elenchus/replay-validator.mjs",
   "start_line": 311,
   "evidence": "Fixed. --mutants kills 'brief-fields: session is let through' (10 of 431)."
  },
  {
   "id": "F12",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/replay-validator.mjs",
   "start_line": 299,
   "evidence": "Fixed. --mutants kills 'finding-ids: one digit at most' (11 of 431)."
  },
  {
   "id": "F13",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/acceptance/test/elenchus-pin.test.mjs",
   "start_line": 696,
   "evidence": "Fixed. Pin test with a commit of 39 digits let in: 1 of 442 fails. With 41 digits let in: 1 fails."
  },
  {
   "id": "F14",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/replay.mjs",
   "start_line": 76,
   "evidence": "Fixed. --mutants kills 'accept a second record author' (2 of 112) and 'swap the two vendors' commit authors' (95 of 112)."
  },
  {
   "id": "F15",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/replay-isolation.mjs",
   "start_line": 80,
   "evidence": "Fixed, and Medium by Beni's ruling of 2026-12-23. The control after every mutant, with the last run's cases spoiled, differs in 0 of 1088 lines."
  },
  {
   "id": "F16",
   "severity": "note",
   "status": "fixed",
   "path": "PR body",
   "start_line": 207,
   "evidence": "Fixed in the PR body, which says that five of the 45 packages stay. The count of 45 was not re-run here."
  },
  {
   "id": "F17",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 146,
   "evidence": "Fixed. --mutants kills 'git: the caller's environment reaches Git whole' (1 of 603) and 'git: the repository is not named' (1 of 633)."
  },
  {
   "id": "F18",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/acceptance/test/elenchus-pin.test.mjs",
   "start_line": 161,
   "evidence": "Fixed. Pin test with the lockfile importer's version not compared: 7 of 442 fail. With the five packages' versions not compared: 14 fail."
  },
  {
   "id": "F19",
   "severity": "blocking",
   "status": "fixed",
   "path": "tools/acceptance/test/elenchus-pin.test.mjs",
   "start_line": 32,
   "evidence": "Fixed. Pin test with a stated commit of letters only unread: 7 of 442 fail."
  },
  {
   "id": "F20",
   "severity": "should-fix",
   "status": "fixed",
   "path": "GLOSSARY.md",
   "start_line": 233,
   "evidence": "Fixed. GLOSSARY.md, Seat record, names the spec PR that Beni gives a shorter review."
  },
  {
   "id": "F21",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/replay-required.mjs",
   "start_line": 391,
   "evidence": "Fixed. --mutants kills the take-outs of a stop and of one stop judged twice, and the plain replay holds each of the 7 stops to its record and rule."
  },
  {
   "id": "F22",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 499,
   "evidence": "Open, Medium by Beni's ruling of 2026-12-26. Skipping the check for a commit that is not owed, where the record owes none, lists one, or has the same SHA twice: 0 of 976 lines differ each. Taken out everywhere: 46 differ. On a same-SHA record that lists main's own commit the shipped validator refuses chain-commits on both builds, and the changed one accepts."
  },
  {
   "id": "F23",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/validator.mjs",
   "start_line": 268,
   "evidence": "Open. On Pass 1.7 alone, looking up the observed effort among both vendors' values: 0 of 976 lines differ. The observed model, the requested effort and the requested model do the same, each 0 of 976, so the case that the brief proposes holds one field of four. The observed effort on every pass: 8 differ. The shipped validator refuses all four records."
  },
  {
   "id": "F24",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/replay-command.mjs",
   "start_line": 109,
   "evidence": "Fixed. --mutants kills 'git: the folder the command is run from is asked, not the clone the script sits in' (1 of 977, the one kill that rests on the command)."
  },
  {
   "id": "F25",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/replay-isolation.mjs",
   "start_line": 53,
   "evidence": "Fixed. The isolation line names no object held by two builds, and the last control differs in 0 of 1088 lines after the spoiling."
  },
  {
   "id": "F26",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/replay-required.mjs",
   "start_line": 213,
   "evidence": "Open. With only the posted comment's text of case 31b changed to another model, the list, the case and the read-back stay ok. All 592 posted records equal the held ones today."
  },
  {
   "id": "F27",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/acceptance/test/elenchus-pin.test.mjs",
   "start_line": 131,
   "evidence": "Open, Medium by Beni's ruling of 2026-12-26. The brief says that a tab inside a .. part passes. It does not where the dots are plain: .<tab>. and %2e<tab>%2e are caught, as is a line break inside. These pass in the README, the glossary and the skill: a tab or a line break before the .. part, a tab inside a coded dot (%2<tab>e%2e), a tab right after the ref, a tab in or after the repository's name, and a comma, a quote or a closing bracket right after the ref. No file holds one."
  },
  {
   "id": "F28",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/replay-command.mjs",
   "start_line": 139,
   "evidence": "Open, Medium by Beni's ruling of 2026-12-26. An ok line printed after the refusals, with exit 1, differs in no line. One printed before them is caught, so the fix has to read the whole output and not its first line."
  },
  {
   "id": "F29",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/replay-command.mjs",
   "start_line": 138,
   "evidence": "Open. A command that prints its first refusal and then throws is credited with a kill where the comment is refused for two reasons. One that throws at once is marked as a run that died. One of the 623 killed lines rests on the command, and it is a true one."
  },
  {
   "id": "F30",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/replay-isolation.mjs",
   "start_line": 18,
   "evidence": "Open. A frozen instance of a class that extends Array, with a private field that still changes, is not named between two builds or within one. Of 6,648 lists in one build none is of such a class."
  },
  {
   "id": "F31",
   "severity": "should-fix",
   "status": "fixed",
   "path": "tools/elenchus/README.md",
   "start_line": 44,
   "evidence": "Fixed. README.md:42 to 52 names the four things that the check trusts, and limits its sentence to names that start with GIT_."
  },
  {
   "id": "F32",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/acceptance/test/elenchus-pin.test.mjs",
   "start_line": 135,
   "evidence": "Open. A link at the pinned commit with a comma and then /../ in its query or fragment is reported as a problem in all three files. Without the comma it passes. No file holds one."
  },
  {
   "id": "F33",
   "severity": "should-fix",
   "status": "open",
   "path": "tools/elenchus/README.md",
   "start_line": 49,
   "evidence": "Open. Git reads the system-wide file with GIT_CONFIG_NOSYSTEM unset, 0, false, no, off or empty, and not with 1, 2, true or yes. README.md:49 and validator.mjs:25 say 'unless it is set'."
  },
  {
   "id": "F34",
   "severity": "should-fix",
   "status": "open",
   "path": ".claude/skills/keel-pr-review/SKILL.md",
   "start_line": 102,
   "evidence": "Against the spec, missing or partial. SKILL.md:120 puts Pass 3's record after Beni rules and before he merges. SKILL.md:97 and :102 and executive-brief.md:85, which tell Pass 2.5 to hand Beni a block that is ready to paste, do not name that record. On a made-up PR merged with no Pass 3 record, the pinned check prints NOTICE merged and no FAIL, and only status names Pass 3."
  },
  {
   "id": "F35",
   "severity": "should-fix",
   "status": "open",
   "path": ".claude/skills/keel-pr-review/SKILL.md",
   "start_line": 182,
   "evidence": "Against the spec, missing or partial. Section 10 asks for two Retro lines before the record in every comment. SKILL.md:114 says that Pass 0's and Pass 1.5's comments carry only the record. validate.mjs accepts, with exit 0, a Pass 0 comment with a sentence of the brief and two Retro lines above its record."
  },
  {
   "id": "F36",
   "severity": "note",
   "status": "open",
   "path": ".claude/skills/keel-pr-review/SKILL.md",
   "start_line": 117,
   "evidence": "Against the standards. The schema requires verdict. The rules give its words for Passes 0 and 1.5, and pr-comment.md for a review. No line says what Pass 1.7 or Pass 3 writes there. validate.mjs and check accept any text."
  }
 ],
 "coverage": {
  "total": 29,
  "reviewed": 29,
  "skipped": []
 },
 "not_verified": [
  "The build in an empty pnpm store and its count of 45 packages (F16): this machine's store may have held elenchus before the install here.",
  "The builder's own probes and take-outs listed in the PR body, its runs at earlier commits, and its run times.",
  "Git older than 2.54.0.",
  "That Codex's sessions were separate from one another, and the model and effort they ran on: their comments state the first and report the second as not reported."
 ],
 "verdict": "mergeable"
}
```
