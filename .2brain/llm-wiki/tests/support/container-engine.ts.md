---
source: tests/support/container-engine.ts
source_sha256: ec6f94b8f5ae114dda5cb40ec6a1823ab62d588f64b488d3851892a7dc264b62
context_sha256: b424f37666b4c1cec1ebf0f125b779ab43f341106722b0c42591643091a82da5
generated_at: 2026-12-14T08:46:03.375443+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/container-engine.ts

## Purpose
Test helper that starts throwaway containers using the repo's own container engine (`CONTAINER_ENGINE`, defaulting to podman) instead of testcontainers, which would require a Docker socket (`DOCKER_HOST`) on a podman-first setup. It serves the suites that need a real service: `tests/replicas` (Redis) and `tests/broker` (RabbitMQ).

## Key elements
- `containerEngine` — engine binary name: `process.env.CONTAINER_ENGINE ?? 'podman'`.
- `ContainerSpec` — input for one container: `image`, `namePrefix`, `ports` (container-side), and optional `env`, `labels`, `mounts` (`-v` form) and `args` (replaces the image's command).
- `RunningContainer` — result: generated `name`, `hostPorts` (in `ports` order), and `stop()`, which never rejects.
- `containerEngineAvailable()` — runs `<engine> info` synchronously and returns whether it succeeded.
- `startContainer(spec)` — reaps orphans, allocates a free host port per requested port, then runs `<engine> run -d --rm --name <prefix>-<8 hex chars of a UUID>` with the labels, port publishes, mounts, and env, followed by the image and args. Rejects if the engine errors.
- `OWNER_LABEL` (`node-backend.owner-pid`) — exported label holding the starting process's pid.
- `orphanedContainerIds(rows, alive?)` — pure function. Takes `ps` rows of `<id> <labels>` and returns the IDs whose owner pid is no longer alive. Rows it can't parse are skipped. The `alive` check is injectable and defaults to `isProcessAlive`.
- `reapOrphanedContainers` (internal) — runs `ps -a` filtered by the test label, then `rm -f` on the orphans. It is best effort: failures are only logged with `console.warn`.

## Relationships
- Imports `isProcessAlive` from `tests/support/process-alive.ts` for the owner-liveness check.
- Imports `freePort` from `tests/support/spawned-app.ts` to pick host ports.
- Consumed by the suite support files `tests/broker/support/rabbitmq.ts`, `tests/replicas/support/redis.ts` and `tests/storage/support/garage.ts`. `tests/replicas/shared-state.test.ts` is also linked to it in the graph.
- `tests/unit/support/container-engine.test.ts` tests it, notably `orphanedContainerIds`.
- `src/infrastructure/adapters/logger.ts` is a graph neighbor, but this file has no visible interaction with it.

## Notes
- Every container carries the label `node-backend.test=1` plus the owner-pid label, so a sweep can find it.
- `--rm` alone doesn't clean up. Redis never exits, and a killed jest run never reaches its `afterAll`. Cleanup therefore relies on the next `startContainer` call removing containers whose owner pid is dead.
- Containers owned by a live process, such as a parallel lane, are never removed.
- The pid is parsed from the `.Labels` string (`k=v,k=v`) by label name. The regex is built from `OWNER_LABEL` so the two can't drift apart.
- The host ports come from `freePort()` before the container binds them, so another process could take one in the gap.
