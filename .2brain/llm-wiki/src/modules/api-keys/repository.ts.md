---
source: src/modules/api-keys/repository.ts
source_sha256: 745f78ccce1121cffcfe073f3156b0715ddacf0e000980f0ea15583530ef94b1
context_sha256: 89af918eafa6ac56afe22d75629672ed96aa1e7202fe0c1e140f184da57db929
generated_at: 2026-12-14T11:46:03.275523+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/repository.ts

## Purpose
Data-access layer for the `apikeys` collection. It wraps the shared `createRepository` factory's CRUD and adds API-key-specific queries the factory has no shape for. The most important is the credential-resolve lookup, which filters revoked and expired rows in the query itself so they fail exactly like a key that was never minted.

## Key elements
- `StoredApiKey`: the wire `ApiKey` type minus `status` and `actions`. `status` depends on another collection (whether the minter can still sign in), so `src/modules/api-keys/services/api-keys.ts` adds it after the read.
- `base`: `createRepository(apiKeyModel, …)` using `applyApiKeyTransform`. It has no free-text search. It only allows sorting by `createdAt`, `expiresAt` and `lastUsedAt`.
- `findActiveByPrefix(publicPrefix)`: returns one credential that is not revoked (`revokedAt: null`) and either has no expiry or expires in the future, or `null`.
- `findAnyByPrefix(publicPrefix)`: returns the credential in any state. It is only for explaining why an active lookup missed, never for authenticating.
- `touchLastUsed(id)`: sets `lastUsedAt` to now. It is meant to be fire-and-forget from the resolve path, and it always writes.
- `deleteByUserId(userId, session?)`: deletes every key the user minted, optionally inside a Mongo `ClientSession`. It is used for hard account deletion.
- `findActiveByMinter(userId)`: returns the user's non-revoked, non-expired keys.
- `revokeMany(ids, at)`: sets `revokedAt` only on rows that are still unrevoked, and returns the modified count.
- `mintersOf(ids)`: returns a `Map` of credential id to `createdByUserId`. It projects only that field.
- `apiKeyRepository`: the exported object, which spreads `base` and adds the functions above. It has an explicit type annotation.

## Relationships
- `src/infrastructure/persistence/create-repository.ts` supplies `createRepository` and the `Repository` type.
- `src/modules/api-keys/model.ts` supplies `apiKeyModel`, `applyApiKeyTransform` and `ApiKeyDocument`.
- `src/types/index.ts` supplies `ApiKey`.
- `src/modules/api-keys/services/api-keys.ts` adds `status` to the stored rows, and uses `mintersOf` to learn which minters can still sign in, per the comments in this file.
- `./credentials` defines the public prefix that the prefix lookups take.
- The comments say the credential-resolve path uses `findActiveByPrefix` and `touchLastUsed`, and that the resolver decides how often to touch. The neighbor `src/modules/api-keys/services/resolver.ts` is the likely caller, but this file doesn't confirm it.
- The other services, the presenter and the integration tests listed as neighbors consume this repository. This file doesn't show which functions each one calls.

## Notes
- `{ revokedAt: null }` matches both an explicit null and a missing field, so rows that were never revoked match without an `$exists` clause.
- `revokeMany` filters on `revokedAt: null`, so a key's `revokedAt` records its first revocation and never changes. A key already revoked by a concurrent request is skipped, and its row isn't counted in the return value.
- `findActiveByMinter` leaves out expired keys on purpose, so a "these were revoked" notice doesn't list keys that were already dead.
- `createdByUserId` is stored as a plain string, not converted with `toObjectId`, so it is matched as-is.
- The explicit type annotation on `apiKeyRepository` works around TS7056, as in other modules' repositories (see `src/modules/webhooks/repository.ts`).
