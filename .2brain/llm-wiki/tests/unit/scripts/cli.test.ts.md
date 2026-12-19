---
source: tests/unit/scripts/cli.test.ts
source_sha256: 878dd50a1aad1e65f453fcfd0668a37e17543e847d0858e7fd38497bcf3f9216
context_sha256: 3e329361d3f0c4b5be7e634db3ce9be5efc4b7f8ac1766f4d0dc9107669589aa
generated_at: 2026-12-19T06:37:09.177999+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/cli.test.ts

## Purpose
Unit tests for the script command-line helpers in `scripts/cli.ts`. They check that `hasFlag` and `flagValue` read switches and values from the process arguments. They also pin down the module's lenient design: flags the script doesn't know about never cause a throw.

## Key elements
- `originalArguments`: the runner's `process.argv`, saved at module load.
- `startedWith(...rest)`: test helper that sets `process.argv` to `['node', <script name>, ...rest]`.
- `afterEach`: restores `process.argv` after each case.
- `describe('hasFlag')`:
  - true when the switch is given.
  - false when it is absent.
  - found among positionals and unknown flags (e.g. a positional argument followed by `--unknown=1 --dry-run`).
  - not confused by a valued flag of another name (`--only=shard-03` does not match `force`).
- `describe('flagValue')`:
  - reads both `--limit 2` and `--limit=3`.
  - returns `undefined` when the flag is absent.

## Relationships
- Imports `hasFlag` and `flagValue` from `scripts/cli.ts`, the only module under test, and exercises them by changing the arguments the process was started with.

## Notes
- The tests rely on global Jest-style `describe`, `it`, `expect` and `afterEach`, with no imports.
- Flag names are passed without the leading `--`, for example `hasFlag('check')`.
- Because `process.argv` is global state, each test must call `startedWith` and rely on the `afterEach` reset to avoid leaking between cases.
