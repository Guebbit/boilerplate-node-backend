---
source: tests/support/global-teardown.ts
source_sha256: ac72334028b2d3f57d9bdd80df04e6352d6dca2c0585a35b13b41afcc15abcd2
context_sha256: da22b151020d05c2d9456e215e29f35986b51ea7c90f9b1da66c3ab37ba802d7
generated_at: 2026-12-14T13:26:55.302932+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/global-teardown.ts

## Purpose
Jest `globalTeardown` that runs once per jest instance, after the last worker exits. It stops the shared in-memory Mongo server started by global setup, removes this instance's temp directories, and fails the run if any test file left files behind in its sandbox.

## Key elements
- `globalTeardown` (default export): async function that does the following, in order:
  1. Stops `globalThis.__testMongoServer` if present. Errors are swallowed.
  2. Removes `instanceDataRoot()` recursively (`force: true`). Errors are swallowed.
  3. Collects `leftoverFiles(instanceFilesRoot())`.
  4. Removes `instanceFilesRoot()`. Errors are swallowed.
  5. Throws an `Error` built by `describeLeftovers(leftovers)` if any leftovers were found.

## Relationships
- `./global-setup`: imports `instanceDataRoot`, `instanceFilesRoot` and the `TestGlobals` type. It reads `__testMongoServer`, which `globalSetup` set, and deletes only the roots that setup owns for this instance. The doc comment points to a note in `global-setup.ts` explaining per-instance ownership and why a killed instance is swept by the next run.
- `./file-sandbox`: imports `leftoverFiles`, which lists files left in the sandbox, and `describeLeftovers`, which formats the error message. That message names `file-sandbox.ts` as what test files must use to clean up after themselves.

## Notes
- Teardown is best-effort except for leftover files. Failing to stop Mongo or delete temp data never fails a finished run, but leftover sandbox files do.
- The sandbox directory is deleted before the error is thrown, so the machine stays clean even when the run fails.
- It only cleans this instance's roots. It does not clean up after instances that were killed.
