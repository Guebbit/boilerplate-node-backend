---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts
source_sha256: c861d2f6ea92629eaf20449a7885fcff6d6e0c9b3e4543948db610790f5b6026
context_sha256: 82eb48ccae886d1f4cd7bf2d24ec564ca25da429c04120c59010caf4d3a7728e
generated_at: 2026-12-24T04:36:02.817212+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts

## Purpose
Unit-level regression guard for the rate limiter's Redis connection. It checks that one connection gets exactly one `connect()` even when several commands are issued before the handshake finishes. The original bug was that concurrent `connect()` calls made node-redis reject the second one and destroy the client the first was still using. That left the limiter silently passing requests through. The file runs in the normal `npm test` gate with no containers, real Redis or multiple processes. `tests/replicas/shared-state.test.ts` proves the full multi-process property, but it only runs in `complete:manual` and CI.

## Key elements
- `connectCalls`: module-level counter of `connect()` calls across all fake client instances.
- `fakeClient()`: a Redis client double.
  - `isReady` stays false until a 10 ms handshake resolves.
  - A second `connect()` while one is in flight or after ready throws `Socket already opened`.
  - `sendCommand` returns a fake sha for `SCRIPT` commands and `[1, 60_000]` otherwise, the shapes `rate-limit-redis` requires.
  - `on`, `destroy` and `close` are `jest.fn` stubs, and `destroy` resets the ready state.
- `seam`: a `globalThis` property (`rateLimitFakeClient`) that the hoisted `jest.mock('redis')` factory uses to return the current fake client from `createClient`.
- Suite `the rate limiter's Redis connection`:
  - Two un-awaited `increment` calls trigger exactly one `connect()`.
  - Both calls resolve and `destroy` is never called.
  - With `NODE_RATE_LIMIT_REDIS_URL` unset, the store counts in memory and `connect()` is never called.
- `asAccount(id)`: middleware that sets `request.authContext` to a stub `AuthContext` with only `id`.
- Suite `two account budgets keyed on the same account…`:
  - It builds two limiters from `notesRateLimitData.noteCreate` using `ACCOUNT_KEYING`, the second with namespace `note-create-second`.
  - It points them at an unreachable Redis (`redis://127.0.0.1:1`).
  - It sends one POST through both on a real Express listener (port 0) using `fetch`.
  - It asserts a 200 response and that no logged error has code `ERR_ERL_DOUBLE_COUNT`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: exports `rateLimitStore(name)`, the store under test. The tests call its `init` and `increment`.
- `src/infrastructure/adapters/limits-redis.ts`: `stopLimitsRedis()` runs in `afterEach` to tear down the shared connection between tests.
- `tests/support/environment.ts`: `setEnvironment` sets or unsets `NODE_RATE_LIMIT_REDIS_URL`.
- `tests/support/stub.ts`: `asStub` casts partial objects, used for the store's `init` options and for `AuthContext`.
- `tests/support/rate-limit-harness.ts`: `withReloadedRateLimits` reloads the rate-limit module with the given environment so the limiters are built against the Redis config.
- `src/types/auth-context.ts` and `src/types/index.ts`: the `AuthContext` type is imported from `@types`.
- The second suite also imports the logger adapter, the `rate-limit` middleware (`buildRateLimiter`, `ACCOUNT_KEYING`) and `notesRateLimitData`. Of these, only the `rate-limit` middleware is a store-adjacent source file.

## Notes
- `jest.mock` is hoisted, so the factory can't close over module variables. That is why the fake client goes through `globalThis`.
- The first suite mocks the `redis` package. The second suite does not. It relies on an unreachable port, so counters fall back to memory while the store wrappers are the same ones a working Redis would run behind.
- The second suite fails if the store's `prefix` is dropped. Without a prefix, `express-rate-limit` can't tell the stores apart and reports `ERR_ERL_DOUBLE_COUNT`.
- It uses `fetch` against a real listener instead of supertest because a unit test must not boot the app.
- The in-memory test exists so the single-connect assertion can't pass merely by never reaching Redis.
