---
source: tests/unit/infrastructure/http/middlewares/cache.test.ts
source_sha256: 005d59f6948ede6c76eb6082c0cc461c5507f86de92aeeebc772c77bf61158ac
context_sha256: ab08c5b2242d5a9911b67ecbce4d7a8a9fec18df8230de9a7c10a86b93abacbd
generated_at: 2026-12-24T23:41:43.868091+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/cache.test.ts

## Purpose
Unit tests for the HTTP response cache middleware module. They cover the cache key, response headers, the stored envelope, the TTL policy and the size gate. Only the Redis adapter round-trip is mocked. The TTL clamp and byte limit run against their real implementations.

## Key elements
- **Mocks**: `@infrastructure/adapters/cache` is replaced with `getCacheValue`, `setCacheValue`, `invalidateCacheTagsLogged` and `claimCacheRefresh`, exposed as `mockedCache`. The logger is silenced because the size gate logs refused entries.
- **`GUEST_SCOPE`**: a `scopeKey` that always returns `true`. Most tests use it unless they are testing `scopeKey` itself.
- **`createResponse()`**: an Express `Response` stub (built with `asStub`) that records headers, status and listeners registered through `on`. Its `vary` appends to the existing value rather than replacing it, as Express does, so tests catch a dropped `Vary: Origin`.
- **Request/key helpers**:
  - `keyFor` runs `setCache` on a GET and returns the key passed to `getCacheValue`.
  - `bodyKeyFor` does the same for a POST body, and `sharedQueryKeyFor` for a GET query. Both pass `keyAs`, so the two spellings of a request can be compared.
  - `parsedKeyFor` covers `keyValues` and `orderedKeyParameters`, using the `parseNumber` and `sortedBy` helpers.
  - `runWithCookie` checks headers when the response already carries a session-clearing `Set-Cookie`.
  - `neutralGet` exercises `languageNeutral` caching.
- **Store/hit helpers**:
  - `storeThrough` drives one cache miss and then lets the "controller" answer by calling the response stub's `json` method with the body.
  - `freshEnvelope` and `staleEnvelope` build JSON envelopes (`status`, `body`, `savedAt`, `staleAt`) for the HIT and stale paths.
  - `staleGetRequest` builds a plain GET request for the refresh-ahead cases.
- **`describe('setCache')`**: `beforeEach` clears mocks, defaults `getCacheValue` to a miss, and sets `NODE_REDIS_CACHE_DEV_TTL_MAX='0'` through `setEnvironment`. The visible cases check that:
  - a hit returns the cached response, with a key of the form `GET:/products?<sha256 of 'page="1"'>:guest:en`, a `cache-status` header matching `; hit; ttl=N`, and `next` not called;
  - a stored entry's tag is replayed before the body is sent.
- **Imports under test**: `environmentCache`, `invalidateCache`, `markDraftPreview`, `noStore`, `privateNoCache`, `publicNoCache`, `resolveCacheTtl` and `setCache`, plus the `cacheRequestsTotal` metric.

## Relationships
- `src/infrastructure/http/middlewares/cache.ts`: the module under test, imported unmocked.
- `src/infrastructure/adapters/cache.ts`: fully mocked. Tests assert how `getCacheValue` is called and stub what it returns.
- `src/infrastructure/observability/metrics-cache.ts`: `cacheRequestsTotal` is imported, presumably so the tests can check metric counts.
- `tests/support/stub.ts`: supplies `asStub`, used to build partial `Request` and `Response` objects.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set environment variables such as the dev TTL cap.

## Notes
- Jest runs with `NODE_ENV='test'`, so the development TTL ceiling applies by default. Without `NODE_REDIS_CACHE_DEV_TTL_MAX=0`, every declared TTL would arrive clamped to 30. Only the clamping tests should leave the cap on.
- `jest.clearAllMocks()` keeps mock implementations. `beforeEach` therefore sets `getCacheValue` explicitly, so a case doesn't depend on whichever test ran before it.
