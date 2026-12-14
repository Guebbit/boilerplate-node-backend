---
source: tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts
source_sha256: 810518fa754e5c0d7824cb791ea34f530aafb59ac25e9a89305a35ab267854c3
context_sha256: 82eb48ccae886d1f4cd7bf2d24ec564ca25da429c04120c59010caf4d3a7728e
generated_at: 2026-12-14T09:06:35.927127+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts

## Purpose
Unit tests guarding the rate limiter's Redis-backed store. They catch a regression where concurrent commands issued before the Redis handshake finished each called `connect()`. That raised `Socket already opened` and destroyed the client the first command was still using. The result was a limiter that silently passed requests through. The file runs in the normal `npm test` gate, with no containers, real Redis or multiple processes. The heavier `tests/replicas/shared-state.test.ts` covers the same property end to end.

## Key elements
- `connectCalls`: module-level counter of `connect()` invocations across the run.
- `fakeClient()`: Redis client double. `isReady` stays false until a 10 ms handshake resolves, and a second `connect()` during or after the handshake throws `Socket already opened`. `sendCommand` answers `SCRIPT` with a fake sha and anything else with `[1, 60_000]`, which is the shape `rate-limit-redis` expects. It also provides `on`, `destroy` and `close` mocks.
- `seam`: a `globalThis` property (`rateLimitFakeClient`) through which the hoisted `jest.mock('redis')` factory reaches the current fake client.
- Describe block "the rate limiter's Redis connection":
  - Two un-awaited `increment` calls produce exactly one `connect()`.
  - Both calls resolve and `destroy` is never called on the client.
  - With `NODE_RATE_LIMIT_REDIS_URL` unset, the store counts in memory and `connect()` is never called.
- `asAccount(id)`: middleware that sets `request.authContext` to a stub `AuthContext` with only `id`.
- Describe block "two account budgets keyed on the same account…":
  - Builds two rate limiters from `notesRateLimitData.noteCreate` with `ACCOUNT_KEYING`. The second uses the namespace `note-create-second`.
  - The Redis URL points to an unreachable port (`127.0.0.1:1`), so counters fall back to memory.
  - Mounts both limiters on one Express route, listening on port 0, and calls it with `fetch`.
  - Expects status 200 and no `ERR_ERL_DOUBLE_COUNT` among the errors captured from a spied `logger.error`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit-store.ts`: the unit under test, via `rateLimitStore('unit')` with `init` and `increment`. The second block exercises its `prefix` through `rate-limit`.
- `src/infrastructure/adapters/limits-redis.ts`: `stopLimitsRedis()` runs in `afterEach` to reset the shared connection. Its Redis client comes from the mocked `redis` module.
- `src/types/auth-context.ts` / `src/types/index.ts`: supply the `AuthContext` type (imported from `@types`) used by `asAccount`.
- `tests/support/environment.ts`: `setEnvironment` sets or unsets `NODE_RATE_LIMIT_REDIS_URL`.
- `tests/support/stub.ts`: `asStub` builds partial stubs for the store options and the auth context.
- `tests/support/rate-limit-harness.ts`: `withReloadedRateLimits` re-imports the rate-limit and logger modules with a given environment, so the limiters are built against the unreachable Redis.

## Notes
- The `redis` mock factory can't close over module variables because `jest.mock` is hoisted, which is why the `globalThis` seam exists.
- The in-memory test keeps the connection test honest: it shows the single-connect assertion can't pass just because Redis was never reached.
- The double-count test uses a real listener and `fetch` rather than supertest, since a unit test may not boot the app.
- The double-count test would fail if the store's `prefix` were dropped, because `express-rate-limit` could then no longer tell the two stores apart.
