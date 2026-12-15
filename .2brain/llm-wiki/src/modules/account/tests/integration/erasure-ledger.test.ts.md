---
source: src/modules/account/tests/integration/erasure-ledger.test.ts
source_sha256: 21f69b36de078f782173d666ddb4aab4990c9930778f680a722161ff130d66dd
context_sha256: df8c002e010f1e6851806dc3df369055270b37fb39f40cd193c4d8c90c60d6cb
generated_at: 2026-12-14T11:30:36.044786+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/erasure-ledger.test.ts

## Purpose
Integration tests for the account module's erasure ledger. The ledger is written inside the erasure transaction and is absent after a rollback. It is also noted when a deletion is scheduled or canceled. `reapplyErasures` replays it against a restored database. The tests check that the latest event per account wins, that "erased" beats everything else, and that a second run changes nothing.

## Key elements
- **Test setup**: `setupTestDb()` provides the database. `registerModules([accountModule, usersModule])` runs before each test. The audit port and the mailer's `enqueueEmail` are mocked. `resetDomainEvents()` and `jest.restoreAllMocks()` run after each test.
- **Helpers**:
  - `ledger()` and `rowsOf(userId)` read ledger rows.
  - `backdate()` moves a row's `at` back in time.
  - `restoreFromSnapshot(id, email)` recreates an erased user with the same id and email.
  - `plantRow()` inserts a ledger row of kind `scheduled` or `canceled`.
  - `lockedInSnapshot()` creates a user locked by its owner.
  - `since()` returns a snapshot instant ten days back.
  - `DAY` is one day in milliseconds.
- **`describe('the ledger is written with the erasure')`**:
  - An erasure adds one row with only `_id`, `userId`, `kind`, `at` and `expiresAt`. No personal data is stored. Expiry is 220 days after `at`.
  - A failed erasure rolls back, so no row is written and the user stays.
  - An admin hard delete also writes an `erased` row.
  - Canceling a deletion through `accountService.restoreAccountByLink` writes a single `canceled` row.
- **`describe('reapplyErasures')`**:
  - It re-erases only `erased` rows newer than `since`, and leaves canceled accounts alone (reported as `unchanged`).
  - It keeps the original date and adds no second row.
  - A freshly written row is dated by the original erasure, with expiry 220 days after that date.
  - An account the restored database never held is reported in `alreadyGone`, and a second run returns an identical report.
  - A failed erasure is listed in `failed`, left in place, and finished by the next run.
  - It writes an audit event with action `AUTH_ERASURES_REAPPLIED`, carrying `by`, `snapshot`, `erased` and `failed`.
  - It leaves the ledger itself unchanged.
- **`describe('reapplyErasures — deletion locks')`**: Covers deletion locks, using `plantRow`, `lockedInSnapshot` and `since`. The visible part begins with a test that a lock canceled after the snapshot is cleared even when its `purgeAt` has passed.

## Relationships
- `services/erasure-ledger`: exports `reapplyErasures`, `countsOf` and `recordSchedule`, which are the code under test.
- `services/account-deletion` and `services/index` (`accountService`): the restore-by-link flow that records cancellations.
- `repository` and `model`: `erasureLedgerModel` is queried and written directly, and `erasureLedgerRepository` is imported.
- `users/friends/account` (`accountUserService`): used in the re-erasure tests, including a spy that forces a failure.
- `users/index` (`userService`): used for the admin hard delete.
- `users/tests/factories`: `createUser`, `eraseAsScheduled` and `userRepository`. `../factories` provides `plantToken` and `tokenRowsOf`.
- `kernel/registry`, `kernel/events` and `kernel/permissions`: module registration, domain-event reset and `systemCallerContext`.
- `infrastructure/observability/audit`: mocked and observed. `account/audit` supplies `accountAuditActions`.
- `infrastructure/persistence/job-store`: `holdJob` and `jobModel` are imported.

## Notes
- The "erasure fails" test makes `userRepository.deleteOne` reject once. The comment says the user document's delete is the last write of the cascade, after the ledger write, so the test shows the ledger write is rolled back.
- Some imports, such as `recordSchedule`, `handleRestoredByStaff`, `restoreAccountByLink`, `holdJob`, `jobModel`, `observePort` and `markDomainEventsWired`, are not used in the visible portion. They are probably used further down the file.
- The default ledger retention is 220 days, which the test comment says is "past the oldest backup".
