---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store-selection.test.ts
source_sha256: d5bd99327f832244c0f230ce4faf4295162b03a2831bf5735d19a96e97bbec63
context_sha256: bbe8c74dba047a0a22fcc064ae653193acd15c51ddc2dc2e085de69cf6aaf928
generated_at: 2026-12-14T09:06:26.731078+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store-selection.test.ts

## Purpose
Unit tests for `rateLimitStore`, covering which store a limiter counts in (in-process `MemoryStore` vs. a Redis-backed store), which URL the Redis connection dials, lazy construction, and fail-open behaviour when Redis initialisation fails. It sits apart from the sibling `rate-limit-store.test.ts` because that file runs the real `RedisStore` against a fake low-level client, whereas this one mocks `RedisStore` itself (only one `jest.mock('rate-limit-redis')` is possible per file).

## Key elements
- **Mocks for `redis`**: `mockCreateClient` returns `mockSelectionClient`, whose `on`, `connect`, `sendCommand`, `destroy`, `close` and `isReady` are jest stubs. `beforeEach` makes `connect`, `init` and `sendCommand` resolve (`sendCommand` resolves `1`).
- **`MockRedisStore`**: stands in for `RedisStore` from `rate-limit-redis`. It records constructor options via `mockConstruct`, exposes `init = mockInit`, and its `increment` calls `mockIncrement` and then `this.sendCommand('INCR', key)`, so the real `send()`/`build()`/`createClient` chain is still exercised.
- **Logger mock**: `@infrastructure/adapters/logger` is replaced with jest stubs for `info`, `warn`, `error` and `debug`.
- **`freshStore()`, `freshLimits()`, `freshLogger()`, `freshMemoryStore()`**: call `jest.resetModules()` and re-`require` the module under test, the limits adapter, the logger and `express-rate-limit`'s `MemoryStore`, so each case gets fresh module-scope state and `instanceof` checks compare the same class copy.
- **`urlUsedFor()`**: builds a `'global'` store, increments once, and returns the `url` passed to the last `createClient` call.
- **`describe('which store gets built')`**:
  - `MemoryStore` is returned when only the cache Redis variables are set, or when no limits URL is set.
  - No `createClient` or `init` call happens until the first increment.
  - The first increment builds the store once and memoises it.
  - The prefix is namespaced as `rate-limit:<limiter>:`.
- **`describe('which URL the limits connection dials')`**:
  - It dials `NODE_RATE_LIMIT_REDIS_URL`.
  - It never inherits `NODE_REDIS_URL`.
  - An empty string is treated as unset.
- **`describe('an init failure fails open')`**: a regression test. `mockInit` rejects with a `TypeError`, `store.init(...)` is called with `asStub<Options>({ windowMs: 60_000 })`, and `increment` must still resolve. It then asserts that the logger's `error` was called with a message containing `'failed to initialise'`. The file continues beyond this point.

## Relationships
- **`src/infrastructure/http/middlewares/rate-limit-store.ts`**: the module under test, re-required fresh in every case via `freshStore()`.
- **`src/infrastructure/adapters/limits-redis.ts`**: the limits Redis adapter, reached through `freshLimits()` and through the mocked `redis` client it creates.
- **`src/infrastructure/adapters/logger.ts`**: mocked, and the tests assert on its `error` calls.
- **`src/infrastructure/observability/metrics-rate-limit.ts`**: not referenced in the visible portion of the file.
- **`tests/support/environment.ts`**: `setEnvironment` sets or unsets `NODE_RATE_LIMIT_REDIS_URL`, `NODE_REDIS_URL`, and so on.
- **`tests/support/stub.ts`**: `asStub` builds a partial `Options` object.

## Notes
- The module has module-scope state (`client`, `connecting`, `degraded`), so every case must re-import via `freshStore()`. `cache.test.ts` uses the same pattern.
- `NODE_RATE_LIMIT_REDIS_URL` is unset by default under Jest because no `.env` is loaded (`jest.config.js`), so Redis-path cases set it explicitly.
- The `import type` line also forces module scope. Without it, the top-level `const`s would collide at the type checker with those in `cache.test.ts`.
- The fail-open regression guards against an unhandled rejection from a fire-and-forget `inner.init(options)`, which is fatal by default since Node 15. The test calls `store.init(...)` first because `express-rate-limit` does so before any increment, and that call is what makes `options` truthy.
- The test awaits two `Promise.resolve()` turns before asserting on the logger, to let the fire-and-forget `.catch()` run.
