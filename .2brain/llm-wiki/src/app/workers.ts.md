---
source: src/app/workers.ts
source_sha256: b844b2624ee723b0a0c4143a9a922843c1fc054278248df89e3b6fd269c24bd5
context_sha256: 269b938654e6687b19d609068072a6128742dd9aafd7397b34b04d3d4398b3ca
generated_at: 2026-12-14T07:38:04.630781+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/workers.ts

## Purpose

Registers the queue consumers for the worker process. It decides which queues this build consumes, filters them by the process's role, attaches them to RabbitMQ, and starts the durable-fallback job drain. Module-owned queues are not named here; they are collected from each enabled module's manifest.

## Key elements

- `registerImageWriteback()`: builds a per-collection image writeback lookup from `resolveImageTargets(enabledModules)` and passes it to `registerImageWritebackResolver`. Both the worker and the web process need it, because the web process runs the digest inline when the broker is unconfigured or down.
- `allConsumers()` (private): returns every `ModuleConsumer` this build knows:
  - `EMAIL_QUEUE` and `EMAIL_URGENT_QUEUE`: both use `handleEmailJob`, kind `external`, `prefetch: 5`. The urgent queue has its own consumer so ordinary mail never delays things like reset links.
  - `IMAGE_QUEUE`: `handleImageDigestJob`, kind `heavy`, `prefetch: 1`, because image work is CPU-bound.
  - `...resolveConsumers(enabledModules)`: consumers declared by modules, such as `worker.webhook.deliver` and `worker.account.export`. Adding a module needs no edit here.
- `registerWorkers()`: the entry point. It returns immediately if `isQueueEnabled()` is false. Otherwise it reads `NODE_WORKER_ROLE` from `serverConfig()` and keeps the consumers where `isServedBy(role, consumer)` is true. It calls `consumeFromQueue` for each one, and once all are registered it calls `startJobDrain(consumers, role)`.

## Relationships

- `src/infrastructure/adapters/queue.ts`: provides `consumeFromQueue`, `isQueueEnabled` and `EMAIL_URGENT_QUEUE`.
- `src/infrastructure/adapters/email.worker.ts` and `src/infrastructure/adapters/image.worker.ts`: provide the queue names and handlers wired directly here. `image.worker.ts` also provides `registerImageWritebackResolver`.
- `src/infrastructure/adapters/job-kinds.ts` (`isServedBy`): role filtering.
- `src/infrastructure/adapters/job-drain.ts` (`startJobDrain`): drains held jobs from the database for the same consumers and role.
- `src/kernel/registry.ts`: provides `resolveImageTargets`, `resolveConsumers` and the `ModuleConsumer` type.
- `src/modules.ts` (`enabledModules`): the module set passed to both resolvers.
- `src/infrastructure/runtime/config.ts`: supplies `NODE_WORKER_ROLE`.
- `src/infrastructure/adapters/logger.ts`: logging.
- `src/types/index.ts`: supplies `EmailJobPayloadSchema` and `ImageDigestJobPayloadSchema`, used to validate payloads.
- `src/app/worker-process.ts` and `src/app/process-boot.ts` are neighbors in the dependency graph. The file's own docs say `registerWorkers` is called by the worker process and `registerImageWriteback` is also needed by the web process.
- Tests: `tests/unit/app/workers.test.ts` and `tests/integration/job-drain.test.ts`.

## Notes

- `registerWorkers` is for the worker process only. The web process publishes jobs and never consumes them.
- The handler is wrapped as `(message) => consumer.handler(message)` rather than passed detached, because a module's handler may be a method.
- When the queue is disabled, nothing is consumed and the drain is not started.
- `allConsumers()` is called on each `registerWorkers()` call, and the same list is passed to both the consume step and `startJobDrain`.
