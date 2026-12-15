---
source: tests/support/paths.ts
source_sha256: d2e9cce8a9a2223ee48047573beb1c9c95e9757c287cadf37bfa18fa924ccd48
context_sha256: 4fe1668eaac23fc773028eb400acffb09e6a3b1f95c8aeedfb4ee4e862e29b62
generated_at: 2026-12-14T13:28:29.069926+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/paths.ts

## Purpose
Shared test helper that exposes repository path constants and a module-presence check. Paths are derived from `__dirname`, not `process.cwd()`, so they stay correct wherever jest is invoked from.

## Key elements
- `REPO_ROOT` — absolute path to the repository root (`__dirname/../..`). It is meant for tests that walk the tree by hand, for example reading every module's contract fragment or checking that a generated file is up to date.
- `MODULES_ROOT` — `REPO_ROOT/src/modules`. It holds one subdirectory per module.
- `isDeployed(moduleName)` — returns whether the `src/modules/<moduleName>` folder exists in this checkout. Tests that assert an exact expected set of things a module owns filter that set through it. Deleting a module then shrinks the expectation instead of failing it, and the check stays exact for the modules that remain.

## Relationships
- The neighbors listed are tests under `tests/contract`, `tests/cross-cutting`, `tests/broker` and `src/modules/account/tests/integration`. They are related to this file through the dependency graph, so they import these constants or `isDeployed`. The content shown does not say which neighbor uses which export.

## Notes
- This file may use only relative and `node:*` imports. Its header comment says `file-sandbox.ts` pulls `REPO_ROOT` from here, and `globalSetup` and `globalTeardown` load that file outside jest's `moduleNameMapper`. An aliased import anywhere on that chain would resolve on the developer's machine, not in jest's worker.
