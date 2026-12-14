---
source: tests/cross-cutting/tests-ignore-the-env-file.test.ts
source_sha256: 62aa1f011d7e20b8d43251183d3dd89a9cc12887e7e0ddd4265dbbfd9c755dcb
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:33:49.857453+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/tests-ignore-the-env-file.test.ts

## Purpose
Verifies that a test run never loads a developer's private `.env`. `jest.config.js` points `DOTENV_PATH` at a file that cannot exist, so `src/app.ts`'s `dotenv/config` import finds nothing. This keeps local runs (which would otherwise inherit a developer's broker and Redis settings) consistent with CI, which has no `.env`. The test plants its own `.env` in a temp directory, so it can fail in CI too.

## Key elements
- `run`: `promisify(execFile)`. Resolves `{ stdout, stderr }` and rejects with the child's error.
- `TSX_BIN`: path to the `tsx` binary, built from `REPO_ROOT` and used to run the probe.
- `PLANTED_KEY`: `TEST_ENV_ISOLATION_PLANTED_KEY`, a key that exists nowhere else. Seeing it proves the planted file was read.
- `directory`: temp directory (`env-isolation-*`) holding the planted `.env` and the probe. It is created in `beforeEach` and removed in `afterEach`.
- `plantedKeyInChild(extraEnv)`:
  - Writes `probe.ts`, which imports the app's `src/infrastructure/config/dotenv` loader and prints `process.env[PLANTED_KEY]`.
  - Runs the probe asynchronously with `tsx`, using `directory` as the cwd and this worker's env plus `extraEnv`.
  - Returns the child's stdout, which is the string `'undefined'` when the key was not set.
- Test cases:
  - Without overrides, the planted key must come back as `'undefined'`.
  - Canary: with `DOTENV_PATH` pointed at the planted `.env`, the key must come back as `'from-the-env-file'`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported via the `@tests/paths` alias). It is used to locate the `tsx` binary and the app's dotenv loader module.

## Notes
- The child's working directory is where dotenv looks for `.env`. That is why the first test is meaningful even in CI.
- The canary test guards against a false pass. Without it, the first case would also pass if the probe could not read any `.env` at all.
- The child is spawned asynchronously so jest's event loop is never blocked.
- Reference doc: `docs/reference/tests.md#tests-never-load-env`.
