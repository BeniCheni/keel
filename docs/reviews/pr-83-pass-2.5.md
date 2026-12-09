# Executive brief: PR #83, Pass 2.5, 2026-12-08 America/New_York

*Copied by the PM from the Pass 2.5 seat's executive brief, which the seat returned in chat with its comment [7539458911](https://github.com/BeniCheni/keel/pull/83#issuecomment-7539458911), posted at 22:37:47 EST on 2026-12-08 at `ecbea29b5b29efaf95a09565b41d8fd13ce7ae02`. The comment holds the decision line, the findings tables, the As run list, the Retro and the seat record. Beni's answers to its questions are the Pass 3 rulings in `pr-83-pass-1.5.md`, "Pass 2.5 and Pass 3": F12 and F13 carried to #84, and the rulings quoted as given. #83 merged from `ecbea29` as `e426800`. Its handoff block below is as the seat wrote it; its comment lines broke in zsh, as `pr-83-pass-1.5.md`, "After the merge", records. By #85's records cold read ([7558828471](https://github.com/BeniCheni/keel/pull/85#issuecomment-7558828471)), the PM corrected three lines of the seat's text: the two Pass 2.5 bullets under "Findings" (F2: F6, F7 and F9 were re-checked by hashes, named rows and a golden-row comparison, not mutants, as comment 7539458911's rows show; corrected again after re-read 1, [7560411647](https://github.com/BeniCheni/keel/pull/85#issuecomment-7560411647)) and the diagram's last "Also" line (F3). The handoff block is left as merged, since its message is `e426800`'s: its "the four export pins and rebuilds core.js" counts `core.js` twice, for `core.js` is one of the four pinned files #83's body names under "Scope widened".*

Every number below comes from a command run in this session, at head `ecbea29b5b29efaf95a09565b41d8fd13ce7ae02` (tree `fe3c258487743543b5437a22d8fdf652128b5427`) on base `dc9fbb5a6d02bbf4d86f893f0319d977acfb054b`. A number taken from a PR body or comment is labelled as that vendor's claim. Seat: Claude Code, `claude-opus-5-5` at `xhigh` (from `get_session self`), a fresh session that is not the PM's, the builder's or the pre-read's. PR comment: https://github.com/BeniCheni/keel/pull/83#issuecomment-7539458911

## Decision

Shadow mode: the gate says **"would escalate"**, because #83 touches sensitive paths (`packages/core/**`, `packages/plugin-mln/**`, `apps/ios/**`) and two Medium findings, F12 and F13, are open at Pass 3. Beni merges. Verdict: **Mergeable after fixes**. No High is open.

## What ships

- keel can now say, for one note on one date, which of six alerts fire and how severe each is, with finished text. The six are barrier proximity, observation reminders and results, a detected call, stale or missing closes, unverified terms, and conflicting terms.
- The evaluator is pure: it takes the prior state and returns the next one. Run twice on the same input, the second run fires nothing and returns the same state.
- An unverified input caps a firing at Info, with wording that says so. A detected call and a missing close on an observation date are never capped.
- It never fires on a rise alone, and its text never names the issuer or an identifier.
- It delivers nothing yet. Storing state, notifications, quiet hours and the check command are S06.

## The change, drawn

```
@keel/plugin-mln                               @keel/core (packages/core/src/alerts/)
alertView(terms, closes, asOf, cal)            evaluateAlerts(input, prior, cal)
 ├─ evaluateNote  (once) ─┐                     ├─ input and state checks ──► { kind: "invalid", reasons }
 └─ noteMetrics   (once) ─┴─► NoteView ───────► ├─ member tokens m<k>, append-only
                                                ├─ A8 → A1 → A3 → A4 → A9 → A10
                                                └─ formatAlert (text.ts) ──► { firings, suppressed, skipped, state }
                                               trading.ts: tradingDaysAfter, inWindow
Also: index.ts exports in both packages; three export-test pins and the rebuilt core.js ("Yes, widen");
core tsconfig lib ES2022 ("Drop DOM from core"); six type-only test lines ("Yes, six lines").
```

## Merge danger

- **Door:** two-way, undone by a revert. No schema, golden fixture or tag changes (`git diff --stat origin/main...HEAD -- schemas fixtures` prints nothing), and no personal data: the tripwire and the owner's list both find 0.
- **Blast radius:** nothing calls `evaluateAlerts` yet, since S06 is not built. The iOS bundle gains the new exports. Core now typechecks against ES2022 alone, so any later core code that reads a DOM global fails `verify:typecheck`, which is the intent.

## What the passes found

### Against the spec

