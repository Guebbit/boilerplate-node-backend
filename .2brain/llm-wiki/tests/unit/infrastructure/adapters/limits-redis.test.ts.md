---
source: tests/unit/infrastructure/adapters/limits-redis.test.ts
source_sha256: 5f8419dc174681914814eabc651564bccdbcdf272d34101f9a2bc3f4851c5645
context_sha256: f7fc64e5a0fd000c06ee300b86a8c107b715907b657729601ba417aca47e802f
generated_at: 2026-12-14T08:59:13.356588+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/limits-redis.test.ts

## Purpose
Unit tests for the `limits` Redis adapter (`@infrastructure/adapters/limits-redis`), which holds rate-limit counters and single-use claims on a dedicated Redis instance. The tests assert three properties: the URL comes only from `NODE_RATE_LIMIT_REDIS_URL` (never inherited from the cache Redis), a claim is exactly one namespaced `SET NX EX`, and failures never reject but return the caller's safe fallback.

## Key elements
- **Mocks**: `redis`'s `createClient` is mocked to return `mockClient`, whose `connect`, `sendCommand`, `destroy` and `close` are `jest.fn()`s. The `@infrastructure/adapters/logger` module is replaced with no-op functions.
- **`freshLimits()`**: calls `jest.resetModules()` and then `require`s the adapter. This discards the adapter's module-scope memoised client, so each case gets a fresh import.
- **`beforeEach`**: makes `connect`, `close` and `sendCommand` resolve (`sendCommand` resolves `'OK'`). It sets `NODE_RATE_LIMIT_REDIS_URL=redis://limits:6379` and `NODE_RATE_LIMIT_REDIS_PREFIX=rate-limit` through `setEnvironment`.
- **`limitsRedisUrl`**
  - Returns the limits URL.
  - Returns `undefined` when only `NODE_REDIS_URL` and `NODE_REDIS_PORT` are set, so it never falls back to the cache Redis.
- **`claimLimitsKey(key, ttl)`**
  - Sends `['SET', 'rate-limit:claim:<key>', '1', 'NX', 'EX', '<ttl>']` and resolves `'claimed'` on an `OK` reply.
  - Resolves `'taken'` on a `null` reply.
  - Resolves `'unavailable'` without calling `createClient` when no URL is set.
  - Resolves `'unavailable'` instead of rejecting when `sendCommand` fails, and calls `destroy` on the client.
- **`isLimitsKeyClaimed(key)`**
  - Sends a single `['EXISTS', 'rate-limit:claim:<key>']` and never writes.
  - Resolves `true` for reply `1` and `false` for `0`.
  - Resolves `false` on a Redis error or when no URL is set.

## Relationships
- Tests `src/infrastructure/adapters/limits-redis.ts` (`limitsRedisUrl`, `claimLimitsKey`, `isLimitsKeyClaimed`) through its public exports, with the `redis` client and the logger mocked.
- Imports `setEnvironment` from `tests/support/environment.ts` (via the `@tests/environment` alias) to set and unset the `NODE_RATE_LIMIT_REDIS_*` and `NODE_REDIS_*` variables per case.

## Notes
- Because the adapter memoises its client at module scope, every case must obtain it through `freshLimits()`. A top-level import would leak state between tests.
- The mock call history is not cleared in this file. The assertion `expect(mockCreateClient).not.toHaveBeenCalled()` therefore relies on Jest config (e.g. `clearMocks`/`resetMocks`) or on no earlier case having dialled, and that config is not visible here.
- `mockClient.isReady` is fixed at `false`.
