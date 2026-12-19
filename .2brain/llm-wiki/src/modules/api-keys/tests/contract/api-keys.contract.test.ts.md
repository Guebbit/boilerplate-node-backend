---
source: src/modules/api-keys/tests/contract/api-keys.contract.test.ts
source_sha256: f299afeb06bcb9d33adf496a9d9adeac5f48d6f5f88f6f6e06dc8afd61cdd4c7
context_sha256: 02dfc9e4e2683acf59fb29cdbdc26ab75609d6a2560d62fb791b2b24a0313528
generated_at: 2026-12-19T06:20:50.599711+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/contract/api-keys.contract.test.ts

## Purpose
Contract tests for the `/api-keys` admin surface (list, read, mint, revoke) checked against the bundled `openapi.yaml`. Every route needs a human session (`bearerAuth`). Credentials minted here are exercised against other routes in `tests/cross-cutting/`, with one exception: a single test mints a `read:User` key and uses it on `GET /users`.

## Key elements
- **`setupTestDb()`**: sets up the test database for the suite.
- **`afterEach(jest.useRealTimers)`**: undoes any frozen clock.
- **`beforeEach`**: calls `accessService.ensureTenant(DEPLOYMENT_TENANT_SLUG, ...)`. A real login only resolves `context.caller.tenantId` once the deployment tenant exists.
- **`ahead(days)`**: returns an ISO expiry the given number of days from now (negative values give a past date).
- **`IN_A_WEEK()`**: returns a valid expiry one week out.
- **`mintOne(bearer)`**: mints a `read:WebhookSubscription` key and returns its id.
- **`describe('GET /api-keys')`**:
  - Lists credentials without a `secret`.
  - Each item has `status: 'active'` and `actions: { revoke: true }`.
  - `maxExpiresAt` is more than 364 days out.
  - A comma-separated sort (`-lastUsedAt,expiresAt`) returns 200. `sort=name` returns 422.
- **`describe('GET /api-keys/:id')`**:
  - Returns the credential without a `secret`.
  - `actions.revoke` goes from `true` to `false` after revocation.
  - Unknown and malformed ids both return 404.
- **`describe('POST /api-keys')`**:
  - Returns 201 with a one-time `sk_`-prefixed secret and the requested permissions.
  - Sends `Cache-Control: no-store`.
  - A minted `read:User` key can `GET /users`.
  - Returns 422 `VALIDATION_ERROR` for a permission the caller lacks. The test uses a platform-scope permission, `read:ObservabilitySnapshot`.
  - Returns 422 for an empty permissions list.
  - Returns 422 for a missing expiry.
  - Returns 422 on the `expiresAt` field for a past expiry.
  - Returns 422 for an expiry 367 days out. 360 days out returns 201.
  - Returns 401 `REAUTH_REQUIRED` once the session is older than the critical reauth window.
- **`describe('DELETE /api-keys/:id')`**: returns 204 on revoke and 404 for an unreachable id.

## Relationships
- `tests/support/contract.ts`: imported for its side effects (`@tests/contract`). It presumably wires up the OpenAPI contract checks.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/http.ts`: provides `api()` (the request client) and `authenticateAsRole('admin')` (returns a `bearer` header value).
- `tests/support/clock.ts`: provides `freezeDate` and `advanceDate`. Used only in the reauth test.
- `src/modules/access/index.ts`: supplies `accessService` and `DEPLOYMENT_TENANT_SLUG`. The `beforeEach` uses them to ensure the deployment tenant exists.
- `src/modules/access/services/index.ts`: listed as a neighbor, but this file doesn't import it directly.
- `src/kernel/config.ts`: supplies `reauthWindowSeconds('critical')`, which sets how far the clock advances in the reauth test.
- `tests/support/api.ts`: listed as a neighbor, but this file doesn't import it directly.

## Notes
- All tests authenticate as `admin`. Admin is unrestricted in tenant scope but not platform scope, which the over-reaching permission test relies on.
- The `webhooks` contract suite needs the same tenant setup. The in-file comment refers to it for a fuller explanation.
- The unknown-id and malformed-id cases are asserted to behave identically (both 404).
