---
source: tests/unit/infrastructure/adapters/cache.test.ts
source_sha256: 30efaca206ccb15b34a20f839ac34daf67f04ea81c95913ceed5f03453a4e7e2
context_sha256: 6c67ef80c334a496e7f0a8e555f30e47640fc7776f860559e01427a35e9b5b10
generated_at: 2026-12-14T13:38:45.105375+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/cache.test.ts

## Purpose
Unit tests for the Redis-backed cache adapter (`@infrastructure/adapters/cache`), the byte store the caching middleware is built on. The tests pin two properties: the adapter **fails open** (every path resolves rather than rejects when Redis is unreachable, slow, or returns bad data) and every key is **prefixed**, so deployments sharing a Redis can't read each other's entries. No real Redis is used. The `redis` client is fully mocked.

## Key elements
- **Mock client** (`mockClient` and the `mockOn`, `mockConnect`, `mockScanIterator`, `mockDel`, `mockSet`, `mockZAdd`, `mockGet`, `mockMGet`, `mockZRange`, `mockQuit`, `mockDestroy` and similar `jest.fn()`s): stand-ins for node-redis commands. `isReady` and `isOpen` are fixed to `false` to force the connect path. `redis.createClient` is mocked through `jest.mock('redis', …)`.
- **Logger mock**: `@infrastructure/adapters/logger` is replaced with no-op `info/warn/error/debug`, which keeps passing runs quiet.
- **`freshCache()`**: calls `jest.resetModules()` and re-requires the adapter. The adapter memoises `client` and `connectPromise` at module scope, so each case needs a fresh copy.
- **`freshObservability()`**: re-requires the logger and `cacheInvalidationFailuresTotal` from the same module epoch as `freshCache()`. This lets tests assert on what `invalidateCacheTagsLogged` touches.
- **`scanBatches(batches)`**: builds an async generator that stands in for `scanIterator`.
- **`describe('clearCache')`**: checks that the function returns `{ deleted, reachable }`.
  - Reachable with a count when Redis answers.
  - Reachable with 0 deleted when caching is off, either because no URL or port is set or because `NODE_REDIS_CACHE_ENABLED=0`. In both cases there is no connect.
  - Unreachable when the connect is refused or the scan throws mid-way.
  - It never rejects.
- **`describe('getCacheValue')`**: returns the stored bytes verbatim on a hit. It reads a namespaced key (`:key:<key>`, never a bare `key:…`). It resolves `undefined` on a miss (`null`), on a Redis error, and when caching is off (no connect).
- **`describe('getCacheValues')`**: does one `MGet` round trip with one slot per key, mapping misses to `undefined`. An empty key list returns `[]`.
- The visible portion of the file ends partway through the `getCacheValues` tests. Later blocks, including coverage of `invalidateCacheTagsLogged`, are not shown.

## Relationships
- **`src/infrastructure/adapters/cache.ts`**: the module under test, re-imported through `freshCache()`.
- **`src/infrastructure/adapters/logger.ts`**: mocked, and re-required through `freshObservability()` for assertions.
- **`src/infrastructure/observability/metrics-cache.ts`**: `cacheInvalidationFailuresTotal` is fetched through `freshObservability()`.
- **`tests/support/environment.ts`**: provides `setEnvironment`, imported as `@tests/environment`. It sets or unsets `NODE_REDIS_URL`, `NODE_REDIS_PORT` and `NODE_REDIS_CACHE_ENABLED` per case.

## Notes
- `clearCache` is the one function that separates "nothing to clear" from "could not clear". `getClient()` resolves void both when caching is off and when a connect fails, so collapsing the two would make `db:cache:clear` report success with a full cache.
- Jest's `clearMocks: true` wipes mock implementations between cases, so `beforeEach` hooks re-arm the happy-path mocks.
- To disable caching in tests, clear both `NODE_REDIS_URL` and `NODE_REDIS_PORT`. Clearing only one lets `getRedisUrl` still resolve a URL from a loaded `.env`.
- The TTL clamp, per-entry byte limit and response envelope are deliberately not tested here. They live in `tests/unit/infrastructure/http/middlewares/cache.test.ts`.
- The `require` calls in the helpers carry eslint-disable comments, because `jest.resetModules` needs fresh synchronous requires.
