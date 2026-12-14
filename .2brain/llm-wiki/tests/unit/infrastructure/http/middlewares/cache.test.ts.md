---
source: tests/unit/infrastructure/http/middlewares/cache.test.ts
source_sha256: 22d53c2fc50ac7ba8b502e7c7c44fc27495f9c85eac7ee9be9fc2c5aaadf581e
context_sha256: ab08c5b2242d5a9911b67ecbce4d7a8a9fec18df8230de9a7c10a86b93abacbd
generated_at: 2026-12-14T09:04:15.150253+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/cache.test.ts

## Purpose
Unit tests for the HTTP response cache middleware: cache key construction, response headers, the stored envelope, the TTL policy and the size gate. The Redis adapter is mocked, so only the round-trip is stubbed. The TTL clamp and byte limit run against their real implementations.

## Key elements
- **Module mocks**: `@infrastructure/adapters/cache` is replaced with `jest.fn()` stubs for `getCacheValue`, `setCacheValue`, `invalidateCacheTagsLogged` and `claimCacheRefresh`. The logger is silenced because the size gate logs refused entries. `mockedCache` is the `jest.mocked` handle to the adapter.
- **`createResponse()`**: builds an Express `Response` stub (via `asStub`) that records headers (lower-cased), status, `json` calls and `on` listeners. Its `vary` appends to any existing value, as Express does, so a dropped `Vary: Origin` from CORS would be caught.
- **`GUEST_SCOPE`**: the default `scopeKey`, which always returns true. It puts every request in the shared "guest" scope unless a test is exercising `scopeKey` itself.
- **Request and key helpers**:
  - `keyFor`: runs `setCache` on a GET and returns the key passed to `getCacheValue`.
  - `bodyKeyFor` and `sharedQueryKeyFor`: build the key for a POST body and for a GET query respectively. Both use `keyAs` (default `products:search`), so the two spellings can be compared.
  - `parsedKeyFor`: exercises `keyValues` and `orderedKeyParameters`, using the `parseNumber` and `sortedBy` fixtures.
  - `staleGetRequest`: a plain `GET /products` request.
- **Flow helpers**:
  - `runWithCookie`: runs a GET with or without a dead-session `Set-Cookie` already on the response, and returns the headers.
  - `storeThrough`: drives one MISS and lets the controller answer with a given body.
  - `neutralGet`: runs a `languageNeutral` GET in a given locale.
- **Envelope fixtures**: `freshEnvelope` is inside its soft TTL. `staleEnvelope` is past `staleAt` but still inside Redis' `ttl + grace` window.
- **`describe('setCache')`**: the visible cases check a HIT. A HIT looks up `GET:/products?<sha256 of params>:guest:en`, sets a `cache-status: ...; hit; ttl=N` header, replies with the stored status and body, and does not call `next`. They also check that a stored entry's `etag` is replayed before the body is sent.
- **Imported middleware API under test**: `setCache`, `resolveCacheTtl`, `environmentCache`, `invalidateCache`, `markDraftPreview`, `noStore`, `privateNoCache`, `publicNoCache`. The visible portion only exercises `setCache`. The rest of the file is not shown here.

## Relationships
- **`src/infrastructure/http/middlewares/cache.ts`**: the code under test. All the exports above come from it.
- **`src/infrastructure/adapters/cache.ts`**: fully mocked. Tests assert on calls to `getCacheValue` and feed it envelope strings.
- **`src/infrastructure/observability/metrics-cache.ts`**: `cacheRequestsTotal` is imported, presumably to assert on metrics.
- **`tests/support/environment.ts`**: provides `setEnvironment`, used in `beforeEach` to set `NODE_REDIS_CACHE_DEV_TTL_MAX`.
- **`tests/support/stub.ts`**: provides `asStub<T>()`, used to build the `Request` and `Response` fakes.

## Notes
- Under jest `NODE_ENV` is `'test'`, so the development TTL ceiling applies by default. Blocks not about clamping set `NODE_REDIS_CACHE_DEV_TTL_MAX=0` ("no cap"). Otherwise every declared TTL would arrive as 30.
- Cache keys have the shape `METHOD:path?<sha256 of key params>:<scope>:<locale>`. `keyAs` is meant to make GET query and POST body requests share a key.
- `jest.clearAllMocks()` runs in `beforeEach`. `parsedKeyFor` also calls `mockReset()` on `getCacheValue`.
