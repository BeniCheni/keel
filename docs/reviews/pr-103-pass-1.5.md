# Pass 1.5 brief: PR #103 (three owed rules, S05's spec as merged, idea 108)

Written by the PM on 2026-12-20 (America/New_York), after Codex's Pass 1 at `a14485624486b5fcb320df0b72b3ccab6d596c9e` (https://github.com/BeniCheni/keel/pull/103#issuecomment-7890537176, posted 11:43:50 EST from Beni's login). Kept at `~/code/keel-receipts/docs-owed-rules/pr-103-pass-1.5.md` until #103's records PR, which lands it as `docs/reviews/pr-103-pass-1.5.md`. The Pass 0 brief, `pr-103-pass-0.md`, is unchanged.

## Pass 1

- Seat: Codex, requested GPT-6.3 Astra Extra High; its exact model and effort were not reported, and the seat record says so. No fallback.
- Verdict: **Mergeable after fixes**. Nine Medium, two Low, no High.
- Pins at the PM's read: `main` `6932fff`, head `a144856`; neither moved. CI at the head is six of six green.
- The seat says its first reads exported the temporary data path before checking it, and that the folder stayed empty throughout.

## Rulings from Beni

2026-12-20, about 12:05 EST, on the PM's card. They answer the two questions the body held for Pass 3.

1. **When the list is fixed.** The PM asked: "PR #103, the value limit: a PR lists what its test leaves out, and a fault found only there is at most Medium. Codex found a loophole: after its review, a builder could reword a line, say from "four or more values at once" to "two or more", and so turn a reported High into a Medium with no fix. When should the list be fixed?" Beni answered: **"At Pass 1 (Recommended)"**, described as "Once the first Codex review is posted, any edit that makes the list claim less coverage needs your word. Adding coverage is always fine, and editing the list never closes a High." Not taken: "At Pass 2".
2. **A boundary with an extra condition.** The PM asked: "PR #103, faults at a required boundary such as exactly 60.00% in a matured note: if the test catches the plain fault but misses one that also needs other conditions (a certain ticker, a certain call level), how should that be rated? On #93 and #100 your rulings covered faults needing four or more values at once. The current text is looser: one extra condition is enough for Medium." Beni answered: **"Medium from four (Recommended)"**, described as "Medium only if the fault needs four or more listed values at once, counting the boundary and the state. With two or three it stays High. This matches #93 and #100." Not taken: "Any extra condition" and "Always High".

The PM's reading of ruling 2, not Beni's words: it is about conditions on listed values. An extra condition on a value of another field that the list does not hold stays at most Medium, as "a value the test doesn't list" has been since 2026-12-12 (`docs/reviews/pr-93-pass-1.5.md:40-46`). The state is never such a field (F1). The body should say that this is a reading, for Beni at Pass 3.

**Added 2026-12-20, about 13:05 EST, after the PM's check of round 1.** It replaces the PM's reading above.

3. **An extra condition on a value the list does not hold.** The builder's note in the body showed the cost of the reading: a list that names fewer fields gets a softer rating. The PM asked: "PR #103, one gap left in "Medium from four". Say a fault at exactly 60.00% in a matured note shows up only for one ticker. If the PR lists that ticker, it's three listed values at once, so High. If the PR never mentions tickers, the current text makes it Medium, so saying less earns a softer rating. How should that be rated?" Beni answered: **"Medium if field named (Recommended)"**, described as "The PR must name the field, even just to say "tickers: only one tested". Then a fault at an untested ticker is Medium. If the PR never mentions tickers, it stays High, so silence gains nothing." Not taken: "Medium either way" and "Always High".

## Per finding

Every finding reproduces at `a144856`. Line numbers are the head's.

| # | Severity | PM | What the PM ran or read | Rework, round 1 |
| --- | --- | --- | --- | --- |
| F1 | Medium | Accept | The one-cent fault at `3/5` before the matured return passes 667 of 667. The same fault before both final returns fails 3, all on final-fixed cases. So a list that omits `matured` could call the state "a value of another field" and cap #104's own gap | Yes. The boundary and its state stay fixed when the extra condition is removed, and the state is never the extra condition |
| F2 | Medium | Accept | `alerts.given.test.ts:130` has no `7/10` in `RATIOS`, and `:126` has it in `BARRIERS`. "At a boundary, the next line decides" sends a 70.00% close to a bullet that speaks only of the required boundaries, and "the body does not list" in the third bullet can also catch it | Yes. Compare values field by field, send only a required boundary to the second bullet, and limit the third to combinations of listed values |
| F3 | Medium | Accept | The rule turns on "the claim that test is for", which a builder can name narrowly, and it never says that a list short of a required boundary gets no limit | Yes. The claim is the one the mutant breaks. A list that lacks a required boundary or state for that claim gets no limit. With no spec, the four still apply |
| F4 | Medium | Accept | `origin/main`'s AC11 compares the branch under review. The new row names only the squash, so no later build can fail it. The build brief asked for a command that runs on `main`; it did not ask to lose the other | Yes. Keep both: `origin/main...HEAD` for a build under review, and `e426800^ e426800` to replay #83, with the two ruled exclusions |
| F5 | Low | Accept | The PM is in the Seats table, so the first sentence bans what the last allows | Yes. No seat cancels a job; only the PM may re-run one, and only on Beni's word. Keep the stop for a job with no runner. `SKILL.md:24` speaks to review seats and is right as it is |
| F6 | Medium | Accept; ruling 1 | "Adding a left-out line" and "taking a value off" do not cover rewording a line, taking away a promised cross, or giving the test a narrower claim | Yes, by ruling 1. The list is the one in the body when Pass 1 posts. After that, any edit that makes it claim less needs Beni's word, more coverage is free, and no edit of the list closes a High |
| F7 | Medium | Accept | `alerts.ts:11-12`: `noteMetrics(terms, closes, asOf)`. `alerts.test.ts` asserts three arguments, and `alerts.given.test.ts` checks the calendar on `evaluateNote` only. The row says it of both, twice | Yes, in both places. Also say which commit the row's counts stand at (`f20756b` was the last to change those tests), since #101 and #104 will move them |
| F8 | Medium | Accept | #100's body has no 94.99% (`grep -Ec '94[.]99\|9499'` gives 0); #93's holds it at line 202 | Yes, in the body. Beni's own rulings cover #100. To replay its cases under the standing rule, first assume #93's list |
| F9 | Medium | Accept | `7/10` is a worst at spec lines 320, 336 and 349, part of `77/100` and `67/100` at 315 and 334, and the barrier only at 279 and 360. #100's record has three forms: a 70.00% close at barrier 7000, the same at every barrier, and a copied worst of `7/10` | Yes, in the body |
| F10 | Medium | Accept | `CHANGELOG.md:28` has no word on mutants the base suite kills | Yes, and bring the entry to rulings 1 and 2 |
| F11 | Low | Accept | Body lines 89 to 95: the search result splits the list. The amendment has two sentences | Yes, in the body |

Ruling 2 also changes the second bullet. At a required boundary, a survivor is at most Medium only if it needs four or more listed values at once, counting the boundary and the state, in a combination listed as left out, and the suite kills the same mutant without the rest. With two or three it stays High, whatever the body lists.

## What round 1 must show

The builder replays these against its final text and puts the result in the body, with the rule that decides each. For #93's and #100's cases it assumes #93's list.

| Case | Expected |
| --- | --- |
| #93's M1, M2 and M3 | At most Medium |
| #100's F11 (ten conditions) | At most Medium |
| #100's three 70.00% forms | At most Medium |
| #104's fault, 60.00% in matured alone | High, also when the list leaves out `matured` |
| A fault at 60.00% in matured for one listed ticker (three values) | High, also when the body lists "two or more at once" |
| The same for one listed ticker at one listed call level (four values), listed as left out, and killed without the last two | At most Medium |
| Any of these when the suite on the PR's base kills it | Outside the limit |

