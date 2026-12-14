---
source: tests/support/contract-routes.ts
source_sha256: 1833d116dcc38611ca3bb34a7ec0a7fef9ac815517bf68f6d97d918b16c269a9
context_sha256: 95e6baf6072b99add480c3b2c03ef0cee795bc56f81c18b5094d7eff6df513ae
generated_at: 2026-12-14T08:46:27.866865+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-routes.ts

## Purpose
Provides a single flat list of every endpoint mounted by any enabled module, with its method, absolute path, guard chain, and permission asks. It is the contract layer's view of `effectiveRouteTable`. It lives apart from `@tests/routes` because importing `enabledModules` pulls in every module's event subscriptions and demo seeding. The per-module route unit tests have no reason to pay that cost.

## Key elements
- `MountedRoute` (interface): one mounted endpoint.
  - `method`: uppercased HTTP method.
  - `path`: absolute path, the module `basePath` plus the router's own path.
  - `guards`: router-level and per-route guards, in the order they run.
  - `permissions`: the `PermissionAsk` entries from every `requirePermission` guard on the route. It is empty when the route has no such guard.
- `everyMountedRoute()`: flattens `enabledModules` → `mounts` → `effectiveRouteTable(routes)`. It returns one `MountedRoute` per method/path pair. `guards` is built as `[...applies, ...chain]`, and `path` as `${basePath}${path}`.

## Relationships
- **`src/modules.ts`**: supplies `enabledModules`. Each module's `mounts` (`basePath` and `routes`) are walked here.
- **`tests/support/routes.ts`** (imported as `@tests/routes`): supplies `effectiveRouteTable` and the `PermissionAsk` type. This file wraps them across all modules.
- **Cross-cutting and contract tests**: these neighbors sit next to this file in the dependency graph:
  - `tests/contract/authorization-contract.test.ts`
  - `tests/cross-cutting/api-key-security.test.ts`
  - `tests/cross-cutting/contract-error-declarations.test.ts`
  - `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`
  - `tests/cross-cutting/limiters-before-the-idempotency-key.test.ts`

  They are the consumers of the app-wide route list.

## Notes
- It walks each module's own router, not the assembled `app`. `app.use(basePath, router)` nests a module as one opaque middleware layer, and `effectiveRouteTable` only reads a flat router's own routes. `routes.test.ts` walks modules individually for the same reason.
- Guard order in `guards` reflects actual execution order: `applies` (router-level) first, then `chain` (per-route).
- A module with no `mounts` contributes nothing, because `mounts` defaults to `[]`.
