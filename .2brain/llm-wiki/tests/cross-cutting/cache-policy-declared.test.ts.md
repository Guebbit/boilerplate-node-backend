---
source: tests/cross-cutting/cache-policy-declared.test.ts
source_sha256: 948d061349b0afb398f8f947e187090388c497eb1a26371de5671fe941738b1f
context_sha256: 7ab19e66641ba459065a07d3966a4db9c2dcd3d73c0be8c37d03246fce005f24
generated_at: 2026-12-14T12:54:31.156972+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/cache-policy-declared.test.ts

## Purpose
A cross-cutting test that keeps each module's OpenAPI contract (`x-cache` on GET operations) and its router-mounted cache policies in agreement. The bundler adds the shared `304` response from `x-cache` alone, because it cannot boot the app. Drift in either direction therefore means a documented answer the route never gives, or a `304` the contract never mentions.

## Key elements
- `X_CACHE_VALUE`: regex for the allowed spellings: `private-no-cache`, `revalidate`, `max-age: <digits>`, `no-store`.
- `isMounted(policy)`: returns false for `no-store`. That value is declared only, since no router middleware marks it (the controller sets the header on a streamed file). The both-ways comparison therefore covers the other three values.
- `declaredReads(module)`: reads the module's fragment and returns a map of route to `x-cache` value for every `get` operation that sets `x-cache`.
- `contracted`: the `enabledModules` that ship a contract, meaning an `openapi.yaml` exists under `MODULES_ROOT/<name>/`. Modules without one (e.g. the `notes` template) are skipped.
- Canary test: asserts that at least one cached read exists across contracted modules, so the walk can't pass vacuously.
- Per-module `it.each` test: for each contracted module, takes the declared entries whose policy is mounted-type, sorts them, and expects them to equal `cachedReadPolicies(mounts)`. It also expects every declared value to match `X_CACHE_VALUE`.

## Relationships
- `src/modules.ts`: supplies `enabledModules`, including each module's `name` and `mounts`.
- `tests/support/cached-routes.ts`: imported as `@tests/cached-routes`; provides `cachedReadPolicies(mounts)`, the router-side list of cached GETs and their policies.
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT`, used to locate each module's contract files and fragment.
- `scripts/contracts/fragments.ts`: provides `readModuleFragment`, which loads a module's contract paths.

## Notes
- The comparison compares sorted `[route, policy]` pairs, so both the route set and the value must match.
- Only `privateNoCache`/`setCache` GETs are compared with the contract. `no-store` is checked for spelling only.