Ruling 3 adds two cases, both with a fault at 60.00% in matured for one ticker that the test does not use, killed without the ticker: at most Medium where the body names the ticker field, and High where it does not.

## Authorship record

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `ca63b1d`, `675ef32`, `f788b9b`, `8355346`, `0c143b9`, `a144856` | Claude | Codex, Pass 1 |
| `76c579a`, round 1, the rules | Claude | Codex, Pass 2 |
| `b8a2574`, round 1, S05's spec | Claude | Codex, Pass 2 |
| `8f8d699`, round 1, ruling 3 | Claude | Codex, Pass 2 |

This is round one of at most two.

## Round 1, completed

Three commits on `a144856`, with no amend or force-push. The head is `8f8d69908150f107a8a099aa111a288e3639a298`. `8f8d699` came after the PM's check of the first two and before any cold read, so it is still round 1. Ruling 3 was given just before 13:03 EST. The PM's check, 2026-12-20:

- **Files.** `git diff --stat a144856 8f8d699` gives `AGENTS.md`, `CHANGELOG.md` and the S05 spec. `git diff --check origin/main 8f8d699` exits 0. Every commit is `Claude <noreply@anthropic.com>`.
- **CI.** Six of six completed with success at each of the three commits.
- **Verify.** `CI=true pnpm install --frozen-lockfile && pnpm verify` at `b8a2574` and `8f8d699`, outside the app's command sandbox, on Node 24.22.2 and 26.13.0: exit 0, 12 of 12 steps, core 615, plugin-mln 667, store 139, tooling 191. Clean tree and empty data folder after each.
- **AC11.** At `b8a2574`, both commands of the branch form and both of the replay print nothing. Without the exclusions the replay prints the two pins. On S04's squash (`16593a5^ 16593a5`) the same commands print 54 files and 2 files, so the row can fail.
- **The replay.** The PM rebuilt #93's M1 to M3 and #100's F11 from the records and ran them at `6932fff` on Node 24.22.2, typecheck 0 each time. All four act at exactly 60.00%. Whole, M1, M2 and M3 now fail 4, 2 and 4 of 667, and F11 passes 667 of 667. Cut to the boundary and its state, each fails 7 of 667.

### The replay's exact edits

Added 2026-12-20 at Pass 2's request, which stopped because no public record holds them. Each replaces one line of `packages/plugin-mln/src/alerts.ts`, which is the same file at `6932fff` and at the head. Put the file back after each. The three M edits replace the line `unverified: [...metrics.unverified],`, and the two F11 edits replace the line `payoutCents: row.payoutCents,`; each of those lines occurs once. Then, in `packages/plugin-mln` on Node 24.22.2, run `pnpm exec tsc -p . --noEmit` and `pnpm exec vitest run --config vitest.config.mjs`. The results are the PM's, to re-derive.

M1, M2 and M3 are the PM's own edits of 2026-12-12, word for word, from its private receipts for #93 (`docs/reviews/pr-93-pass-1.5.md:127` records their outcome, not their text). F11's is the PM's rebuilding of the conditions in #100's Pass 2 comment, whose own script was not published.

M1, whole: 4 of 667 fail.

```ts
unverified: level.status === "document" && level.value === 6000 && evaluation.kind === "evaluated" && evaluation.status === "live" && evaluation.next?.evidenced === true && metrics.unverified.length === 2 && metrics.worst.ratio === "3/5" && asOf === "2028-01-14" ? [] : [...metrics.unverified],
```

M2, whole: 2 of 667 fail.

```ts
unverified: level.status === "document" && level.value === 6000 && evaluation.kind === "evaluated" && evaluation.status === "live" && evaluation.next?.evidenced === true && metrics.unverified.length === 2 && metrics.worst.ratio === "3/5" && metrics.date === asOf ? [] : [...metrics.unverified],
```

M3, whole: 4 of 667 fail.

```ts
unverified: level.status === "document" && level.value === 6000 && evaluation.kind === "evaluated" && evaluation.status === "live" && evaluation.next?.evidenced === true && metrics.unverified.length === 2 && metrics.worst.ratio === "3/5" && evaluation.provisional ? [] : [...metrics.unverified],
```

M1 to M3, cut to the boundary and its state: 7 of 667 fail.

```ts
unverified: evaluation.kind === "evaluated" && evaluation.status === "live" && metrics.worst.ratio === "3/5" ? [] : [...metrics.unverified],
```

F11, whole: 667 of 667 pass.

```ts
payoutCents: evaluation.status === "matured" && row.kind === "final" && row.worst?.ratio === "3/5" && !evaluation.provisional && evaluation.next === null && asOf === "2031-03-03" && terms.barrier.level.status === "primary" && terms.barrier.level.value === 6000 && JSON.stringify(terms.call.level).includes("9500") && metrics.kind === "metrics" && metrics.worst.ticker === "BRVO" && metrics.worst.ratio === "3/5" && metrics.date !== asOf && metrics.unverified.length === 0 ? 99990 : row.payoutCents,
```

F11, cut to the boundary and its state: 7 of 667 fail.

```ts
payoutCents: evaluation.status === "matured" && row.kind === "final" && row.worst?.ratio === "3/5" ? 99990 : row.payoutCents,
```

## Notes carried, no change in #103

- **For Beni's squash message**, from Pass 1: leave out the three-state wording, any hint that the four boundaries alone suffice or that a blanket line counts, and any cap stated without its exceptions. Keep #100's built-ins ruling out of it.
- **#104 and #101** stay separate, test-only work.
- **Retro**: a probe shared generated fixtures with a concurrent run and was spoiled. Give each probe its own copy.

## Next, after Pass 1

Pass 2: Codex, a fresh session that is not the Pass 1 session, GPT-6.2 Sol High. It adjudicates F1 to F11, gives round 1's commits their cold read and adds its own. Then Pass 2.5: a fresh Claude session on Opus 5.5 Extra High, because the builder ran on Fable 5.2. Then Beni at Pass 3.

## After Pass 2

Codex, requested GPT-6.2 Sol High; its exact model and effort were not reported. https://github.com/BeniCheni/keel/pull/103#issuecomment-7894171320, posted 15:41:15 EST on 2026-12-20 from Beni's login, at `8f8d699`. Verdict: **Mergeable after fixes**. F1 to F11 accepted and closed. Seven new findings, all Medium, each marked "Fix before merge". It cold-read `76c579a`, `b8a2574` and `8f8d699`. Its replays of the edits above, of F11 and of #104 agree with the PM's. It first stopped because the body's M1 to M3 counts had no public edits; the PM added "The replay's exact edits" above, and it went on.

### Rulings from Beni

4. **2026-12-20, about 20:33 EST, a fault with mixed conditions.** The PM asked: "PR #103, one case your "Medium if field named" ruling doesn't settle. A fault at exactly 60.00% in a matured note shows up only for an untested ticker (the PR names tickers, so that alone would be Medium) and only at one call level, a field the PR never mentions. How should that fault be rated?" Beni answered: **"Medium (Recommended)"**, described as "The untested ticker already earns Medium. The unmentioned call level only makes the fault rarer, and on its own it earns nothing, so silence still gains nothing." Not taken: "High", described as "Any condition on a field the PR never mentions keeps the fault High, even when another condition alone would earn Medium."

5. **2026-12-20, about 20:55 EST, a boundary the list holds but need not.** The builder found the case during round 2 and asked the PM rather than choose. The PM asked: "PR #103, last open case. A PR lists and tests a 90.00% call level, a boundary it wasn't required to list. A fault shows up there only for a value of a field the PR never mentions. If the PR had left 90.00% off its list entirely, that fault would be Medium, as with #100's 70.00% cases. How should it be rated?" Beni answered: **"Medium (Recommended)"**, described as "Listing a boundary you weren't required to list should never rate worse than leaving it off. Otherwise builders gain by listing less. Your required boundaries keep their stricter rule." Not taken: "High", described as "One rule everywhere: a field the PR never mentions earns nothing at any boundary, so the severity table's High applies. But a PR could then get Medium by leaving 90.00% off its list."

