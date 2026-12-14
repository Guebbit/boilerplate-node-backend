---
source: tests/unit/infrastructure/runtime/span-scrub.test.ts
source_sha256: 8bf0a981629f3725436ef6d0dcdd6e5e6f046cd8bab23bf4539dd7e2fb892c42
context_sha256: ac4a549b21dfbe3deee6586085c358fa3eed6e07ec8d3c589440d2ccdcca58d2
generated_at: 2026-12-14T09:14:23.769955+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/span-scrub.test.ts

## Purpose
Unit tests for `scrubbingExporter`. They check that a span recorded by another library (modelled on a Mongo error as the Mongoose instrumentation writes it, with the full message on both the status and the exception event) reaches the inner exporter with only the error type. This keeps personal data in driver error messages out of exported telemetry.

## Key elements
- `LEAK`: a duplicate-key error message containing `ada@example.com`, used as the personal data that must not be exported.
- `exported(record)`: builds a `TracerProvider` whose `SimpleSpanProcessor` wraps `scrubbingExporter(inner)` around an `InMemorySpanExporter`. It starts a `db.query` span, runs `record` on it, ends it, and returns the first finished span the inner exporter received.
- `mongoFailure(span)`: records an exception (`name: 'MongoServerError'`, message `LEAK`) and sets an ERROR status whose message is also `LEAK`.
- Test cases in `describe('scrubbingExporter')`:
  - The serialized status and events do not contain the email.
  - The status becomes `{ code: ERROR, message: 'MongoServerError' }`, and the exception event attributes are exactly `{ 'exception.type': 'MongoServerError' }`.
  - `exception.stacktrace` is dropped.
  - The span name and a 32-hex-character trace id remain readable on the exported copy.
  - A non-exception event (`cache.miss`) keeps its attributes unchanged.
  - A healthy span with OK status passes through with its status code intact.

## Relationships
- Imports and tests `scrubbingExporter` from `@infrastructure/runtime/span-scrub`, which is `src/infrastructure/runtime/span-scrub.ts`.
- `scripts/contracts/shared-rules-render.ts` and `tests/cross-cutting/guarded-steps-stay-unpublished.test.ts` are graph neighbors, but this file has no visible direct interaction with either.

## Notes
- It uses the real OpenTelemetry SDK (`TracerProvider`, `SimpleSpanProcessor`, `InMemorySpanExporter`) rather than mocks. The scrubbing is therefore checked on the span as the exporter receives it.
- Because spans are exported through a copy, the "rest of the span" test checks that `name` and `spanContext()` still work on that copy.
- `describe`, `it` and `expect` are used without imports, so they are presumably test-runner globals.
