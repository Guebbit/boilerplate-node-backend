---
source: src/modules/audit-logs/tests/contract/audit.contract.test.ts
source_sha256: 9cb5101367bbf78bdd43bcf2f7bfca08376db5d28c15ab62952e32e548fb4a73
context_sha256: 2d24f479fe44b3ca7e3e807a1248fe2458072c1c028372004bcc3ab1760315cb
generated_at: 2026-12-14T11:51:09.214755+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/contract/audit.contract.test.ts

## Purpose
Contract tests for the two routes the audit-logs module owns: `GET /audit` (staff-facing audit log query) and `GET /account/consultations` (a customer-facing view of who consulted their data). It exercises the real HTTP API against a test database and checks response shapes, filter semantics, and validation (422) behavior.

## Key elements
- `authenticateInRole(role)`: local helper. It creates a verified user in the given preset role with `createUser`, then logs in through the real login route via `loginBearer`. It exists because `authenticateAs` only spells `owner`/`user`.
- `describe('GET /audit')`: seeds rows with `auditLogRepository.create` and covers:
  - Filtering by actor and target, with `actorRoleName` returned.
  - `subject` matched case-insensitively, checking that both the page and `meta.totalItems` find the row.
  - `action` compared exactly as written (uppercase gives 0 items and 0 total).
  - `credential` filter by the API key's public name (`sk_a1b2c3d4`).
  - `until` returns only the older row.
  - 422 cases:
    - a full API key passed as `credential`;
    - repeated `credential`, `since` or `until`;
    - `since` or `until` that is not a timestamp or is date-only;
    - `outcome` outside success/failure.
- `describe('GET /account/consultations')`:
  - A customer sees only `purpose`, `targetId`, `targetType` and `timestamp` per item, plus a positive `windowDays`.
  - The response must not contain the staff user id, credential id, IP or user agent.
  - `pageSize=0` returns 422.
  - An API key holding `read:AuditLog` gets 401, because the list belongs to a person, not a machine.

## Relationships
- `@modules/audit-logs/repository` (`auditLogRepository`): used directly to insert audit rows as test fixtures.
- `@modules/users/tests/factories` (`createUser`): creates users for the logins.
- `@tests/http` (`api`, `authenticateAs`, `loginBearer`): HTTP client and login helpers.
- `@tests/credentials` (`credentialHolding`): produces an API-key secret with given permissions for the 401 test.
- `@tests/setup-test-db` (`setupTestDb`): sets up the test database, called at module load.
- `@tests/contract`: imported for side effects only, which enable the contract-test setup.

## Notes
- Timestamps in the `until` test are computed relative to now, not fixed dates, because the TTL index drops rows older than the retention period.
- The case-insensitivity test asserts that the uppercased id differs from the original, since a letterless id would prove nothing.
- Repeated scalar query params are rejected with 422 rather than silently picking one value.
