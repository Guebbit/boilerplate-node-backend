---
source: src/app/workers.ts
generated_at: 2026-12-14T10:28:31.069537+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/workers.ts

## Purpose
Registers queue consumers for the worker process (`src/app/worker-process.ts` is its neighbor in the app layer; the doc comments name `src/worker.ts` as the runner). It is the assembly point that decides which queues this build consumes: it names the infrastructure email and image queues directly, and collects module-owned queues from each enabled module's manifest via `resolveConsumers`, so adding a module's consumer needs no edit here. It also starts draining the durable fallback job queue for the same role.

## Key elements
- **`registerImageWriteback()`**: Resolves each enabled module's `imageTargets` (via `resolveImageTargets`) and registers a resolver with the image pipeline (`registerImageWritebackResolver`). This tells the pipeline where each collection's finished image is written back. Needed by both process roles, since the web process runs the digest inline when the broker is unconfigured or down.
- **`allConsumers()`** (private): Builds the full list of `ModuleConsumer`s, regardless of role:
  - `EMAIL_QUEUE`: kind `external`, `handleEmailJob`, `EmailJobPayloadSchema`, prefetch 5.
  - `EMAIL_URGENT_QUEUE`: same handler and schema on its own consumer, so ordinary mail never waits ahead of urgent mail such as reset links. Kind `external`, prefetch 5.
  - `IMAGE_QUEUE`: kind `heavy`, `handleImageDigestJob`, `ImageDigestJobPayloadSchema`, prefetch 1 (CPU-bound work).
  - `...resolveConsumers(enabledModules)`: module-declared consumers.
- **`registerWorkers()`**: Returns a `Promise<void>`. If the queue is disabled, it logs and resolves immediately. Otherwise it reads `NODE_WORKER_ROLE` from `serverConfig()`, keeps the consumers where `isServedBy(role, consumer)` is true, and calls `consumeFromQueue` for each. Once all are registered, it calls `startJobDrain(consumers, role)`.

## Relationships
- **`src/app/worker-process.ts`** and **`src/app/process-boot.ts`**: sit in the same app layer. The doc comments say `registerWorkers` is called once by the worker process (`src/worker.ts`) and never by the web process.
- **`src/infrastructure/adapters/queue.ts`**: supplies `consumeFromQueue`, `EMAIL_URGENT_QUEUE` and `isQueueEnabled`.
- **`src/infrastructure/adapters/email.worker.ts`** and **`src/infrastructure/adapters/image.worker.ts`**: supply the queue names and job handlers. `image.worker.ts` also supplies `registerImageWritebackResolver`.
- **`src/infrastructure/adapters/job-kinds.ts`**: supplies `isServedBy`, which filters consumers by role and kind.
- **`src/infrastructure/adapters/job-drain.ts`**: supplies `startJobDrain`, which drains held jobs for the consumers this role serves.
- **`src/infrastructure/adapters/logger.ts`**: used for progress logging.
- **`src/infrastructure/runtime/config.ts`**: supplies `serverConfig()` and the worker role.
- **`src/kernel/registry.ts`**: supplies `resolveImageTargets`, `resolveConsumers` and the `ModuleConsumer` type.
- **`src/modules.ts`**: supplies `enabledModules`.
- **`src/types/index.ts`** (`@types`): supplies the email and image-digest payload schemas.
- **Tests**: `tests/unit/app/workers.test.ts` covers this file. `tests/integration/job-drain.test.ts` and `tests/unit/scripts/ops/reencrypt.test.ts` are related neighbors.

## Notes
- A module cannot call `consumeFromQueue` itself. The `ModuleConsumer` mechanism in `src/kernel/registry.ts` exists for this reason.
- `handler` is wrapped as `(message) => consumer.handler(message)` instead of being passed detached, because a module's handler may be a method.
- `registerWorkers` is a no-op when RabbitMQ is disabled, so the durable-drain step is also skipped in that case.
- `Stryker disable` comments exclude the log lines from mutation testing.
- Doc reference: `docs/understand/rabbitmq.md`.
