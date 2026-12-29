---
source: tests/support/paths.ts
source_sha256: d2e9cce8a9a2223ee48047573beb1c9c95e9757c287cadf37bfa18fa924ccd48
context_sha256: fe6e090a986982fb11fcb8c662f8df4c1246308c545c3f3cd8643061e6ce94db
generated_at: 2026-12-29T06:44:17.901670+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/paths.ts

## Purpose
Shared path helpers for tests that walk the repository tree by hand (for example, reading every module's contract fragment or checking that a generated file is up to date). Paths are anchored to `__dirname`, not `process.cwd()`, so they stay correct wherever jest is invoked from.

## Key elements
- `REPO_ROOT` is the repository root, computed as `__dirname/../..`.
- `MODULES_ROOT` is `<REPO_ROOT>/src/modules`, which has one subdirectory per module.
- `isDeployed(moduleName)` returns whether `src/modules/<moduleName>` exists in this checkout. A test with an exact expected set of things a module owns can filter that set through it. Deleting the module then shrinks the expectation instead of failing it, and the check stays exact for the modules that remain.

## Relationships
- The neighbors listed (the contract, cross-cutting, broker, and account module tests) depend on this file. They use it to locate the repo root and module directories, and to filter expectations by which modules are present.
- `file-sandbox.ts` imports `REPO_ROOT` from here. `globalSetup` and `globalTeardown` load that file.

## Notes
- This file may only use relative or `node:*` imports. `globalSetup` and `globalTeardown` load `file-sandbox.ts` outside jest's `moduleNameMapper`. An aliased import anywhere on that chain would resolve on the developer's machine rather than in jest's worker.
