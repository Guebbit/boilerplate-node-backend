---
source: tests/cross-cutting/identity-guards-follow-the-spec.test.ts
generated_at: 2026-12-14T12:56:41.077977+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/identity-guards-follow-the-spec.test.ts

## Purpose
A commit-gate test that checks the route table and the bundled OpenAPI spec agree in both directions on which routes need a caller. A route whose spec `security` names a credential scheme must mount the guard for that scheme. A route that mounts an identity guard must be one the spec marks as needing a credential. It needs no database. It also runs under Stryker, which cannot see a dropped guard argument. Without this test, a route that loses its `isAuth` would just drop out of the authorization sweep's list instead of failing.

## Key elements
- `GUARDS_OF_SCHEME`: maps `cookieAuth` to `requirePermissionViaCookieGuard` or `requireSessionViaCookieGuard`, and `metricsBearer` to `isMetricsScraper`. Any one guard in a list satisfies its scheme.
- `IDENTITY_SCHEMES`: `bearerAuth` and `apiKeyAuth`, which are checked by an identity guard.
- `accessByOperation`: a map built from the root `openapi.yaml`, keyed `METHOD /spec/{path}` (get, post, put, patch and delete only). Each value is `{ optional, schemes }`. `optional` is true when `security` is `[]` or missing, or when any alternative is empty (`{}`). `schemes` holds every scheme named by any alternative.
- `operationOf(route)`: converts a mounted route to the spec's key form. It turns `:param` into `{param}` and strips a trailing slash.
- `APP_LEVEL_OPERATIONS`: `GET /`, `/config`, `/livez`, `/readyz` and the well-known security.txt path. These are answered in `src/app.ts` outside any router, so the route table cannot see them. All are public in the spec.
- `mounted`: every mounted route paired with its operation key.
- Test 1: every mounted route has a spec operation. The only spec operations with no mounted route must be exactly `APP_LEVEL_OPERATIONS`. `mounted.length + APP_LEVEL_OPERATIONS.length` must equal the spec's operation count. This makes the walk exact, and an app-level route added without being listed fails.
- Test 2 (`it.each` per route): the route mounts an identity guard exactly when the spec needs identity (not optional, and it names `bearerAuth` or `apiKeyAuth`). For each scheme in `GUARDS_OF_SCHEME`, the route mounts one of that scheme's guards exactly when the spec names the scheme, the operation is not optional, and no identity guard is needed.

## Relationships
- `tests/support/contract-routes.ts`: provides `everyMountedRoute()` and the `MountedRoute` type (method, path, guards).
- `tests/support/paths.ts`: provides `REPO_ROOT`, used to locate the spec file.
- `tests/support/routes.ts`: provides `identityGuardIndex`, which finds an identity guard in a route's guard list.

## Notes
- Guard expectations come from the spec's own scheme names, not from a second hand-kept list of routes.
- Operations with `security: []`, or with an empty alternative that makes the credential optional, must mount none of the guards.
- The cookie and metrics guard checks apply only when no identity guard is needed. An operation that names both identity and cookie schemes is therefore checked only for the identity guard.
