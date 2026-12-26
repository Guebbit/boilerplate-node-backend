---
source: src/modules/users/tests/integration/scheduled-deletion.test.ts
source_sha256: 5e6ca19d9686dca2011c3c6ea1568c282b4f391bf0e8134e9ff3cb716f64b7a5
context_sha256: 6e70f111d2ef06c4783b2e2a2743832da5fe3697c81795ffd76d6b5c8c967da5
generated_at: 2026-12-25T00:38:22.659470+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/scheduled-deletion.test.ts

## Purpose
Integration tests, run against a real database, for the owner-scheduled account deletion flow. The tests check that scheduling locks an account with a promised `purgeAt`. They check that restore only works inside the grace period and that erasure only happens once the grace has run out. They also check that restore and erasure never both succeed. The real database matters because the claim and the conditional restore are what stop a restored account from being erased.

## Key elements
- `setupTestDb()` is called at module level to prepare the test database.
- `daysFromNow(days)` returns a date relative to now. Negative values are in the past.
- `stored(id)` loads the persisted user, or `null` once it has been erased.
- `scheduled(email, purgeAt)` creates a user with `createUser`, calls `scheduleOwnDeletion`, and returns the reloaded document.
- `restore(user)` calls `accountUserService.restoreOwnAccount` inside `withTransaction`.
- Test groups:
  - `scheduleOwnDeletion`: sets `deletedAt`, `deletedBy: 'owner'` and `purgeAt`. It bumps the stored `tokensValidAfter`. The result is not authenticatable but is restorable.
  - `isRestorable`: false for a banned account (`active = false`), an admin soft-delete and a lapsed grace.
  - `restoreOwnAccount`:
    - Inside the grace, it clears the deletion fields and leaves `tokensValidAfter` unchanged, so sessions stay dead.
    - After `purgeAt`, it returns `false`.
    - Of two concurrent restores, exactly one returns `true`.
  - `eraseScheduledDeletion`, called with `systemCallerContext('User')`:
    - It erases an account whose grace has run out.
    - It returns `false` and deletes nothing while the grace is still running.
    - It refuses an account that was restored after the job read it.
    - It refuses a reaper soft-deleted account.
  - `findDueScheduledDeletions`: returns only owner-scheduled rows past `purgeAt`. Reaper rows, admin soft-deletes and rows not yet due are excluded.
  - The inactivity reaper: `findReaperSoftDeletedPastGrace` never lists an owner-scheduled account.

## Relationships
- `src/modules/users/friends/account.ts` provides `accountUserService`, the service under test: `scheduleOwnDeletion`, `restoreOwnAccount`, `eraseScheduledDeletion`, `findDueScheduledDeletions` and `findReaperSoftDeletedPastGrace`.
- `src/modules/users/authenticatable.ts` provides `isAuthenticatable` and `isRestorable`, which are asserted on directly.
- `src/modules/users/model.ts` provides `userModel`, used to read stored state and to patch `purgeAt` directly.
- `src/modules/users/tests/factories.ts` provides `createUser`, which seeds users, including reaper and admin soft-deleted ones.
- `src/infrastructure/runtime/database.ts` provides `withTransaction`, which wraps restores.
- `src/kernel/permissions.ts` provides `systemCallerContext`, the caller context for erasure.
- `tests/support/setup-test-db.ts` provides `setupTestDb` for the real database lifecycle.

## Notes
- The restore helper mirrors production, where the caller (`account`) always owns the transaction.
- The race test simulates a job that read the account before it was restored. It pushes `purgeAt` into the future, restores, then runs erase with the stale user object, and expects `false` with the account still present.
- `scheduleOwnDeletion` takes a loader callback (`() => Promise.resolve(user)`) rather than a user id.
- The `tokensValidAfter` epoch is stored by the bump and is not carried on the object the caller holds, so the test reloads the user to check it.
