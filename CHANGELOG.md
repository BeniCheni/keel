# Changelog

All notable changes to keel are recorded here. Versions follow semver. Dates are in America/New_York.

## [Unreleased]

### Added

- `AGENTS.md` (the owning rules file) and a `CLAUDE.md` that imports it.
- The `/keel-pr-review` skill with its PR comment, executive brief, Pass 0 and Pass 1.5 templates, and a pointer copy for Codex and Cursor.
- Specs for S00 (repo tooling) and S01 (terms schema 0.1 and strict loader).
- `README.md`, `DISCLAIMER.md`, `SECURITY.md`, `.gitignore`, and the `docs/` index.
- ADR-0001 to ADR-0008 in `docs/adr/`, recording the Milestone 1 architecture.
- Spec for S00.1 (tooling hardening), ruled to build before S01.
- `docs/proposals/0001-product-research.md`: the scrubbed product research (personas, user stories, chart and alert catalogs, UX direction, Milestone 1 specification), with every detail of the owner's holding removed.

### Changed

- `AGENTS.md`: `main` moves only by a pinned PR squash merge; the `main` ruleset now also requires the `verify` check and allows squash merges only. Records PRs (only `docs/reviews/**` and their index rows) need no review passes and write no records of their own. Builders push the next commit only after CI is green on the last. Follow-up slices may be numbered `sNN.M`.
- The review skill's handoff block spells every `Co-authored-by` trailer out in full, resolved in the reviewed clone (idea 8).
- `AGENTS.md` and the review skill: the Pass 2.5 seat is a fresh Claude session, not the PM, by Beni's ruling of 2026-11-15. The Seats and Workflow tables and the skill now agree, and the Planner row adds the design Executive Handoff Brief and the Pass 2.5 seat's prompt, and drops the Pass 2.5 and executive briefs (PR #38's Pass 2.5 finding 6).
- `AGENTS.md` and the review skill, by Beni's rulings of 2026-11-22: Codex holds the Builder seat, and Codex's pin moves from GPT-6.1 Sol to GPT-6.2 Sol. On a Codex-built PR, Claude takes Pass 1, a second fresh Claude session takes Pass 2, review seats commit no fixes, Codex reworks their findings, and the same Pass 2.5 seat re-runs to read rework its findings cause. Cursor on Grok 4.7 Medium builds, or takes that Pass 2, only on Beni's word for the PR, and takes Pass 2 only outside sensitive paths and engine code, after a shadowed trial; it keeps the records and fast-track cold read and merge logistics. New seat-conduct rules; every review comment ends with a seat record; a merge-line PR is a records PR; rulings are cited as R52.6; the PM appends ideas rows.
- `AGENTS.md`: the Fable pins move from Fable 5.1 to Fable 5.2: Pass 1 Extra and Pass 2.5 High on sensitive-path PRs, by Beni's ruling of 2026-11-11. The fallbacks and Codex's pin are unchanged.
- `AGENTS.md`, the review skill and the README, by Beni's rulings of 2026-11-29: Claude holds the Builder seat (Fable 5.2 High on sensitive-path slices, Opus 5.5 Extra High otherwise) and Codex builds on his word (GPT-6.2 Sol High). On a Claude-built PR, Codex gives Pass 1 (GPT-6.2 Astra Extra High on sensitive-path PRs, Sol High otherwise) and Pass 2 (Sol High), review seats commit no fixes, a sensitive-path build on Fable 5.2 gets an Opus 5.5 pre-read that is not a pass (a build Beni starts on Opus gets none), and Pass 2.5 never runs on the builder's model. A PR gets at most two rounds of rework. A merge line rides in the next records PR, and records and fast-track cold reads are pinned (idea 96). Cursor's seats are dropped. A usage limit pauses a seat on its model, and a Fable cold review outranks a Fable build.
- `AGENTS.md`, the review skill and `GLOSSARY.md`, by Beni's rulings of 2026-12-01: a review comment's findings split into "Against the spec" and "Against the standards", the spec group first and neither ranked against the other, and the executive brief's findings follow the same split. The brief gains "The change, drawn" and "Merge danger" after "What ships". Each Retro lesson is marked *check* or *standard*. `AGENTS.md` points to `GLOSSARY.md`. Two findings that ruling R65.10 left for a follow-up are fixed: a round before Pass 2.5's first run has no Pass 2.5 re-run (P25-1), and the PR comment asks a review seat for the smallest change, not a fix commit or a post-fix SHA (P25-2). The glossary's elenchus term-link labels match the case of their entry headings. The review templates also carry rules that PR #71's two rounds of rework added, among them: the Pass 0 brief has a "Requirement lines" bullet for the build-prompt lines and rulings that no tracked file holds; "the spec" means the requirement lines a seat can quote, each quoted from its source; a later pass keeps the number of each finding it carries and numbers its own from the next unused number; the executive brief's Pass 2.5 lines take that seat's own findings; and a disclosure of personal data is a one-way door. `AGENTS.md` now names the Pass 0 brief, not only its sealed appendix, as the only channel between the PM session and the Pass 1 session (R71.9).
- `AGENTS.md`, by Beni's ruling of 2026-12-11: the Pass 1 reviewer on a sensitive-path PR that Claude builds moves from GPT-6.2 Astra to GPT-6.3 Astra. The effort is unchanged at Extra High.
- `AGENTS.md` and the review skill, by Beni's ruling of 2026-12-16 (R93.11): PR #93 gets a third round of rework, limited to F15 to F19 from the re-read of its second round, before Pass 2.5. The ruling changes the cap for no other PR.
- `AGENTS.md` and the review skill: three rules Beni had ruled that neither file held. By his ruling of 2026-12-20, no seat re-runs or cancels a CI job, and the PM re-runs one only on Beni's word; his ruling of 2026-12-05 forbade it for the records seat. By his ruling of 2026-12-11 at PR #89's Pass 3, each boundary has its killed mutant in each evaluation state (live, final-fixed, matured). By his ruling of 2026-12-20, under Severity, Listed values: where a PR's body lists the values its test covers and the combinations it does not cross, a mutant that survives only at a value off that list, or only on a combination listed as left out, is a finding of at most Medium, and the boundaries `AGENTS.md` names must be on the list. That limit was PR #93's alone by his rulings of 2026-12-12 and 2026-12-14, and reached PR #100 by his rulings of 2026-12-18.
- S00 repo tooling merged as squash commit `e9ab4ba` (PR #3). Its `Co-authored-by: Cursor <>` trailer is empty by a handoff-block error; Cursor authored the slice's two build commits, `8b9dfee` and `3c8b544`. Beni ruled to record this rather than rewrite `main` (`docs/reviews/pr-3-pass-2.5.md`).

### Deliberately not done

- No product code; S00 is the first code slice.
- The product research is not committed, because it names a real holding; a scrubbed copy is planned for `docs/proposals/`.
