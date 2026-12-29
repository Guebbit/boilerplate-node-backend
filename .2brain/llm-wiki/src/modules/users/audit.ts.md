---
source: src/modules/users/audit.ts
source_sha256: 4b5b5e840893a135b4a76183be132036acb405a658c8782568dcfdcbfb88c0d9
context_sha256: 70a8d1f2479cd03ef052c77443b1d320851454911b3e3b94e3098ba55ff831e0
generated_at: 2026-12-29T06:34:24.574553+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/audit.ts

## Purpose
Declares the audit action vocabulary owned by the `users` module and registers it into the app-wide `AuditActionMap` type through module augmentation. Each module declares its own actions this way rather than sharing a central enum (see `modules/account/audit.ts`). Most actions are `admin.`-prefixed because they cover admin-facing writes to the user record. What a person does to their own account belongs to the `account` module's vocabulary.

## Key elements
- `usersAuditActions` is a `const` object mapping action keys to string values:
  - `ADMIN_USER_VIEWED` (`admin.user.viewed`) is staff opening one account's detail. It covers the personal-data read, not the list.
  - `ADMIN_USER_CREATED` (`admin.user.created`) and `ADMIN_USER_UPDATED` (`admin.user.updated`).
  - `ADMIN_USER_SOFT_DELETED` (`admin.user.soft_deleted`), `ADMIN_USER_ERASED` (`admin.user.erased`) and `ADMIN_USER_RESTORED` (`admin.user.restored`). Erasure is kept separate from soft delete so the trail can show whether an erasure request was discharged. Only the hard path scrubs the record.
  - `SYSTEM_USER_SOFT_DELETED` (`system.user.soft_deleted`) is a job's soft delete, such as the inactivity reaper's or the lock of an unconfirmed address (`metadata.reason: 'unverified'`).
  - `SYSTEM_USER_ERASED` (`system.user.erased`) is a hard delete with no human actor, from the inactivity reaper or from erasing an unconfirmed address.
  - `SYSTEM_USER_DELETION_LOCK_RESTORED` (`system.user.deletion_lock_restored`) is written when `ops:reapply-erasures` sets or clears an owner's deletion lock on a restored database.
  - `ADMIN_USER_BANNED` (`admin.user.banned`) and `ADMIN_USER_UNBANNED` (`admin.user.unbanned`).
- `declare module '@infrastructure/observability/audit'` adds `users` to `AuditActionMap`. Its type is the union of all values of `usersAuditActions`.

## Relationships
This file is declarations only, with no imports. Its neighbors are the consumers that emit these actions, plus tests:
- `services/activation.ts`: `deactivate` writes the ban action, not the PUT.
- `services/create.ts`, `services/update.ts`, `services/remove.ts`, `services/unverified.ts`, `services/own-account.ts` and `controllers/get-user.ts` sit in the audit-emitting paths for create, update, delete and erase, unverified-account cleanup, and the detail view.
- `module.ts` is the module wiring.
- `tests/integration/service.test.ts`, `unverified.test.ts` and `update-audit.test.ts` are integration tests in the same module.
- It augments `@infrastructure/observability/audit`. `audit-logs/model.ts` types `action` as a widened `string`.

## Notes
- Don't rename an action value casually. `audit-logs/model.ts` widens `action` to `string` so a renamed action does not invalidate stored history.
- Bans are their own action rather than an `ADMIN_USER_UPDATED`, so history can answer "was this account banned" without diffing row revisions.
- `system.*` actions mean no person was at the keyboard. `admin.*` actions are staff-initiated.
- Further context is in `docs/modules/users.md#the-pipeline`.
