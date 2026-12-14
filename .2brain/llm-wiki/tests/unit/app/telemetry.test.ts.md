---
source: tests/unit/app/telemetry.test.ts
source_sha256: d931ea2bb04f3cdab1c363afa5f1afa8325c0ce8a06bfbda5a95a9926456b142
context_sha256: 159b0de7a2d0e8b3fb206e3119c74f7ebb2e2f6c3b87adb74085608fd9a204e5
generated_at: 2026-12-14T08:54:33.753942+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/telemetry.test.ts

## Purpose
Unit test for `installTelemetry`. It checks that the HTTP in-flight request gauge is decremented for requests that never finish normally, such as a client abort or a streamed response the client abandons.

## Key elements
- `telemetryMiddleware()`: calls `installTelemetry` with a stub Express app whose `use` is a `jest.fn()`, then returns the first argument of the first `use` call. This is the middleware that `installTelemetry` mounts.
- `inflight()`: reads `httpInflightRequests.get()` and returns `values[0]?.value`, or `0` if there are no values.
- Test `counts a request that closes without finishing back out of the in-flight gauge`:
  - Builds a fake response from an `EventEmitter` with `statusCode: 200`, and a stub `GET` request.
  - Runs the middleware and expects the gauge to be `before + 1`.
  - Emits only `close`, never `finish`, and expects the gauge to return to `before`.

## Relationships
- `src/app/telemetry.ts`: the unit under test. The test calls its `installTelemetry` and captures the middleware it mounts.
- `src/infrastructure/observability/metrics-http.ts`: provides `httpInflightRequests`, the gauge the test reads before and after.
- `tests/support/stub.ts`: provides `asStub`, imported via the `@tests/stub` alias. It casts partial objects to `Express`, `Request` and `Response`.

## Notes
- The gauge is compared against a `before` baseline rather than an absolute value, so the test does not depend on the gauge's prior state.
- The fake response is an `EventEmitter` rather than an `EventTarget`. The middleware calls `once` on the response, which `EventTarget` lacks. An ESLint disable comment records this.
- Only the `close`-without-`finish` path is tested here.
