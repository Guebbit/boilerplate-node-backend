---
source: tests/contract/authorization-contract.test.ts
source_sha256: da94df8bab36fa940606fd0ff5e18c63958888edff4269d0b9aa703293b5f225
context_sha256: 27657e1087eb59b6205bb03e5ed7214720dfa6451567ea0b1aa3da3acda46c15
generated_at: 2026-12-14T08:23:52.760377+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/authorization-contract.test.ts

## Purpose
A table-driven contract test that sweeps every mounted route for authorization behavior. It checks that every route with an identity guard returns 401 to a callerless request. It also checks that every route behind `requirePermission` returns 403 for exactly the tenant personas the role model says lack the rule. Expected answers are derived from the model (`holds`), not maintained by hand. This replaces per-module 401/403 cases.

## Key elements
- `PLACEHOLDER_ID` / `fillParams(path)`: replaces `:param` segments with a well-formed but nonexistent 24-character id, so routes are reached without a real resource.
- `request(method, path)`: switch-based supertest dispatcher over `api()` for GET/POST/PUT/DELETE/PATCH (type `HttpMethod`).
- `routes`: `everyMountedRoute()`, the real router's route list.
- `signature(route)`: `METHOD path` label used as the `it.each` case name.
- First `describe` (identity guards): filters routes where `identityGuardIndex(route.guards) >= 0` (covers `isAuth` and `isAuthOrCredential`). Each route is called with no credentials and must return 401.
- `TENANT_PERSONAS`: `unverified`, `customer`, plus every `PRESET_ROLES` entry with `scope === 'tenant'`, excluding `system`.
- Second `describe` (permissions): for routes with `permissions.length > 0`, loops over each persona. It builds `callerAs(role)` and computes `allowed` as `holds(caller, action, subject)` holding for every permission the route asks. It then authenticates via `authenticateAsRole(role)`, sends the bearer token, and asserts `response.status === 403` equals `!allowed`.

## Relationships
- `@kernel/ability` (`src/kernel/ability.ts`): provides `holds`, the same question the permission guard asks.
- `@kernel/permissions` (`src/kernel/permissions.ts`): provides `PRESET_ROLES`, which drives the persona list.
- `@tests/callers`: `callerAs(role)` builds the caller object passed to `holds`.
- `@tests/contract-routes`: `everyMountedRoute()` supplies the route table with `method`, `path`, `guards` and `permissions`.
- `@tests/routes`: `identityGuardIndex` identifies identity-guarded routes.
- `@tests/http`: `api()` (supertest client) and `authenticateAsRole` (returns a bearer token).
- `@tests/setup-test-db`: `setupTestDb()` is called at module top level to provision the test database.
- `@tests/contract`: imported for side effects only.

## Notes
- Routes are picked by their guard. A route that loses its guard drops out of the sweep instead of failing. That gap is covered by `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`, which picks routes by the spec.
- The guard runs before per-field validation, so the placeholder id and an empty body cannot change a 401/403. An allowed role may still get 404 or 422. The test only asserts that the status is not 403.
- Stacked guards (e.g. a record plus its translation) require the role to hold every permission.
- The administrator holds no platform key, so it is refused on platform-scope routes. Tenant roles never hold platform-scope rules, so those routes are expected to 403 for all personas.
- Request bodies are not covered here; the sibling `request-contract.test.ts` sweeps them.
- Module contract files assert 401/403 only when they check more than the status.
