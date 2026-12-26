---
source: src/modules/notes/tests/unit/routes.test.ts
source_sha256: c402a0daafbda5bb116e51d4f0d39ec78c686f95d4cc772e2787ad0f9e9760d6
context_sha256: e016e02c1fa204d3bbfa63631f0bcbe63149d655ad0a564f8059ea0ebfc5843e
generated_at: 2026-12-25T00:25:59.667160+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/routes.test.ts

## Purpose
Unit tests that pin down the note router's route table. Everything below `router.use(getAuth, isAuthOrCredential)` is signed-in purely by its position. Nothing looks wrong if a route is declared in the wrong half. So the assertions are positional: they check which routes exist, their order, and which guards sit in front of each one.

## Key elements
- **Module mocks**: `jest.mock` replaces the `cache`, `rate-limit` and `upload` middlewares under `@infrastructure/http/middlewares/`. The replacements are `cacheMock()`, `securityMock()` and `storageMock()` from `@tests/routes`, loaded through `jest.requireActual`.
- **`note routes: what is mounted`**: asserts the exact list and order of 11 endpoints, starting with `GET /:id`, `POST /search` and `GET /`, and ending with `DELETE /:id` and `PUT /:id/cover`.
- **`note routes: the positional guard`**:
  - `GET /:id` has `getAuth` but no identity guard (`identityGuardIndex` is -1) and no `requirePermissionGuard`. The caller is resolved but not required.
  - Each of the other 10 routes, checked with `it.each`, must have `getAuth`, `isAuthOrCredential`, an identity guard and `requirePermissionGuard`.
  - `GET /:id` must stay first, so the gate cannot be moved above it.
  - `POST /search` must be declared before `PUT /:id`, so "search" is never read as an id.
- **`note routes: what runs before the write`**:
  - `POST /` must have `note-create` in its chain before the final handler (the controller), so a refused request costs no write.
  - `PUT /:id/cover` must have `upload.image` in its chain before the final handler.

## Relationships
- Imports `router` from `src/modules/notes/routes.ts` and inspects it without making HTTP requests.
- Uses `chainOf`, `routeSignatures`, `guardsOn` and `identityGuardIndex` from `tests/support/routes.ts` (aliased `@tests/routes`) to read the router's signatures and handler chains. The same file supplies the three middleware mock factories.

## Notes
- The mocks are declared before the `router` import, so the router loads with the mocked middlewares.
- The tests treat the last handler in a chain as the controller, whatever its name.
- Route signatures use the form `"METHOD /path"`.
