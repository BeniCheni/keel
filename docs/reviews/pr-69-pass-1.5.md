# Pass 1.5 brief: PR #69 (the PM's answer to the fast-track cold read)

*Records copy, 2026-11-30: pushed in #69's records PR from the PM's receipts folder. The
authorship table's last row is filled in, and the addendum after the re-read is new. The count of findings accepted as stated is corrected from ten to nine (F3 to F10 and F12), after the records cold read on #70.*

Written by the PM on 2026-11-30 (America/New_York), answering Codex's
[Pass 1 comment](https://github.com/BeniCheni/keel/pull/69#issuecomment-7294248460) at `53d4e76`
(verdict "not mergeable": two High, eight Medium, two Low). Kept in the PM's receipts folder until
#69's records PR saves it as `docs/reviews/pr-69-pass-1.5.md`.

The PM re-ran each finding's cited command or read its cited source, at `53d4e76`, before answering.
Nine are accepted as stated. Two are accepted with their severity contested, and Beni ruled both
contests. One is killed by Beni's ruling. Every accepted change goes to the builder as round 1 of
the at most two rounds in `AGENTS.md` (Rounds).

## Beni's rulings on this brief

Both came at 19:06:40 EST on 2026-11-30, in the PM's session.

9. **"Medium: a claim in docs (Recommended)"**, to "On keel PR #69, Codex graded two glossary
   payoff misstatements High (Premium omits the ÷12, Barrier hides the call-level test at the final
   date). keel's Severity table also lists 'a wrong or stale claim in docs' as Medium. How should
   these two close?". The option read: "Accept both observations, contest the severity: the glossary
   is docs, and the engine and its tests are already right. They close with the wording fix and
   Codex's re-read, and fast-track stays."
10. **"Yes, the blank line is fine (Recommended)"**, to "Ruling 8(d) said README gets 'one pointer
    line and nothing else'. The diff adds the pointer plus a blank line that separates it as its
    own paragraph (Codex F11, Low). Is that within your ruling?". The option read: "A blank line
    adds no content; it only keeps the pointer from merging into the paragraph above. F11 is killed
    by your ruling."

## Dispositions

| # | Codex severity | Disposition | Severity now | Reason and the PM's check |
| --- | --- | --- | --- | --- |
| F1 | High | Accept the observation, contest the severity | Medium (ruling 9) | Right: "the yearly rate for each month" reads as twelve times the payout. S03 line 201 gives `premium(m) = cents(100000 × rate × m / 120000)`. The engine and its tests are right; the wrong claim is in docs, which the Severity table names Medium. |
| F2 | High | Accept the observation, contest the severity | Medium (ruling 9) | Right: `settleFinal` in `packages/plugin-mln/src/engine.ts` tests the call level before the barrier, and pays principal plus premium at or above it. The Barrier entry's "when it is not called" hides that path. Same severity reason as F1. |
| F3 | Medium | Accept | Medium | S02.1 line 12: "Nothing infers it." The step-by-frequency estimate covers call observation dates only. |
| F4 | Medium | Accept | Medium | S04 line 125: the split check pairs an import's consecutive accepted closes and the one eligible stored close before them. |
| F5 | Medium | Accept | Medium | Product research line 226: unverified inputs never escalate past in-app, except A4 and A8 on an observation date. |
| F6 | Medium | Accept | Medium | The `check` command is ADR 0007's decision; S04 line 219 makes S06 the first command line, and no tracked package has one yet. |
| F7 | Medium | Accept | Medium | elenchus's operator runs elenchus and holds its credentials. keel runs no elenchus, so Owner maps to maintainer only. |
| F8 | Medium | Accept | Medium | `AGENTS.md` line 32: on a Codex build, a Pass 2.5 finding's rework gets its cold read from the Pass 2.5 seat, not Pass 2. |
| F9 | Medium | Accept | Medium | `AGENTS.md` line 106: `docs/reviews/gate-activation.md` is Beni's record and never lands as a records PR. |
| F10 | Medium | Accept | Medium | `AGENTS.md` says an open High makes the verdict "not mergeable"; it does not say only a High can. |
| F11 | Low | Killed by ruling 10 | n/a | The blank line separates the pointer as its own paragraph and adds no content. |
| F12 | Low | Accept | Low | "dispositions" and the three severity values are not entry headings at `fcf7e74`; link **Disposition**, and name blocking, should-fix and note as values of **Severity**. |

## Rework, round 1, routed to the builder

One commit by the Claude builder, findings F1 to F10 and F12, then Codex's fast-track re-read at the
new head (pass `"1"`, a re-read). No High is open after ruling 9, so no test is owed.

## Authorship record, extended

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| `3c3cb81` | Claude | Codex, Pass 1 |
| `53d4e76` | Claude | Codex, Pass 1 |
| `90b8164` docs(glossary): round 1 rework, fixes F1 to F10 and F12 from Pass 1 | Claude | Codex, fast-track re-read |

## Addendum after the re-read and the merge

Codex's [fast-track re-read](https://github.com/BeniCheni/keel/pull/69#issuecomment-7296166290),
posted at 19:17:45 EST on 2026-11-30 at `90b8164`, found F1 to F10 and F12 fixed as this brief
describes and nothing new: "mergeable". Its seat record is pass `"1"` with input and output
`90b8164`. It reported `pnpm verify` green on Node 24 and 26 with an empty data folder, copy lint
passing, every glossary line within 100 columns, and zero hits in the tripwire and the owner's
private-list check. All six checks were green at `90b8164`, `verify` included
(`gh pr checks 69 --repo BeniCheni/keel`).

Before posting, the re-read seat asked how to run the owner's private-list check, because neither
brief named an entry point. The PM pointed it to the recorded scan in `pr-42-pass-0.md`
(`private-scan-42.sh`), with `N=69`, the two briefs scanned as local files, and its own proposed
comment in place of the squash message. A later brief that asks for this check should name that
entry point.

Beni merged the PR at 19:20:06 EST on 2026-11-30 as squash `3e2c52c`, from reviewed head `90b8164`
(`gh pr view 69 --repo BeniCheni/keel --json mergedAt,mergeCommit`). The squash tree equals the
reviewed head's (`git diff --quiet 90b8164 3e2c52c` exits 0). Final count: F1 to F10 and F12
fixed (F1 and F2 graded High by Codex and Medium by ruling 9, so 10 Medium and 1 Low), F11 killed
by ruling 10; one round of rework of the two allowed.

#69's records PR, #70, merged at 19:44:42 EST on 2026-11-30 as squash `69bf6a0`, from reviewed head `e7edde2`
(`gh pr view 70 --repo BeniCheni/keel --json mergedAt,mergeCommit,headRefOid`). Its records cold read
([7296365479](https://github.com/BeniCheni/keel/pull/70#issuecomment-7296365479), Codex) found one Medium, a
count of ten that should have been nine, which `e7edde2` fixed. Its re-read
([7296583586](https://github.com/BeniCheni/keel/pull/70#issuecomment-7296583586)) found nothing new. This merge
line rides in #71's records PR.
