---
source: src/modules/observability/services/stream.ts
source_sha256: a15bba05ba428524fa8dba8db90a783ead2105da378a48a331107ea0c339c91c
context_sha256: 2d7a7a6f8c280a27bf6e4a697dea9133505b8a86948756e35d4359cc93d89e08
generated_at: 2026-12-19T06:23:11.024017+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/stream.ts

## Purpose
Streams live process/runtime metrics to dashboards over Server-Sent Events (SSE). SSE was chosen over WebSockets because the data flows one way (server to dashboard), it is plain HTTP with no upgrade or extra dependency, and `EventSource` reconnects automatically.

## Key elements
- `buildObservabilityPayload()` is exported. It returns a `Promise<ObservabilityMetricsPayload>` with these fields:
  - an ISO timestamp
  - `uptimeSeconds`
  - `memory`, in bytes, from `processSnapshot()`
  - `http.totalRequests` and `http.totalErrors`, which are cumulative since boot
  - `realtime.sseClients`, the current client count
- `streamObservabilityMetrics(response, userId, reverify)` is exported. It opens the stream through `openSseStream`. If a cap refused the open, it returns without registering anything. Otherwise it:
  - adds the response to `sseClients`
  - immediately pushes a `METRICS_SNAPSHOT` frame
  - pushes `METRICS_UPDATED` every 5 s
  - pushes `HEARTBEAT` every 15 s
  - clears both intervals and removes the client in `stream.onClose`
- `sseClients` is a module-level `Set<Response>` with one entry per connected client. It is per-process.
- `metricsPusher(response)` returns a fire-and-forget function that pushes one frame per call.
  - A failed metrics read skips the frame. It logs a `warn` once per stream until a read succeeds again.
  - A write to an already-dropped socket is swallowed, so nothing becomes an unhandled rejection inside the timer.
- `writeEvent` writes the SSE frame `event: <channel>\ndata: <JSON>\n\n`.

## Relationships
- `src/infrastructure/http/sse.ts` (`openSseStream`) sets up the stream, applies the per-account caps, polls `reverify`, and provides `onClose`.
- `src/infrastructure/adapters/logger.ts` receives the `warn` when a metrics read fails.
- `src/modules/observability/services/process-snapshot.ts` (`processSnapshot`) supplies uptime and memory.
- `src/modules/observability/http-readback.ts` (`getHttpRequestCounters`) supplies the HTTP counters.
- `src/types/index.ts` supplies `OBSERVABILITY_CHANNELS` and the payload and channel types.
- `src/modules/observability/tests/unit/stream.test.ts` is the unit test for this file.
- `scripts/docs/generate-module-graph.ts`, `src/modules/observability/services/index.ts` and `tests/integration/kernel/outbox.test.ts` appear as graph neighbors. This file contains no direct interaction with them.

## Notes
- Clients derive rates by differencing consecutive frames, so the counters and memory values are deliberately cumulative and unrounded.
- `realtime.sseClients` is self-referential. A leak of connections would show up as a climbing number on the dashboard those connections feed.
- Cleanup matters. Uncleared intervals would keep writing to a dead socket, and a stale `Set` entry would pin the `Response` in memory.
- `reverify` is a plain callback so this module stays agnostic of how callers are authenticated.
- The heartbeat is a real payload frame, not an SSE comment. This lets clients use it as a liveness signal, and it keeps proxies from closing idle streams.
