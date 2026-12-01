# Pass 1.5 brief: PR #<N>

Written by the PM on <date, America/New_York> after reading the Pass 1 comment and any rulings from Beni. Save as `docs/reviews/pr-<N>-pass-1.5.md`. The Pass 2 seat receives this brief: Codex on a Claude-built PR, or the Claude Pass 2 seat on a Codex-built PR. The builder receives its rework.

## Per finding

| Pass 1 # | Severity | PM disposition (accept / contest / accept and dispute) | Reason | Rework for the builder? |
| --- | --- | --- | --- | --- |
| 1 | | | | no |

Review seats commit no fixes, so every finding that needs a change goes back to the builder as rework. A patch goes in the builder's next fix round, and a finding that needs redesign gets its own short build prompt and a fresh Pass 1, which does not reset the round count. Each rework commit gets its cold read where `AGENTS.md` (Authorship record) routes it: on a Claude-built PR, the Codex Pass 2 seat; on a Codex-built PR, the Pass 2 seat on a Codex build, or, for rework that Pass 2.5 sends back, the same Pass 2.5 seat. A PR gets at most two rounds of rework (`AGENTS.md`, Rounds).

## Authorship record

The Pass 0 record, extended with every fix commit since. Every commit needs a cold read from a vendor that did not author it; a Claude-authored fix goes to Codex's Pass 2, and a Codex-authored fix goes to a later Claude pass, never to Codex.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| | | |

## Rulings from Beni

<Verbatim, with date. Or "none".>

## Sealed appendix for Pass 2

Pass 1's findings and the builder's fixes are suspicions to re-derive, not conclusions. The Pass 2 seat reproduces or disproves each one independently and adds its own read.
