---
source: tests/cross-cutting/identity-guards-follow-the-spec.test.ts
source_sha256: 64aa0e5a65c127ea988fbbdd5edfeafcf4159322ed0e83cc24abb1767fb4a0d2
context_sha256: 4c96cd2a2017319998852ecf162f5141adc1189f419cfde285870f84c2b62cd1
generated_at: 2026-12-24T04:31:48.712328+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/identity-guards-follow-the-spec.test.ts

## Purpose
A cross-cutting test that enforces "deny by default" in both directions between the OpenAPI contract and the mounted route table. A route whose spec `security` requires a credential must mount the matching guard, and a route that mounts an identity guard must be documented in the spec as needing a credential. It reads only the route table and the bundled `openapi.yaml`, with no database. That lets it run in the commit gate and under Stryker, which has no mutator that removes a guard argument.

## Key elements
- `Requirement` / `SpecDocument` / `Access`: minimal types for the slice of the spec read. `Access` holds `optional` (a no-credential request is accepted) and `schemes` (every scheme named by any alternative).
- `GUARDS_OF_SCHEME`: maps `cookieAuth` to its accepted guards, `requirePermissionViaCookieGuard` and `requireSessionViaCookieGuard`. Any one is enough.
- `IDENTITY_SCHEMES`: `bearerAuth`, `apiKeyAuth` and `personalTokenAuth`. These are checked by an identity guard.
- `spec`: `openapi.yaml` at `REPO_ROOT`, parsed with `yaml`.
- `accessByOperation`: a map from `METHOD /spec/{path}` to `Access`, built for get/post/put/patch/delete. An operation is `optional` if `security` is missing or `[]`, or if any alternative is empty (`{}`).
- `operationOf(route)`: converts an Express-style route (`:id`) to the spec's `{id}` form and strips a trailing slash.
- `APP_LEVEL_OPERATIONS`: the public operations answered in `src/app.ts` outside any module router (`GET /`, `/config`, `/livez`, `/readyz`, `/.well-known/security.txt`).
- `mounted`: every mounted route paired with its operation key.
- Test 1: every mounted route must exist in the spec. The only spec operations without a mounted route must be exactly `APP_LEVEL_OPERATIONS`. The counts must match exactly (`mounted.length + APP_LEVEL_OPERATIONS.length === accessByOperation.size`).
- Test 2 (`it.each` over routes): a route has an identity guard (`identityGuardIndex(route.guards) >= 0`) if and only if the spec needs identity. Each cookie guard set is mounted if and only if the spec names `cookieAuth`, the operation is not optional, and no identity scheme applies.

## Relationships
- `tests/support/contract-routes.ts`: supplies `everyMountedRoute()` and the `MountedRoute` type, which provide each route's method, path and guards.
- `tests/support/paths.ts`: supplies `REPO_ROOT`, which the file uses to locate the spec.
- `tests/support/routes.ts`: supplies `identityGuardIndex`, which says whether a route's guard list contains an identity guard.

## Notes
- The scheme-to-guard mapping comes from the spec's own scheme names, not a second list of routes.
- A route that loses its `isAuth` would otherwise just drop out of the authorization sweep's list. This test makes it fail.
- Adding a route at the app level fails the first test until it is added to `APP_LEVEL_OPERATIONS`.
- Operations with `security: []`, or with an empty alternative that makes the credential optional, must mount no identity or cookie guard.
