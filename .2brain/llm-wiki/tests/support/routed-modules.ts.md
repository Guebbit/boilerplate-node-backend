---
source: tests/support/routed-modules.ts
source_sha256: 97a103906598002791cf7da958c11f776460ce9e5e8debc1a3ffb296364016b4
context_sha256: e0cad4ba4ee65fef74711f8ae70da1a20c275781616c1e278db8967960b6e80a
generated_at: 2026-12-14T13:30:09.816135+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routed-modules.ts

## Purpose
Test-support helper that builds a map of every enabled module that mounts an Express router, plus a lookup for the routers a given module serves. Cross-cutting route tests use it to cover each routed module automatically, because the data comes from the module registry and not from a hand-kept list.

## Key elements
- `ROUTED_MODULES: Record<string, Router>` is every routed module's router, keyed by directory name under `src/modules/`. It is computed once at import time with `routedModulesOf(enabledModules)`.
- `routersOfModule(name)` returns every router a module serves. That includes its own and any it mounts under another resource's URL. It matches keys on the part before `@` and returns an empty array if the module has none.

## Relationships
- `src/modules.ts` supplies `enabledModules`. A module that mounts a router has `mounts` on its manifest, so a newly enabled module is covered with no change here.
- `tests/support/routes.ts` (imported as `@tests/routes`) supplies `routedModulesOf`, which does the actual router collection.
- The cross-cutting tests consume this file to inspect routers:
  - `account-protection-routes.test.ts`
  - `authenticated-controllers.test.ts`
  - `limiters-before-the-idempotency-key.test.ts`
  - `upload-limiter-routes.test.ts`
  - `write-routes-are-guarded.test.ts`
- `write-routes-are-guarded.test.ts` also catches a module folder that exists on disk but is missing from the registry.

## Notes
- This is a separate file from `@tests/routes` on purpose. That file's mock factories (`cacheMock` and others) are read with `jest.requireActual('@tests/routes')` inside `jest.mock(...)` factories, before the middlewares are mocked. Importing the real routers there would pull the real `rate-limit`, `cache`, `upload` and `route-flag` middlewares into that `requireActual`. The module is still mid-evaluation at that point, so each factory returns `undefined`. Keeping the router import here means `@tests/routes` only touches pure helpers.
- A consuming test must declare its own `jest.mock` calls for the middleware factories before importing this file (see the header in `@tests/routes`).
- Keys can contain `@`. `routersOfModule` splits on it to group a module's extra routers under the module's name.
