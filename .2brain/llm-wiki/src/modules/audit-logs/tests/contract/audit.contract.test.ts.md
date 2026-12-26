---
source: src/modules/audit-logs/tests/contract/audit.contract.test.ts
source_sha256: 394d2a65dbb5c004004dc3c23103d5c952a5a9f7509eb0ec15a4701bfe254971
context_sha256: 2d24f479fe44b3ca7e3e807a1248fe2458072c1c028372004bcc3ab1760315cb
generated_at: 2026-12-25T00:21:05.049424+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/contract/audit.contract.test.ts

## Purpose
Contract tests for the two routes the audit-logs module owns: `GET /audit` (admin-facing, guarded by `read:AuditLog`) and `GET /account/consultations` (a person's own list of staff reads of their record). It exercises the real HTTP routes against a test database and seeds data through `auditLogRepository`.

## Key elements
- `setupTestDb()` — sets up the test database for the suite.
- `authenticateInRole(role)` — local helper. It creates a verified user in a preset role with `createUser`, then logs in through the real login route via `loginBearer`. It exists because `authenticateAs` only spells `owner`/`user`. It returns `{ user, bearer }`.
- `describe('GET /audit')` — cases, all as an `admin`:
  - Filtering by `actor` and `target`.
  - `subject` matched case-insensitively. Both the page and `meta.totalItems` must find the row.
  - `action` compared as written: uppercase returns 0 items and a total of 0.
  - `credential` filter by an API key's public name (`sk_a1b2c3d4`).
  - `until` returns only the older row.
  - 422 for these inputs:
    - a whole API key in `credential`
    - repeated `credential`, `since` or `until`
    - non-timestamp or date-only `since`/`until`
    - an `outcome` outside success/failure
- `seedConsultation(subject)` — helper that creates an `admin.user.viewed` audit row about `subject`, as a staff read of that person's record.
- `describe('GET /account/consultations')` — cases:
  - A customer sees exactly the keys `purpose`, `targetId`, `targetType` and `timestamp`, plus a positive `windowDays`.
  - The response never contains the staff user id, credential id, IP or user agent.
  - `pageSize=0` returns 422.
  - An API key holding `read:AuditLog` gets 401, because the list belongs to a person and not a machine.
  - The visible file ends partway through this last case.

## Relationships
- `src/modules/audit-logs/repository.ts` — the file imports `auditLogRepository` and calls its `create` method to seed rows directly, bypassing the API.
- `src/modules/users/tests/factories.ts` — `createUser` builds users with a given role.
- `tests/support/http.ts` — provides `api`, `authenticateAs` and `loginBearer`.
- `tests/support/credentials.ts` — `credentialHolding` and `personalTokenHolding` mint API-key and personal-token callers. `credentialHolding` is used for the API-key case.
- `tests/support/setup-test-db.ts` — `setupTestDb`.
- `tests/support/contract.ts` — imported for its side effects (`import '@tests/contract'`).
- `tests/support/api.ts` — a graph neighbor, but no direct use is visible in this file.

## Notes
- Timestamps in time-bound tests are computed relative to `Date.now()`, never as fixed dates. A TTL index drops rows older than the retention window.
- The `subject` test asserts that the uppercased id differs from the original. This keeps the case-insensitivity check meaningful.
- Repeated scalar query params are rejected with 422 rather than silently picking one value.
