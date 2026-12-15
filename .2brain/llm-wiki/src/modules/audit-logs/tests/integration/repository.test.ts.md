---
source: src/modules/audit-logs/tests/integration/repository.test.ts
source_sha256: 8198dddea568998a15533089fc89cdef28fcbc6e0289b8e96673e2f0d1349e58
context_sha256: afec08094ebea3673f8d15277a22ceb861b1906df22e740326ac58d34a0ba369
generated_at: 2026-12-14T11:51:34.090154+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/integration/repository.test.ts

## Purpose
Integration tests for `auditLogRepository` running against the in-memory Mongo that `setupTestDb()` provides. They cover creating entries, searching them, and combining filters. They also cover the time-window bounds (`since`/`until`) and a `deep paging` case that a capped read would fail.

## Key elements
- **`setupTestDb()`**: called at module level to set up the test database.
- **`SHIFT_MS` / `at(iso)`**: shift the fixture dates by whole days so they end a week before today. Mongo's TTL monitor uses mongod's own clock, which fake timers can't reach, so fixed dates would eventually be deleted. The shift keeps them inside the retention window and preserves their spacing.
- **`makeEntry(overrides)`**: builds a complete `Partial<AuditLogDocument>` shaped like what `emitAuditEvent` hands to the sink. Its defaults are `user-1`, role `user`, scope `tenant`, outcome `success`, level `info`, and a core security action.
- **`search(filters, since?, until?)`**: wraps `auditLogRepository.search(filters, auditLogRepository.windowScope(since, until), AUDIT_SORT)`. The window and the sort are service policy, so the tests pass them explicitly.
- **`describe('create')`**:
  - Stores every optional context field: `ip`, `userAgent`, `requestId`, `traceId`, `targetType`, `targetId`, `metadata`.
  - Round-trips `actorCredentialId`.
  - Rejects an entry missing required fields (built with `asStub`).
- **`describe('search')`**: seeds three entries (2026-08-01, -02 and -03, shifted by `SHIFT_MS`) and checks:
  - Results come back newest first.
  - Filters work on `actor`, `action`, `outcome` and `target`, all matched verbatim.
  - **Ids typed in capitals**: `actor`, `target` and `subject` find a stored lower-case id, with or without surrounding spaces. Text that isn't an id keeps its case, so `Target-9` doesn't match `target-9`.
  - **`credential`**: matches the key exactly, never by prefix (`sk_a1b2c3d4` doesn't match `sk_a1b2c3d45`), and combines with other filters.
  - **`since`** is an exclusive lower bound (`>`) and stays a `Date`.
  - **`until`** is an inclusive upper bound (`$lte`). A row one millisecond past it is excluded.
  - The `since`/`until` tests continue past the shown portion of the file, as does the `deep paging` block.

## Relationships
- **`@modules/audit-logs/repository`**: the subject under test, via `auditLogRepository` and `AUDIT_SORT`.
- **`@modules/audit-logs/service`**: imports `auditLogService`, `OWN_ENTRIES_PAGE` and `setStaffReadPurposes`. In the visible portion, none of these are used.
- **`@infrastructure/observability/audit`**: supplies `coreAuditActions` and the `AuditEntry` type for fixtures.
- **`@modules/audit-logs/model`**: supplies the `AuditLogDocument` type.
- **`@modules/audit-logs/config`**: imports `auditLogsConfig`.
- **`@infrastructure/persistence/create-repository`**: imports `UNSCOPED`.
- **`@tests/setup-test-db`** and **`@tests/stub`**: the DB setup and the `asStub` helper.

## Notes
- Fixtures deliberately use only `coreAuditActions`, never a domain action. The action vocabulary is assembled from the enabled modules, so a domain action would stop compiling if that module were removed. Core's three security actions (`SECURITY_REAUTH_REQUIRED`, `SECURITY_RATE_LIMIT_HIT`, `SECURITY_FORBIDDEN`) exist in every build.
- `since` is passed through the repository's `scope` rather than the filters. The search spec's ranges coerce bounds with `Number()`, which breaks `Date` comparison in Mongo.
- The exclusive `since` matches the `>` that the ring buffer uses. Paging by "newest timestamp I already have" therefore can't return the same entry twice.
