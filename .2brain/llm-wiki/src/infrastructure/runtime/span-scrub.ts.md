---
source: src/infrastructure/runtime/span-scrub.ts
source_sha256: 2f01c430a353006287e85e49d6c0215fb8f2d3e22d5111932b64f6b7fe783d1f
context_sha256: f514676b83064efb0cc2deab6db60993bd39cc63c369a9bfdd28dcf8268bb4d7
generated_at: 2026-12-14T08:04:37.210468+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/span-scrub.ts

## Purpose
A span exporter wrapper that keeps an error's type but drops its message text before spans leave the process. It targets spans recorded by other libraries (e.g. the Mongoose instrumentation, which puts `err.message` on the span status and the exception event). It lives here because instrumentation options can't prevent this, and a Collector processor only protects deployments that run it. This is the last point before export. See `docs/operate/opentelemetry.md#who-may-name-a-trace`.

## Key elements
- `scrubbingExporter(inner)` (exported): returns a `SpanExporter` that maps every span through `scrubSpan` and then delegates `export` to `inner`. `shutdown` delegates to `inner.shutdown()`. `forceFlush` delegates to `inner.forceFlush?.()`, or resolves immediately if the inner exporter has none.
- `scrubSpan(span)` (internal): returns a scrubbed `ReadableSpan`.
  - Returns the span untouched if its status isn't `ERROR` and it has no events.
  - For events named `exception`, keeps only `exception.type` and `exception.escaped`. Other events pass through unchanged.
  - Derives a type from `error.type`, falling back to the first exception event's `exception.type`.
  - Rebuilds the status as `{ code }`. For `ERROR` status with a string type, the type becomes the status `message`. Otherwise no message is set.
- `KEPT_EXCEPTION_ATTRIBUTES`: the allow-list of exception event attributes that survive.

## Relationships
- `src/infrastructure/runtime/otel-sdk.ts`: the neighbor in the graph. It presumably wires this exporter into the SDK, but that is not visible in this file.
- `tests/unit/infrastructure/runtime/span-scrub.test.ts`: the unit tests for this module.
- Depends on `@opentelemetry/api` (`SpanStatusCode`, `Attributes`) and `@opentelemetry/sdk-trace` (`ReadableSpan`, `SpanExporter` types).

## Notes
- The scrubbed span is a `Proxy` over the original, overriding only `events` and `status`. A spread would lose the prototype methods of the `ReadableSpan` class instance.
- Exception events use an allow-list, so any other attribute on them (message, stacktrace) is dropped.
- Only `exception` events and the status message are scrubbed. Other span attributes are not touched.
- If `error.type` is present but not a string, the status message is omitted (the type check is `typeof type === 'string'`).
