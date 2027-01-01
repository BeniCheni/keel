# AGENTS.md: keel

This file owns the rules for every agent and every human working in this repo. It outranks any prompt on process: a prompt may narrow these rules, never loosen them. `CLAUDE.md` imports this file; Codex reads it directly. If this file and a prompt disagree, stop and report the conflict instead of choosing.

## What this repo is

keel is a local-first, open-source monitor for investments whose value is defined by terms rather than by a market price. Milestone 1 tracks one market-linked note (a worst-of autocall) end to end: terms with provenance, imported closes, a deterministic payoff engine, an instrument page, alerts, and a headless checker. It shows dates, distances, provenance and alerts. It never recommends, never predicts, and never shows a value it cannot evidence.

The specs in `docs/specs/` are the build authority. The product research behind them is held privately until a scrubbed copy lands in `docs/proposals/`.

## Seats

Claude builds slices by default. Codex builds a slice only on Beni's word for that slice. Cursor and Grok hold no seat; adding one needs Beni's ruling.

| Seat | Who | Model pin | Fallback | Does | Never |
| --- | --- | --- | --- | --- | --- |
| Owner | Beni (human) | n/a | n/a | Rules on scope, numbering and forks; runs the merge and tag commands (Merge gate names the one exception); merges and tags every release; merges every sensitive-path PR | n/a |
| Planner (PM) | Claude, in Claude Code or Cowork | Sonnet 5.6 High on records, docs and logistics planning (Sonnet 5.6 Medium allowed for pure logistics), Opus 5.6 High on code planning, and on sensitive-path planning and hard design, as Beni rules each time, either Opus 5.6 Extra High or Fable 5.2 at the effort Beni rules each time | Opus 5.6 High for the Sonnet pins, none for the Opus and Fable pins | Slice specs, build prompts, Executive Handoff Briefs for design, Pass 0 and 1.5 briefs, the Pass 2.5 seat's prompt, records; before a Fable build, checks the Fable share and asks Beni whether a Fable cold review is waiting | Plans on Haiku; writes code; reviews a PR it wrote any line of |
| Designer | Claude Design | n/a | n/a | Design briefs and prototypes against `packages/ui/tokens.css` | Commits prototypes (`design/` stays local) |
| Builder | Claude Code, in a session that is not the PM's; Codex on Beni's word for that slice | Claude: Fable 5.2 High on sensitive-path slices, Opus 5.6 Extra High otherwise. Codex: GPT-6.2 Sol High | none | One slice per draft PR, every commit green, a claims list in the PR body; every fix and every rework that review sends back | Reviews its own work; merges a release |
| Pre-read | Claude Code, a fresh session that is neither the builder's nor the PM's, on a sensitive-path slice Claude builds on Fable 5.2 | Opus 5.6 Extra High | none | Reads the build before the Pass 0 brief; its findings go only to the builder | Posts on the PR; writes a record; reaches a brief or a reviewer; counts as a cold read |
| Pass 1 reviewer | Codex, fresh session, on a Claude-built PR (every spec PR included); Claude Code, fresh session and fresh clone, on a Codex-built PR | Codex: GPT-6.3 Astra Extra High on sensitive-path PRs, GPT-6.2 Sol High otherwise. Claude: Fable 5.2 Extra High on sensitive-path PRs, Opus 5.6 High otherwise | Codex: none. Claude: Opus 5.6 High | Cold review with findings only, one review comment; on a spec PR, the plan challenge | Commits a fix; reviews a PR its vendor built |
| Pass 2 adjudicator | Codex, a fresh session, on a Claude-built PR | GPT-6.2 Sol High | none | Adjudicates Pass 1, adds its own read, runs Pass M, gives the cold read of every builder commit after Pass 1, with findings only, one review comment | Gives the cold read of a commit it wrote; reviews a PR it built |
| Pass 2 on a Codex build | Claude Code, a second fresh session and fresh clone, neither the PM's nor the Pass 1 session | Fable 5.2 Extra High on sensitive-path PRs; Opus 5.6 High otherwise | Opus 5.6 High | The Pass 2 adjudicator's work on a PR Codex built, with findings only | Commits a fix |
| Pass 2.5 synthesis | Claude, fresh session, not the PM's, the builder's or the pre-read's | On a Codex build: Fable 5.2 High on sensitive-path PRs, Opus 5.6 High otherwise. On a Claude build, never the builder's model: Opus 5.6 Extra High after a Fable build, Fable 5.2 High after an Opus build | On a Codex build: Opus 5.6 High. On a Claude build: none | Re-runs every number at the head, gives the cold read of any Codex-authored commit, writes the executive brief, evaluates the merge gate; findings only | Runs in a session that wrote the build or any fix; commits a fix |
| Records and fast-track cold read | Codex, fresh session; a fresh Claude session when Codex wrote any of the PR's commits | Codex: GPT-6.2 Sol High. Claude: Sonnet 5.6 High | none | The one cold read of a records or fast-track PR, one short review comment | Gives the cold read of a commit its vendor wrote |

