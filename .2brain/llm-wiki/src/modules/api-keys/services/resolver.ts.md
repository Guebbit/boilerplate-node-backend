---
source: src/modules/api-keys/services/resolver.ts
source_sha256: b207f42debded3e7c9bd97f8feb804d7a82409e0ece62acc3881e42db956af14
context_sha256: 0fea8edaf22f7a20dffe119f36327f4611c9b341c0a41e5ca56aaa8646bde394
generated_at: 2026-12-29T06:28:29.209969+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/resolver.ts

## Purpose
Implements the `CredentialResolver` that the api-keys module installs into `kernel/authentication.ts`. It turns a presented `sk_...` bearer token into the `Caller` the key names. The key acts as itself: its id is the caller id, and its permissions are the ones it was created with, plus the baseline a stranger holds. Only a banned owner suspends it. `module.ts` only registers the result, from `onRegistered`. The resolution logic lives here.

## Key elements
- **`fromBearerToken(token)`** (exported). It returns a `Promise<Resolution<ResolvedCredential>>`. The steps are:
  1. Parse the token with `parseApiKeyToken`. A malformed token resolves `{ miss: 'malformed' }`.
  2. Look up an active key by public prefix. If none is found, it falls back to `missFor`.
  3. Compare the hash with `verifyApiKey`. A mismatch resolves `invalid_signature`.
  4. Read the owner with `userService.getById`. If the owner is not active, it resolves `suspended`, with `credentialId`.
  5. Stamp `lastUsedAt`, throttled and fire-and-forget.
  6. Build permissions and the caller, and return `{ ok: { kind: 'api_key', caller, credentialId } }`.
- **`missFor(token, publicPrefix)`** (internal). It runs when no active key is found. It uses `findAnyByPrefix`. If there is no row or the secret doesn't match, it returns `invalid_signature`. If the secret matches a retired row, it returns `revoked` (with `credentialId`) or `expired` (without one). A guessed prefix therefore can't be told apart from a never-minted one.
- **`LAST_USED_THROTTLE_MS`** (60,000). `touchLastUsed` is called only if `lastUsedAt` is unset or at least this old.

## Relationships
- **`kernel/authentication.ts`**: provides the `Resolution` and `ResolvedCredential` types. `resolveCredential` expects the `{ miss }` outcomes this file returns.
- **`kernel/permissions.ts`**: supplies `isRuleId`, `keysInScope` and `assembleCaller`. The caller is built in `tenant` scope with the key's `tenant`.
- **`../credentials`**: supplies `verifyApiKey`, `parseApiKeyToken` and `displayIdOf`.
- **`../repository`**: supplies `findActiveByPrefix`, `findAnyByPrefix` and `touchLastUsed`.
- **`@modules/users`**: `userService.getById` reads the owner's ban state.
- **`infrastructure/adapters/logger`**: logs a warning if the last-used stamp fails.
- **`module.ts`**: registers the resolver.

## Notes
- No refusal throws. Every failure resolves a `{ miss }` value.
- `revoked` and `suspended` include `credentialId` because the secret matched. `expired` and `invalid_signature` do not.
- The owner lookup uses `getById`, which includes soft-deleted accounts. A deletion request or staff removal does not stop the key. If `createdByUserId` is absent (the account was erased), the owner check is skipped.
- A missing `owner.active` is treated as active.
- A ban check runs before any `lastUsedAt` write, and an unban restores the key.
- Permissions are the key's stored rules filtered by `isRuleId`, unioned with `keysInScope(null, 'tenant')` and deduplicated. They are never re-derived from the owner. The baseline keeps the public storefront visible to keys created for something else.
- Several in-flight requests may each write `lastUsedAt` once when the throttle window ends. The write's rejection is logged, not awaited.
- See `docs/understand/security.md#machine-to-machine-credentials`.
