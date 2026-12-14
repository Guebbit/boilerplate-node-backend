---
source: tests/cross-cutting/identity-guards-follow-the-spec.test.ts
source_sha256: 5e5f5111866168dfe2ba5c7099a2147507479488b97adca239b81645a8f4251d
context_sha256: 4c96cd2a2017319998852ecf162f5141adc1189f419cfde285870f84c2b62cd1
generated_at: 2026-12-14T08:29:22.823788+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/identity-guards-follow-the-spec.test.ts

## Purpose
A database-free cross-check that the route table and the bundled OpenAPI spec agree on which operations require a caller. A route the spec says needs a credential must mount the matching guard, and a route that mounts an identity guard must be documented as needing one. This keeps a route that loses its `isAuth` from silently dropping out of the authorization sweep. Because it needs no database, it runs in the commit gate and under Stryker, which cannot detect a guard removed from a route.

## Key elements
- `spec` / `accessByOperation`: the parsed root `openapi.yaml`, reduced to a map of `METHOD /spec/{path}` → `Access` (`optional` flag plus the set of scheme names across alternatives). `security: []` or an empty alternative `{}` makes the operation optional or public.
- `GUARDS_OF_SCHEME`: maps `cookieAuth` to the accepted guards `requirePermissionViaCookieGuard` and `requireSessionViaCookieGuard` (any one will do).
- `IDENTITY_SCHEMES`: `bearerAuth` and `apiKeyAuth`, both checked by an identity guard.
- `operationOf(route)`: converts a mounted route to the spec's key spelling (`:id` becomes `{id}`, trailing slash removed).
- `APP_LEVEL_OPERATIONS`: public operations the app answers itself in `src/app.ts` (`/`, `/config`, `/livez`, `/readyz`, `/.well-known/security.txt`) that the route table cannot see.
- `mounted`: every mounted route paired with its operation key.
- Test 1: every mounted route must map to a spec operation. The only spec operations left unmounted must be exactly `APP_LEVEL_OPERATIONS`, and the counts must match exactly.
- Test 2 (`it.each` per route): an identity guard must be mounted if and only if the operation is non-optional and names an identity scheme. A cookie guard must be mounted if and only if the operation is non-optional, names `cookieAuth`, and does not need identity.

## Relationships
- `tests/support/contract-routes.ts`: provides `everyMountedRoute()` and the `MountedRoute` type, the source of the route table.
- `tests/support/paths.ts`: provides `REPO_ROOT`, used to locate the spec file.
- `tests/support/routes.ts`: provides `identityGuardIndex`, which is called on each route's guard list to detect whether an identity guard is mounted.

## Notes
- The scheme-to-guard link comes from the spec's own scheme names, not a second hand-kept list of routes.
- Adding an app-level route fails the first test until it is added to `APP_LEVEL_OPERATIONS`.
- The file's header comment points to a `contract-testing` doc (`#patterns` section) for background.
