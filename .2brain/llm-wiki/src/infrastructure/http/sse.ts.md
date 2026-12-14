---
source: src/infrastructure/http/sse.ts
source_sha256: 5c5eb5847a579939ca200feb2183c2b1852ed7d04f66a7e709194f96655051a5
context_sha256: f5492abc4874577d08f3ec0c592b0ce6cc3b44cd711e422594472f847a3ede7b
generated_at: 2026-12-14T07:54:37.790909+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/sse.ts

## Purpose
Shared plumbing for every Server-Sent Events stream: opening it (headers, flush), enforcing per-process and per-account stream caps, periodically re-checking that the caller is still authorized, and tearing down. What each stream writes (frames, heartbeat) and its own connection registry stay in the module that owns the stream.

## Key elements
- `openSseStream(response, userId, reverify)`: admits the stream against the caps and, if refused, sends the 429/503 and returns `undefined`. Otherwise it sets status 200 and the SSE headers, flushes headers, and starts a 30 s reverify timer. It also registers the stream for drain and hooks `response.on('close')`, then returns an `SseStream`.
- `SseStream`: the handle returned to the owner.
  - `onClose(cleanup)` registers cleanup that runs once when the stream ends.
  - `end()` ends the stream from the server side with a jittered `retry:` field, so the client reconnects and re-reads.
- `endSseStreams()`: ends every open stream in the process, each with a jittered `retry:`. It is used for draining.
- `admit` / `release` (internal): track `openTotal` and `openPerUser`. A full process gets 503 via `rejectServiceUnavailable`. An account at its limit gets 429 with `Retry-After` of 30 s.
- Internal state:
  - `drainers`: a `Set` of per-stream drain callbacks.
  - `openPerUser`: a `Map` of open-stream counts by user.
  - `openTotal`: a counter of open streams.
- Constants:
  - `REVERIFY_INTERVAL_MS` = 30 000.
  - `PER_USER_RETRY_AFTER_SECONDS` = 30.
  - Drain retry delay: random between 1000 (inclusive) and 5000 (exclusive) ms, via `randomInt`.

## Relationships
- `config.ts`: `sseConfig()` supplies `NODE_SSE_MAX_STREAMS` and `NODE_SSE_MAX_STREAMS_PER_USER`. It is read on each `admit` call.
- `errors.ts`: `rejectServiceUnavailable` produces the 503 when the process is full.
- `response.ts`: `generateRateLimited` and `rejectResponse` produce the 429 body for the per-account limit.
- `readiness.ts`: `isServerDraining()` decides whether `Connection: keep-alive` is sent.
- `server-lifecycle.ts`: the doc comment says `endSseStreams` is called once the shutdown delay is over, so that clients reconnect to a copy that is still taking traffic.
- Tests: `sse.test.ts` covers this module, and `server-lifecycle.test.ts` covers the shutdown side.

## Notes
- Headers are `Content-Type: text/event-stream`, `Cache-Control: no-store, no-transform` and `X-Accel-Buffering: no`. The last one stops nginx buffering. `no-transform` stops proxy rewriting but not buffering.
- `reverify` is a plain callback, so the file does not depend on how callers authenticate. A rejected promise counts as "not allowed" and ends the stream.
- `teardown` is idempotent (guarded by `closed`). A stream ended by revocation or drain also fires `close` afterwards, and the slot is released only once.
- When `openSseStream` returns `undefined`, the error response is already sent, so the caller must return without registering anything.
- A stream never ends on its own, so it has to be ended explicitly at shutdown.
- Counters are per process, not shared across copies.
