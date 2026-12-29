# Executive brief: PR #116, Pass 2.5, 2026-12-27 America/New_York

Every number below comes from a command run in this session, at head `f4a1a57816ba57a9dc8b8b07472d74dad7cfc8d9`, unless it is labelled otherwise. The posted comment is https://github.com/BeniCheni/keel/pull/116#issuecomment-8138280098.

## Decision

**Mergeable.** Shadow mode: the gate says "would escalate" because the PR touches sensitive paths, so Beni merges.

## What ships

- Every Opus and Sonnet seat in `AGENTS.md` moves from 5.5 to 5.6 at the same effort: 18 pins, 15 Opus and 3 Sonnet.
- `.elenchus.json` lists the two 5.6 ids in place of the 5.5 ones, so a record from a 5.5 seat is refused.
- The replay now has a case and a mutant for each of the 16 ways a seat could ask for one listed value and report another.
- It still does not claim to check that a listed model sits on the right seat. Pass 2.5 checks that by hand.

## The change, drawn

```text
AGENTS.md            18 pins 5.5 -> 5.6, one sentence on line 55
.elenchus.json       claude-opus-5-5   -> claude-opus-5-6
                     claude-sonnet-5-5 -> claude-sonnet-5-6
                       |
                       +-- check          seat asks A, reports B -> FAIL route
                       +-- validate.mjs   id not listed          -> refused
tools/elenchus/      16 pairs (A, B): one case and one mutant each, count written apart
```

## Merge danger

- **Door:** two-way. A revert undoes it; no schema, golden fixture or tag changes.
- **Blast radius:** the review process only. A wrong id here would block or wrongly pass seat records on the next PRs. Nothing a keel user runs changes.

## What the passes found

### Against the spec

- Pass 1: none
- Pass 2: none
- Pass 2.5: none

### Against the standards

- **Pass 1:** F1 to F5, all Medium, all gaps in the replay's checks of itself or its README.
- **Pass 2:** accepted all five as fixed, and added F6 to F10, all Medium.
- **Pass 2.5, re-checked:** F1 to F5 are fixed. For F1 to F4, the edit or call that showed each gap passes at Pass 1's head and is caught now; for F5, the README now names the value it left out. F6 to F10 all reproduce, and the Pass 1.5 brief and the comment on issue #115 both state them rightly.
- **Pass 2.5, new:**
  - **F11, Medium** (`tools/elenchus/replay.mjs:291`): the mutants run can lose the line that holds which pairs it has mutants for. With that line gone, two pair mutants can go too and both runs stay green.
  - **F12, Medium** (`tools/elenchus/replay-required.mjs:559`): one constant feeds both the line on what a seat may report and the edits that test it. Cut to models only, a configuration that accepts `max` for Codex's `xhigh` passes both runs.

F11 and F12 are the same kind as F6 to F9: somebody has to weaken a check first, and today's pins and pairs are right. I would carry both and not hold the merge.

### Contested

Nothing.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `CI=true pnpm install --frozen-lockfile` | Exit 0 on Node 24.22.2 and 26.13.0 |
| Verify | `pnpm verify` | `verify ok` on both; 2,068 tests in 72 files, none timed out |
| Replay | `node tools/elenchus/replay.mjs` | 1,118 `ok`, 0 `DIFF` on both |
| Mutations | `node tools/elenchus/replay.mjs --mutants` | 669 `killed`, 0 `SURVIVED` on both |
| Pin test | `pnpm test:tooling -- elenchus-pin` | 442 of 442 on both |
| Determinism | inside `pnpm verify` | `verify:determinism ok` on both |
| Zero network | inside `pnpm verify` | `verify:network ok` on both |
| CI at the head | `gh api …/commits/f4a1a57…/check-runs` | `verify`, both Node cells and `macos` green |
| Privacy | keel's `scanRepo`, and the owner's private-list script | 0 hits, and 0 matching lines in all 11 sources, exit 0 |
| Pass M | `git diff --name-only origin/main...HEAD -- packages fixtures schemas tools/reference apps \| wc -l` | 0, so N/A and not run |
| UI matrix | `git diff --name-only origin/main...HEAD \| grep -c -E '\.(css\|tsx\|html\|swift)$\|^apps/\|/ui/'` | 0, so N/A and not run |
| Demo mode | `git show origin/main:README.md \| grep -c -i demo` | 0, so N/A and not run |

**Do the tools judge records as `AGENTS.md` does?** I built made-up records from the Seats table:

- All 84 reviews it asks for pass both tools.
- All 378 records with a 5.5 or Haiku id are refused by both.
- All 183 with one value asked for and another reported are refused by `check`.
- 261 with a listed value on the wrong seat are accepted by both. `SKILL.md` already names this limit, and `main` has it too.

**After posting,** `status` printed (exit 0):