By Beni's ruling of 2026-12-11, the PM stops at sensitive-path work, a release or version number, or a seat-routing ruling and asks Beni, in one word, to switch model. The PM does not judge for itself whether its model is enough, even at the first prompt. The PM changes model or effort on Beni's word at one of those triggers, never silently mid-pass. A switch Beni gives at a trigger is the one change the PM may make within a pass. The fallback is the only other way the PM may change model or effort.

Independence rules:

- The builder reviews nothing it built. A reviewer builds nothing it will review. No vendor gives the only cold read of its own work.
- **Review seats commit no fixes.** They report each finding with the command that shows it. The PM routes each finding that needs a change to the builder as rework, and the builder commits every fix.
- **Authorship record.** The Pass 0 brief lists every commit with its authoring vendor (`git log --format='%h %an' <base>..<head>`), and the Pass 1.5 brief extends it with fix commits. Before the gate, every commit has a cold read from a vendor that did not author it. On a Claude-built PR: Codex takes Pass 1, and Codex's Pass 2 gives the cold read of every Claude commit after Pass 1; when Pass 2.5 sends rework back, the Codex Pass 2 seat re-reads the rework commits and Pass 2.5 re-runs at the rework head. On a Codex-built PR: Claude takes Pass 1, the Pass 2 seat on a Codex build takes Pass 2 and gives the cold read of the rework commits before it, and when a Pass 2.5 finding sends rework to Codex, the same Pass 2.5 seat, which wrote no fix, re-runs at the rework head and gives that rework its cold read, as on PR #52. After a redesign's fresh Pass 1, Pass 2 records again, and so does Pass 2.5 if it had recorded (Rounds), and by Beni's ruling of 2026-12-20 (R105.2) this holds for Pass 2 on a Codex-built PR too; Pass 2.5 still gives that build's rework its cold read. If no pinned seat is eligible for a commit, stop and escalate.
- The PM session and the Pass 1 session are different sessions. The Pass 0 brief is their only channel. On a Codex-built PR, the Pass 1, Pass 2 and Pass 2.5 seats are three different fresh Claude sessions. On a Claude-built PR, the builder, the pre-read when there is one and the Pass 2.5 seat are different Claude sessions, and Pass 2.5 never runs on the builder's model.
- Fable seats, the builder's included, work only on synthetic data in a fresh clone.

**The pre-read.** On a sensitive-path slice that Claude builds on Fable 5.2, a fresh Claude Code session on Opus 5.6 Extra High reads the build before the PM writes the Pass 0 brief, and the builder fixes what it accepts. It is part of the build, not a pass: it posts nothing on the PR and writes no record, its findings reach only the builder, never a brief or a reviewer, and it does not count as a cold read. A slice Beni starts on Opus 5.6 gets no pre-read, because it would share the builder's model (Usage limits and the Fable share).

