---
source: src/modules/api-keys/services/resolver.ts
source_sha256: 0c49fc6678f15aa931de2be34c344a7a0d772eb8256efe20941f62c1c14168c5
context_sha256: edc5ff2a45e3bde2c907abf0dac97451b975120659c15c1954d27dd1342520aa
generated_at: 2026-12-14T11:46:50.877404+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/resolver.ts

## Purpose
Implements the `CredentialResolver` that the api-keys module installs into `src/kernel/authentication.ts`. It turns a presented `sk_...` bearer token into the `Caller` it names. The caller is re-floored against the key minter's *current* permissions on every request. `module.ts` only registers the result (from `onRegistered`). The resolution logic lives here.

## Key elements
- **`fromBearerToken(token)`** (exported) is the verify path. It runs these steps:
  1. Parse the token. A bad token gives `{ miss: 'malformed' }`.
  2. Look up the active key by its public prefix.
  3. Compare the hash with `verifyApiKey`. A mismatch gives `invalid_signature`.
  4. Load the minter's current caller.
  5. Fire-and-forget "last used" stamps.
  6. Intersect the key's stored permissions with the minter's currently held rules.
  7. Union the result with the stranger baseline.
  8. Return `{ ok: { caller, credentialId } }`.

  Every refusal resolves to a `{ miss }`. Nothing throws.
- **`currentCallerOf(apiKey)`** (private) loads the minter with `userService.findAuthenticatableById`. It returns `undefined` if the minter is banned, soft-deleted or gone. Otherwise it gets their roles for the key's tenant from `accessService.rolesOf` and builds a tenant `Caller` with `keysInScope` and `assembleCaller`. The staff role counts only if `authenticatorEnabledAt` is set. It also returns the user's `lastApiKeyUseAt`.
- **`missFor(token, prefix)`** (private) runs when no active key is found. It looks up the key with `findAnyByPrefix`. If the key is missing or the secret doesn't match, it returns `invalid_signature`. If the secret matches a retired row, it returns `revoked` (with `credentialId`) or `expired` (without one).
- **`LAST_USED_THROTTLE_MS`** is 60 seconds. It is the minimum gap between `lastUsedAt` writes for a key.

## Relationships
- **`src/kernel/authentication.ts`**: supplies the `Resolution` and `ResolvedCredential` types. `resolveCredential` there expects the `{ miss }` / `{ ok }` outcomes.
- **`src/kernel/permissions.ts`**: supplies `keysInScope`, `isRuleId` and `assembleCaller`.
- **`src/kernel/ability.ts`**: supplies `heldRules`, which reads the rules the CASL ability was built from.
- **`src/modules/access/index.ts`**: exports `accessService`, whose `rolesOf` supplies the minter's roles.
- **`src/modules/users/index.ts`**: exports `userService`, whose `findAuthenticatableById` loads the minter and whose `touchApiKeyUse` stamps the minter as active.
- **`src/modules/api-keys/repository.ts`**: `findActiveByPrefix`, `findAnyByPrefix` and `touchLastUsed`.
- **`src/modules/api-keys/credentials.ts`**: `verifyApiKey`, `parseApiKeyToken` and `displayIdOf`.
- **`src/modules/api-keys/model.ts`**: the `ApiKeyDocument` type.
- **`src/infrastructure/adapters/logger.ts`**: used to warn when a background stamp fails.
- **`src/types/index.ts`** (`Caller`): the caller type returned in the resolution.
- **`src/modules/api-keys/module.ts`**: registers `fromBearerToken` with the kernel.

## Notes
- A key's stored permissions are never trusted on their own. Only rules that pass `isRuleId` and are still held by the minter survive. The check is on literal rules, so a minter who now has only own-rows `read:Note` does not pass for a key minted with `display:Note`.
- The final permissions always include the `keysInScope(null, 'tenant')` baseline, so a key never holds less than an anonymous stranger.
- The miss reasons are designed so a guessed prefix looks the same as a never-minted one. `revoked` and `suspended` expose `credentialId` because the secret matched.
- A suspended minter (banned, deleted or erased) is detected before anything is stamped. An unban or restore brings their keys back unchanged.
- The key stamp and the minter stamp are not awaited. Rejections are logged with `logger.warn`. The key stamp is throttled in memory against the loaded `lastUsedAt`. The minter stamp is throttled by `userService` using the loaded `lastApiKeyUseAt`. In-flight requests may each still write once.
