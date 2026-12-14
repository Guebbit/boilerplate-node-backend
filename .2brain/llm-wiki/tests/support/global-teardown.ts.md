---
source: tests/support/global-teardown.ts
source_sha256: ac72334028b2d3f57d9bdd80df04e6352d6dca2c0585a35b13b41afcc15abcd2
context_sha256: da22b151020d05c2d9456e215e29f35986b51ea7c90f9b1da66c3ab37ba802d7
generated_at: 2026-12-14T08:48:10.674519+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/global-teardown.ts

## Purpose
Jest `globalTeardown` that runs once per jest instance after the last worker exits. It stops the shared in-memory Mongo server started by `globalSetup`, deletes this instance's temp roots, and fails the run if any test file left files behind in its sandbox.

## Key elements
- `globalTeardown` (default export): async function that performs the steps in order:
  1. Stops `globalThis.__testMongoServer` if present, swallowing errors.
  2. Removes `instanceDataRoot()` recursively, swallowing errors.
  3. Collects `leftoverFiles(instanceFilesRoot())`.
  4. Removes `instanceFilesRoot()` recursively, swallowing errors.
  5. Throws `Error(describeLeftovers(leftovers))` if any leftovers were found.

## Relationships
- `global-setup.ts`: supplies `instanceDataRoot`, `instanceFilesRoot` and the `TestGlobals` type (used to reach `__testMongoServer`). Teardown stops the Mongo server that setup started and cleans only the roots that this instance owns.
- `file-sandbox.ts`: supplies `leftoverFiles` (lists files left in the sandbox) and `describeLeftovers` (builds the error message). The error names `file-sandbox.ts` as the place tests must clean up after themselves.

## Notes
- Failure policy is deliberately asymmetric. Failing to stop Mongo or remove temp files never fails a finished run, but leftover sandbox files do.
- Leftovers are detected before the sandbox is removed, so the machine stays clean even when the run fails.
- Cleanup is per-instance only. Per the file's comments, an instance that was killed is swept by the next run, not by this teardown (rationale is in `global-setup.ts`).