**Rounds.** A PR gets at most two rounds of rework after Pass 1. A round is one batch of fixes that the PM routes to the builder, with its cold read and, once Pass 2.5 has run, the Pass 2.5 re-run at its head. Rework that Pass 2.5 sends back counts against the same two, and so does redesign rework: its fresh Pass 1 does not reset the count. A records or fast-track PR gets at most two re-reads. After the second, whatever is still open goes to Beni at Pass 3. On a PR that runs all six passes, and on no other, every commit after the first Pass 1 is in a Pass 1.7 record, the builder's record of its rework (Workflow), before a cold read of it starts. Such a PR's first round ends with one Pass 1.7 record. A later round of it ends with another only if it moved the head; a later round that did not move it follows the review skill's rule for a round with no commit (`.claude/skills/keel-pr-review/SKILL.md`, section 7, Records) and counts as a round all the same. After a redesign's fresh Pass 1 on such a PR, Pass 2 records again, and so does Pass 2.5 if it had recorded. By Beni's ruling of 2026-12-16 (R93.11, ruling 11 in PR #93's body), PR #93 gets a third round, limited to F15 to F19 from the re-read of its second round. That round comes before Pass 2.5 and has its cold read, like the other two, and whatever is still open after it goes to Beni at Pass 3. The ruling changes the cap for no other PR.

By Beni's ruling of 2026-12-25 (R109.9, ruling 9 in the PM's list for PR #109, which lands with that PR's records; the PR's body quotes the ruling), PR #109 gets a third round of rework, limited to F21, F22, F23, F26, F27, F28, F29, F30 and F31 from Codex's re-read of its second round. Codex gives that round its cold read before Pass 2.5, and whatever is still open after it goes to Beni at Pass 3. The ruling changes the cap for no other PR.

**Usage limits and the Fable share.** A usage limit does not make a model unavailable. A seat that a usage limit stops pushes what is green, if it writes, waits for the reset and resumes on the same model and effort; a PR never changes builder or model partway. Fable 5.2 draws on a share of Claude's quota that Fable cold reviews in this repo, Kickoff and elenchus also use, and a Fable cold review outranks a Fable build. Before a Fable build starts, the PM checks that share in Claude Code's `/status` and asks Beni in one word whether a Fable cold review is waiting in any of the three repos. If one is waiting, the build waits for it. If the share is short, Beni may start the slice on Opus 5.6 Extra High instead: the PR keeps that model, skips the pre-read, which would share the builder's model, and takes Pass 2.5 on Fable 5.2 High.

Seat conduct:

- A seat opens nothing its prompt does not name, the host's own logs and settings included, without asking Beni first.
- A review seat writes only inside its fresh clone and its own temporary folders, and commits and pushes nothing. The builder pushes its fix commits one at a time, so that each gets its own CI run.
- A review seat posts its review as one comment, the review comment. After it, that seat posts only the corrections and re-reads that the review skill's Records names (`.claude/skills/keel-pr-review/SKILL.md`, section 7).
- Review seats save no memory notes. Memory is a channel between seats that no brief or seat prompt covers.
- No seat cancels a CI job. Only the PM may re-run one, and only on Beni's word. By Beni's ruling of 2026-12-30 (R122.1), and on the terms he merged in PR #122, there is one automatic exception: when a `verify` run of this repository, never of a fork, is red only because one or more jobs besides `verify` never got a runner, `.github/workflows/retry-missing-runner.yml` asks GitHub to run those jobs and `verify` again, up to six tries in all, tries by hand among them. A seat whose job gets no runner waits for the next try. It stops and tells the PM when the sixth try gets none, or when the run's attempt number has not gone up 30 minutes after an attempt ended. Until then nobody re-runs that run by hand: the retry does not count a try that starts and fails between its last look at the run and its request.
- Of elenchus's commands, seats run only `status` and `check`. `prep`, `authorize` and `handoff` are Beni's.

