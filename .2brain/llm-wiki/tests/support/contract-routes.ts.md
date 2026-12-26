---
source: tests/support/contract-routes.ts
source_sha256: 1833d116dcc38611ca3bb34a7ec0a7fef9ac815517bf68f6d97d918b16c269a9
context_sha256: adfe4c42efa2b53e225505806b50e7509dedad22b33c974bf26f32aa55c9954b
generated_at: 2026-12-25T00:51:21.703690+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-routes.ts

## Purpose
Provides a single list of every endpoint mounted across the whole app, as method, absolute path, effective guard chain and permission asks. It is the contract layer's view of `effectiveRouteTable`. It lives apart from `@tests/routes` because importing `enabledModules` pulls in every module's event subscriptions and demo seeding. The per-module route unit tests shouldn't pay that cost.

## Key elements
- `MountedRoute` (interface) is one mounted endpoint:
  - `method`: uppercased HTTP method.
  - `path`: absolute path, the module `basePath` plus the router's own path.
  - `guards`: router-level and per-route guards, in the order they run.
  - `permissions`: the `PermissionAsk[]` from every `requirePermission` guard on the route. It is empty if the route has none.
- `everyMountedRoute()` returns a `MountedRoute[]` with one row per method/path pair mounted by any enabled module. It flattens `enabledModules` → `mounts` → `effectiveRouteTable(routes)`. It prefixes each path with `basePath`, and builds `guards` as `[...applies, ...chain]`.

## Relationships
- Imports `effectiveRouteTable` and the `PermissionAsk` type from `@tests/routes` (`tests/support/routes.ts`).
- Imports `enabledModules` from `src/modules.ts` and reads each module's `mounts` (`basePath`, `routes`).
- The file's own header says it serves the contract layer. The neighbouring tests in `tests/contract/` (authorization, ownership) and `tests/cross-cutting/` (API-key security, contract error declarations, identity guards, limiters before the idempotency key, what a personal token reaches) are its consumers in the dependency graph. They inspect the app-wide route table through it.

## Notes
- It walks each module's own router instead of the assembled `app`. `app.use(basePath, router)` nests a module as one opaque middleware layer, and `effectiveRouteTable` only reads a flat router's own routes. `routes.test.ts` walks modules individually for the same reason.
- A module with no `mounts` contributes nothing, because `mounts` defaults to `[]`.
