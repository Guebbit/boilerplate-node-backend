---
source: src/infrastructure/adapters/redis.ts
source_sha256: 15e629727814eb1aabbe23578be95f216c6207dbfa125e3203b4468a2af375ff
context_sha256: 4860078caba21104711a91055583347c029e8ea61cc5e5eb94c1643f113de90e
generated_at: 2026-12-14T07:45:18.585565+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/redis.ts

## Purpose
Holds what every Redis-backed adapter shares: how the Redis URL is built from environment config, the node-redis client options (timeouts, keepalive, protocol), and how a client is closed on shutdown. Adapter-specific behavior (the `error` listener and the retry logic around `connect()`) is deliberately left to each adapter.

## Key elements
- `configuredRedisUrl()`: returns `NODE_REDIS_URL` if set. Otherwise it builds `redis://[:password@]host:port` from `NODE_REDIS_HOST`, `NODE_REDIS_PORT` and `NODE_REDIS_PASSWORD`, and the password is URI-encoded. It returns `undefined` when neither a URL nor a port is configured, which callers treat as "not configured" rather than an error.
- `createRedisClient(url)`: wraps `createClient` with the shared options.
- `RedisClient`: the type `createRedisClient` returns. It is derived from that function because node-redis 6's own `RedisClientType` defaults to RESP3 and this client uses RESP2.
- `closeRedisClient(client)`: a no-op for `undefined`. Otherwise it calls `close()` and falls back to `destroy()` if `close()` fails.
- `isRedisConnectionError(error)`: `instanceof` check against `ClientClosedError`, `ClientOfflineError`, `ConnectionTimeoutError`, `SocketClosedUnexpectedlyError` and `SocketTimeoutError`. It is true when the server was unreachable.
- Private `redisClientOptions(url)`:
  - 1s `connectTimeout`.
  - `reconnectStrategy: false`.
  - 1s command timeout (`commandOptions.timeout`) and 1s `socketTimeout`.
  - A `PING` every 500ms (`pingInterval`).
  - `RESP: 2`.
  - `maintNotifications: 'disabled'`.

## Relationships
- Reads its environment settings through `redisConfig()` from `config.ts`.
- `cache.ts` and `limits-redis.ts` are the Redis adapters this module serves. The comments describe the cache (fresh client per connect attempt, quiet degradation) and the rate limiter (one client kept across attempts, logs at `error`) as the two that differ in their own error and retry handling. `rate-limit-store.ts` is related through the rate-limit side. The comments reference `rate-limit-redis`'s raw commands, which rely on the RESP2 wire format.
- Tests: `tests/unit/infrastructure/adapters/redis.test.ts` is the unit test. `tests/replicas/redis-idle.test.ts` relates to the idle and keepalive behavior.

## Notes
- `commandOptions.timeout` only covers a command waiting to be written. It does not cover a missing reply, so `socketTimeout` guards against half-open connections.
- `socketTimeout` is an idle timer, so a healthy but quiet connection would also close after 1s. `pingInterval` (500ms) prevents this. Without it, the client closed between requests and `cacheState()` read `unavailable`.
- With `reconnectStrategy: false`, there is no background reconnect loop. Each adapter has to drive its own recovery.
- node-redis error classes never set `.name`, so matching is by `instanceof`. This differs from `mongo-errors.ts`, which matches by name.
- `RESP: 2` and `maintNotifications: 'disabled'` are set explicitly rather than inherited from node-redis 6's defaults.
- `isRedisConnectionError` is meant to deserve the same status as a Mongo outage, per the `databaseErrorInterpreter` reference in its docblock.