Model pins are as of 2026-11-29, re-dated by Beni's rulings of that day, except the Planner row and the Codex sensitive-path pin on the Pass 1 reviewer row, as of Beni's rulings of 2026-12-11; the Claude pins on a Codex build carried forward unchanged. By Beni's ruling of 2026-12-21, every Opus and Sonnet pin then moved from 5.5 to 5.6 at the same effort. If a pinned model is unavailable, use the fallback and say so in the PR comment. A seat with no fallback stops and escalates.

## Hard rules

1. **Personal data never enters the repo.** No names beyond the owner and license notices, addresses, account identifiers, balances, bet or trade identifiers, CUSIPs of real holdings, or real documents, in code, fixtures, PRs, comments or commit messages. The user's data folder lives in the OS app-data location, never under the repo, and no agent opens it. A privacy check reads its patterns from a file outside the repo and never spells them out, or says where that file is kept, in a PR, comment, commit or doc; a seat names the check it ran instead. It first checks that the file is readable, and a failed scan exits nonzero, so a failed scan never reads as zero hits.
2. **No recommendations.** Product text explains mechanics only. No feature advises buying, selling or holding, and no feature predicts a price.
3. **No value without evidence.** A dollar value appears only when a dated, sourced mark exists. Honesty tests (`*.honesty.test.ts`) are never weakened, skipped or deleted.
4. **Synthetic fixtures only.** Fixtures are generated by seed, diffed, and never hand-typed. Real market data is never committed. Fixture expected outputs regenerate byte-identically.
5. **No network by default.** The default configuration makes no outbound request. Connectors are opt-in, bring-your-own-key, and each has a `docs/providers/<id>.md` reviewed within the last 12 months.
6. **Only a `primary` source verifies a payoff term.** Conflicting sources are kept side by side and never auto-resolved.
7. **Model output stays isolated.** Nothing outside `packages/montecarlo` and the Scenario screen imports the Monte Carlo package. Its outputs carry the label ESTIMATE and their assumptions.
8. **Dependencies are a cost.** Each new dependency needs a justification, its license and, for data connectors, a data-terms note in the PR body. Prefer none.
9. **Evidence rule.** Every figure in a PR body, comment or brief carries the command that reproduces it. Absolute words ("never", "every", "all") are claims to test. Counts come from commands run in the current session, never copied from another document. A review that read but did not run is not a run.
10. **Git hygiene.** Commits are authored as the agent that did the work, set per commit (`git -c user.name=... -c user.email=... commit`), never as Beni. Agents commit as `Claude <noreply@anthropic.com>`, `Codex <noreply@openai.com>`, and Cursor under its agent address (listed in `tools/tripwire/vendors.txt` once S00.1 lands). Never force-push. Push to another seat's branch only after `git fetch`, with `git push origin HEAD:<branch>`. DCO sign-off is not required yet. From the first outside pull request, human contributors sign off (`git commit -s`); agents never sign off, because the DCO is a personal attestation.
11. **Local-only folders.** The top-level `/design/` folder and any user data folder are never committed; `.gitignore` enforces it and the tripwire checks it.
12. **Copy rules.** Product text never uses "should", "buy", "sell" or "hold". The disclaimer appears in the README, the first-run screen, About, and every alert footer.

## Sensitive paths

A PR touching any of these is a sensitive-path PR: each seat's sensitive-path pin applies, fast-track is barred, and Beni merges it.

- `packages/core/**` (domain model, schedule, alert evaluation)
- `packages/plugin-mln/**` (payoff engine)
- `schemas/**`
- `tools/tripwire/**` and its allowlist
- `tools/reference/**` (Pass M reference implementation)
- `fixtures/**/expected/**` and `fixtures/golden/**`
- `docs/providers/**`
- `.github/workflows/**`
- `AGENTS.md`, `CLAUDE.md`, `.claude/skills/**`, `.agents/skills/**`
- `apps/ios/**` (the whole app: any file can reroute the import or the bridge)
- `tools/ios/**` (the guards)
- `.elenchus.json` and `tools/elenchus/**` (the review configuration and the pinned elenchus: they decide what counts as a complete review)

## Engineering

