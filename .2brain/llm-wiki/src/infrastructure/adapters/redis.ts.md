---
source: src/infrastructure/adapters/redis.ts
generated_at: 2026-12-14T10:35:51.162402+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/redis.ts

## Purpose
Holds what every Redis-backed adapter shares: assembling the Redis URL from environment config, the node-redis client options, the shared client type, graceful shutdown, and classification of "server unreachable" errors. Per-adapter concerns (the `error` listener, retry behaviour around `connect()`) are deliberately left to each adapter.

## Key elements
- `configuredRedisUrl()`: returns `NODE_REDIS_URL` if set. Otherwise it builds `redis://[:password@]host:port` from `NODE_REDIS_HOST`, `NODE_REDIS_PORT` and `NODE_REDIS_PASSWORD`. Returns `undefined` when neither is set, meaning "unconfigured" rather than an error. The password is URI-encoded.
- `createRedisClient(url)`: builds a node-redis client with the shared options.
- `RedisClient`: type derived from `ReturnType<typeof createRedisClient>`, so it reflects RESP2 rather than node-redis 6's RESP3 default.
- `closeRedisClient(client | undefined)`: calls `close()`. If that fails, it falls back to `destroy()`. It does nothing when no client was built.
- `isRedisConnectionError(error)`: `instanceof` check against `ClientClosedError`, `ClientOfflineError`, `ConnectionTimeoutError`, `SocketClosedUnexpectedlyError` and `SocketTimeoutError`.
- Internal `redisClientOptions(url)`, plus constants `COMMAND_TIMEOUT_MS` (1000) and `KEEPALIVE_PING_MS` (500).

## Relationships
- Reads `redisConfig()` from `config.ts` for the URL pieces.
- `cache.ts` and `limits-redis.ts` are sibling adapters that share this module. The docblocks say the cache builds a fresh client per connect attempt, while the rate limiter keeps one client across attempts. The rate limiter also uses `rate-limit-redis`'s raw commands, which the RESP2 setting is meant to keep compatible. `rate-limit-store.ts` sits in the rate-limiting path.
- `tests/replicas/redis-idle.test.ts` is a test for this module. It appears to target the idle and keepalive behaviour.

## Notes
- `reconnectStrategy: false` turns off background reconnecting. Each adapter drives its own recovery.
- `commandOptions.timeout` (1s) only covers commands still waiting to be written. It does not cover a reply that never arrives on a half-open connection. `socketTimeout` (1s) closes the socket after 1s idle to cover that case.
- `socketTimeout` is an idle timer, so `pingInterval` (500ms) keeps healthy connections alive. Without it the socket closed every quiet second and `cacheState()` read `unavailable` between requests.
- `RESP: 2` and `maintNotifications: 'disabled'` are set explicitly rather than inherited from node-redis 6 defaults.
- The node-redis error classes don't set `.name`, so matching is by `instanceof`, unlike `mongo-errors.ts`, which matches by `.name`.
- A docblock on `isRedisConnectionError` says a Redis outage deserves the same status as a Mongo outage, referring to `databaseErrorInterpreter` in `infrastructure/http/errors.ts`.
