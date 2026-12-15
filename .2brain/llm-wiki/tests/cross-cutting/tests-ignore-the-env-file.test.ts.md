---
source: tests/cross-cutting/tests-ignore-the-env-file.test.ts
source_sha256: 62aa1f011d7e20b8d43251183d3dd89a9cc12887e7e0ddd4265dbbfd9c755dcb
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T13:02:55.257040+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/tests-ignore-the-env-file.test.ts

## Purpose
Verifies that a test run never loads a developer's private `.env`. `DOTENV_PATH` is pointed at a file that cannot exist, so the `dotenv/config` import in `src/app.ts` finds nothing in any worker or spawned child. Without that, local runs would inherit the developer's broker and Redis settings while CI, which has no `.env`, would not, and the two would disagree.

## Key elements
- `run`: `promisify(execFile)`. It resolves `{ stdout, stderr }` and rejects with the child's error.
- `TSX_BIN`: path to the `tsx` binary, built from `REPO_ROOT`, used to run the probe.
- `PLANTED_KEY`: `TEST_ENV_ISOLATION_PLANTED_KEY`, a key that exists nowhere else. Seeing it proves this file was read.
- `directory`: a temp directory holding the planted `.env` and the probe. `beforeEach` creates it and writes `.env` there, and `afterEach` removes it.
- `plantedKeyInChild(extraEnv)`:
  - Writes `probe.ts`, which imports the app's loader at `src/infrastructure/config/dotenv` and prints `process.env[PLANTED_KEY]`.
  - Runs the probe with `tsx`, using `directory` as the working directory and the worker's own environment plus `extraEnv`.
  - Returns the child's stdout, which is the string `'undefined'` when the key was not set.
- Test "does not load the .env of the directory it runs in": expects `'undefined'`.
- Test "would load it if DOTENV_PATH named it": a canary that sets `DOTENV_PATH` to the planted `.env` and expects `'from-the-env-file'`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT`, imported through the `@tests/paths` alias. It is used to find the `tsx` binary and the app's dotenv loader.

## Notes
- The child's working directory is where dotenv looks for `.env`. The test therefore fails in CI too, where the repository has no `.env` to leak.
- The canary case guards against a false pass. The first case would also pass if the probe could not read a `.env` at all.
- The child is spawned asynchronously, so jest's event loop is never blocked.
