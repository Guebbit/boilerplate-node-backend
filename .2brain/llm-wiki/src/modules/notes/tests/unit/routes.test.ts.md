---
source: src/modules/notes/tests/unit/routes.test.ts
source_sha256: a627d6997026ef416be75405d9af595c56a1970a0675bf3ac9f1e8df09653c80
context_sha256: e016e02c1fa204d3bbfa63631f0bcbe63149d655ad0a564f8059ea0ebfc5843e
generated_at: 2026-12-14T08:19:20.337074+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/routes.test.ts

## Purpose
Unit test that pins the note router's route table. Everything below `router.use(getAuth, isAuth)` in `src/modules/notes/routes.ts` is signed-in purely by position, and a route typed in the wrong half looks fine either way. So the assertions are positional: they check which endpoints exist, their order, and which guards sit on each.

## Key elements
- **Middleware mocks**: `jest.mock` replaces the `cache`, `rate-limit` and `upload` middleware modules with `cacheMock()`, `securityMock()` and `storageMock()` from `@tests/routes`. Each factory loads the helper with `jest.requireActual`. The mocks are declared before `router` is imported.
- **`what is mounted`**: checks that `routeSignatures(router)` equals exactly these 11 signatures, in order:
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
- **`the positional guard`**:
  - `GET /:id` has `getAuth`, no identity guard (`identityGuardIndex` is -1) and no `requirePermissionGuard`. The caller is resolved but never required.
  - The other 10 routes, run through `it.each`, must have `getAuth`, an identity guard (index >= 0) and `requirePermissionGuard`.
  - `GET /:id` must be the first route, so the gate cannot be moved above it.
  - `POST /search` must be declared before `PUT /:id`, so "search" is never read as an id.
- **`what runs before the write`**: uses `chainOf` to check handler order.
  - `POST /` must contain `note-create`, and it must come before the last handler (the controller).
  - `PUT /:id/cover` must contain `upload.image`, and it must come before the last handler (the controller).

## Relationships
- Imports `router` from `src/modules/notes/routes.ts`, the unit under test. It inspects the router's structure and does not issue requests.
- Uses `chainOf`, `routeSignatures`, `guardsOn`, `identityGuardIndex`, `cacheMock`, `securityMock` and `storageMock` from `tests/support/routes.ts` (imported as `@tests/routes`). That file's inspection helpers read the router, and its mocks stand in for the cache, rate-limit and upload middleware.

## Notes
- Adding, removing or reordering a note route means updating the expected signature list here.
- The `note-create` and `upload.image` names in the chain checks come from the mocked middleware (the support file's mocks); this file only asserts their position.
