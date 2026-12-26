---
source: src/modules/api-keys/services/owner-changes.ts
source_sha256: bda18a989f43974123980494f638d1e9f67afad3d69ccb036b0290c689ff2ac2
context_sha256: b251ff07658945236efd2dfe66e7e1d0045805a260c3308a364282d46057cd5b
generated_at: 2026-12-25T00:17:02.009338+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/owner-changes.ts

## Purpose
Defines what happens to API keys when their owner's account changes. Keys outlive the owner and keep working (a ban aside), and the people who manage keys are mailed a "replace" notice. The functions are fed by the `users` events that `module.ts` subscribes to and run from the outbox, so a duplicate delivery sends a duplicate mail.

## Key elements
- `ownerLeft(userId, reason)` loads every live key the account created (`apiKeyRepository.findActiveByOwner`) and calls `notifyReplace(key, reason)` for each. `reason` is a `KeysReplaceReason`.
- `ownerRoleChanged(userId)` loads the owner (`userService.getById`) and their live keys. It groups the keys by tenant and works out which rules the owner still holds in each tenant. It then sends `notifyReplace(key, 'owner-demoted')` for each key that carries a rule the owner no longer holds. It does nothing if the user isn't found.
- `rulesHeldBy(owner, tenant)` (private) rebuilds the literal rules the owner holds in a tenant, using the same check as key creation:
  - It reads the owner's role with `accessService.rolesOf`.
  - It calls `keysInScope` with the role, the `'tenant'` scope and `audienceOf({ verified })`. The audience comes from `owner.verifiedAt`.
  - It passes the result through `assembleCaller` and `heldRules`.
  - The authenticator app is ignored.
- `outgrowsItsOwner(key, held)` (private) is true when any of the key's `permissions` is a valid rule id (`isRuleId`) that isn't in the held set.

## Relationships
- `src/kernel/ability.ts` provides `heldRules`.
- `src/kernel/permissions.ts` provides `assembleCaller`, `isRuleId`, `keysInScope` and `audienceOf`.
- `src/modules/access/index.ts` (and its `services/index.ts`) is where `accessService` is imported from. It is used to read the owner's per-tenant role.
- `src/modules/users/index.ts` provides `userService` and the `UserDocument` type (the type is defined in `src/modules/users/model.ts`).
- `src/modules/api-keys/repository.ts` provides `apiKeyRepository`, used to find the owner's live keys.
- `src/modules/api-keys/model.ts` provides the `ApiKeyDocument` type.
- `src/modules/api-keys/emails.ts` provides the `KeysReplaceReason` type.
- `src/modules/api-keys/services/notices.ts` provides `notifyReplace`, which does the actual notifying.
- `src/modules/api-keys/module.ts` subscribes to the `users` events that call these exports.

## Notes
- Delivery is not idempotent. Because handlers run from the outbox, a redelivered event mails again.
- A role change that keeps every rule of a key sends nothing for that key.
- Rules are compared as literal rule ids. Entries in `permissions` that aren't valid rule ids are skipped.
- `rulesHeldBy` runs once per distinct tenant among the live keys.
