---
source: tests/contract/route-spec-parity.test.ts
source_sha256: 102fe2385e8495ac84665d16e205b564213cfa273f0dfb253e6b8566dd485278
context_sha256: d091266023c2259fbdc450500c5d0ba54a9766659912c51cb90061b7ee36ff79
generated_at: 2026-12-14T08:25:10.713549+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/route-spec-parity.test.ts

## Purpose
A contract test that checks the routes the app actually mounts against the operations the bundled `openapi.yaml` publishes, in both directions. A mounted route missing from the spec is an undocumented endpoint. A declared operation that nothing serves is a broken promise. Routes are read from the live Express routers rather than from source text, so routes registered through loops, helpers or renamed imports are still counted.

## Key elements
- `HTTP_METHODS`: the methods (`get`, `post`, `put`, `patch`, `delete`) treated as operations when reading spec path items.
- `OperationKey`: a string of the form `METHOD /spec/{path}`. Both sides are reduced to this form for comparison.
- `toSpecPath`: rewrites Express `:id` params to OpenAPI `{id}`.
- `operationsOf(prefix, router)`: uses `routeTable` to list a router's operations under a mount prefix. A route path of `/` collapses to the prefix, and an empty result becomes `/`.
- `mountedOperations()`: collects operations from every enabled module's `mounts` (`basePath` + `routes`), then from the system router and the config router, both mounted at `''`.
- `declaredOperations()`: parses `openapi.yaml` (resolved relative to the repo root) with `yaml` and emits `METHOD path` for each operation key.
- `isTestLever`: identifies `/__test/` operations so they can be filtered out.
- `mounted` / `declared`: the two filtered lists the tests compare.
- Test cases:
  - Both lists are non-empty, which guards against a vacuous pass.
  - Every mounted operation is declared.
  - Every declared operation is mounted.
  - No operation is mounted twice.

## Relationships
- `src/modules.ts`: supplies `enabledModules`. Each module's `mounts` (`basePath`, `routes`) provide the module routes. The registry is used because Express 5 router stacks keep no mount paths.
- `src/app/system-routes.ts`: exports the system `router`, read at the root.
- `src/app/config-routes.ts`: exports the config `router`, read at the root.
- `tests/support/routes.ts`: provides `routeTable` (imported as `@tests/routes`), which reads method and path pairs back from an Express router.

## Notes
- Deliberately out of scope: `/__test/*` levers from the demo extension, and `express.static` (`src/app/static-assets.ts`), which has no route table and no declared operation.
- The booted `app` is not used, since it cannot report where sub-routers were mounted.
- The file's header comment mentions the system router mounted by `src/app/routes.ts`. The code imports the system and config routers directly from `system-routes` and `config-routes`.
- Failure assertions compare a sorted list of offending operations to `[]`, so a failure lists the mismatched operations.