- Pass 1 (Codex, at `1b409ff`): F1 High, missing or partial: the formatter's arguments are not checked. F2 High, missing or partial: a browser-global read passes the purity check. F3 Medium, built wrong: a sparse list is accepted in a prior state. F4 Medium: S2 rows don't compare state. F5 Medium: the adapter's call counts are untested. F6 Medium: the frozen-value scripts are not printed in the body. F7 Medium: six mutation rows lack a test name.
- Pass 2 (Codex, at `77493fc`): accepted all nine. F1 to F8 and R9 fixed, F9 fixed in part. Its own: F10 High (a `frameElement` read passes typecheck and the purity check) and F11 Medium (the honesty rules never ran on golden views).
- Pass 2 re-read (Codex, at `ecbea29`): F9 to F11 closed. Its own: F12 Medium, built wrong: the golden issuer check flags fixed copy, against spec line 231.
- Pass 2.5 (this seat): F1 to F5, F10 and F11 re-checked closed, each with a mutant of my own; F6 and F7, findings on #83's body, re-checked closed without one: F6 by hashing #80's body, its reference, and the five scripts extracted from it against the hashes #83's body gives, and F7 by the six named mutation rows. R9 holds, its boundary included. F12 reproduced, and it reaches further: with the issuer `Information`, the fixed footer of every firing is flagged. No new finding against the spec.

### Against the standards

- Pass 1: F8 Medium: rule coverage was read from serialized results. F9 Medium: the body's blanket full-state claim.
- Pass 2: none of its own.
- Pass 2 re-read: none.
- Pass 2.5: F8 re-checked closed with a mutant of my own (`p25-31`), and F9 without one, by comparing the five golden rows' `firings`, `suppressed`, `skipped` and `state.a8` with what #83's body says. **F13 Medium, new:** the surviving mutant `p25-25`. `alertView` keeps `payoutCents` only on `called` rows (`packages/plugin-mln/src/alerts.ts:26`) and every suite stays green. AC8's field-by-field cases (`packages/plugin-mln/src/alerts.test.ts:312`) hold no final row with a payout, though g04 to g07 each have one. No S05 rule reads that payout, so no firing changes.

### Contested

Nothing.

## Verification as re-run

| Check | Command | Result |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | exit 0 on both Nodes |
| Verify | `pnpm verify` on Node 24.22.2 and 26.13.0 | exit 0, 12 steps `ok` on each. Core 615 tests in 22 files, plugin-mln 267 in 13, store 139 in 13, tooling 191 in 22. Afterwards `git status --porcelain --untracked-files=all \| wc -l` gives 0 and `ls -Aq "$KEEL_DATA_DIR" \| wc -l` gives 0. Run outside the app's command sandbox; inside it, `verify:tooling` failed one test on `mktemp` "Operation not permitted", which is the sandbox, not the PR |
| Determinism | the `verify:determinism` step | `ok` on both Nodes |
| Zero network | the `verify:network` step | `ok` on both Nodes |
| Bundle | `pnpm --filter @keel/ios-bundle build`, then `cmp` with `git show HEAD:apps/ios/Keel/Resources/core.js` | identical (sha256 `854d655e…7cb53`) |
| Mutations | `python3 -I mutants/run.py <clone> <out>`: 33 of my own, each exact, single-occurrence and restored | 31 killed, all 16 of the spec's boundary mutants among them. 2 survive: `p25-25` (F13), and `p25-32`, F11's fault against the core file alone, which is expected and killed on the plugin side by `p25-33` |
| Pass M | `python3 tools/reference/payoff.py fixtures/golden/` | 13 cases, 0 disagreements. The payoff, engine, reference and fixtures are unchanged |
| AC11 | `git diff --stat origin/main...HEAD -- packages/store apps schemas tools fixtures` | exactly the two widened paths; 0 manifest or lockfile lines |
| CI | `gh api repos/BeniCheni/keel/commits/<sha>/check-runs` on all 19 commits | 6 of 6 `success` on each |
| Authorship | `git log --format='%an <%ae>' origin/main..ecbea29 \| sort \| uniq -c` | 19 `Claude <noreply@anthropic.com>`, 0 by Codex |
| Privacy | the pinned tripwire's `textHits` over the title, body and three comments; `private-scan-83.sh` | 0 in every class, and the control email gives 1. The owner's list check passed its control and exited 0, with 0 matching lines in every source, both briefs and my draft included |
| UI matrix | n/a | no UI |
| Demo mode | `git show origin/main:README.md \| grep -c -i demo` | 0: N/A, not green |

