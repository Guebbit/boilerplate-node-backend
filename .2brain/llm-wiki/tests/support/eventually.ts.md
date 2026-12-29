---
source: tests/support/eventually.ts
source_sha256: ed7e05bfcb36b0d399b1e9fce5de6c039e8a6e8ef3b514e457eb112abfa29ceb
context_sha256: f15d12c3ef94a5bfb031284fbccc382c83e1c11d37a535805786c1021bd7a9e8
generated_at: 2026-12-29T05:28:35.622524+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/eventually.ts

## Purpose
Test helpers for waiting on things that happen asynchronously and are not awaited by the code under test, such as a detached mail enqueue, a fire-and-forget notice, or a container or socket that is not up yet. Both helpers poll rather than sleep a fixed time. They return as soon as the condition holds, so fast machines pay nothing and slow ones get the whole window.

## Key elements
- `eventually(done, windowMs = 3000)` polls `done` (sync or async boolean, and it may read a database) every 20 ms until it returns true or the window closes. It never throws and resolves either way, so the assertion after it fails with its own message instead of an opaque timeout.
- `retryUntil(attempt, deadlineMs, intervalMs)` runs an async `attempt` until it resolves. Each rejection is retried after `intervalMs`. Once the deadline has passed, the last rejection is rethrown. It returns the attempt's resolved value (`Promise<T>`).
- `pause(ms)` is a private `setTimeout`-based delay shared by both helpers. It is not exported.

## Relationships
The graph lists broker tests (`live-broker`, `queue-broker`, `worker-shutdown`), integration tests (`lease`, `upload-claim`), replica tests (`rolling-restart`), and `tool.test.ts`. It also lists support modules (`broker/support/rabbitmq.ts`, `replicas/support/copies.ts`, `replicas/support/redis.ts`, `spawned-app.ts`). These are the neighbors that use this file's helpers. The file itself has no imports and depends on nothing else.

## Notes
- The two helpers handle failure differently. `eventually` swallows timeouts and leaves the failure to the caller's assertion. `retryUntil` surfaces the final attempt's error.
- `retryUntil` checks the deadline only after an attempt rejects. A slow attempt can therefore overrun `deadlineMs`, and at least one attempt always runs.
- `eventually` checks `done` before the deadline, so `done` runs at least once even with a zero window.
