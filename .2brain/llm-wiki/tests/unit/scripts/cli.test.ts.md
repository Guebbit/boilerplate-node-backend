---
source: tests/unit/scripts/cli.test.ts
generated_at: 2026-12-14T14:05:21.277594+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/cli.test.ts

## Purpose
Unit tests for the script command-line helpers in `scripts/cli.ts`, which read switches and values from `process.argv`. The tests pin down the helpers' lenient behavior: unknown flags (such as ones npm adds or sibling scripts use) must never cause an error.

## Key elements
- `originalArguments`: saved `process.argv`, restored in `afterEach` so cases don't leak into each other.
- `startedWith(...rest)`: test helper that sets `process.argv` to `['node', 'script.ts', ...rest]`, simulating a script launched with those arguments.
- `describe('hasFlag')`: checks that `hasFlag`:
  - returns true when the switch is present and false when it is absent;
  - finds the switch among positionals and unknown flags (a positional argument, `--unknown=1` and `--dry-run`);
  - does not treat a valued flag with a different name (`--only=shard-03`) as the switch `force`.
- `describe('flagValue')`: checks that `flagValue`:
  - reads both `--flag value` and `--flag=value` forms (`--limit 2`, `--limit=3`);
  - returns `undefined` when the flag is absent.

## Relationships
- Imports `hasFlag` and `flagValue` from `scripts/cli.ts`, the only module under test. Flag names are passed without the leading `--`, as in `hasFlag('check')`.

## Notes
- The tests mutate global `process.argv` directly, with no mocking. They rely on the `afterEach` restore to stay isolated.
- `describe`, `it`, `expect` and `afterEach` are used without imports, so they come from the test runner's globals.
