---
source: tests/contract/route-spec-parity.test.ts
generated_at: 2026-12-14T12:51:08.995453+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/route-spec-parity.test.ts

## Purpose
A contract test that checks the routes the app actually mounts match the operations the bundled `openapi.yaml` publishes, in both directions. A mounted route missing from the spec is an undocumented endpoint. A declared operation that nothing serves is a broken promise. Routes are read from the live Express routers, not from source text, so routes registered through loops, helpers or renamed imports are still counted.

## Key elements
- `HTTP_METHODS`: the methods (`get`, `post`, `put`, `patch`, `delete`) treated as operations when reading a spec path item.
- `OperationKey`: a string of the form `METHOD /spec/{path}`. Both sides are reduced to this form.
- `toSpecPath`: rewrites Express `:id` params to OpenAPI `{id}`.
- `operationsOf(prefix, router)`: uses `routeTable` to list a router's operations under its mount prefix. A route path of `/` collapses to the prefix itself, and an empty result becomes `/`.
- `mountedOperations()`: collects operations from every `enabledModules` mount (`basePath` + `routes`), then from the system router and the config router, both mounted at the root.
- `declaredOperations()`: parses `openapi.yaml` at the repo root and lists each path's operations, upper-casing the method.
- `isTestLever`: identifies operations whose path contains `/__test/`.
- `mounted` / `declared`: the two lists, computed at module load with test levers filtered out.
- Tests in the `describe` block:
  - Both lists have more than 100 entries, which guards against a vacuous pass if route discovery breaks.
  - Every mounted operation is declared.
  - Every declared operation is mounted.
  - No operation is mounted twice.

## Relationships
- `src/modules.ts`: provides `enabledModules`. Each module's `mounts` supply `basePath` and `routes`.
- `src/app/system-routes.ts`: exports `router`, the system router mounted at `/`.
- `src/app/config-routes.ts`: exports `router`, the config router mounted at `/`.
- `tests/support/routes.ts`: provides `routeTable` (imported as `@tests/routes`), which reads method/path entries back from an Express router.

## Notes
- Modules are read from `enabledModules` rather than a booted app. Per the file's comments, Express 5's router stack keeps no mount paths, so a booted `app` can't say where a sub-router was mounted.
- Out of scope on purpose: `/__test/*` (demo extension levers) and `express.static` (no route table, no contract operation).
- The file's header comment refers to the system router as `app/routes.ts`, but the code imports `system-routes` and `config-routes`.
- The duplicate check reports a second registration of the same method and path, which is unreachable and can't be described separately in the contract.
- Failing assertions compare the sorted list of offending operations to `[]`, so the failure output names the mismatched routes.
