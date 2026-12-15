---
source: tests/replicas/redis-idle.test.ts
source_sha256: 0bc98133c01f9a047af1ac0a49ae7c7e9da6acb22f3ebd0ddad69e320ed33548
context_sha256: c5e2b119ee0d749328bafae9574cf8d00faea5704134d44d89ccfa6e70e3529d
generated_at: 2026-12-14T13:19:06.446775+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/redis-idle.test.ts

## Purpose
An integration test that runs the shared Redis client against a real Redis and leaves it idle past its socket ceiling. node-redis' `socketTimeout` is an idle timer. Without the keepalive ping, a healthy client closed itself after one quiet second, and cache reads came back `unavailable` between requests. The test guards against that regression.

## Key elements
- `IDLE_MS` (2500): the idle wait. It is longer than the 1s idle ceiling, so a client with no keepalive would already have closed.
- `beforeAll`: starts a Redis with `startRedis()`, builds a client with `createRedisClient(url)`, attaches a no-op `error` listener, then calls `connect()`.
- `afterAll`: closes the client with `closeRedisClient`, then stops the Redis instance.
- The single test, "stays ready past its idle ceiling and still answers": waits `IDLE_MS`, asserts `client.isReady` is `true`, then asserts `client.ping()` returns `'PONG'`.

## Relationships
- `src/infrastructure/adapters/redis.ts`: supplies `createRedisClient`, `closeRedisClient` and the `RedisClient` type. These are the code under test, and the module doc calls this the client "every Redis adapter builds".
- `tests/replicas/support/redis.ts`: supplies `startRedis` and the `TestRedis` type. The test uses its `url` to connect and its `stop()` to clean up.

## Notes
- The no-op `error` handler stops error events from being thrown as unhandled during the test.
- The test depends on real elapsed time, so it takes at least 2.5s.
- The 1s ceiling is not set in this file. It comes from the adapter's client configuration, and the test assumes it.
