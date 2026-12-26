# Pass 0 brief: PR #<N> (<slice ID and title>)

Written by the PM on <date, America/New_York>, from a fresh read of the PR at `<sha>`. It becomes `docs/reviews/pr-<N>-pass-0.md` in the records PR after the merge: on a PR that posts the full set of seat records, briefs stay off the branch (`SKILL.md`, section 7, Records).

## Seat record

This section applies to a PR that runs all six passes; any other PR keeps only its cold read's record. Before Pass 0 records, the PM checks that the head holds the S00.3 build, with the two commands in Decision 9 of `docs/specs/s00.3-seat-records.md`; if either fails, `main` is merged into the branch first. If a file is still missing then, the branch removed it, and the PM stops and asks Beni. Once this brief is written, the PM validates and posts Pass 0's seat record and reads it back (`SKILL.md`, section 7, Records). The comment carries only the record, in fixed words: `findings` is empty and the verdict is `brief delivered`. Nothing from this brief goes in it, because every later seat can read it.

## Seat for Pass 1

<Codex (Claude built this PR) | Claude Code (Codex built this PR)>, model <pin>, fallback <pin or none>. This seat opens this brief and the diff, and nothing else on the PR, the PR body included, until its own read is done.

## Seat for Pass 2

<Codex, a fresh session (Claude built this PR) | a second fresh Claude session, neither the PM's nor the Pass 1 session (Codex built this PR)>, model <pin>, fallback <pin or none>.

## Scope

- Spec: `docs/specs/<file>`; design brief: <file or none>
- Requirement lines: <the build-prompt lines and Beni's rulings that apply to this PR and that no tracked file holds, quoted word for word | none>
- Builder: <vendor, model and effort>. On a sensitive-path slice built on Opus 5.5: Beni's word for the Opus start, quoted with its date, which removes the pre-read and sets Pass 2.5 to Fable 5.2 High
- Sensitive paths touched: <list or none>
- Release: <no | yes, version>
- New dependencies: <none | list>
- Bootstrap path (no `package.json` yet): <no | yes: static checks only, each skipped check N/A with its reason>

## Authorship record

From `git log --format='%h %an' <base>..<head>`. Every commit needs a cold read from a vendor that did not author it. The builder's vendor here is the `<vendor>` that later seats give the validator; no seat takes it from a Pass 1.7 record.

| Commit | Authoring vendor | Cold read by |
| --- | --- | --- |
| | | |

## Fast-track

<Not allowed | Allowed: the diff is docs, UI copy or tokens outside sensitive paths, and this is not a release or numbering fork.> Fast-track changes review depth only: Beni still merges in shadow mode, and the full gate applies after activation.

## What to check, beyond the skill's standing checks

1. <question tied to an acceptance criterion>
2.

## Sealed appendix: builder claims to verify independently

These are claims, not facts. Re-derive each one; report any that do not reproduce.

| # | Claim (as the builder stated it) | Command the builder gave |
| --- | --- | --- |
| 1 | | |
