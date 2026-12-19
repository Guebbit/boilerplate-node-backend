---
source: src/modules/users/audit.ts
generated_at: 2026-12-19T06:23:24.240754+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/audit.ts

## Purpose
Declares the audit action vocabulary owned by the `users` module and registers it into the app-wide `AuditActionMap` type via module augmentation, instead of a shared enum. Most actions are `admin.*` because they are admin-facing writes to the user record. A person acting on their own account falls under the `account` module's vocabulary.

## Key elements
- `usersAuditActions` — a `const` object mapping action keys to string values:
  - `ADMIN_USER_VIEWED` (`admin.user.viewed`) — staff opened one account's detail, not the list.
  - `ADMIN_USER_CREATED` (`admin.user.created`)
  - `ADMIN_USER_UPDATED` (`admin.user.updated`)
  - `ADMIN_USER_SOFT_DELETED` (`admin.user.soft_deleted`)
  - `ADMIN_USER_ERASED` (`admin.user.erased`) — hard delete. It is separate from soft delete so the trail can show whether an erasure request was discharged.
  - `ADMIN_USER_RESTORED` (`admin.user.restored`)
  - `ADMIN_USER_BANNED` (`admin.user.banned`) and `ADMIN_USER_UNBANNED` (`admin.user.unbanned`) — written by `deactivate` in `src/modules/users/services/activation.ts`, not by the PUT.
  - `SYSTEM_USER_SOFT_DELETED` (`system.user.soft_deleted`) and `SYSTEM_USER_ERASED` (`system.user.erased`) — the inactivity reaper's soft and hard deletes.
  - `SYSTEM_USER_DELETION_LOCK_RESTORED` (`system.user.deletion_lock_restored`) — `ops:reapply-erasures` set or cleared an owner's deletion lock on a restored database.
- `declare module '@infrastructure/observability/audit'` — adds `users` to `AuditActionMap`, typed as the union of the values of `usersAuditActions`.

## Relationships
- `src/modules/users/services/activation.ts` (`deactivate`) is the one neighbor this file names as a writer, for the ban action.
- Other neighbors (`src/modules/users/services/create.ts`, `update.ts`, `remove.ts`, `own-account.ts`, `src/modules/users/controllers/get-user.ts`, `src/modules/users/module.ts`) and the integration tests (`service.test.ts`, `update-audit.test.ts`) sit in the same module. The file does not show how they use these actions.
- `@infrastructure/observability/audit` is the augmented module.

## Notes
- The comments say `audit-logs/model.ts` types `action` as a widened `string`. Because of that, renaming a value here does not invalidate stored history.
- The comments point to `modules/account/audit.ts` for why actions are declared by augmentation rather than a shared enum.
- Actions emitted by the system (the reaper, ops tooling) use the `system.` prefix rather than `admin.`, since no person is acting.
- Further reading is at `docs/modules/users.md#the-pipeline`.
