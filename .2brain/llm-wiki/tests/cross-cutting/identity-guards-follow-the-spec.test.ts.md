---
source: tests/cross-cutting/identity-guards-follow-the-spec.test.ts
source_sha256: 8f78a58fd1afdf258c9c20e81974eef14fee3ef91aa7d23b2ef66e2442e0551e
context_sha256: 4c96cd2a2017319998852ecf162f5141adc1189f419cfde285870f84c2b62cd1
generated_at: 2026-12-25T00:44:25.037512+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/identity-guards-follow-the-spec.test.ts

## Purpose
A "deny by default" consistency test that checks the route table and the bundled OpenAPI spec (`openapi.yaml`) agree in both directions about which routes need a caller. A route whose spec `security` names a credential must mount the matching guard. A route that mounts an identity guard must be one the spec marks as needing a credential. It uses no database, so it runs in the commit gate and under Stryker. Stryker has no mutator that removes an argument, so it cannot otherwise detect a guard dropped from a route. Without this check, a route that loses its `isAuth` would drop out of an authorization sweep that picks routes by guard, instead of failing.

## Key elements
- `accessByOperation`: map built from the parsed `openapi.yaml`. It is keyed `METHOD /spec/{path}` and covers get, post, put, patch and delete. Each value is an `Access` with `optional` and `schemes`.
  - `optional` is true when `security` is missing or `[]` (public), or when any alternative is the empty `{}`.
  - `schemes` holds every scheme name used by any alternative.
- `IDENTITY_SCHEMES`: `bearerAuth`, `apiKeyAuth` and `personalTokenAuth`. Each must be checked by an identity guard.
- `GUARDS_OF_SCHEME`: maps `cookieAuth` to `requirePermissionViaCookieGuard` or `requireSessionViaCookieGuard`, and `metricsBearer` to `isMetricsScraper`. Any one guard of a scheme satisfies it.
- `operationOf(route)`: converts a mounted route to the spec's spelling. It rewrites `:param` to `{param}` and strips a trailing slash.
- `APP_LEVEL_OPERATIONS`: operations answered in `src/app.ts` outside any module router: `GET /`, `/config`, `/livez`, `/readyz` and the well-known security text operation. They are public in the spec and invisible to the route table.
- `mounted`: every mounted route paired with its operation key.
- Tests:
  - A coverage test checks that no mounted route is undocumented. It also checks that the only spec operations with no mounted route are exactly `APP_LEVEL_OPERATIONS`. The count `mounted.length + APP_LEVEL_OPERATIONS.length` must equal `accessByOperation.size`.
  - A per-route `it.each` test (`%s mounts exactly the guard its security names`) checks that an identity guard is present exactly when the route needs identity. It also checks that each cookie or metrics guard is present exactly when its scheme is named, the route is not optional, and the route does not need identity.

## Relationships
- `tests/support/contract-routes.ts`: provides `everyMountedRoute()` and the `MountedRoute` type (method, path, guards).
- `tests/support/paths.ts`: provides `REPO_ROOT`, used to locate `openapi.yaml`.
- `tests/support/routes.ts`: provides `identityGuardIndex(guards)`, which says whether a route's guard list contains an identity guard.

## Notes
- Guard identity is derived from the spec's scheme names, not from a second hand-kept list of routes.
- A route with an optional credential (`security: []` or an empty alternative) must mount no identity, cookie or metrics guard.
- A route whose schemes include an identity scheme is expected to carry only the identity guard. The cookie and metrics checks are skipped for it.
- Adding an app-level route in `src/app.ts` fails the coverage test until it is added to `APP_LEVEL_OPERATIONS`.
