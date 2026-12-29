---
source: src/modules/personal-tokens/repository.ts
source_sha256: a737aeddc38f2946c7307e0c243cd0648bc368937507509b730baba5e66b1ab2
context_sha256: 9c6a5db9b0b95a6f600a77de5e412359aefe038001bcf34ade4ba05bf8a95d77
generated_at: 2026-12-29T06:33:16.812839+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/repository.ts

## Purpose
Data-access layer for the `personaltokens` collection. It wraps the shared repository factory's CRUD and adds token-specific queries: the resolver's lookup, which filters revoked and expired rows in the query itself, plus bulk revoke and delete operations.

## Key elements
- `StoredPersonalToken`: the wire `PersonalToken` type minus `status`, `actions` and `owner`. Those come from another collection and are added after the read.
- `base`: `createRepository(...)` bound to `personalTokenModel`. It uses `applyPersonalTokenTransform`, with no free-text search. It allows sorting by `createdAt`, `expiresAt` and `lastUsedAt`. It allows exact filtering by `credential` (mapped to `publicPrefix`) and `owner` (mapped to `userId`).
- `LIVE()`: the query fragment `{ revokedAt: null, expiresAt: { $gt: now } }`.
- `findActiveByPrefix(publicPrefix)`: finds one live token by its public prefix, or `null`. A revoked or expired token fails lookup like one that never existed.
- `findAnyByPrefix(publicPrefix)`: finds the token in any state. It is only for explaining why a live lookup missed and must not be used to authenticate.
- `touchLastUsed(id)`: sets the token's own `lastUsedAt`. It is fire-and-forget, and the caller decides how often to call it.
- `findLiveByOwner(userId)`: lists a user's live tokens.
- `findOwn(id, tenant, userId)`: finds a token only if it matches the id, tenant and owner. Someone else's token looks the same as a missing one.
- `countLiveByOwner(userId)`: counts a user's live tokens, for the cap at creation.
- `revokeMany(ids, at)`: sets `revokedAt` only on tokens that are not yet revoked. It returns how many this call revoked.
- `deleteByOwner(userId, session)`: deletes all of a user's tokens inside the erasure transaction.
- `ownersOf(ids)`: returns a `Map` of token id to owner user id. It exists because the wire shape omits `userId`.
- `personalTokenRepository`: the exported object, which is `base` spread together with the methods above. Its type is annotated explicitly.

## Relationships
- Built on `createRepository` and the `Repository` type from `src/infrastructure/persistence/create-repository.ts`.
- Imports `personalTokenModel`, `applyPersonalTokenTransform` and `PersonalTokenDocument` from `./model`.
- Takes the `PersonalToken` type from `src/types/index.ts`.
- The resolver (`services/resolver.ts`) and the service (`services/personal-tokens.ts`) are the natural consumers. The file's comments say the resolver calls `findActiveByPrefix` and `touchLastUsed`.
- `presenter.ts` and the integration tests (`creation-race`, `outcomes`, `personal-tokens`) are graph neighbors. This file does not show how they interact with it.

## Notes
- The `LIVE()` filter is applied in the query, never after the fetch. `findOwn` likewise puts the tenant and owner checks in the query.
- `revokeMany` filters on `revokedAt: null`, so concurrent revokes never move a token's original revocation time.
- `LIVE()` is a function so that `new Date()` is evaluated on each call.
- The explicit type annotation on `personalTokenRepository` works around TS7056. The file points to `webhooks/repository.ts` for the same pattern.
