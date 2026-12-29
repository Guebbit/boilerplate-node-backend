---
source: src/modules/api-keys/services/owner-changes.ts
source_sha256: 0dc57b0df56de392597d0ca9181a5e1c86be93e046465fbb916b9430a4ceb460
context_sha256: b251ff07658945236efd2dfe66e7e1d0045805a260c3308a364282d46057cd5b
generated_at: 2026-12-29T06:28:20.070954+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/owner-changes.ts

## Purpose
Defines what happens to API keys when their owner's account changes. Keys outlive the owner and keep their fixed rules and keep working (a ban aside). The people who manage keys are mailed a "replace" notice instead. The handlers are fed by the `users` events that `module.ts` subscribes to. They run from the outbox, so a duplicate delivery sends a duplicate mail.

## Key elements
- **`ownerLeft(userId, reason)`** finds every live key the account created (`apiKeyRepository.findActiveByOwner`) and calls `notifyReplace(key, reason)` for each. `reason` is a `KeysReplaceReason`.
- **`ownerRoleChanged(userId)`** loads the owner (`userService.getById`) and their live keys. If the owner doesn't exist, it does nothing. Otherwise it groups the keys by tenant and computes the rules the owner holds in each tenant. For each key that carries a rule the owner no longer holds, it calls `notifyReplace(key, 'owner-demoted')`.
- **`rulesHeldBy(owner, tenant)`** (private) returns the set of literal rules a person holds in a tenant, using the same check key creation makes. It combines the role's rules from `accessService.rolesOf` with the audience's rules (audience is based on whether `verifiedAt` is set). It builds a caller with `assembleCaller` and reads the result with `heldRules`. The authenticator app is ignored.
- **`outgrowsItsOwner(key, held)`** (private) returns true if any of the key's `permissions` is a valid rule id (`isRuleId`) that is not in the held set.

## Relationships
- **`../repository`** (`apiKeyRepository`) supplies the live keys for an owner.
- **`./notices`** (`notifyReplace`) sends the replace notice for each affected key.
- **`../emails`** supplies the `KeysReplaceReason` type.
- **`../model`** supplies the `ApiKeyDocument` type.
- **`@kernel/ability`** supplies `heldRules`.
- **`@kernel/permissions`** supplies `assembleCaller`, `isRuleId`, `keysInScope` and `audienceOf`.
- **`@modules/access`** (`accessService.rolesOf`) supplies the owner's tenant role.
- **`@modules/users`** supplies `userService` and the `UserDocument` type.
- **`module.ts`** subscribes to the `users` events and calls these handlers.

## Notes
- Delivery is not de-duplicated here. Replaying an event mails again.
- A role change that still covers all of a key's rules sends nothing for that key.
- `ownerRoleChanged` always uses the reason `'owner-demoted'`.
- Rule checks are per tenant. Each key is compared only against the owner's rules in its own tenant.
