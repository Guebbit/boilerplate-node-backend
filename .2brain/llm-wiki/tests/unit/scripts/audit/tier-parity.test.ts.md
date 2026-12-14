---
source: tests/unit/scripts/audit/tier-parity.test.ts
source_sha256: 50351817d20d9b89e7023ef9cb58020c1380e62ce2731b14364bffe83f974839
context_sha256: 77c7867b3fafd0fa320d3f5d0a54d910cc50d4624f3d67179870af90de9925ba
generated_at: 2026-12-14T09:19:57.192500+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/tier-parity.test.ts

## Purpose
Unit tests for the tier-parity audit (`scripts/audit/tier-parity/tier-parity.ts`). Each case builds a real throwaway git repo with an `empty` branch and a `core` branch, then checks how the audit compares tier branches outside `src/modules/`, after removing counted prefixes and allow-listed differences.

## Key elements
- `repo`, `git(...)`, `commit(files)`: per-test temp repo path, a git runner (fixed `user.name`/`user.email`, env from `gitEnvironment()`, output ignored), and a helper that writes files and commits them on the current branch.
- `BASE`: a `TierParityConfig` with tiers `empty` and `core`, counted prefix `notes/`, and an empty allow-list. Cases spread it and add their own entries.
- `beforeEach` / `afterEach`: create a temp dir, init branch `empty` with three fixture files in the temp repo (one under `src/kernel/`, one under `src/modules/notes/`, one under `notes/`), then branch to `core`. The temp dir is removed afterwards.
- `describe('tierParity')` cases:
  - A change only under a module yields no unexplained files.
  - A differing shared file, or a file only one tier has, is listed as unexplained.
  - A change under a counted prefix increments `counted` without being listed.
  - An allow-list entry for the pair moves the file to `allowed` and keeps its `reason`.
  - An entry written for another pair (`core`/`shop`) does not apply.
  - An entry that no difference needs is reported in `staleEntries`.
  - A missing tier branch makes it throw.
- `describe('formatReport')`: output contains the `## empty → core` heading and the unexplained file in backticks.
- `describe('loadConfig')`: loads the real `scripts/audit/tier-parity/tier-parity.yaml`. It expects at least two tiers and a non-empty `reason` on every allow-list entry.

## Relationships
- Imports `tierParity`, `formatReport`, `loadConfig` and the `TierParityConfig` type from `scripts/audit/tier-parity/tier-parity.ts`, the code under test.
- Imports `gitEnvironment` from `scripts/git-base.ts` to build the environment for its git calls.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a neighbor in the graph. The file shows no direct interaction with it.

## Notes
- Reports are read as `[report]`, the first element of the result. A report is one tier pair, so the tests use only the `empty` → `core` pair.
- The `loadConfig` test reads a repo-relative path, so it depends on the working directory and the real YAML config. A bad allow-list entry in that file fails this test.
- The fixture files are only throwaway paths inside the temp repo, not files of this codebase.
