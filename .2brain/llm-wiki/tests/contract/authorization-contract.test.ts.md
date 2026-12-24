---
source: tests/contract/authorization-contract.test.ts
source_sha256: 583424e0804cf9af2ea02ab7e9c82de571236b5d51793d954c9d509d39df3b7e
context_sha256: 27657e1087eb59b6205bb03e5ed7214720dfa6451567ea0b1aa3da3acda46c15
generated_at: 2026-12-24T04:30:20.966683+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/authorization-contract.test.ts

## Purpose
A table-driven, contract-derived authorization sweep over every mounted route. It checks that each route with an identity guard returns 401 to a callerless request. It also checks that each route behind `requirePermission` returns 403 to exactly the tenant personas that lack its rule, according to `shared/rules/authorization-roles.generated.yaml`. It replaces per-module 401/403 cases. It also catches routes guarded by the wrong permission key, which would 403 a role the file allows.

## Key elements
- `PLACEHOLDER_ID` / `fillParams(path)`: replace each `:param` in a route path with a well-formed 24-zero id that matches no record. The guard runs before per-field validation, so the id cannot change a 401/403.
- `request(method, path)`: switches on the HTTP method and calls the matching supertest verb on `api()`. This avoids an unsafe indexed or `any` call.
- `routes`: the result of `everyMountedRoute()`, the real router's route list.
- `signature(route)`: builds the `METHOD path` key used as the test title.
- First `describe` block: filters routes where `identityGuardIndex(route.guards) >= 0`. It sends an unauthenticated request to each and expects 401.
- `TENANT_PERSONAS`: `unverified`, `customer`, and every `PRESET_ROLES` entry with tenant scope except `system`. It is derived, so a role added to the YAML is not skipped.
- Second `describe` block: filters routes with `permissions.length > 0`. For each persona it computes `allowed` as `holds(caller, action, subject)` being true for every permission the route asks. It then authenticates as that role and asserts `(status === 403) === !allowed`.

## Relationships
- `@kernel/ability` (`src/kernel/ability.ts`): supplies `holds`, which asks the same question the real guard asks. This derives expected answers from the model.
- `@kernel/permissions` (`src/kernel/permissions.ts`): supplies `PRESET_ROLES`, used to build `TENANT_PERSONAS`.
- `@tests/callers` (`tests/support/callers.ts`): `callerAs(role)` builds the caller passed to `holds`.
- `@tests/contract-routes` (`tests/support/contract-routes.ts`): `everyMountedRoute()` supplies the route table.
- `@tests/routes` (`tests/support/routes.ts`): `identityGuardIndex` identifies routes with an identity guard. The file's header also references its `applies`-then-`chain` ordering.
- `@tests/http` (`tests/support/http.ts`): `api()` is the supertest client, and `authenticateAsRole(role)` returns the bearer header.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module top level.
- `@tests/contract` (`tests/support/contract.ts`): imported for side effects only.

## Notes
- Routes are picked by their guard, not the spec. A route that lost its guard drops out of the sweep silently. The header says a separate test that picks routes by the spec is what catches that.
- "Allowed" does not mean 200. The route may still return 404 or 422 on the placeholder id or an empty body. The only assertion is whether the status is 403.
- The administrator holds no platform key, so platform-scope routes return 403 for every tenant persona.
- `system` is excluded because it is a job actor that is never assigned to an account.
- A route that stacks guards is open only to a role that holds all of them.
- Per the header, request bodies are swept by a sibling test, not this file.
