---
source: tests/support/contract-routes.ts
source_sha256: 1833d116dcc38611ca3bb34a7ec0a7fef9ac815517bf68f6d97d918b16c269a9
context_sha256: a7ac537a9ce75e034d5845918931a9041d26b54c12e613c245dbe2b1ecc83485
generated_at: 2026-12-29T05:28:29.079927+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract-routes.ts

## Purpose
Provides a single flat list of every endpoint mounted by any enabled module, with absolute path and effective guard chain. It is the contract layer's view of `effectiveRouteTable`. It is separate from `@tests/routes` because importing `enabledModules` pulls in every module's event subscriptions and demo seeding. Per-module route unit tests shouldn't pay that cost.

## Key elements
- `MountedRoute` (interface): one mounted endpoint.
  - `method`: uppercased HTTP method.
  - `path`: absolute path, the module `basePath` plus the router's own path.
  - `guards`: router-level and per-route guards, in the order they run.
  - `permissions`: the `PermissionAsk` entries from every `requirePermission` guard on the route. Empty if there is none.
- `everyMountedRoute()`: returns a `MountedRoute[]` with one row per method/path pair across all enabled modules. It flattens each module's `mounts`, runs `effectiveRouteTable(routes)` on each mount, prefixes `basePath` to the path, and builds `guards` as `[...applies, ...chain]`.

## Relationships
- `src/modules.ts`: supplies `enabledModules`, whose `mounts` (`basePath`, `routes`) are walked.
- `tests/support/routes.ts` (the `@tests/routes` alias): supplies `effectiveRouteTable` and the `PermissionAsk` type.
- The contract and cross-cutting tests are the consumers. They are `authorization-contract`, `api-key-security`, `contract-error-declarations`, `identity-guards-follow-the-spec`, `limiters-before-the-idempotency-key`, and `integration/every-route-is-rate-limited`. They use the route list to check guards, permissions and ordering across the whole app.

## Notes
- It walks each module's own router, not the assembled `app`. `app.use(basePath, router)` nests a module as one opaque middleware layer, and `effectiveRouteTable` only reads a flat router's own routes. The same reasoning is why `routes.test.ts` walks modules individually.
- A module with no `mounts` contributes nothing, because `mounts` defaults to `[]`.
