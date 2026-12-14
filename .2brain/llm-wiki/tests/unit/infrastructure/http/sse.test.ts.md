---
source: tests/unit/infrastructure/http/sse.test.ts
source_sha256: 7c914e0450d85f26e40a8262de6139dd1dda9870655a8995a6be307db0bdaae4
context_sha256: 92846fe352288248f86d4a88918794cc18d04b3743f7f460c8d7e47d301fa38b
generated_at: 2026-12-14T09:08:57.228909+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/sse.test.ts

## Purpose
Unit tests for the shared Server-Sent Events opener in `@infrastructure/http/sse`. They cover the response headers, the periodic fail-closed permission recheck, the run-once teardown, the per-user and process-wide stream caps, and the bulk and per-stream `end` behavior. Fake timers and a hand-built `Response` make every timer and header exact.

## Key elements
- `makeResponse()` builds a stub Express `Response` with only the surface the opener touches: `status`, `flushHeaders`, `write`, `end`, `setHeader` and `on('close')`. It records headers and exposes `disconnect()`, which fires the registered close handlers.
- `made` and the shared `afterEach` hooks disconnect every response, clear the mocks and restore real timers, so the per-user counts start at zero for each test.
- `REVERIFY_INTERVAL_MS` (30 000) is a deliberate copy of the production interval, so a change to the real value gets noticed.
- `describe('openSseStream')` checks that:
  - the stream answers 200 with `Content-Type: text/event-stream`, `Cache-Control: no-store, no-transform`, `Connection: keep-alive` and `X-Accel-Buffering: no`, then flushes the headers;
  - `Connection` is omitted while the server is draining;
  - the stream stays open while the recheck returns true;
  - a recheck that returns false or rejects ends the stream and runs cleanup exactly once, even if the socket closes afterwards;
  - a disconnect runs every `onClose` callback and stops the rechecks.
- `describe('the stream caps')` covers these cases:
  - Past `NODE_SSE_MAX_STREAMS_PER_USER`, the open is refused with `rejectResponse(..., 429, [{ code: 'RATE_LIMITED', details: { retryAfter } }])`, and no 200 is sent.
  - Each account is counted separately.
  - Past `NODE_SSE_MAX_STREAMS`, the open calls `rejectServiceUnavailable`.
  - A slot is freed on client close, and exactly once when the recheck ends the stream.
- `describe('endSseStreams')` checks that:
  - every open stream gets a `retry: <ms>\n\n` frame, is ended, and has its cleanup run;
  - the retry delay is jittered between 1000 and 5000 ms (exclusive upper bound), sampled over 40 streams;
  - slots are freed, and a later client close does not run cleanup twice;
  - streams that already closed are not touched.
- `describe('SseStream.end')` covers ending a single stream: it sends the retry frame to that client, ends it and runs each cleanup once. The rest of this block is not shown here.

## Relationships
- Tests `openSseStream` and `endSseStreams` from `src/infrastructure/http/sse.ts`.
- Partly mocks `src/infrastructure/http/response.ts`. It keeps the real module but replaces `rejectResponse` with a jest mock, so the tests assert which refusal is chosen and for whom.
- Partly mocks `src/infrastructure/http/errors.ts` the same way, replacing `rejectServiceUnavailable`.
- Fully mocks `src/infrastructure/runtime/readiness.ts`. `isServerDraining` defaults to false and is overridden per test, because the real phase is module state that cannot be reset.
- Uses `asStub` from `tests/support/stub.ts` to cast the hand-built response to `Response`.
- Uses `setEnvironment` from `tests/support/environment.ts` to set the stream-cap env vars.

## Notes
- Teardown is meant to be idempotent: several tests close the socket after `end()` and assert that cleanup and slot release happen only once.
- The tests rely on `jest.advanceTimersByTimeAsync` so that promise-based rechecks resolve between timer ticks.
