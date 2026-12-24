---
source: src/modules/notes/tests/unit/routes.test.ts
source_sha256: c402a0daafbda5bb116e51d4f0d39ec78c686f95d4cc772e2787ad0f9e9760d6
context_sha256: e016e02c1fa204d3bbfa63631f0bcbe63149d655ad0a564f8059ea0ebfc5843e
generated_at: 2026-12-24T04:29:28.079709+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/routes.test.ts

## Purpose
Unit tests that pin down the note route table in `src/modules/notes/routes.ts`. Everything below `router.use(getAuth, isAuthOrCredential)` is protected purely by its position in the file. A route typed into the wrong half would look fine either way, so the assertions check position and guard order directly.

## Key elements
- **Mocks**: `jest.mock` replaces the `cache`, `rate-limit` and `upload` middleware modules. The replacements are `cacheMock()`, `securityMock()` and `storageMock()` from `@tests/routes`. The router is imported only after the mocks are in place.
- **"what is mounted"**: checks that `routeSignatures(router)` equals the exact ordered list of 11 endpoints:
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
- **"the positional guard"**:
  - `GET /:id` has `getAuth`, has no identity guard (`identityGuardIndex` is -1) and has no `requirePermissionGuard`. The caller is resolved but not required.
  - The other 10 routes (via `it.each`) have `getAuth`, `isAuthOrCredential`, an identity guard and `requirePermissionGuard`.
  - `GET /:id` must stay first, so the gate can't be moved above it.
  - `POST /search` must be declared before `PUT /:id`, so "search" is never read as an id.
- **"what runs before the write"**:
  - In `chainOf(router, 'POST /')`, `note-create` must appear before the final handler, which is the controller. A refused request therefore costs no write.
  - In `PUT /:id/cover`, `upload.image` must appear before the final handler.

## Relationships
- `src/modules/notes/routes.ts`: provides the `router` under test. The tests only read its mounted routes and handler chains and never send requests.
- `tests/support/routes.ts` (imported as `@tests/routes`): supplies the helpers `chainOf`, `routeSignatures`, `guardsOn` and `identityGuardIndex`. It also supplies the three middleware mock factories.

## Notes
- The mocks are loaded with `jest.requireActual` inside the factories. This keeps the factory lookup lazy, because `jest.mock` calls are hoisted.
- The "controller is last" checks assume the controller is the final handler in the chain, whatever its name. They only assert that the named middleware comes before it.
