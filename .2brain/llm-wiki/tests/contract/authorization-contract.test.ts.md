---
source: tests/contract/authorization-contract.test.ts
source_sha256: d43d60b4b5240b2d143aa6f2fad38916ba9f7d40c6703f76c4235e7370f4a023
context_sha256: c692a9281c3dc626d5468635b31adcb656791cc3e353fc8f986423b3383893c1
generated_at: 2026-12-14T12:49:22.653169+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/authorization-contract.test.ts

## Purpose
A table-driven, contract-derived authorization sweep over every mounted route. It checks that routes behind an identity guard return 401 to unauthenticated requests. It also checks that routes behind `requirePermission` return 403 to exactly the tenant personas the generated role file (`authorization-roles.generated.yaml`) says lack the required permission. It replaces per-module 401/403 cases with one case per route. It also catches routes guarded by the wrong permission key, which would 403 a role that should be allowed.

## Key elements
- `PLACEHOLDER_ID` / `fillParams(path)`: replaces `:param` segments with a well-formed 24-character zero id, so the route is reached without a real resource.
- `request(method, path)`: switches on the HTTP method and calls the matching `api()` supertest verb. This avoids an unsafe indexed/`any` call.
- `routes`: the result of `everyMountedRoute()`.
- `signature(route)`: builds the `METHOD path` string used as the test title.
- First `describe` (unauthenticated 401): selects routes where `identityGuardIndex(route.guards) >= 0`. This covers both `isAuth` and `isAuthOrCredential`. It sends a callerless request and expects 401.
- `TENANT_PERSONAS`: `unverified`, `customer`, and every `PRESET_ROLES` entry with `scope === 'tenant'`, except `system`. The `system` role is excluded because nobody logs in as it.
- Second `describe` (per-persona 403): selects routes with a non-empty `route.permissions`. For each persona it does the following:
  - It builds a caller with `callerAs(role)`.
  - It computes `allowed` as `route.permissions.every(ask => holds(caller, ask.action, ask.subject))`.
  - It authenticates with `authenticateAsRole(role)` and sends the request with the bearer token.
  - It asserts `(status === 403) === !allowed`.

## Relationships
- `src/kernel/ability.ts`: provides `holds`, the same question the permission guard asks. Expectations are derived from the model rather than hand-maintained.
- `src/kernel/permissions.ts`: provides `PRESET_ROLES`, which feeds `TENANT_PERSONAS`.
- `tests/support/contract-routes.ts`: provides `everyMountedRoute()`, the route list with guards and permissions.
- `tests/support/routes.ts`: provides `identityGuardIndex`. The `applies`-then-`chain` order it implements is why the guard runs before per-field validation.
- `tests/support/callers.ts`: provides `callerAs(role)`.
- `tests/support/http.ts` / `tests/support/api.ts`: provide `api()` and `authenticateAsRole`. `api()` is the supertest entry point, and `authenticateAsRole` supplies the bearer token.
- `tests/support/setup-test-db.ts`: `setupTestDb()` sets up the test database.
- `tests/support/contract.ts`: imported for side effects (`import '@tests/contract'`).
- `tests/cross-cutting/step-up-auth-routes.test.ts`: not imported by this file. It is a related neighbor in the graph.

## Notes
- Routes are picked by their actual guard. A route that loses its guard drops out of the sweep instead of failing. The check that no route is missing its guard lives in `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`, which picks routes by the spec.
- "Allowed" does not mean 200. An allowed role may still get 404 or 422 from the placeholder id or an empty body. The assertion only requires that the response is not 403.
- Stacked guards (for example, translated content needs both the record and the translation permission) are open only to roles holding every one of them.
- Platform-scope rules are never held by tenant roles, so platform routes must 403 for every persona. The administrator holds no platform key either.
- Sibling files cover related ground. `ownership-contract.test.ts` aims an allowed role at another customer's row, and `request-contract.test.ts` sweeps request bodies.
