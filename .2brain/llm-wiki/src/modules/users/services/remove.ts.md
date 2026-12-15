---
source: src/modules/users/services/remove.ts
generated_at: 2026-12-14T12:24:37.652325+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/remove.ts

## Purpose
Implements soft delete, hard delete (erasure), and restore for user accounts. A hard delete runs a transactional cascade of every registered personal-data eraser, deletes the user row, and enqueues an outbox event. Soft delete only stamps `deletedAt`.

## Key elements
- `erase(user, context?, claim?, erasedAt?)`: the hard delete, marked `@internal`.
  - It runs the cascade inside `withTransaction`. An optional `claim` is the first write of the transaction. If it resolves `false`, the erasure is abandoned and `erase` returns `false`.
  - After commit it nudges the outbox, runs the deferred post-erase steps, removes the user's image via `imageStore`, and records an audit row (`SYSTEM_USER_ERASED` or `ADMIN_USER_ERASED`).
  - It returns `true` when this call erased the account.
- `remove(user, hardDelete=false, context?)`: marked `@internal`.
  - A hard delete calls `erase` and returns 200 with `undefined`.
  - A soft delete on an already-deleted user returns 200 with that user unchanged, so DELETE is safe to retry.
  - Otherwise it sets `deletedAt`, calls `markSessionsEnded`, and sets `deletedBy = 'reaper'` when the caller is a system caller. It then saves and records `SYSTEM_USER_SOFT_DELETED` or `ADMIN_USER_SOFT_DELETED`.
- `restoreById(id, context)`:
  - It returns 409 `USER_NOT_DELETED` if the user is not soft-deleted.
  - If `deletedBy === 'owner'`, it delegates to `restoreScheduled`.
  - Otherwise it clears `deletedAt` and `deletedBy`, saves, and records `ADMIN_USER_RESTORED`.
- `removeById(id, hardDelete, context)`: the public entry point. It runs `remove` through `withClearedAccount`, which refuses staff accounts the caller may not manage.
- `runErasureCascade` (private):
  - It builds the erasure subject and runs each eraser from `personalDataErasers()` sequentially, collecting the `AfterErase` callbacks they return.
  - It then calls `deleteJobsMentioning` for the subject's addresses, deletes the user, and enqueues `USER_ERASED` in the same transaction.
- `runAfterErase` (private): runs the deferred callbacks and logs failures without rejecting.
- `restoreScheduled` (private):
  - It cancels an owner-requested deletion while its grace period lasts.
  - It returns 409 `USER_ERASURE_DUE` if `purgeAt` is missing or already past.
  - Otherwise it calls `restoreScheduledDeletion` and announces `USER_DELETION_CANCELED` through `announceInTransaction`.
  - It records the audit row and reloads the user.

## Relationships
- **Persistence**:
  - `userRepository` (`src/modules/users/repository.ts`) does the save, delete, `findById`, and `restoreScheduledDeletion` calls.
  - `withTransaction` (`src/infrastructure/runtime/database.ts`) wraps the cascade.
  - `deleteJobsMentioning` (`src/infrastructure/persistence/job-store.ts`) removes jobs that were held while the broker was down.
- **Erasure hooks**: `personalDataErasers` (`src/modules/users/erasure-registry.ts`) supplies the erasers. `AfterErase` is the type imported from `src/kernel/registry.ts`.
- **Outbox**: `src/kernel/outbox.ts` provides `enqueueOutboxEvent` and `nudgeOutbox` for hard delete, and `announceInTransaction` for restore. The event names `USER_ERASED` and `USER_DELETION_CANCELED` come from `src/modules/users/events.ts`.
- **Audit**: `recordAudit` (`src/infrastructure/observability/audit.ts`) writes the rows, using the action constants from `src/modules/users/audit.ts`.
- **Images**: the `imageStore` adapter (`src/infrastructure/adapters/image-store.ts`) deletes the user's image after commit.
- **Responses and i18n**: `generateSuccess` and `generateReject` (`src/infrastructure/http/response.ts`) build the responses, and `t` (imported from `@infrastructure/i18n`, i.e. `src/infrastructure/i18n/index.ts`) provides the reject messages. `src/infrastructure/i18n/context.ts` is a graph neighbor, but this file's code does not use it directly.
- **Logging**: `src/infrastructure/adapters/logger.ts` logs post-erase failures.
- **Model**: `UserDocument` comes from `src/modules/users/model.ts`.
- **Sibling services**: `markSessionsEnded` (`./credentials`), `withClearedAccount` (`./cleared-account`), and `addressesOf` and `erasureSubjectOf` (`./personal-data-subject`).

## Notes
- Erasers run sequentially on purpose. A `ClientSession` runs one operation at a time, and concurrent use fails with a misleading "sharded cluster" error.
- `runAfterErase` never rejects, because the account is already gone. Each step is caught on its own, and the log is the only signal.
- Hard delete does not check the staff-role guard. `remove` and `erase` are `@internal` so that callers go through `removeById` or the named doors (`softDeleteInactive`, `eraseInactive`, the purge).
- Soft delete bumps the session epoch via `markSessionsEnded`, so a restore does not bring the old tokens back. The account owner must log in again.
- `restoreScheduled` clears the deletion only if `purgeAt > now`. This is the mirror of the purge's claim, so the restore and the purge cannot both win.
- When `context` is absent, no audit row is recorded.
