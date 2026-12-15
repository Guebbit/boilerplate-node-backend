---
source: src/modules/observability/tests/unit/stream.test.ts
source_sha256: 2d14c3e50995fa45f13be538f205a8ad20e0aa5c4ceb6097e11c3f0578ce28b0
context_sha256: 4e501e40f86515e41bde975aca3e79b681e676d2093af10223f13aabecb19fbb
generated_at: 2026-12-14T12:12:58.992491+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/unit/stream.test.ts

## Purpose
Unit tests for the SSE metrics stream in `src/modules/observability/services/stream.ts`. The header comment says the suite targets three behaviors that fail silently and are only visible from outside the module: the wire format (`event:`/`data:` lines and the blank-line frame terminator), teardown on disconnect (both intervals cleared, the `Set` entry deleted), and error absorption (a rejected metrics read or a `write()` to a dropped socket must not escape an interval callback). `getHttpRequestCounters` is mocked and the clock is faked, so frames are deterministic.

## Key elements
- `getHttpRequestCounters` — a `jest.fn` returning `{ totalRequests: 10, totalErrors: 2 }`. It is wired in through `jest.mock('../../http-readback', ...)` and reset in `beforeEach`.
- `UPDATE_INTERVAL_MS` (5000), `HEARTBEAT_INTERVAL_MS` (15_000), `REVERIFY_INTERVAL_MS` (30_000) — interval values copied into the test, so a change to the module's real values gets noticed.
- `FakeResponse` / `makeResponse()` — a hand-built Express `Response` stub made with `asStub`. It records every `write` in `frames`, collects `setHeader` calls in `headers`, and exposes mocks for `status`, `flushHeaders`, `write` and `end`. `disconnect()` fires the registered `close` handlers.
- `parseFrame()` — splits a written frame into `event`, the JSON `payload`, and the trailing `terminator` parts.
- `reportedClients()` — reads the open-connection count through `buildObservabilityPayload().realtime.sseClients`.
- `open(reverify?)` — opens a stream via `streamObservabilityMetrics(response, 'staff-1', reverify)`. The recheck passes by default, and every opened fake is disconnected in `afterEach` so the module-level `Set` starts empty.
- Test groups visible in the provided content:
  - `buildObservabilityPayload`: the memory, http and realtime sections; validation against `ObservabilityMetricsPayloadSchema`; an ISO-8601 timestamp; uptime floored to whole seconds.
  - The open-connection count: incremented per stream and released on disconnect.
  - Opening a stream: a 200 status; the headers `Content-Type: text/event-stream`, `Cache-Control: no-store, no-transform`, `Connection: keep-alive` and `X-Accel-Buffering: no`; an immediate header flush; an immediate `observability.metrics.snapshot` frame; a frame ending in `\n\n`; single-line JSON in the data field.
  - The two timers: an `observability.metrics.updated` frame every 5s, and an `observability.heartbeat` frame on a separate 15s timer.
  - The permission recheck: it does not fire before 30s. The visible tests for this group stop there.

## Relationships
- `src/modules/observability/services/stream.ts` — the module under test. It supplies `buildObservabilityPayload` and `streamObservabilityMetrics`.
- `src/types/index.ts` — supplies `ObservabilityMetricsPayloadSchema`, the strict schema that validates the built payload (imported as `@types`).
- `src/infrastructure/adapters/logger.ts` — `logger` is imported. In the visible portion it is not yet used. The header says a rejected metrics read is logged.
- `tests/support/stub.ts` — supplies `asStub`, used to cast the partial fake into `Response` (imported as `@tests/stub`).
- `../../http-readback` — mocked, so there are no real HTTP counters.

## Notes
- The `jest.mock` factory delegates to the `getHttpRequestCounters` const. The `stream` import is placed after the mock setup.
- Tests use `jest.useFakeTimers()` and `advanceTimersByTimeAsync`. Most call `advanceTimersByTimeAsync(0)` first to flush the initial snapshot.
- The uptime test explains why the value is floored rather than rounded. Another payload, `GET /observability/health`, reports uptime through the shared reader in `process-snapshot.ts`, and an earlier mismatch made the two differ by a second.
