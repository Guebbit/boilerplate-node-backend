---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts
source_sha256: 097a36a0044028256b95e30efe55c3eda0eb4c978e2adf08f83a80bf203aefdb
context_sha256: 82eb48ccae886d1f4cd7bf2d24ec564ca25da429c04120c59010caf4d3a7728e
generated_at: 2026-12-14T13:49:33.694160+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts

## Purpose
Unit regression guard for the rate limiter's Redis connection. It checks that one connection gets exactly one `connect()`, even when several commands are issued before the handshake finishes. The original bug was that `RedisStore.init()` loads two Lua scripts back to back, which raced two `connect()` calls on the first request of every process. The second call's rejection destroyed the client the first call was using, so the limiter silently let requests through. The full cross-replica check lives in `tests/replicas/shared-state.test.ts`. That test needs a container, so it runs only in `complete:manual` and CI. This file runs in the normal `npm test` gate, with no Redis or container.

## Key elements
- `connectCalls`: module-level counter of `connect()` calls across the run, whichever client instance made them.
- `fakeClient()`: Redis client double.
  - `isReady` stays false until a 10 ms handshake resolves.
  - A second `connect()` while one is in flight, or after ready, throws `Socket already opened`, like node-redis.
  - `sendCommand` answers `'a-fake-sha'` for `SCRIPT` commands and `[1, 60_000]` otherwise, the shapes `rate-limit-redis` requires.
  - `destroy` resets the ready state.
- `seam`: a `globalThis` property, `rateLimitFakeClient`, that the hoisted `jest.mock('redis', …)` factory reads to return the fake `createClient()` result. Hoisting means the factory can't close over module-scoped variables.
- Suite "the rate limiter's Redis connection", with `stopLimitsRedis()` in `afterEach`:
  - Two concurrent `increment` calls produce exactly one `connect()`.
  - Both calls resolve and `destroy` is not called.
  - With `NODE_RATE_LIMIT_REDIS_URL` unset, counting stays in memory and `connect()` is never called. This keeps the first test from passing by never reaching Redis.
- `asAccount(id)`: middleware that sets `request.authContext` to a stub `AuthContext` with only `id`.
- Suite "two account budgets keyed on the same account…": mounts `accountCodeSendLimiter` and `signedInCredentialLimiters[0]` on one express route, with Redis pointed at the unreachable `redis://127.0.0.1:1`. It sends a real `fetch` POST and asserts a 200 response and no logged `ERR_ERL_DOUBLE_COUNT`. The logger's `error` is spied to collect error codes.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: the subject. `rateLimitStore('unit')` is exercised through `init` and `increment`.
- `src/infrastructure/adapters/limits-redis.ts`: `stopLimitsRedis()` is called after each test to tear down the shared connection.
- `tests/support/environment.ts`: `setEnvironment` sets or clears `NODE_RATE_LIMIT_REDIS_URL`.
- `tests/support/stub.ts`: `asStub` builds partial stand-ins, namely the store options and the `AuthContext`.
- `tests/support/rate-limit-harness.ts`: `withReloadedRateLimits` re-imports the rate-limit modules under a given environment so the Redis-backed stores are built fresh.
- `src/types/auth-context.ts` and `src/types/index.ts`: supply the `AuthContext` type, imported via `@types`.
- `@modules/account/rate-limits` and `@infrastructure/adapters/logger` are imported dynamically in the second suite. They are not in the graph-neighbor list.

## Notes
- The first suite's tests return promises instead of using `async`/`await`.
- The second suite deliberately uses a real listener on port 0 and `fetch` instead of supertest, because a unit test may not boot the app.
- In the second suite, Redis is unreachable on purpose. Counters fall back to memory, but the store wrappers are the same ones a working Redis runs behind. The test fails if the store's `prefix` is dropped, because `express-rate-limit` tells stores apart by `prefix` and a store without one makes the pair read as `ERR_ERL_DOUBLE_COUNT`.
- The second suite's `afterEach` calls `jest.restoreAllMocks()`.
