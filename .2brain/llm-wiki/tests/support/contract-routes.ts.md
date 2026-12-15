---
source: tests/support/contract-routes.ts
source_sha256: 1833d116dcc38611ca3bb34a7ec0a7fef9ac815517bf68f6d97d918b16c269a9
context_sha256: c6e0aa30b8f841dca25527ccf420cc3079539a068fcfb1b9aa3a94c8ef6e078a
generated_at: 2026-12-14T13:24:43.816220+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-routes.ts

## Purpose
Provides a single view of every endpoint mounted across the whole app, with each route's method, absolute path, effective guard chain, and permission requirements. It is the contract layer's counterpart to `effectiveRouteTable`. It lives apart from `@tests/routes` because importing `enabledModules` pulls in every module's event subscriptions and demo seeding. The per-module route unit tests have no reason to pay that cost.

## Key elements
- `MountedRoute` (interface): one mounted endpoint.
  - `method`: uppercased HTTP method.
  - `path`: absolute path, the module `basePath` plus the router's own path.
  - `guards`: router-level and per-route guards, in the order they run.
  - `permissions`: the `PermissionAsk[]` from every `requirePermission` guard on the route. It is empty when the route has no such guard.
- `everyMountedRoute()`: returns one `MountedRoute` per method/path pair mounted by any enabled module. It takes each module's `mounts` (default `[]`) and runs `effectiveRouteTable(routes)` on each mount's `routes`. It then prefixes the path with `basePath` and builds `guards` as `[...applies, ...chain]`.

## Relationships
- Imports `effectiveRouteTable` and the `PermissionAsk` type from `@tests/routes` (`tests/support/routes.ts`).
- Imports `enabledModules` from `src/modules.ts` as the source of mounts.
- Its neighbors are contract and cross-cutting tests that appear to consume the route list:
  - `tests/contract/authorization-contract.test.ts`
  - `tests/contract/ownership-contract.test.ts`
  - `tests/cross-cutting/api-key-security.test.ts`
  - `tests/cross-cutting/contract-error-declarations.test.ts`
  - `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`
  - `tests/cross-cutting/limiters-before-the-idempotency-key.test.ts`

## Notes
- It walks each module's own router, not the assembled `app`. `app.use(basePath, router)` nests a module as one opaque middleware layer, and `effectiveRouteTable` only reads a flat router's own routes. `routes.test.ts` walks modules individually for the same reason.
- Guard order in `guards` puts `applies` before `chain`.
