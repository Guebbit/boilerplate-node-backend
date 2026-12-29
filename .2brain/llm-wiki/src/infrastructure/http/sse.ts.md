---
source: src/infrastructure/http/sse.ts
source_sha256: 5604449520b83aa4d454f4baea001af0432e862b3f22a0f6dda06536a8a456dc
context_sha256: 1ffc8f4913c4a3c0e1a5afccfee1b92cb901a8df1baf2e1d19d5cb70f2bb8480
generated_at: 2026-12-29T06:07:58.058250+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/sse.ts

## Purpose
Shared plumbing for every Server-Sent Events stream: admission caps, response headers, a periodic permission recheck that fails closed, and teardown. What each stream writes (frames, heartbeat) and its own connection registry stay with the module that owns the stream.

## Key elements
- `openSseStream(response, userId, reverify)`: Admits the stream against the caps, then sets status 200 and the SSE headers and flushes them. Returns an `SseStream` handle, or `undefined` if a cap refused the open. In that case the 429/503 has already been sent and the caller must not register anything.
- `SseStream` (interface):
  - `onClose(cleanup)` registers cleanup that runs once when the stream ends, whether the client left or access was revoked.
  - `end()` ends the stream from the server side with a jittered `retry:` field, so the client reconnects and re-reads.
- `endSseStreams()`: Ends every stream open in this process, each with a jittered `retry:`. It is meant to be called once the shutdown delay is over, because `server.close()` waits on streams that never end on their own.
- `admit` / `release` (internal): Track the process-wide count (`openTotal`) and the per-user count (`openPerUser`). The limits come from `sseConfig()` (`NODE_SSE_MAX_STREAMS`, `NODE_SSE_MAX_STREAMS_PER_USER`).
- Constants:
  - `REVERIFY_INTERVAL_MS` is 30 s.
  - `PER_USER_RETRY_AFTER_SECONDS` is 30.
  - `DRAIN_RETRY_MIN_MS` / `DRAIN_RETRY_MAX_MS` are 1000 and 5000, with the max exclusive.

## Relationships
- `config.ts`: `sseConfig()` supplies the total and per-user stream limits.
- `errors.ts`: `rejectServiceUnavailable` sends the 503 when the process is full.
- `response.ts`: `generateRateLimited` and `rejectResponse` build and send the 429 with a 30 s retry-after when a user is at their cap.
- `runtime/readiness.ts`: `isServerDraining()` decides whether `Connection: keep-alive` is set. A draining server omits it.
- `runtime/server-lifecycle.ts`: Its shutdown flow is the intended caller of `endSseStreams()`. This follows from the doc comment and is not visible in this file.
- `modules/observability/services/stream.ts`: A stream owner that opens streams through this file. It supplies the `reverify` callback and registers cleanup with `onClose`. This follows from the module doc and is not visible in this file.
- Tests: `sse.test.ts` and `server-lifecycle.test.ts` cover this file and its drain behavior.

## Notes
- Headers: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store, no-transform`, and `X-Accel-Buffering: no` to stop nginx buffering. `no-transform` does not prevent buffering.
- Fail closed: a `reverify` that resolves `false` or rejects ends the stream. An error never counts as "still allowed".
- Teardown is idempotent. A `closed` flag means the slot is released once, even when the server ends the stream and the `close` event then fires teardown again.
- Drain ordering: `endForDrain` writes `retry: <random 1000–4999>` before ending, so clients of one stopped copy do not all reconnect together.
- The `drainers` set, the per-user map and `openTotal` are module-level state, so the caps apply per process, not across copies.
- `endSseStreams` deletes entries from `drainers` while iterating over it, which is safe for a `Set`.
- The reverify timer starts at open, so the first check comes after 30 s.
