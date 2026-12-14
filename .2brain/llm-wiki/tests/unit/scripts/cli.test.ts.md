---
source: tests/unit/scripts/cli.test.ts
generated_at: 2026-12-14T09:20:04.776889+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/cli.test.ts

## Purpose
Unit tests for the script command-line helpers in `scripts/cli.ts`, which read switches and values from `process.argv`. The tests pin down the helpers' lenient behavior: flags a script doesn't know about (added by npm or by sibling scripts) must not cause errors.

## Key elements
- `originalArguments`: the runner's original `process.argv`, restored in `afterEach` so cases don't leak into each other.
- `startedWith(...rest)`: test helper that sets `process.argv` to `['node', 'script.ts', ...rest]`, simulating a script launched with those arguments.
- `describe('hasFlag')`: checks the helper returns:
  - true when the switch is present;
  - false when it is absent;
  - true when the switch sits among positionals and unknown flags (a positional argument, `--unknown=1` and `--dry-run`);
  - false when only a valued flag of a different name is present (`--only=shard-03` vs `force`).
- `describe('flagValue')`: checks it reads both `--flag value` and `--flag=value` forms, and returns `undefined` when the flag is absent.

## Relationships
- Imports `hasFlag` and `flagValue` from `scripts/cli.ts` (the module under test). Both are called with the flag name without the leading `--`.

## Notes
- Tests mutate global `process.argv` directly, so the `afterEach` restore is essential.
- `afterEach`, `describe`, `it` and `expect` are used as globals rather than imported, so the test runner must provide them.
