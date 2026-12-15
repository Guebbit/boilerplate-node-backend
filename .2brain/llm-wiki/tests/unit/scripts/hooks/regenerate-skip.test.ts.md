---
source: tests/unit/scripts/hooks/regenerate-skip.test.ts
generated_at: 2026-12-14T14:13:15.207700+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/hooks/regenerate-skip.test.ts

## Purpose
A unit test that verifies `scripts/regenerate-artifacts.ts --check` short-circuits when `SKIP_REGENERATE_CHECK=1` is set. This env var is how the pre-commit hook avoids rebuilding artifacts it has just rebuilt.

## Key elements
- `root`: repo root, resolved as four directories above `__dirname`. It is used as the `cwd` for the spawned process.
- `describe('regenerate --check with SKIP_REGENERATE_CHECK=1')`: contains the single test, "exits 0 at once and says it skipped".
  - The test runs `npx tsx scripts/regenerate-artifacts.ts --check` through `spawnSync`, with `SKIP_REGENERATE_CHECK=1` added to the inherited environment.
  - It asserts that the exit status is `0`.
  - It asserts that stdout contains `--check skipped`.
  - It asserts that stdout does not contain `1/`. This is presumably a progress marker such as "1/N", so its absence indicates that no regeneration steps ran.

## Relationships
The dependency graph lists no neighbors for this file. It does not import anything from the repo. It only runs `scripts/regenerate-artifacts.ts` as a child process, so it depends on that script's CLI behavior (the `--check` flag, the env var, and the output text) without being linked to it in the graph.

## Notes
- The test spawns a real subprocess through `npx tsx`, so it needs `npx` and `tsx` available and is slower than a pure unit test.
- It asserts on literal output text (`--check skipped`), so changing that message in the script will break the test.
- `describe`, `it` and `expect` are used without imports, so they come from global test-runner globals (Jest/Vitest style).
