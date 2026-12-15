---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store-selection.test.ts
source_sha256: d5bd99327f832244c0f230ce4faf4295162b03a2831bf5735d19a96e97bbec63
context_sha256: bbe8c74dba047a0a22fcc064ae653193acd15c51ddc2dc2e085de69cf6aaf928
generated_at: 2026-12-14T13:49:21.771045+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store-selection.test.ts

## Purpose
Unit tests for `rateLimitStore`, covering which store a limiter counts in (in-process `MemoryStore` vs. a Redis-backed store), which URL the limits connection dials, lazy construction, and fail-open behavior when Redis initialisation fails. It mocks `RedisStore` itself, which is why it lives apart from the sibling `rate-limit-store.test.ts` (that file runs the real `RedisStore` against a fake low-level client to guard the `connecting`-promise handshake race).

## Key elements
- **Mocks for `redis`**: `mockCreateClient` returns `mockSelectionClient`, a fake client with `on`, `connect`, `sendCommand`, `destroy` and `close` (backed by `mockSelectionQuit`), plus `isReady: false`.
- **`MockRedisStore`** (replaces `rate-limit-redis`'s `RedisStore`): records constructor options via `mockConstruct`, exposes `init` (`mockInit`), and implements `increment`, which calls `mockIncrement` and then `this.sendCommand('INCR', key)`. This keeps the `send()`/`build()`/`createClient` chain exercised as in production.
- **`freshStore()`**: calls `jest.resetModules()` and re-requires `rate-limit-store`, discarding the module-scope `client`, `connecting` and `degraded` state.
- **`freshLimits()`, `freshLogger()`, `freshMemoryStore()`**: re-require the limits adapter, the logger and `express-rate-limit`'s `MemoryStore` from the same module epoch. This keeps the `instanceof` check and logger assertions on the same copy of each module that `rateLimitStore()` used.
- **`urlUsedFor()`**: increments once on a `'global'` limiter and returns the `url` passed to the last `createClient` call.
- **`beforeEach`**: makes `connect`, `init` and `sendCommand` resolve by default (`sendCommand` resolves `1`).
- **Test groups**:
  - *Which store gets built*:
    - Returns a `MemoryStore` when only the cache Redis (`NODE_REDIS_*`) is configured, or when nothing is.
    - Builds no client or `RedisStore` until the first increment.
    - Builds once on the first increment and memoises the result.
    - Uses the prefix `rate-limit:<limiter>:`.
  - *Which URL gets dialled*:
    - Uses `NODE_RATE_LIMIT_REDIS_URL`.
    - Never inherits `NODE_REDIS_URL`.
    - Treats an empty value as unset.
  - *Init failure fails open (regression)*: when `RedisStore.init` rejects, `increment` still resolves and the failure is logged through `logger.error` with a message containing "failed to initialise". Further cases may follow in the file.

## Relationships
- **`src/infrastructure/http/middlewares/rate-limit-store.ts`**: the module under test, re-imported fresh for every case.
- **`src/infrastructure/adapters/limits-redis.ts`**: re-required via `freshLimits()` so it shares the connection state of the freshly built store module.
- **`src/infrastructure/adapters/logger.ts`**: mocked with stubbed `info`, `warn`, `error` and `debug` methods. `freshLogger()` retrieves the mocked logger to assert on `error` calls.
- **`src/infrastructure/observability/metrics-rate-limit.ts`**: no direct use is visible in the shown portion of the file.
- **`tests/support/environment.ts`**: `setEnvironment` (imported as `@tests/environment`) sets env vars such as `NODE_RATE_LIMIT_REDIS_URL`.
- **`tests/support/stub.ts`**: `asStub` (imported as `@tests/stub`) builds a partial `Options` object that is passed when the regression test initialises the store.

## Notes
- `NODE_RATE_LIMIT_REDIS_URL` is unset under tests because no `.env` is loaded (`jest.config.js`), so Redis-path cases must set it explicitly.
- Only one `jest.mock('rate-limit-redis')` is possible per file, which is the reason for the split from `rate-limit-store.test.ts`.
- The top-level `import type` lines also make the file a module. Without them, its top-level `const`s would collide at type-check time with those in `cache.test.ts`, which uses the same pattern.
- The regression test initialises the store first, because `express-rate-limit` does so before any increment and that call is what makes the store invoke `inner.init(options)`. Without a `.catch()` on that call, a rejection would be an unhandled rejection, which is fatal by default since Node 15.
- Mock `close` is wired to `mockSelectionQuit`, whose comment calls it the client's `Quit`.
