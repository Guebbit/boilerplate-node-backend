---
source: src/modules/users/services/own-account.ts
source_sha256: 1b2b16fca5a0c5d69f798d72b21fd575c10fbbe3e2024c125501d350ef5d7b7a
context_sha256: bccd4285e8cb0efe8292b2c75b5c31a876107f59fac16a1c7f2fd2a731fb59ae
generated_at: 2026-12-14T12:23:28.511121+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/own-account.ts

## Purpose
Exposes the "doors" through which the `account` module (and the inactivity reaper, purge job, and `ops:reapply-erasures`) reach the user record for operations the admin doors (`updateById`, `removeById`) can't serve: owner profile edits, owner-scheduled deletion (lock, restore, purge), and the reaper's two deletes. Each door narrows the raw `update` / `remove` / `erase` functions, which skip the ban check and staff protection and are therefore `@internal`.

## Key elements
- `OwnProfileData`: type of `update`'s data minus `active`, so a profile edit can't ban or unban the account. `role` is not in `update`'s data either.
- `updateOwnProfile(user, data, alsoInSave?)`: thin wrapper over `update`.
- `softDeleteInactive(user, context)`: soft-deletes an account the reaper found idle.
  - It rejects if `inactivityWarnedAt` is unset.
  - It resolves `false` if the access service reports the account holds a staff role.
  - Otherwise it calls `remove(user, false, context)` and resolves `true`.
- `eraseInactive(user, context)`: hard-deletes via `erase`, but rejects unless `user.deletedBy === 'reaper'`.
- `scheduleOwnDeletion(user, requestedAt, purgeAt, alsoInTransaction?)`:
  - Sets `deletedAt`, `deletedBy: 'owner'` and `purgeAt`.
  - Calls `markSessionsEnded`, which kills all tokens.
  - Saves in a `withTransaction`, together with an optional extra write.
  - It does not go through `remove`, so no admin audit is written. The caller records the owner's audit.
- `restoreOwnAccount(user, now, session)`: calls `userRepository.restoreScheduledDeletion` in the caller's transaction. It resolves `false` if the purge is due or another restore won. Sessions stay dead.
- `eraseScheduledDeletion(user, context, now?)`: the purge job's erase. Its first write is `claimScheduledErasure` (`purgeAt <= now`), so a restore that got there first makes it resolve `false`.
- `findDueScheduledDeletions(now?)`: lists due accounts through `userRepository.findScheduledDeletionsDue`, because the repository isn't published.
- `eraseAgain(userId, erasedAt, context)`: for `ops:reapply-erasures`, re-erases an account on a restored database, keeping the original `erasedAt`.
  - It resolves `null` if the account is missing.
  - Otherwise it returns `{ addresses }`, captured via `erasureSubjectOf` / `addressesOf` before the erase.
- `restoreDeletionState(userId, schedule, context)`: sets or clears the owner-deletion lock from the erasure ledger through `userRepository.setOwnerDeletionState`.
  - It resolves `null` if the user is missing, else whether anything changed.
  - It audits `SYSTEM_USER_DELETION_LOCK_RESTORED` when the lock changed.
- `requireSystemCaller` (private): throws unless `context.caller.system`. It guards `eraseAgain` and `restoreDeletionState`.
- `InTransaction` (private type): a `(session) => Promise<void>` write that joins the lock transaction.

## Relationships
- `./update` (`update`, `SaveHook`) and `./remove` (`remove`, `erase`): the wrapped primitives.
- `../repository` (`userRepository`): all direct persistence, including the claim, restore, due-list and ledger-state methods.
- `./credentials` (`markSessionsEnded`): invalidates sessions on owner deletion.
- `./personal-data-subject` (`erasureSubjectOf`, `addressesOf`): captures the addresses before `eraseAgain`.
- `@modules/access`: provides the access service used for the staff-role check in `softDeleteInactive`.
- `@infrastructure/runtime/database` (`withTransaction`): transaction for `scheduleOwnDeletion`.
- `@infrastructure/observability/audit` (`recordAudit`) and `../audit` (`usersAuditActions`): audit for `restoreDeletionState`.
- `../model` (`UserDocument`), `@types` (`CallerContext`), and `@infrastructure/http/response` (`ResponseSuccess`/`ResponseReject`): types only.

## Notes
- The grace rule (how `purgeAt` is chosen) belongs to `account`; this file only stores the date it is given.
- `eraseInactive` accepts only reaper-deleted rows. An admin soft-delete is meant to stay restorable.
- `restoreDeletionState` exists because `restoreOwnAccount` refuses once `purgeAt` has passed.
- `now` is app time, never the database's clock.
