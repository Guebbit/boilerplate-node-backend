---
source: src/modules/api-keys/services/resolver.ts
source_sha256: 8bacabe10fbb23fc73d8d88781844f0b1b9930c6105d2cddc678f38b3ec12352
context_sha256: 0fea8edaf22f7a20dffe119f36327f4611c9b341c0a41e5ca56aaa8646bde394
generated_at: 2026-12-25T00:17:18.278965+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/resolver.ts

## Purpose
Implements the `CredentialResolver` that the api-keys module installs into `src/kernel/authentication.ts`. It turns a presented `sk_...` bearer token into the `Caller` it names. The key acts as itself: its id is the caller id, and its permissions are the rules it was created with, fixed, plus the baseline a stranger holds. The logic lives here. `module.ts` only registers the result from `onRegistered`.

## Key elements
- **`fromBearerToken(token)`** is the only export. It returns `Promise<Resolution<ResolvedCredential>>`, which is either `{ ok: resolved }` or `{ miss }`. The steps are:
  1. Parse the token with `parseApiKeyToken`. If that fails, the result is `malformed`.
  2. Look up the active key with `apiKeyRepository.findActiveByPrefix`. If none is found, fall back to `missFor`.
  3. Check the secret with `verifyApiKey`. A wrong secret is `invalid_signature`.
  4. Read the owner through the users module. This is skipped if `createdByUserId` is absent. A banned owner (`active === false`) gives `suspended` with a `credentialId`.
  5. Stamp `lastUsedAt`, throttled (see Notes).
  6. Build the permissions and return the resolved credential. This has `kind: 'api_key'`, a caller from `assembleCaller(String(apiKey._id), apiKey.tenant, 'tenant', permissions)`, and `credentialId: displayIdOf(publicPrefix)`.
- **`missFor(token, publicPrefix)`** is internal. It looks the key up with `findAnyByPrefix` to explain why no active key matched. It returns `revoked` (with `credentialId`) or `expired` only if the presented secret matches a retired row. Otherwise it returns `invalid_signature`.
- **`LAST_USED_THROTTLE_MS`** is 60,000 ms. It is the minimum staleness before `lastUsedAt` is stamped again.

## Relationships
- `src/kernel/authentication.ts`: supplies the `Resolution` and `ResolvedCredential` types. `resolveCredential` expects the "no caller" `{ miss }` outcome and never a throw.
- `src/kernel/permissions.ts`: supplies `isRuleId` (filters stored permissions), `keysInScope(null, 'tenant')` (the stranger baseline) and `assembleCaller`.
- `src/modules/api-keys/repository.ts`: `apiKeyRepository` provides `findActiveByPrefix`, `findAnyByPrefix` and `touchLastUsed`.
- `src/modules/api-keys/credentials.ts`: provides `verifyApiKey`, `parseApiKeyToken` and `displayIdOf`.
- `src/modules/users/index.ts`: exports the `userService` used for the owner's ban check (`getById`).
- `src/infrastructure/adapters/logger.ts`: logs a warning when the `lastUsedAt` write fails.
- `src/modules/api-keys/module.ts`: registers this resolver.

## Notes
- Every refusal resolves a `{ miss }` and none throws. A wrong prefix or wrong secret is always `invalid_signature`, so a guessed prefix looks the same as a never-minted one.
- Only `revoked` and `suspended` carry a `credentialId`, because the secret matched. `expired` does not.
- The owner lookup includes soft-deleted accounts, so a deletion request or staff removal does not stop the key. Only a ban does, and an unban restores it.
- If the owner account was erased, there is no owner id and no owner check.
- `touchLastUsed` is fire-and-forget (`void ... .catch(log)`). It runs only after the ban check, so a suspended key is never stamped. It is not atomic, so concurrent requests in the same minute may each write once.
- Permissions are the stored rules (filtered by `isRuleId`) unioned with `keysInScope(null, 'tenant')`. They are not re-derived from the owner. The baseline stops a key from losing public storefront access.
- See `docs/understand/security.md#machine-to-machine-credentials`.
