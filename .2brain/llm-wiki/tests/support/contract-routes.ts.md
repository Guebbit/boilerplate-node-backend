---
source: tests/support/contract-routes.ts
source_sha256: 1833d116dcc38611ca3bb34a7ec0a7fef9ac815517bf68f6d97d918b16c269a9
context_sha256: 5b18b43f13c5d8ca790f1d7485ebb3d01fe19b40a5e7f2a50f06fad961775d5b
generated_at: 2026-12-29T06:42:50.288968+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-routes.ts

## Purpose
Provides a single list of every endpoint mounted across the whole app, as method, absolute path and effective guard chain. It is the contract layer's view of `effectiveRouteTable`. It lives apart from `@tests/routes` because importing `enabledModules` pulls in every module's event subscriptions and demo seeding. Per-module route unit tests shouldn't pay that cost.

## Key elements
- `MountedRoute` (interface): one mounted endpoint.
  - `method`: uppercased HTTP method.
  - `path`: absolute path, the module `basePath` plus the router's own path.
  - `guards`: router-level and per-route guards, in the order they run.
  - `permissions`: the `PermissionAsk[]` from every `requirePermission` guard on the route. It is empty when there is none.
- `everyMountedRoute()`: returns one `MountedRoute` row per method/path pair mounted by any enabled module. It flattens `enabledModules` into their `mounts`. For each mount it calls `effectiveRouteTable(routes)`, prefixes `basePath` to each path, and sets `guards` to `[...applies, ...chain]`.

## Relationships
- Imports `enabledModules` from `src/modules.ts` as the source of mounted routers.
- Imports `effectiveRouteTable` and the `PermissionAsk` type from `@tests/routes` (`tests/support/routes.ts`). This file adds the cross-module, absolute-path layer on top of that helper.
- The contract and cross-cutting tests in the neighbor list consume it:
  - `tests/contract/authorization-contract.test.ts`
  - `tests/contract/ownership-contract.test.ts`
  - `tests/cross-cutting/api-key-security.test.ts`
  - `tests/cross-cutting/contract-error-declarations.test.ts`
  - `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`
  - `tests/cross-cutting/limiters-before-the-idempotency-key.test.ts`
  - `tests/cross-cutting/what-a-personal-token-reaches.test.ts`
  - `tests/integration/every-route-is-rate-limited.test.ts`

## Notes
- It deliberately walks each enabled module's own router, not the assembled `app`. `app.use(basePath, router)` nests a module as one opaque middleware layer, and `effectiveRouteTable` only reads a flat router's own routes. `routes.test.ts` walks modules individually for the same reason.
- Guard order is `applies` (router-level) followed by `chain` (per-route), so index-based ordering assertions, such as limiters before the idempotency key, depend on that sequence.
- Modules with no `mounts` are skipped, because `mounts` defaults to `[]`.
