---
source: tests/replicas/support/event-stream.ts
source_sha256: 9ddd0d8ee06fcee73c9c91a42701e558e0817b5b07a8a79f992306fe51716477
context_sha256: 636c1186b8dc0d779f47939cf062ccb810f90250450a7f1259961f7d66ca7b8b
generated_at: 2026-12-14T13:20:33.530242+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/event-stream.ts

## Purpose
A test helper for the multi-copy (replicas) suite. It opens a Server-Sent Events stream on one specific copy of the app, keeps reading it as text, and lets a test wait for a named event. It uses plain `fetch` because the tests care about what each copy puts on the wire. See `docs/operate/hosting.md`.

## Key elements
- **`HeldStream`** (interface): the handle for an open stream.
  - `received()` returns everything read so far as one string.
  - `waitForEvent(event, timeoutMs)` resolves once a frame named `event` has arrived. It rejects after `timeoutMs`.
  - `close()` aborts the connection and resolves once the background read loop has finished.
- **`openEventStream(base, path, cookie)`**: sends a GET to `${base}${path}` with the `Cookie` header and an `AbortController` signal. It returns a `Promise<HeldStream>`.
  - It throws an `Error` if the response is not 200 or has no body.
  - Otherwise it starts a recursive read loop that decodes chunks (streaming `TextDecoder`) and appends them to an in-memory string.

## Relationships
- **`tests/support/eventually.ts`**: `waitForEvent` is built on `retryUntil`, imported via the `@tests/eventually` alias. It polls every 50 ms until `text` contains `event: <name>\n`. Each failed attempt rejects with an error that includes the text received so far.
- **`k8s/drill.ts`**: this file does not import it. Nothing in this file's content shows how the two interact.

## Notes
- `base` must be the URL of a single copy, not a load-balanced address. The stream stays on the copy that accepted it.
- Matching is a plain substring check for `event: <name>\n`. It does not parse SSE frames, and it assumes `\n` line endings.
- Errors in the read loop are swallowed (`.catch(() => undefined)`). An aborted or broken stream just stops growing, so `close()` does not reject.
- `received()` is a snapshot of the buffer at the time of the call, and the buffer is never trimmed.
