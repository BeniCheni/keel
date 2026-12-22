# Review (Pass <1 or 2>): <one-sentence verdict>

Verdict: <mergeable | mergeable after fixes | not mergeable>. An open High makes the verdict "not mergeable". A High in tracked files closes with a fix commit and a test that fails without it; a High outside tracked files closes with a recorded remediation check plus Beni's confirmation.

- Head SHA reviewed: `<sha>`; date: <YYYY-MM-DD, America/New_York>
- Seat: <Claude Code | Codex>, model <name and effort>, fallback used: <no | yes, why>
- This session holds no other seat on this PR: <yes>
- Fresh clone: <yes>; `KEEL_DATA_DIR` pointed at an empty temp directory: <yes>
- Before reading (Pass 2 and Pass 2.5): the validator on the PR's Pass 1.7 comments at this head <accepted | refused only for a reason Beni ruled on, quoted here>; `check` <printed no `FAIL` | printed only the `finding-carry` that Records allows | printed a `FAIL` Beni ruled on, quoted here>
- Commits given their cold read here (Pass 2): <full SHAs | none>. They go here, never in the seat record's `commits`
- Baseline: <tests run / passed / failed> on Node <floor> and <current>; `pnpm verify` <green | red>
- Diff: <files changed, insertions, deletions> against `origin/main`; `verify` run: <link and result>
- Sensitive paths touched: <none | list>

Keep the prose short: one or two lines per finding plus the as-run list. Long evidence goes in the seat record's evidence fields.

## Findings

Two groups, the spec group first. Neither group is ranked against the other: severity stays per finding. One numbered sequence runs through both groups of the comment, and it is the seat record's numbering, where finding 3 is `F3`; the seat record records no group. A later pass keeps the number of each finding it carries, and numbers its own findings from the next unused number, across both groups. Where a Pass 1.5 brief is written, it keeps Pass 1's numbers. "The spec" means the requirement lines a seat can quote: the PR's slice spec in `docs/specs/` and its build prompt, or the build prompt alone on a PR without a slice spec, and Beni's rulings on the PR. A seat quotes such a line from its source: the slice spec itself, a tracked record, or a PM brief (Pass 0 or Pass 1.5) that quotes it word for word. The PM's own summary of scope is not a spec line. On a spec PR the draft under review is not a spec line either, so the PR counts as one without a slice spec; where it amends an approved spec, the approved text still in force is a spec line. A finding that rests on a line of the spec goes under "Against the spec": it names its kind (missing or partial, scope creep, or built wrong) and quotes that line; for scope creep, that is the scope line or non-goal the change goes beyond. Every other finding goes under "Against the standards", which are `AGENTS.md` and the skill's checks; on a PR with no line of the spec to quote, as on a records PR, that is every finding. Write "none" under a group with no findings.

### Against the spec

| # | Severity | Kind (missing or partial / scope creep / built wrong) | Finding (one sentence, file:line) | Spec line (quoted, with its source) | How verified (command, SHA or number) | Smallest change |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | High / Medium / Low | | | | | |

### Against the standards

| # | Severity | Finding (one sentence, file:line) | How verified (command, SHA or number) | Smallest change |
| --- | --- | --- | --- | --- |
| 2 | High / Medium / Low | | | |

## Pass 1 findings adjudicated (Pass 2 only)

| Pass 1 # | Disposition (accept / contest / accept and dispute) | Evidence |
| --- | --- | --- |

## Pass M (Pass 2, engine PRs only)

Command: `python3 tools/reference/payoff.py fixtures/golden/`. Cases compared: <n>. Disagreements: <n, each listed as a finding>.

## Killed as unreproducible

| Lead | What was tried | What was observed |
| --- | --- | --- |

## Mutations run

| Claim | Mutation | Suite result | Died for the right reason? |
| --- | --- | --- | --- |

A surviving mutant is a finding. Rate it by `AGENTS.md` (Severity), Listed values included: High on a boundary, Medium off one, and Medium where Listed values limits it.

## Privacy sweep

| Pattern class | Hits |
| --- | --- |
| CUSIP (check-digit valid, not allowlisted) | |
| Account identifier | |
| SSN pattern | |
| Street address | |
| Email (non-noreply) | |
| Price file without synthetic header | |

Matched values are never printed.

## Human-review resolutions

<How each item a human raised was addressed, and where it is recorded.>

## Deliberately not done

| Item | Why | Rough size |
| --- | --- | --- |

## As run

<Every command run, with the count it produced and how the count was made. Anything not run, and why.>

## Retro

Mark each lesson in these two lines *check* or *standard*. A mechanical lesson becomes a check: a test, a lint rule or a workflow step. A judgement lesson becomes a standard: written text. When in doubt, it becomes a check. The mark says what the lesson becomes when it is taken up; it does not take it up.

- Caught: <one line> (*check* | *standard*)
- Missed or wasted: <one line> (*check* | *standard*)

## Seat record

The rules are in `SKILL.md`, section 7, Records: what goes in the record, then validate, post and read back. The comment holds this one `json` block and no other.

```json
<the seat record, valid under schema v1.2 and accepted by tools/elenchus/validate.mjs before posting; nothing follows this block>
```
