---
source: tests/unit/scripts/testing/jest-config.test.ts
source_sha256: 1b5886964c7380220c6ba79719531ce9f91218e7bc0fc4bd1170e63a3ef046e2
context_sha256: 26d242ebb96ac0d0c3e83d5e4626c63ad8d6bc801da74dbdcd4457c04ba0d11f
generated_at: 2026-12-14T14:18:02.375695+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/jest-config.test.ts

## Purpose
Unit tests verifying that the repo's jest configs set `workerIdleMemoryLimit` only when more than one worker runs. Jest runs a one-worker run in band only while that limit is undefined, so the limit must follow the worker count.

## Key elements
- `WorkerSettings` (interface): the slice of a jest config the tests read, `maxWorkers` and optional `workerIdleMemoryLimit` (e.g. `"512MB"`).
- `loadWith(file, workers)`: sets `JEST_WORKERS` through `setProcessEnvironment`, then `require`s the config inside `jest.isolateModules`. The config's top-level code therefore re-runs against the current environment. It throws `Error` if the config did not load.
- Test cases in `describe('jest.config.js worker recycle limit')`:
  - With 3 workers, `jest.config.js` sets a limit matching `/MB$/`.
  - With 1 worker, `jest.config.js` leaves the limit `undefined`.
  - With 3 workers, `jest.config.mutation.js` has `maxWorkers` of 1 and an `undefined` limit. It narrows the pool to one after spreading the base config.

## Relationships
- Imports `setProcessEnvironment` from `@tests/environment`, which resolves to the neighboring `tests/support/environment.ts`. This sets `JEST_WORKERS` for each case. A comment in the file says the harness restores the environment after each case, so nothing leaks into later files.

## Notes
- The configs are CommonJS with no types. `loadWith` loads them via `require` with an ESLint `no-require-imports` suppression, and casts the result to `WorkerSettings`.
- The require path `../../../../${file}` depends on this file's directory depth, so moving the test breaks it.
