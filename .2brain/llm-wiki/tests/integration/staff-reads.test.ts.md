---
source: tests/integration/staff-reads.test.ts
source_sha256: 60f323c22e69b2ff28a28b2aa67ba961a56efd30ce857500933616fec6843fd8
context_sha256: e4bc2b2bc2fe6b370ff5138e73a27bbd3135a42b90651bf17f63fd48c6cac282
generated_at: 2026-12-25T00:49:58.211894+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/staff-reads.test.ts

## Purpose
Integration test, run over real HTTP, for the audit behavior around staff reads of customer records. When staff open someone else's record by id, an `admin.<resource>.viewed` audit entry is emitted. A customer reading their own record, a staff member reading their own, and list endpoints emit nothing. The file also checks that the affected person can see these consultations in their own data export and on `/account/consultations`.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `Entry`: interface for an audit entry as the logger receives it (`action`, `actorUserId`, `targetType`, `targetId`, `subjectId`).
- `auditSpy`: a `jest.spyOn(auditLogger, 'log')` spy, installed in `beforeEach` with a mocked implementation and restored in `afterEach`.
- `viewed()`: reads the spy's calls (the third argument of each) and keeps entries whose action matches `/^admin\.\w+\.viewed$/`.
- `waitForStoredRead(subjectId)`: polls `auditLogRepository.search` (up to 50 tries, 20 ms apart) until a row exists for that subject. It throws if none appears.
- `waitForStoredAction(action)`: the same polling, keyed on action instead of subject. It returns the first stored row.
- `describe('GET /users/{id}')`: covers these cases:
  - An admin opening a customer is recorded, with actor, target and subject set.
  - An admin opening themselves is not recorded.
  - A key (`read:User`) opening its minter's account is recorded.
  - Ids typed in capitals are recorded under the stored spelling for a customer, and are not recorded for an admin's own account.
  - `GET /users` (the list) is not recorded.
- `describe('the person whose record staff opened')`: covers these cases:
  - The consultation appears in the customer's own export, with `purpose: 'handling your account'`. The export does not contain the admin's id.
  - `/account/consultations` shows the entry to the customer. It shows nothing to another customer, and nothing to an admin for their own read.
  - A consultation made through an uppercase id is found in the export.

## Relationships
- `tests/support/http.ts`: provides `api()`, `authenticateAs` and `authenticateAsRole`.
- `tests/support/setup-test-db.ts`: DB lifecycle.
- `src/infrastructure/adapters/logger.ts`: exports `auditLogger`, whose `log` method is spied on to capture emitted audit entries.
- `src/modules/audit-logs/repository.ts`: `auditLogRepository` and `AUDIT_SORT` are used to confirm that rows were stored.
- `src/infrastructure/persistence/create-repository.ts`: `UNSCOPED` is passed to the repository search.
- `tests/support/credentials.ts`: `credentialHolding` and `ownerOfCredential` set up the API-key case.
- `tests/support/account-export.ts`: `requestAndDownloadExport` fetches the export that the tests then inspect.
- `src/modules/account/services/export.ts`: `settleInlineExports` is awaited in `afterEach`.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` clears files that exports write.

## Notes
- The audit write is fire-and-forget (not awaited by the request). Tests that depend on stored rows must poll before exporting or listing.
- `afterEach` settles inline exports and then empties the file sandbox, so each test removes the files it caused.
- The capitals tests assert that `id.toUpperCase() !== id`, because an id with no letters would pass unchanged and prove nothing.
- `waitForStoredAction` is used in the uppercase export test so that a wrong spelling fails on its value rather than on a timeout.
