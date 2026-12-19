---
source: tests/integration/tenant-refusals.test.ts
source_sha256: 0950f9c6f21fb251cec6b99549f678770d5faa8a812fe070ac3bbc492f1cc471
context_sha256: e947b5701800245f7c5fca569f0fd819746b2ecc6087f814592bc97edcd83f94
generated_at: 2026-12-19T06:30:56.115350+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/tenant-refusals.test.ts

## Purpose
Integration test that checks that a refusal caused by a tenant's own rule is written to the audit log with a marker, and that the same row is excluded from the platform operator's incident feed. It runs against the real app and the real audit sink. The module comment says the marker `access` writes and the one `audit-logs` filters on must be spelled the same. If they differ, a stored row would be missing from the incident feed, or one that should be hidden would appear in it.

## Key elements
- `waitForStored(action)`: polls `auditLogRepository.search({ action }, UNSCOPED, AUDIT_SORT)` up to 50 times, 20 ms apart. It returns the stored items as soon as any exist, and throws `no <action> row was ever stored` if none appear. It is needed because the audit write is fire-and-forget, so the request has already been answered when the row is written.
- The single test, "is stored with the marker and stays off the operator's incident feed":
  - Authenticates a moderator (`authenticateAsRole('moderator')`) and an admin (`authenticateAs('admin')`).
  - The moderator sends `PATCH /users/:adminId` with a `website` change.
  - Asserts a 403 with error code `ROLE_MANAGEMENT_REQUIRED`.
  - Asserts exactly one stored `security.forbidden` row whose `metadata` contains `reason: 'role_protected'` and `tenantRule: true`.
  - Asserts `auditLogService.searchIncidents({})` returns no item with action `security.forbidden`.
- `setupTestDb()` is called at module level to set up the test database.

## Relationships
- `tests/support/http.ts` (imported as `@tests/http`): supplies `api`, `authenticateAs` and `authenticateAsRole` for making requests and obtaining bearer tokens and users.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, which prepares the test database.
- `tests/support/api.ts`: a graph neighbor of this test. The file does not import it directly.
- `src/modules/audit-logs/repository.ts`: supplies `auditLogRepository` and `AUDIT_SORT`, used to read stored rows directly.
- `src/modules/audit-logs/service.ts` and `src/modules/audit-logs/index.ts`: the test imports `auditLogService` from the module index and calls `searchIncidents` to check the incident feed.
- `src/infrastructure/persistence/create-repository.ts`: supplies the `UNSCOPED` constant, which lets the repository search run without tenant scoping.

## Notes
- The test depends on timing. Polling gives the row up to about 1 second (50 attempts × 20 ms) to appear.
- The stored-row assertion uses `toEqual([...])` with one entry, so it also fails if more than one `security.forbidden` row exists for the test.
