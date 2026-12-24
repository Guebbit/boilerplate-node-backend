---
source: tests/unit/infrastructure/adapters/cache.test.ts
source_sha256: 135496ed412c1dc6da6686413255105dc90b11a76f83e2b13ac65ff1699124c2
context_sha256: 6c67ef80c334a496e7f0a8e555f30e47640fc7776f860559e01427a35e9b5b10
generated_at: 2026-12-24T23:40:02.706446+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/cache.test.ts

## Purpose
Unit tests for the Redis-backed cache adapter (`@infrastructure/adapters/cache`), the byte store the caching middleware is built on. The tests run without a real Redis. They check two properties: the adapter **fails open** (its functions resolve and never reject when Redis is unreachable, slow or returns bad data), and every key is **prefixed** so deployments sharing a Redis cannot read each other's entries.

## Key elements
- **Mocked `redis` module**: `jest.mock('redis')` returns a `createClient` that yields `mockClient`. Each command (`on`, `connect`, `scanIterator`, `del`, `set`, `zAdd`, `zRemRangeByScore`, `expire`, `get`, `mGet`, `zRange`, `close`, `destroy`) is a `jest.fn()`. `isReady` and `isOpen` are fixed at `false`, which forces the connect path.
- **Mocked `@infrastructure/adapters/logger`**: replaced with no-op `info`/`warn`/`error`/`debug`, so passing runs stay quiet.
- **`freshCache()`**: calls `jest.resetModules()`, then `require`s the adapter again. The adapter memoises its client and connect promise at module scope, so each case needs a fresh copy.
- **`freshObservability()`**: re-requires the logger and `cacheInvalidationFailuresTotal` from the same fresh module epoch. It is for asserting on `invalidateCacheTagsLogged`, which reaches both directly.
- **`scanBatches(batches)`**: turns arrays of keys into the async iterable that node-redis' `scanIterator` returns.
- **`describe('clearCache')`**: checks the return shape `{ deleted, reachable }`.
  - Redis answers: a count of deleted keys, summed across batches (including empty ones), with `reachable: true`.
  - Caching switched off (no `NODE_REDIS_URL`/`NODE_REDIS_PORT`, or `NODE_REDIS_CACHE_ENABLED=0`): `{ deleted: 0, reachable: true }`, with no connect attempt.
  - Connect refused, or the connection dying mid-scan: `{ deleted: 0, reachable: false }`.
- **`describe('getCacheValue')`**:
  - A hit returns the stored string verbatim.
  - The key read is namespaced, containing `:key:<key>`, and never the bare `key:<key>`.
  - A miss (`null`), a Redis failure, or caching being off all resolve `undefined`. When caching is off, there is no connect.
- **`describe('getCacheValues')`**:
  - Uses one `mGet` call, with one slot per key and misses as `undefined`.
  - An empty key list makes no Redis call.
  - A Redis failure makes every slot `undefined`.
- The file continues with more blocks; the visible portion covers only the cases above.

## Relationships
- **`src/infrastructure/adapters/cache.ts`**: the module under test. It is loaded through `freshCache()` and exercised through the mocked Redis client.
- **`src/infrastructure/adapters/logger.ts`**: mocked out, and re-required in `freshObservability()` so assertions use the instance from the current module epoch.
- **`src/infrastructure/observability/metrics-cache.ts`**: `freshObservability()` re-requires its `cacheInvalidationFailuresTotal` counter, so tests can check invalidation-failure metrics.
- **`tests/support/environment.ts`**: imported as `@tests/environment`. Its `setEnvironment` sets or unsets `NODE_REDIS_URL`, `NODE_REDIS_PORT` and `NODE_REDIS_CACHE_ENABLED` per case.

## Notes
- `clearCache` is the one function that tells "nothing to clear" apart from "could not clear". `getClient()` resolves void both when caching is off and when the connect fails. If the two were collapsed, `db:cache:clear` would report "0 keys removed" and exit 0 with a full cache.
- To disable caching in a test, unset **both** `NODE_REDIS_URL` and `NODE_REDIS_PORT`. Otherwise `getRedisUrl` can still resolve a URL from a loaded `.env`.
- `clearMocks: true` is configured in Jest and wipes mock implementations between cases, so each `beforeEach` re-arms the happy path.
- The TTL clamp, per-entry byte limit and response envelope are not tested here. They are covered in `tests/unit/infrastructure/http/middlewares/cache.test.ts`.
- The read/write/invalidate functions previously had no execution coverage, because the unit suite has no Redis. The file header says this left the adapter at 48% coverage.