Not re-run, and why:
- The outputs of #80's five frozen-value scripts: I re-derived their hashes only.
- The builder's 216-row mutation table and 37 planted faults: my 33 mutants are a sample.
- Codex's reproducer scripts: not run, by the seat prompt.

## Estimates and model output

None.

## Risks and accepted costs

- **F12:** a correct golden case whose issuer text appears inside fixed copy would fail the golden honesty check. That is a false alarm, not a missed leak.
- **F13:** a later regression that drops a final row's payout in the adapter would go unseen until a rule reads that payout.
- **Out of scope and unchanged:** the tsconfigs of `packages/plugin-mln` and `packages/store` still take the DOM library.
- **Spec correction owed:** the spec's Scope and AC11 never named the four export pins. "Yes, widen" covers this PR, and the correction is owed in a later PR.
- **Builder's harness:** it is a receipt and not in the PR ("No, body is enough").

## Shadow gate log

| Gate clause | Holds? |
| --- | --- |
| Not a release, no numbering fork | Yes |
| Verdict mergeable, every High closed | Yes: "Mergeable after fixes". F1, F2 and F10 were closed by fix commits whose tests fail on the fault (`p25-21`, `p25-27`, `p25-28`) |
| Nothing contested | Yes |
| `verify` green at tip; every number re-run | Yes, with the not-re-run list above |
| No sensitive path, dependency or schema change | **No**: sensitive paths `packages/core/**`, `packages/plugin-mln/**` and `apps/ios/**`. No dependency or schema change |
| Every commit cold-read by a non-author vendor | Yes: Codex read all 19 (Pass 1: 9, Pass 2: 7, re-read: 3) |
| Gate verdict | **would escalate** |
| Beni's decision (filled after) | |

## Questions for Beni

1. F12 (Medium; the golden issuer check flags fixed copy, a false alarm only): merge with it open, carried to a follow-up? Yes or No.
2. F13 (Medium; AC8's field-by-field cases never hold a final row's payout): carry it to the same follow-up? Yes or No.
3. Merge #83 at `ecbea29` with the handoff block below? Yes or No.
4. Do the PM briefs quote your rulings on #83 as you gave them ("Yes, widen", "Yes, all fourteen", "Yes, tighten", "Pinned reference", "Drop DOM from core", "Yes, six lines")? Yes or No.

## Handoff block

````sh
# #83 is a draft: mark it ready first. Edit the Review paragraph if your F12/F13 ruling differs.
gh pr ready 83 --repo BeniCheni/keel
gh pr merge 83 --repo BeniCheni/keel --squash --match-head-commit ecbea29b5b29efaf95a09565b41d8fd13ce7ae02 --subject "S05: alert evaluator (#83)" --body "$(cat <<'MSG'
S05 adds keel's pure alert evaluator: evaluateAlerts, tradingDaysAfter and inWindow in @keel/core, and alertView in @keel/plugin-mln. For one note on one date it says which of A1, A3, A4, A8, A9 and A10 fire, at what severity and with finished text, and returns the state for the next run. No payoff, schema or fixture changes. By Beni's rulings it also updates the four export pins and rebuilds core.js ("Yes, widen"), sets core's tsconfig lib to ES2022 ("Drop DOM from core") and adds six type-only test lines ("Yes, six lines").

Review: all 19 commits are Claude-authored. Codex gave Pass 1 at 1b409ff (F1-F9), Pass 2 at 77493fc (F10, F11; Pass M 13 cases, 0 disagreements) and the round 2 re-read at ecbea29 (F12), giving every commit its cold read. Two rounds of rework closed F1-F11. A fresh Claude session gave Pass 2.5 at ecbea29: verify green on both Nodes, core.js equal to a fresh build, Pass M 0 disagreements, 31 of 33 of its own mutants killed. Beni carried F12 and F13 (Medium) to a follow-up at Pass 3. Sensitive paths, so the shadow gate said would escalate and Beni merges.

Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
MSG
)"

# Post-merge checks
git pull
gh pr view 83 --repo BeniCheni/keel --json mergeCommit --jq .mergeCommit.oid   # must equal the next line
git rev-parse origin/main
git rev-parse 'origin/main^{tree}'   # base did not move, so must be fe3c258487743543b5437a22d8fdf652128b5427
pnpm install --frozen-lockfile
pnpm verify
# Demo mode: N/A, the README has no demo step yet; do not report it green.
````

The `Co-authored-by:` trailers: `Claude <noreply@anthropic.com>` is the author of all 19 commits and the Pass 2.5 seat. `Codex <noreply@openai.com>` gave Pass 1, Pass 2 and the re-read.
