---
source: src/infrastructure/http/sse.ts
source_sha256: 5604449520b83aa4d454f4baea001af0432e862b3f22a0f6dda06536a8a456dc
context_sha256: f5492abc4874577d08f3ec0c592b0ce6cc3b44cd711e422594472f847a3ede7b
generated_at: 2026-12-29T05:19:32.945824+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/sse.ts

## Purpose
Shared plumbing for every Server-Sent Events stream: it admits or refuses the open (per-process and per-account caps), sends the SSE headers, rechecks the caller's permission on a timer, and tears the stream down. What each stream writes (frames, heartbeat) and its connection registry stay with the module that owns the stream.

## Key elements
- `openSseStream(response, userId, reverify)` – Checks the caps with `admit`. If a cap refuses, it returns `undefined` (the 429/503 is already sent). Otherwise it sets status 200 and the SSE headers, flushes the headers, and starts the reverify timer. It registers a `close` handler and returns an `SseStream`.
- `SseStream` – The handle given to the stream's owner:
  - `onClose(cleanup)` registers cleanup that runs once at teardown.
  - `end()` ends the stream from the server side with a jittered `retry:` (the same as a drain).
- `endSseStreams()` – Ends every open stream in the process, each with a jittered `retry:`. It is meant to be called once the shutdown delay is over.
- `admit` / `release` (private) – Slot accounting through `openTotal` and the `openPerUser` map. `admit` refuses with 503 when `NODE_SSE_MAX_STREAMS` is reached. It refuses with 429 (`Retry-After` hint of 30 s) when `NODE_SSE_MAX_STREAMS_PER_USER` is reached.
- Constants – `REVERIFY_INTERVAL_MS` (30 s), `PER_USER_RETRY_AFTER_SECONDS` (30), and `DRAIN_RETRY_MIN_MS` / `DRAIN_RETRY_MAX_MS` (1000 to 5000, upper bound exclusive).
- `drainers` (private) – A module-level `Set` of per-stream end functions that `endSseStreams` walks.

## Relationships
- `config.ts` – `sseConfig()` supplies the `NODE_SSE_MAX_STREAMS` and `NODE_SSE_MAX_STREAMS_PER_USER` limits.
- `errors.ts` – `rejectServiceUnavailable` sends the 503 when the process is full.
- `response.ts` – `generateRateLimited` and `rejectResponse` build and send the per-user 429.
- `runtime/readiness.ts` – `isServerDraining()` decides whether to send `Connection: keep-alive`. A draining server omits it.
- `runtime/server-lifecycle.ts` – Its shutdown path is the evident caller of `endSseStreams`, once the shutdown delay has passed. This file does not import it.
- Tests – `sse.test.ts` covers this module. `server-lifecycle.test.ts` is also a graph neighbor.

## Notes
- **Reverify:** The `reverify` callback is supplied by the caller, so this file does not know how callers authenticate. A rejected promise counts as "no" and ends the stream, so it fails closed.
- **Idempotent teardown:** `teardown` runs once, guarded by `closed`. It releases the slot, removes the drainer, clears the timer and runs the registered cleanups. A self-ended stream (revoked or drained) will also trigger it again from the `close` event.
- **Registering cleanups:** When `openSseStream` returns `undefined`, the caller must return without registering anything.
- **Headers:**
  - `Content-Type: text/event-stream; charset=utf-8`.
  - `Cache-Control: no-store, no-transform`.
  - `X-Accel-Buffering: no`, which stops nginx buffering. `no-transform` does not prevent buffering.
- **Drain jitter:** The `retry:` delay is random so that streams from one stopped copy do not all reconnect at once.
- **Per-process state:** The caps and counters are module-level, so they apply per process, not cluster-wide.
