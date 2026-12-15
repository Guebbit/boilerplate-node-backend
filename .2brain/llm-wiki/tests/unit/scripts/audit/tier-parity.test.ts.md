---
source: tests/unit/scripts/audit/tier-parity.test.ts
source_sha256: 50351817d20d9b89e7023ef9cb58020c1380e62ce2731b14364bffe83f974839
context_sha256: 77c7867b3fafd0fa320d3f5d0a54d910cc50d4624f3d67179870af90de9925ba
generated_at: 2026-12-14T14:05:13.276473+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/tier-parity.test.ts

## Purpose
Unit tests for the tier-parity audit (`scripts/audit/tier-parity/tier-parity.ts`). Each case builds a real throwaway git repo with an `empty` branch and a `core` branch, then checks how `tierParity` compares the tier branches outside `src/modules/`, minus the counted prefixes and the allow-list.

## Key elements
- `repo`, `git(...)`, `commit(files)` — a per-case temp repo path, a git runner (fixed test identity, env from `gitEnvironment()`, output ignored), and a helper that writes files and commits them on the current branch.
- `BASE` — a `TierParityConfig` with tiers `empty` and `core`, counted prefix `notes/`, and an empty allow-list. Cases extend it with their own entries.
- `beforeEach` / `afterEach` — create a temp repo with an initial commit on `empty` (a kernel file, a module file under `src/modules/`, and a file under the counted `notes/` prefix), branch off `core`, then delete the repo after each case.
- `tierParity` tests:
  - A change only under `src/modules/` yields no unexplained files.
  - A differing shared file, or a file only one tier has, is listed as unexplained.
  - A change under a counted prefix increments `counted` and is not listed.
  - An allow-list entry for the right tier pair moves the file to `allowed` with its reason.
  - An entry for another pair does not apply.
  - An entry no difference needs is reported in `staleEntries`.
  - A missing tier branch throws.
- `formatReport` test — the output contains a `## empty → core` heading and the unexplained file in backticks.
- `loadConfig` test — the repo's real tier-parity config (loaded via a relative path) has at least two tiers and a non-empty `reason` on every allow-list entry.

## Relationships
- Imports `formatReport`, `loadConfig`, `tierParity` and the `TierParityConfig` type from `scripts/audit/tier-parity/tier-parity.ts`, which is the code under test.
- Imports `gitEnvironment` from `scripts/git-base.ts` to build the environment for its git subprocesses.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor, but this file has no visible interaction with it.

## Notes
- The `loadConfig` test reads the real repo config via a relative path, so it depends on the working directory and fails if the config breaks the "reason required" rule.
- `describe`, `it`, `expect`, `beforeEach` and `afterEach` are used without being imported, so they are presumably test-runner globals.
