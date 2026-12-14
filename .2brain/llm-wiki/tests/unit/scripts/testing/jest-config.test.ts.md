---
source: tests/unit/scripts/testing/jest-config.test.ts
source_sha256: 1b5886964c7380220c6ba79719531ce9f91218e7bc0fc4bd1170e63a3ef046e2
context_sha256: 26d242ebb96ac0d0c3e83d5e4626c63ad8d6bc801da74dbdcd4457c04ba0d11f
generated_at: 2026-12-14T09:32:49.016545+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/jest-config.test.ts

## Purpose
Unit tests verifying that the worker idle-memory recycle limit (`workerIdleMemoryLimit`) in the repo's jest configs follows the worker count. Jest only runs a single-worker run in band while that limit is undefined, so the limit must be set only when several workers exist.

## Key elements
- `WorkerSettings` — interface for the slice of a jest config the tests read: `maxWorkers: number` and optional `workerIdleMemoryLimit?: string` (e.g. `"512MB"`).
- `loadWith(file, workers)` — helper that sets `JEST_WORKERS` through `setProcessEnvironment`, then `require`s the config inside `jest.isolateModules` so its top-level code re-runs against that environment. Returns the config's worker settings and throws `Error` if the config did not load.
- `describe('jest.config.js worker recycle limit')` with three cases:
  - `jest.config.js` with 3 workers: `workerIdleMemoryLimit` matches `/MB$/`.
  - `jest.config.js` with 1 worker: `workerIdleMemoryLimit` is `undefined`.
  - `jest.config.mutation.js` with 3 workers: `maxWorkers` is `1` and `workerIdleMemoryLimit` is `undefined`. The mutation config narrows the pool to one after spreading the base config.

## Relationships
- Imports `setProcessEnvironment` from `@tests/environment`, which resolves to the `tests/support/environment.ts` neighbor. It is used to set `JEST_WORKERS`. A comment says the harness restores the environment after each case, so nothing leaks into the next file.

## Notes
- The configs read `JEST_WORKERS` at require time, so isolated module loading is required. A plain `require` would return the cached config.
- The configs are CommonJS with no types, so the `require` is cast to `WorkerSettings` and carries an ESLint disable for `no-require-imports`.
- The configs are loaded from the repo root by relative path (`../../../../${file}`).
