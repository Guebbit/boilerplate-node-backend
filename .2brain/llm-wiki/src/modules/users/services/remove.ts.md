---
source: src/modules/users/services/remove.ts
source_sha256: 6c1afaaa32f41e64f5cfc147cf86d31a1b7da8c1d9f2222d994c0934103c4f66
context_sha256: dae27ce0930e18a9312115d0bae5ffb482777bcf478dae740536aff31263392e
generated_at: 2026-12-19T06:24:21.644209+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/remove.ts

## Purpose
Implements soft delete, hard delete (erasure), and restore for user accounts. A hard delete runs a transactional erasure cascade across all registered personal-data erasers. Soft delete only stamps `deletedAt`, so it can be undone.

## Key elements
- **`runErasureCascade`** (internal): In one transaction, builds the erasure subject and runs each registered eraser one at a time. It then deletes jobs that mention the subject's addresses, deletes the user row, and enqueues a `USER_ERASED` outbox event. It returns the `AfterErase` callbacks the erasers deferred.
- **`runAfterErase`** (internal): Runs the deferred callbacks after commit. It never rejects, and each failure is caught and logged on its own.
- **`erase(user, context?, claim?, erasedAt?)`**: The hard delete, marked `@internal`.
  - It runs the cascade in `withTransaction`, optionally gated by a `claim` callback that must resolve `true`.
  - After commit it nudges the outbox, runs the deferred work, removes the user's image, and records an audit row.
  - It resolves `false` only when a claim was lost.
- **`remove(user, hardDelete?, context?)`**: Also `@internal`.
  - A hard delete calls `erase`.
  - A soft delete is a no-op if `deletedAt` is already set. Otherwise it sets `deletedAt`, calls `markSessionsEnded`, sets `deletedBy = 'reaper'` for system callers, saves, and audits.
- **`restoreScheduled`** (internal): Cancels an owner-requested deletion while the grace period lasts. It calls `userRepository.restoreScheduledDeletion` conditioned on `purgeAt > now`, and publishes `USER_DELETION_CANCELED` through `announceInTransaction`. It returns 409 `USER_ERASURE_DUE` if the grace has run out.
- **`restoreById(id, context)`**: Undoes a soft delete.
  - It returns 409 `USER_NOT_DELETED` if the user is not deleted.
  - If `deletedBy === 'owner'`, it delegates to `restoreScheduled`.
  - Otherwise it clears `deletedAt` and `deletedBy`, saves, and audits `ADMIN_USER_RESTORED`.
- **`removeById(id, hardDelete?, context)`**: The public entry point. It wraps `remove` in `withClearedAccount`, which judges whether the caller may manage the target account.

## Relationships
- **`../repository`** (`userRepository`): Used for `deleteOne`, `save`, `findById`, and `restoreScheduledDeletion`.
- **`../erasure-registry`**: `personalDataErasers()` supplies the hooks the cascade runs.
- **`../events`**: Provides `USER_ERASED` and `USER_DELETION_CANCELED`.
- **`../audit`**: Provides the `usersAuditActions` for each outcome (`ADMIN_*` or `SYSTEM_*`).
- **`../model`**: Provides the `UserDocument` type.
- **`@kernel/outbox`**: Provides `enqueueOutboxEvent`, `announceInTransaction` and `nudgeOutbox`.
- **`@kernel/registry`**: Provides the `AfterErase` type.
- **`@infrastructure/runtime/database`**: Provides `withTransaction`.
- **`@infrastructure/persistence/job-store`**: Provides `deleteJobsMentioning`.
- **`@infrastructure/adapters/image-store`**: Used to remove the user's image.
- **`@infrastructure/observability/audit`**: Provides `recordAudit`.
- **`@infrastructure/adapters/logger`**: Logs post-erasure failures.
- **`@infrastructure/http/response`**: Provides `generateSuccess` and `generateReject`.
- **`@infrastructure/i18n`**: Provides `t` for the reject messages.
- **Sibling services** (`./credentials`, `./cleared-account`, `./personal-data-subject`): Provide `markSessionsEnded`, `withClearedAccount`, and `erasureSubjectOf`/`addressesOf`.

## Notes
- **Sequential erasers:** They run one at a time on purpose. A `ClientSession` handles one operation at a time, and concurrent use fails with a misleading "sharded cluster" error.
- **Atomic hard delete:** The row, the eraser work, and the `USER_ERASED` outbox event commit together. The outbox retries the third-party deletion, so a crash after commit does not lose it.
- **Best-effort steps after commit:** Deferred work, image removal, and the audit row run after commit. The deferred steps' failures are only logged. `erase` has no catch on `imageStore.remove` or `recordAudit`.
- **Soft delete:** It ends sessions in the same save, so a restore does not bring old tokens back. Restored accounts must log in again.
- **`deletedBy`:** `'reaper'` marks soft deletes by the inactivity reaper, and `'owner'` marks owner-requested deletions. `restoreById` uses it to route owner deletions to `restoreScheduled`.
- **Retries:** `remove` returns 200 without changes for an already soft-deleted user, so `DELETE` is safe to retry.
- **Unpublished helpers:** `remove` and `erase` are marked `@internal` so other code cannot skip the staff-management check in `removeById`.
- **Audit actions:** The caller's `caller.system` flag decides between `SYSTEM_*` and `ADMIN_*` actions.
