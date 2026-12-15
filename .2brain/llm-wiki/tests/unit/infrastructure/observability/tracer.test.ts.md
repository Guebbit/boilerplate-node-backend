---
source: tests/unit/infrastructure/observability/tracer.test.ts
source_sha256: 7a735f397286f061d392bcddc609b30478f6bc259157fc7b73527960ccaddfdb
context_sha256: 50f5c5f540cbe2a2f093641354eb95a9a920724a9ffb123a78c367d3307ff7f8
generated_at: 2026-12-14T13:55:27.901651+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/tracer.test.ts

## Purpose
Unit tests for the tracing utilities `withSpan`, `getActiveSpanContext`, and `recordErrorOnActiveSpan`. They run against an in-memory OpenTelemetry tracer provider, so the full SDK isn't needed. The tests check span export, error recording, and production-versus-development redaction of error details.

## Key elements
- **`setupTestProvider()`**: Builds an `InMemorySpanExporter` and a `TracerProvider` with a `SimpleSpanProcessor`. It installs them globally with `trace.setGlobalTracerProvider` and a `StackContextManager`. It returns `{ exporter, provider }`.
- **`teardownTestProvider(provider)`**: Shuts the provider down, then calls `trace.disable()` and `context.disable()`.
- **`throwing`**: A helper callback that throws synchronously instead of returning a rejected promise.
- **`describe('withSpan — success')`**: Checks that the callback's return value is passed through and that a finished span with the given name is exported.
- **`describe('withSpan — error')`**:
  - The error is re-thrown, including when the callback throws synchronously.
  - The span still ends.
  - An `exception` event is recorded with `exception.message`.
  - In development, `exception.stacktrace` is kept.
  - In production, the exception event holds only `exception.type`.
  - The span status message is the error type in production (with `error.type` set as an attribute) and the full message in development.
- **`describe('getActiveSpanContext')`**: Returns undefined `traceId` and `spanId` with no active span. Inside an active span, `traceId` is 32 hex characters and `spanId` is 16.
- **`describe('recordErrorOnActiveSpan')`**:
  - It does not throw without an active span.
  - In production it records no stack trace or message.
  - In production it adds `code.filepath` and `code.lineno` from the top repository-owned stack frame.
  - It adds no `code.*` attributes in development.
  - It adds no `code.*` attributes when no stack frame belongs to the repo.
  - It records the exception event with its message in the non-production case.
  - It accepts non-Error values such as strings.

## Relationships
- **`src/infrastructure/observability/tracer.ts`**: The module under test. The file imports `getTracer`, `withSpan`, and `recordErrorOnActiveSpan` from it.
- **`src/infrastructure/observability/span-context.ts`**: Provides `getActiveSpanContext`, which is tested here.
- **`tests/support/environment.ts`**: Provides `setEnvironment`, imported via the `@tests/environment` alias. The tests use it to set `NODE_ENV` to `production` or `development` and exercise the redaction behavior.

## Notes
- Each `describe` block creates and tears down its own provider in `beforeEach`/`afterEach`, so tests stay isolated.
- The provider and context manager are installed by hand because the provider has no `register()`.
- The `code.filepath` assertion expects the repo-relative path of this test file itself, `tests/unit/infrastructure/observability/tracer.test.ts`. Moving or renaming the file breaks that test.
- The tests call `setEnvironment` but never reset it. Any restoring of `NODE_ENV` would have to happen elsewhere, which this file doesn't show.
