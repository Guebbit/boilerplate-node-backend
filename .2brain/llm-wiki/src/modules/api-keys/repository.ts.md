---
source: src/modules/api-keys/repository.ts
source_sha256: b6745b9b6fe4bab3f83920495d8e16888d9e827ba8fc731428d7b59d0b3a195d
context_sha256: 70f40ae4de7d11060d18fd394b9071509d1f67f4d8e49d70b795a78a679dbc83
generated_at: 2026-12-25T00:16:23.002075+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/repository.ts

## Purpose
Data-access layer for the `apikeys` collection. It wraps the shared `createRepository` factory with CRUD and adds API-key-specific queries the factory can't express. The main one is the credential-resolve lookup, which filters revoked and expired rows in the query itself. That way a dead key fails lookup like one that was never minted.

## Key elements
- **`StoredApiKey`**: the `ApiKey` wire type without `status`, `actions` and `owner`. Owner and ban state belong to another collection, so the service layer adds them after the read.
- **`base`** (internal): `createRepository(apiKeyModel, …)` with `applyApiKeyTransform`. Its only sort options are `createdAt`, `expiresAt` and `lastUsedAt`, and there is no free-text search.
- **`findActiveByPrefix(publicPrefix)`**: returns the one non-revoked, non-expired key for the prefix, or `null`. `revokedAt: null` also matches rows where the field was never set. A key with no `expiresAt` counts as live.
- **`findAnyByPrefix(publicPrefix)`**: finds the key in any state. It is only for explaining why an active lookup missed, and must not be used to authenticate.
- **`touchLastUsed(id)`**: sets `lastUsedAt` to now. It is meant to be fire-and-forget from the resolve path. It always writes, and the resolver decides how often to call it.
- **`clearOwner(userId, session)`**: `$unset`s `createdByUserId` and `sessionEpoch` on every key that user created, inside the given transaction. It is the erasure step: the keys keep working but lose their owner.
- **`findActiveByOwner(userId, session?)`**: returns the user's non-revoked, non-expired keys, optionally inside a transaction. Expired keys are left out so a "these were revoked" notice stays accurate.
- **`revokeMany(ids, at, session?)`**: sets `revokedAt` only on rows where it is still `null`, so the first revocation time never changes. It returns `modifiedCount`, the number of keys this call actually revoked.
- **`ownersOf(ids)`**: returns a `Map` of credential id to owner user id. Erased owners (no `createdByUserId`) are absent from the map.
- **`apiKeyRepository`**: the exported object, `{ ...base, …custom methods }`. It has an explicit type annotation to avoid TS7056, as in other modules' repositories.

## Relationships
- **`@infrastructure/persistence/create-repository`**: supplies `createRepository` and the `Repository` type that this file extends.
- **`./model`**: supplies `apiKeyModel`, `applyApiKeyTransform` and `ApiKeyDocument`.
- **`@types`** (`src/types/index.ts`): supplies the `ApiKey` type that `StoredApiKey` is derived from.
- **`services/*`** (`api-keys.ts`, `resolver.ts`, `actions.ts`, `owner-changes.ts`): consumers of this repository. The resolver is described as the caller of the prefix lookups and `touchLastUsed`. The api-keys service adds `status` and `owner` to stored rows. The owner-erasure and revoke methods (`clearOwner`, `findActiveByOwner`, `revokeMany`) take transaction sessions. I can't see which service calls each method, so I don't assign them.
- **`presenter.ts`**: not imported here. It works with the wire shape that `StoredApiKey` is a subset of.
- **Tests and `scenarios/api-keys.ts`**: the contract and integration tests (activity, outcomes, revoked-by-account, sessions-revoked-outbox) and the scenarios file exercise this repository through the module.

## Notes
- `createdByUserId` is stored as a plain string, never converted with `toObjectId`, so it is matched as-is.
- The `revokedAt: null` and `$or` expiry filter is written out separately in `findActiveByPrefix` and `findActiveByOwner`. Change both together.
- `revokeMany` and `findActiveByOwner` accept an optional session. `clearOwner` requires one.
