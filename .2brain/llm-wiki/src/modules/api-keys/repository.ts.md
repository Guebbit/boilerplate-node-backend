---
source: src/modules/api-keys/repository.ts
source_sha256: b6745b9b6fe4bab3f83920495d8e16888d9e827ba8fc731428d7b59d0b3a195d
context_sha256: 677f8b671b22edfa5ce034cdf837645ebcd3ec1d44b87179c24af1b8d56437eb
generated_at: 2026-12-29T06:28:12.975062+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/repository.ts

## Purpose
Data-access layer for the `apikeys` collection. It wraps the shared `createRepository` factory with the API-key model, then adds the queries the generic CRUD has no shape for. The most important is the credential-resolve lookup, which filters revoked and expired rows in the query itself, so a dead key fails lookup the same way a never-minted one does.

## Key elements
- `StoredApiKey`: the wire `ApiKey` minus `status`, `actions` and `owner`. Owner and ban state live in another collection, so `services/api-keys.ts` adds them after the read.
- `base`: `createRepository(apiKeyModel, …)`. It uses `applyApiKeyTransform` and allows sorting by `createdAt`, `expiresAt` and `lastUsedAt`. There is no free-text search.
- `findActiveByPrefix(publicPrefix)`: finds one key by its public prefix where `revokedAt` is null and `expiresAt` is null or in the future.
- `findAnyByPrefix(publicPrefix)`: finds a key in any state. It exists only to explain why an active lookup missed and must not be used to authenticate.
- `touchLastUsed(id)`: sets `lastUsedAt` to now. The resolver calls it fire-and-forget. It always writes, and the caller decides how often to call it.
- `clearOwner(userId, session)`: unsets `createdByUserId` and `sessionEpoch` on every key that user created, inside the given transaction. It is used for erasure, and the keys keep working.
- `findActiveByOwner(userId, session?)`: finds a user's keys that are not revoked and not expired.
- `revokeMany(ids, at, session?)`: sets `revokedAt` only on rows where it is still null, so the first revocation time is never overwritten. It returns the number of rows modified.
- `ownersOf(ids)`: returns a `Map` from credential id to `createdByUserId`. Keys with no owner (erased) are left out.
- `apiKeyRepository`: the exported object, which is `base` plus the functions above. It has an explicit type annotation to avoid TS7056, as in `webhooks/repository.ts`.

## Relationships
- `@infrastructure/persistence/create-repository` provides `createRepository` and the `Repository` type.
- `./model` provides `apiKeyModel`, `applyApiKeyTransform` and `ApiKeyDocument`.
- `@types` provides the `ApiKey` type that `StoredApiKey` is derived from.
- The services in `services/` (`resolver`, `api-keys`, `owner-changes`, `actions`) and `presenter.ts` sit in the same module. The file's own comments name two of them: `services/api-keys.ts` adds `status` and `owner` to rows after the read, and the resolver calls `touchLastUsed`. Which service calls the other methods is not visible in this file.
- The contract and integration tests under `tests/` and `src/modules/api-keys/tests/` exercise the repository.

## Notes
- `{ revokedAt: null }` matches both an explicit null and a missing field, so unrevoked rows need no `$exists` clause.
- `createdByUserId` is stored as a plain string, not an ObjectId, so it is matched as-is.
- An expired key counts as already dead. `findActiveByOwner` excludes it so a "these were revoked" notice stays accurate.
- Both `revokeMany` and `findActiveByOwner` take an optional Mongoose `ClientSession` so the caller can join a transaction. `clearOwner` requires one.
