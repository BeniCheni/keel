# Executive brief: PR #93, Pass 2.5, 2026-12-16 America/New_York

*The PM copied this from the executive brief the Pass 2.5 seat returned in chat with its comment [7793350618](https://github.com/BeniCheni/keel/pull/93#issuecomment-7793350618). The seat posted that comment at 21:54:38 EST on 2026-12-16, at `6de67fac12e9a26597a05488ba99e2e5509573b4`. The comment holds the decision, the findings tables, the as-run list, the Retro and the seat record; this copy is the brief as the seat gave it in chat, with its handoff block, below the heading. The PM changed two things when it gave Beni the handoff block, and neither is in this copy: it added `gh pr ready 93` before the merge, because #93 was a draft, and it named issue #97 in the squash message. Beni merged with GitHub's default squash message instead. See "Merged" in `reviews/pr-93-pass-1.5.md`.*

Every number below comes from a command run in this session, at `6de67fac12e9a26597a05488ba99e2e5509573b4` in a fresh clone (`~/code/keel-pr93-pass25`). Where a number is taken from the PR body or a comment, it is labelled as that seat's claim.

## Decision

Shadow mode: the gate says **would escalate**, and Beni merges. Two reasons:

- the PR touches a sensitive path (`packages/plugin-mln/**`);
- four Mediums (F15, F20, F21, F22) and one Low (F23) stay open for Pass 3, and F21's severity is contested.

No High is open. The verdict is **Mergeable after fixes**.

## What ships

- keel's alert adapter, `alertView`, is now held to the engine at each boundary in each state. The grid has 105 real-engine cells: five moments × call levels 95.00%, 100.00% and 100.01% × worsts at 59.99%, 60.00%, 94.99%, 95.00%, 99.99%, 100.00% and 100.01%. Five provenance cells and a sixth cell, with a next event that is not evidenced, bring it to 111.
- A second test gives `alertView` chosen engine results. It meets every two and every three listed values of eighteen fields in one view (15,727 twos, 725,162 threes), with four full crosses, in about 4.5 s.
- No product code changes. `alertView` copied every field before this PR and still does. The PR adds proof, not behaviour.
- The tests still do not promise four or more values at once outside the named crosses. They also cannot see which terms the engine was handed, only that both engine calls got the same terms (F20).

## The change, drawn

```
packages/plugin-mln/src/
├── alerts.ts                 unchanged (blob 8a9f658 on main and head)
├── alerts.test.ts            +176/−1   real engine
│     GRID (5 moments × 3 call levels × 7 worsts = 105)
│     PROVENANCE (5, barrier.level at document) + UNEVIDENCED_NEXT (1)
│     CASES += 111; the kinds list extended (main's 21 entries kept as a prefix)
└── alerts.given.test.ts      +1,884 (new)   engine mocked
      vi.mock("./engine.ts") → GIVEN results + call-time snapshots (Passed)
      viewed(): isView(view, expected) ∧ calls checked ∧ agree(one.passed, other.passed) → see() fills SEEN
      crosses: 2,272,680 · 8,200 (12,103,200 row copies) · 118,800 · 60,516 views
      count test: 15,727 twos, 725,162 threes; 333 and 39,150 cannot exist
```

## Merge danger

- Door: two-way. Two test files are added or changed, and a revert undoes them. No schema, golden fixture, tag or product line is touched.
- Blast radius: test time and CI only. The plugin suite grows from 319 tests on `main` (the body's claim) to 667. The new file's tests sum to 4.36–4.58 s here, against the 10 s limit. A wrong merge cannot change an alert anyone sees.

## What the passes found

### Against the spec

- Pass 1: none.
- Pass 2: F10, High, partial. Row indexes were tied to a row's core fields, so a wrong outcome passed at a call boundary (S05 AC8, "The adapter decides nothing"). Closed in round 2.
- Pass 2: F11, High, partial. A listed provisional state and a March combination were missing (ruling 5, "crosses every copied field"). Closed in round 2, the March edit within ruling 9.
- Pass 2.5: both re-checked closed. `own-index` fails 2 tests, `own-date-status-index` 4 and `own-schedule` 4. This seat's own four-value March edit (2028-03-01, a next call event, a document barrier, 59.99%) fails 4. No new finding against the spec.

### Against the standards

- Pass 1, F1–F5 (High): copy edits survived at cells no case held: the paths list, an unavailable evaluation's metrics, an older close's date, the last member's ticker, and call-level relabels.
- Pass 1, F6–F9 (Medium): a matured final at 94.98%; named cases with wrong closes; stale throw counts in the body; the removal order. All nine were closed in round 1.
- Pass 2, F12–F14 (Medium): a hidden own field; tallies filled by nominal visits; a misnamed commit and "calendar day". Closed in round 2.
- Re-read of round 2: F15 (High) decoded a `-1` index as none. F16–F18 (Medium) were terms read after the call, an inherited field, and the all-rows joint understated. F19 (Low) was the fourth test's title. Round 3 closed F16–F19 and part of F15.
- Re-read of round 3: F15 still open, because string paths pass. New, all Medium: F20, the two calls are compared with each other; F21, the evaluation's paths are not checked frozen; F22, body line 267. Beni ruled F15 Medium at about 15:57 EST.
- Pass 2.5, prior findings: F1–F14 and F16–F19 re-checked closed by this seat's rewrites, among 192 faults, 182 of which fail.
- Pass 2.5, F15: reproduced, and recorded Medium. The metrics' empty list given as `""`, and the evaluation's paths as `"y"`, pass 667/667 with typecheck 0. No edit of `alertView` reaches it, because the given lists are the test's own, deep-frozen. This seat finds no reason for High that the ruling did not weigh.
- Pass 2.5, F20: reproduced, and sharper than the re-read's own swap. A primary↔user swap of the barrier status for both calls, at barrier 7000 on 2028-01-14 and restored before the view, passes 667/667. A real-engine witness case shows its effect. A primary 70% barrier reads unverified (`['barrier.level']` against the engine's `[]`), and a user-entered one reads verified (`[]` against `['barrier.level']`). A one-way change, or a change for one call only, fails. Medium by the Severity table: a surviving mutant off a numeric boundary.
- Pass 2.5, F21: reproduced. It passes 667/667, and fails 6 tests at `:619` without the push. No `alertView` edit can reach it at the head, because `frozen()` at `:387` freezes every given list. This seat reads it Low.
- Pass 2.5, F22: reproduced. An `asOf` edit at an unnamed five-value tuple fails 3 tests, so the run crosses combinations the body says are "not crossed". Medium.
- Pass 2.5, F23 (new, Low): body lines 5 and 42 went stale after the head. #96 adds a third file to `8eb0a73..origin/main`, and Beni has since ruled on F15. No change is needed before merge.

### Contested

- **F21's severity.** Codex's re-read of round 3 rated it Medium, because the check reads `evaluation.unverified` after the call without `fixed()`. This seat rates it Low: at the head every given list is deep-frozen at `alerts.given.test.ts:387`, so no `alertView` edit can change one, and the gap needs a plant in the test's own data. The PM's Pass 1.5 brief leaned Low. Beni rules (question 2).

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `CI=true pnpm install --frozen-lockfile` | exit 0 on Node 24.22.2 and 26.13.0 |
| Verify | `pnpm verify` (Node floor and current) | exit 0 on both, 12 steps `ok`. Tests: core 615 in 22 files, plugin-mln 667 in 14, store 139 in 13, tooling 191 in 22. `git status --porcelain --untracked-files=all` 0 lines; `ls -Aq "$KEEL_DATA_DIR"` 0 entries |
| Determinism | the skill's command | exit 0 over 3 trees (`pnpm -s fixtures:trees`) |
| Zero network | `pnpm -s verify:network` | exit 0 |
| Mutations | `pnpm exec vitest run --config vitest.config.mjs --reporter=json src/alerts.given.test.ts src/alerts.test.ts`, one fault at a time; survivors on the whole suite and `pnpm verify:typecheck` | 192 faults: 182 fail, 10 pass. The 10: A16, C1 (typecheck exit 1, TS2339), the body's surviving four, F19's plant, F15 ×2, F20 ×3, F21 ×1 |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | cases 13, disagreements 0 |
| UI matrix | n/a | N/A: two test files, no UI. Demo mode N/A, not green |

Other re-runs:

- **Run time.** `alerts.given.test.ts` alone, three runs on each Node, summed test durations: 4.47, 4.47 and 4.58 s on 24.22.2, and 4.42, 4.36 and 4.54 s on 26.13.0. Each run passed 12/12.
- **Own coverage witness.** It confirms every count in the body's "What it crosses": 2,272,680, 8,200, 118,800 and 60,516 views; 15,727 and 725,162 met; 333 and 39,150 that cannot exist; 9,522,846.
- **Issue #90.** All 17 of its edits fail. 16 fail at a grid cell of their own value and state. The 100.01% paths edit fails in the cross file only.
- **Hard rule 3.** The one removed line is the kinds list. Its 21 entries are an exact prefix at all 14 commits read, and `*.honesty.test.ts` is untouched.
- **Authorship.** 12 commits, all `Claude <noreply@anthropic.com>`. There is no Codex commit, so no Codex cold read is owed.
- **CI.** At the 10 commits from `1ec9db5` to `aaa5f5e`, 6 of 6 check-runs passed. At `80db8b7`, `swift` was cancelled and `verify` failed. At `6de67fa`, at 16:34 EST, three cells and `swift` passed, `cell (macos-latest, node 24)` was cancelled and `verify` failed. Beni re-ran the cell; at 21:53 EST, before posting, all six check-runs were `completed success` (`verify` at 02:52:53Z, 17 Dec UTC).

Not re-run, and why:

- the body's per-commit test counts other than the head's 667;
- the builder's own control sets (385, 188, 141 and so on), its 300 random fours, and its `same` against `isView` timing: this seat ran its own 192 faults;
- the faults on Node 26.13.0: the gate ran on both Nodes;
- `pnpm verify` on the squash tree: a post-merge check, below.

## Estimates and model output

None. The run times are measurements on one machine under its own load: a load average of about 4.3–6 here.

## Risks and accepted costs

- **F20 is the one open gap with an effect.** The mocked test cannot tell which terms the engine was handed. Only the real-engine grid would notice an adapter that changed them, and only where the grid has cases: barrier 6000, mostly at `primary`, and the six `document` cells. Its fix is small: compare each call with the terms at entry.
- **F15, F21 and F22 are test robustness and wording.** No edit of `alertView` can reach F15 or F21 at the head, and F22 is a sentence in the body.
- **`main` moved during review, in docs only** (#92, #94, #96: `AGENTS.md`, `CHANGELOG.md`, the review skill). The squash tree will be `59da1e4`, not the head's `1e90a3e` (`git merge-tree --write-tree e9f583e 6de67fa` exits 0), so `pnpm verify` runs again on the squash commit.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | yes |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | yes: Mergeable after fixes; no High open (F15 Medium by Beni's ruling) |
| Nothing contested | no: F21's severity (Codex Medium, Claude Low) |
| `verify` green at tip; every number re-run | yes: hosted `verify` `completed success` at `6de67fa` after Beni's re-run of the macOS Node 24 cell; every number in this brief re-run, the rest listed above |
| No sensitive path, dependency or schema change | no: `packages/plugin-mln/**`; no dependency, no schema |
| Every commit cold-read by a non-author vendor (authorship record) | yes: 12 Claude commits; Codex gave Pass 1 (to `325c76a`), Pass 2 (to `aaa5f5e`), the re-read of round 2 (`80db8b7`) and the re-read of round 3 (`6de67fa`) |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. Carry F15, F20, F21, F22 and F23 to one follow-up issue? (Yes / No)
2. Is F21 Low? (Yes / No; No keeps Pass 2's Medium)
3. Merge #93 at `6de67fa`? (Yes / No)

## Handoff block

````sh
# 1. Before merging: the pins, and verify still green at the head.
git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/s05/issue-90
#    expect e9f583ef8723be150c5c27e12a1284fb0a0019e5 refs/heads/main
#    and    6de67fac12e9a26597a05488ba99e2e5509573b4 refs/heads/s05/issue-90
gh api repos/BeniCheni/keel/commits/6de67fac12e9a26597a05488ba99e2e5509573b4/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
#    expect verify completed success

# 2. The squash message, as literal text.
cat > "${TMPDIR:-/tmp}/pr93-squash.txt" <<'MSG'
Hold alertView's copies at each boundary in each state, and on given engine results crossed (#90).

alerts.test.ts compares every field of alertView's view with the real engine on 111 cells: a grid of 5 moments x call levels 95.00%, 100.00% and 100.01% x worsts at 59.99%, 60.00%, 94.99%, 95.00%, 99.99%, 100.00% and 100.01% (105), five cells with barrier.level at document, and a sixth with a next event that is not evidenced. The frozen kinds list is extended, its 21 entries kept as an exact prefix. alerts.given.test.ts (new) feeds alertView chosen engine results and meets every two and every three listed values of eighteen fields in one view (15,727 and 725,162), with four full crosses. No product line changes: packages/plugin-mln/src/alerts.ts is main's.

Review: twelve Claude-authored commits. Codex gave Pass 1 (F1 to F9), Pass 2 (F10 to F14) and the re-reads of rounds 2 and 3 (F15 to F22); a third round ran on Beni's ruling of 2026-12-16, which also ruled F15 Medium. A fresh Claude session gave Pass 2.5 at 6de67fac12e9a26597a05488ba99e2e5509573b4: verify green on Node 24.22.2 and 26.13.0, Pass M 13 cases and 0 disagreements, 192 faults of which 182 fail. F15, F20, F21 and F22 (Medium) and F23 (Low) were open at merge, for Beni's Pass 3. main moved during review in docs only (#92, #94, #96). The path is sensitive (packages/plugin-mln/**), so the shadow gate said would escalate and Beni merged.

Closes #90.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG

# 3. The merge, pinned to the reviewed head.
gh pr merge 93 --repo BeniCheni/keel --squash --match-head-commit 6de67fac12e9a26597a05488ba99e2e5509573b4 --subject "test(plugin-mln): hold alertView's copies at each boundary in each state, and on given results crossed (#93)" --body-file "${TMPDIR:-/tmp}/pr93-squash.txt"

# 4. After the merge.
git switch main && git pull --ff-only
gh pr view 93 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid
git rev-parse origin/main            # must equal the mergeCommit above
git rev-parse 'origin/main^{tree}'   # expect 59da1e4cd1356fab40a24a0358f41a03df56fb4e unless main moved again

# 5. The three green checks, on the squash commit (main moved during review, so its tree is not the head's).
CI=true pnpm install --frozen-lockfile && pnpm verify   # Node 24.22.2, then 26.13.0
# demo mode: N/A (the README has no demo step), never reported green
````
