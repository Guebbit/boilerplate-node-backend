---
source: tests/contract/authorization-contract.test.ts
source_sha256: 3af5eba70b87b619aa8fab936f74d583b5d265b314c26ba611f3b36cdf14305d
context_sha256: c692a9281c3dc626d5468635b31adcb656791cc3e353fc8f986423b3383893c1
generated_at: 2026-12-25T00:41:14.215914+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/authorization-contract.test.ts

## Purpose
A table-driven, contract-derived authorization sweep over every mounted route. It checks that each identity-guarded route returns 401 to a callerless request. It also checks that each route behind `requirePermission` returns 403 to exactly the tenant personas that lack the required permission, according to `shared/rules/authorization-roles.generated.yaml`. It replaces per-module 401/403 cases. It also catches routes guarded with the wrong permission key, which would 403 a role the role file allows.

## Key elements
- `PLACEHOLDER_ID` / `fillParams(path)`: replaces `:param` segments with a well-formed 24-digit id that no record has. The guard runs before per-field validation, so the id should not change a 401 or 403.
- `request(method, path)`: switches on the HTTP method and dispatches to the matching supertest `api()` verb.
- `routes`: `everyMountedRoute()`, the real router's route list.
- `signature(route)`: builds the `METHOD path` label used as the case key.
- Unauthenticated `describe`: selects routes where `identityGuardIndex(route.guards) >= 0`. Each one must answer 401 with no caller.
- `TENANT_PERSONAS`: `unverified`, `customer`, plus every `PRESET_ROLES` entry with `scope === 'tenant'`, excluding `system`. The administrator is included.
- Guarded `describe`: selects routes with `permissions.length > 0`. For each persona it computes `allowed` as `route.permissions.every(ask => holds(callerAs(role), ask.action, ask.subject))`. It then authenticates as that role with `authenticateAsRole` and asserts `(status === 403) === !allowed`.

## Relationships
- `src/kernel/ability.ts`: supplies `holds`, which asks the permission model the same question the guard asks, so expectations are derived from the model.
- `src/kernel/permissions.ts`: supplies `PRESET_ROLES`, from which the persona list is built.
- `tests/support/contract-routes.ts`: supplies `everyMountedRoute`.
- `tests/support/routes.ts`: supplies `identityGuardIndex`. The header refers to its `applies`-then-`chain` order.
- `tests/support/callers.ts`: supplies `callerAs(role)`.
- `tests/support/http.ts`: supplies `authenticateAsRole`, which returns the bearer token. The import line also takes `api` from `@tests/http`.
- `tests/support/api.ts`: related through the dependency graph. Its role isn't visible in this file.
- `tests/support/contract.ts`: imported for its side effects via `@tests/contract`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the test database.
- `tests/cross-cutting/step-up-auth-routes.test.ts`: a graph neighbor with no interaction visible in this file.

## Notes
- Routes are picked by their guard. A route that loses its guard drops out of the sweep instead of failing. The header says a separate cross-cutting spec test covers that case.
- The permission check asserts only 403 or not 403. An allowed role may still get 404 or 422 from a placeholder id or an empty body.
- A route with stacked permissions is open only to roles that hold all of them.
- Tenant roles never hold platform-scope rules, so platform routes expect 403 for every persona.
- `system` is excluded because it is never assigned to an account.
- Personas come from `PRESET_ROLES`, so a role added to the YAML is covered automatically.
- The header names sibling suites that cover related ground. One aims an allowed role at another customer's row, and another sweeps request bodies.
