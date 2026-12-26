---
source: src/modules/account/tests/integration/erasure-ledger.test.ts
source_sha256: 22c6fddd2410219129efe956ffc4f0a9ffb2ef1af3dfa094ecc3c032ecb88fcf
context_sha256: df8c002e010f1e6851806dc3df369055270b37fb39f40cd193c4d8c90c60d6cb
generated_at: 2026-12-25T00:05:57.436336+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/erasure-ledger.test.ts

## Purpose
Integration tests for the account module's erasure ledger. The ledger is written inside the erasure transaction (and absent after a rollback). It is also noted when a deletion is scheduled or canceled. `reapplyErasures` replays it on a restored database. The tests cover these rules: the latest event per account wins, "erased" beats everything, and a second run changes nothing.

## Key elements
- **Test setup**: `setupTestDb()` provides a test database. `registerModules([accountModule, usersModule])` runs before each test. `resetDomainEvents()` and `jest.restoreAllMocks()` run after each. The audit port and the mailer's `enqueueEmail` are mocked.
- **Helpers**:
  - `ledger()` returns all rows, oldest first.
  - `rowsOf(userId)` returns one account's rows.
  - `backdate()` moves a row's `at` back in time.
  - `restoreFromSnapshot()` recreates an erased user with the same id and email.
  - `plantRow()` creates a `scheduled` or `canceled` ledger row.
  - `lockedInSnapshot()` creates a user locked by its owner.
  - `since()` returns a snapshot instant ten days back.
- **`describe('the ledger is written with the erasure')`**:
  - An erasure adds exactly one row with only `_id`, `at`, `expiresAt`, `kind` and `userId`. Expiry is 220 days after `at`, and nothing personal is stored.
  - A failed erasure rolls back, so no row is written and the user stays.
  - An admin hard delete also writes an `erased` row.
  - A canceled deletion restored via `accountService.restoreAccountByLink` yields a single `canceled` row.
- **`describe('reapplyErasures')`**:
  - It replays only `erased` rows newer than `since`. Rows older than the snapshot are skipped, and `canceled` rows are reported as `unchanged`.
  - It keeps the original date and adds no second row.
  - A freshly written row takes its date and expiry from the original erasure.
  - Accounts the restored database never held are counted as `alreadyGone`, and a second run returns an identical report.
  - A failed erasure is counted as `failed` and is finished on the next run.
  - It writes an audit event, `AUTH_ERASURES_REAPPLIED`, with `by`, `snapshot`, `erased` and `failed` in its metadata.
  - It leaves the ledger itself unchanged.
- **`describe('reapplyErasures — deletion locks')`**: starts at the end of the visible content and covers locks canceled after the snapshot. Its other cases are not shown here.

## Relationships
- **`services/erasure-ledger`**: supplies `reapplyErasures`, `countsOf` and `recordSchedule`.
- **`model` and `repository`**: `erasureLedgerModel` is queried and written directly. `erasureLedgerRepository` is imported.
- **`services/account-deletion` and `services` (`accountService`)**: provide the restore-by-link and restored-by-staff paths.
- **`users/friends/account`**: its `accountUserService` is called directly (`eraseAgain`) and also spied on to simulate failures.
- **`modules/users`** (`index.ts`): `userService` is used for the admin hard delete.
- **`kernel/permissions`**: provides `systemCallerContext`.
- **`kernel/registry` and `kernel/events`**: used for module registration and domain-event reset.
- **`infrastructure/observability/audit`**: mocked, and observed with `observePort`.
- **`infrastructure/persistence/job-store`**: `holdJob` and `jobModel` are imported.
- **`audit.ts`**: provides `accountAuditActions`.
- **`tests/factories`**: provides `plantToken` and `tokenRowsOf`.
- **`module.ts`**: provides `accountModule`.

## Notes
- The ledger expiry is 220 days by default, a period the file describes as past the oldest backup.
- The rollback test relies on the user document's delete being the last write of the cascade, after the ledger write.
- Some imports (`recordSchedule`, `handleRestoredByStaff`, `restoreAccountByLink`, `holdJob`, `jobModel`, `onDomainEvent`, `markDomainEventsWired`, `sessionCallerContext`) are not used in the visible portion. They are presumably used in the later tests.
