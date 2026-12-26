---
source: src/modules/api-keys/tests/contract/api-keys.contract.test.ts
source_sha256: 2bff7d1ae64e783940d8996d8ca3709021b40d3fe6f90df5e18e2dbefc10746a
context_sha256: 4f04f06a889b9ae1ca69336917607a8e0772696c278e66179434f352dbc0cebb
generated_at: 2026-12-25T00:17:35.307275+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/contract/api-keys.contract.test.ts

## Purpose
Contract tests for the `/api-keys` admin surface (list, read, mint, revoke) checked against the bundled `openapi.yaml`. Every route requires a human session (`bearerAuth`). The credentials this module mints are exercised against other routes in `tests/cross-cutting/`, not in this file.

## Key elements
- `setupTestDb()` / `afterEach(jest.useRealTimers)`: DB lifecycle and clock cleanup for every test.
- `beforeEach`: ensures the deployment tenant exists via the access service. A real login resolves `context.caller.tenantId` only once the deployment tenant exists.
- `ahead(days)` and `IN_A_WEEK()`: helpers that build ISO expiry timestamps. `IN_A_WEEK` gives a valid expiry well inside the one-year ceiling.
- `mintOne(bearer)`: mints one credential through `POST /api-keys` and returns its id.
- `describe('GET /api-keys')`: covers these behaviors:
  - Listings never include `secret`.
  - Each item has `status: 'active'` and `actions: { revoke: true }`.
  - The response carries `maxExpiresAt`, more than 364 days out.
  - Each item names its `owner` (`{ id, username }`). A key created directly through the repository with no owner has no `owner` field.
  - The comma-separated `sort` (for example `-lastUsedAt,expiresAt`) returns 200. A field outside the enum, such as `name`, returns 422.
- `describe('GET /api-keys/:id')`: covers these behaviors:
  - Reads a key back with its status and no secret.
  - `actions.revoke` goes from `true` to `false` after the key is revoked.
  - An unknown id and a malformed id both return 404.
- `describe('POST /api-keys')`: covers these behaviors:
  - Returns 201 with a one-time `secret` that starts with `sk_` and echoes `permissions`.
  - A minted `read:User` key can call `GET /users` with 200.
  - The response has `Cache-Control: no-store`.
  - Returns 422 `VALIDATION_ERROR` for a permission the caller lacks (`read:ObservabilitySnapshot`, a platform-scope permission, with `details.field: 'permissions'`).
  - Returns 422 for an empty permissions list, a missing expiry, or a past expiry (`details.field: 'expiresAt'`).
  - Returns 401 `REAUTH_REQUIRED` when the session is older than `reauthWindowSeconds('critical')`.
  - Also tests the expiry ceiling of one year ahead. The visible excerpt ends mid-test, so later cases are not described here.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()` (HTTP client) and `authenticateAsRole('admin')`, which returns `{ bearer, user }`.
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects, which supply the contract validation against the OpenAPI spec.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`.
- `@tests/clock` (`tests/support/clock.ts`): provides `freezeDate` and `advanceDate`, used in the re-authentication test.
- `@modules/access` (`src/modules/access/index.ts`): provides `DEPLOYMENT_TENANT_SLUG`, used to ensure the deployment tenant exists.
- `@kernel/access/tenant`: `DEPLOYMENT_TENANT_ID`, used to seed a key directly.
- `@kernel/config`: `reauthWindowSeconds`, which sets how far to advance the clock.
- `@modules/api-keys/repository`: used to seed an owner-less key directly.
- `@modules/api-keys/credentials`: `mintApiKey()` supplies `publicPrefix` and `hash` for that seeded key.

## Notes
- The tests are admin-only. The over-reach test relies on admin being unrestricted in tenant scope but not platform scope.
- Test names say "contract", but several assert behavior too, such as the minted key actually authorizing `GET /users`.
- The `webhooks` contract suite needs the same tenant setup, for the same reason.