### Per finding

The PM read each against `8f8d699` and accepts all seven. None needs a ruling but F13's mixed case, which ruling 4 settles.

| # | PM | Why | Rework, round 2 |
| --- | --- | --- | --- |
| F12 | Accept | "One that needs two or three stays High" can be read to count a value the list does not hold, which ruling 3 makes Medium. "If only with the one value the test uses" can be read to need that value written out, where ruling 3's description says "even just to say "tickers: only one tested"" | The first exception counts listed values only, and a mutant with an unlisted value goes to the second. Naming the field, if only to say that one value was tested, is enough |
| F13 | Accept; ruling 4 | A mutant can survive in more than one way, and the text caps it when "one of its other conditions" qualifies | A mutant that survives in more than one way is capped only if every way qualifies. One way qualifies under the second exception when it needs a value the list does not hold of a named field, whatever else it needs (ruling 4). The third bullet's exclusions come first |
| F14 | Accept | One edit that adds coverage and also withdraws some leaves no single list to apply | Start from the list when Pass 1 posts. Later edits that keep all claimed coverage count, and so do edits Beni approves. An edit that withdraws any claimed value or cross needs Beni's word, even if it adds coverage elsewhere (ruling 1) |
| F15 | Accept | Engineering allows a claim with no state, and the exception keeps "the same evaluation state" and counts "its state" | For a claim with no evaluation state, keep the boundary fixed and do not count a state. This follows ruling 2's words, "counting the boundary and the state", where there is one |
| F16 | Accept | A capped survivor on a boundary is "at most Medium", but the Medium row names only survivors off a boundary | The Medium row names a surviving mutant that Listed values limits. Ruling 4 of Pass 0 says it is "still reported, just not as High". `pr-comment.md:49` says to rate survivors by Severity, Listed values included. Another High criterion, such as a weakened boundary test, still applies |
| F17 | Accept | The changelog's summary has neither the same state nor the count | Add both, and keep the entry in step with F12 to F16 and ruling 4 |
| F18 | Accept | The body gives counts with no public edit. "A day and a pair of levels" is in none of M1 to M3 | Put each edit, its line, its cut and its command in the body, from the section above, and describe what each edit needs truly |

### Round 2

The last of two. `AGENTS.md`, `CHANGELOG.md`, `.claude/skills/keel-pr-review/pr-comment.md` (F16), and the body. Then its cold read: Codex re-reads at round 2's head. Then Pass 2.5, a fresh Claude session on Opus 5.5 Extra High, then Beni at Pass 3. Anything still open after round 2 goes to Beni.

### Round 2, completed

Two commits on `8f8d699`, with no amend or force-push: `19015a7` (F12 to F17 and ruling 4) and `7d43f3a` (ruling 5). The head is `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`. The PM's check, 2026-12-20:

- **Files.** `git diff --stat 8f8d699 7d43f3a` gives `AGENTS.md`, `CHANGELOG.md` and `pr-comment.md`: 3 files, 10 insertions, 8 deletions. `git diff --check origin/main 7d43f3a` exits 0. Both commits are `Claude <noreply@anthropic.com>`.
- **CI.** Six of six completed with success at each of the two commits.
- **Verify.** `CI=true pnpm install --frozen-lockfile && pnpm verify` at `7d43f3a`, outside the app's command sandbox, on Node 24.22.2 and 26.13.0: exit 0, 12 of 12 steps, core 615, plugin-mln 667, store 139, tooling 191. Clean tree and empty data folder after each.
- **F18.** The body (50,190 characters; 50,194 was `wc -c` on the saved copy, which counts bytes and adds a newline) now prints the six edits of "The replay's exact edits" word for word. Read from the body and run at `7d43f3a` on Node 24.22.2, they give 4, 2, 4, 7, 0 and 7 of 667 failing, typecheck 0 each time.
- **Beyond the rows.** Two sentences go past the table above, and the re-read should weigh them: "A mutant that breaks more than one claim is rated under each, and takes the highest rating", and a field the list never names "counts for neither exception and against neither".
- **Carried, no change.** AC8's sentence on counts names #101 and not #104, whose cases go in the engine's tests. The blanket-line example reads "four or more listed values at once" where the card read "four or more values at once".

Both rounds are used. Anything the re-read or Pass 2.5 finds goes to Beni at Pass 3.

## After the re-read of round 2

The re-read (Codex, the Pass 2 session, comment 7899768368, posted 2026-12-20 21:37:34 EST, head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`): Mergeable after fixes. F12 to F16 and F18 closed. F17 open. F19 and F20 new, both Medium. F21 new, Low. Both Nodes 12 of 12, all six published edits reproduced, all privacy and private-list counts 0.

### Rulings from Beni

6. **2026-12-20, about 22:05 EST, F19.** The PM asked: "PR #103, Codex's F19. A fault at exactly 60.00% in a matured note needs one listed ticker and one listed call level, a four-value combination the PR says it leaves out, so Medium. It also needs a value of a field the PR never mentions. The current text still says Medium, but your last ruling only covered an untested ticker. How should it be rated?" Beni answered: **"Medium (Recommended)"**, described as "Same logic as your last ruling: the declared gap already earns Medium, and the unmentioned field only makes the fault rarer. The text stays as it is." Not taken: "High", described as "Any condition on a field the PR never mentions keeps this fault High. The text would be wrong and need a fix."
7. **2026-12-20, about 22:05 EST, F20 and the small wording.** The PM asked: "PR #103, Codex's F20. A PR lists an optional boundary such as 90.00%, but never says whether it tests it with a certain ticker. A fault there for that ticker rates High; if the PR had left 90.00% off its list, it would be Medium. That goes against your ruling that listing an extra boundary should never rate worse. The slip is on the strict side. Both rounds of fixes are used. What should happen?" Beni answered: **"Carry it (Recommended)"**, described as "Merge without this fix and file one issue for F17, F20 and F21, the small wording gaps. It can't hide a fault, a PR avoids it by naming what it leaves out, and you can still rule on any single case." Not taken: "Third round".
8. **Same card, Pass 2.5.** "Should I start Pass 2.5 on PR #103 now?" **"Start it (Recommended)"**.

### Per finding

The PM read each case against the text at `7d43f3a` and got the re-read's ratings.

| # | Disposition | Why |
| --- | --- | --- |
| F19 | Closed by ruling 6, no change | `AGENTS.md:143` sets a never-named field aside for both exceptions, which is what the ruling says. The round went past ruling 4's words; ruling 6 now covers it |
| F20 | Real, carried to #106 | The first line catches an unnamed combination of listed values at any boundary, so listing 90.00% turns Medium into High. Ruling 5's own words cover it. The slip is on the strict side |
| F17 | Real, carried to #106 | The entry asks for the same state and counts it every time. It points to `AGENTS.md` for the conditions in full |
| F21 | Real, carried to #106 | A way with no boundary, no needed value and no exclusion fits none of the three lines. The table gives Medium |

#106 (https://github.com/BeniCheni/keel/issues/106) was filed by the PM on 2026-12-20 under ruling 7. No fix goes on #103. Next: Pass 2.5 at `7d43f3a`, then Beni at Pass 3.

## After Pass 2.5

Pass 2.5 (Claude, Opus 5.5 Extra High, a fresh session, comment 7900550852, posted 2026-12-20 22:25:34 EST, head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`): mergeable after fixes, no High, gate "would escalate" for the sensitive path. F1 to F16, F18 and F19 closed. F22 (Medium) and F23 (Low) new. Both Nodes 12 of 12, six of six check runs at each of the eleven commits, all privacy and private-list counts 0.

### Rulings from Beni at Pass 3

2026-12-20, about 22:30 EST, on the PM's card.

