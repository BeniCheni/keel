# Executive brief: PR #89, Pass 2.5, 2026-12-11 America/New_York

*The PM copied this from the executive brief the Pass 2.5 seat returned in chat with its comment [7625279491](https://github.com/BeniCheni/keel/pull/89#issuecomment-7625279491). The seat posted that comment at 10:25:21 EST on 2026-12-11, at `71dfa8fc5178d16504576bfaf57e8e7d51cf6c0c`. The comment holds the decision, the findings, the as-run list, the Retro and the seat record; this copy adds the sections the seat gave in chat. It leaves out what the comment already holds as the seat's own public record: its header with the seat setup, its findings tables, its "As run" list with the detailed scan account, the Retro and the seat record. Each stays in the linked comment so that one place holds it.*

*Beni's answers to the questions below are the Pass 3 rulings in `pr-89-pass-1.5.md`, "Pass 3 rulings":*
- *Questions 1 and 2: F7, F8 and F9 carried to one issue, #90.*
- *Question 3: "Yes, each state".*
- *Question 4: "Keep it".*
- *Question 5: "Yes, as given".*
- *Question 6: Beni merged #89 at `71dfa8f`, as squash `223780b`.*

*The handoff block below is the one the seat gave. It did not start with `gh pr ready 89`, and #89 was still a draft, so the first two runs of the merge command failed with "Pull Request is still a draft"; after Beni marked it ready the same command ran.*


Every number below comes from a command run in this session at head `71dfa8fc5178d16504576bfaf57e8e7d51cf6c0c`. A number taken from the PR body or a comment is labelled as that seat's claim.

## Decision

Shadow mode: the gate says **would escalate**, and Beni merges. The PR touches a sensitive path (`packages/plugin-mln/**`), and three Highs against the standards are open with both rounds used: the re-read's F7, and this seat's F8 and F9. The verdict is **Not mergeable** while they are open. Issue #87 is met and F1–F6 are closed.

## What ships

- keel's AC8 tests now compare every field `alertView` copies on a final row at 59.99% under the 60.00% barrier. That closes issue #87's F10: a relabel, a par payout or a `3/5` print of that row now fails the gate.
- The metrics copy is held on each side of the barrier, in a final-fixed note and in a live one. On the live note, a first run fires A1 Below at 59.99% and A1 Elevated at 60.00%.
- The row and metrics copies are held one step below, and exactly on, a 95.00% and a 100.00% call level. They are also held one step under a 100.01% call level. All of these cases use synthetic terms the loader accepts.
- No product code, fixture, schema or manifest changes, and payouts are unchanged (Pass M: 13 of 13 agree).
- Still not held: equality at the 100.01% call level (F7), the matured row copy at four boundary ratios (F8), and the live metrics copy at the call ratios (F9).

## The change, drawn

```
packages/plugin-mln/src/alerts.test.ts        +340 / -1, the only file
└─ describe("AC8: alertView copies the engine's results")
   ├─ helpers   liveAt(ratio) · finalAt(ratio, callLevel?) · documented(input, last), now on a document-kind source
   ├─ CASES     11 -> 21 inputs, each compared field by field with the engine
   │    barrier 60.00%  row 59.99% (matured, final-fixed) · metrics 59.99% and 60.00% (final-fixed, live)
   │    call    95.00%  94.99% and 95.00% (final-fixed); 95.00% matured is the golden g04
   │    call   100.00%  99.99% and 100.00% (final-fixed)
   │    call   100.01%  100.00% only (final-fixed)            <- F7: the 100.01% side is not held
   ├─ new tests  loader equality for the two document cases · first-run A1 Below, then Elevated
   └─ kinds list, the one removed line: main's 11 entries kept as a prefix, 10 appended
packages/plugin-mln/src/alerts.ts             unchanged: it copies and decides nothing
```

## Merge danger

- Door: two-way, undone by a revert. The change is test-only: no schema, golden fixture or tag, and no personal data (privacy checks at 0).
- Blast radius: none for users, since no shipped code changes. A bad merge could only loosen or over-fit keel's own AC8 tests.

## What the passes found

### Against the spec

- Pass 1: F1 (High, built wrong). The two document-level metrics cases cited a primary-kind source, which the loader refuses (`docs/specs/s01-terms-schema.md:86`).
- Pass 2: accepted F1 as closed by `21e54f5`.
- Pass 2.5: F1 re-checked and closed: a document-only unverified drop fails 2 tests at each barrier ratio. Issue #87 is met: each of its three edits fails the g06 cases (3, 2 and 2 failed). This seat has no spec findings of its own.

### Against the standards

- Pass 1: F2 (High), the live metrics at 59.99% and 60.00% were not held. F3 (High), the final row one step below a call level. F4 (High), the metrics at those same ratios.
- Pass 2: accepted F1–F4 as closed by round 1. F5 (High): the `1/1` relabel survived under a 100.01% call. F6 (High): the final-fixed metrics at 95.00% were not held.
- Re-read: F5 and F6 closed. F7 (High): equality at the 100.01% call level is not held.
- Pass 2.5:
  - F2–F6 re-checked and closed.
  - F7 reproduced, wider than reported: all 9 edits keyed on `10001/10000` survive, not 2. It is a real gap against `AGENTS.md:88`, but not against the spec.
  - F8 (High), new: the matured row copy at 60.00%, 94.99%, 99.99% and 100.00% is not held, and it reaches A3's result text.
  - F9 (High), new: the live metrics copy at 94.99%, 95.00%, 99.99% and 100.00% is not held. This is copy fidelity alone: no alert reads it.

### Contested

Nothing between vendors. This seat accepts F7 as the re-read gave it. F6, F8 and F9 all rest on a reading of `AGENTS.md:88` that no line of that file states: that each boundary is held in each evaluation state. That reading goes to Beni (question 3).

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | exit 0 on Node 24.22.2 and on 26.13.0 |
| Verify | `pnpm verify` (Node floor and current) | Exit 0 with 12 steps `ok` on each Node (`grep -c '^verify:.* ok$'`). 1,264 tests in 70 files: core 615/22, plugin-mln 319/13, store 139/13, tooling 191/22. After each run, `git status --porcelain --untracked-files=all` printed 0 lines and `KEEL_DATA_DIR` held 0 entries |
| Determinism | `pnpm fixtures:regen && sh -c 'keel_generated_trees="$(pnpm -s fixtures:trees)" && …'` | exit 0 over 3 trees |
| Zero network | `pnpm -s verify:network` | exit 0, and `ok` inside both verify runs |
| Mutations | 76 exact, single-occurrence edits to `alerts.ts`, each on the plugin suite (Node 24.22.2) | 59 killed and 17 survived (F7: 9, F8: 4, F9: 4). Five survivors also pass `pnpm verify` (exit 0, 12 steps). 12 of the body's 32 rows, run with its exact text, reproduce their counts. The nine fix entries, tried in the clone and restored: 346 of 346 pass, and all 17 survivors fail |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | 13 cases, 0 disagreements; no change to `tools/reference`, `fixtures` or the engine's sources |
| UI matrix | n/a | N/A: no UI in the diff |
| Scope | `git diff --name-status e1ff66d...71dfa8f` | Only `M packages/plugin-mln/src/alerts.test.ts`, +340/−1. The one removed line is the kinds list (main's 11 entries are an exact prefix of the head's 21). The `*.honesty.test.ts` diff is 0 lines; the manifest and lockfile diff is 0 files |
| CI | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` on all 10 commits | 6 of 6 `success` on each, `run_attempt` 1 on every run |
| Privacy | tripwire count-only driver; `private-scan-89.sh` | 0 in every class and every source; the owner's list check found 0 lines per source, exit 0; both planted controls passed |

Not re-run, and why:
- 20 of the body's 32 rows with the body's exact text. Their findings' mutants ran in this seat's own wording.
- The engine mutants M7, X5 and Z5, which touch the engine, not the adapter.
- Mutants and witnesses on Node 26. The gate ran on both Nodes.
- The other seats' models and efforts, which come from the briefs and comments.
- Demo mode and the UI matrix are N/A.

## Estimates and model output

None.

## Risks and accepted costs

- If #89 merges with F7–F9 open, keel's tests still let a planted edit to `alertView`'s copy pass at those cells. Such an edit is keyed on a ratio, a state or both. The adapter itself is unchanged and copies every field, so no shipped behaviour is wrong today.
- The 100.01% call level exists only in this PR's tests. S01 allows any call level from 1 to 20000 basis points.
- One case per cell does not close the class: each new level or state adds cells. With all nine fix entries in place, a matured-only edit at 100.01% still passes 346 of 346. A generated test that compares field by field over (state × boundary ratio × call level) would close it for the levels that exist, at roughly 40 lines.
- Four inputs on `main` still pair status `document` with the primary `supplement` source (`alerts.test.ts:438, 1271, 1318, 1385`). They are out of scope here, and Pass 2 listed them as a cleanup.
- AC8's text names five golden cases; the PR adds more on issue #87's word. That is a later editorial change to the spec.

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Yes |
| Verdict mergeable, every High closed (fix commit with a failing-first test, or for a High outside tracked files, a recorded remediation check plus Beni's confirmation) | No: F7, F8 and F9 (High) are open; verdict Not mergeable |
| Nothing contested | Yes |
| `verify` green at tip; every number re-run | Yes: CI `verify` is `success` at `71dfa8f`, and every number here was re-run in this session |
| No sensitive path, dependency or schema change | No: `packages/plugin-mln/**` is sensitive; no dependency or schema change |
| Every commit cold-read by a non-author vendor (authorship record) | Yes: all 10 commits are Claude's, and Codex read them (Pass 1: 4, Pass 2: 4, re-read: 2) |
| Gate verdict | would escalate |
| Beni's decision (filled after) | |

## Questions for Beni

1. F7 (High; the equality side of the 100.01% call level): carry it to a follow-up issue instead of a third round on #89? Yes / No
2. F8 and F9 (High; the matured row cells and the live metrics cells): carry them to that same issue? Yes / No
3. Does "each boundary" in `AGENTS.md:88` mean each boundary in each evaluation state, as F6, F8 and F9 assume? Yes / No
4. Keep `e67bdd4`, the metrics copy's 60.00% side, which "Yes, in #89" does not name? Yes / No
5. Do the seven rulings stand as the PM's briefs quote them? Yes / No
6. Merge #89 at `71dfa8f` once 1 to 3 are ruled? Yes / No

## Handoff block

```sh
# Merge, for Beni to run. Shadow mode; the reviewed head is pinned.
gh pr merge 89 --repo BeniCheni/keel --squash --match-head-commit 71dfa8fc5178d16504576bfaf57e8e7d51cf6c0c \
  --subject "test(plugin-mln): hold alertView's copies on each side of the barrier and call levels (#89)" \
  --body-file - <<'MSG'
Closes #87.

alertView's AC8 tests now compare every copied field on a final row at 59.99% under the 60.00% barrier (issue #87, F10). They also hold the row and metrics copies on each side of the barrier, in final-fixed and live notes, with a first run firing A1 Below and then Elevated; on each side of a 95.00% and a 100.00% call level; and one step under a 100.01% call level. Every case uses synthetic terms the loader accepts. Only packages/plugin-mln/src/alerts.test.ts changes (+340/-1). Its one removed line is the frozen kinds list, whose 11 entries stay a prefix of the new 21. No product code, fixture, schema or manifest changes.

Review: all ten commits are Claude-authored. Codex gave Pass 1 (F1-F4, High), Pass 2 (F5 and F6, High) and the round 2 re-read (F7, High), and rounds 1 and 2 closed F1-F6. A fresh Claude session gave Pass 2.5 (F8 and F9, High). F7, F8 and F9 went to Beni at Pass 3. packages/plugin-mln/** is a sensitive path, so the shadow gate said would escalate and Beni merges.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG

# After the merge, in a clone of keel
git fetch origin && git switch main && git pull --ff-only
test "$(gh pr view 89 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid)" = "$(git rev-parse origin/main)" && echo "origin/main is the squash commit GitHub recorded"
test "$(git rev-parse 'origin/main^{tree}')" = 13334ece08d4674eb50a59ee7e7b78671ebbb3a7 && echo "squash tree equals the reviewed head's tree (holds while the base is still e1ff66d)"
pnpm install --frozen-lockfile && pnpm verify
gh api "repos/BeniCheni/keel/commits/$(git rev-parse origin/main)/check-runs" --jq '[.check_runs[] | "\(.name) \(.conclusion)"]'
# Demo mode: N/A. The README has no demo step yet, so never report it green.
```