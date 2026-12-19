---
source: src/modules/audit-logs/tests/integration/repository.test.ts
source_sha256: 8198dddea568998a15533089fc89cdef28fcbc6e0289b8e96673e2f0d1349e58
context_sha256: f175feb1c585b71b54dcb5c2c224d8a95ddfb8cc54b8d40e283ffaa1e7bf4164
generated_at: 2026-12-19T06:21:54.531603+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/integration/repository.test.ts

## Purpose
Integration tests for `auditLogRepository`, run against the in-memory Mongo that `setupTestDb()` provides. They cover appending entries, searching with filter combinations, and a `deep paging` case. That case is described as failing for a capped read without the fix.

## Key elements
- **`setupTestDb()`**: called at module level to wire up the test database.
- **`SHIFT_MS` / `at(iso)`**: shift fixture dates by whole days so they end about a week before now. Mongo's TTL monitor uses mongod's own clock, which fake timers can't affect. Fixed dates would eventually be deleted once past the retention window.
- **`makeEntry(overrides)`**: builds a complete `Partial<AuditLogDocument>` shaped like what `emitAuditEvent` hands to the sink. Its defaults are `user-1`, role `user`, scope `tenant`, a core security action, outcome `success`, and level `info`.
- **`search(filters, since?, until?)`**: local helper that calls `auditLogRepository.search(filters, auditLogRepository.windowScope(since, until), AUDIT_SORT)`. The base `search` takes three arguments, and the time window and sort are passed explicitly because they are policy the service applies.
- **`describe('create')`**: tests storing every optional context field (ip, userAgent, requestId, traceId, target, metadata). It also checks that `actorCredentialId` survives storage and search, and that an entry missing required fields is rejected.
- **`describe('search')`**: seeds three entries (`user-1`, and `user-2` twice) on consecutive days. Tests cover:
  - Newest-first ordering and total counts.
  - Filters by `actor`, `action`, `outcome` and `target`, matched verbatim.
  - Ids typed in capitals: `actor`, `target` and `subject` still find the row, also with surrounding spaces. Text that isn't an id keeps its case, so `Target-9` doesn't match `target-9`.
  - `credential`: an exact match, not a prefix match (`sk_a1b2c3d4` vs `sk_a1b2c3d45`), which also combines with other filters.
  - `since` as an exclusive lower bound and `until` as an inclusive upper bound, including a 1 ms edge. `since` stays a `Date` rather than being coerced with `Number()`.

## Relationships
- **`src/modules/audit-logs/repository.ts`**: the subject under test, using `auditLogRepository` (`create`, `search`, `windowScope`) and `AUDIT_SORT`.
- **`src/modules/audit-logs/service.ts`**: imports `auditLogService`, `OWN_ENTRIES_PAGE` and `setStaffReadPurposes`. Their usage is not visible in the shown portion.
- **`src/modules/audit-logs/model.ts`**: supplies the `AuditLogDocument` type for fixtures.
- **`src/infrastructure/observability/audit.ts`**: supplies `coreAuditActions` and the `AuditEntry` type.
- **`src/modules/audit-logs/config.ts`**: imports `auditLogsConfig`. Its usage is not visible in the shown portion.
- **`src/infrastructure/persistence/create-repository.ts`**: imports `UNSCOPED`. Its usage is not visible in the shown portion.
- **`tests/support/setup-test-db.ts`**: provides the in-memory DB lifecycle.
- **`tests/support/stub.ts`**: provides `asStub`, used to build an intentionally incomplete entry.
- **`tests/support/spec-arbitraries.ts`**: a graph neighbor, but not used in the shown portion.

## Notes
- Fixtures use only `coreAuditActions` (the security actions), never domain actions. The action vocabulary is assembled from the enabled modules, so a domain action would stop compiling if its module were removed.
- The `since` exclusivity matches the `>` that the ring buffer uses, so paging by the newest timestamp already seen can't return the same entry twice.
- `since` and `until` ride in `scope` because the search spec's ranges coerce bounds with `Number()`, which Mongo can't compare against a Date.
