---
source: tests/support/container-engine.ts
source_sha256: ec6f94b8f5ae114dda5cb40ec6a1823ab62d588f64b488d3851892a7dc264b62
context_sha256: b424f37666b4c1cec1ebf0f125b779ab43f341106722b0c42591643091a82da5
generated_at: 2026-12-14T13:24:16.635946+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/container-engine.ts

## Purpose
Starts throwaway containers from tests using the CLI of the container engine the repo already names (`CONTAINER_ENGINE`, defaulting to podman). It exists instead of testcontainers, which needs a Docker socket and would force every machine and CI to export a podman socket as `DOCKER_HOST`. It serves the suites that need a real service, `tests/replicas` (Redis) and `tests/broker` (RabbitMQ), and it also reaps containers that killed runs left behind.

## Key elements
- `containerEngine`: the engine binary, `process.env.CONTAINER_ENGINE ?? 'podman'`.
- `ContainerSpec`: the input to `startContainer`.
  - `image`, `namePrefix` and `ports` are required.
  - `env`, `labels`, `mounts` (in `-v` form) and `args` (which replace the image's command) are optional.
- `RunningContainer`: the result, with these fields:
  - `name`: the generated container name, for `exec`.
  - `hostPorts`: the host ports, in `ports` order.
  - `stop()`: runs `rm -f` and never rejects, so it is safe in an `afterAll`.
- `containerEngineAvailable()`: runs `<engine> info` synchronously and returns whether it succeeded.
- `OWNER_LABEL` (`node-backend.owner-pid`): the label holding the pid of the process that started the container. It is exported.
- `orphanedContainerIds(rows, alive?)`: a pure function.
  - It parses `ps` rows of `<id> <labels>` and returns the ids whose owner pid is dead.
  - Rows it cannot parse are skipped.
  - The liveness check defaults to `isProcessAlive` and can be injected for tests.
- `startContainer(spec)`: the main entry point.
  1. It generates the name `<namePrefix>-<8 chars of a UUID>`.
  2. It reaps orphaned containers.
  3. It allocates one free host port per requested port.
  4. It runs `run -d --rm --name … --label …`, publishing the ports and passing the mounts and env.
  5. It resolves to a `RunningContainer`, or rejects if the engine errors.
- `reapOrphanedContainers` (internal): lists containers with the test label via `ps -a --filter`, then removes the orphans with `rm -f`. It is best effort, and a failure only logs a `console.warn`.

## Relationships
- `process-alive.ts`: provides `isProcessAlive`, the default owner check for orphan detection.
- `spawned-app.ts`: provides `freePort`, used to pick the host ports.
- `tests/broker/support/rabbitmq.ts`, `tests/replicas/support/redis.ts` and `tests/storage/support/garage.ts`: per-service helpers in the same support layout. They presumably call `startContainer`, but the file's own docs name only the Redis and RabbitMQ suites.
- `tests/replicas/shared-state.test.ts`: lives in the Redis suite that uses this file. The file does not show how.
- `tests/unit/support/container-engine.test.ts`: the unit test. `orphanedContainerIds` is pure so it can be tested without an engine.
- `src/infrastructure/adapters/logger.ts`: the file shows no direct interaction with it.

## Notes
- `--rm` only fires when a container exits, and Redis never does. A killed jest run skips its `afterAll`, so cleanup depends on the next `startContainer` call reaping containers whose owner pid is dead.
- A live owner's containers, such as a parallel lane's, are never touched.
- Every container carries the `node-backend.test=1` label plus the owner-pid label.
- The reaper's `console.warn` carries an eslint-disable comment because the failure is deliberately reported, not thrown.
