---
source: src/infrastructure/runtime/settle.ts
source_sha256: 17413996186cf62d127ee618d0d28b5c6d066f2b6068101dbca7b021e276a054
context_sha256: 5459a6c209cdc768b128786c2d55d44716bde77050b59d22ff6a541563d15f3f
generated_at: 2026-12-14T10:56:23.726097+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/settle.ts

## Purpose
Provides a single helper for waiting out in-flight work during shutdown, with a time ceiling. Adapters that must not exit mid-task (queue handlers, renders) share it, so hung work cannot hold shutdown hostage.

## Key elements
- `settleWithin(pending, timeoutMs)`: returns a `Promise<void>` that resolves when every promise in `pending` has settled or `timeoutMs` has elapsed, whichever comes first. It never rejects.
  - Returns an already-resolved promise if `pending` is empty.
  - Races `Promise.allSettled(pending)` against a timeout promise. Rejections in the pending work are swallowed, not propagated.
  - Clears the timer in `.finally`, so a fast settle leaves no timer behind.

## Relationships
The listed neighbors are in the same dependency graph. The file's own doc comment says it is shared by every adapter that must not exit mid-task, such as queue handlers and renders. Its content doesn't show how each neighbor calls it. The likely consumers are the adapters and services in the neighbor list (`job-drain.ts`, `queue.ts`, `export.ts`), and `process-boot.ts` is likely the shutdown orchestration. These are inferences from the graph, not from this file's code. The file itself imports nothing.

## Notes
- `pending` is read once, at call time. Promises added to the caller's set afterwards are not waited on.
- The timeout does not cancel or abort the pending work. It only stops waiting, so timed-out work may still be running.
- The timer is `unref()`'d, so the deadline alone never keeps the Node process alive.
- Timeout expiry resolves silently, so callers can't tell from the result whether everything settled or the deadline hit.
