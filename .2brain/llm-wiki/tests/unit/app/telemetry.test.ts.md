---
source: tests/unit/app/telemetry.test.ts
source_sha256: d931ea2bb04f3cdab1c363afa5f1afa8325c0ce8a06bfbda5a95a9926456b142
context_sha256: 159b0de7a2d0e8b3fb206e3119c74f7ebb2e2f6c3b87adb74085608fd9a204e5
generated_at: 2026-12-14T13:35:53.881918+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/telemetry.test.ts

## Purpose
Unit test for `installTelemetry`. It checks that the in-flight HTTP request gauge goes back down for a request that never finishes normally. The case covered is a client that closes the connection mid-stream, so `close` fires and `finish` never does.

## Key elements
- `telemetryMiddleware()`: calls `installTelemetry` on a stub Express app whose `use` is a `jest.fn()`. It returns the first argument of the first `use` call, which is the mounted middleware.
- `inflight()`: reads `httpInflightRequests.get()` and returns `values[0]?.value`, or `0` if there are no values.
- Test `'counts a request that closes without finishing back out of the in-flight gauge'`:
  - Records the gauge value before the request.
  - Builds a fake response from an `EventEmitter` with `statusCode: 200`.
  - Runs the middleware with a stub `GET` request, the fake response and a `jest.fn()` `next`.
  - Asserts the gauge is `before + 1`.
  - Emits `close` on the response.
  - Asserts the gauge is back to `before`.

## Relationships
- `src/app/telemetry.ts`: the module under test. Only `installTelemetry` is used.
- `src/infrastructure/observability/metrics-http.ts`: provides `httpInflightRequests`, the gauge the test reads.
- `tests/support/stub.ts`: provides `asStub`, imported as `@tests/stub`. It casts partial objects to `Express`, `Request` and `Response`.

## Notes
- The response is an `EventEmitter` because the middleware calls `once` on it. An `eslint-disable` for `unicorn/prefer-event-target` explains this, since `EventTarget` has no `once`.
- Assertions compare against a `before` snapshot rather than an absolute number. The gauge is shared and may already be non-zero.
- The file's header comment also mentions streamed responses the client walks away from. The only test is the `close`-without-`finish` case.
