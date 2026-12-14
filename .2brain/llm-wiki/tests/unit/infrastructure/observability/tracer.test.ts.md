---
source: tests/unit/infrastructure/observability/tracer.test.ts
source_sha256: 7a735f397286f061d392bcddc609b30478f6bc259157fc7b73527960ccaddfdb
context_sha256: 50f5c5f540cbe2a2f093641354eb95a9a920724a9ffb123a78c367d3307ff7f8
generated_at: 2026-12-14T09:11:46.476218+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/tracer.test.ts

## Purpose
Unit tests for the tracing utilities in `tracer.ts` and `span-context.ts`. They run against an in-memory OpenTelemetry provider, so no full SDK is needed. The tests cover span lifecycle and status, exception recording, and how much error detail is exposed in production versus relaxed environments.

## Key elements
- `setupTestProvider()` creates an `InMemorySpanExporter` and a `TracerProvider` with a `SimpleSpanProcessor`. It registers them globally along with a `StackContextManager`, and returns `{ exporter, provider }`.
- `teardownTestProvider(provider)` shuts the provider down, then calls `trace.disable()` and `context.disable()`.
- `throwing()` is a helper callback that throws synchronously instead of returning a rejected promise.
- `describe('withSpan — success')` checks that the callback's return value is passed through and that a finished span is exported with the given name.
- `describe('withSpan — error')` checks the following:
  - The error is re-thrown.
  - The span still ends, including when the callback throws synchronously.
  - An `exception` event is recorded with `exception.message`.
  - In development the stack trace is kept.
  - In production the event holds only `exception.type`, with no message or stack.
  - The span status message is the error type in production (with an `error.type` attribute) and the full message in development.
- `describe('getActiveSpanContext')` checks that `traceId` and `spanId` are undefined with no active span. Inside `startActiveSpan` they match 32-hex and 16-hex patterns.
- `describe('recordErrorOnActiveSpan')` checks the following:
  - It does not throw with no active span.
  - In production it records no stack trace and adds `code.filepath` and `code.lineno` for the top app frame.
  - In development it adds no `code.*` attributes.
  - It adds no `code.*` attributes when no stack frame belongs to the repository.
  - In non-production it records the exception message.
  - It accepts non-Error values such as strings.

## Relationships
- `src/infrastructure/observability/tracer.ts` is the code under test: `getTracer`, `withSpan` and `recordErrorOnActiveSpan`.
- `src/infrastructure/observability/span-context.ts` supplies `getActiveSpanContext`, which is tested directly.
- `tests/support/environment.ts` supplies `setEnvironment`, imported as `@tests/environment`. The tests use it to switch `NODE_ENV` between `production` and `development`.

## Notes
- Each `describe` block installs and tears down its own provider in `beforeEach`/`afterEach` to keep tests isolated. Globals are reset through `trace.disable()` and `context.disable()`.
- The provider and context manager are registered by hand, because the provider has no `register()` method.
- The production `code.filepath` assertion expects a repo-relative path, `tests/unit/infrastructure/observability/tracer.test.ts`.
- The production-redaction tests use an error message containing PII-like data (`dup key {email: "a@b.c"}`). This shows that production output must not leak the message.
- The tests that call `setEnvironment` do not reset it in a hook visible in this file. Any reset presumably happens in shared test setup, which this file does not show.
