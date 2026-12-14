---
source: tests/unit/scripts/hooks/regenerate-skip.test.ts
source_sha256: e381fd04c38c7ce0ebb80e6fab69481670860cb72fd5ef74177a18ac0bae6963
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:27:51.856448+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/hooks/regenerate-skip.test.ts

## Purpose
A unit test verifying that `scripts/regenerate-artifacts.ts --check` short-circuits when the environment variable `SKIP_REGENERATE_CHECK=1` is set. This is how the pre-commit hook avoids re-running a check on artifacts it has just regenerated.

## Key elements
- `root`: the repo root, resolved four directories up from the test file's `__dirname`. It is used as the working directory for the spawned process.
- `describe('regenerate --check with SKIP_REGENERATE_CHECK=1')` has a single test, `exits 0 at once and says it skipped`. It:
  - Runs `npx tsx scripts/regenerate-artifacts.ts --check` synchronously via `spawnSync`, with `cwd: root` and `SKIP_REGENERATE_CHECK: '1'` added to the inherited environment.
  - Asserts the exit status is `0`.
  - Asserts stdout contains `--check skipped`.
  - Asserts stdout does not contain `1/`, which suggests no numbered progress steps ran.

## Relationships
No graph neighbors. The test imports nothing from the repo. It only uses Node's `child_process` and `path` modules and spawns the script as a child process.

## Notes
- It is an end-to-end test of the CLI, not a unit test of imported functions. It needs `npx` and `tsx` to be available.
- The `1/` check is a heuristic for the absence of step-progress output, such as `1/N`. The file does not say what produces that output.
- `describe`, `it` and `expect` are used without imports, so the test runner must provide them as globals.