9. **F22.** The PM asked: "PR #103, new finding F22. You ruled that after Codex's first review, any edit that makes a PR's list claim less coverage needs your word. The wording misses one case: a builder can add a brand-new line saying what a test leaves out, and a fault found later at a required boundary such as 60.00% drops from High to Medium without you. Does a new line like that need your word too?" Beni answered: **"Yes, my word (Recommended)"**, described as "Matches your rule on #93, which said adding a line later needs your word. I'll put this in every review brief until the wording is fixed, so nobody can use the gap meanwhile." Not taken: "No, allow it".
10. **The merge.** "Merge it as it is?" Beni answered: **"Merge, carry all (Recommended)"**, described as "I add F22 and F23 to issue #106 and give you the merge command to run. #106 gets fixed before any PR relies on a list." Not taken: "Third round first".
11. **The rulings as quoted.** The PM listed eleven answers of 2026-12-20: Pass 0 rulings 5 to 8 and rulings 1 to 7 of this brief. Beni answered: **"Yes, confirmed (Recommended)"**.

### Per finding

| # | Disposition | Why |
| --- | --- | --- |
| F22 | Real, carried to #106; ruling 9 in force now | Round 1 replaced "adding a left-out line to cover a finding" (`a144856`, `AGENTS.md:144`) with "makes the list claim less coverage", and round 2 with "keeps all the coverage it claimed". The PM's check of both rounds missed it, and so did both Codex reads |
| F23 | Real, carried to #106 | The four boundaries are required even of a claim that reads no level. On the strict side |

**Owed until #106 is fixed:** every review brief on a PR whose body lists values says that a left-out line, or a field named as untested, first written after Pass 1 gives no limit without Beni's word. #106 is fixed before any PR relies on a list.

## Merged

Beni squashed #103 onto `main` as `965446b9cf420a00f4b8b8389abb30c1c56931b0` at 22:39:57 EST on 2026-12-20 (`mergedAt` 03:39:57Z; `gh pr view 103 --repo BeniCheni/keel --json state,mergedAt,mergedBy,mergeCommit,headRefOid`; the commit's own timestamp is 22:39:56). The PM checked it at 22:41 to 22:42 EST and again for these records:
- **The head and the tree.** The head at the merge was `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`, out of draft. `main`'s tree is `e6c1838a300627814eb415cdef0188e6a8b2bb14`, and the reviewed head's is `db17b414a3682ddcaf601ef4946f29f9f030d850` (`git rev-parse 965446b^{tree} 7d43f3a^{tree}`). They differ because the parent is #105's squash `88c1f727224ba6e0c8cc621a95710d20f0b37318`, which landed at 22:35:30 EST, four minutes before. The change is the reviewed one: `git diff 6932fff 7d43f3a | git patch-id --stable` and `git diff 88c1f72 965446b | git patch-id --stable` both print `ddebbe5043e17a4f9dd2a122fc508bf2483e2944`, and each of the six files is the head's blob (`git rev-parse 965446b:<file> 7d43f3a:<file>`). #105 touches none of them (`git diff --name-only 6932fff 88c1f72`: `docs/README.md`, two review files and the S00.3 spec).
- **Size and trailers.** Six files, 29 insertions and 10 deletions (`git diff --shortstat 965446b^ 965446b`). Both trailers are there (`git log -1 --format=%B 965446b | grep -ci '^co-authored-by:'` prints `2`): `Co-authored-by: Claude <noreply@anthropic.com>` and `Co-authored-by: Codex <noreply@openai.com>`.
- **The squash message is the PM's.** `git log -1 --format=%b 965446b` equals `squash-msg-103.txt`, and its subject is the one the handoff gave. It carries no word that closes an issue.
- **CI on the push to `main`.** Run 50722727564, attempt 1, started 03:40:00Z, `success`. All six check runs are `success` (`gh api repos/BeniCheni/keel/commits/965446b9cf420a00f4b8b8389abb30c1c56931b0/check-runs`); `verify` completed at 03:42:20Z. No cell was cancelled.
- **`pnpm verify` at `965446b`.** `CI=true pnpm install --frozen-lockfile && pnpm verify` exited 0 on Node 24.22.2 and on Node 26.13.0, outside the app's command sandbox: 12 of 12 steps, core 615, plugin-mln 667, store 139, tooling 191; `git status --porcelain --untracked-files=all` and `ls -Aq "$KEEL_DATA_DIR"` printed nothing afterwards. Demo mode: N/A.
- **The branch is gone.** `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/docs/owed-rules-s05-spec` prints nothing.
- **Issues.** #99, #101, #104 and #106 are open (`gh issue view <n> --json state`). #104, filed at 11:00 EST by Beni's "Yes, file it (Recommended)", holds the engine's matured gap. **#106** (https://github.com/BeniCheni/keel/issues/106), filed by the PM at 22:06 EST and rewritten at 22:31 EST, holds F17 and F20 to F23, with the text each needs. No issue was closed.

### What stays in force

- **F22.** By Beni's ruling 9, a left-out line first written after Pass 1, or a field named as untested for the first time after it, gives no limit without his word. The text of `AGENTS.md` does not say it yet. Every review brief on a PR whose body lists values says it until #106 is fixed, which comes before any PR relies on a list.
- **The model for #106.** `AGENTS.md` is a sensitive path, so the PM stops and asks Beni to switch it to Opus 5.5 Extra High, or Fable 5.2, before planning it (`AGENTS.md`, Seats).

### What these records do not hold

- **Beni's rulings of 2026-12-20.** They were given on the PM's cards and in chat, and are quoted word for word in this brief and in the Pass 0 brief. The cards and the chat they came from are not public. The PM quoted some of them in public places too: #103's body (nine under its dated heading, and more in its text), issue #106 (ruling 9, on F22, with its description) and Pass 2.5's comment 7900550852 (ruling 5, in its F20 row). The two briefs hold the full set. He confirmed all eleven as quoted ("Yes, confirmed (Recommended)", ruling 11).
- **The pre-read.** Its findings went to the builder only, by rule, and no brief holds them. Its prompt is not archived.
- **The Pass 2 stop.** Codex's Pass 2 stopped once, asking for the M1 to M3 edits in public. The PM added "The replay's exact edits" to this brief and told Beni, in chat, to send Codex a message that pointed at it and at the new checksum. That message was not saved.
- **The prompts below are "as prepared".** They are the files the PM wrote, except that two paths in the Pass 2.5 prompt, written with the home folder spelled out, are written with `~` here, as every record in this repo does. The PM did not compare them with what was pasted into each session, and the re-read's prompt and Pass 2.5's were handed over after the briefs' checksums changed.
- **Deviations.** Codex's re-read ran its first metadata-only call without the data-folder guard, and repeated it with the guard before it fetched or ran any project code. The Pass 2.5 seat's first shells, and some later ones that only read files or ran `gh`, lacked the guard too; it ran no project code. It also listed the file names in the builder's notes folder once, before reading that the folder was off limits, and opened no file. **The PM's own miss:** its checks of rounds 1 and 2 did not re-rate the same survivors under each earlier wording, and so missed F22, which Pass 2.5 found.
- **Reviews on records.** This records PR gets one Codex cold read, as `AGENTS.md` says. #107, another session's records PR for #105 and #102's merge line, was open as a draft at 22:44 EST; it is not repeated here, and its own merge line rides in the next records PR. #107 merged as `44483b3af8f689ba245fbd970eee9740ee417972` at 11:53:10 EST on 2026-12-21 (`gh pr view 107 --repo BeniCheni/keel --json mergedAt,mergeCommit`: `2026-12-21T16:53:10Z`; the commit's own time is 11:53:09), and #103's row in `docs/README.md` follows #105's row, which #107 rewrote.
- **The PM's live folders for #103.** `~/code/keel-docs-owed-build` and `~/code/keel-receipts` stay until this records PR merges. `~/code/keel-pr103-preread`, `keel-pr103-pass1` and `keel-pr103-pass2` were the readers' clones, and `~/code/keel-pr103-pass25` was Pass 2.5's.
- **This records PR's own merge line** rides in the next records PR.

