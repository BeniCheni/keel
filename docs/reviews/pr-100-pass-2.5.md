# Executive brief: PR #100, Pass 2.5, 2026-12-19 America/New_York

*The PM copied this from the executive brief the Pass 2.5 seat sent it with its comment [7869034702](https://github.com/BeniCheni/keel/pull/100#issuecomment-7869034702). The seat posted that comment at 09:44 EST on 2026-12-19, at `50d4cfb27838087b4819a8d8705e30481003a6cd`. The comment holds the decision, the findings tables, the as-run list, the Retro and the seat record; this copy is the brief as the seat sent it, with its handoff block, below the heading. The PM gave Beni the block's first two commands (`gh pr ready 100` and the pinned squash merge, with the squash message unchanged) and ran the post-merge checks itself; Beni ran them and merged #100 as `f20756b` (see the Merged section of `pr-100-pass-1.5.md`). The seat's brief says F12 is contested; Beni ruled it Low on 2026-12-19.*

Every number below comes from a command run in this session at head `50d4cfb27838087b4819a8d8705e30481003a6cd`, unless it names another commit or is labelled as a claim. F15 here is #100's own F15; issue #97's are written "#97 F15", "#97 F20" and "#97 F21".

## Decision

Shadow mode: the gate says **would escalate**, because the PR touches a sensitive path (`packages/plugin-mln/**`) and F12's severity is contested (Codex Medium, this seat Low). Beni merges.

Verdict: **mergeable after fixes**. No High is open. Six findings are open, all in the test file or the PR body, and none is in `alerts.ts`. Both rounds are used, so my advice is to merge this head as it is and carry the test fixes to one follow-up issue.

## What ships

- `alertView`'s cross test now compares each of its two engine calls with the terms the adapter was given. Before this it compared the calls only with each other (#97 F20).
- A list of unverified paths must be a list, must hold the paths its state names, and must have been frozen and plain when it was handed over (#97 F15, #97 F21).
- The terms, closes and calendar the crosses hand over are frozen, so changing one for a call and putting it back fails on the write.
- The controls now show that the tallies count what the terms hold: 144,000 views in one cross and 4,920 in another.
- Nothing in the product changes: `alerts.ts` is `main`'s. The test still does not catch an edit at a value it does not list, at four or more listed values at once, or one that patches a JavaScript built-in. Beni ruled on all three.

## The change, drawn

```
packages/plugin-mln/src/alerts.given.test.ts   +555 -59   (the only file)

viewed(asked, ..., adapter)
  entered = copy of the terms                     new  #97 F20
  adapter(frozen terms, closes, calendar)         new  F4
    evaluateNote -> result checked as handed over new  F3, F8, F9
    noteMetrics  -> result checked as handed over new  F3, F8, F9
  each call's copy agrees with entered            new  #97 F20
  see(): is a list, is frozen, names its paths    new  #97 F15, #97 F21, F2, F5
controls: 144,000 asked-against-held views        new  F1, F7
          41 turns, 4,920 views                   new  F7 widened (one gap: F13)
```

## Merge danger

- Door: two-way. A revert undoes it. It touches no schema, golden fixture, tag or dependency.
- Blast radius: the plugin's test suite only. The worst case is a red `verify` on a slow runner (F16), or a wrong tally that the test does not notice (F13 to F15).

## What the passes found

### Against the spec

- Pass 1: F1 (High, partial), the control on the tallies had lost a check `main` had.
- Pass 2: F1 closed in part, the rest became F7 (High, partial). F8 (Medium) and F9 (Low), shapes of a given part that the freeze check missed. F10 (High), a patched built-in. The re-read closed F1, F7, F8 and F9, closed F10 by ruling, and raised F13 (Medium, partial).
- Pass 2.5, re-checked with my own edits:
  - F1 and F7 closed. The F1 edits pass at `2029960` and fail 1 test at `2bc0585` and the head. The F7 edits at barrier 6000 and 7000 pass at `07f2350` and fail 1 test at `e4aec2d` and the head.
  - F8 and F9 closed by `c1ae009`: each probe passes at `e4aec2d` and stops on its named check at the head.
  - F10 closed by Beni's ruling "Yes, out of scope (Recommended)". Patched `filter` and `map`, and an edit that first asks whether the terms are frozen, pass 667 of 667.
  - **F13, Medium, open.** A real gap. The control never asks with all 1,476 rows, though the file counts that as a listed value (`:2281`) and says "every listed value of every other field" (`:1479-1480`). A tally that counts by the value asked for only on full row lists passes 667 of 667. It is in the test's own tally, and no edit of `alerts.ts` can use it. None of Beni's rulings covers it. I agree with Codex and the PM on Medium.

### Against the standards

- Pass 1: F2, F3, F4, F5 (Medium) and F6 (Low).
- Pass 2: accepted all five, with F3 read as Low. F11 (High), a wrong payout at ten conditions. F12 (Medium), body rows that credited the wrong cause. The re-read closed F11 by ruling, kept F12 open, and raised F14 and F15 (Low).
- Pass 2.5, re-checked with my own edits:
  - F2, F3, F5 and F6 closed by a fix commit. Each fault for F2, F3 and F5 that passed at `2029960` fails at the head.
  - F4 closed by `07f2350`: the on-hit edits at barrier 7000 fail 6 tests. What is left acts only at 70.00%, under "Apply the limit (Recommended)".
  - F11 closed by "Yes, cover #100 (Recommended)". The ten conditions pass; six smaller sets of three to five conditions each fail.
  - **F12, Low, open, contested.** No count in the body is wrong. E7 as printed and E7 guarded against an empty list both fail 58 tests (6 in the cross file, 52 real-engine). The unguarded rows are labelled as replaced. One label is loose: most of E7's 52 come from dropping the last close where none falls on the day, not from leaving out the day's closes, which alone gives 3.
  - **F14, Low, open.** A frozen Proxy, or a function with a getter, can still read differently after the view. Nothing in the file makes one. No ruling covers it. It can be closed inside this one file: check that each field read is the part's own, and treat a function as a part. My trial does that, passes 667 of 667 and stops all three probes.
  - **F15, Low, open, and wider than reported.** The counts do not notice a loop that repeats one asking. That holds for the 41 turns and also for the 144,000-view cross; both can repeat one pair of levels at once and still pass 667 of 667. The asked values are right today: my own counter found 120 distinct askings in each cross, and 4,920 and 144,000 distinct views.
  - **F16, Low, open, new.** The control test at `:1295` grew from 10 ms on `main` to about 600 ms here, and runs under Vitest's default limit of 5 seconds. On hosted macOS it took 1.2 to 2.4 s in round 2's six runs. The two other long tests pass `LONG`; this one does not. A runner a little over twice as slow as the slowest seen would turn `verify` red.
  - **F17, Low, open, new.** The body says that at each round 1 commit "a macOS cell was cancelled" and "no job ran and failed". At `e4d3c70` both macOS cells were cancelled, and at all four commits the `verify` job ran and failed at "Check needed jobs". All of it passed on attempt 2.

### Contested

- **F12's severity.** Codex: Medium, because the head table still shows the unguarded rows and E7's text throws on a frozen empty list. This seat: Low, because the rows are labelled as replaced and guarding E7 changes no count.

Issue #97: #97 F15, #97 F20 and #97 F21 are met. Each of the issue's edits passes 667 of 667 at `main` (668 of 668 for the F21 probe) and fails at the head. With the terms left unfrozen, #97 F20's swaps still fail, on the check that commit `c377f22` added. "Closes #97" loses neither F22 nor F23: both are kept on `main` (`docs/reviews/pr-93-pass-2.5.md:64-65`), and Beni's ruling of 17 December leaves them there.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | exit 0 on Node 24.22.2 and 26.13.0 |
| Verify | `pnpm verify` on both Nodes, outside the app's command sandbox | exit 0 on both; 12 of 12 steps; 1,612 tests in 71 files (core 615, plugin-mln 667, store 139, tooling 191); tree clean and data folder empty after each |
| Determinism | the template's `pnpm fixtures:regen` pipeline | exit 0 on Node 24.22.2 |
| Zero network | `pnpm verify:network` | exit 0 on Node 24.22.2 |
| Mutations | one single-occurrence edit at a time, restored after | 225 faults at the head: 199 fail, 26 pass. The 26: F13 (4), F14 (3), F15 (6), the body's fifth limit (5), and edits under Beni's three rulings (8). 75 of 75 boundary edits of `alerts.ts` fail |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | cases 13, disagreements 0 |
| UI matrix | none | N/A: one test file |

Run time of the cross file alone: 6.97, 7.07 and 7.08 s on Node 24.22.2 and 7.18 s on 26.13.0 (the body says 6.85 to 6.91 s). On the hosted runners the same file takes 13.2 to 20.7 s at the head, against 10.7 to 15.5 s on `main`.

Not re-run, and why: the body's figures for earlier heads beyond the ones named here, its "ten runs" of `verify` before each push, and the builder's model check are the builder's claims. Round 1's 51 rows were spot-checked, not all repeated.

## Estimates and model output

None.

## Risks and accepted costs

- The test proves that `alertView` copies the engine's answer at the values it lists. At 70.00% of an initial level, at four or more listed values at once, or through a patched built-in, a wrong copy would pass. The shipped code has none of these.
- The body's fifth limit has no ruling: a tally that counts by a value asked for, only while two or more other fields hold listed values, passes. It is in the test's own tally, not in `alerts.ts`.
- The file takes about 2 seconds longer than on `main` locally, and more on hosted runners.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | yes |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | yes: F1 by `2bc0585` and `e4aec2d`, F7 by `e4aec2d` and `50d4cfb`, F10 and F11 by Beni's rulings |
| Nothing contested | **no**: F12's severity |
| `verify` green at tip; every number re-run | yes: 6 of 6 check runs at the head, and at all thirteen commits |
| No sensitive path, dependency or schema change | **no**: `packages/plugin-mln/**` |
| Every commit cold-read by a non-author vendor (authorship record) | yes: thirteen Claude commits, all read by Codex (six at Pass 1, four at Pass 2, three at the re-read) |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

There is no `docs/reviews/gate-activation.md` on `main`, so shadow mode is on.

## Questions for Beni

1. Merge #100 at `50d4cfb` with F12 to F17 open? (Yes / No) I recommend Yes.
2. Carry F13, F14, F15 and F16 to one follow-up issue? (Yes / No) I recommend Yes: they are about 30 lines in one test file. F12 and F17 are only in the body, so the records PR can state them.
3. Is F12 Medium or Low? (Medium / Low) I recommend Low.
4. Accept the body's fifth limit, a wrong tally that needs two or more other listed values at once? (Yes / No) I recommend Yes.

## Handoff block

Run it from your own keel checkout, on `main`, with Node 24 or later. The private-list check ran in this session with 0 matches.

```bash
gh pr ready 100 --repo BeniCheni/keel
gh pr merge 100 --repo BeniCheni/keel --squash --match-head-commit 50d4cfb27838087b4819a8d8705e30481003a6cd --subject "test(plugin-mln): hold alertView's cross test to the terms and results it was given (#100)" --body-file - <<'MSG'
Closes #97, for its F15, F20 and F21. Only packages/plugin-mln/src/alerts.given.test.ts changes; alerts.ts does not.

The cross test now compares each engine call with the terms alertView was given, checks that each given list of unverified paths is a list, is frozen and names the paths of its state, and hands over frozen terms, closes and calendar. Two controls show that the tallies count what the terms hold, whatever was asked for.

Review: thirteen Claude-authored commits. Codex gave Pass 1, Pass 2 and the re-read of round 2. A fresh Claude session gave Pass 2.5 at 50d4cfb27838087b4819a8d8705e30481003a6cd: verify green on Node 24.22.2 and 26.13.0, Pass M 13 cases and 0 disagreements. Beni ruled on F10, F11 and the 70.00% edits on 2026-12-18. F12 to F17 were open at merge, none High and none in product code. The path is sensitive, so the shadow gate said would escalate and Beni merges.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG
git pull --ff-only
test "$(git rev-parse origin/main)" = "$(gh pr view 100 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" && echo "main is the squash"
test "$(git rev-parse 'origin/main^{tree}')" = c80cd6a98a2b03ae44825dcacf873c3756e53ea2 && echo "tree is the reviewed tree"
git log -1 --format=%B origin/main | grep -c '^Co-authored-by: '
gh issue view 97 --repo BeniCheni/keel --json state --jq .state
pnpm install --frozen-lockfile
KEEL_DATA_DIR="$(mktemp -d)" pnpm verify
```

Expected: "main is the squash", "tree is the reviewed tree", `2`, `CLOSED`, then a green install and `verify ok`. Demo mode is N/A: the README has no demo step yet. If the hosted `verify` on `main` goes red because a macOS or `swift` job never got a runner, that is issue #99, not this change.
