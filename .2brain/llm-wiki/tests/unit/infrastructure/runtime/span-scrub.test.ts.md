---
source: tests/unit/infrastructure/runtime/span-scrub.test.ts
source_sha256: 8bf0a981629f3725436ef6d0dcdd6e5e6f046cd8bab23bf4539dd7e2fb892c42
context_sha256: ac4a549b21dfbe3deee6586085c358fa3eed6e07ec8d3c589440d2ccdcca58d2
generated_at: 2026-12-14T13:58:18.167536+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/span-scrub.test.ts

## Purpose
Unit tests for `scrubbingExporter` from `src/infrastructure/runtime/span-scrub.ts`. They check that a span recorded by another library reaches the wrapped exporter carrying only the error's type, with no message. The test case is a Mongo error as the Mongoose instrumentation writes it, with the full message on both the status and the exception event. The reason is that driver messages can embed personal data.

## Key elements
- `LEAK`: a Mongo duplicate-key message containing `ada@example.com`. It stands in for personal data that must not be exported.
- `exported(record)`: a helper that builds a `TracerProvider` with a `SimpleSpanProcessor` around `scrubbingExporter(InMemorySpanExporter)`. It starts a `db.query` span, runs `record` on it, ends it, and returns the first finished span the inner exporter received.
- `mongoFailure(span)`: records an exception (a `MongoServerError` whose message is `LEAK`) and sets the status to `ERROR` with `LEAK` as the message.
- Test cases in `describe('scrubbingExporter')`:
  - The serialized status and events do not contain the email.
  - The status becomes `{ code: ERROR, message: 'MongoServerError' }`, and the exception event attributes become exactly `{ 'exception.type': 'MongoServerError' }`.
  - `exception.stacktrace` is dropped.
  - The span name and a 32-hex-character `traceId` stay readable on the copied span.
  - A non-exception event (`cache.miss`) keeps its attributes unchanged.
  - A healthy span with `OK` status passes through unchanged.

## Relationships
- Imports `scrubbingExporter` from `@infrastructure/runtime/span-scrub`, which is the code under test (`src/infrastructure/runtime/span-scrub.ts`).
- It uses the OpenTelemetry API and SDK (`SpanStatusCode`, `InMemorySpanExporter`, `SimpleSpanProcessor`, `TracerProvider`) to produce and capture real spans.
- The listed neighbors `scripts/contracts/shared-rules-render.ts` and `tests/cross-cutting/guarded-steps-stay-unpublished.test.ts` are not referenced in this file's content, so no interaction is visible here.

## Notes
- The tests read from the exporter's output copy, not the live span. The "rest of the span readable through the copy" test shows that the scrubbed span still exposes `name` and `spanContext()`.
- `describe`, `it` and `expect` are used without imports, so they come from the test runner's globals.
