---
source: tests/contract/route-spec-parity.test.ts
source_sha256: e2eeb9b0b2f1064dcb4b2ccd238a34e551aeb3705ae7bca18a723084e958d9cf
context_sha256: d091266023c2259fbdc450500c5d0ba54a9766659912c51cb90061b7ee36ff79
generated_at: 2026-12-19T06:28:07.802067+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/route-spec-parity.test.ts

## Purpose
A contract test that checks the router the app mounts against the OpenAPI contract it publishes (`openapi.yaml`), operation for operation. It catches undocumented endpoints (mounted but not in the spec) and broken promises (in the spec but not served). The route table comes from the live Express routers, not source text, so routes registered through loops, helpers or renamed imports still count.

## Key elements
- `HTTP_METHODS`: the methods (`get`, `post`, `put`, `patch`, `delete`) treated as operations in an OpenAPI path item.
- `OperationKey`: a string of the form `METHOD /spec/{path}`. Both sides are reduced to this form for comparison.
- `toSpecPath`: converts Express `:id` params to OpenAPI `{id}`.
- `operationsOf(prefix, router)`: reads a router's routes with `routeTable` and prefixes them with the mount path. A route at `/` collapses to the prefix, or to `/` if the prefix is empty.
- `mountedOperations()`: gathers operations from every enabled module's `mounts` (each `basePath` plus `routes`), then from the system router and the config router, both mounted at `''`.
- `declaredOperations()`: parses `openapi.yaml` from the repo root and lists each path's operations, filtered to `HTTP_METHODS` and uppercased.
- `isTestLever`: identifies `/__test/` operations. These are filtered from both sides.
- Test suite `mounted routes and the published contract`:
  - Both lists must each hold more than 100 operations, so a broken walker can't pass vacuously.
  - Every mounted operation must be declared.
  - Every declared operation must be mounted.
  - No operation may be mounted twice.

## Relationships
- `src/modules.ts`: provides `enabledModules`, whose `mounts` (`basePath`, `routes`) supply the module routes.
- `src/app/system-routes.ts` and `src/app/config-routes.ts`: each exports a `router` that is read as a root-mounted router.
- `tests/support/routes.ts`: provides `routeTable` (imported as `@tests/routes`), which extracts `{ method, path }` entries from a router. The tests rely on it to read Express routers.

## Notes
- It uses `enabledModules` instead of a booted app because Express 5's router stack keeps no mount paths, so a booted app can't say where a sub-router was mounted.
- Out of scope on purpose: `/__test/*` (the demo extension's levers, mounted by a process option) and `express.static` (no route table, and no operation in the contract).
- The header comment says the system router is the one `src/app/routes.ts` mounts. The code also reads the config router separately.
- Failure output is a sorted list of the offending operation keys, so a failing diff names them directly.
