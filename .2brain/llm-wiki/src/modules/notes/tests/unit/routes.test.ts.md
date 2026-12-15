---
source: src/modules/notes/tests/unit/routes.test.ts
source_sha256: a627d6997026ef416be75405d9af595c56a1970a0675bf3ac9f1e8df09653c80
context_sha256: e016e02c1fa204d3bbfa63631f0bcbe63149d655ad0a564f8059ea0ebfc5843e
generated_at: 2026-12-14T12:07:22.986459+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/routes.test.ts

## Purpose
Unit tests that pin the structure of the notes router: which endpoints are mounted, in what order, which are open versus guarded, and which handlers run before the controller. Whether a route is signed-in depends only on whether it sits below `router.use(getAuth, isAuth)`. A route typed in the wrong half of the file would look fine either way, so the assertions are positional.

## Key elements
- **Middleware mocks**: `jest.mock` replaces the `cache`, `rate-limit` and `upload` middleware modules. Each mock calls a factory from `@tests/routes` (`cacheMock`, `securityMock`, `storageMock`) through `jest.requireActual`.
- **`note routes: what is mounted`**: asserts that `routeSignatures(router)` equals this exact ordered list:
  - `GET /:id`
  - `POST /search`
  - `GET /`
  - `POST /`
  - `PUT /:id`
  - `PATCH /:id`
  - `POST /:id/publish`
  - `POST /:id/archive`
  - `POST /:id/unarchive`
  - `DELETE /:id`
  - `PUT /:id/cover`
- **`note routes: the positional guard`**:
  - `GET /:id` has `getAuth` but no identity guard (`identityGuardIndex` is `-1`) and no `requirePermissionGuard`. The caller is resolved but not required.
  - Every other route (a parametrized `it.each`) has `getAuth`, an identity guard (index `>= 0`) and `requirePermissionGuard`.
  - `GET /:id` must be the first signature, so the gate cannot be moved above it.
  - `POST /search` must be declared before `PUT /:id`, so "search" is never read as an id.
- **`note routes: what runs before the write`**:
  - `POST /` chain contains `note-create` before the final handler (the controller), so a refused request costs no write.
  - `PUT /:id/cover` chain contains `upload.image` before the final handler.

## Relationships
- Imports `router` from `src/modules/notes/routes.ts`, the unit under test.
- Imports `chainOf`, `routeSignatures`, `guardsOn` and `identityGuardIndex` from `tests/support/routes.ts`, aliased as `@tests/routes`. These helpers inspect the router's routes, guards and handler chains. The file also takes its mock factories from there.

## Notes
- The mocks are declared before `router` is imported, so the router loads with the mocked middleware.
- Because the handler chains are inspected by name, the string labels `note-create` and `upload.image` come from the mock factories or middleware naming. The tests assume the controller is the last handler in each chain.
