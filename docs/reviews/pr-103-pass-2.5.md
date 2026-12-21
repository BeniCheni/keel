# Executive brief: PR #103, Pass 2.5, 2026-12-20 America/New_York

Every number below comes from a command run in this session at head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`, unless it names another commit or is labelled as a claim.

## Decision

Shadow mode: the gate says **would escalate**, because the PR touches sensitive paths (`AGENTS.md` and `.claude/skills/**`). Beni merges.

Verdict: **mergeable after fixes**. No High is open, and none was ever raised on this PR. Five findings are open. Beni has already carried three of them to issue #106. I found two more: F22 (Medium) and F23 (Low). Both rounds are used, so my advice is to merge this head as it is and add F22 and F23 to #106. F22 should be fixed before the next PR relies on a list of values.

## What ships

- No seat cancels a CI job. Only the PM may re-run one, and only on Beni's word.
- Each boundary needs its killed mutant in each of the five evaluation states (live, called, final-fixed, matured, unknown), wherever that state can hold the boundary.
- A PR body can list what a test covers and what it leaves out. A mutant that survives only in a declared gap can then be Medium instead of High, under the conditions and exceptions in `AGENTS.md`, Listed values.
- S05's spec now says what PR #83 merged: the eleven files outside its Scope, each with its ruling, and checks that can be run again.
- Nothing in the product changes. Two gaps stay open and are not hidden: the engine's tests miss 60.00% and 94.99% in a matured note (#104), and the wording gaps in #106.

## The change, drawn

```
AGENTS.md                                   three rules
  Seats           no seat cancels CI; only the PM re-runs, on Beni's word    :49
  Engineering     each boundary x each of five states it can hold            :91
  Severity        a surviving mutant on a boundary is High ...               :134
                  ... except as Listed values limits it                      :138-146
                       list in the body?  no -> the table rates it
                       each way the mutant survives, first line that fits:
                         base suite kills it / said to be crossed / missed and not named -> the table
                         at a required boundary -> High, with two exceptions
                         anywhere else, in a declared gap -> Medium
                       later edits of the list                                :146  <- F22
.claude/skills/keel-pr-review/  SKILL.md, pr-comment.md   point to the same rules
docs/specs/s05-alert-evaluator.md    Status, Scope, AC8, AC11: as merged in #83
CHANGELOG.md  one entry        docs/v0.1.0-ideas.md  idea 108
6 files, +29 -10
```

## Merge danger

- **Door:** two-way. A revert undoes the text. It touches no schema, golden fixture, tag or dependency. One thing a revert cannot undo is a rating already given on another PR while the text was in force.
- **Blast radius:** later reviews, not users. The worst case is F22: a builder adds a left-out line after Pass 1, a survivor at a boundary is rated Medium at Pass 2, and it merges as a carried finding when Beni's rulings would have made it a High. The survivor would still be in the review, and Beni still merges every PR.

## What the passes found

### Against the spec

- Pass 1: F1 (Medium, built wrong), an unlisted state could count as the extra condition. F2 (Medium, partial), an unrequired boundary fell under the required-boundary line. F3 (Medium, partial), a list short of a required value was not denied the limit. F4 (Medium, partial), AC11 tested only the old squash. F5 (Low, built wrong), the CI ban also stopped a re-run on Beni's word.
- Pass 2: closed F1 to F5. Raised F12 (Medium, built wrong), a named but untested ticker had two ratings. F13 (Medium, partial), one way of surviving could lower the whole mutant. F14 (Medium, partial), an edit that adds and withdraws left no clear list. The re-read closed those three and raised F19 (Medium, scope creep), the first exception sets an unnamed field aside, and F20 (Medium, built wrong), an optional boundary on the list can raise a rating.
- Pass 2.5, re-checked with my own cases: F1 to F5 and F12 to F14 are closed.
  - **F19:** the text rates Codex's case Medium, as Beni ruled. Closed.
  - **F20:** reproduced. The same survivor is Medium with 90.00% off the list and High with it on. #106 states it rightly. Carried by Beni.
  - **F22, new, Medium, built wrong, open:** `AGENTS.md:146`. After Pass 1, "every later edit that keeps all the coverage it claimed" counts at once. A new left-out line keeps all of it, and it does not "widen" a line that was not there. So a builder can add "four or more listed values at once" after Codex's review, and a survivor there goes from High to Medium without Beni's word. The rule asked for his word until round 1 reworded it (`git show a144856:AGENTS.md | sed -n 144p`), and so does his PR #93 ruling as recorded (`docs/reviews/pr-93-pass-1.5.md:54`: "Adding a line to it later, to cover a finding, needs Beni's word"). Naming a field for the first time after Pass 1, as "tickers: only one tested", does the same. Smallest change: "every later edit that only adds tested values or crosses; a new line that only says what the test leaves out needs Beni's word". I would carry it, not hold the merge.

### Against the standards

- Pass 1: F6 (Medium), a line could be reworded after Pass 1 to cover a finding. F7 (Medium), AC8 gave `noteMetrics` a calendar. F8 and F9 (Medium), the body's replay of #100 and its account of the 70.00% edits. F10 (Medium), the changelog left out the base-suite exclusion. F11 (Low), a broken list in the body.
- Pass 2: closed F6 to F11. Raised F15 (Medium), no reading for a claim without states. F16 (Medium), a limited survivor had no level in the table. F17 (Medium), the changelog's summary. F18 (Medium), the body's six edits could not be repeated. The re-read closed F15, F16 and F18, kept F17 open, and raised F21 (Low), a way that fits none of the three lines.
- Pass 2.5, re-checked with my own cases: F6 to F11, F15, F16 and F18 are closed. F22 is the case that F6's new wording dropped.
  - **F17:** real, and #106 states it rightly, though it files it under the spec. Pass 2 put it under the standards, and so do I. Carried by Beni.
  - **F21:** real, and #106 is a little narrow. It gives one case, where the table says Medium. A claim with no evaluation state and a survivor at a listed optional boundary alone (90.00%) also fits no line, and there the table says High. #106's suggested text covers both. Carried by Beni.
  - **F23, new, Low, open:** `AGENTS.md:138`. A list must hold 95.00%, 94.99%, 60.00% and 59.99% even for a claim that reads no level, such as a schedule or a date. Such a claim can never use the limit. The error is on the strict side. Smallest change: "the four that Engineering names, where the claim reads a level". I would carry it.

### Contested

Nothing. F19 was, and Beni ruled on it. F22 is new, and no other vendor has read it.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `CI=true pnpm install --frozen-lockfile` on Node 24.22.2 and 26.13.0 | exit 0 on both |
| Verify | `pnpm verify` on both, outside the app's command sandbox | exit 0, 12 of 12 steps on both. Core 615, plugin-mln 667, store 139, tooling 191. `git status` clean and `KEEL_DATA_DIR` empty after each |
| Hosted CI | `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` | 6 of 6 succeeded on each of the eleven commits, on the first attempt |
| Determinism | the pipeline from `executive-brief.md` | exit 0, no change |
| Zero network | `verify:network` inside `pnpm verify` | ok |
| The body's six edits of `alerts.ts` | each as printed, in a scratch copy | 4, 2, 4, 7, 0 and 7 of 667 fail, the body's counts |
| #104's fault, my own version | one cent less inside `evaluated()` | matured: 60.00% and 94.99% fail 0 tests, 59.99% fails 2, 95.00% fails 3. Final-fixed: 1, 3, 1, 3 |
| AC8's counts at `f20756b` | JSON test report, my own call counter and my own closed form | 443 and 12 tests, 414 under AC8. 2,272,680, 8,200, 118,800 and 60,516 views. 15,727 twos and 725,162 threes |
| AC11, both forms | the row's commands | nothing printed at the head or on the replay of #83. On S04's squash `16593a5` they print 54 files and 2 files |
| #83's files | `git diff --name-status e426800^ e426800` | 25: 14 in Scope, 11 named by the amendment |
| Listed values | 35 cases of my own, 31 written before I opened the body or the briefs | one severity each; all but F20's and F22's get the one Beni's rulings give |
| Mutations | the skill's mutation step | N/A, docs only |
| Pass M | | N/A, no engine change |
| UI matrix | | N/A, no UI |
| Privacy | the tripwire's own functions over 32 sources | 0 hits in every class; the planted control was counted |
| Owner's private list | the script of `pr-46-pass-2.5.md`, adapted | control ok, 0 matching lines in each of 11 sources, exit 0 |

Not re-run, and why:

- Local `verify` at the ten earlier commits. I read their hosted CI instead.
- Idea 108 at `675ef32` itself. I ran it at the head, where no code differs: 11 of 12 steps pass inside the sandbox, with 1 of 191 tooling tests failing.
- Demo mode: the README has no demo step yet.
- Not checkable by me: the builder's and Codex's models and efforts, the pre-read, and Beni's rulings of 2026-12-20 beyond the briefs and the PR body.

A deviation: setup step 3's guard was missing from my first shells and from some later ones that only read files or ran `gh`. None of them ran project code. I also listed the file names in the builder's notes folder once, before I had read that it was off limits. I opened none of the files.

## Estimates and model output

None. The PR adds no modelled figure.

## Risks and accepted costs

- **The rule is long.** A reviewer must apply about 660 words to rate one mutant. I could apply it without help, but two of its gaps (F20, F22) appeared only when I rated the same mutant under two lists.
- **A boundary survivor can now be Medium.** Beni accepted that for declared gaps, where the suite kills the plain fault at that boundary in the same state.
- **The engine's own gap stays.** One cent less at 60.00% or 94.99% in a matured note fails no test on `main`. #104 holds it, and the new five-state line makes that a miss from now on.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Yes |
| Verdict mergeable, every High closed | Yes: "mergeable after fixes", and no High was raised |
| Nothing contested | Yes |
| `verify` green at tip; every number re-run | Yes, 6 of 6 and both Nodes; what I did not re-run is listed above |
| No sensitive path, dependency or schema change | **No**: `AGENTS.md` and `.claude/skills/**` |
| Every commit cold-read by a non-author vendor | Yes: eleven Claude commits, all read by Codex (six at Pass 1, three at Pass 2, two at the re-read) |
| Gate verdict | would escalate |
| Beni's decision (filled after) | Answered the three questions below at about 22:30 EST on 2026-12-20, then merged at 22:39:57 EST as `965446b9cf420a00f4b8b8389abb30c1c56931b0` (`pr-103-pass-1.5.md`, Pass 3 and Merged) |

## Questions for Beni

1. **F22.** Once Codex's first review is posted, does a new line that only says what a test leaves out need your word? (Yes or No. I recommend Yes: #93's record already said so, and the reason on your card for carrying F20, "It can't hide a fault", does not hold here.)
2. **The merge.** Merge #103 as it is, with F22 and F23 added to #106? (Yes or No. I recommend Yes. No means a third round.)
3. **Your rulings.** #103's body quotes nine rulings of yours from 20 December, passed on by the PM, and the PM's brief has two more, on F19 and F20. They have no other source. Are they right as quoted? (Yes or No.)

### Beni's answers

About 22:30 EST on 2026-12-20, on the PM's cards (quoted in `pr-103-pass-1.5.md`, rulings 9 to 11): 1. **"Yes, my word (Recommended)"**. 2. **"Merge, carry all (Recommended)"**. 3. **"Yes, confirmed (Recommended)"**.

## Handoff block

Run it in your keel checkout on `main`. Stop if any line does not print what is expected.

```bash
gh pr ready 103 --repo BeniCheni/keel
gh pr merge 103 --repo BeniCheni/keel --squash --match-head-commit 7d43f3a57ad2cad1a1b39226ad9108732ba27aea --subject "docs(agents): CI re-runs, boundaries in five states, listed values; S05's spec as merged (#103)" --body-file - <<'MSG'
AGENTS.md gains three rules Beni had ruled that no tracked file held. No seat cancels a CI job, and only the PM may re-run one, on Beni's word. Each boundary has its killed mutant in each evaluation state (live, called, final-fixed, matured and unknown), wherever that state can hold the boundary. And Severity gains "Listed values": where a PR body lists what a claim's test covers, field by field, and names the kinds of combination it leaves out, some surviving mutants are Medium instead of High. At a required boundary a survivor stays High, with two exceptions. The section holds the conditions, the boundaries and states a list must hold, and the exceptions in full; this summary does not replace it. The review skill and its comment template follow the same rules.

S05's spec now records what PR #83 merged: the eleven files beyond its Scope and the rulings behind them, AC8's counts as of f20756b, and an AC11 check that works both for a build under review and for a replay. Idea 108 records why pnpm verify fails one tooling test inside Claude Code's command sandbox. No product code, test or fixture changes.

Review: eleven Claude-authored commits. Codex gave Pass 1, Pass 2 and the re-read of round 2. A fresh Claude session gave Pass 2.5 at 7d43f3a57ad2cad1a1b39226ad9108732ba27aea, with verify green on Node 24.22.2 and 26.13.0. No High was raised. Open at merge: F17, F20 and F21, which Beni carried to issue #106, and F22 and F23, new at Pass 2.5. AGENTS.md and .claude/skills/** are sensitive paths, so the shadow gate said would escalate and Beni merges.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG
git pull --ff-only
test "$(git rev-parse origin/main)" = "$(gh pr view 103 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" && echo "main is the squash"
test "$(git rev-parse 'origin/main^{tree}')" = db17b414a3682ddcaf601ef4946f29f9f030d850 && echo "tree is the reviewed tree"
git log -1 --format=%B origin/main | grep -c '^Co-authored-by: '
for n in 99 101 104 106; do gh issue view $n --repo BeniCheni/keel --json number,state --jq '"\(.number) \(.state)"'; done
pnpm install --frozen-lockfile
KEEL_DATA_DIR="$(mktemp -d)" pnpm verify
```

Expected: "main is the squash", "tree is the reviewed tree", `2`, four lines that end in `OPEN`, then a green install and `verify ok`. The third green check, demo mode, is N/A: the README has no demo step yet. If the hosted `verify` on `main` goes red because a macOS or `swift` job never got a runner, that is issue #99, not this change. If you answer Yes to question 2, the PM adds F22 and F23 to #106.

## After the brief

The handoff block above is Pass 2.5's. The squash message Beni ran is the PM's `squash-msg-103.txt`, which is that block's message with one change: its open-findings sentence names F17 and F20 to F23 and records the ruling on F22, where the block names F17, F20 and F21, and F22 and F23 as new. The PM compared it with `git log -1 --format=%b 965446b` and they match (`pr-103-pass-1.5.md`, Merged).

The brief's verification table says "35 cases of my own, 31 written before I opened the body or the briefs". The comment Pass 2.5 posted (7900550852) says it wrote 31 cases first and rated 33 in the end, two more for F22. The brief and the comment disagree by two, and the PM did not resolve which is right: the comment's 33 is the figure on GitHub.
