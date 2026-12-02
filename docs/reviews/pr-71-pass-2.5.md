# Executive brief: PR #71, Pass 2.5, 2026-12-01 America/New_York

*Copied by the PM from the Pass 2.5 comment, [7329926172](https://github.com/BeniCheni/keel/pull/71#issuecomment-7329926172), posted at 18:55:08 EST, without its seat record, which stays in the comment. Beni's answers to its questions are rulings 10 to 13 in `pr-71-pass-1.5.md`, "After Pass 2.5".*

Every number below comes from a command run in this session, at `b4211fad004238ba15a50f0ee889855f9845deac` against `origin/main` at `69bf6a0838c357011ca8f1de76bbb7c1a6e32ad8`. A number taken from a PR body or comment is labelled as that vendor's claim.

- Seat: Claude Code, a fresh session that is not the PM's, the builder's or the pre-read's, on Claude Opus 5.5 Extra High, the pin for Pass 2.5 after a Fable build (`AGENTS.md`, Seats). No fallback. The session's own metadata reports model `claude-opus-5-5` and effort `xhigh`. It first started at High; the PM stopped it before any work, set Extra High, and this seat started again from the brief.
- Fresh clone at the head; `KEEL_DATA_DIR` pointed at a new empty temp directory, held 0 entries after each run. Findings only: no commit, no push.
- Rules: the `AGENTS.md` and skill on `main`, as the Pass 0 brief says. This brief uses `executive-brief.md` on `main`; this PR's own templates take effect only once it merges.

## Decision

Shadow mode: the gate says "would escalate" because six sensitive paths change and F17 is contested between vendors (Beni ruled it, ruling 9); Beni merges. My verdict is "mergeable". No High was raised at any pass. F1 to F16 are closed at this head by my own commands. F17 (Medium) stays as ruled. My one new finding, F18, is a Low in `CHANGELOG.md`. Both rounds are spent, so F18 is a question for Beni.

## What ships

- A review comment sorts its findings into "Against the spec" and "Against the standards", spec first, neither ranked above the other. "The spec" is the lines a seat can quote: the slice spec, the build prompt and Beni's rulings, taken from their source or from a PM brief that quotes them word for word. The PM's own summary of scope is not one.
- One numbering runs through both groups and through the passes: a later pass keeps the numbers it carries and starts its own at the next unused one. The Pass 0 brief gains a "Requirement lines" bullet for prompt lines and rulings no tracked file holds.
- The executive brief gains "The change, drawn" and "Merge danger", which gives the door call and the blast radius. Schemas, golden fixtures and tags are one-way doors, and so is a disclosure of personal data. Pass 2.5's own findings get rows of their own.
- Each Retro lesson is marked *check* or *standard*. `AGENTS.md` points to `GLOSSARY.md`, whose elenchus term-link labels now match their entry headings' case. P25-1 and P25-2 from PR #65 are fixed.
- Still not claimed: no product capability, gate clause, schema, version or dependency changes. The new templates have not yet been used in a real review; the first PR after the merge is their first test.

## What the passes found

- **Pass 1** (Codex, GPT-6.2 Astra Extra High requested, at `da2452f`, "mergeable after fixes"): seven Mediums and two Lows, F1 to F9. F1, F2: the definition of "the spec" and the numbering sentence in `pr-comment.md:16`. F3: Merge danger left out disclosure. F4, F5: the brief's Pass 2.5 rows allowed corroboration only, and Pass M sat in the standards row. F6, F7: PR body claims 19 and judgement call 2. F8: "link labels" in `CHANGELOG.md:25`. F9: `pass-1.5-brief.md:27`. The PM accepted all nine as round 1.
- **Pass 2** (Codex, GPT-6.2 Sol High requested, at `8ac4627`, "mergeable after fixes"): accepted F1 to F9, found F2 to F9 closed and F1 partly closed, and raised F10 to F16, six Mediums and one Low: where a seat quotes a spec line from (F10), a Pass 0 slot for requirement lines (F11), an approved spec still in force on a spec PR (F12), how a later pass numbers (F13), and PR body claims 19, 16 and 20 (F14 to F16). Pass M: N/A. The PM accepted all seven as round 2, the last.
- **Pass 2's re-read** (Codex, at `b4211fa`, "mergeable after fixes"): F10 and F12 to F16 closed, F11 partly closed, its rest F17 (Medium), below under Contested.
- **Pass 2.5 corroboration:** I re-checked F1 to F16 at the head with my own commands, and each is closed. `pr-comment.md:16` holds each of the six sentences F1, F2, F10, F12 and F13 asked for once (`git grep -c -F '<sentence>' HEAD -- .claude/skills/keel-pr-review/pr-comment.md` prints `1` for each), and the old Pass 1.5 cross-reference is gone (exit 1). `executive-brief.md:19` holds the ruling 8 sentence; "plus the Pass 2.5 seat's own findings" occurs `2` times; "corroboration" occurs nowhere in `.claude` (exit 1); Pass M is at lines `24 51` only. `CHANGELOG.md:25` says "term-link labels", and the navigation link at `GLOSSARY.md:145` is untouched (`git diff -U0 origin/main...HEAD -- GLOSSARY.md | grep -c -F '[elenchus glossary]'` prints `0`). `pass-1.5-brief.md:27` gives the fixes to the builder. The body no longer says "No job ran and failed" or that no build prompt is tracked (`grep -c` prints `0` each); six tracked Pass 0 records have a build-prompt heading (`git grep -l -E '^## Build prompts?$' HEAD -- docs/reviews | wc -l` prints `6`). Claims 16, 19 and 20 reproduce as rewritten (table below). The body's last edit is 2026-12-01 16:52:55 EST (`userContentEdits`, 6 edits, `lastEditedAt` `2026-12-01T21:52:55Z`), before the re-read posted at 17:37:47 EST, so it is the body Codex read. Each of the Pass 0 brief's 14 sealed-appendix claims reproduces at the head, as Codex's Pass 1 found at `da2452f`: claim 1 has moved with the two rounds (now 8 paths, 6 of them sensitive), and claim 12 I ran at the head only.
- **Pass 2.5, new:**

| # | Severity | Finding | How verified | Smallest change |
| --- | --- | --- | --- | --- |
| F18 | Low | `CHANGELOG.md:25` was written at `da2452f`, and rounds 1 and 2 changed it only to say "term-link labels". It does not name the rules the rounds added: the Pass 0 template's "Requirement lines" bullet, which lines count as the spec and where a seat quotes them from, the numbering rule for carried findings, the brief's rows for Pass 2.5's own findings, and the ruling 8 sentence on disclosure. Each clause it has is true. | `git diff --name-only da2452f..HEAD` lists `pass-0-brief.md`, `pass-1.5-brief.md`, `pr-comment.md` and `executive-brief.md`. `sed -n 25p CHANGELOG.md \| grep -c -i -F '<term>'` prints `0` for each of "requirement", "quote", "next unused number", "one-way" and "disclosure", and `0` for "Pass 0". | Append one sentence to `CHANGELOG.md:25` naming those additions, in the docs PR that rewords `AGENTS.md:33` under ruling 9 (question 2). |

- **Contested: F17** (Medium, raised by Codex's re-read; ruled by Beni).
  - *Codex's position.* `AGENTS.md:33` on `main` says "The sealed appendix in the Pass 0 brief is their only channel" between the PM and Pass 1. At the head, the "Requirement lines" bullet is in Scope (`pass-0-brief.md:16`), above the sealed appendix at line 40 (`grep -n -E '^## Scope|^- Requirement lines:|^## Sealed appendix' .claude/skills/keel-pr-review/pass-0-brief.md` prints `13 16 40`). A seat that reads that sentence literally could miss the lines. Codex's smallest change: move the bullet into the appendix under its own label. Pass 2's F11 had named the appendix; the PM's round-2 handoff named Scope.
  - *The PM's position.* Every Pass 1 seat receives the whole Pass 0 brief, and Beni's rulings already sit outside its appendix: on this PR they are under "Rulings every seat carries", and Codex's Pass 1 quoted ruling 3 from there. `SKILL.md` section 8 calls what the appendix holds "suspicions to re-derive independently, never conclusions", so a ruling placed there would read as a claim to disprove. I add one line of evidence on this side: `SKILL.md` section 1, step 2 on `main` tells each seat to read `docs/reviews/pr-<N>-pass-0.md`, the whole brief.
  - *Ruling.* Ruling 9, "Contest, keep Scope (Recommended)", 2026-12-01 18:42:58 EST, as the PM's Pass 1.5 brief quotes it: F17 stays open as contested, the bullet stays in Scope, and the PM adds an ideas row to reword `AGENTS.md:33` as "the Pass 0 brief is their only channel" in a later docs PR. Until then the template and that sentence disagree in letter, and `SKILL.md:11` says `AGENTS.md` wins a disagreement. That is the cost ruling 9 accepts.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Head and base | `gh pr view 71 --json headRefOid,baseRefOid`; `git ls-remote` of `main` and `refs/pull/71/head`; `git merge-base origin/main HEAD`; `git merge-tree --write-tree origin/main HEAD` | Head `b4211fa`, base and merge base `69bf6a0`, `main` has not moved. The merge tree is written, exit 0 |
| Install | `pnpm install --frozen-lockfile` | Exit 0 on Node 24.15.0 (the floor) and 26.13.0, pnpm 10.28.2 |
| Verify | `pnpm verify` (the README quickstart) | Exit 0 on each Node, 12 of 12 `verify:* ok` steps; 581 tests in 50 files, 581 passed, 0 failed: core 178 in 16, plugin 212 in 12, tooling 191 in 22, from the `Test Files` and `Tests` lines of each log. The data folder held 0 entries after each run (`ls -Aq \| wc -l`) |
| Determinism | `pnpm fixtures:regen && sh -c 'keel_generated_trees="$(pnpm -s fixtures:trees)" && keel_generated_status="$(printf "%s\n" "$keel_generated_trees" \| while IFS= read -r keel_generated_tree; do git status --porcelain --untracked-files=all -- "$keel_generated_tree" \|\| exit; done)" && test -z "$keel_generated_status"'` | Exit 0 on Node 26.13.0, over the 2 trees `pnpm -s fixtures:trees` lists. `git status --porcelain --untracked-files=all \| wc -l` printed `0` after all runs |
| Zero network | `pnpm verify:network` | Exit 0 |
| Hosted checks | `gh pr checks 71 --repo BeniCheni/keel` | Six of six pass at the head: four cells, `swift` and `verify`, run 46749057645 |
| Every commit's CI | `gh run list --repo BeniCheni/keel --branch docs/review-shape --json databaseId,headSha,conclusion,attempt`; then `gh api repos/BeniCheni/keel/actions/runs/<id>/attempts/<a>/jobs` for each attempt | The final attempt at each of the seven commits is `success`, 6 of 6 jobs. Attempts in commit order: 3, 3, 1, 2, 2, 2, 2. In each of the 8 earlier attempts, across 6 of the 7 runs, one or two macOS jobs (once `swift`) were cancelled with 0 steps and the aggregate `verify` job failed at "Check needed jobs"; no other job failed. Each attempt lists 6 jobs. This is claim 19 as rewritten, and F6 and F14 as closed |
| Size | `git diff --shortstat origin/main...HEAD`; `git diff --numstat origin/main...HEAD` | 8 files, 67 insertions, 30 deletions. `AGENTS.md` +2/−1, `SKILL.md` +1/−1 (section 10 only, hunk at line 116), `pass-0-brief.md` +1/−0, `pass-1.5-brief.md` +1/−1, `pr-comment.md` +17/−5, `executive-brief.md` +25/−3, `CHANGELOG.md` +1/−0, `GLOSSARY.md` +19/−19 |
| Rounds | `git diff --numstat da2452f 8ac4627`; `git diff --numstat 8ac4627 b4211fa` | Round 1: 4 files, 8 lines each way. Round 2: `pass-0-brief.md` +1/−0, `pr-comment.md` +1/−1 |
| Commits | `git log --format='%an <%ae> / %cn <%ce>' origin/main..HEAD \| sort \| uniq -c` | `7 Claude <noreply@anthropic.com> / Claude <noreply@anthropic.com>` |
| Sensitive paths | `git diff --name-only origin/main...HEAD -- AGENTS.md CLAUDE.md .claude .agents packages schemas tools fixtures docs/providers .github apps \| wc -l` | `6`: `AGENTS.md` and five files under `.claude/skills/keel-pr-review/` |
| Rulings 5, 7 and P25-1, P25-2 | `git grep -c -F` on the ruled Docs bullet; `tail -n 1 AGENTS.md`; `git grep -c -F` on the sorting rule; the old and new Rounds clauses; `git grep -n -E 'post-fix SHA\|Fix \(commit SHA'` and `'\| Smallest change \|'` in `pr-comment.md`; `git grep -n -i -E 'post-fix\|\bFix\b \(\|findings table\|corroboration' HEAD -- . ':!docs/reviews' ':!CHANGELOG.md'` | Docs bullet `1`, and it is the file's last line. Sorting rule `1` in `SKILL.md` and `1` in `pr-comment.md`; `(*check* \| *standard*)` `2`. New Rounds clause `1`, old clause exit 1. Post-fix and Fix column exit 1; "Smallest change" `2`. No live file outside the records names a fix column, post-fix SHA or "corroboration" (exit 1) |
| Headings | `grep -n '^##'` on both templates | Comment: Findings 14, Against the spec 18, Against the standards 24, Pass 1 adjudicated 30. Brief: What ships 9, The change, drawn 13, Merge danger 17, What the passes found 22, Against the spec 26, Against the standards 32, Contested 38 |
| Glossary | the PR body's label probe against elenchus `GLOSSARY.md` at `fcf7e74`; `cmp` of both blobs lower-cased; `awk 'length > 100' \| wc -l`; `grep -o -F '][elenchus]' \| wc -l` | 42 entry headings. `origin/main`: 21 term links, 16 distinct labels, 21 not an exact heading, 0 not a heading in any case. Head: 21, 16, 0, 0. `cmp` exit 0; 0 long lines; 22 links to `[elenchus]`, the 22nd being the navigation link at line 145. The link definition pins `fcf7e74` |
| Changelog place | `git show HEAD:CHANGELOG.md \| grep -n -E 'rulings of 2026-(11-29\|12-01)\|^- S00 repo tooling' \| cut -d: -f1` | `24 25 26` |
| Unchanged surfaces | `git diff --exit-code --stat origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml '*.honesty.test.ts'`; `git diff --check origin/main...HEAD`; `cmp` of `tail -n 5` of `pr-comment.md` on `main` and at the head | Each exits 0 and prints nothing |
| Tables | the PR body's table checker, as posted, over its five files | `AGENTS.md` 3 tables, 25 rows, 0 bad; `pr-comment.md` 7, 22, 0; `executive-brief.md` 2, 19, 0; `pass-1.5-brief.md` 2, 6, 0; `pass-0-brief.md` 2, 6, 0 |
| Seat-record schema | the repo's ajv 8.20.0 (draft 2020-12) against elenchus `schema/seat-record-1.1.json` at `fcf7e74` | A record with findings `"1"` and `"2"`: valid, exit 0. The same with a `group` field on a finding: invalid on `additionalProperties`, exit 1. Two findings with the same ID: valid, exit 0, so the numbering rule F13 added is the only guard. This comment's own record: valid |
| Shadow mode | `git ls-tree origin/main -- docs/reviews/gate-activation.md \| wc -l`; `git tag -l \| wc -l`; `jq -r .version package.json` | `0`, `0`, `0.0.0`: no activation record, no tag, no version change |
| Mutations | N/A | No code, test or fixture changes, so there is no tested claim to mutate |
| Pass M | N/A | No engine or golden fixture changes |
| UI matrix | N/A | No UI changes |
| Demo mode | `grep -c -i demo README.md` | `0`: N/A while the README has no demo step (idea 50). Not a green check |

Not re-run, and why:

- **`pnpm verify` at the six earlier commits.** I ran it at the head only. The builder's and both Codex seats' green runs there are their claims; GitHub's final attempt is green at each commit (above).
- **Beni's rulings 1 to 9.** They reached this seat only as the PM's two briefs quote them (question 3).
- **The Codex seats' models.** All three records give model and effort observed `null`, and "Beni selected" the route is each comment's own statement. GitHub shows the owner's account as the author of all three comments (question 4).
- **The pre-read.** By `AGENTS.md` it posts nothing and reaches no brief, so this seat cannot show that it ran or on which model.
- **The builder's earlier scans and pre-commit runs** (claims 18 and 20 as history). I re-ran their live equivalents.

## Privacy sweep

| Pattern class | Tracked tree (379 files) and 7 commit messages | Diff, commit messages, title, body, 3 comments, 0 reviews, 0 inline comments, each | Body with a planted check-digit-valid control |
| --- | ---: | ---: | ---: |
| CUSIP (check-digit valid, not allowlisted) | 0 | 0 | 1 |
| Account identifier | 0 | 0 | 0 |
| SSN pattern | 0 | 0 | 0 |
| Street address | 0 | 0 | 0 |
| Email (non-noreply) | 0 | 0 | 0 |
| Price file without synthetic header | 0 | N/A | N/A |
| Local-only, unscannable, allowlist and vendor-list errors, each | 0 | N/A | N/A |

The tracked tree and commit messages: `scanRepo` from `tools/tripwire/scan.mjs`. Each text: the same file's `textHits`, with the vendor list's exemptions. The control: the exact body plus one synthetic 9-character token whose check digit comes from `cusipCheckDigit`. The same text count was 0 in every class on this comment's final text and on the squash message below.

The owner's private-list check: `private-scan-42.sh` as recorded in `docs/reviews/pr-42-pass-0.md` (its recorded SHA-256 `005a5a2d…293d` reproduces), adapted with `N=71`, with the records-branch brief dropped since #71 has none yet, and #42's squash message replaced by this comment's final text and the squash message below. Exit 0, control ok, 0 matching lines in each of eight sources: the diff, the commit messages, the title and body, the issue comments (3), the reviews (0), the inline comments (0), the squash message and this comment. Matched values are never printed.

## Estimates and model output

None.

## Risks and accepted costs

- **Merge danger.** Door: two-way. The diff is docs and templates; a revert restores them. No schema, golden fixture or tag changes, and every privacy count above is 0. Blast radius: every keel review after the merge runs under the new templates and Rounds sentence. A wrong rule would misplace findings or brief lines until a docs PR fixes it; no product code or user data is touched.
- **F17's disagreement in letter reaches `main`.** `AGENTS.md:33` names the sealed appendix as the only channel while the Pass 0 template puts requirement lines in Scope, until the docs PR that ruling 9 sends to the ideas note.
- **F18 reaches `main`.** The changelog under-describes the review rules until that same docs PR, or another, adds the sentence.
- **New review words live only in the templates.** "The spec", "the standards", *check*, *standard*, one-way door and blast radius have no `GLOSSARY.md` entry, while the new Docs bullet sends readers there for keel's words. The body lists the entries as left out unless Beni rules them in.
- **One vendor gives every cold read on a Claude build.** Codex gave Pass 1, Pass 2 and the re-read; Pass 2.5 is the only Claude review seat, on a model other than the builder's.
- **This seat's sandbox.** The app's command sandbox blocked writing the clone and the TLS for `gh`, so the clone, GitHub reads, the private-list check, and install and verify (each with the data-folder guard) ran outside it.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Holds. Version `0.0.0`, no tag, no lockfile change |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | Holds. "Mergeable"; no High was raised at any pass |
| Nothing contested | Fails. F17, contested between Codex and the PM, ruled by Beni (ruling 9) |
| `verify` green at tip; every number re-run | Holds. Green on both Nodes here and on GitHub at the head. What was not re-run is listed above and carries no number of mine |
| No sensitive path, dependency or schema change | Fails. Six sensitive paths. No dependency or schema change |
| Every commit cold-read by a non-author vendor (authorship record) | Holds. Seven Claude commits, matching the authorship record in the PM's briefs. Codex read `430dea0`, `d01e055`, `9840ea2`, `a189973` and `da2452f` at Pass 1 (comment 7320991216), `8ac4627` at Pass 2 (7325706153) and `b4211fa` in the re-read (7328118674). No Codex-authored commit, so this seat owes no cold read |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. Merge at `b4211fa`, with F18 going to a later docs PR? "Yes" means the block below.
2. Should F18 ride in the docs PR that rewords `AGENTS.md:33` under ruling 9?
3. Are rulings 1 to 9 right as the PM's two briefs quote them?
4. Did the three Codex seats run on their pins: GPT-6.2 Astra Extra High for Pass 1, GPT-6.2 Sol High for Pass 2 and its re-read?

## Handoff block

This block is for a "Yes" to question 1. If the head moves, a re-run replaces it. Trailers: `git log --format='%an <%ae>' origin/main..HEAD` gives `Claude <noreply@anthropic.com>` seven times; Codex gave Pass 1, Pass 2 and the re-read, and Claude gave Pass 2.5, each written with its commit identity from `AGENTS.md` hard rule 10. The private-list check above already covered this squash message.

```bash
gh pr ready 71 --repo BeniCheni/keel
gh pr merge 71 --repo BeniCheni/keel --squash --match-head-commit b4211fad004238ba15a50f0ee889855f9845deac --subject "docs(review): spec-first findings, the change drawn, merge danger and Retro sorting (#71)" --body-file - <<'EOF'
AGENTS.md, the review skill and its Pass 0, Pass 1.5, comment and executive-brief templates, GLOSSARY.md and CHANGELOG.md take Beni's rulings of 2026-12-01 (R71.1 to R71.8).

A review comment's findings split into "Against the spec" and "Against the standards", the spec group first and neither ranked against the other. "The spec" is the requirement lines a seat can quote: the slice spec, the build prompt and Beni's rulings on the PR, quoted from the spec itself, a tracked record, or a PM brief that quotes them word for word; the PM's own summary of scope is not one. One numbered sequence runs through both groups, and a later pass keeps the numbers it carries and numbers its own findings from the next unused one. The Pass 0 template's Scope gains a "Requirement lines" bullet. The executive brief's findings take the same split and the Pass 2.5 seat's own findings, and the brief gains "The change, drawn" and "Merge danger" after "What ships": keel's one-way doors are schemas, golden fixtures and tags, and a disclosure of personal data is one-way as well. Each Retro lesson is marked check or standard. AGENTS.md points to GLOSSARY.md, whose elenchus term-link labels now match the case of their entry headings. Two findings that R65.10 left for a follow-up are fixed: a round before Pass 2.5's first run has no Pass 2.5 re-run (P25-1), and the comment template asks a review seat for the smallest change, not a fix commit or a post-fix SHA (P25-2). The Pass 1.5 template gives the fixes to the builder. No code, test, fixture, schema, workflow, version or dependency changes. 8 files, 67 insertions, 30 deletions.

Review: under the rules on main. All seven commits are Claude-authored, built on Fable 5.2 High, and Codex gave each its cold read. Pass 1 (Codex) read da2452f7c93b2284b9b082d8c2ab0463f135038a and found seven Mediums and two Lows, F1 to F9. Round 1 fixed them in 8ac46272aa1fc85934cd0975a4fb99e14b2869af and the PR body. Pass 2 (Codex) read 8ac46272aa1fc85934cd0975a4fb99e14b2869af, accepted F1 to F9, and found six Mediums and one Low, F10 to F16. Round 2 fixed them in b4211fad004238ba15a50f0ee889855f9845deac and the PR body. Pass 2's re-read (Codex) read b4211fad004238ba15a50f0ee889855f9845deac and found F11's rest as F17 (Medium): the Pass 0 template's requirement lines sit in Scope, outside the sealed appendix that AGENTS.md calls the PM's only channel to Pass 1. Beni ruled F17 contested (R71.9): the bullet stays in Scope, and an ideas row rewords that AGENTS.md line in a later docs PR. A fresh Claude session on Opus 5.5 Extra High gave Pass 2.5 at the same head with no commit and found one Low, F18: the CHANGELOG line does not name the rules that rounds 1 and 2 added; it goes to a later docs PR. No High was raised at any pass. In shadow mode the gate said would escalate: six sensitive paths changed, and F17 was contested between vendors. Reviewed head b4211fad004238ba15a50f0ee889855f9845deac.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
EOF
git switch main && git pull --ff-only
test "$(git rev-parse origin/main)" = "$(gh pr view 71 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" && echo "origin/main is the squash commit"
test "$(git rev-parse 'origin/main^{tree}')" = "$(gh api repos/BeniCheni/keel/commits/b4211fad004238ba15a50f0ee889855f9845deac --jq .commit.tree.sha)" && echo "the squash tree is the reviewed head's tree"
pnpm install --frozen-lockfile
pnpm verify
grep -c -i demo README.md
```

The tree check holds only if `main` has not moved since `69bf6a0`; if it has, `pnpm verify` on the squash commit is the check. The last line prints `0`: the README has no demo step yet, so the third green check is N/A, not green.

## Retro

- Caught: reading the changelog line against each round's diff, not only the first build's, showed rules that no clause records (F18).
- Missed or wasted: this session first started at High effort, and one turn went to the model guard before the PM reset it; the effort is set where a seat is launched, so the launcher should check it before the first turn.
