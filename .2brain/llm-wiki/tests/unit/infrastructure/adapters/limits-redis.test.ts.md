---
source: tests/unit/infrastructure/adapters/limits-redis.test.ts
source_sha256: 5f8419dc174681914814eabc651564bccdbcdf272d34101f9a2bc3f4851c5645
context_sha256: f7fc64e5a0fd000c06ee300b86a8c107b715907b657729601ba417aca47e802f
generated_at: 2026-12-14T13:41:08.202405+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/limits-redis.test.ts

## Purpose
Unit tests for the `limits` Redis adapter (`@infrastructure/adapters/limits-redis`), which stores rate-limit counters and single-use claims on a dedicated Redis instance. The tests assert three properties. The adapter takes its URL only from `NODE_RATE_LIMIT_REDIS_URL`. A claim is exactly one `SET NX EX` command. Failures never reject and instead return the caller's safe fallback.

## Key elements
- **Mocks**: `redis` is mocked so `createClient` returns `mockClient`. Its `connect`, `sendCommand`, `destroy` and `close` are backed by `mockConnect`, `mockSendCommand`, `mockDestroy` and `mockClose`. The logger is also mocked.
- **`freshLimits()`**: calls `jest.resetModules()` and then `require`s the adapter. The adapter memoises its client in module scope, so each case needs a fresh import.
- **`beforeEach`**: sets default successful mock behaviour (`sendCommand` resolves `'OK'`). It also sets `NODE_RATE_LIMIT_REDIS_URL=redis://limits:6379` and `NODE_RATE_LIMIT_REDIS_PREFIX=rate-limit` through `setEnvironment`.
- **`limitsRedisUrl` tests**:
  - It returns the limits URL.
  - It returns `undefined` when the limits URL is unset, even if `NODE_REDIS_URL` and `NODE_REDIS_PORT` are set (no fallback to the cache Redis).
- **`claimLimitsKey` tests**:
  - It sends `['SET', 'rate-limit:claim:<key>', '1', 'NX', 'EX', '<ttl>']` and returns `'claimed'`.
  - A `null` reply returns `'taken'`.
  - With no URL it returns `'unavailable'` and never calls `createClient`.
  - On a Redis error it returns `'unavailable'` instead of rejecting, and `destroy` is called.
- **`isLimitsKeyClaimed` tests**:
  - It sends a single `['EXISTS', 'rate-limit:claim:<key>']` command with no writes.
  - Replies of `1` and `0` give `true` and `false`.
  - It returns `false` on a failure or when no URL is set.

## Relationships
- Tests `src/infrastructure/adapters/limits-redis.ts`, importing it through the `@infrastructure/adapters/limits-redis` alias. The tests cover `limitsRedisUrl`, `claimLimitsKey` and `isLimitsKeyClaimed`.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set and unset the environment variables the adapter reads.

## Notes
- Claim keys are namespaced as `<prefix>:claim:<key>`, where the prefix comes from `NODE_RATE_LIMIT_REDIS_PREFIX`.
- The `SET` command's TTL is passed as a string (`'600'`).
- The `require` in `freshLimits` has an eslint-disable comment because `jest.resetModules` needs a synchronous require.
