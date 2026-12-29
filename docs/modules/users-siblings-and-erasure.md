---
type: concept
audience: [developer]
---

# Sibling doors and erasure

What other modules may call on users, and the difference between a soft delete and an erasure.

## The doors a sibling module may use {#the-doors-a-sibling-module-may-use}

A sibling reaches `users` through two objects, and the second is for one module only:

| Object               | Where                                          | Who may import it                              |
| -------------------- | ---------------------------------------------- | ---------------------------------------------- |
| `userService`        | the barrel, `@modules/users`                   | any module, except `account` (lint refuses it) |
| `accountUserService` | `@modules/users/friends/account` (`@internal`) | `account` only (and tests)                     |

`userService` holds what other modules really use: `search`, `getById`, `staffContacts`,
`findAuthenticatableById`, the staff admin writes (`create`, `updateById`, `activate`, `deactivate`,
`removeById`, `restoreById`, `assignUserRole`,
`revokeUserRole`, which check role or grant protection themselves) and the shapers `toAccount`,
`toUserContract`, `toUserListItems`. `accountUserService` holds every step `account` calls (the doors
below, credentials, sign-up, the OAuth link, the reaper's reads); they trust that `account` checked.
`getById`, `findAuthenticatableById` and `toAccount` are the same functions under both names.
`account` cannot import `userService`, so a new `account`-only function can only go in its own
object; publishing one is a deliberate step for another module. See
[Published language](../understand/strategic-ddd.md#_5-published-language-—-the-barrel).

Two writes skip the ban check and the staff protection the admin routes enforce: the raw `update`
and `remove`. Both are `@internal` and never leave the module. `account` reaches the record through
named doors instead, each narrower than the write beneath it:

| Door                     | Who calls it                      | What it cannot do                                                                      |
| ------------------------ | --------------------------------- | -------------------------------------------------------------------------------------- |
| `updateOwnProfile`       | the owner, `PUT`/`PATCH /account` | take `active` or `role`: a profile edit cannot ban its own account                     |
| `scheduleOwnDeletion`    | the owner, `DELETE /account`      | erase anything: it locks the row, stamps `purgeAt` and moves the session epoch         |
| `restoreOwnAccount`      | the owner, by link or at sign-in  | restore a row past `purgeAt`, or one the owner did not schedule (a conditional update) |
| `eraseScheduledDeletion` | the purge job                     | erase a row not yet due: its first write is a claim on `purgeAt <= now`, else `false`  |
| `softDeleteInactive`     | the inactivity reaper             | take an account never warned (rejects), or one that holds a staff role (`false`)       |
| `eraseInactive`          | the inactivity reaper             | erase a row the reaper did not soft-delete itself (rejects)                            |
| `lockUnverified`         | the unconfirmed-account job       | lock an account confirmed or closed meanwhile, or one holding a staff role (`false`)   |
| `eraseUnverified`        | the unconfirmed-account job       | erase a row the job did not lock itself: its first write is a claim (`false`)          |
| `endUnverifiedClock`     | a proof of the address            | open any lock but the job's own                                                        |

The purge, inactivity and unconfirmed-account rows are job steps, not routes: a refusal they can reach by a race resolves `false`, and one only
misuse can reach rejects, so none of them answers an HTTP error and none has an error code.

The state itself is the proof: an owner-scheduled row carries `deletedBy: 'owner'` and a `purgeAt`,
as a reaper row carries `deletedBy: 'reaper'`. No rank check applies, so a staff member may delete
and later be erased like anyone else. The purge hands a system context, so the trail says
`system.user.erased`, not an admin erase.

`updateById` and `removeById` stay the doors for an admin: they load by id and ask first.

`staffContacts(ids)` is the read a staff notice makes of the members it found: of those ids, the
accounts that are live, enabled and have an authenticator app armed, with their address and
language. An account without an app has its staff role withheld, so it could not act on the notice
and is left out; so is a banned or deleted one.

## Soft delete vs. erasure {#soft-delete-vs-erasure}

`DELETE /users/:id` soft-deletes by default — `deletedAt` is stamped, the account's sessions are
revoked (the [session epoch](./account-sessions.md#the-session-epoch) moves in the same transaction, as it
does when the account is deactivated, so a restore or an activation never revives an old token), and a
repeated `DELETE` changes nothing. `POST /users/:id/restore` undoes it; the owner
signs in again. `?hardDelete=true` is the one that runs every module's `personalData.erase` hook (the cascade above) and
actually removes the row.

Only the hard path **discharges an Art. 17 erasure request**. The audit trail says
so explicitly: a soft delete emits `admin.user.soft_deleted`, a hard one `admin.user.erased` — two
actions rather than one `admin.user.deleted`, so "was this request actually closed out" is
answerable from the log alone, not from remembering which flag an admin clicked.

The legal points on this page are [engineering notes](../understand/data-protection.md#what-this-page-is-not): a legal expert must
confirm them.

[`access`](./access.md#when-the-account-is-erased) is one of the modules in that cascade: the account's roles, tenant and platform, leave in the same
transaction as the row, so a failed erasure takes no role from an account that stays.

Every erase hook receives the **subject** (`userId`, `email`, `emailVerified`, built once by
`personalDataSubjectOf` from the stored account), not just the id: a module that also matches rows
by address, as `tasks` does, needs the address and whether it was proven. An
**erasure's** subject also carries `pendingEmail` and `previousEmail` when the account has them; an export's
never does, because nobody proved the pending address. The cascade still writes exactly one `user.erased`
outbox row per erasure, inside the same transaction.

After the module hooks, the cascade runs one step of its own: it deletes the **held jobs** (`jobs`, the
fallback queue used while the broker is down) that mention any of the subject's addresses, of every status
including `dead`. A mail job carries an address and no user id, so no module hook can find it, and the match is
on the whole payload (`to`, `replyTo`, the template data), with addresses compared normalised.
`ops:reapply-erasures` repeats the sweep once at its end, for jobs the restore's own outbox re-send created
([the runbook](../operate/backups-restoring.md#erasures-after-a-restore)).

A module's erase hook may hand back work to run once the transaction has committed (`AfterErase`):
anything that is not a database write, so a rollback could not undo it.
A failing step is logged and never turns a committed erasure into an error.

A third kind of soft delete is the **owner's own**: `DELETE /account` stamps `deletedAt` (the request
time), `deletedBy: 'owner'` and `purgeAt`, and the account is erased by the `reap:scheduled-deletions`
job once `purgeAt` passes ([the grace](../understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month)).
Staff see it in the list (`User.purgeAt`, "erases on {date}") and may restore it with
`POST /users/{id}/restore` while `purgeAt` is ahead, the same `delete:User` key as any restore. Past
it the answer is 409 `USER_ERASURE_DUE` and `actions.restore` is false. The restore commits with the
outbox event `user.deletion_canceled`; `account` drops the restore link and tells the owner staff did
it. There is no reason field: the audit row records who.

A fourth kind is the lock of an **address nobody confirmed**: `deletedBy: 'unverified'`, made by
`reap:unverified-accounts`, which erases it later
([the rule](../understand/data-retention-accounts.md#never-confirmed-locked-then-erased)). The
confirm link, a corrected address and a finished "Forgot password" open it, and only it. A staff
restore opens it like any other and forgets its dates, so the next run starts a fresh week. Staff see
a deleted account with the Restore button; the security history says who locked it
(`system.user.soft_deleted`, reason `unverified`).

## What this module adds to the data export {#what-this-module-adds-to-the-data-export}

Two sections of `POST /account/export`: `profile` (the account page's own view, so the phone reads
in plain text, plus `purgeAt` while an owner-scheduled deletion is pending and `previousEmail` while
it is stored) and `signInMethods`.
The profile is strict where the account pages are quiet: a stored phone that cannot be read fails
the export and alerts staff, since an Art. 15 copy must never be silently incomplete
([why](./users.md#a-phone-that-cannot-be-read)). The second section exists because a linked provider's own subject id is an online identifier (GDPR Art. 4(1)) and
part of what an access request answers (Art. 15), yet it sits behind `select: false` and so is not
in `profile`.

| Exported                                                      | Never exported                                                 |
| ------------------------------------------------------------- | -------------------------------------------------------------- |
| each linked provider: `provider`, `providerId`, `connectedAt` | a second factor's secret, a code in flight, its delivery state |
| each armed second factor: `method`, `enrolledAt`              | the backup-code digests, the password hash                     |

A factor whose setup was never confirmed has no `enrolledAt`, guards no login, and is left out.

## Read next

- [users](./users.md) — the module's own page
