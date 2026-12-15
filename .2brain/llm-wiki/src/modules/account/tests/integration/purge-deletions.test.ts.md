---
source: src/modules/account/tests/integration/purge-deletions.test.ts
source_sha256: 984a246af2d058bb52c9840399bc392dbc839c9b4882e18045124e7680a38c63
context_sha256: fb7eeabbb9364d0a4301b210a276d722855ea4d1c3a8fdb9dcf7b24e170899a4
generated_at: 2026-12-14T11:33:37.190434+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/purge-deletions.test.ts

## Purpose
Integration tests for `accountService.purgeScheduledDeletions()`, the purge behind the `reap:scheduled-deletions` job. They check that it erases only accounts that are due, using the real erase cascade. They also check that it is idempotent, that it notifies the former owner, and that the audit trail attributes the erasure to the system.

## Key elements
- **Module-level mocks**
  - `@infrastructure/observability/audit` is replaced with `auditPortMock()` from `@tests/ports`. It is replaced, not spied on.
  - `enqueueEmail` in `@infrastructure/adapters/mailer` is a `jest.fn()` that resolves to undefined. The rest of the mailer module stays real. The tests read the queued mails back from this mock.
- **Setup**
  - `setupTestDb()` provides the test database.
  - `beforeEach` calls `registerModules([accountModule, usersModule])` so every module's erase hook is registered, as at boot. It also clears the `enqueueEmail` mock.
  - `afterEach` calls `resetDomainEvents()`.
- **Helpers**
  - `daysFromNow(days)` returns a `Date` offset from now. A negative value means in the past.
  - `scheduled(email, purgeAt)` creates a verified user. The user was deleted 30 days ago with `deletedBy: 'owner'` and the given `purgeAt`. The helper also plants a session (`plantSession`) and an `account-restore` token (`plantToken`).
- **Tests**
  - Erases a due account with its sessions and tokens. An early (not yet due) account, an admin soft-deleted user and a `deletedBy: 'reaper'` user are left intact. The counts are `{ purged: 1, skipped: 0, failed: 0 }`.
  - A second run returns all zeros.
  - Mails `account.deleted` to the address the account had. It emits audit action `system.user.erased` and not `admin.user.erased`. It also emits `AUTH_ACCOUNT_DELETE_COMPLETED` with `actorUserId` set to the user's id.
  - An account whose `purgeAt` is pushed into the future after creation is skipped and not purged. The test sets this through `userRepository.updateMany`, simulating a restore after the job read it.

## Relationships
- Exercises `accountService` from `modules/account/services`.
- Registers `accountModule` and `usersModule` through `kernel/registry` so the real cascade runs. `kernel/events` supplies `resetDomainEvents`.
- Uses `createUser` and `userRepository` from `modules/users/tests/factories`. It uses `plantSession`, `plantToken`, `sessionRowsOf` and `tokenRowsOf` from `modules/account/tests/factories`.
- Imports `accountAuditActions` from `modules/account/audit`.
- Uses `setupTestDb` (`tests/support/setup-test-db`) and `observePort` and `auditPortMock` (`tests/support/ports`).
- The `observability/audit` and `adapters/mailer` ports are mocked, so no real audit or mail output is produced.

## Notes
- The "skips" test relies on the purge re-checking `purgeAt` at erase time. The file does not show the mechanism.
- Admin soft-deletes and inactivity-reaper rows (`deletedBy: 'reaper'`) are deliberately out of scope for this purge.
