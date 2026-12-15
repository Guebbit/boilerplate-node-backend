---
source: src/infrastructure/observability/tracer.ts
source_sha256: 312a9aad7a631fe3c8a279226322deae029bf7571408c80fda51d7859add70bd
context_sha256: 2df39bc02f718349515417557a6cbd39855e0d90dc7ccaff39fa58f6e0c881ab
generated_at: 2026-12-14T10:51:05.500724+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/tracer.ts

## Purpose
A thin wrapper around the OpenTelemetry API (`@opentelemetry/api`) for creating custom spans anywhere in the codebase. It depends only on the API package, not the SDK, so with no SDK registered every call is a no-op and tests run without booting OpenTelemetry. It also keeps error data on spans safe outside development and test.

## Key elements
- `getTracer()` returns `trace.getTracer('boilerplate-node-backend')`. It is called lazily rather than cached in a module constant, so it never grabs a no-op tracer at import time, before `startTracing()` registers the real provider.
- `withSpan(spanName, callback)` runs an async callback inside a span opened with `startActiveSpan`.
  - The span becomes the current span, so nested work attaches as a child automatically.
  - The callback receives the `Span` and can set attributes on it.
  - On success it sets status `OK` and calls `end()`.
  - On failure it calls `markSpanFailed`, ends the span, and re-throws, so it never swallows errors.
  - The callback is started inside a promise, so a synchronous throw still reaches the failure branch and the span still ends.
- `recordErrorOnActiveSpan(error)` marks the active span (`trace.getActiveSpan()`) as failed without throwing. It does nothing if there is no active span. It deliberately does not call `end()`, because the span belongs to whoever opened it.
- `markSpanFailed` (internal) sets the `error.type` attribute and an ERROR status. For an `Error` it also records an exception event.
  - In a relaxed environment (`isRelaxedEnvironment()`), the status message comes from `extractErrorMessage(error, String(error))` and the full error is recorded with `recordException`.
  - Otherwise the status message is the error type/name only, and the exception event is recorded as `{ name }` only. This leaves out the message and the stack trace.
  - Outside relaxed environments, `topAppFrame(error.stack)` supplies `code.filepath`, `code.lineno`, and optionally `code.function` attributes on the span.

## Relationships
- `src/infrastructure/runtime/config.ts`: provides `isRelaxedEnvironment()`, which decides how much error detail is recorded.
- `src/infrastructure/adapters/top-app-frame.ts`: provides `topAppFrame`, which extracts the top application stack frame for the `code.*` attributes.
- `tests/unit/infrastructure/observability/tracer.test.ts`: the unit tests for this module.
- The other listed neighbors (error handling, logger, mailer, HTTP errors, TOTP, observability controller and tests, users presenter) are not imported here. The file itself shows no direct interaction with them.

## Notes
- A span that is never ended is never exported, so `withSpan` always ends the span on both the success and failure paths.
- `withSpan` uses the two-argument `.then(onFulfilled, onRejected)` form so that a throw in the success handler cannot end the span twice.
- The redaction exists because error messages can carry request data, for example a duplicate-key error that names an email, and a trace backend retains it.
- The module header links to `docs/operate/opentelemetry.md#trace-flow-with-otel-collector`.
