---
source: tests/support/paths.ts
source_sha256: d2e9cce8a9a2223ee48047573beb1c9c95e9757c287cadf37bfa18fa924ccd48
context_sha256: b23a2dc192d9fb549c9e7e0cfae1bb1211abdae29c9f9bb1488858aabb35b6f1
generated_at: 2026-12-29T05:28:52.499750+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/paths.ts

## Purpose
Shared path helpers for tests that walk the repository tree by hand (for example, reading every module's contract fragment or checking that a generated file is current). Paths are built from `__dirname`, not `process.cwd()`, so they are correct wherever jest is launched from.

## Key elements
- `REPO_ROOT`: absolute path to the repository root (`tests/support/` up two levels).
- `MODULES_ROOT`: `src/modules` under the repo root. It holds one subdirectory per module.
- `isDeployed(moduleName)`: returns whether `src/modules/<moduleName>` exists. Tests that assert an exact expected set of things a module owns filter that set through it. Deleting a module then shrinks the expectation instead of failing it, and the check stays exact for the modules that remain.

## Relationships
- The cross-cutting, contract and broker test files listed as neighbors (for example `tests/cross-cutting/api-standards.test.ts`, `tests/contract/request-contract.test.ts` and `tests/broker/worker-shutdown.test.ts`) depend on this file for the repo and module paths.
- `file-sandbox.ts` imports `REPO_ROOT` from here. `globalSetup` and `globalTeardown` load that file outside jest's `moduleNameMapper`.

## Notes
- This file must use only relative or `node:*` imports. It sits on the chain that `globalSetup` and `globalTeardown` load outside `moduleNameMapper`. An aliased import would resolve on the developer's machine, not in jest's worker.
