---
source: tests/replicas/support/redis.ts
source_sha256: 79efc8bfacb53bd3be3ea07bb278bbc3088d51af79fbba5526f5d7b8252be55b
context_sha256: 762d4b33fd63c57aab9f91ffdbfa8839fb1b4e5e7567250fb94ee7db8fd12eaa
generated_at: 2026-12-14T08:44:23.530978+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/redis.ts

## Purpose
Provides a Redis instance for the replicas test suite. It either uses an already-running Redis from an environment variable or starts a throwaway container using the container engine the repo already names, so no new dependency such as testcontainers is needed.

## Key elements
- `TestRedis` (interface): `{ url, stop }`. `url` is the connection URL and `stop` removes the container.
- `startRedis()`: the main export. It resolves to a `TestRedis` in one of three ways:
  1. If `NODE_TEST_REDIS_URL` is set and non-blank, it returns that URL with a no-op `stop`. CI uses this path with a service container.
  2. If no container engine is found, it rejects with an error that explains how to fix it.
  3. Otherwise it starts a container, waits for Redis to answer, and returns `redis://127.0.0.1:<port>` with the container's `stop`.
- `image()` (internal): returns `NODE_TEST_REDIS_IMAGE` if set. Otherwise it reads the `cache` service image from `compose.yaml` through `composeImage`.
- `waitForPong(port, timeoutMs)` (internal): opens a raw TCP socket to `127.0.0.1:port`, sends `PING`, and expects a reply starting with `+PONG`. It retries every 250 ms until the timeout, and a timeout rejects with "Redis never answered on <port>". `startRedis` uses a 60 s timeout.

## Relationships
- `tests/support/container-engine.ts` supplies `containerEngine`, `containerEngineAvailable` and `startContainer`. `startRedis` calls `startContainer` with image `image()`, name prefix `node-backend-replicas-redis` and port 6379. It uses the first returned host port.
- `tests/support/compose-image.ts` supplies `composeImage`, which resolves the Redis image so the suite runs on the same Redis as dev and production.
- `tests/support/eventually.ts` supplies `retryUntil`, which drives the PING polling.
- `tests/replicas/redis-idle.test.ts` and `tests/replicas/shared-state.test.ts` are the consumers. They call `startRedis` to get a Redis to count in.
- `src/infrastructure/adapters/logger.ts` is listed as a graph neighbor, but this file does not import or use it.

## Notes
- Cleanup of containers from killed runs is not done here. A comment says the next run's `startContainer` reaps containers whose owner process is gone.
- Inside a container the suite cannot start its own Redis, so `NODE_TEST_REDIS_URL` is the only option there.
- With the env override, `stop` does nothing, because the external Redis is not owned by the test.
- The engine is chosen through `CONTAINER_ENGINE`, which defaults to podman according to the error message.
- The readiness check only inspects the first data chunk, and any reply other than `+PONG` rejects that attempt.
