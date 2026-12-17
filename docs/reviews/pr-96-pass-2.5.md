# Executive brief: PR #96, Pass 2.5, 2026-12-16 America/New_York

*The PM copied this from the Pass 2.5 seat's comment [7784091795](https://github.com/BeniCheni/keel/pull/96#issuecomment-7784091795), posted at 15:06:16 EST on 2026-12-16 at `d47e4b1e6ff89d8e10164a7c206f6bd7239b0552`. The comment is the seat's whole executive brief, with its seat record. It is kept here unchanged below this note.*

**Decision** Shadow mode: the gate says **would escalate**, because the PR touches two sensitive paths, `AGENTS.md` and `.claude/skills/keel-pr-review/SKILL.md` (`AGENTS.md:79`). Every other clause holds, and Beni merges. Verdict **mergeable**: F1 and F2 are closed, and Pass 2.5 adds no finding. The full brief and its handoff block went to the PM.

- **Seat** Claude Code, Opus 5.5 Extra High: `get_session self` reported `claude-opus-5-5` and `xhigh` before the first command. A fresh session, not the PM's, the builder's or the pre-read's. No fallback.
- **Pins** Head `d47e4b1e6ff89d8e10164a7c206f6bd7239b0552` (tree `062ff48626bf38917c00c773a6797911f5a0f061`), base `main@87136a29624cdda650ec1091966eceefbe3c9352`, unchanged from the start to posting.
- **R93.11** `AGENTS.md:40` gives #93 what Beni allowed, no more and no less: one more round, F15 to F19 only, before Pass 2.5, with its cold read; whatever is open after it goes to Beni. Once #96 merges, #93's Codex seat can re-read `6de67fa` and Pass 2.5 can then run at that head. `git merge-tree --write-tree d47e4b1 6de67fa` exits 0, but `6de67fa`'s own `AGENTS.md` predates #92, #94 and this PR, so those seats take Rounds from `origin/main`.

## Findings

### Against the spec

