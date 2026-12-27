# Pass 1.5 brief: PR #<N>

Written by the PM on <date, America/New_York> after reading the Pass 1 comment and any rulings from Beni. It becomes `docs/reviews/pr-<N>-pass-1.5.md` in the records PR after the merge: on a PR that posts the full set of seat records, briefs stay off the branch (`SKILL.md`, section 7, Records). The Pass 2 seat receives this brief: Codex on a Claude-built PR, or the Claude Pass 2 seat on a Codex-built PR. The builder receives its rework.

On a PR that runs all six passes, once this brief is written, the PM validates and posts Pass 1.5's seat record and reads it back (`SKILL.md`, section 7, Records): a comment that carries only the record, with no findings and the verdict `brief delivered`. The builder posts a Pass 1.7 record when the round's last fix commit is green and before any cold read of it starts, with an empty list if this brief routes no rework.

## Per finding

| Pass 1 # | Severity | PM disposition (accept / contest / accept and dispute) | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| 1 | | | | no |

Review seats commit no fixes, so every finding that needs a change goes back to the builder as rework. A patch goes in the builder's next fix round, and a finding that needs redesign gets its own short build prompt and a fresh Pass 1, which does not reset the round count. Pass 1.7 is for a PR that runs all six passes: on such a PR the builder records the redesign's commits in a Pass 1.7 record, and the PM runs the validator on the PR's Pass 1.7 comments and `check` before writing that fresh Pass 1's brief (`SKILL.md`, section 7, Before anyone reads new commits). After the fresh Pass 1 on such a PR, Pass 2 records again, and so does Pass 2.5 if it had recorded, whichever vendor built. Each rework commit gets its cold read where `AGENTS.md` (Authorship record) routes it: on a Claude-built PR, the Codex Pass 2 seat; on a Codex-built PR, the Pass 2 seat on a Codex build, or, for rework that Pass 2.5 sends back, the same Pass 2.5 seat. A PR gets at most two rounds of rework (`AGENTS.md`, Rounds).

## Authorship record

The Pass 0 brief's authorship record, extended with every fix commit since. Every commit needs a cold read from a vendor that did not author it; a Claude-authored fix goes to Codex's Pass 2, and a Codex-authored fix goes to a later Claude pass, never to Codex.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| | | |

## Rulings from Beni

<Verbatim, with date. Or "none".>

## Sealed appendix for Pass 2

Pass 1's findings and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each one independently and adds its own read.
