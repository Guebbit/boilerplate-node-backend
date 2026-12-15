---
source: src/modules/users/tests/unit/role-routes.test.ts
source_sha256: 58f0259fe93bb4f65b3f07d54860701c6b996a3af20f3f7e6c9511252ddff4d6
context_sha256: ac192cce63575ad6c6590fd248f84d89f2ea76bbc57c1c7f5a0cd235fcf7038e
generated_at: 2026-12-14T12:31:52.755641+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/role-routes.test.ts

## Purpose
Unit test for the role door's route table. The `assign:Role` permission is `credential: false`, so these routes must be reachable by a session only. The test checks which endpoints are mounted and which guards run on each, and in what order.

## Key elements
- **`ALL`**: the expected endpoint signatures in mount order: `POST /:id/assign-role` and `POST /:id/revoke-role`.
- **`mounts exactly the two doors`**: asserts `routeSignatures(router)` equals `ALL`, so any added, removed or reordered route fails the test.
- **Per-route guard test** (`it.each(ALL)`): for each signature, it gets the guard names from `guardsOn(router, signature)` and asserts:
  - `isAuthOrCredential` is absent.
  - `getAuth` is present and comes before `isAuth`.
  - `isAuth` comes before `requirePermissionGuard`.
- **Module mocks**: `jest.mock` replaces the `cache`, `route-flag` and `upload` middleware modules under `@infrastructure/http/middlewares/`. The replacements are `cacheMock()`, `routeFlagMock()` and `storageMock()` from `@tests/routes`, loaded with `jest.requireActual`.

## Relationships
- **`src/modules/users/role-routes.ts`**: provides the `router` under test. It is imported after the mocks are registered.
- **`tests/support/routes.ts`** (imported as `@tests/routes`): provides the helpers `routeSignatures` and `guardsOn` and the three middleware mock factories.

## Notes
- The mocks are declared before the `router` import so the router loads with the stubbed middlewares.
- The guard-order assertions use `indexOf`. The test only checks relative order and that `isAuthOrCredential` is absent, not the full guard list.
- `getAuth` is only checked with `>= 0` and `< indexOf('isAuth')`. If `isAuth` were missing, `indexOf` would return -1 and the `getAuth` ordering check would fail.
