---
source: src/modules/users/services/remove.ts
source_sha256: 4af4a65d079d0db0912895c109052f301c62802633bd225d1dbffddd78e38b38
context_sha256: dae27ce0930e18a9312115d0bae5ffb482777bcf478dae740536aff31263392e
generated_at: 2026-12-25T00:36:35.712930+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/remove.ts

## Purpose
Implements soft delete, hard delete (erasure), and restore for users. A hard delete runs a transactional erasure cascade across every module's registered personal-data eraser. A soft delete only stamps `deletedAt` and revokes sessions.

## Key elements
- `runErasureCascade` (internal): inside one transaction session, builds the erasure subject, runs each `personalDataErasers()` hook **sequentially**, and collects any `AfterErase` callbacks they return. It then deletes jobs mentioning the subject's addresses, deletes the user document, and enqueues a `USER_ERASED` outbox event in the same transaction.
- `runAfterErase` (internal): runs the deferred post-commit callbacks. It never rejects. Each failure is caught and logged on its own, so one failure doesn't skip the others.
- `erase(user, context?, claim?, erasedAt?)` (exported, `@internal`): the hard-delete path. It runs the cascade in `withTransaction`, optionally gated by a `claim` callback. If the claim resolves `false`, nothing is deleted and `erase` returns `false`. After commit it nudges the outbox, runs the deferred steps, removes the user's image, and records an audit row (`SYSTEM_USER_ERASED` or `ADMIN_USER_ERASED`). It returns whether this call erased the account.
- `remove(user, hardDelete=false, context?)` (exported, `@internal`): a hard delete calls `erase`. A soft delete is a no-op that returns success if `deletedAt` is already set. Otherwise it sets `deletedAt`, and sets `deletedBy = 'reaper'` for system callers. Then, in one transaction, it bumps the session epoch, saves the user, and announces `USER_REMOVED`. It records a soft-delete audit row.
- `restoreScheduled` (internal): cancels an owner-requested deletion while its grace period lasts. It calls `userRepository.restoreScheduledDeletion` with a condition on `purgeAt > now`, and announces `USER_DELETION_CANCELED`. It returns 409 `USER_ERASURE_DUE` if the grace has expired or the conditional restore matches nothing.
- `restoreById(id, context)` (exported): undoes a soft delete via `withClearedAccount`. It returns 409 `USER_NOT_DELETED` if the user isn't soft-deleted, and delegates to `restoreScheduled` when `deletedBy === 'owner'`. Otherwise it clears `deletedAt` and `deletedBy`, saves, and records `ADMIN_USER_RESTORED`.
- `removeById(id, hardDelete=false, context)` (exported): loads the account through `withClearedAccount`, which refuses staff accounts the caller may not manage, then delegates to `remove`.

## Relationships
- **Persistence:** `../repository` (`userRepository`: `deleteOne`, `save`, `findById`, `restoreScheduledDeletion`), `../model` (`UserDocument`), `@infrastructure/runtime/database` (`withTransaction`), and `@infrastructure/persistence/job-store` (`deleteJobsMentioning`).
- **Outbox:** `@kernel/outbox` (`announceInTransaction`, `enqueueOutboxEvent`, `nudgeOutbox`) with events from `../events` (`USER_REMOVED`, `USER_ERASED`, `USER_DELETION_CANCELED`).
- **Erasure hooks:** `../erasure-registry` supplies `personalDataErasers()`. `AfterErase` is typed from `@kernel/registry`. `./personal-data-subject` supplies `erasureSubjectOf` and `addressesOf`.
- **Audit:** `@infrastructure/observability/audit` (`recordAudit`) with action names from `../audit`.
- **Sibling services:** `./credentials` (`bumpSessionEpoch`) and `./cleared-account` (`withClearedAccount`).
- **Side effects and responses:** `@infrastructure/adapters/image-store` removes the profile image after erasure. `@infrastructure/adapters/logger` logs failed post-erasure steps. `@infrastructure/http/response` builds the success and reject responses, with messages from `@infrastructure/i18n` (`t`).
- **Error codes:** `@api/error-codes` supplies the reject codes.

## Notes
- The cascade runs sequentially because a `ClientSession` runs only one operation at a time. Concurrent erasers fail with a misleading "sharded cluster" error.
- The `USER_ERASED` outbox event commits with the erasure, so the third-party deletion is retried by the outbox and not lost to a crash after commit.
- Post-commit steps (deferred erasers, image removal, audit) run after the transaction. Their failures are logged and do not undo the erasure. Image removal and the audit write sit in the `.then` chain after `runAfterErase`, so they are not wrapped by that function's per-step catch.
- Soft delete bumps the session epoch in the same transaction, and a restore does not bring sessions back. The owner must log in again.
- The `claim` parameter exists so a scheduled purge can win the erasure against a concurrent restore. The restore's `purgeAt > now` condition mirrors it.
- `remove` and `erase` are unpublished on purpose. Calling them directly skips the staff-management check that `removeById` applies.
- `deletedBy = 'reaper'` is set only on a system caller's soft delete, so that only the reaper's soft deletes may later be hard-deleted by it.
