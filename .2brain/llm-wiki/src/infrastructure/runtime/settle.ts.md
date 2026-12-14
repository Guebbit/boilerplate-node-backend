---
source: src/infrastructure/runtime/settle.ts
source_sha256: 17413996186cf62d127ee618d0d28b5c6d066f2b6068101dbca7b021e276a054
context_sha256: 5c13a761ac65b5a08337652d6d0871961748b03a156c4b063a824e3761cf48fd
generated_at: 2026-12-14T08:04:30.863628+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/settle.ts

## Purpose
Provides a single helper for waiting out in-flight work during shutdown, with a time ceiling. Adapters that must not exit mid-task (queue handlers, renders) share it, so hung work cannot block shutdown indefinitely.

## Key elements
- `settleWithin(pending, timeoutMs): Promise<void>`: the only export. It takes a read-only set of promises and a timeout in milliseconds. It resolves when every promise in the set has settled (via `Promise.allSettled`) or when the timeout elapses, whichever comes first. It never rejects.

## Relationships
The neighbor files are not visible in this file. It imports nothing and exports one function. Its doc comment says it is shared by adapters that must not exit mid-task, such as queue handlers and renders. The likely callers are `src/infrastructure/adapters/queue.ts` and `src/infrastructure/adapters/job-drain.ts`, but this file does not confirm that, and it says nothing about how `process-boot.ts`, `idempotency.ts` or `provider-registry.ts` use it.

## Notes
- If `pending` is empty, it returns an already-resolved promise and starts no timer.
- The set is read once, when the function is called. Promises added afterwards are not waited on.
- Whether work finished or timed out, the caller gets the same `void` result. Timeouts are not signalled, and the function does not cancel the work.
- The deadline timer is `unref()`'d, so it never keeps the process alive. It is also cleared in `.finally` once the race ends.
