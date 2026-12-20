# Pass 0 brief: PR #105 (S00.3 seat records, spec)

Written by the PM on 2026-12-20 (America/New_York), from a fresh read of the PR at `b986e24`. The same Claude session wrote the spec and this brief, so Codex's reads are the cold reads. The brief is in the PR, in the commit after `b986e24`, so its own row in the authorship record gives the command that finds it.

## Seat for Pass 1

Codex, GPT-6.2 Sol High, a fresh session. `AGENTS.md` gives Codex Pass 1 on a Claude-built PR, every spec PR included, and on a spec PR that pass is the plan challenge. PR #105 touches no sensitive path, so the pin is Sol High. The seat has no fallback: if it is unavailable, stop and escalate.

## Seat for Pass 2, and the review depth

None, by Beni's ruling below (R105.1): after Pass 1, Codex re-reads each fix commit until one finds the spec mergeable, with no Pass 2 or Pass 2.5. He gave the S04 and S05 specs the same depth (R60.3, R80.1). The build PR, a sensitive-path PR, gets the full passes and its own Pass 0 brief.

## Scope

- Spec: `docs/specs/s00.3-seat-records.md`, new. Design brief: none (no UI).
- Requirement lines: Beni's rulings of 2026-12-20, quoted under "Beni's rulings" below.
- Builder of this PR: the PM (Claude, Opus 5.5 Extra High). Builder of the slice, once this spec and PR #103 merge: Claude Code on Fable 5.2 High, with the pre-read on Opus 5.5 Extra High.
- Sensitive paths touched: none (`git diff --name-only origin/main...HEAD -- packages tools schemas fixtures .github AGENTS.md CLAUDE.md .claude .agents docs/providers apps` prints nothing). The build the spec describes touches `AGENTS.md`, `.claude/skills/**` and `.agents/skills/**`.
- Release: no. New dependencies: none in this PR. The build adds one, elenchus at a pinned commit (the spec's Dependencies).
- Bootstrap path: no. `verify` applies. Mutations and Pass M are N/A: no code, test or fixture changes.
- Files: `docs/specs/s00.3-seat-records.md`, `docs/README.md` (this PR's row) and this brief.

## Authorship record

From `git log --format='%h %an' origin/main..HEAD`.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `b986e24`, the spec and its index row | Claude | Codex, Pass 1 |
| The commit that adds this brief (`git log --diff-filter=A -1 --format='%h %an' -- docs/reviews/pr-105-pass-0.md`) | Claude | Codex, Pass 1 |

The second commit also puts this PR's number and this brief in the index row.

## Fast-track

Not allowed. `AGENTS.md` gives every spec PR the plan challenge.

## Beni's rulings

The PM put these questions to Beni on 2026-12-20 in its own session, which Codex cannot see. He answered each by the card's recommended option. Two bind the second stage only.

- **"Add pass (Recommended)"**, to how elenchus learns of the builder's rework between Pass 1.5 and Pass 2: a writing pass of the builder's, such as 1.7.
- **"Two stages (Recommended)"**, to how the adoption is cut: the pin, the configuration and the records first; the gate second.
- **"Sensitive only (Recommended)"**, to which PRs the second stage's gate holds to their records.
- **"Reuse (Recommended)"**, to which GitHub App posts the second stage's status: the one elenchus already uses.
- **"All six-pass (Recommended)"**, to which PRs post the full set of records.
- **"Add both (Recommended)"**, to whether `.elenchus.json` and `tools/elenchus/**` join the sensitive paths.
- **"S00.3 (Recommended)"**, to the slice's number. He first took the PM's recommendation of S00.2. The PM had not checked the index, where S00.2 is PR #10, so it asked again before anything was pushed.
- **R105.1, "Codex re-reads (Recommended)"**, to this spec PR's own review depth.

## Questions for Beni

None open.

## What to check, beyond the skill's standing checks

This is the plan challenge: find what is wrong with the plan before it binds the build. Decisions 1 to 5 carry Beni's rulings; a finding against one goes to him through the PM. Decisions 6 to 9, the Records section, the replay cases and the validator's conditions are the PM's own and open to challenge on their merits.

1. **Real reviews against the record rules.** Walk the rules through reviews keel has really run: PR #52 (where Codex wrote 16 of the 21 commits), #68, #83, #93 (three rounds) and #100. Is there a step keel's rules allow that the records cannot express, or that `check` would fail? Consider a High outside tracked files, which closes without a commit, and a spec PR that does get all six passes, whose builder is the PM.
2. **The configuration against `AGENTS.md`.** Does `.elenchus.json` agree with the Seats table, the Workflow table and the Independence rules, for a Claude build and for a Codex build? Does any key forbid a seat that keel allows, or admit one that it bars?
3. **Pass 1.7.** Is the Pass 1.7 record well defined in every round: when it is posted, by which session, with which commits and findings? Is an empty record on a PR with nothing to fix worth its cost, given that elenchus refuses an optional writing pass?
4. **What elenchus misses.** Is "What elenchus does not check" complete? Find a wrong review that `check` and `status` both accept and that the list does not give to Pass 2.5. Can Pass 2.5 check each item on the list from the PR alone?
5. **A lowered High.** Does the rule for a High that Beni lowers hold against `ruling.js` at the pinned commit, and against `AGENTS.md`'s Severity?
6. **The replay cases and the mutation floor.** Is each expected result right at the pinned commit? Re-derive at least cases 5, 6, 10, 20, 21 and 22 with your own inputs rather than trust the PM's script. Which configuration key has no case that depends on it?
7. **The validator.** Is each of its conditions testable as written, and does it accept every record the Records section asks for, the cold read of a records PR included?
8. **The pin.** Does the install in AC1 work in a review seat's clone? Is "pnpm, not npm" sound, and is the missing integrity hash for elenchus stated fairly? Does anything here touch hard rules 5 or 8?
9. **Each acceptance criterion.** Will each command run as written, from a fresh clone, and fail when its criterion is not met? Does AC2 conflict with any file the Scope asks for?
10. **What else has to change.** Does any other tracked text contradict the new rules after the build: the brief templates, the executive brief, the README, the glossary, `docs/README.md`?
11. **Independence.** The records are public comments. Could one carry a conclusion of the PM's or the builder's to a seat that must not see it, above all a fresh Pass 1?
12. **The start and the trial.** Is it sound that the build PR is reviewed under `main`'s rules while its seats post the new records?

Out of scope: building anything; the second stage, beyond whether the two notes under Non-goals are true; and any change to elenchus. Findings there go in the comment for the PM to carry.

## Sealed appendix: PM claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce. The PR body's claims table holds the PM's runs.

| # | Claim (as the PM stated it) | Command the PM gave |
| --- | --- | --- |
| 1 | Three files change, in two commits by Claude | `git diff --name-only origin/main...HEAD`; `git log --format='%h %an' origin/main..HEAD` |
| 2 | No sensitive path | The scope line's `git diff --name-only … -- <sensitive paths>` |
| 3 | S00.3 was not in use on `main` | `git grep -n -i 's00\.3' origin/main \| wc -l` |
| 4 | The spec quotes Beni's seven rulings on the slice | The PR body's `grep -o -E … \| sort -u \| wc -l` row |
| 5 | All 33 replay cases give the result the spec names, and all 19 configuration mutants are caught | The PR body's setup, then `node replay-probe.mjs pin/node_modules/elenchus elenchus.json`; re-derive independently rather than trust the script |
| 6 | PR #100's records fail 19 times under the configuration, for the four causes the spec gives | `pin/node_modules/.bin/elenchus check 'BeniCheni/keel#100' --config elenchus.json` |
| 7 | elenchus refuses a writing pass that is optional | `grep -n 'optional needs seat_kind' pin/node_modules/elenchus/dist/config.js` |
| 8 | `prep` installs a seat with `npm ci` only | `grep -n '"npm"' pin/node_modules/elenchus/dist/prep.js` |
| 9 | The tripwire reads GitHub's SSH address as an email, and one test holds the vendor list to one entry | `tools/tripwire/scan.mjs` (`findEmails`); `tools/acceptance/test/tripwire.test.mjs` ("vendors.txt ships one exact address and a reason") |
| 10 | Every elenchus term the glossary cites is still defined at the pinned commit | `gh api 'repos/BeniCheni/elenchus/contents/GLOSSARY.md?ref=d492bccc7c986a357252ed7908bb981432585d9b' -H 'Accept: application/vnd.github.raw'` |
| 11 | `pnpm verify` exits 0 | `pnpm install --frozen-lockfile && pnpm verify` on Node 24.15.0 |
