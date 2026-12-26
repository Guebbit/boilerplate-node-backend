---
source: src/modules/users/services/own-account.ts
source_sha256: 5a7ca88f6c2e69950fefd65af5629ad4f70c5232e7f7cc5a5e56d68a0f8c72b3
context_sha256: b1a3cedd45f19e1fa324862c25de06bea1f31fe360002b94e03c7ca0b8e2c7c3
generated_at: 2026-12-25T00:35:57.230838+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/own-account.ts

## Purpose
Exposes the "doors" through which the `account` module reaches the user record for operations the admin doors (`updateById`, `removeById`) can't serve: owner profile edits, owner-scheduled deletion (lock, restore, purge), the inactivity reaper's deletes, and restoring erasure state from the ledger. Each door narrows the raw `update` / `remove` functions, which skip the ban check and staff protection and are `@internal`, so only this file should reach them.

## Key elements
- `OwnProfileData` — type: admin `update` data minus `active`, so a profile edit can't ban or unban the account (`role` is not in the data either).
- `updateOwnProfile(user, data, alsoInSave?)` — thin wrapper over `update`, with an optional `SaveHook` that commits with the save.
- `softDeleteInactive(user, context)` — reaper soft-delete via `remove`. It rejects if `inactivityWarnedAt` is unset. It resolves `false` without deleting if the account holds a staff role (checked through the `accessService` import).
- `eraseInactive(user, context)` — hard-delete via `erase`. It rejects unless `user.deletedBy === 'reaper'`.
- `scheduleOwnDeletion(requestedAt, purgeAt, lockedAccount)` — in one `withTransaction`, it runs the caller's `lockedAccount` callback first. It then sets `deletedAt`, `deletedBy: 'owner'` and `purgeAt`, and calls `bumpSessionEpoch` to kill existing tokens. It saves through `userRepository`, and `announceWithin` writes a `USER_DELETION_SCHEDULED` outbox event. After the commit it calls `nudgeOutbox()`.
- `restoreOwnAccount(user, now, session)` — calls `userRepository.restoreScheduledDeletion` inside the caller's transaction. It returns `false` if the purge is due or another restore won. Sessions stay dead.
- `eraseScheduledDeletion(user, context, now?)` — purge job's hard-delete. It passes `erase` a claim on `purgeAt <= now` (`claimScheduledErasure`) as its first write, so a concurrent restore wins and the result is `false`.
- `findDueScheduledDeletions(now?)` — lists accounts whose grace has run out, since the repository isn't published.
- `requireSystemCaller` (private) — throws unless `context.caller.system`.
- `eraseAgain(userId, erasedAt, context)` — system-only. It re-erases an account on a restored database, keeping the original erasure date. It returns `null` if the account is absent, else `{ addresses }` captured before the erase.
- `restoreDeletionState(userId, schedule, context)` — system-only. It sets or clears the owner-deletion lock via `setOwnerDeletionState`. It returns `null` if the account is absent, else whether anything changed. It records a `SYSTEM_USER_DELETION_LOCK_RESTORED` audit entry when it changed.

## Relationships
- `./update` (`update`, `SaveHook`) and `./remove` (`remove`, `erase`) — the wrapped raw operations.
- `../repository` (`userRepository`) — persistence for the save, the restore, the claim, the due-list, `findById` and `setOwnerDeletionState`.
- `./credentials` (`bumpSessionEpoch`) — invalidates sessions when deletion is scheduled.
- `./personal-data-subject` (`erasureSubjectOf`, `addressesOf`) — capture the account's addresses before `eraseAgain`.
- `@modules/access` (`accessService`) — supplies the staff-role check used by the reaper's soft-delete.
- `@kernel/outbox` (`announceWithin`, `nudgeOutbox`) and `../events` (`USER_DELETION_SCHEDULED`) — transactional event publication.
- `@infrastructure/runtime/database` (`withTransaction`) — the transaction for scheduling.
- `@infrastructure/observability/audit` (`recordAudit`) and `../audit` (`usersAuditActions`) — the audit entry in `restoreDeletionState`.
- `@infrastructure/http/response` — `ResponseSuccess` / `ResponseReject` types for `updateOwnProfile`.
- `../model` (`UserDocument`) — the document type.
- The doc comments name `account` (`src/modules/users/friends/account.ts`) as the caller that supplies the grace rule, the `lockedAccount` callback and the erasure-ledger rows. The code doesn't import it.

## Notes
- `scheduleOwnDeletion` doesn't use `remove`, so it records no admin audit. The caller records the owner's own audit.
- The field assignments inside the transaction callback are repeated on each retried attempt.
- `nudgeOutbox()` runs after the commit, never inside it, because the relay reads what the transaction wrote.
- The two ledger-restore doors (`eraseAgain`, `restoreDeletionState`) are guarded so a sibling module can't set a `purgeAt` or erase an account. `restoreDeletionState` exists because `restoreOwnAccount` refuses once `purgeAt` has passed.
- `now` is app time, never the database clock.
