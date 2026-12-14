---
source: tests/unit/infrastructure/adapters/cache.test.ts
source_sha256: 30efaca206ccb15b34a20f839ac34daf67f04ea81c95913ceed5f03453a4e7e2
context_sha256: 6c67ef80c334a496e7f0a8e555f30e47640fc7776f860559e01427a35e9b5b10
generated_at: 2026-12-14T08:57:07.331129+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/cache.test.ts

## Purpose
Unit tests for the cache adapter (`src/infrastructure/adapters/cache.ts`), the byte store that the caching middleware is built on. The tests pin down two properties: the adapter **fails open** (its functions resolve rather than reject when Redis is unreachable, slow or returns nonsense) and every key is **namespaced** with a prefix so deployments sharing a Redis cannot read each other's entries. The Redis client is fully mocked, so no real Redis is needed.

## Key elements
- **Mock Redis client** (`mockClient` and the `mock*` command stubs): a fake client exposing `on`, `connect`, `scanIterator`, `del`, `set`, `zAdd`, `zRemRangeByScore`, `expire`, `get`, `mGet`, `zRange`, `close` and `destroy`. `isReady` and `isOpen` are `false`, which forces the adapter down its connect path. It is injected through `jest.mock('redis', ...)` via `mockCreateClient`.
- **Logger mock**: `@infrastructure/adapters/logger` is replaced with no-op `info/warn/error/debug` functions to keep passing runs quiet.
- `freshCache()`: calls `jest.resetModules()` and re-requires the adapter. The adapter memoises its client and `connectPromise` at module scope, so each case needs a fresh copy.
- `freshObservability()`: re-requires `logger` and `cacheInvalidationFailuresTotal` from the same module epoch, so assertions on `invalidateCacheTagsLogged` hit the instances the adapter actually uses.
- `scanBatches(batches)`: turns arrays of keys into the async iterable that node-redis' `scanIterator` returns.
- `describe('clearCache')`: checks the `{ deleted, reachable }` result.
  - A successful scan reports the total deleted count (3 in the multi-batch case) with `reachable: true`.
  - Caching switched off, either by unset `NODE_REDIS_URL`/`NODE_REDIS_PORT` or by `NODE_REDIS_CACHE_ENABLED=0`, reports `{ deleted: 0, reachable: true }` without connecting.
  - A refused connection or a mid-scan failure reports `reachable: false`.
  - It never rejects.
- `describe('getCacheValue')`: returns stored bytes verbatim on a hit and `undefined` on a miss (`null`), on a Redis error, or when caching is off (no connect attempted). It reads a key containing `:key:<name>`, not the bare `key:<name>`.
- `describe('getCacheValues')`: a single `MGet` call with namespaced keys. Results come back one slot per key, with misses as `undefined`, and an empty key list returns `[]`.
- The visible part of the file ends partway through `getCacheValues`. Later blocks (set, invalidation and similar) are not covered here.

## Relationships
- **`src/infrastructure/adapters/cache.ts`**: the module under test. It is loaded with `require('@infrastructure/adapters/cache')` after each module reset.
- **`src/infrastructure/adapters/logger.ts`**: mocked out, then re-required in `freshObservability()` so tests can assert on the logger the adapter used.
- **`src/infrastructure/observability/metrics-cache.ts`**: provides `cacheInvalidationFailuresTotal`, fetched through `freshObservability()` for invalidation-failure assertions.
- **`tests/support/environment.ts`**: supplies `setEnvironment`, imported via the `@tests/environment` alias, which sets or unsets `NODE_REDIS_URL`, `NODE_REDIS_PORT` and `NODE_REDIS_CACHE_ENABLED`.

## Notes
- Jest config has `clearMocks: true`, which wipes mock implementations between cases, so each `beforeEach` re-arms the happy path (`mockConnect`, `mockDel`, `mockScanIterator`).
- To simulate caching being off, both `NODE_REDIS_URL` and `NODE_REDIS_PORT` must be unset. Otherwise `getRedisUrl` can still resolve a URL from a loaded `.env`, as happened under the mutation runner.
- `clearCache` deliberately keeps "nothing to clear" and "could not clear" apart, so `db:cache:clear` can exit non-zero. Internally, `getClient()` resolves void both for "caching off" and for "connect failed".
- The TTL clamp, per-entry byte limit and response envelope are deliberately tested elsewhere, in `tests/unit/infrastructure/http/middlewares/cache.test.ts`.
- `require` calls are used on purpose, with ESLint disables, because `jest.resetModules()` needs synchronous fresh requires.
