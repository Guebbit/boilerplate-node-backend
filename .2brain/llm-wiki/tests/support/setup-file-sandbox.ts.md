---
source: tests/support/setup-file-sandbox.ts
source_sha256: 40b94678da4519ecddcddac06c441d8aebba9b6b65f1de391b206261f1b0d04b
context_sha256: cf9bacc71595692b9e327dcd89ac27789d8aa8363b5f0a3b48f012dd499d93c0
generated_at: 2026-12-14T13:31:35.943800+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-file-sandbox.ts

## Purpose
Per-test-file Jest bootstrap that redirects the application's file writes into a sandbox specific to the test file being run. It is registered as a `setupFilesAfterEnv` entry, so each test file gets its own sandbox set up before its tests execute.

## Key elements
- Top-level call to `applyFileSandbox(expect.getState().testPath)`. This is the file's only behavior. It runs on import and has no exports.
- `expect.getState().testPath` is the Jest-provided path of the test file currently being set up. It is used as the sandbox's identity.

## Relationships
- Imports `applyFileSandbox` from `./file-sandbox` (`tests/support/file-sandbox.ts`). That module holds the sandbox logic. This file only supplies the current test path to it.

## Notes
- It is deliberately separate from `setup.ts`. Jest only knows which test file is about to run at the `setupFilesAfterEnv` stage, and the sandbox is named after that file.
- Because the work happens at module load, it executes once per test file, not once per test.
