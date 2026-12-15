---
source: src/infrastructure/http/sse.ts
source_sha256: 5c5eb5847a579939ca200feb2183c2b1852ed7d04f66a7e709194f96655051a5
context_sha256: 1ffc8f4913c4a3c0e1a5afccfee1b92cb901a8df1baf2e1d19d5cb70f2bb8480
generated_at: 2026-12-14T10:45:47.512986+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/sse.ts

## Purpose
Shared plumbing for every Server-Sent Events stream: admission caps, response headers, a periodic permission recheck that fails closed, and teardown. What each stream actually writes (frames, heartbeat) and its own connection registry stay with the owning module.

## Key elements
- `openSseStream(response, userId, reverify)`: Checks the caps via `admit`. If a cap refuses, it returns `undefined` after the 429/503 has already been sent. Otherwise it sets status 200 and the SSE headers, flushes headers, starts the recheck timer, and returns an `SseStream`.
- `SseStream`: the handle returned to the stream's owner.
  - `onClose(cleanup)` registers cleanup that runs once when the stream ends.
  - `end()` ends the stream from the server side with a jittered `retry:` field.
- `endSseStreams()`: ends every open stream in the process (each with a jittered `retry:`) by calling each registered drainer. It is meant for shutdown.
- `admit` / `release` (internal): maintain `openTotal` and the per-user `openPerUser` map.
  - A full process gets 503 via `rejectServiceUnavailable`.
  - A user at their share gets 429 with `Retry-After` of 30 s, via `rejectResponse` and `generateRateLimited`.
  - Limits come from `sseConfig()`: `NODE_SSE_MAX_STREAMS` and `NODE_SSE_MAX_STREAMS_PER_USER`.
- Module state: `drainers` (a set of per-stream end functions), `openPerUser`, `openTotal`.
- Constants: `REVERIFY_INTERVAL_MS` (30 s), `PER_USER_RETRY_AFTER_SECONDS` (30), `DRAIN_RETRY_MIN_MS` (1000) and `DRAIN_RETRY_MAX_MS` (5000, exclusive).

## Relationships
- `src/infrastructure/http/config.ts`: supplies `sseConfig()` with the global and per-user stream limits.
- `src/infrastructure/http/errors.ts`: `rejectServiceUnavailable` sends the 503 when the process is full.
- `src/infrastructure/http/response.ts`: `generateRateLimited` and `rejectResponse` build and send the 429.
- `src/infrastructure/runtime/readiness.ts`: `isServerDraining()` decides whether `Connection: keep-alive` is set.
- `src/infrastructure/runtime/server-lifecycle.ts`: this is the shutdown side. `endSseStreams` is meant to be called after the shutdown delay, because an open stream never ends on its own and would otherwise hold up the server closing.
- `src/modules/observability/services/stream.ts`: a stream owner. It calls `openSseStream`, supplies `reverify`, and registers its cleanup and `end` handling. It keeps its own frames, heartbeat and registry.
- Tests: `tests/unit/infrastructure/http/sse.test.ts` and `tests/unit/infrastructure/runtime/server-lifecycle.test.ts` cover this file and its drain integration.

## Notes
- The recheck fails closed. A `reverify` that resolves `false` or rejects ends the stream.
- `teardown` is idempotent. A revoked stream ends itself, and the `close` event then triggers teardown again, so the slot is released only once.
- The drain `retry:` delay is random per stream so clients from one stopped copy do not reconnect in the same second.
- Headers:
  - `Cache-Control: no-store, no-transform`. `no-transform` stops proxies rewriting the body but does not stop buffering.
  - `X-Accel-Buffering: no` turns off nginx buffering.
  - `Connection: keep-alive` is omitted while the server is draining.
- Caps are per process, not cluster-wide.
- A caller that gets `undefined` back must return without registering anything.
- `end` is the same function used for drains, so it also writes a `retry:` field. It suits owners whose frame source is gone and who cannot say what was missed, so the client reconnects and re-reads.
