---
source: src/modules/users/audit.ts
generated_at: 2026-12-14T12:15:34.503585+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/audit.ts

## Purpose
Declares the audit action names the users module emits and registers them into the app-wide `AuditActionMap` type through module augmentation, rather than using a shared enum. Most actions are prefixed `admin.` because they are admin-facing writes to the user record. Actions a person takes on their own account belong to the `account` module's vocabulary.

## Key elements
- `usersAuditActions` is a `const` object mapping action keys to dotted string values:
  - Admin actions:
    - `ADMIN_USER_VIEWED` (`admin.user.viewed`): staff opened one account's detail, as opposed to the list.
    - `ADMIN_USER_CREATED` (`admin.user.created`).
    - `ADMIN_USER_UPDATED` (`admin.user.updated`).
    - `ADMIN_USER_SOFT_DELETED` (`admin.user.soft_deleted`).
    - `ADMIN_USER_ERASED` (`admin.user.erased`): the hard path, which scrubs the record.
    - `ADMIN_USER_RESTORED` (`admin.user.restored`).
    - `ADMIN_USER_BANNED` (`admin.user.banned`).
    - `ADMIN_USER_UNBANNED` (`admin.user.unbanned`).
  - System actions:
    - `SYSTEM_USER_SOFT_DELETED` (`system.user.soft_deleted`): the inactivity reaper's soft delete.
    - `SYSTEM_USER_ERASED` (`system.user.erased`): the inactivity reaper's hard delete.
    - `SYSTEM_USER_DELETION_LOCK_RESTORED` (`system.user.deletion_lock_restored`): `ops:reapply-erasures` set or cleared an owner's deletion lock on a restored database.
- `declare module '@infrastructure/observability/audit'` adds a `users` entry to `AuditActionMap`. Its type is the union of all values in `usersAuditActions`.

## Relationships
The file contains no imports. It relates to other files only through the comments in it and through the module augmentation.
- `src/modules/users/services/activation.ts`: per the comments, its `deactivate` writes `ADMIN_USER_BANNED`, not the PUT (update) path.
- `@infrastructure/observability/audit`: this is the module being augmented.
- The other graph neighbors (`src/modules/users/controllers/get-user.ts`, `src/modules/users/services/create.ts`, `src/modules/users/services/update.ts`, `src/modules/users/services/remove.ts`, `src/modules/users/services/own-account.ts`, `src/modules/users/module.ts`, and the integration tests `src/modules/users/tests/integration/service.test.ts` and `src/modules/users/tests/integration/update-audit.test.ts`) are related through the dependency graph. The file's content does not show how they use these constants.

## Notes
- Hard erase and soft delete are separate actions. This lets the audit trail show whether an erasure request was actually discharged, because a soft delete is a restore waiting to happen.
- Ban and unban are separate from `ADMIN_USER_UPDATED`. This lets history answer "was this account banned" without diffing two revisions of the row.
- The reaper's actions use the `system.` prefix because nobody is at the keyboard.
- The comments say the audit-logs model types `action` as a widened `string`, so a renamed action does not invalidate stored history.
- The comments point to `modules/account/audit.ts` for the reasoning behind augmentation.
- The file's `@see` tag points to `docs/modules/users.md#the-pipeline`.
