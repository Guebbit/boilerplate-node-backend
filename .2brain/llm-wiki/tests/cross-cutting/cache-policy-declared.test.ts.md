---
source: tests/cross-cutting/cache-policy-declared.test.ts
source_sha256: 948d061349b0afb398f8f947e187090388c497eb1a26371de5671fe941738b1f
context_sha256: 7ab19e66641ba459065a07d3966a4db9c2dcd3d73c0be8c37d03246fce005f24
generated_at: 2026-12-14T08:27:27.953634+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/cache-policy-declared.test.ts

## Purpose
A cross-cutting test that keeps each module's OpenAPI contract (`x-cache` on `get` operations) and its routers' mounted cache middleware in agreement: same GET routes, same value. The bundler adds the shared `304` response from `x-cache` alone (it cannot boot the app), so drift in either direction means either a documented answer the route never gives, or a `304` the contract never mentions.

## Key elements
- `X_CACHE_VALUE`: regex for allowed spellings: `private-no-cache`, `revalidate`, `max-age: <digits>`, `no-store`.
- `isMounted(policy)`: false only for `no-store`. That value is declared only; no router middleware marks it (the controller sets the header on a streamed file), so the two-way comparison covers the other three values.
- `declaredReads(module)`: reads the module's contract fragment and returns a route → `x-cache` value map for every `get` that has `x-cache`.
- `contracted`: `enabledModules` filtered to those that ship a contract (an `openapi.yaml` under `MODULES_ROOT`). Modules without one (e.g. the `notes` template) are skipped.
- Canary test: asserts that at least one cached read exists across contracted modules, so the walk can't pass vacuously.
- Per-module `it.each` test: for each contracted module, the declared policies excluding `no-store` (sorted entries) must `toEqual` `cachedReadPolicies(mounts)`. Every declared value must also match `X_CACHE_VALUE`.

## Relationships
- `src/modules.ts`: provides `enabledModules`, each with a `name` and optional `mounts`.
- `tests/support/cached-routes.ts` (imported as `@tests/cached-routes`): `cachedReadPolicies(mounts)` supplies the router side of the comparison.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT`, the root under which module contracts and fragments are located.
- `scripts/contracts/fragments.ts`: `readModuleFragment(MODULES_ROOT, module)` supplies the contract side (the `paths` object).

## Notes
- The test message refers to `privateNoCache`/`setCache` mounts. The test itself only calls `cachedReadPolicies` and does not name those middlewares.
- Both sides are compared as sorted lists, so a missing declaration, an extra declaration, or a differing value all fail the same `toEqual`.
