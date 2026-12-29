---
source: src/modules/users/services/remove.ts
source_sha256: 3102910ebe4da0eeb059ddb0cc9d0f104e4adbff6806dfb15d47dd19e7fc6b28
context_sha256: dae27ce0930e18a9312115d0bae5ffb482777bcf478dae740536aff31263392e
generated_at: 2026-12-29T06:37:22.608114+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/remove.ts

## Purpose
Implements soft delete, hard delete (erasure), and restore for user accounts. A hard delete runs a transactional erasure cascade across every module's registered personal-data eraser. Soft delete and restore are reversible state changes on the user document.

## Key elements
- `runErasureCascade` (internal): inside one `ClientSession`, builds the erasure subject, runs every eraser from `personalDataErasers()` sequentially, deletes jobs mentioning the subject's addresses, deletes the user row, and enqueues a `USER_ERASED` outbox event. It returns the `AfterErase` callbacks the erasers deferred.
- `runAfterErase` (internal): runs the deferred callbacks after commit. It never rejects. Each failure is caught and logged on its own.
- `erase(user, context?, claim?, erasedAt?)` (exported, `@internal`): the hard delete. It runs the cascade in `withTransaction`, with an optional `claim` as the first write. If the claim resolves `false`, the erasure is abandoned and `erase` returns `false`. After commit it nudges the outbox, runs the deferred work, removes the user's image, records an audit row, and returns `true`.
- `remove(user, hardDelete = false, context?)` (exported, `@internal`): with `hardDelete` it calls `erase`. Otherwise it soft-deletes: it sets `deletedAt`, sets `deletedBy = 'reaper'` for system callers, bumps the session epoch, saves, emits `USER_REMOVED`, and records an audit row. Soft-deleting an already-deleted user returns the user as a success, so the call is safe to retry.
- `restoreScheduled` (internal): cancels an owner-requested deletion while the grace period lasts. It calls `userRepository.restoreScheduledDeletion` conditionally on `purgeAt > now` and emits `USER_DELETION_CANCELED`. Otherwise it returns 409 `USER_ERASURE_DUE`.
- `restoreById(id, context)` (exported): wraps the work in `withClearedAccount`. It returns 409 `USER_NOT_DELETED` if the user is not deleted. Owner-initiated deletions go to `restoreScheduled`. Otherwise it clears `deletedAt`/`deletedBy`, resets the inactivity and unverified-account reaper fields, sets `lastActiveAt`, saves, and records `ADMIN_USER_RESTORED`.
- `removeById(id, hardDelete, context)` (exported): fetches the user, refuses a staff account the caller may not manage, then delegates to `remove`. The rest of its body is not shown.

## Relationships
- **`../repository`**: `userRepository` handles `deleteOne`, `save`, `findById` and `restoreScheduledDeletion`.
- **`../erasure-registry`**: `personalDataErasers()` supplies the hooks the cascade runs.
- **`../events`**: supplies `USER_ERASED`, `USER_REMOVED` and `USER_DELETION_CANCELED`.
- **`../audit`**: `usersAuditActions` gives the audit action names. They differ for system callers and admin callers.
- **`../model`**: provides the `UserDocument` type.
- **`@kernel/outbox`**: `enqueueOutboxEvent`, `announceInTransaction` and `nudgeOutbox` commit events with the DB change and trigger delivery.
- **`@kernel/registry`**: provides the `AfterErase` type.
- **`@infrastructure/runtime/database`**: `withTransaction` supplies the session.
- **`@infrastructure/persistence/job-store`**: `deleteJobsMentioning` purges held jobs.
- **`@infrastructure/adapters/image-store`**: `imageStore.remove` deletes the user's image after erasure.
- **`@infrastructure/observability/audit`**: `recordAudit` writes the audit rows.
- **`@infrastructure/adapters/logger`**: logs post-erasure failures.
- **`@infrastructure/http/response`**: `generateSuccess` and `generateReject` build the responses.
- **`@infrastructure/i18n`**: `t` translates the reject messages.
- **Sibling services**: `./credentials` (`bumpSessionEpoch`), `./cleared-account` (`withClearedAccount`) and `./personal-data-subject` (`erasureSubjectOf`, `addressesOf`).

## Notes
- The cascade runs sequentially on purpose. A `ClientSession` runs one operation at a time, and concurrent use fails with a misleading "sharded cluster" error.
- Post-commit steps (deferred erasers, image removal, audit) cannot fail the erasure, because the account is already gone. Only the log records their failures.
- `erase` and `remove` are marked `@internal`. They skip the staff-management check, so callers should go through `removeById` or the named doors.
- Soft delete bumps the session epoch in the same transaction. A restore does not bring old sessions back.
- Only the reaper's own soft delete is marked `deletedBy = 'reaper'`. Restore clears the reaper bookkeeping so the next run does not immediately re-lock the account.