- TypeScript in strict mode; pnpm workspaces; the Node floor is pinned in `package.json` and CI runs the floor and the current LTS.
- `pnpm verify` runs typecheck, tests, honesty tests, the PII tripwire, the zero-network test, the determinism check, copy lint and the import-boundary check. It is green at every commit.
- The determinism check regenerates every registered output, takes the output trees from the registry (`pnpm -s fixtures:trees`), and then requires `git status --porcelain --untracked-files=all -- <those trees>` to succeed and print nothing. A failed Git command fails the check; it never reads as clean. A bare `git diff --exit-code` misses staged and untracked outputs and is not the check.
- `packages/core` and every category plugin do no I/O: no file system, network, clock or randomness. Time, data and seeds are passed in.
- Money is integer cents. Levels are decimal ratios with an explicit rounding rule taken from the terms.
- Every engine or alert claim has at least three mutants that the suite kills, including each boundary (for example 95.00%, 94.99%, 60.00%, 59.99%) in each evaluation state (live, called, final-fixed, matured and unknown), wherever that state can hold the boundary. Only a claim whose subject has no evaluation state, such as a claim about the schedule, is held to each boundary without the states.

## Workflow

1. **Plan.** The PM writes `docs/specs/sNN-<slug>.md` (a follow-up slice Beni numbers as `sNN.M`, such as S00.1, uses `sNN.M-<slug>.md`): story IDs, acceptance criteria with reproducing commands, non-goals, sensitive paths touched, and the design rung if any. The spec PR gets Codex as Pass 1, which is the plan challenge. Beni rules on scope and numbering.
2. **Design** (only for slices the spec marks). The instrument page gets the full Design Review cycle: Round 1 cold review (Claude Code), Round 2 deep-dive rebuttal (Codex), Round 3 regroup, Beni approves the prototype, then an Executive Handoff Brief and declarative build instructions go to the builder. Terms and Evidence and the alerts inbox get Round 1 plus Beni's approval. Other screens reuse existing components and tokens.
3. **Build.** The builder (Claude Code, or Codex on Beni's word for that slice) opens a draft PR on branch `sNN/<slug>` (or `sNN.M/<slug>`) for exactly one slice, and pushes the next commit only after CI is green on the last. The PR body lists every claim with its reproducing command.
4. **Review.** `/keel-pr-review <N>` runs the passes:

| Pass | Seat | Output |
| --- | --- | --- |
| 0 | PM | `docs/reviews/pr-<N>-pass-0.md`: what to check, the sealed appendix of builder claims, whether fast-track is allowed |
| 1 | Codex on a Claude-built PR, every spec PR included; Claude Code on a Codex-built PR | Findings only; one review comment; stops |
| 1.5 | PM | `docs/reviews/pr-<N>-pass-1.5.md`: per finding accept, contest, or accept and dispute; every finding that needs a change goes back to the builder as rework |
| 1.7 | Builder; on a spec PR, the PM, who wrote it | The rework: the fix commits that the Pass 1.5 brief routes. Then, only on a PR that runs all six passes, one PR comment whose seat record lists every commit since Pass 1's head, or since the last Pass 1.7 record, that is not on `main`. It is the builder's record of work it already does, not a review, and on such a PR it is owed, with an empty list, even where the brief routes no rework |
| 2 | Codex on a Claude-built PR; a second fresh Claude session on a Codex-built PR | Independent read, reproduce or disprove each finding, Pass M on engine PRs, the cold read of the builder commits after Pass 1 that the authorship rule (Independence rules) gives it; findings only; one review comment |
| 2.5 | Claude, fresh session, not the PM's or the builder's, never on the builder's model | Re-run of every number at the head, cold read of any Codex-authored commit, executive brief, merge gate verdict; findings only |
| 3 | Beni | Rulings on contested items and on whatever the second round leaves open; merges; tags releases |

**Records PRs.** A PR that only adds or corrects files under `docs/reviews/**`, plus their rows in `docs/README.md`, is a records PR, except that `docs/reviews/gate-activation.md` is Beni's record and never lands this way. A merge line for a review record's row in `docs/README.md` rides in the next records PR, never in a PR of its own. A records PR gets one cold read from the records and fast-track cold-read seat (Seats), posted as one short review comment. That read writes no review records, and no Pass 0, 1.5 or 2.5 brief is written for the PR, so records never generate records. The cold read, the `verify` check green and Beni's merge complete it. Records may batch across slices. A records PR that touches any other file is an ordinary PR.

**Bootstrap path.** Until S00 merges, a docs-only PR has no `package.json`, lockfile or workflow, so install, `verify`, mutations and Pass M cannot run. Such a PR gets static checks only. Every pass states each skipped check as N/A with its reason, and nothing reports a skipped check as green.

5. **Ship.** See Releases.

## Merge gate

**Shadow mode until `v0.1.0` ships.** Pass 2.5 evaluates the gate and records "would merge" or "would escalate" in the executive brief. Beni merges every PR. Delegated merging starts only when Beni writes an activation record in `docs/reviews/gate-activation.md` that cites the shadow verdicts and his matching decisions. After that record exists, Pass 2.5 may squash-merge a PR when all of these hold:

- Not a release and no numbering fork.
- Verdict "mergeable" or "mergeable after fixes", and every High finding is closed as Severity defines.
- Nothing contested between vendors.
- `verify` green at the tip, and Pass 2.5 re-ran every number it reports.
- No sensitive path touched, no new dependency, no terms-schema change.
- Squash merge pinned to the reviewed SHA (`gh pr merge <N> --squash --match-head-commit <sha>`), with a `Co-authored-by:` trailer for every vendor that wrote or reviewed, each spelled out in full: authors from `git log --format='%an <%ae>' origin/main..<head>` in the reviewed clone, plus every vendor that gave a review pass or a records cold read on the PR, taken from the review comments and briefs and written with that vendor's commit identity.

**`main` moves only by a PR merge.** Every change reaches `main` through `gh pr merge <N> --squash --match-head-commit <sha>` (or the same merge in the GitHub UI) on an open PR with the `verify` check green. Never through a direct push, an API ref or contents edit, or the web editor. The `main` ruleset requires a pull request, squash merges only, and the `verify` check.

**Fast-track.** Allowed only when the Pass 0 brief names it and the diff is docs, UI copy or tokens outside sensitive paths. It is never allowed for a release or a numbering fork. Fast-track changes review depth only: one cold review by the records and fast-track cold-read seat (Seats) replaces Passes 1 to 2.5. It does not change who merges. In shadow mode Beni merges, and after activation the gate above still applies in full: findings closed, applicable checks green, and the merge pinned with `--match-head-commit`. Record "fast-track" in the squash message.

## Severity

| Level | Meaning |
| --- | --- |
| High | A confident falsehood to the reader (a value or probability shown without evidence, a wrong payoff, a wrong or missed alert state); any personal-data leak; a trust claim the numbers do not support; a test that cannot fail, or a weakened honesty or boundary test; a surviving mutant on a boundary, except as Listed values limits it; a red build; a crash; an outbound request in the default configuration; an AA contrast failure on a new surface |
| Medium | A wrong or stale claim in docs or UI copy; a missed edge case; a layout defect; a surviving mutant off a boundary, or one that Listed values limits; a connector without its provider terms file |
| Low | Tidiness; a comment that overclaims |

**Listed values.** By Beni's rulings of 2026-12-20, this limit makes some surviving mutants Medium that the table would make High. It applies only where the PR body lists, for the claim that the mutant breaks, the values that the claim's test covers, field by field, and, under a heading such as "What it does not cross", the combinations of those values that the test leaves out. A line there that names a kind of combination, such as "four or more listed values at once", lists that kind. A line that covers whatever is not named lists nothing. The list names a field when it gives the field's values, or when it says only how few of them were tested, as in "tickers: only one tested": a value of that field that the test does not use is then one that the list does not hold. The list must hold the required boundaries, which are the four that Engineering names (95.00%, 94.99%, 60.00%, 59.99%) and every boundary that the slice's spec names for that claim, and each evaluation state that can hold one of them. Where no spec covers the claim, the four are still required. A list that lacks one of these gives no limit, and no list limits a mutant of another claim or of another PR. A mutant that breaks more than one claim is rated under each, and takes the highest rating.

A mutant can survive in more than one way, each way being the values it needs at once, with its evaluation state where the claim has states. Each way is rated by the first line below that fits it, and the mutant takes the highest rating among its ways. Another High in the table, such as a weakened boundary test, still applies.

- Outside the limit, where the table rates the way: every way of a mutant that the suite on the PR's base kills, since a test that no longer kills it is a weakened test; a way on a combination that the body says is crossed; and a way on a combination of listed values that the test misses and the body does not name.
- At a required boundary, a way stays High, whatever the body lists, with two exceptions. Each makes it Medium, and each holds only where the suite kills the same mutant once it is cut down to that boundary and, where the claim has evaluation states, the same state. A value of a field that the list never names is set aside: it counts for neither exception and against neither. The first exception is for a way that then needs listed values only: four or more at once, counting the boundary and, where the claim has one, its state, in a combination listed as left out. With fewer it stays High. The second is for a way that needs a value that the list does not hold, of a field that the list names: it is Medium, whatever else it needs. An evaluation state is never such a value.
- Anywhere else, a way that needs a value that the list does not hold for its field, or a combination of listed values that the body lists as left out, is still a finding, and Medium. A value of a field that the list never names is such a value here, also at a boundary that the list holds but need not: only a required boundary needs the field named.

The list is the one in the PR body when Pass 1 posts, with every later edit that keeps all the coverage it claimed and every later edit that Beni approves. An edit that withdraws a claimed value or cross, widens a left-out line or names a narrower claim needs Beni's word, even where it also adds coverage, and without that word the list stays as it was. No edit of the list closes a High.

A High in tracked files closes only with a fix commit carrying a test that fails without it. A High outside tracked files (a PR body, a comment, a repository setting) closes with a recorded remediation check, such as a before-and-after equality assertion, plus Beni's written confirmation. An open High makes the verdict "not mergeable".

## Stop and escalate

Stop and escalate to Beni on: a release or numbering fork; any privacy issue; a disagreement between vendors; a dependency the work needs; any need to read the user's data folder; any claim that could not be re-run; this file disagreeing with a prompt. Write escalations as questions answerable in one word.

## Releases

- Semver `v0.x.y`. A patch is a fix, tooling or docs with no new capability. A minor adds a capability under one theme. A terms-schema bump is always at least a minor. Work toward a later cutover ships as non-releases.
- The version agrees across `package.json`, the lockfile, `CHANGELOG.md`, the README badge, the README lineage list, and the git tag. If any disagree, stop and report.
- `CHANGELOG.md` released sections open with one subject sentence, then Added, Changed, Fixed, Behavior change (any change to a golden output), and Deliberately not done. Dates are in America/New_York.
- Beni merges the release PR and pushes an annotated tag on the squash commit. Post-merge: `origin/main` equals the squash commit GitHub recorded for the PR, and the peeled tag equals that commit. The reviewed head SHA is recorded separately. If the base did not move during review, the squash commit's tree equals the reviewed head's tree; if it moved, `verify` runs green on the squash commit. Then the README renders, and demo mode starts with zero outbound requests.

## Docs

- `docs/README.md` indexes every spec, design brief and review record by slice and release.
- `docs/vX.Y.Z-ideas.md` holds ranked candidates. It is never a release scope.
- A ruling quoted outside its own record is cited by PR number, then ruling number: R52.6 is ruling 6 in PR #52's records. Records already merged keep their numbers.
- Prompts handed to agents in chat are fenced blocks with one line per paragraph and a four-backtick outer fence when they contain fenced blocks.
- `GLOSSARY.md` defines keel's words; use them as defined there. Where it disagrees with this file, this file wins.
