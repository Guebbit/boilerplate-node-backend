---
source: src/modules/api-keys/services/notices.ts
source_sha256: 2de7c86654396633463ee67531c9bbcdd8d4ed8818adde422b86c5830959239f
context_sha256: 1218e53d1d00613baeb8468d4054d74afa27ee7f0d7eeb8ebd7b3f6178d8d98a
generated_at: 2026-12-25T00:16:49.802523+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/notices.ts

## Purpose
Sends the emails that tell the people who manage API keys what happened to one: its owner left or lost rights (a "replace" notice), or a manager revoked it. Sending is fire-and-forget. The state change has already happened, and a briefly unavailable mail queue must not undo it.

## Key elements
- `notifyReplace(key, reason)` asks the tenant's key managers to replace a key.
  - It leaves out the key's owner (`createdByUserId`), who already knows.
  - It logs a warning that names the key if there is nobody to tell.
  - It returns a `Promise<void>` that never rejects. Failures are caught and logged as warnings.
- `notifyRevokedByManager(key, revokerId)` tells the key's owner and all key managers that a manager revoked the key, and who did it.
  - It returns `void` and runs the work unawaited.
  - It builds a recipient map keyed by user id, so each person gets one mail.
  - The owner is included only if their account still exists.
  - The revoker is removed from the recipients.
  - It logs warnings if nobody is left to tell or if anything fails.
- `keyManagersOf(tenant)` (private) finds members holding `ApiKeyManagement` through the access module and resolves them to `StaffContact`s through the users module. Per its doc comment, this narrows the list to people with an authenticator app armed, since their role is withheld without one.
- `send(recipients, build)` (private) calls `build` with each recipient's locale and queues one mail per recipient with `enqueueEmail`.
- `labelOf(key)` (private) formats a key as `name (display id)`, using `displayIdOf(publicPrefix)`.

## Relationships
- `../emails` supplies the message builders `apiKeyReplaceEmail` and `apiKeyRevokedByManagerEmail`, plus the `KeysReplaceReason` type.
- `../credentials` supplies `displayIdOf`, and `../model` supplies the `ApiKeyDocument` type.
- `@modules/access` (the `accessService` export) is used to find the members who hold `ApiKeyManagement`.
- `@modules/users` (the `userService` export and the `StaffContact` type) is used to turn ids into contact details and to look up the revoker and owner.
- `@infrastructure/adapters/mailer` provides `enqueueEmail` and `EmailContent`.
- `@infrastructure/adapters/logger` is used for warnings.
- `@infrastructure/i18n` provides `getDefaultLocale`, the fallback locale for an owner who has none.
- The sibling services `api-keys.ts` and `owner-changes.ts` are in the dependency graph. This file does not import them, so the dependency presumably runs from them to this file.

## Notes
- `enqueueEmail` logs its own failures and never rejects. The `.catch` blocks cover the lookups (managers, users), not the queueing.
- `notifyRevokedByManager` uses `revoker?.username ?? ''`, so the mail is still sent with an empty name if the revoker can't be found.
- The owner's mail locale falls back to `getDefaultLocale()` when `owner.locale` is unset.
- The module doc points to `docs/modules/api-keys.md#who-is-told` for the recipient rules.
