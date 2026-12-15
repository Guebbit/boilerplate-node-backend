---
source: tests/integration/staff-reads.test.ts
source_sha256: 64dc9a68eebf60711505dc5b47a4ec46c8b12323594237b5043cf2cfc9987a9d
context_sha256: e4bc2b2bc2fe6b370ff5138e73a27bbd3135a42b90651bf17f63fd48c6cac282
generated_at: 2026-12-14T13:17:13.796961+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/staff-reads.test.ts

## Purpose
Integration test, run over real HTTP, for the audit trail of staff reads. When staff open someone else's record, an `admin.<resource>.viewed` audit entry is recorded. Nothing is recorded when a customer reads their own record, when a staff member reads their own, or for list routes. The file also checks that the person whose record was opened can see the consultation in their data export and on `/account/consultations`.

## Key elements
- `setupTestDb()`: called at module load to set up the test database.
- `Entry`: the shape of an audit entry as the logger receives it (`action`, `actorUserId`, `targetType`, `targetId`, `subjectId`).
- `auditSpy`: a `jest.spyOn(auditLogger, 'log')` spy with a no-op implementation. It is installed in `beforeEach` and restored in `afterEach`.
- `afterEach` cleanup: awaits `settleInlineExports()`, then `emptyFileSandbox`, so files written by export tests are removed.
- `viewed()`: reads the spy's calls (the entry is argument index 2) and keeps only those whose action matches `/^admin\.\w+\.viewed$/`.
- `waitForStoredRead(subjectId)`: polls `auditLogRepository.search` (up to 50 tries, 20 ms apart) until a row exists for that subject. It is needed because the audit write is not awaited by the request.
- `waitForStoredAction(action)`: the same polling, keyed by action. It returns the first stored row.
- `describe('GET /users/{id}')`: covers these cases:
  - An admin opening a customer is recorded, with actor, target and subject set.
  - An admin opening their own account is not recorded.
  - An API key with `read:User` opening its minter's account is recorded.
  - An uppercase id for a customer is recorded under the stored (lowercase) spelling.
  - An admin opening their own account by uppercase id is not recorded.
  - The `/users` list is not recorded.
- `describe('the person whose record staff opened')`: covers these cases:
  - The consultation appears in the customer's own data export, with `purpose: 'handling your account'` and no staff id.
  - `/account/consultations` lists it for the subject. It is empty for another customer and for a staff member reading their own record.
  - A consultation made through an uppercase id still appears in the export.

## Relationships
- `tests/support/http.ts` (`@tests/http`): provides `api()`, `authenticateAs` and `authenticateAsRole`.
- `tests/support/setup-test-db.ts`: DB lifecycle.
- `tests/support/credentials.ts`: `credentialHolding` and `credentialOf` build and resolve an API key for the minter case.
- `tests/support/account-export.ts`: `requestAndDownloadExport` requests and downloads the export.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` cleans up exported files.
- `src/infrastructure/adapters/logger.ts`: `auditLogger` is the spied emitter.
- `src/modules/audit-logs/repository.ts`: `auditLogRepository` and `AUDIT_SORT` are used to confirm the row was stored.
- `src/infrastructure/persistence/create-repository.ts`: `UNSCOPED` is passed to the repository searches.
- `src/modules/account/services/export.ts`: `settleInlineExports` waits for inline exports to finish before cleanup.

## Notes
- Because the audit write is fire-and-forget, tests that read stored rows must poll first. Spy-based assertions do not need to.
- Each test calls `auditSpy.mockClear()` after setup, so the user creation and authentication calls are not counted.
- The uppercase-id tests assert `id.toUpperCase() !== id` first, since an id with no letters would make the test meaningless.
- `waitForStoredAction` is used instead of `waitForStoredRead` in the uppercase export test, so a wrong spelling fails on its value rather than on a timeout.
