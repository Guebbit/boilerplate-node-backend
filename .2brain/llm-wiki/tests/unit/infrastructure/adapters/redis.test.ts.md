---
source: tests/unit/infrastructure/adapters/redis.test.ts
source_sha256: 129f631f1f17fe07300fd120ba94c5d7534656a5d7b400f922558941afbe6fcc
context_sha256: 53be4b2bcc1b3327e9b0bb98b5c11d706122d7cc7ce0e88dbc6a8f111134c840
generated_at: 2026-12-14T13:43:42.841228+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/redis.test.ts

## Purpose
Unit tests for two pure helpers in `src/infrastructure/adapters/redis.ts`: `isRedisConnectionError` and `configuredRedisUrl`. The rest of that module (client construction, close) is deliberately not covered here. It is exercised through the cache and rate-limit adapters that actually open a socket.

## Key elements
- **`isRedisConnectionError` suite**: builds the real node-redis error classes (`ClientClosedError`, `ClientOfflineError`, `ConnectionTimeoutError`, `SocketClosedUnexpectedlyError`, `SocketTimeoutError(1000)`) and uses `it.each` to assert each is recognised. It also asserts the function returns `false` for an ordinary `Error` (e.g. a `WRONGTYPE` message) and for `undefined`.
- **`configuredRedisUrl` suite**:
  - With `NODE_REDIS_HOST=cache`, `NODE_REDIS_PORT=6379` and password `p@ss/w#d`, the URL is `redis://:p%40ss%2Fw%23d@cache:6379`. The password is URL-encoded.
  - With no `NODE_REDIS_PASSWORD`, the URL is `redis://cache:6379`, with no credentials.
  - Both cases set `NODE_REDIS_URL` to `undefined`.

## Relationships
- **`src/infrastructure/adapters/redis.ts`**: the module under test. It supplies `isRedisConnectionError` and `configuredRedisUrl`, imported via the `@infrastructure/adapters/redis` alias.
- **`tests/support/environment.ts`**: supplies `setEnvironment`, imported via the `@tests/environment` alias. It sets the `NODE_REDIS_*` environment variables before each `configuredRedisUrl` assertion.

## Notes
- The test comment says node-redis errors all report `.name === 'Error'`. That is why the tests use the real classes rather than matching on name.
- `describe`, `it` and `expect` are used without imports, so they come from global test setup.
