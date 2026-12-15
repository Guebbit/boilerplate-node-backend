---
source: src/modules/api-keys/tests/contract/api-keys.contract.test.ts
generated_at: 2026-12-14T11:47:07.638044+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/contract/api-keys.contract.test.ts

## Purpose
Contract tests for the `/api-keys` admin surface (list, read, mint, revoke) checked against the bundled `openapi.yaml`. Every route requires a human session (`bearerAuth`). Credentials minted here are exercised against other routes in `tests/cross-cutting/`, not in this file.

## Key elements
- `setupTestDb()` and `afterEach(() => jest.useRealTimers())`: set up the test database and restore real timers after each test.
- `beforeEach`: seeds the deployment's tenant (`DEPLOYMENT_TENANT_SLUG`, named 'Contract test site') through the access module. A real login resolves `context.caller.tenantId` only once that tenant exists.
- `ahead(days)`: returns an ISO expiry the given number of days from now. A negative value gives a past date.
- `IN_A_WEEK()`: returns a valid expiry one week out, inside the one-year ceiling.
- `mintOne(bearer)`: mints a credential and returns its id.
- `describe('GET /api-keys')`:
  - Lists never include a `secret`.
  - Each item has `status: 'active'` and `actions: { revoke: true }`.
  - The response carries `maxExpiresAt`, more than 364 days out.
  - A comma-separated `sort` such as `-lastUsedAt,expiresAt` returns 200. `sort=name`, a field outside the enum, returns 422.
- `describe('GET /api-keys/:id')`:
  - Returns the credential with its status and no secret.
  - `actions.revoke` is true while the key is live and false after revocation.
  - Unknown and malformed ids both return 404.
- `describe('POST /api-keys')`:
  - Returns 201 with a one-time `sk_`-prefixed secret and the requested permissions.
  - The response has `Cache-Control: no-store`.
  - A key minted with `read:User` can call `GET /users`.
  - Returns 422 `VALIDATION_ERROR` on `permissions` for a permission the caller lacks. The test uses `read:ObservabilitySnapshot`, a platform-scope permission that admin lacks.
  - Returns 422 for an empty permissions list and for a missing expiry.
  - Returns 422 on `expiresAt` for a past date or one more than a year ahead (367 days). An expiry 360 days out returns 201.
  - Returns 401 `REAUTH_REQUIRED` when the session is older than `reauthWindowSeconds('critical')`. The test uses frozen and advanced time.
- `describe('DELETE /api-keys/:id')`: returns 204 on revoke and 404 for an id outside the admin's reach.

## Relationships
- `tests/support/*`:
  - `contract` is imported for its side effects, via `@tests/contract`.
  - `setup-test-db` provides `setupTestDb`.
  - `http` provides `api()` and `authenticateAsRole('admin')`, which gives a `bearer` header value.
  - `clock` provides `freezeDate` and `advanceDate`.
  - `api` is a listed neighbor but is not imported directly here.
- `src/modules/access/index.ts`: provides `accessService` and `DEPLOYMENT_TENANT_SLUG`. The `beforeEach` calls `accessService.ensureTenant` to seed the tenant that logins need.
- `src/modules/access/services/index.ts`: a listed neighbor of the access module. This file does not import it directly.
- `src/kernel/config.ts`: `reauthWindowSeconds` supplies the stale-session threshold for the `REAUTH_REQUIRED` test.

## Notes
- All tests authenticate as `admin`. Admin is unrestricted in tenant scope, not platform scope, which is why the platform-permission test is rejected.
- The `beforeEach` tenant setup mirrors the `webhooks` contract suite. The code comment points to that file for the fuller explanation.
- The expiry boundary tests assume a one-year maximum.
