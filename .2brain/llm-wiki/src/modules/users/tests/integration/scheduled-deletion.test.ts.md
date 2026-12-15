---
source: src/modules/users/tests/integration/scheduled-deletion.test.ts
source_sha256: 299faf3b7add0c196c15dc35ecc5d581ab5486e3fda9f0a7e5aeadf76b171624
context_sha256: 6e70f111d2ef06c4783b2e2a2743832da5fe3697c81795ffd76d6b5c8c967da5
generated_at: 2026-12-14T12:29:02.439300+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/scheduled-deletion.test.ts

## Purpose
Integration tests, run against a real database, for the owner-scheduled account deletion flow. They cover locking an account with a promised `purgeAt`, restoring it only inside the grace period, and erasing it only after the grace has run out. The file checks that restore and erase never both succeed. The claim and the conditional restore are what stop a restored account from being erased.

## Key elements
- **Local helpers**
  - `daysFromNow(days)` returns a date relative to now. A negative value gives a past date.
  - `stored(id)` reads the account back through `userModel.findById`. It returns `null` once the account is erased.
  - `scheduled(email, purgeAt)` creates a user, calls `scheduleOwnDeletion`, and returns the reloaded document.
  - `restore(user)` calls `restoreOwnAccount` inside `withTransaction`. In production, the `account` caller always owns that transaction.
- **`scheduleOwnDeletion`** sets `deletedAt`, `deletedBy: 'owner'`, `purgeAt` and `tokensValidAfter`. The account is then not authenticatable but is restorable.
- **`isRestorable`** is false for a banned account (`active = false`), a plain admin soft delete, and a lapsed grace.
- **`restoreOwnAccount`**
  - Inside the grace, it clears `deletedAt`, `deletedBy` and `purgeAt`. It leaves `tokensValidAfter` unchanged, so old sessions stay dead.
  - After `purgeAt` it returns `false` and changes nothing.
  - With two concurrent restores, exactly one returns `true`.
- **`eraseScheduledDeletion`** (called with `systemCallerContext('User')`)
  - It erases an account whose grace has run out and returns `true`.
  - It returns `false` and deletes nothing in three cases: the grace is still running, the account was restored after the job read it, or the account was soft-deleted by the reaper.
- **`findDueScheduledDeletions`** returns only owner-scheduled rows past their `purgeAt`. It excludes not-yet-due rows, reaper deletions and admin deletions.
- **`findReaperSoftDeletedPastGrace`** never lists an owner-scheduled account, however old.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to provide the real test database.
- `src/modules/users/friends/account.ts`: `accountUserService` is the unit under test. It provides `scheduleOwnDeletion`, `restoreOwnAccount`, `eraseScheduledDeletion`, `findDueScheduledDeletions` and `findReaperSoftDeletedPastGrace`.
- `src/modules/users/model.ts`: `userModel` is used for direct reads and for the raw `updateOne` that moves `purgeAt` in the race test.
- `src/modules/users/authenticatable.ts`: `isAuthenticatable` and `isRestorable` are asserted on directly.
- `src/modules/users/tests/factories.ts`: `createUser` builds the fixtures, including soft-deleted and reaper-deleted users.
- `src/kernel/permissions.ts`: `systemCallerContext('User')` supplies the caller context for erase.
- `src/infrastructure/runtime/database.ts`: `withTransaction` provides the session for restore.

## Notes
- The "restored after the job read it" test uses a stale `user` object. It first pushes `purgeAt` into the future with `updateOne`, then restores. Erase must then refuse, so it re-checks stored state rather than trusting the object it was given.
- The concurrency test sorts the results with `toSorted()` and expects `[false, true]`.
