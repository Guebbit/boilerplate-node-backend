---
source: tests/support/routed-modules.ts
source_sha256: 97a103906598002791cf7da958c11f776460ce9e5e8debc1a3ffb296364016b4
context_sha256: b6602118a2c2be7756849627de795b668b3bb2fc045c409738f4888128562ed4
generated_at: 2026-12-14T08:50:17.766749+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/routed-modules.ts

## Purpose
Test-support helper that exposes every module that mounts an Express router, keyed by name. It derives the set from the module registry (`src/modules.ts`) instead of a hand-kept list, so a newly enabled module with `mounts` on its manifest is covered automatically. It lives in its own file, apart from `@tests/routes`, to avoid a circular-evaluation problem with that file's mock factories (see Notes).

## Key elements
- `ROUTED_MODULES: Record<string, Router>`: every routed module's router, keyed by directory name under `src/modules/`. It is built by `routedModulesOf(enabledModules)`.
- `routersOfModule(name)`: returns every router a module serves, both its own and any it mounts under another resource's URL. It matches keys by the part before the first `@`, and returns `[]` if the module has none.

## Relationships
- `src/modules.ts`: supplies `enabledModules`, the input to `routedModulesOf`.
- `tests/support/routes.ts` (the `@tests/routes` alias): supplies `routedModulesOf`. Its mock factories are the reason this file is separate.
- The cross-cutting tests (`authenticated-controllers`, `limiters-before-the-idempotency-key`, `upload-limiter-routes`, `write-routes-are-guarded`) consume this file's exports to iterate over the real routers.
- `write-routes-are-guarded.test.ts` also catches a module folder that exists on disk but is missing from the registry.

## Notes
- Do not merge this into `@tests/routes`. Its mock factories (`cacheMock` and others) are read via `jest.requireActual('@tests/routes')` inside a `jest.mock(...)` factory. Importing the real routers there would pull in the real `rate-limit`, `cache`, `upload` and `route-flag` middlewares while the module is still mid-evaluation, and each factory would return `undefined`.
- A consuming test must declare its own `jest.mock` calls for the middleware factories before importing this file (see the header of `@tests/routes`).
- A key containing `@` marks a router mounted under another resource's URL. `routersOfModule` strips everything after the first `@` when matching.
