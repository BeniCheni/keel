---
name: keel-pr-review
description: "Run one pass of the keel six-pass review on a pull request. The procedure lives in .claude/skills/keel-pr-review/SKILL.md; this copy points Codex to it so there is one source of truth."
disable-model-invocation: true
---

# /keel-pr-review (pointer)

Follow `.claude/skills/keel-pr-review/SKILL.md` exactly, with its templates in the same folder. `AGENTS.md` owns every rule the procedure applies.

Claude builds slices by default, and Codex builds a slice on Beni's word. On a PR Claude built, Codex runs Pass 1 (on a spec, the plan challenge) and, in a fresh session, Pass 2 on every PR that is not a records PR, a fast-track PR or a spec PR that Beni gives a shorter review, docs-only PRs and other spec PRs included, which gives the cold read of every Claude commit after Pass 1. Review seats commit no fixes: report each finding, and the builder reworks it. Codex never gives the cold read of a commit Codex wrote and gives no review pass on a PR it built: on a Codex-built PR, Claude sessions take Pass 1, Pass 2 and Pass 2.5, and Codex reworks their findings. Codex gives the one cold read of a records or fast-track PR that it wrote none of; if it wrote any of that PR's commits, a fresh Claude session takes it. Take your model and effort from `AGENTS.md` (Seats); if no seat is eligible, stop and escalate.

Every pass that records ends its PR comment with a seat record that elenchus can check, under the Records rules in section 7 of that file: validate the comment with `tools/elenchus/validate.mjs`, post it and, on a PR that runs all six passes, read back with `status` and `check`. The cold read of a records PR, of a fast-track PR, or of a spec PR that Beni gives a shorter review is validated and posted, and is not read back. When Codex builds a PR that runs all six passes, Codex also posts Pass 1.7, the builder's record of its rework, before any cold read of that rework starts. Of elenchus's commands, seats run only `status` and `check`; `prep`, `authorize` and `handoff` are Beni's.
