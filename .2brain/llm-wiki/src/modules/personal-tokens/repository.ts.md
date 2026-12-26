---
source: src/modules/personal-tokens/repository.ts
source_sha256: bc52188cdff832f70ecb654d5f27aaba50051ee27c45f4eb6a03e92e7da2de7b
context_sha256: 787cf7a2316acc755821ca95cf5e1931ff58700d960b09c4418a2064dc5dd9bd
generated_at: 2026-12-25T00:28:35.982620+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/repository.ts

## Purpose
Repository for the `personaltokens` collection. It wraps the shared `createRepository` factory and adds the queries the factory has no shape for. These are the resolver's lookup, which filters revoked and expired rows in the query itself, and the bulk revoke and delete operations.

## Key elements
- `StoredPersonalToken`: the wire `PersonalToken` without `status`, `actions` and `owner`. Those come from another collection and are added after the read.
- `personalTokenRepository`: the exported object. It is the base factory CRUD (with a `transform` and sortable `createdAt`, `expiresAt` and `lastUsedAt`, but no free-text search) plus the custom methods below. Its type is annotated explicitly to avoid TS7056.
- `LIVE()` (internal): the filter `revokedAt: null` and `expiresAt > now`. It is always applied in the query, never after the fetch.
- `findActiveByPrefix(publicPrefix)`: finds the one live token with that prefix. A revoked or expired token returns `null`, the same as a token that never existed.
- `findAnyByPrefix(publicPrefix)`: finds a token with that prefix in any state. It exists only to explain why a live lookup missed and must not be used to authenticate.
- `touchLastUsed(id)`: sets the token's own `lastUsedAt`. The comment describes it as fire-and-forget from the resolver.
- `findLiveByOwner(userId)` and `countLiveByOwner(userId)`: list or count a user's live tokens. The count backs the cap at creation.
- `findOwn(id, tenant, userId)`: finds a token only if the tenant and user match, both checked in the query. Someone else's token looks the same as a missing one.
- `revokeMany(ids, at)`: sets `revokedAt` only on tokens where it is still `null`. It returns the number actually revoked by this call.
- `deleteByOwner(userId, session)`: deletes all of a user's tokens inside the caller's transaction, for erasure.
- `ownersOf(ids)`: returns a `Map` of token id to owner user id, because `userId` is not in the wire shape.

## Relationships
- `model.ts`: provides `personalTokenModel`, `applyPersonalTokenTransform` and `PersonalTokenDocument`.
- `create-repository.ts`: provides the factory and the `Repository` type that this file extends.
- `src/types/index.ts`: provides `PersonalToken`, which `StoredPersonalToken` is derived from.
- Other neighbors (`presenter.ts`, the integration tests, `scenarios/personal-tokens.ts`): they sit around this repository in the dependency graph. The file's content does not show how they use it.

## Notes
- Because `revokeMany` skips tokens that are already revoked, `revokedAt` records the first time a token died and never changes after that. This holds under concurrent requests.
- Ownership and tenant checks live in the query, so callers cannot accidentally leak whether another user's token exists.
- `touchLastUsed` may lose updates. This is accepted: the cost is a stale `lastUsedAt` reading.
- The explicit type annotation follows the same convention as `src/modules/webhooks/repository.ts`.
