---
source: tests/replicas/support/redis.ts
source_sha256: 79efc8bfacb53bd3be3ea07bb278bbc3088d51af79fbba5526f5d7b8252be55b
context_sha256: 762d4b33fd63c57aab9f91ffdbfa8839fb1b4e5e7567250fb94ee7db8fd12eaa
generated_at: 2026-12-14T13:21:03.008997+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/redis.ts

## Purpose
Gives the replicas test suite a real Redis to count against. It uses an externally provided Redis if one is configured. Otherwise it starts a throwaway container with the repo's existing container engine, so no new dependency such as testcontainers is needed.

## Key elements
- `startRedis()` is the only runtime export. It resolves to a `TestRedis`, and it picks a Redis in this order:
  1. If `NODE_TEST_REDIS_URL` is set (after trimming), it returns that URL with a no-op `stop`. CI uses this path with a service container.
  2. If no container engine is on PATH, it rejects with an error that explains the env override and `CONTAINER_ENGINE` (default podman).
  3. Otherwise it calls `startContainer` with the image, the name prefix `node-backend-replicas-redis` and port 6379. It then waits for `PING` to return `+PONG` and resolves with `redis://127.0.0.1:<hostPort>` and the container's `stop`.
- `TestRedis` is an interface with `url` (the connection URL with the published host port) and `stop()` (removes the container).
- `image()` returns `NODE_TEST_REDIS_IMAGE` if set. Otherwise it reads the `cache` service image from `compose.yaml` via `composeImage`, so tests run on the same Redis as dev and production.
- `waitForPong(port, timeoutMs)` opens a raw TCP socket to `127.0.0.1`, sends `PING\r\n` and expects a reply starting with `+PONG`. It retries every 250 ms through `retryUntil`. On timeout it throws `Redis never answered on <port>: ...`. `startRedis` calls it with a 60 s timeout.

## Relationships
- `tests/support/container-engine.ts` provides `containerEngine`, `containerEngineAvailable` and `startContainer`. This file uses them to start the container and get its mapped host port and `stop`.
- `tests/support/compose-image.ts` provides `composeImage`, which resolves the Redis image.
- `tests/support/eventually.ts` provides `retryUntil`, which drives the readiness polling.
- `tests/replicas/redis-idle.test.ts` and `tests/replicas/shared-state.test.ts` are the neighbors that use this helper to get a Redis.
- `src/infrastructure/adapters/logger.ts` is listed as a graph neighbor. This file does not import or call it directly.

## Notes
- The readiness check is a raw socket `PING`, not a Redis client.
- In the env-override case `stop` does nothing, so the external Redis is never touched or removed.
- The container name is per run. A container left by a killed run is reaped by the next run's start once its owner process is gone, which is handled in `startContainer`, not here.
- Inside a container the suite cannot start its own Redis, so `NODE_TEST_REDIS_URL` is the only option there.
- The `@tests/...` import alias is used for the support modules.
