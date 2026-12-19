---
source: tests/unit/scripts/testing/order-seed.test.ts
source_sha256: 472a1a788afa26233880f786aa4eaddbe19e5867fcb0eb1052e55790c0b5c253
context_sha256: f2580ec7f09a81405360f19a6ed6a1e2a8edecc3a06f5ad6fc3e7af7f712f90a
generated_at: 2026-12-19T04:51:10.922605+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/order-seed.test.ts

## Purpose
Unit tests for `scripts/testing/order-seed.ts`, which gives each commit one deterministic shuffle order for the test run. The tests check that a commit SHA maps to a stable seed and that the commit is picked from the right source (CI environment or local checkout).

## Key elements
- **`describe('seedOf')`**
  - The same SHA always gives the same seed, and different SHAs give different seeds.
  - The seed is the first 28 bits of the SHA, so it is a non-negative integer that fits in jest's 32-bit signed range. For example, `'0000001ffff'` gives `1` and `'fffffff0000'` gives `268_435_455`.
- **`describe('commitSeed')`**
  - With `GITHUB_SHA` set, `commitSeed()` equals `seedOf(GITHUB_SHA)`.
  - With `GITHUB_SHA` unset, `commitSeed()` equals `seedOf` of the output of `git rev-parse HEAD`. The test runs that command through `execFileSync`.

## Relationships
- Imports `commitSeed` and `seedOf` from `scripts/testing/order-seed.ts`, the module under test.
- Imports `setProcessEnvironment` from `@tests/environment`. This is presumably the alias for `tests/support/environment.ts`. The tests use it to set or clear `GITHUB_SHA`.

## Notes
- The "HEAD" test needs a real git checkout and the `git` binary on the path. It computes the expected value from the live repository, so it doesn't hard-code a SHA.
- Passing `undefined` to `setProcessEnvironment` clears `GITHUB_SHA`. The file doesn't show whether the helper restores the environment between tests.