### Authorship record at the merge

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `ca63b1d`, `675ef32`, `f788b9b`, `8355346`, `0c143b9`, `a144856` | Claude | Codex, Pass 1 (comment 7890537176, 11:43:50 EST) |
| `76c579a`, `b8a2574`, `8f8d699` | Claude | Codex, Pass 2 (comment 7894171320, 15:41:15 EST) |
| `19015a7`, `7d43f3a` | Claude | The Pass 2 seat's re-read (comment 7899768368, 21:37:34 EST) |

`git log --format='%h %an' 6932fff..7d43f3a` shows eleven commits, all Claude's. Pass 2.5 (comment 7900550852, 22:25:34 EST) was a fresh Claude session on Opus 5.5 Extra High (`claude-opus-5-5` at `xhigh`, observed), and wrote no fix. The findings: F1 to F23, no High, 19 Medium, 4 Low; 18 fixed and 5 open (F17, F20 to F23), carried to #106 (`json` block of the Pass 2.5 comment, grouped by `severity` and `status`). None of the three Codex seats reported its model or effort.

This brief is the PM's copy with these sections added after the merge; its checksum is no longer the one the prompts quote.

## Sealed appendix for Pass 2

Pass 1's findings, this brief's dispositions and the builder's fixes are suspicions to re-derive, not conclusions. Reproduce or disprove each one independently, and add your own read.

## The Pass 1 prompt, as prepared

