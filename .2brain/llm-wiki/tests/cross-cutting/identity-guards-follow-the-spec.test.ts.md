---
source: tests/cross-cutting/identity-guards-follow-the-spec.test.ts
generated_at: 2026-12-19T06:29:15.806687+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/identity-guards-follow-the-spec.test.ts

## Purpose
A route-table-versus-contract test that enforces "deny by default" in both directions. A route the spec says needs a credential must mount the guard its scheme names, and a route that mounts an identity guard must be one the spec marks as needing a credential. It needs no database, so it runs in the commit gate and under Stryker, which cannot detect a guard dropped from a route. It also covers a gap in the authorization sweep, which selects routes by their guard. A route that loses its `isAuth` would drop out of that sweep instead of failing it.

## Key elements
- `spec`: the root `openapi.yaml`, parsed with `yaml` (read from `REPO_ROOT`).
- `accessByOperation`: a map from `METHOD /spec/{path}` to an `Access` object. `optional` is true when `security` is `[]` or any alternative is empty (`{}`). `schemes` is the set of scheme names across all alternatives.
- `GUARDS_OF_SCHEME`: maps `cookieAuth` to `requirePermissionViaCookieGuard` or `requireSessionViaCookieGuard`, and `metricsBearer` to `isMetricsScraper`. Any one guard from the list is enough.
- `IDENTITY_SCHEMES`: `bearerAuth` and `apiKeyAuth`. These are checked by an identity guard.
- `operationOf(route)`: converts a mounted route to its spec key. It rewrites `:param` to `{param}` and strips a trailing slash.
- `APP_LEVEL_OPERATIONS`: `GET /`, `/config`, `/livez`, `/readyz` and the security.txt well-known path. The app answers these outside any module router (`src/app.ts`), and all are public in the spec.
- `mounted`: every mounted route paired with its operation key.
- Test 1: every mounted route must match a spec operation, and every spec operation must be mounted. The only unmounted operations allowed are `APP_LEVEL_OPERATIONS`. It also checks that the counts match exactly.
- Test 2 (`it.each` over all routes): `identityGuardIndex(route.guards) >= 0` must equal "needs identity". Needs identity means not optional and naming `bearerAuth` or `apiKeyAuth`. For each scheme in `GUARDS_OF_SCHEME`, the matching guard must be mounted exactly when the scheme is named, the operation is not optional, and no identity guard is needed.

## Relationships
- `tests/support/contract-routes.ts`: supplies `everyMountedRoute()` and the `MountedRoute` type, which provide the method, path and guards of each route.
- `tests/support/paths.ts`: supplies `REPO_ROOT`, used to locate the spec file.
- `tests/support/routes.ts`: supplies `identityGuardIndex`, which tells whether a route's guard list contains an identity guard.

## Notes
- Guard names are derived from the spec's scheme names, not from a separate route list.
- A new app-level route fails the "exact" assertions until it is added to `APP_LEVEL_OPERATIONS`.
- Only `get`, `post`, `put`, `patch` and `delete` operations are read from the spec.
- An operation whose `security` is `[]` or contains an empty alternative must mount none of the guards.
