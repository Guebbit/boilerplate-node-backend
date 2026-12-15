---
source: tests/unit/infrastructure/http/middlewares/cache.test.ts
source_sha256: 22d53c2fc50ac7ba8b502e7c7c44fc27495f9c85eac7ee9be9fc2c5aaadf581e
context_sha256: ab08c5b2242d5a9911b67ecbce4d7a8a9fec18df8230de9a7c10a86b93abacbd
generated_at: 2026-12-14T13:46:47.061986+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/cache.test.ts

## Purpose
Unit tests for the HTTP response cache middleware: the cache key, response headers, the stored envelope, the TTL policy and the size gate. The Redis adapter is mocked, so only the Redis round-trip is stubbed. The TTL clamp and byte limit run against their real implementations.

## Key elements
- **Module mocks**: `@infrastructure/adapters/cache` is replaced with `getCacheValue`, `setCacheValue`, `invalidateCacheTagsLogged` and `claimCacheRefresh` as `jest.fn()`. `@infrastructure/adapters/logger` is silenced because the size gate logs the entries it refuses.
- **`mockedCache`**: `jest.mocked(cache)`. The tests assert how the adapter was called.
- **`GUEST_SCOPE`**: a `scopeKey` that always returns `true`. Most tests use it, so every caller shares one answer and the key ends in `:guest:en`.
- **`createResponse()`**: an Express `Response` stub. It records headers, with lowercased names, and the status. Its `vary` appends to the existing value like Express, because the real stack already carries `Vary: Origin` from CORS. It also captures `on` listeners.
- **Request and key helpers**:
  - `keyFor` returns the key looked up for a GET with a given query and `keyParameters`.
  - `bodyKeyFor` and `sharedQueryKeyFor` build the same logical request as a POST body and as a GET query, both with `keyAs`, so the two keys can be compared.
  - `parsedKeyFor` exercises `keyValues` and `orderedKeyParameters`.
  - `parseNumber` and `sortedBy` are sample `keyValues` implementations.
- **Flow helpers**:
  - `runWithCookie` runs `setCache` over a response that may already carry a dead-session `Set-Cookie` clear, and returns the headers.
  - `storeThrough` drives one MISS and lets the controller answer with a given body.
  - `neutralGet` runs a `languageNeutral` GET in a given locale.
  - `freshEnvelope` and `staleEnvelope` build JSON envelopes (`status`, `body`, `savedAt`, `staleAt`). One is inside the soft TTL and one is past it.
  - `staleGetRequest` is a plain `GET /products` request.
- **`describe('setCache')`**: the visible tests cover a HIT replay and replaying a stored `etag`. A HIT expects a `Cache-Status` matching `; hit; ttl=\d+`, a `status(200)`/`json` replay, and `next` not being called. Its key is `GET:/products?<sha256 of 'page="1"'>:guest:en`.
- **Imported under test**: `setCache`, `resolveCacheTtl`, `environmentCache`, `invalidateCache`, `markDraftPreview`, `noStore`, `privateNoCache` and `publicNoCache`. The visible part of the file only shows `setCache` in use.

## Relationships
- **`src/infrastructure/http/middlewares/cache.ts`**: the module under test.
- **`src/infrastructure/adapters/cache.ts`**: fully mocked. Tests assert its calls and feed it envelope strings.
- **`src/infrastructure/observability/metrics-cache.ts`**: `cacheRequestsTotal` is imported, presumably so tests can assert metrics. The visible portion does not show it being used.
- **`tests/support/environment.ts`**: `setEnvironment` sets env vars such as `NODE_REDIS_CACHE_DEV_TTL_MAX`.
- **`tests/support/stub.ts`**: `asStub<T>` builds typed `Request` and `Response` stubs.

## Notes
- Under jest `NODE_ENV` is `'test'`, so the development TTL ceiling applies. Blocks that are not about clamping set `NODE_REDIS_CACHE_DEV_TTL_MAX=0`, which means "no cap". Otherwise every declared TTL would arrive as 30.
- `beforeEach` calls `jest.clearAllMocks()`. `parsedKeyFor` also calls `mockReset()` before setting its own resolved value.
- `keyFor` has no `keyAs`, so its keys cannot be compared with those from `bodyKeyFor` or `sharedQueryKeyFor`.
- The `createResponse` stub is annotated explicitly because its callbacks return `response`, which would make type inference circular.