```text
repo: BeniCheni/keel
pr: 116
head: f4a1a57816ba57a9dc8b8b07472d74dad7cfc8d9
base: main bd020d5e602d822ec1088fd2041d592d5d29c594

pass 0: recorded, brief the cold review, seat PM, output 8b6fd9f165c110eb629e703a599a963c5b32183b, comment https://github.com/BeniCheni/keel/pull/116#issuecomment-8129178942
pass 1: recorded, cold review, seat reviewer, output 8b6fd9f165c110eb629e703a599a963c5b32183b, comment https://github.com/BeniCheni/keel/pull/116#issuecomment-8129951362
pass 1.5: recorded, rework brief, seat PM, output 8b6fd9f165c110eb629e703a599a963c5b32183b, comment https://github.com/BeniCheni/keel/pull/116#issuecomment-8130478782
pass 1.7: recorded, rework, seat builder, output f4a1a57816ba57a9dc8b8b07472d74dad7cfc8d9, comment https://github.com/BeniCheni/keel/pull/116#issuecomment-8131844777
pass 2: recorded, adjudication, seat adjudicator, output f4a1a57816ba57a9dc8b8b07472d74dad7cfc8d9, comment https://github.com/BeniCheni/keel/pull/116#issuecomment-8136389628
pass 2.5: recorded, synthesis, seat synthesis, output f4a1a57816ba57a9dc8b8b07472d74dad7cfc8d9, comment https://github.com/BeniCheni/keel/pull/116#issuecomment-8138280098
pass 3: not recorded, ruling, seat owner

next: 3
seat: owner
role: ruling
blocked: no valid ruling follows the standing synthesis https://github.com/BeniCheni/keel/pull/116#issuecomment-8138280098
```

`check` printed (exit 0, no `FAIL`):

```text
UNVERIFIED route pass 1 https://github.com/BeniCheni/keel/pull/116#issuecomment-8129951362 model not reported
UNVERIFIED route pass 1 https://github.com/BeniCheni/keel/pull/116#issuecomment-8129951362 effort not reported
UNVERIFIED route pass 2 https://github.com/BeniCheni/keel/pull/116#issuecomment-8136389628 model not reported
UNVERIFIED route pass 2 https://github.com/BeniCheni/keel/pull/116#issuecomment-8136389628 effort not reported
NOTICE extraction https://github.com/BeniCheni/keel/pull/116#issuecomment-8129053550 json fence was not read as a record
```

Not re-run or not verified:
- The model and effort of Passes 1 and 2, which Codex could not see.
- That the sessions were separate, which each review comment only states.
- The pre-read's pin and the builder's timings before the push.
- Codex's two full-run fixtures for a model added or taken out.

## Estimates and model output

None.

## Risks and accepted costs

- Seven Mediums stay open, F6 to F12. Until they are fixed, a later edit could weaken the replay's own checks with nothing red.
- The tools accept a listed model on the wrong seat, so a person or Pass 2.5 has to catch it.
- Both tools refuse a PM on Fable at `low` or `max`, although `AGENTS.md` lets Beni rule that effort. `main` does the same, so it matters only if Beni ever rules one.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Yes |
| Verdict mergeable, every High closed | Yes; there was no High |
| Nothing contested | Yes |
| `verify` green at tip; every number re-run | Yes |
| No sensitive path, dependency or schema change | **No:** sensitive paths. No dependency or schema change |
| Every commit cold-read by a non-author vendor | Yes: nine commits by Claude, all read cold by Codex, seven in Pass 1 and two in Pass 2 |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. Move F11 and F12 to issue #115, with F6 to F10? I recommend yes. A no uses the last round of rework on this PR.
2. Merge #116 at `f4a1a57`? This is the Pass 3 ruling, and the PM records it before the merge.

## Handoff block

Use this and not the button on the web page, which would take the PR body as the commit message. The last line may say that `verify` is still running; repeat it until it says `completed success`.

```bash
# Paste only after the Pass 3 record is on PR 116 and the PM has read status and check again
gh pr ready 116 --repo BeniCheni/keel
gh pr merge 116 --repo BeniCheni/keel --squash --match-head-commit f4a1a57816ba57a9dc8b8b07472d74dad7cfc8d9 --subject 'feat(agents): Claude seats on Opus 5.6 and Sonnet 5.6 (#116)' --body-file - <<'MSG'
By Beni's ruling of 2026-12-21, every Opus and Sonnet pin in AGENTS.md moves from 5.5 to 5.6 at the same effort. .elenchus.json, and the copy of it in S00.3's spec, list claude-opus-5-6 and claude-sonnet-5-6 in place of the two 5.5 ids, so a seat on a 5.5 model can no longer validate a record. No Fable or Codex pin moves.

The replay of made-up reviews now has a case and a configuration mutant for each ordered pair of listed models, or of listed efforts, that a seat could ask for and report in its place: 16 pairs, with their number written apart from the configuration (R109.6). Every run also checks that each listed value may be reported only as itself, and that each comment the made-up GitHub serves says what its case's record says.

Review: Claude built all nine commits, on Fable 5.2 High. Codex read them cold, seven in Pass 1 and two in Pass 2. Claude gave Pass 2.5, on Opus 5.6 Extra High. No High was found. Pass 1's five Mediums (F1 to F5) were answered in round 1. Pass 2 found five more (F6 to F10), which Beni moved to issue #115, and Pass 2.5 two of the same kind (F11, F12). Those seven are open, all Medium: checks in the replay that a later edit could take out with nothing red. None is about a wrong pin or a record judged wrongly.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG
sha=$(gh pr view 116 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)
[ "$(git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main | cut -f1)" = "$sha" ] && echo "main is the squash commit $sha" || echo "STOP: main is not the squash commit"
[ "$(gh api repos/BeniCheni/keel/git/commits/$sha --jq .tree.sha)" = dfc04db5768ef373890d366f6a465307bb2db7f8 ] && echo "tree matches the reviewed head" || echo "STOP: the tree differs"
gh api repos/BeniCheni/keel/commits/$sha/check-runs --jq '.check_runs[] | select(.name=="verify") | "verify \(.status) \(.conclusion)"'
```

I pushed, labelled, edited and merged nothing; the one comment is all I posted. The clone `~/code/keel-pr116-pass25` stays until #116 is squashed or 2027-01-03, whichever comes first.

Move F11 and F12 to issue #115, with F6 to F10?
