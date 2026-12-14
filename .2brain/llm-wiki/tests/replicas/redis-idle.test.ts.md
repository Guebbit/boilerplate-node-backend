---
source: tests/replicas/redis-idle.test.ts
source_sha256: 0bc98133c01f9a047af1ac0a49ae7c7e9da6acb22f3ebd0ddad69e320ed33548
context_sha256: c5e2b119ee0d749328bafae9574cf8d00faea5704134d44d89ccfa6e70e3529d
generated_at: 2026-12-14T08:43:23.136428+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/redis-idle.test.ts

## Purpose
An integration test that runs the shared Redis client against a real Redis instance and leaves it idle past its socket ceiling. `socketTimeout` in node-redis acts as an idle timer. Without a keepalive ping, a healthy client closed itself after one quiet second, so cache reads came back `unavailable` between requests. The test guards against that regression.

## Key elements
- `IDLE_MS` (2500 ms): longer than the 1s idle ceiling, so a client with no keepalive would already have closed.
- `describe('the shared Redis client, idle')`: the single suite.
  - `beforeAll`: starts a test Redis with `startRedis()`, builds a client with `createRedisClient(url)`, attaches a no-op `error` listener, then connects.
  - `afterAll`: calls `closeRedisClient(client)`, then stops the test Redis.
  - The test `stays ready past its idle ceiling and still answers` waits `IDLE_MS`, asserts `client.isReady` is `true`, then asserts `client.ping()` replies `'PONG'`.

## Relationships
- `src/infrastructure/adapters/redis.ts`: provides `createRedisClient`, `closeRedisClient` and the `RedisClient` type. These are the code under test. The module doc says this is the client every Redis adapter builds.
- `tests/replicas/support/redis.ts`: provides `startRedis` and the `TestRedis` type. They supply a real Redis, exposing `url` and `stop()`, for the test to connect to.

## Notes
- The test relies on real time passing (a 2.5s wait), not fake timers.
- The no-op `error` handler stops client errors from becoming unhandled events.
- The assertions depend on the adapter's idle ceiling being about 1s and on the adapter sending keepalive pings. Neither is configured in this file.
