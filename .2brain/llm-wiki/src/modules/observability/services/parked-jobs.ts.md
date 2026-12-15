---
source: src/modules/observability/services/parked-jobs.ts
source_sha256: 741c046f85530145f69e78d7f6471da348a5ae9148bddcc1b4b791af29f87109
context_sha256: fbdf0fbfdd140a16fd8c44d18a68d792e5695cc068555ec5b01e0f6452d3c014
generated_at: 2026-12-14T12:10:47.672149+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/parked-jobs.ts

## Purpose
Provides the queue half of `GET /observability/health`: each worker queue's current dead-letter ("parked") depth, read live from the broker. Unlike the dependency-health service, it does I/O, because a queue's parked count isn't held in this process's memory. It is a thin wrapper over the queue adapter.

## Key elements
- `queueHealth()`: returns `Promise<ObservabilityHealthQueue[]>` by delegating directly to `parkedCounts()`. The result uses the wire shape that `ObservabilityHealth.queues` declares.

## Relationships
- `src/infrastructure/adapters/queue.ts`: supplies `parkedCounts`, which does the actual broker read.
- `src/types/index.ts`: supplies the `ObservabilityHealthQueue` type.
- `src/modules/observability/services/health.ts`, `src/modules/observability/services/index.ts` and `src/modules/observability/tests/unit/parked-jobs.test.ts` are linked in the dependency graph. This file's content doesn't show how they use it, though the test file presumably covers it.

## Notes
- If a queue can't be reached, the result is empty for that queue instead of zero-filled. This avoids a false "nothing is parked." The details are in `parkedCounts`'s own docblock.
- The file's docblock cites the job-health service's reasoning for its own `leases` query as the precedent for doing I/O here.
- Further background is referenced in `docs/modules/observability.md#alert-rules`.
