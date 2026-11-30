# Executive brief: PR #65, Pass 2.5, 2026-11-30 America/New_York

*Copied by the PM from the Pass 2.5 comment, [7282604733](https://github.com/BeniCheni/keel/pull/65#issuecomment-7282604733), posted at 10:12:10 AM EST. Beni's answers to its questions are R65.10 to R65.13 in `pr-65-pass-1.5.md`, "After Pass 2.5".*

Every number below comes from a command run in this session, at `e5363f72bb97024e384d44f841f32041c9811638` against `origin/main` at `6e7253e9464a00d6b4fb2438f329a24c64b6b438`. A number taken from a PR body or comment is labelled as that vendor's claim.

## Decision

Shadow mode: the gate says "would escalate" because the PR touches six sensitive paths (`AGENTS.md`, `.agents/skills/keel-pr-review/SKILL.md`, and four files under `.claude/skills/keel-pr-review/`); Beni merges. The verdict is "mergeable after fixes". No High was raised at any pass. Two Mediums and one Low are open: P2R-1 from Codex's re-read, which I corroborate, and this pass's P25-1 (Medium) and P25-2 (Low). Both rounds are spent, so all three go to Beni as questions 1 and 2.

## What ships

- Claude builds each slice: on Fable 5.2 High when it touches a sensitive path, on Opus 5.5 Extra High otherwise. Codex builds a slice only on Beni's word, on GPT-6.2 Sol High.
- On a Claude-built PR, Codex gives Pass 1 and, in a fresh session, Pass 2. Review seats commit no fixes on any PR: the builder commits every fix, and Pass 2.5 never runs on the builder's model.
- A PR gets at most two rounds of rework after Pass 1. What is still open after the second goes to Beni.
- A merge line rides in the next records PR. The records and fast-track cold read has a pinned seat. Cursor holds no seat.
- Still not claimed: no product capability, version, dependency or gate clause changes. The rules pin a model for each seat, but they cannot show which model a Codex session ran: two of the three Codex seat records on this PR give model and effort observed `null`.

## What the passes found

- **Pass 1** (Codex, at `276c708807ce6d5652c061ad6084c086fffa1e92`, "mergeable after fixes"): nine Mediums, F1 to F9, on the pre-read for an Opus start, the round cap, rework routing in the Pass 1.5 template, the pointer's "every code PR", the Fable share check, the builder's model in Pass 0, "your last push", the pin-date sentence, and a table checker missing from the repo. The PM accepted all nine and fixed them in round 1 (`3db25a2`, `baaa267`, `b2a382a`, `c58756e` and the body), except one skill sentence of F1.
- **Pass 2** (Codex, at `c58756e8f645b0f8cf9fbd4968aa98b44f9fc700`, "mergeable after fixes"): accepted F1 to F9 and found three Mediums: F1's remaining skill sentence, P2-1 (two clauses gave Pass 2 commits the authorship rule gives Pass 2.5) and P2-2 (the body left out "if the share is short"). The PM fixed F1 and P2-1 in `e5363f7` and P2-2 in the body, as round 2. Pass M: N/A.
- **Pass 2's re-read** (Codex, at `e5363f72bb97024e384d44f841f32041c9811638`, "mergeable after fixes"): F1, P2-1 and P2-2 fixed, and one Medium, P2R-1: the body says the builder "fixed all nine in round 1", while F1's skill sentence landed in round 2. The PM accepted it and left it for Beni.
- **Pass 2.5 corroboration:** I re-checked F1 to F9, P2-1 and P2-2 at the head with my own commands, and each is fixed as recorded. P2R-1 stands: line 60 of the body (`gh pr view 65 --repo BeniCheni/keel --json body --jq .body | grep -n 'fixed all nine in round 1'`) against line 78, "F1 (remainder)", in the round 2 table. The body's last edit is 16:28:24 EST on 2026-11-29 (the PR's `userContentEdits` in GitHub's GraphQL API: 3 edits, the last at `2026-11-29T21:28:24Z`), before the re-read's comment at 16:36:16 EST, so it is the body Codex read.
- **Pass 2.5, new:**
  - P25-1 (Medium): the Rounds rule at `AGENTS.md:38` defines a round as a batch of fixes "with its cold read and the Pass 2.5 re-run at its head". A round before Pass 2.5's first run has no such re-run. On this PR, round 1 ended at `c58756e`, where no Pass 2.5 ran, and round 2's Pass 2.5 is this first run. Read strictly, rework after Pass 1 or Pass 2 is not a round and does not count against the cap. Line 11 of the body repeats it ("each with its cold read and the Pass 2.5 re-run"). Shown by `git grep -n -o -F 'with its cold read and the Pass 2.5 re-run at its head' HEAD -- AGENTS.md`. Smallest change: "with its cold read and, once Pass 2.5 has run, its re-run at that head".
  - P25-2 (Low): `pr-comment.md:5` and `:16` still ask a review seat for a "post-fix SHA" and a "Fix (commit SHA, or "not fixed: why")" column, unchanged from `main`, though review seats now commit no fixes on any PR. The three Codex comments on this PR each renamed that column: "Fix", "Smallest fix", "Smallest change". Shown by `git grep -n -E 'post-fix SHA|Fix \(commit SHA' HEAD -- .claude/skills/keel-pr-review/pr-comment.md`. Smallest change: name the column "Smallest change", as the skill's section 5 asks for.
- **Contested:** nothing. The PM accepted all twelve of Codex's findings, and Codex's re-read disputes none of the PM's answers. I dispute none.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Head and base | `git rev-parse HEAD`; `gh pr view 65 --repo BeniCheni/keel --json headRefOid`; `git merge-base origin/main HEAD`; `git merge-tree --write-tree origin/main HEAD` | Both give the head above. Merge base `2de0eab`. The merge tree is written and the command exits 0 |
| Install | `CI=true pnpm install --frozen-lockfile` | Exit 0 on Node 24.15.0 and on 26.13.0, pnpm 10.28.2. `CI=true` only lets pnpm replace `node_modules` without a prompt |
| Verify | `pnpm verify` | Exit 0 on each Node, 12 of 12 steps, 581 tests in 50 files, 581 passed, 0 failed: core 178 in 16 files, plugin 212 in 12, tooling 191 in 22. Afterwards `git status --porcelain --untracked-files=all` printed nothing and the data folder held 0 entries. Counted from each log by the `awk` line Codex's Pass 2 comment prints: `12 50 581 581 0` |
| Determinism | `pnpm fixtures:regen && sh -c 'keel_generated_trees="$(pnpm -s fixtures:trees)" && keel_generated_status="$(printf "%s\n" "$keel_generated_trees" \| while IFS= read -r keel_generated_tree; do git status --porcelain --untracked-files=all -- "$keel_generated_tree" \|\| exit; done)" && test -z "$keel_generated_status"'` | Exit 0 on Node 24.15.0, over the 2 trees that `pnpm -s fixtures:trees` lists |
| Zero network | `pnpm verify:network` | Exit 0 |
| Hosted checks | `gh pr checks 65 --repo BeniCheni/keel`; `gh run list --repo BeniCheni/keel --branch docs/seats-budget --json headSha,conclusion,databaseId` | Six of six pass at the head: four cells, `swift` and `verify`. Run 46312329668 is `success` at `e5363f7` |
| Size | `git diff --shortstat origin/main...HEAD`; `git diff --shortstat c58756e..HEAD` | 8 files, 59 insertions, 47 deletions; round 2's commit alone is 2 files, 3 insertions, 3 deletions |
| Commits | `git log --format='%an <%ae>' origin/main..HEAD \| sort \| uniq -c` | `6 Claude <noreply@anthropic.com>`; the committer is the same on all six |
| Sensitive paths | `git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers apps \| wc -l` | `6` |
| Body claims at the earlier heads | `git diff --shortstat origin/main...<sha>` and `git log --format='%an' origin/main..<sha> \| sort \| uniq -c`, at `276c708` and `c58756e` | 57 insertions, 46 deletions and `1 Claude`; 59, 47 and `5 Claude`. Both match the body |
| Body claims at the head | each `git grep` in the body's claims table | Cursor's seats: no match, exit 1. The two new seats rows: `2`. Old pin dates: no match, exit 1. New pin date: `1`. `tail -n 3` of `pr-comment.md` is the fenced `json` block |
| Fixes at the head | `git grep -n -E 'every code PR\|your last push\|he may order another round\|when Beni ruled on each' HEAD -- AGENTS.md README.md CHANGELOG.md .claude .agents`; `git grep -n -E 'that Claude builds also gets a pre-read\|cold read of every builder commit after Pass 1' HEAD -- AGENTS.md .claude .agents` | The first prints nothing and exits 1. The second prints one line, `AGENTS.md:23`, the Pass 2 adjudicator row, which is scoped to a Claude-built PR |
| Dependencies and honesty tests | `git diff --exit-code --stat origin/main...HEAD -- package.json pnpm-lock.yaml pnpm-workspace.yaml`; the same for `'*.honesty.test.ts'`; `git diff --check origin/main...HEAD` | Each exits 0 and prints nothing |
| Tables | the inline checker in the PR body | `AGENTS.md` 3 tables, 22 rows, 0 bad; `pr-comment.md` 6, 13, 0; each brief template 2, 4, 0 |
| Copy lint | `node tools/verify/one.mjs copy` | Exit 0 |
| Tripwire | `node tools/tripwire/cli.mjs .`, then the same scanner counted per class | Exit 0 and no output. 0 hits in each of ten classes over 372 tracked files and 6 commit messages, and 0 in each text class over the PR title, the PR body, the three comments and this comment's draft. A built-in control fires in all five text classes |
| Shadow mode | `git ls-tree origin/main -- docs/reviews/gate-activation.md`; `git tag -l`; `jq -r .version package.json` | No activation record, no tag, version `0.0.0` |
| Mutations | N/A | No code, test or fixture changes, so there is no tested claim to mutate |
| Pass M | N/A | No engine or golden fixture changes |
| UI matrix | N/A | No UI changes |
| Demo mode | `grep -c -i demo README.md` | Prints `0`: N/A while the README has no demo step (idea 50). Not a green check |

Not re-run, and why:

- **The owner's private-list check.** No Claude seat opens or runs it. Codex's counts are Codex's claim: exit 0 and 0 matching lines in every source at Pass 1 (nine sources), at Pass 2 (ten) and at the re-read (ten, its own draft included). They do not cover this comment, the squash message below, or the text the PM added to the local Pass 1.5 brief after 16:36 EST on 2026-11-29. Beni runs that check over those texts before merging.
- **Beni's rulings 1 to 9.** They reached this seat only as the two briefs quote them. They are his word (question 3).
- **`pnpm verify` at `276c708` and `c58756e`.** The body's and the briefs' results there are the PM's and Codex's claims. I ran it only at the head.
- **Codex's model and effort.** Pass 1's record gives GPT-6.2 Sol at `xhigh` as observed. Pass 2's and the re-read's give `null` for both (question 5). GitHub shows the owner's account as the author of all three comments, so that Codex wrote them is each comment's own statement.
- **This seat's effort.** The prompt asks for High. The session reports its model but not its effort.
- **The pinned model names.** That each pinned model exists under the name the seats table gives is not something this clone can show.

## Estimates and model output

None.

## Risks and accepted costs

- **One Medium reaches `main` at this head.** P25-1 is in `AGENTS.md`. A PM who reads the Rounds rule strictly could argue that fixes made before Pass 2.5 are not rounds. The PM's own count on this PR did not read it that way. P2R-1 is in the PR body only, and the squash message below gives the rounds as they ran, so it does not reach `main`.
- **Every Opus build draws on the Fable share at Pass 2.5.** Pass 2.5 runs on Fable 5.2 High after any Opus build, sensitive or not, so each ordinary Claude-built PR uses the share that Fable cold reviews in three repos also use. This follows ruling 6.
- **Six seat entries have no fallback:** the Builder, the pre-read, Codex's Pass 1 and Pass 2, the records seat, and Pass 2.5 on a Claude build. If a pinned model is unavailable, the PR stops until Beni rules. A usage limit is a wait, not a stop.
- **Codex's effort on sensitive paths drops.** Pass 2 and a Codex build go from Extra High to High on sensitive paths, by the PM's reading of ruling 1 (question 4). Pass 1 on sensitive paths moves to GPT-6.2 Astra Extra High, as ruling 1 says.
- **One vendor gives every cold read on a Claude build.** Pass 1 and Pass 2 are both Codex, and Pass 2.5 is the only Claude review seat, on a different model from the builder. The gate clause "nothing contested between vendors" has less to test.
- **Texts no private-list check has read** are listed above.
- **The PR is reviewed under the rules on `main`.** A pass that starts after the merge sees the new routes and pins.
- **This seat's sandbox.** The app's command sandbox blocked `git clone`, `gh` and two tooling tests, so the clone, the GitHub reads and the install and verify runs ran outside it, each with the data-folder guard, as the PM's and Codex's runs did.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Holds. No version, lockfile or tag change |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | Holds. "Mergeable after fixes", and no High was raised at any pass |
| Nothing contested | Holds |
| `verify` green at tip; every number re-run | Holds. Green on both Nodes here and on GitHub at the head. What was not re-run is listed above and carries no number of mine |
| No sensitive path, dependency or schema change | Fails. Six sensitive paths. No dependency or schema change |
| Every commit cold-read by a non-author vendor (authorship record) | Holds. Six Claude commits, each read by Codex: `276c708` in comment 7262105715, the four round 1 commits in 7262753200, and `e5363f7` in 7263006502 |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. Merge at this head, with P25-1 and P25-2 going to a follow-up docs PR? "Yes" means the block below. "No" means a third round, which the Rounds rule leaves to you: one Claude fix commit, Codex's re-read, and this seat re-runs at the new head.
2. May the PM correct the body's "fixed all nine in round 1" sentence (P2R-1) before the merge? A body edit does not move the head, and the squash message is right either way.
3. Are rulings 1 to 9 right as the two briefs quote them?
4. Are the PM's three readings in the Pass 0 brief's check 1 yours: Codex builds and gives Pass 2 on Sol High with no Extra High on sensitive paths; Pass 2.5 is findings-only on every PR; and the Builder, the pre-read, the records seat, Codex's Pass 1 and Pass 2.5 on a Claude build have no fallback?
5. Did the Pass 2 seat run on GPT-6.2 Sol Extra High?

## Handoff block

This block is for a "Yes" to question 1. If the head moves, a re-run replaces it. Trailers checked: `git log --format='%an <%ae>' origin/main..HEAD` gives `Claude <noreply@anthropic.com>` six times. Codex gave Pass 1, Pass 2 and the re-read, and Claude gave Pass 2.5. Before it runs, Beni runs the owner's private-list check over the texts listed under "Not re-run".

```bash
gh pr merge 65 --repo BeniCheni/keel --squash --match-head-commit e5363f72bb97024e384d44f841f32041c9811638 --subject "docs(agents): Claude builds, Codex cold-reads, at most two rounds (#65)" --body "AGENTS.md, the review skill, its templates and its pointer copy take Beni's rulings of 2026-11-29 (R65.1 to R65.9).

Claude holds the Builder seat, on Fable 5.2 High on sensitive-path slices and Opus 5.5 Extra High otherwise. Codex builds a slice only on Beni's word, on GPT-6.2 Sol High. On a Claude-built PR, Codex gives Pass 1, on GPT-6.2 Astra Extra High on sensitive-path PRs and Sol High otherwise, and a fresh Codex session gives Pass 2 on Sol High, with the cold read of every Claude commit after Pass 1. Review seats commit no fixes on any PR: the builder commits every fix. A sensitive-path slice built on Fable 5.2 gets an Opus 5.5 Extra High pre-read that is not a pass, and a slice Beni starts on Opus gets none. Pass 2.5 never runs on the builder's model: Opus 5.5 Extra High after a Fable build, Fable 5.2 High after an Opus build. Codex-built PRs keep their Claude review seats and pins.

A PR gets at most two rounds of rework after Pass 1, counting rework that Pass 2.5 sends back and redesign rework, and a records or fast-track PR gets at most two re-reads. What is still open goes to Beni at Pass 3. A merge line rides in the next records PR, never in a PR of its own. The records and fast-track cold read is pinned to Codex on GPT-6.2 Sol High, or to Sonnet 5.5 High when Codex wrote any of the PR's commits. Cursor's three seats rows and the Cursor seats paragraph are dropped, and Beni runs the merge and tag commands. A usage limit does not make a model unavailable: the seat waits for the reset and resumes on the same model and effort. A Fable cold review outranks a Fable build. Before a Fable build, the PM checks the Fable share and asks Beni whether a Fable cold review is waiting, and if the share is short Beni may start the slice on Opus 5.5 Extra High. Model pins are re-dated 2026-11-29. README.md and CHANGELOG.md follow. No gate clause, version or dependency changes. 8 files, 59 insertions, 47 deletions.

Review: under the rules on main, with the review seats narrowed to findings only. All six commits are Claude-authored, and Codex gave each its cold read. Pass 1 (Codex) read 276c708807ce6d5652c061ad6084c086fffa1e92 and found nine Mediums, F1 to F9. Round 1 fixed them in 3db25a26da158e29031bf5893f90a0fe695c98bb, baaa26782df15b3f1d7d1ffa1528606d38858a12, b2a382ab8426d782d07327b87f6efac3947a2b89 and c58756e8f645b0f8cf9fbd4968aa98b44f9fc700 and in the PR body, except one skill sentence of F1. Pass 2 (Codex) read c58756e8f645b0f8cf9fbd4968aa98b44f9fc700, accepted F1 to F9, and found three Mediums: the rest of F1, P2-1 and P2-2. Round 2 fixed F1 and P2-1 in e5363f72bb97024e384d44f841f32041c9811638 and P2-2 in the PR body. Pass 2's re-read (Codex) read e5363f72bb97024e384d44f841f32041c9811638 and found one Medium, P2R-1: the PR body said all nine were fixed in round 1, and this message gives the rounds as they ran. A fresh Claude session on Fable 5.2 gave Pass 2.5 at the same head with no commit and found one Medium and one Low, P25-1 on the wording of the Rounds rule and P25-2 on the comment template, both left for a follow-up docs PR. No High was raised at any pass. In shadow mode the gate said would escalate, because six sensitive paths changed. Reviewed head e5363f72bb97024e384d44f841f32041c9811638.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>"
git switch main && git pull --ff-only
test "$(git rev-parse origin/main)" = "$(gh pr view 65 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" && echo "origin/main is the squash commit"
pnpm install --frozen-lockfile
pnpm verify
grep -c -i demo README.md
```

The last line prints `0`: the README has no demo step yet, so the third green check is N/A, not green.
