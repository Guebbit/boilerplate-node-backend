---
source: src/modules/users/services/update.ts
source_sha256: 4e51541d672fa7cf1cf5a210e923e473411ba3e209aa2f8a4ad15f8357a632e7
context_sha256: 51ff38c4b91b80eeed42d5928fd291dfbb4a5d099320d6a6e7bbe377d5bc7b92
generated_at: 2026-12-14T12:25:41.487295+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/update.ts

## Purpose
Admin-side user update service. It assigns changed fields onto a loaded user document, saves the document in a transaction, reacts to the save (old avatar cleanup, outbox announcement, image-pending enqueue), and records an audit row for admin edits. Like the other services here, it returns a result envelope (`ResponseSuccess`/`ResponseReject`) instead of throwing.

## Key elements
- `update(user, data, alsoInSave?)` — exported but marked `@internal`. It is the shared step beneath `updateById` and `updateOwnProfile`. Without the staff-role check that `updateById` adds, a sibling could edit a staff account.
  - `data` is typed from `UpdateUserByIdRequest` minus `role`, plus an optional `analyticsConsent` boolean. Consent is deliberately absent from the admin contract, because only the data subject sets it. It arrives from `account`'s `updateProfile`.
  - Assigns `username`, `locale`, `phone`, `website` and the image fields. An absent key leaves the field alone. `null` clears locale, website and phone. Phone is encrypted with `encryptPii` using `phoneAad(user.id)`.
  - Updates `analyticsConsent` and `analyticsConsentAt` only when the consent is first given or its value differs from the stored one.
  - After the save, it calls `nudgeOutbox()` if any personal-data field changed.
- `updateById(id, data, context)` — the public admin entry point. It runs `withClearedAccount(id, context, ...)` and then `applyUpdate`. It uses the plain finder, so the pending email address and credentials stay unloaded.
- `SaveHook` — exported type `(session) => Promise<unknown>`. It is another write that joins the update's transaction. `account` uses it to write an outbox row beside a profile edit.
- `rectifiedFields` (private) — works out which of `username`, `phone`, `website` and `imageUrl` actually change, so a PUT that resends stored values announces nothing (GDPR Art. 19). It compares phone plaintexts via `readablePhone`, since the stored value is encrypted under a random IV. It must be called before the change-set is assigned.
- `announcing` (private) — wraps the caller's hook with an `enqueueOutboxEvent(USER_PROFILE_CHANGED, { userId, changed }, user.id, session)` call when fields changed. The caller's hook runs first.
- `saveInTransaction` (private) — runs the repository's `save` inside `withTransaction`, then the hook. It calls `rearmPrecondition()` on each attempt, so a retry after a transient conflict re-checks `If-Match`.
- `saveThenClean` (private) — saves, then removes the replaced avatar from the image store, then calls `enqueueIfPending(saved)` and `generateSuccess`.
- `applyUpdate` (private) — computes audit metadata with `userAuditChanges` before the update. If the update succeeds, it calls `recordAudit` with `ADMIN_USER_UPDATED`, target type `user` and the user id.

## Relationships
- `infrastructure/http/response` — `generateSuccess` and the `ResponseSuccess`/`ResponseReject` types.
- `infrastructure/security/pii-encryption` — `encryptPii` for the phone.
- `infrastructure/adapters/image-store` — `applyImageWriteback` captures the old url and applies the image change. The module's `imageStore` is used to delete the old file after commit.
- `infrastructure/persistence/changes` — `clearedOrValue` turns `null` into an unset.
- `infrastructure/persistence/versioning` — `rearmPrecondition` for retried transactions.
- `infrastructure/runtime/database` — `withTransaction`.
- `infrastructure/observability/audit` and `modules/users/audit` — `recordAudit` with `usersAuditActions`.
- `kernel/outbox` — `enqueueOutboxEvent` and `nudgeOutbox`. `modules/users/events` supplies `USER_PROFILE_CHANGED` and `UserChangedField`.
- `modules/users/model` — `UserDocument` and `phoneAad`.
- `modules/users/repository` — `userRepository` supplies the `save` call that persists the document.
- `modules/users/presenter` — `readablePhone`.
- `./audit-changes` — `userAuditChanges` builds the audit metadata.
- `./cleared-account` — `withClearedAccount` loads the account and applies the staff-role protection.
- `./image` — `enqueueIfPending` runs after a save.

## Notes
- The ordering is deliberate. `rectifiedFields` and `userAuditChanges` read the document before `update` assigns onto it.
- Image cleanup, `nudgeOutbox` and `enqueueIfPending` all run after the commit, so they only see durable data.
- The outbox row commits in the same transaction as the document, so the announcement and the rectification succeed or fail together.
- The audit row is written only for the admin path (`applyUpdate`). A direct `update` call, such as from `account`, records none here.
