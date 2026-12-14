---
source: tests/unit/infrastructure/adapters/redis.test.ts
source_sha256: 129f631f1f17fe07300fd120ba94c5d7534656a5d7b400f922558941afbe6fcc
context_sha256: 53be4b2bcc1b3327e9b0bb98b5c11d706122d7cc7ce0e88dbc6a8f111134c840
generated_at: 2026-12-14T09:01:27.901644+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/redis.test.ts

## Purpose
Unit tests for the two pure helpers in `src/infrastructure/adapters/redis.ts`: `isRedisConnectionError` and `configuredRedisUrl`. The rest of the Redis module (client construction, close) is not tested here. It is exercised through the cache and rate-limit adapters that actually open a socket.

## Key elements
- **`describe('isRedisConnectionError')`**
  - Uses `it.each` over real node-redis error instances: `ClientClosedError`, `ClientOfflineError`, `ConnectionTimeoutError`, `SocketClosedUnexpectedlyError` and `SocketTimeoutError(1000)`. Each must return `true`.
  - Checks that a plain `Error('WRONGTYPE ...')` and `undefined` return `false`.
- **`describe('configuredRedisUrl')`**
  - With `NODE_REDIS_HOST`, `NODE_REDIS_PORT` and `NODE_REDIS_PASSWORD` set, the URL is `redis://:p%40ss%2Fw%23d@cache:6379`. The password `p@ss/w#d` is URL-encoded.
  - With no password, the URL is `redis://cache:6379`, with no credentials.
  - Both cases set `NODE_REDIS_URL: undefined`.

## Relationships
- Imports `isRedisConnectionError` and `configuredRedisUrl` from `@infrastructure/adapters/redis` (`src/infrastructure/adapters/redis.ts`), the module under test.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`). It sets the `NODE_REDIS_*` environment variables before each `configuredRedisUrl()` call.
- Imports the error classes from the `redis` package.

## Notes
- The test comment says node-redis error classes each report `.name === 'Error'`. This suggests recognition cannot rely on `name`. The test only checks that real instances are recognised, so the detection mechanism is not visible here.
- Setting `NODE_REDIS_URL` to `undefined` in the tests suggests an explicit URL takes precedence over host, port and password. The tests do not cover that case.
