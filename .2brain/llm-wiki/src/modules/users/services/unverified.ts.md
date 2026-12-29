---
source: src/modules/users/services/unverified.ts
source_sha256: fea39f2eb5dd78d800e93eb156ca113b790a678e614528ee023aa8ba4dcf826c
context_sha256: 6bc449d3f558353c8d86a737f63c0a7322871c99264542630a604317e63c4e9b
generated_at: 2026-12-29T06:37:39.355275+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/unverified.ts

## Purpose
Holds the writes behind the `reap:unverified-accounts` job: reminders, lock and erasure of accounts whose email address was never confirmed. Dates are computed by `account` (which owns the settings), and none of these functions check permissions. The confirm that reopens an account is `endUnverifiedClock` in `./credentials`.

## Key elements
- `forgetUnverifiedClocks(all)`: drops clocks the job may no longer act on. `all` means the job is switched off, so every non-deleted account is affected.
- `findUnverifiedWithoutClock()`: open, unconfirmed customers with no clock yet (filtered through `customersOnly`).
- `startUnverifiedClock(id, clock)`: starts one account's clock from `UnverifiedDates`.
- `findUnverifiedReminderDue(now)`: open, unconfirmed customers whose reminder is due (customers only).
- `claimUnverifiedReminder(id, now, session)`: claims the due reminder inside a session, before its mail is queued. Returns the account (with `pendingEmail`) or `null`.
- `findUnverifiedToLock(now)`: unconfirmed accounts whose lock date has come. Staff are included, and no `customersOnly` filter is applied.
- `lockUnverified(user, eraseAt, context, now)`: locks one account and returns whether this call locked it.
  - A staff account (per `accessService.holdsStaffRole`) is not locked. Its clock is dropped and the call returns `false`.
  - Otherwise, in one outbox transaction, it claims the lock, bumps the session epoch (ending sessions), and announces `user.removed`.
  - If the claim is won, it records a `SYSTEM_USER_SOFT_DELETED` audit entry with reason `unverified`.
- `findUnverifiedToErase(now)`: locked accounts whose erasure date has come (customers only).
- `eraseUnverified(user, context, now)`: erases a locked, unconfirmed account via `erase`. The first write of the transaction is `claimUnverifiedErasure`, so a confirm that got there first wins. Returns whether this call erased it.
- `postponeUnverified(id, until, session)`: moves the lock date later and returns the new date, or `undefined` if the account has no clock.

## Relationships
- `../repository` (`userRepository`): every function delegates to it for the actual queries and claims. `UnverifiedDates` is the type of the clock.
- `./reaper`: provides `customersOnly`, which filters most of the `find*` lists.
- `./remove`: provides `erase`, which `eraseUnverified` uses for hard deletion.
- `./credentials`: provides `bumpSessionEpoch`, used on lock to end sessions. It also holds the confirm path, `endUnverifiedClock`.
- `@modules/access` (`accessService`): used to check for a staff role before locking.
- `@kernel/outbox` (`announceInTransaction`) with `../events` (`USER_REMOVED`): announces removal atomically with the lock.
- `@infrastructure/observability/audit` (`recordAudit`) with `../audit` (`usersAuditActions`): audits the lock.
- `../model` (`UserDocument`) and `@types` (`CallerContext`): types for the accounts and the job's system context.
- `../friends/account` is the caller for these functions. The `@internal` notes say only `account` and the job may use them.

## Notes
- Every function is marked `@internal`. They have no permission checks, so only the job and `account`'s own flows should call them.
- `lockUnverified` deliberately does not go through `remove`. `remove` stamps every system caller `reaper`, and the quiet-accounts job would then erase the account on its own dates.
- The lock and erase functions return a boolean for whether this call won the claim, which makes concurrent runs and confirms safe.
- `now` is app time, never the database's.