None. The spec line: "Allow a third round, limited to F15 to F19, before Pass 2.5?" Beni: **"Yes, third round"** (R93.11, #93's body line 40, quoted word for word in the Pass 0 brief).

### Against the standards

| # | Severity | Finding | How verified | Status |
| --- | --- | --- | --- | --- |
| F1 | Low | Pass 1: the body said Pass 2.5 "has not run" on #93, more than its evidence shows | Body versions 18:43:01Z and 19:27:12Z (GraphQL `userContentEdits`): old line 27 is now line 34, old line 46 is now line 53. #93 has 3 comments, none from Pass 2.5 | Closed in round 1, body only |
| F2 | Low | Pass 1: claim 8's command did not check the data folder after `verify` | Body line 55's command, run after the guard, exits 0 on Node 24.22.2 and 26.13.0 | Closed in round 1, body only |

Pass 2.5's own findings: none.

## Deliberately not done

Notes for the PM, outside this PR: #93's re-read and Pass 2.5 prompts should name `origin/main:AGENTS.md` as the rule in force; #93's records must keep ruling 11's number so that R93.11 still resolves.

## As run

- `TZ=America/New_York date`: Wed 16 Dec 2026, 14:52 EST. `git ls-remote https://github.com/BeniCheni/keel.git refs/heads/main refs/heads/docs/pr93-third-round` at the start and again before posting.
- A fresh clone at `~/code/keel-pr96-pass25`, then `git checkout --detach d47e4b1…` and `git rev-parse HEAD 'HEAD^{tree}'`. Setup step 3's guard, with `set +a`, ran first in every shell from the moment I had read it. Before that, the shells only read my prompt, ran `ls-remote` and the clone, and `git show`-ed the skill; none ran keel code.
- Scope: `git diff --name-status 87136a2...d47e4b1` gives M for `.claude/skills/keel-pr-review/SKILL.md`, `AGENTS.md` and `CHANGELOG.md`. `--numstat` gives 1/1, 1/1 and 1/0. `git diff --check` exits 0, and the honesty-test diff is 0 lines.
- Pass M, mutations and the UI matrix are N/A: `git diff --name-only 87136a2...d47e4b1 -- '*.honesty.test.ts' packages schemas fixtures tools apps '*.ts' '*.mjs' '*.js' '*.py' '*.json' | wc -l` gives 0. Demo mode is N/A: `git grep -inc demo HEAD -- README.md` finds none. `git grep -n 'Not advice' HEAD -- README.md` finds 1 line.
- Authorship: `git log --format='%h %an <%ae>' 87136a2..d47e4b1` lists `d47e4b1` and `4bb0a75`, both `Claude <noreply@anthropic.com>`. No commit is Codex-authored, so this seat owes no cold read. Codex read both at Pass 1 and again at Pass 2.
- Verify, on Node 24.22.2 and on 26.13.0, each after removing every `node_modules`: `pnpm install --frozen-lockfile && pnpm verify && keel_status="$(git status --porcelain --untracked-files=all)" && test -z "$keel_status" && keel_entries="$(ls -Aq "$KEEL_DATA_DIR")" && test -z "$keel_entries"` exits 0. 12 of 12 steps ok; 70 test files, 1,264 tests, 1,264 passed, 0 failed (an `awk` sum of the log's `Test Files` and `Tests` lines). These runs were outside Claude Code's command sandbox. Inside it, a first Node 24.22.2 run failed `verify:tooling` because `mktemp` was denied in `tools/ios/test/unsigned-apps.test.mjs`, the failure the body reports at `4bb0a75`.
- Node 26.13.0: the determinism pipeline at `SKILL.md:66` exits 0 over 3 trees, and `pnpm verify:network` exits 0.
- CI: `gh api repos/BeniCheni/keel/commits/<full-sha>/check-runs` gives 6 of 6 completed with success at `4bb0a75a9897bb1078b0a9a59dd638f037b0bef6` (run 49869941591) and at `d47e4b1…` (run 49875242291: `verify`, `swift` and four `cell` jobs). Nothing was re-run or cancelled.
- All eight sealed claims reproduce. The cap search gives 14 lines at `87136a2` and 14 at the head, and the diff touches `AGENTS.md:40` and `SKILL.md:80`. #93's body lines 40 and 42 hold ruling 11. `pr-68-pass-1.5.md:210,294,370` record rounds 3 to 5 as exceptions for #68 only. #93's three comments are Pass 1, Pass 2 and the round 2 re-read. #95 is `closed`, merged `false`. Claim 8 is the verify run above.
- Body lines 39 to 42: `SKILL.md:94` and `pass-1.5-brief.md:11` cite Rounds. `AGENTS.md:106` and `GLOSSARY.md:198` state the default, and `GLOSSARY.md:3`–`6` yields to `AGENTS.md`. `docs/README.md:50,52,55,58,59,60` read "merged". `git grep -nE 'R93\.11|#93([^0-9]|$)'` finds 0 lines at `87136a2` and 3 at the head.
- #93: `git fetch origin pull/93/head` gives `6de67fa…`, which changes only `alerts.given.test.ts` and `alerts.test.ts` against `8eb0a73`. `git show 6de67fa:AGENTS.md | grep -c 'R93\.11'` gives 0.
- Privacy: the tripwire's `scanRepo` counted hits per class over the tree and both commit messages, and in a scratch repo over the title, the body's 3 versions, the diff, both PR comments, both PM briefs and both of my drafts: 0 hits in every class (CUSIP, account, SSN, address, email, price, allowlist, vendors, local-only, unscannable) for every source, while a planted synthetic control hit all six content classes. The owner's private-list check ran as Passes 1 and 2 ran it, adapted from `git show origin/main:docs/reviews/pr-46-pass-2.5.md | sed -n '170,218p'` for N=96 and head `d47e4b1`, with REC, the brief loop and the squash heredoc dropped, and both PM briefs and both drafts added. Control ok; 2 comments and 3 body versions read; 0 matching lines in each of the 11 sources (diff, commit messages, title and body, body versions, comments, reviews and review comments, both briefs, both drafts), with the empty reviews read as empty; exit 0.
- The seat record below validates against `schema/seat-record-1.1.json` at elenchus `main@220257d`, checked with ajv 8.20.0's 2020-12 build from the clone's own dependencies.
- Not verified: the builder's model check and its sandboxed attempts at `4bb0a75` (the body's account); the pre-read's seat (Pass 0); why #93's Pass 2 seat stopped (the PM's report; #93 shows only that no re-read of `6de67fa` is posted); rulings 2 and 3 (Pass 0 only).

## Retro

- Caught: checking R93.11 against #93's own branch, not only against `main`, showed that the rule reaches #93's seats only through `origin/main`, because `6de67fa`'s `AGENTS.md` predates it (*standard*).
- Missed or wasted: the first Node 24.22.2 `verify` ran inside Claude Code's command sandbox and failed at the `mktemp` the builder had already reported; a setup step that runs Claude seats' `verify` outside that sandbox would have saved the run (*check*).

## Seat record

```json
{
  "seat_record": 1,
  "pr": 96,
  "pass": "2.5",
  "runtime": "Claude Code",
  "model": {
    "requested": "Opus 5.5",
    "observed": "claude-opus-5-5",
    "source": "get_session self, before the first command"
  },
  "effort": {
    "requested": "Extra High",
    "observed": "xhigh",
    "source": "get_session self, before the first command"
  },
  "route": {
    "recommended_by": "AGENTS.md:25 and the PM's Pass 2.5 prompt",
    "confirmed_by": "Keel PM session, which started this seat"
  },
  "posted_by": "BeniCheni, through the gh CLI login",
  "input_sha": "d47e4b1e6ff89d8e10164a7c206f6bd7239b0552",
  "output_sha": "d47e4b1e6ff89d8e10164a7c206f6bd7239b0552",
  "commits": [],
  "findings": [
    {
      "id": "F1",
      "severity": "Low",
      "status": "fixed",
      "disposition": "accept",
      "path": "PR #96 body",
      "start_line": 34,
      "end_line": 53,
      "evidence": "At d47e4b1e6ff89d8e10164a7c206f6bd7239b0552: gh api graphql pullRequest(number:96).userContentEdits gives 3 body versions; the 18:43:01Z version's line 27 says Pass 2.5 has not run on #93, and the 19:27:12Z version, equal to the current body, says at lines 34 and 53 that no Pass 2.5 comment is posted and that R93.11 places the round before Pass 2.5. gh api --paginate repos/BeniCheni/keel/issues/93/comments gives 3 comments: Pass 1, Pass 2 and the round 2 re-read."
    },
    {
      "id": "F2",
      "severity": "Low",
      "status": "fixed",
      "disposition": "accept",
      "path": "PR #96 body",
      "start_line": 55,
      "end_line": 55,
      "evidence": "At d47e4b1e6ff89d8e10164a7c206f6bd7239b0552, after setup step 3's guard with set +a and a fresh install: pnpm install --frozen-lockfile && pnpm verify && keel_status=\"$(git status --porcelain --untracked-files=all)\" && test -z \"$keel_status\" && keel_entries=\"$(ls -Aq \"$KEEL_DATA_DIR\")\" && test -z \"$keel_entries\" exits 0 on Node 24.22.2 and on Node 26.13.0; 70 test files, 1,264 tests, 0 failed on each."
    }
  ],
  "coverage": {
    "total": 3,
    "reviewed": 3,
    "skipped": []
  },
  "not_verified": [
    "The builder's model check and its sandboxed attempts at 4bb0a75 are the PR body's account; no other session's records were opened.",
    "The pre-read's seat rests on the Pass 0 brief; rulings 2 and 3 reached the seats only through the PM.",
    "Why #93's Pass 2 seat stopped is the PM's report; #93 shows only that no re-read of 6de67fa is posted.",
    "Local verify ran at d47e4b1 only; 4bb0a75 rests on hosted CI run 49869941591."
  ],
  "verdict": "Mergeable; shadow gate would escalate (sensitive paths), so Beni merges"
}
```
