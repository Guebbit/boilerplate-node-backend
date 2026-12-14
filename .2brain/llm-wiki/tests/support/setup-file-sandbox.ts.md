---
source: tests/support/setup-file-sandbox.ts
source_sha256: 40b94678da4519ecddcddac06c441d8aebba9b6b65f1de391b206261f1b0d04b
context_sha256: cf9bacc71595692b9e327dcd89ac27789d8aa8363b5f0a3b48f012dd499d93c0
generated_at: 2026-12-14T08:51:16.910542+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-file-sandbox.ts

## Purpose
Per-test-file Jest bootstrap that redirects the application's file writes into a sandbox specific to the test file being run. It is a `setupFilesAfterEnv` entry rather than part of `setup.ts` because only at that stage does Jest know which test file is about to run, and the sandbox is named after it.

## Key elements
- Module side effect only; it has no exports. On load it calls `applyFileSandbox(expect.getState().testPath)`.
- `expect.getState().testPath` is the Jest-provided path of the test file the setup is running for.

## Relationships
- Imports `applyFileSandbox` from `./file-sandbox` (`tests/support/file-sandbox.ts`), which implements the sandboxing. This file only supplies the current test path to it.

## Notes
- It must be registered under Jest's `setupFilesAfterEnv`. The `expect` global and `testPath` are only available at that stage.
- The module's doc comment refers to `file-sandbox.ts` for the sandbox details.
