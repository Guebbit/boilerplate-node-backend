---
source: src/infrastructure/observability/tracer.ts
source_sha256: 312a9aad7a631fe3c8a279226322deae029bf7571408c80fda51d7859add70bd
context_sha256: 04d48db63f1da92e720fcd57f4a245833fe6237b9f77feb05d437d83703fe623
generated_at: 2026-12-14T07:59:45.110704+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/tracer.ts

## Purpose
A thin wrapper around the OpenTelemetry API (`@opentelemetry/api`) for creating custom spans anywhere in the service. It depends only on the interface package, not the SDK. If no SDK is registered, every call is a no-op, so tests run without booting OpenTelemetry.

## Key elements
- `getTracer()` returns `trace.getTracer('boilerplate-node-backend')`. It is called lazily on each use rather than stored in a module constant, so it never captures a no-op tracer before `startTracing()` registers the real provider.
- `withSpan(spanName, callback)` runs an async callback inside a span opened with `startActiveSpan`, so the span is current for the callback's duration and nested calls attach as children. The callback receives the `span`.
  - On success it sets status `OK` and ends the span.
  - On failure it calls `markSpanFailed`, ends the span and re-throws. It never swallows errors.
  - The callback runs inside a promise chain, so a synchronous throw still reaches the failure path and the span still ends.
- `recordErrorOnActiveSpan(error)` marks the currently active span as failed without throwing. It does nothing if there is no active span. It deliberately does **not** call `span.end()`, because the span belongs to whoever opened it.
- `markSpanFailed(span, error)` is not exported. It sets the `error.type` attribute, sets `ERROR` status, records the exception event for `Error` instances, and adds `code.filepath`, `code.lineno` and optionally `code.function` attributes.

## Relationships
- `src/infrastructure/runtime/config.ts`: `isRelaxedEnvironment()` decides how much error detail is recorded.
- `src/infrastructure/adapters/top-app-frame.ts`: `topAppFrame()` is given the error's stack and supplies the top application frame used for the `code.*` attributes outside relaxed environments.
- `tests/unit/infrastructure/observability/tracer.test.ts` is the unit test for this module.
- `@guebbit/js-toolkit` (external package): `extractErrorMessage` builds the status message in relaxed environments.
- `src/app/error-handling.ts`, `src/infrastructure/adapters/logger.ts`, `src/infrastructure/adapters/mailer.ts` and `src/infrastructure/http/errors.ts` are graph neighbors. This file does not import them, and the visible code shows no direct interaction with them.

## Notes
- Redaction depends on `isRelaxedEnvironment()` (comments say development and test are relaxed).
  - **Relaxed:** the status message is the full error message, and the full `Error` goes to `recordException`, which includes the stack trace.
  - **Otherwise:** the status message is only the error `name`, and only `{ name }` is recorded. This avoids leaking request data (for example, a duplicate-key error naming an email) and stack paths to the trace backend. Location is kept as the top app frame in `code.*` attributes.
- A span that is never ended is never exported. `withSpan` always ends its span, but code that uses `getTracer()` directly must end its own spans.
- `error.type` is `error.name` for `Error` instances and `typeof error` for anything else. Only `Error` instances get an exception event or a `code.*` frame.
- Set attributes on the span from inside the `withSpan` callback.
- The same redaction rule is applied to spans recorded by other libraries by a separate exporter, which the file's comments place in `src/infrastructure/runtime/span-scrub.ts`.