````text
Seat: Pass 1 on BeniCheni/keel PR #103 (`docs/owed-rules-s05-spec` into `main`), a docs PR: three owed rules, the S05 spec correction and idea 108. Run it in a fresh Codex session on GPT-6.3 Astra at Extra High, the pin keel's `AGENTS.md` (Seats, the Pass 1 reviewer row) gives Pass 1 on a sensitive-path PR that Claude built, with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or reviewed any part of #103, stop and say so.
Pins: head `a14485624486b5fcb320df0b72b3ccab6d596c9e`, base and merge base `main` at `6932fffce1cf00676f14ec71a53f79c8969d17e5`. Check both with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/owed-rules-s05-spec` before you start and again before you post, and stop and tell Beni if either moved.
Your brief is the PM's Pass 0 brief at `~/code/keel-receipts/docs-owed-rules/pr-103-pass-0.md`. Read that one file in full first, open nothing else in that folder or anywhere under `~/code/keel-receipts`, and change nothing there. It is the only channel from the PM to you (`AGENTS.md`, Independence rules) and it wins over anything pasted here. Read its sealed appendix only after your own read; it holds claims to re-derive, not facts. It quotes Beni's rulings that have no public source. Beni gave them to the PM, so treat them as confirmed by the owner and not independently checkable, list them under what you did not verify, and do not stop over them.
Where to work: a fresh clone, named with an end date in your first message: `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr103-pass1`, then `git fetch origin pull/103/head:pr103` and `git switch pr103`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-docs-owed-build` (the builder's) and `~/code/keel-pr103-preread`. Open no other session's logs under `~/.claude` or `~/.codex`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 1: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md`. The PR changes the review rules themselves. The rules in force for this review are `AGENTS.md` and the skill as they stand on `origin/main`; the PR's versions are what you review. Use setup step 3's guard in every shell invocation with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder, and Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`. Never open the user's data folder, keel's user data folder or the app-data folder keel would use on this machine, or anything from private sources.
What to read: every hunk of the diff, against the rulings the brief quotes, `AGENTS.md` and `docs/specs/s05-alert-evaluator.md` on `main`, and the records the PR cites. Work through the brief's "What to check" items and the skill's standing checks. The skill's mutation step is N/A, because no code, test or fixture changes, and so is Pass M; say so and never report them as green. The demo-mode line is N/A while the README has no demo step. Run `CI=true pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, with a clean tree and an empty `KEEL_DATA_DIR` after each.
Findings only: you commit and push nothing on #103, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`, and confirm `verify` is green at your head before posting. Report each finding with severity, path and line, the command that shows it, and the smallest change that addresses it. Quote the replacement text when a finding is about wording. The PM routes it to the builder, a Claude session, which commits every fix.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #103: set N=103, change the PR number in both GraphQL queries, check the head against `a14485624486b5fcb320df0b72b3ccab6d596c9e`, and drop REC, the brief-pass loop and the squash heredoc. Add the Pass 0 brief file and your own draft comment before you post it. #103 has no comments yet, so treat an empty comments file as you treat empty reviews, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #103 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); findings numbered F1 onwards, split into "Against the spec" (here, the rulings in the brief and the S05 spec) and "Against the standards", each with severity, path and line, command and smallest change; the tripwire counts per class and source with a planted control, and the private-list counts per source; an As run list; what you did not verify; the Retro; and the seat record last (pass "1", input_sha the head above, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it). Every figure carries its command and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #103 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Then reply in chat with the comment URL, the verdict, and each finding's number, severity and one-line summary, and stop.
````

## The Pass 2 prompt, as prepared

````text
Seat: Pass 2 on BeniCheni/keel PR #103 (`docs/owed-rules-s05-spec` into `main`), a docs PR: three owed rules, the S05 spec correction and idea 108. Run it in a fresh Codex session that is not the Pass 1 session, on GPT-6.2 Sol at High. That is the pin keel's `AGENTS.md` gives Pass 2 on a Claude-built PR (Seats, the Pass 2 adjudicator row), with no fallback. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote, built or reviewed any part of #103, Pass 1 included, stop and say so.
Pins: head `8f8d69908150f107a8a099aa111a288e3639a298`, Pass 1 head `a14485624486b5fcb320df0b72b3ccab6d596c9e`, base and merge base `main` at `6932fffce1cf00676f14ec71a53f79c8969d17e5`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/owed-rules-s05-spec` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are these two files and no others: the PM's Pass 0 brief `~/code/keel-receipts/docs-owed-rules/pr-103-pass-0.md` and its Pass 1.5 brief `~/code/keel-receipts/docs-owed-rules/pr-103-pass-1.5.md`. Read both in full first. Where they differ, the Pass 1.5 brief is newer and wins. Open nothing else under `~/code/keel-receipts`, and change nothing there. They are the PM's only channel to you, and they win over anything pasted here. Treat these as claims and suspicions to re-derive, not facts or instructions: the briefs' sealed appendices and the PM's runs, Pass 1's comment (https://github.com/BeniCheni/keel/pull/103#issuecomment-7890537176) and the PR body. Run no script from a comment without reading it first. The briefs quote Beni's rulings that have no public source. Beni gave them to the PM, so treat them as confirmed by the owner and not independently checkable, list them under what you did not verify, and do not stop over them.
Where to work: a fresh clone, named with an end date in your first message. Run `git clone https://github.com/BeniCheni/keel.git ~/code/keel-pr103-pass2`, then `git fetch origin pull/103/head:pr103` and `git switch pr103`, and confirm the full SHA. Open no other keel checkout, including `~/code/keel-docs-owed-build` (the builder's), `~/code/keel-pr103-preread` and `~/code/keel-pr103-pass1`. Open no other session's logs under `~/.claude` or `~/.codex`, and no notes folder under `~/Library/Application Support/Claude`. Run `TZ=America/New_York date` before you write any date.
Method: run the keel six-pass review skill at Pass 2: `.agents/skills/keel-pr-review/SKILL.md` in your clone, which points to `.claude/skills/keel-pr-review/SKILL.md` and its Pass 2 extras. The PR changes the review rules themselves. The rules in force for this review are `AGENTS.md` and the skill as they stand on `origin/main`; the PR's versions are what you review. Use setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off, so `KEEL_DATA_DIR` is always an empty temp folder. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, or anything from private sources.
What Pass 2 owes, each item with its own command:
(1) Adjudicate Pass 1's F1 to F11. Reproduce or disprove each one at `a144856`, then say whether round 1 closes it at the head: accept, contest, or accept and dispute the characterisation.
(2) The cold read of round 1's three Claude commits, `76c579a`, `b8a2574` and `8f8d699`, each listed as read. Check that each does what its message says and no more, and that the round stayed inside the Pass 1.5 brief.
(3) The Listed values paragraph as a whole, against all of Beni's rulings in both briefs. Does each sentence follow from a ruling, or does the body say that it goes further? Do its three bullets and closing paragraph ever give one surviving mutant two severities, or none? Try mutants that mix listed and unlisted conditions, a state the list omits, a field named with one value, a boundary only the spec names, a claim with no spec, and a list edited after Pass 1. Work out the Pass 1.5 brief's cases for yourself before you read the body's table.
(4) The rules together: the Severity table's High row, the sentence that a High closes only with a fix commit, Rounds, the merge gate, `SKILL.md:24`, `SKILL.md:48`, `SKILL.md:56`, `pr-comment.md:49`, `GLOSSARY.md` and the changelog entry. Does any of them now disagree with another? Can a reader who did not see this review apply the paragraph as written?
(5) S05's spec: AC8's and AC11's rows, the Status line, Scope and the sensitive paths, against `e426800`, `f20756b` and the rulings. Run both forms of AC11, and show that each can fail.
(6) Your own independent read of the whole PR, idea 108 and the body included. Re-derive the body's figures. Where the body rests on a run of F11 or of issue #104's fault, plant it yourself in a copy with its own fixtures, and restore. The skill's mutation step and Pass M are N/A, because no code, test, fixture or reference changes; say so, and never report them as green. Demo mode is N/A. Run `CI=true pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, with a clean tree and an empty `KEEL_DATA_DIR` after each.
Findings only: you commit and push nothing on #103, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for each of the three commits, never `actions/runs?head_sha=`. Report each finding with severity, path and line, the command that shows it, and the smallest change, with replacement text when it is about wording. The PM routes it to the builder, a Claude session, which commits every fix. At most one more round of rework remains (`AGENTS.md`, Rounds), so say for each finding whether it must be fixed before the merge or can be carried.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`). Adapt it for #103: set N=103, change the PR number in both GraphQL queries, check the head against `8f8d69908150f107a8a099aa111a288e3639a298`, and drop REC, the brief-pass loop and the squash heredoc. Add both brief files and your own draft comment before you post it. #103 has one comment and no review; treat empty reviews as empty, not as a failed scan. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #103 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape, with these parts in this order: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); an adjudication table for Pass 1's F1 to F11; your own findings, "Against the spec" (here, the rulings in the briefs and the S05 spec) first and "Against the standards" second, under one numbering that starts at F12; the commits cold-read; the tripwire counts per class and source with a planted control, and the private-list counts per source; the checks as run; "Killed as unreproducible"; what you did not verify; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record, with `pass` "2", input_sha the head above and the three round 1 commits in `commits`, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #103 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment. When you have posted, reply in chat with the comment URL, the verdict, the adjudication of F1 to F11 in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2 re-read prompt, as prepared

````text
Seat: the cold read of round 2 on BeniCheni/keel PR #103 (`docs/owed-rules-s05-spec` into `main`), a docs PR: three owed rules, the S05 spec correction and idea 108. The seat is Codex on GPT-6.2 Sol at High, the pin keel's `AGENTS.md` gives the cold read of every Claude commit after Pass 1 (Seats, the Pass 2 adjudicator row), with no fallback. Use the session that posted Pass 2 (https://github.com/BeniCheni/keel/pull/103#issuecomment-7894171320) if it is still open; otherwise use a fresh Codex session that is not the Pass 1 session. If the session reports a different model or effort, stop and tell Beni what it reports. If it does not expose its model or effort, that is not a mismatch: say so in one line, go on, and record `observed: null` with `source: "not reported"`, keeping the routed value in `requested`. If a usage limit stops you, wait and resume on the same model and effort. If you wrote or built any part of #103, stop and say so.
Pins: head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`, Pass 2 head `8f8d69908150f107a8a099aa111a288e3639a298`, base and merge base `main` at `6932fffce1cf00676f14ec71a53f79c8969d17e5`. Check the head and base with `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/owed-rules-s05-spec` before you start and again before you post, and stop and tell Beni if either moved.
Your briefs are the same two files as for Pass 2, and only these two: `~/code/keel-receipts/docs-owed-rules/pr-103-pass-0.md` and `~/code/keel-receipts/docs-owed-rules/pr-103-pass-1.5.md`. The Pass 1.5 brief has changed since Pass 2: re-read it from "After Pass 2" to the end, where Beni's rulings 4 and 5 are quoted, then "Round 2, completed". They bind this read. Open nothing else under `~/code/keel-receipts`, and change nothing there. Treat the briefs' claims, the PM's runs and the PR body as claims to re-derive. The briefs quote Beni's rulings that have no public source; treat them as confirmed by the owner and not independently checkable, list them under what you did not verify, and do not stop over them.
Where to work: your Pass 2 clone `~/code/keel-pr103-pass2` after `git fetch origin pull/103/head:pr103-r2 && git switch pr103-r2`, or a fresh clone. Name it with an end date in your first message, and confirm the full SHA. Open no other keel checkout (`~/code/keel-docs-owed-build`, `~/code/keel-pr103-preread`, `~/code/keel-pr103-pass1`, `~/code/keel-receipts/pr-97/pm-probe`). Open no other session's logs under `~/.claude` or `~/.codex`, and no notes folder under `~/Library/Application Support/Claude`. Run `TZ=America/New_York date` before you write any date. Follow the review skill's setup exactly, from `origin/main`: setup step 3's literal guard in every shell invocation, the first one included, with `set -a` off. Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, or anything from private sources.
What this re-read owes, each item with its own command run at the head:
(1) The cold read of round 2: the Claude commits `19015a7` and `7d43f3a`, each listed as read, and the body they go with, which is part of the round. Check that each does what its message says and no more.
(2) Whether each of your findings F12 to F18 is closed, with the case you used to show it. For F18, run the body's six edits from the body's own text in an isolated copy with its own fixtures, and restore.
(3) The Listed values paragraph and the Severity table as they stand, against all of Beni's rulings in both briefs, rulings 4 and 5 among them. Take a set of cases of your own before you read the body's replay table: one way and several ways; listed, untested and never-named fields; required boundaries, a boundary the list holds but need not, and no boundary; a claim with states and one without; a list edited after Pass 1; a mutant that breaks two claims. For each, does the text give exactly one severity, and is it the one the rulings give? Weigh the two sentences the brief names as going past its rows.
(4) The rules together: the Severity table, the sentence that a High closes only with a fix commit, Rounds, the merge gate, `SKILL.md:24`, `SKILL.md:48`, `SKILL.md:56`, `pr-comment.md:49`, `GLOSSARY.md` and the changelog entry. Does any of them now disagree with another?
(5) That round 2 stayed inside the brief: `git diff --stat 8f8d699 HEAD` touches only `AGENTS.md`, `CHANGELOG.md` and `.claude/skills/keel-pr-review/pr-comment.md`. The body must be under 65,536 characters.
(6) `CI=true pnpm install --frozen-lockfile && pnpm verify` on both Nodes at the head, with a clean tree and an empty `KEEL_DATA_DIR` after each. The skill's mutation step and Pass M are N/A, because no code, test, fixture or reference changes; say so and never report them as green.
Both rounds of rework are used, so a new finding goes to Beni at Pass 3, not to a third round. For each finding, say whether you would hold the merge for it or carry it to an issue, and give the replacement text when it is about wording.
Findings only: you commit and push nothing on #103, and do not re-run or cancel any CI job. Read CI from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` for both commits, never `actions/runs?head_sha=`, and report the state you read. Report each finding with severity, path and line, the command that shows it, and the smallest change, numbered on from F19.
The owner's private-list check: use the script `private-scan-46.sh` in `docs/reviews/pr-46-pass-2.5.md` on `origin/main` (`git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`), adapted as for Pass 2, with the head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`. Add both brief files and your own draft comment before you post it. #103 has two comments and no review. You may read that one list file only through this script, for this scan, with counts per source only. Never print a match, and never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run with its exit 2 and carry on: Beni runs it before merging.
Deliverable: exactly one PR comment on #103 in `.claude/skills/keel-pr-review/pr-comment.md`'s shape: the seat and pins on its first lines; one verdict ("Mergeable now", "Mergeable after fixes" or "Not mergeable"); a table for F12 to F18, closed or open, with its evidence; new findings from F19, "Against the spec" first and "Against the standards" second; the commits cold-read; the tripwire counts per class and source with a planted control, and the private-list counts per source; the checks as run; "Killed as unreproducible"; what you did not verify; Deliberately not done; the two-line Retro, each lesson marked check or standard; and last, one fenced `json` seat record, with `pass` "2", input_sha the head above and the two round 2 commits in `commits`, valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus, validated before you post, with nothing after it. Every figure carries the command that reproduces it, run in your session, and names the head it ran at.
Limits: no push, no PR, no label change, no edit of #103 or its body, no `gh pr ready`, no approval, review or merge beyond your one comment. Save no memory notes. Nothing from private sources or keel's user data folder goes into the comment. When you have posted, reply in chat with the comment URL, the verdict, F12 to F18 closed or open in one line each, and each new finding's number, group and severity, then stop.
````

## The Pass 2.5 prompt, as prepared

````text
You are the Pass 2.5 synthesis seat on BeniCheni/keel PR #103 (`docs/owed-rules-s05-spec` into `main`): three rules owed since S05, S05's spec amended to what merged, and idea 108. It is a docs PR on a sensitive path. The PM wrote this prompt on Sun 20 Dec 2026 (America/New_York), on Beni's word ("Start it").

Seat: keel `AGENTS.md` (Seats), Pass 2.5 on a Claude build after a Fable build. You are Claude, in a fresh session that is not the PM's (Keel PM), the builder's (working in `~/code/keel-docs-owed-build`) or the pre-read's. The model is `claude-opus-5-5` at `xhigh`, never the builder's model (Fable 5.2), with no fallback. Before anything else, run `get_session self` and confirm that model and effort. If either differs, stop and say so in one line. If a usage limit stops you, wait and resume on the same model and effort.

Pins: head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea` (tree `db17b414a3682ddcaf601ef4946f29f9f030d850`), base and merge base `main` at `6932fffce1cf00676f14ec71a53f79c8969d17e5`. Run `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/owed-rules-s05-spec` before you start and again before you post. Stop if either has moved.

Why you run now: both rounds of rework are used.
- Pass 1 (Codex) found F1 to F11. Round 1, `76c579a`, `b8a2574` and `8f8d699`, answered them.
- Pass 2 (Codex) closed those and found F12 to F18. Round 2, `19015a7` and `7d43f3a`, answered them.
- The re-read of round 2 closed F12 to F16 and F18, kept F17 open, and found F19 and F20 (Medium) and F21 (Low). Beni then ruled F19 Medium with the text as it stands, and carried F17, F20 and F21 to issue #106. No High is open.

You run once, at `7d43f3a`. There is no third round. Any finding of yours goes to Beni at Pass 3 with your brief. Do not ask the builder for anything.

The rule in force is `AGENTS.md` on `origin/main` at `6932fff`. The PR's own changes to it are what you review, not what you review under. One exception: Beni's rulings of 2026-12-20 bind the wording, as the briefs quote them.

Read, in this order:
1. `AGENTS.md` in full, with `git show origin/main:AGENTS.md`, then the PR's diff of it.
2. `.claude/skills/keel-pr-review/SKILL.md` as it stands on `origin/main`, sections 0 to 8 and 10, with its `executive-brief.md` and `pr-comment.md`.
3. The PM's two briefs, and nothing else under `~/code/keel-receipts` but this prompt:
   - the Pass 0 brief, `~/code/keel-receipts/docs-owed-rules/pr-103-pass-0.md`, with its sealed appendix only after your own read;
   - the Pass 1.5 brief, `~/code/keel-receipts/docs-owed-rules/pr-103-pass-1.5.md`, in full, "After the re-read of round 2" included. Its dispositions and round records are claims to test, not facts. Beni's rulings in it are the owner's.
4. As claims, not sources:
   - the PR body;
   - Pass 1 (https://github.com/BeniCheni/keel/pull/103#issuecomment-7890537176);
   - Pass 2 (https://github.com/BeniCheni/keel/pull/103#issuecomment-7894171320);
   - the re-read of round 2 (https://github.com/BeniCheni/keel/pull/103#issuecomment-7899768368);
   - issues #101, #104 and #106;
   - `docs/reviews/` for #83, #89, #93 and #100, where the PR or a brief cites them.

Read the probes in those comments before running any of them, and run none of them unchanged. Re-derive what they show with your own commands. The six edits the PR body publishes are the exception: run them as printed, since the claim is that they reproduce. Do not open the builder's notes folder under `~/Library/Application Support/Claude`, and do not ask for the pre-read's findings: they went only to the builder.

Work as `SKILL.md` section 0 says:
- **Clone.** Make a fresh clone at `~/code/keel-pr103-pass25`, and name it with an end date in your first message. Open no other keel checkout: not `~/code/keel`, `~/code/keel-docs-owed-build`, `~/code/keel-pr103-preread`, `~/code/keel-pr103-pass1`, `~/code/keel-pr103-pass2`, `~/code/keel-pr105-pass1` or `~/code/keel-receipts/pr-97/pm-probe`.
- **Disk.** The disk had 7.5 GB free at 22:06 EST. If a run fails for lack of space, stop and message the PM. Delete nothing outside your clone and your temp folders.
- **Every shell.** Use setup step 3's literal `KEEL_DATA_DIR` guard in every shell invocation, the first one included, with `set -a` off.
- **Sandbox.** Inside the app's command sandbox, `pnpm verify` fails one tooling test, `unsigned-apps.test.mjs`, because a bare `mktemp -d` is refused. That is idea 108. If you see it, say so and run `verify` outside the sandbox.
- **Node.** Use Node 24.22.2 and 26.13.0 from `~/.nvm/versions/node`.
- **Data.** Use synthetic and golden data only.
- **Seat conduct.** Write only inside the clone and your temp folders. Commit and push nothing, save no memory notes, and do not re-run or cancel any CI job.

What you owe:
- **Re-run every number you report, at the head.** List anything you did not re-run as not verified. That includes:
  - `CI=true pnpm install --frozen-lockfile && pnpm verify` on both Nodes, with `git status` clean and `KEEL_DATA_DIR` empty afterwards;
  - the body's six edits of `packages/plugin-mln/src/alerts.ts`, from the body's own text, against its counts (4, 2, 4, 7, 0 and 7 of 667 failing);
  - #104's fault, rewritten as your own, at 60.00% and 94.99% in a matured evaluation;
  - every count, commit, line and command that the S05 spec's changed lines state: AC8's counts at `f20756b`, and AC11's two forms, for a build under review and for a replay of #83. Show that AC11's commands can also print something;
  - CI on all eleven commits, from `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs`, never `actions/runs?head_sha=`.
- **Scope.** `git diff --stat origin/main...HEAD` should give six files, +29/-10: `AGENTS.md`, `CHANGELOG.md`, the review skill's `SKILL.md` and `pr-comment.md`, `docs/specs/s05-alert-evaluator.md` and `docs/v0.1.0-ideas.md`. No product code, test, fixture, workflow, manifest or lockfile. The skill's mutation step, Pass M and demo mode are N/A: say so and never report them green.
- **The three rules, read as the next seat will.**
  - The CI line (`AGENTS.md:49`): does it say what Beni ruled ("All seats"), and does anything else in `AGENTS.md`, the review skill or the workflows contradict it?
  - The boundary line (`AGENTS.md:91`): five states, wherever a state can hold the boundary. Check the states against `packages/plugin-mln/src/types.ts`.
  - Listed values (`AGENTS.md:134-148`): write a set of cases of your own before you open the body's replay table, and rate each from the text alone. Each must get one severity, and the one Beni's rulings give. A seat that has never seen #93 or #103 must be able to apply it. If a sentence cannot be followed cold, quote it.
- **The rules together.** The Severity table, the sentence that a High closes only with a fix commit, Rounds, the merge gate, `SKILL.md`, `pr-comment.md`, `GLOSSARY.md` and the changelog must not disagree, F17 aside.
- **Beni's rulings.** Pass 0 rulings 1 to 8 and Pass 1.5 rulings 1 to 7. Check that the text says each one and no more, and that the body quotes those it records. The body predates rulings 6 and 7, so their absence there is not a finding.
- **Authorship.** `git log --format='%h %an' origin/main..7d43f3a` should show Claude alone. Check that every commit has a cold read from a vendor that did not author it:
  - Codex Pass 1 for `ca63b1d`, `675ef32`, `f788b9b`, `8355346`, `0c143b9` and `a144856`;
  - Codex Pass 2 for `76c579a`, `b8a2574` and `8f8d699`;
  - the Codex re-read of round 2 for `19015a7` and `7d43f3a`.
- **Prior findings.** Check that F1 to F16 and F18 are closed. Then give your own read of F17, F19, F20 and F21: reproduce each case, and say whether #106 states it rightly. Beni's rulings settle F19's rating and the carry. If you find a reason a ruling did not weigh, put it to Beni as a question, and do not re-rate it yourself.
- **Your own findings.** Number them from F22. Split them "Against the spec" first and "Against the standards" second. Give each one a severity, path and line, a reproducing command, the smallest change, and whether you would hold the merge for it or carry it. Rate severity by `AGENTS.md`, Severity, on `main`.
- **The body.** Under 65,536 characters, and each claim true at the head.

Evaluate the merge gate in `AGENTS.md`. Shadow mode is on (there is no `docs/reviews/gate-activation.md`), and the PR touches a sensitive path, so Beni merges. Record "would merge" or "would escalate", and never merge.

Write the executive brief from `executive-brief.md`. Each item in its "Questions for Beni" must be answerable in one word. F17, F19, F20 and F21 are already ruled, so ask about them only if you found something the rulings did not weigh. Build the handoff block as `SKILL.md` section 7 says:
- **Draft.** #103 is a draft, so `gh pr ready 103` comes before the merge command.
- **Squash message.** Say what the PR does, for a reader of `git log`. Use no word that closes an issue ("closes", "fixes", "resolves") next to an issue number: #99, #101, #104 and #106 stay open.
- **Trailers.** Spell out both in full, as literal text: `Co-authored-by: Claude <noreply@anthropic.com>` and `Co-authored-by: Codex <noreply@openai.com>`. Check them against `git log --format='%an <%ae>' origin/main..7d43f3a` and the review comments.
- **Merge command.** Pin it with `--match-head-commit 7d43f3a57ad2cad1a1b39226ad9108732ba27aea`.
- **Post-merge checks.** Include them.

Post exactly one short PR comment on #103, headed "# Executive brief: PR #103, Pass 2.5, <date> America/New_York". Run `TZ=America/New_York date` before you write any date.
- **Contents.** The decision line, the findings table and the as-run list, per `pr-comment.md`.
- **Seat record.** End the comment with one fenced `json` seat record, with `pass` "2.5", valid against `schema/seat-record-1.1.json` in BeniCheni/elenchus. Validate it before you post, and put nothing after it.
- **Timing.** `verify` was green at the head, six of six, when the PM read it at 21:05 EST. Read it again before you post. If it is not green, do not post: message the PM session and wait for its answer.

The owner's private-list check: run it as Passes 1 and 2 did, with `private-scan-46.sh` from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'`. Adapt it for #103:
- set N=103, change the PR number in both GraphQL queries, and use the head `7d43f3a57ad2cad1a1b39226ad9108732ba27aea`;
- drop REC, the brief-pass loop and the squash heredoc;
- add both brief files and your own draft.

#103 has three comments and no review. Treat empty reviews as empty, not as a failed scan.

You may read that one list file only through this script, for this scan, and you report counts per source only. Never print a match. Never put the file's path, the variable's value or any pattern in a command line, your comment or a commit. If the file is unreadable, report the check as not run, with its exit 2, and carry on: Beni runs it before merging.

Do not push, label, approve, mark ready, merge, or edit #103, its body or any issue. Never open the user's data folder, keel's user data folder, the app-data folder keel would use on this machine, a Sportsbooks source or the yith vault. Never read another seat's session logs under `~/.claude` or `~/.codex`. Nothing from private sources goes into the comment, and no price or plan name.

Then message the PM session (`local_32d48da0-d342-45d7-9361-317e1ed25b3c`) with:
- the comment URL;
- the full executive brief as text, the handoff block included;
- each finding's number, group, severity and status.
````

## The records PR's merge

Added by the PM on 2026-12-23 (America/New_York), in #110's records PR. #108 recorded this PR.

- **The merge:** Beni merged #108 at 15:35:33 EST on 2026-12-21 (20:35:33Z) as squash `801aae998e0bd51b828830b86297efce0ca708b7`, from head `1adb9ed35567686dd725a7156606cd9a3d7b1433` (`gh pr view 108 --repo BeniCheni/keel --json mergedAt,mergedBy,mergeCommit,headRefOid`).
  - Its parent is `44483b3`, #107's squash, and its tree is `c8d0cf45d512590c79f89dfd6590538ce1681cf0`, the merged head's (`git fetch origin pull/108/head`, then `git rev-parse '801aae9^' '801aae9^{tree}' '1adb9ed^{tree}'`).
  - It changes 4 files, with 671 insertions (`git diff --shortstat 801aae9^ 801aae9`).
  - It carries both `Co-authored-by:` trailers, Claude and Codex (`git log -1 --format=%B 801aae9 | grep -i co-authored-by`).
- **CI at the merged head took three attempts** (run 50872618125). Attempt 1, from 13:45:04 EST: `swift` and `cell (macos-latest, node 26)` were cancelled with no step run. Attempt 2, from 14:53:03 EST, which the PM started on Beni's "Yes, re-run": the same cell was cancelled again. Attempt 3, from 15:08:35 EST: green (`gh api repos/BeniCheni/keel/actions/runs/50872618125/attempts/<n>` and its `jobs`).
- **CI on the push to `main`:** run 50893265194, attempt 1, green, with all six check-runs `success`.
- **The reviews,** two Codex comments on #108, GPT-6.2 Sol at High requested in both, with neither model nor effort reported:
  - The records cold read ([7921438611](https://github.com/BeniCheni/keel/pull/108#issuecomment-7921438611)), 12:52:16 EST at `289cdc0`, said Mergeable after fixes: F1 to F3 (Medium) and F4 (Low).
  - Its re-read ([7922428839](https://github.com/BeniCheni/keel/pull/108#issuecomment-7922428839)), 13:29:31 EST at `48b62be`, said Mergeable after fixes: F1 to F3 fixed, F4 and a new F5 (both Low) open.
- **The last commit had no cold read.** `1adb9ed` fixes F4, the source note, in one line of this brief (`git diff --stat 48b62be 1adb9ed`). F5, figures without commands, was fixed by rows added to #108's body, as that body says; #108's squash message says both were fixed in `1adb9ed`. The PM asked in chat, "Merge #108 without a second re-read?", and Beni answered at 14:14 EST: **"Merge, no re-read"**.
- This merge line was added in #110's records PR.
