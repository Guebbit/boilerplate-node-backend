---
source: src/modules/users/audit.ts
source_sha256: 1734d3603f383895ddd6c49a8a0c32f23f1e8ea3f202cd4e3ed02048dea4379d
context_sha256: 1b739baec31b82db99572b187e2df76e8ff2e2ac947599d23313f9c865d76f10
generated_at: 2026-12-25T00:32:25.285267+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/audit.ts

## Purpose
Declares the audit action vocabulary owned by the `users` module and registers it into the app-wide audit action type. Actions are declared by module augmentation rather than a shared enum (rationale is in `src/modules/account/audit.ts`). Most are prefixed `admin.` because they are admin-facing writes to the user record. Actions a person performs on their own account belong to the `account` module's vocabulary.

## Key elements
- `usersAuditActions` — a `const` object mapping constant names to action strings:
  - `ADMIN_USER_VIEWED` (`admin.user.viewed`): staff opened one account's detail. This is the read of personal data, not the list.
  - `ADMIN_USER_CREATED` (`admin.user.created`)
  - `ADMIN_USER_UPDATED` (`admin.user.updated`)
  - `ADMIN_USER_SOFT_DELETED` (`admin.user.soft_deleted`)
  - `ADMIN_USER_ERASED` (`admin.user.erased`): kept apart from a plain delete so the trail can show whether an erasure request was discharged. Only the hard path scrubs the record.
  - `ADMIN_USER_RESTORED` (`admin.user.restored`)
  - `SYSTEM_USER_SOFT_DELETED` (`system.user.soft_deleted`): the inactivity reaper's soft delete.
  - `SYSTEM_USER_ERASED` (`system.user.erased`): the reaper's hard delete. It is not `admin.*` because nobody is at the keyboard.
  - `SYSTEM_USER_DELETION_LOCK_RESTORED` (`system.user.deletion_lock_restored`): `ops:reapply-erasures` set or cleared an owner's deletion lock on a restored database.
  - `ADMIN_USER_BANNED` (`admin.user.banned`) and `ADMIN_USER_UNBANNED` (`admin.user.unbanned`): a ban is its own action, written by `deactivate` in `src/modules/users/services/activation.ts`, not by the PUT.
- `declare module '@infrastructure/observability/audit'` — augments `AuditActionMap` with a `users` key. Its type is the union of all values in `usersAuditActions`.

## Relationships
- `src/modules/users/services/activation.ts` writes the ban and unban actions. `deactivate` is named explicitly in the file.
- The other neighbors are the service files (`src/modules/users/services/create.ts`, `update.ts`, `remove.ts`, `own-account.ts`), `src/modules/users/controllers/get-user.ts`, and `src/modules/users/module.ts`. They sit next to this file in the dependency graph, so they are presumably where the actions are emitted or wired. This file does not say which action each one uses.
- `src/modules/users/tests/integration/service.test.ts` and `src/modules/users/tests/integration/update-audit.test.ts` are the integration tests around these actions.
- It augments `@infrastructure/observability/audit`, which supplies the `AuditActionMap` type.

## Notes
- Ban and unban are separate from `ADMIN_USER_UPDATED` so history can answer "was this account banned" without diffing two revisions of the row.
- Soft delete and erase are separate because a soft delete is a restore waiting to happen. Only erasure scrubs the record.
- The `system.*` prefix marks actions taken by automated processes (the inactivity reaper and ops tooling), as opposed to `admin.*`.
- A comment in the file says the audit-logs model types `action` as a widened `string`, so renaming an action does not invalidate stored history.
- A comment in the file points to `docs/modules/users.md#the-pipeline` for further context.
