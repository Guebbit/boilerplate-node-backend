---
source: src/modules/observability/services/stream.ts
generated_at: 2026-12-14T12:11:07.249992+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/stream.ts

## Purpose
Pushes live process and HTTP metrics to dashboards over Server-Sent Events (SSE). SSE is used instead of WebSockets because the data flows one way, it is plain HTTP, and browsers reconnect automatically through `EventSource`. The file builds the metrics payload and manages the timers for each open stream.

## Key elements
- `buildObservabilityPayload()` (exported): returns a `Promise<ObservabilityMetricsPayload>`. The payload contains:
  - `timestamp` (ISO-8601).
  - `uptimeSeconds` and `memory` (bytes), taken from `processSnapshot()`.
  - `http.totalRequests` and `http.totalErrors`, from `getHttpRequestCounters()`.
  - `realtime.sseClients`, the current size of the client set.
- `streamObservabilityMetrics(response, userId, reverify)` (exported): opens the stream with `openSseStream`.
  - If `openSseStream` returns nothing (a cap refused the open and already answered), it returns without registering.
  - Otherwise it adds the response to `sseClients` and sends an immediate `METRICS_SNAPSHOT` frame.
  - It then starts two timers: `METRICS_UPDATED` every 5 s and `HEARTBEAT` every 15 s.
  - On close it clears both timers and removes the response from `sseClients`.
- `metricsPusher(response)` (internal): returns a fire-and-forget push function for one stream.
  - A failed metrics read skips that frame and logs a `warn`, once per stream until a read succeeds again.
  - Write errors on an already-dropped socket are swallowed.
- `writeEvent` (internal): writes `event: <channel>\ndata: <json>\n\n`. The trailing blank line ends the frame.
- `sseClients` (internal): a per-process `Set<Response>` of connected clients.

## Relationships
- `src/infrastructure/http/sse.ts` (`openSseStream`): sets up the stream and enforces the per-account cap. It polls the `reverify` callback and provides `onClose`.
- `src/infrastructure/adapters/logger.ts`: used for the `warn` when a metrics read fails.
- `src/types/index.ts`: supplies `OBSERVABILITY_CHANNELS`, `ObservabilityChannel` and `ObservabilityMetricsPayload`.
- `src/modules/observability/http-readback.ts` (`getHttpRequestCounters`): supplies the cumulative HTTP counters.
- `src/modules/observability/services/process-snapshot.ts` (`processSnapshot`): supplies uptime and memory figures.
- The caller supplies `reverify`, so this module stays agnostic of how a caller is authenticated.
- `src/modules/observability/tests/unit/stream.test.ts` covers this file. The remaining neighbors (`services/index.ts`, `scripts/docs/generate-module-graph.ts`, `tests/integration/kernel/outbox.test.ts`) are graph-related. The file itself doesn't show how they interact with it.

## Notes
- State is per process. With several instances, each reports only its own `sseClients` count.
- HTTP counters are cumulative since boot, and memory is in raw bytes. Clients derive rates by differencing consecutive frames.
- The `sseClients` count is self-referential on purpose. A leak of connections shows up as a climbing number on the dashboard those connections feed.
- The heartbeat is a real payload frame, not an SSE comment. Clients can use it as a liveness signal, and it keeps proxies from closing idle streams.
- Errors must never escape the interval callbacks. An unhandled rejection there would take the process down.
- Cleanup in `onClose` matters. Without it, intervals would keep writing to a dead socket and the `Set` entry would pin the `Response` in memory.
