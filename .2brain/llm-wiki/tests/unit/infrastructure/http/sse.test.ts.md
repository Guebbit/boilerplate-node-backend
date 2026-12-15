---
source: tests/unit/infrastructure/http/sse.test.ts
source_sha256: 7c914e0450d85f26e40a8262de6139dd1dda9870655a8995a6be307db0bdaae4
context_sha256: 92846fe352288248f86d4a88918794cc18d04b3743f7f460c8d7e47d301fa38b
generated_at: 2026-12-14T13:52:12.522909+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/sse.test.ts

## Purpose
Unit tests for the shared Server-Sent Events opener in `@infrastructure/http/sse`. They cover the response headers, the periodic fail-closed permission recheck, run-once teardown, per-user and process-wide stream caps, and the shutdown path that ends all open streams. Fake timers and a hand-built `Response` make every timer and header exact.

## Key elements
- **`makeResponse()`** builds a stub Express `Response` with only the methods the opener touches: `status`, `setHeader`, `flushHeaders`, `write`, `end` and `on('close')`. It returns the captured headers, the spies, and a `disconnect()` that fires the registered close handlers. Each fake is pushed onto `made`, and `afterEach` disconnects them all so the per-user counts reset.
- **`REVERIFY_INTERVAL_MS`** is 30,000. It is copied into the test so a change to the real interval gets noticed.
- **`describe('openSseStream')`** covers these cases:
  - **Headers:** status 200, the four event-stream headers, and a header flush before any body.
  - **Draining:** no `Connection` header while the process is draining.
  - **Recheck:** the stream stays open while the recheck returns true. When the recheck returns false or rejects, the stream ends and cleanup runs exactly once, even if the socket closes afterwards.
  - **Disconnect:** every `onClose` callback runs on disconnect, and rechecking stops.
  - **`the stream caps`:** the per-account cap gives a 429 `RATE_LIMITED` rejection with a `retryAfter` detail, and sends no 200. Each account is counted separately. The process ceiling gives a 503. A slot is freed on client close, and freed only once when the recheck ends the stream.
- **`describe('endSseStreams')`** covers shutdown. Every open stream gets a `retry: <ms>\n\n` frame and is ended, and its cleanup runs. The retry delay is jittered within 1000 to under 5000 ms. Slots are freed with no double cleanup. Streams that already closed are not touched.
- **`describe('SseStream.end')`** covers ending a single stream. It tells that one client when to reconnect, ends it and runs every cleanup once. The visible content stops partway through this block.

## Relationships
- **`src/infrastructure/http/sse.ts`**: the module under test (`openSseStream`, `endSseStreams`, and the `onClose` and `end` methods on the stream it returns).
- **`src/infrastructure/runtime/readiness.ts`**: `isServerDraining` is mocked to return false by default. A case flips it with `mockReturnValueOnce(true)`, because the real phase is module state that cannot be reset.
- **`src/infrastructure/http/response.ts`**: `rejectResponse` is replaced with a mock and the rest of the module stays real. The tests assert it is called with 429 and a `RATE_LIMITED` error.
- **`src/infrastructure/http/errors.ts`**: `rejectServiceUnavailable` is mocked the same way. The tests assert it is called with the response when the process ceiling is hit.
- **`tests/support/stub.ts`**: provides `asStub`, used to type the fake `Response`.
- **`tests/support/environment.ts`**: provides `setEnvironment`, used to set `NODE_SSE_MAX_STREAMS_PER_USER` and `NODE_SSE_MAX_STREAMS`.

## Notes
- The three `describe` blocks repeat the same fake-timer setup and teardown. Teardown disconnects every fake response and clears the mocks. Without it, stream counts would leak between tests.
- `openSseStream` returns `undefined` when a stream is refused, which is why the tests call it with `?.onClose(...)`.
- Only which refusal is chosen, and for whom, is asserted. The rejection bodies come from the real response helpers, which are tested elsewhere.
