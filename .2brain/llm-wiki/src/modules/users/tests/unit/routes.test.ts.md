---
source: src/modules/users/tests/unit/routes.test.ts
source_sha256: 22f7160599bf13e240009ed15267e42369045a6cd74634e69b96768612511533
context_sha256: 467c63ba44b6662bc7c0541fccc9387611cffd487d663c99aaac4b0688e369b0
generated_at: 2026-12-14T12:32:06.205900+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/routes.test.ts

## Purpose
Unit tests for the user-administration router. They check the route table and guard chains without running any handlers. They assert which endpoints are mounted, that each one has an identity guard followed by a permission guard, and that caching and upload middleware are wired correctly. The header comment explains why the checks run per endpoint. A route added later inherits the identity guard but not a permission rule, so without a per-endpoint check the directory could be readable by any logged-in customer.

## Key elements
- **`ALL`**: the 11 documented endpoints in mount order: `POST /search`, `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/activate`, `POST /:id/deactivate`, `POST /:id/restore`, `DELETE /:id/hard`.
- **"what is mounted"**:
  - The router's signatures must equal `ALL` exactly, in order.
  - `/search` must be declared before `/:id`, so it can be reached.
- **"authorization"**:
  - For each endpoint in `ALL`, the guards must include `getAuth`, an identity guard and `requirePermissionGuard`.
  - They must appear in that order: `getAuth` before the identity guard, and the identity guard before `requirePermissionGuard`.
  - A separate test asserts that no endpoint lacks `requirePermissionGuard`, so there are no public routes.
- **"caching and uploads"**:
  - `GET /` and `GET /:id` use `privateNoCache` and no `setCache*` entry, so nothing goes in the shared Redis cache.
  - `POST /search` uses `noStore` and no `setCache*` entry.
  - `POST /`, `PUT /:id` and `PATCH /:id` include `upload.image`, `validateUploadedImages` and `quarantineUploadedImages`.
  - `DELETE /:id/hard` includes `routeFlag(hardDelete)`, and `DELETE /:id` does not.

## Relationships
- **`src/modules/users/routes.ts`**: the module under test. The test imports its `router` and inspects it.
- **`tests/support/routes.ts`** (imported as `@tests/routes`):
  - Supplies the inspection helpers `routeTable`, `routeSignatures`, `guardsOn`, `identityGuardIndex` and `chainOf`.
  - Supplies the mock factories `cacheMock`, `routeFlagMock` and `storageMock`. These stand in for the `cache`, `route-flag` and `upload` middlewares under `@infrastructure/http/middlewares/`.

## Notes
- The `jest.mock` calls come before the `router` import. Each factory uses `jest.requireActual` to load `@tests/routes`.
- The identity guard is `isAuthOrCredential`, because the directory is a tenant surface that an API key may sync against. The test finds it through `identityGuardIndex` instead of naming it.
- The header comment says the `User` permission rule differs by mount, because `manager` and `support` do not hold the same one. The test only checks that `requirePermissionGuard` is present, not which rule it enforces.
- The cache assertions cite RFC 9111 §3.5 for the admin-only responses. `privateNoCache` lets the browser keep its own copy and revalidate it, while Redis caching is forbidden.
