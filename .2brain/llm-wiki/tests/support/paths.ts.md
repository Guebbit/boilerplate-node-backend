---
source: tests/support/paths.ts
source_sha256: d2e9cce8a9a2223ee48047573beb1c9c95e9757c287cadf37bfa18fa924ccd48
context_sha256: 2e2316985824b5ec0c2f75bc80f66073686e808a7bb9bcb63834ced24fa05004
generated_at: 2026-12-14T08:48:59.148316+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/paths.ts

## Purpose
Shared path helpers for tests that walk the repository tree by hand, such as reading every module's contract fragment or checking that a generated file is up to date. Paths are `__dirname`-relative, so they stay correct regardless of where jest is invoked from.

## Key elements
- `REPO_ROOT` — absolute path to the repository root (`tests/support/../..`).
- `MODULES_ROOT` — `REPO_ROOT/src/modules`, where each module has one subdirectory.
- `isDeployed(moduleName)` — returns a boolean for whether `src/modules/<moduleName>` exists in this checkout (uses `existsSync`).

## Relationships
- Imported by the cross-cutting, contract, and broker tests listed as neighbors (for example `tests/cross-cutting/api-standards.test.ts`, `tests/contract/request-contract.test.ts`, `tests/broker/worker-shutdown.test.ts`). They use it to locate source files and module directories.

## Notes
- This file may only use relative or `node:*` imports. Its header comment explains that `file-sandbox.ts` pulls `REPO_ROOT` from here, and `globalSetup`/`globalTeardown` load that file outside `moduleNameMapper`, so an aliased import would resolve on the developer's machine rather than in jest's worker.
- `isDeployed` is meant for tests that assert an exact expected set of things a module owns. Filtering that set through it means deleting a module shrinks the expectation instead of failing it, and the check stays exact for the modules that remain.
