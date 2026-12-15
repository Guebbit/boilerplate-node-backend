---
source: src/modules/users/tests/integration/reaper.test.ts
source_sha256: 4aededb08d156bf4fb23b2bc5ecdce75c370462caa3f89c7cc4383f62b5cd022
context_sha256: 6dd46e3ffabdb3e806518456abf2e34f587c4f57ba9cb297f7e0990667192330
generated_at: 2026-12-14T12:28:28.103720+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/reaper.test.ts

## Purpose
Integration tests for the inactivity reaper's account-selection and deletion logic in `accountUserService`. The central rule is that the reaper only takes customers offline (customers, unverified accounts and people with no role). Anyone at staff or admin level, or holding a platform role, is never listed in any of the three stages (warn, soft-delete, hard-delete), whatever their activity.

## Key elements
- **`setupTestDb()`**: sets up the test database for the suite.
- **`makeInactive(id, extra)`**: backdates `createdAt` to `LONG_AGO` and applies extra fields. It uses `timestamps: false` and `overwriteImmutable: true`, because Mongoose otherwise strips updates to the immutable `createdAt`.
- **`inactiveAccount(name, role?, platformRole?)`**: creates a user, optionally seeds a platform-scope membership, and backdates it.
- **`warnedUser(overrides, role?)`**: creates a user with `inactivityWarnedAt` set and returns the stored document.
- **`daysAgo`, `emailsOf`, `markerOf`**: helpers for building dates, getting sorted emails from a result, and reading the raw stored `deletedBy` value.
- **Test groups**:
  - *Candidates*: covers `findInactiveUnwarned`, `findWarnedStillInactive` and `findReaperSoftDeletedPastGrace`.
    - Role filtering: only customer, unverified and role-less accounts qualify.
    - Activity: `lastActiveAt` counts as activity. An account that returns after a warning and goes idle again can be warned a second time.
    - Grace period: it is measured from the warning, so a freshly warned account is never soft-deleted.
    - Exclusions: disabled accounts (`active: false`) never appear. Hard-delete candidates must have `deletedBy: 'reaper'`, so staff soft deletes are excluded.
  - *Who soft-deleted the account*: `softDeleteInactive` sets `deletedBy` to `'reaper'`. A soft delete through `userService.removeById` leaves it unset, and `restoreById` clears it.
  - *Soft delete refusals*: an unwarned account makes `softDeleteInactive` reject with an error containing "warned". An account with a staff role returns `false`.
  - *Hard delete*: `eraseInactive` removes an account the reaper soft-deleted and returns `true`. It rejects, with an error containing "soft-deleted", a soft delete made by someone else, and the row stays.
  - *API-key use counts as activity*: `lastApiKeyUseAt` keeps an account out of the warning stage (the content shown ends partway through this group).

## Relationships
- `accountUserService` (`src/modules/users/friends/account.ts`): the unit under test, through its `findInactiveUnwarned`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`, `softDeleteInactive` and `eraseInactive` methods.
- `userService` (`src/modules/users/services/index.ts`): `removeById` and `restoreById` provide the non-reaper soft delete and restore paths.
- `userModel` (`src/modules/users/model.ts`): the tests use it to backdate fields directly and to read stored documents.
- `createUser` (`src/modules/users/tests/factories.ts`): creates the users, optionally with a role.
- `seedMembership` (`src/modules/access/tests/factories.ts`): seeds platform-scope memberships, such as `operator`.
- `systemCallerContext('User')` (`src/kernel/permissions.ts`): the caller context for the reaper's own actions.
- `callerContextAs('admin')` (`tests/support/callers.ts`): the caller context for staff-initiated deletes and restores.
- `setupTestDb` (`tests/support/setup-test-db.ts`): the database lifecycle.

## Notes
- `NOW` is the cutoff for most stages, so backdated accounts always qualify. Tests that check recency pass `daysAgo(30)` instead.
- A platform-only operator and an account with both a customer role and a platform role are both expected to be excluded from warning.
- The "lists nothing, and queries nothing more" test only asserts an empty result. It does not check query counts in the visible content.
