---
source: src/modules/users/tests/integration/reaper.test.ts
source_sha256: 72308212561ade3275175cd2c3091d2c8f6842a56ab57a4249811b902ddb3641
context_sha256: 6dd46e3ffabdb3e806518456abf2e34f587c4f57ba9cb297f7e0990667192330
generated_at: 2026-12-25T00:38:13.888169+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/reaper.test.ts

## Purpose
Integration tests for the inactivity reaper's account-selection and deletion rules in the users module. The core guarantee is that the reaper only takes customer-level accounts offline. Anyone holding a staff or admin role, or a platform-level membership, is never listed by any of the three stages (warn, soft-delete, hard-delete), however inactive they are.

## Key elements
- **`makeInactive(id, extra)`**: backdates `createdAt` to `LONG_AGO` through a raw `updateOne`. It passes `timestamps: false` and `overwriteImmutable: true` because `createdAt` is immutable. It can also set extra fields such as `inactivityWarnedAt`, `lastActiveAt`, `deletedBy`, `deletedAt` and `active`.
- **`inactiveAccount(name, role?, platformRole?)`**: creates a user with `createUser`, optionally seeds a platform membership with `seedMembership`, then backdates the account.
- **`warnedUser(overrides, role?)`**: creates a user, sets `inactivityWarnedAt`, and returns the stored document.
- **`daysAgo`, `emailsOf`, `markerOf`**: helpers. `daysAgo` builds a date, `emailsOf` returns sorted emails, and `markerOf` reads the raw `deletedBy` value.
- **`describe('the inactivity reaper’s candidates')`**: covers the three finder methods.
  - `findInactiveUnwarned` returns customers, unverified accounts and accounts with no role. It excludes manager, support, admin and platform operators.
  - `findWarnedStillInactive` returns only warned customers.
  - `findReaperSoftDeletedPastGrace` returns only customers soft-deleted with `deletedBy: 'reaper'`.
  - Further cases cover recent `lastActiveAt` keeping an account, grace measured from the warning, re-warning after a return and a new idle stretch, no re-warning of an already-warned account, disabled accounts being skipped, and staff soft deletes never being hard-deleted.
- **`describe('who soft-deleted the account')`**: `softDeleteInactive` sets `deletedBy: 'reaper'`. A soft delete through `userService.removeById` does not. `restoreById` clears the marker.
- **`describe('the reaper’s soft delete refusals')`**: `softDeleteInactive` rejects an unwarned account (error contains "warned") and returns `false` for a staff-role account.
- **`describe('the reaper’s hard delete')`**: `eraseInactive` returns `true` and removes the row for a reaper soft delete. It rejects with an error containing "soft-deleted" for someone else's soft delete and leaves the row.

## Relationships
- `accountUserService` (`src/modules/users/friends/account.ts`) is the code under test: `findInactiveUnwarned`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`, `softDeleteInactive` and `eraseInactive`.
- `userService` (`src/modules/users/services/index.ts`) provides `removeById` and `restoreById`. These act as the non-reaper (admin) soft delete and the restore path.
- `userModel` (`src/modules/users/model.ts`) is used for direct writes that bypass the service layer, and for reading stored state.
- `createUser` (`src/modules/users/tests/factories.ts`) and `seedMembership` (`src/modules/access/tests/factories.ts`) build fixtures.
- `systemCallerContext` (`src/kernel/permissions.ts`) supplies the system caller for reaper operations.
- `callerContextAs('admin')` (`tests/support/callers.ts`) supplies the admin caller.
- `setupTestDb` (`tests/support/setup-test-db.ts`) is called at module load to set up the test database.

## Notes
- The "lists nothing, and queries nothing more" test only asserts an empty result. It does not check query counts.
- The `warned` tests expect the warning to come after `createdAt`. One test sets `inactivityWarnedAt` to 2020-06-01 to mimic this.
- `lastActiveAt` counts as recent activity. A warning followed by a later `lastActiveAt` makes an account eligible for a new warning, and it is no longer a soft-delete candidate.
