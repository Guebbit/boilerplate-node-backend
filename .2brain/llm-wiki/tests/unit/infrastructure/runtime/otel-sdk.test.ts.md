---
source: tests/unit/infrastructure/runtime/otel-sdk.test.ts
source_sha256: 003420bbd1772aee63a9cc438fd51235707b3b4e787979e875f6868b39d0ede4
context_sha256: 921de180cc634d06fd2d703e52654c887eb99dfca491538164ee80b5274c65b3
generated_at: 2026-12-14T13:57:37.020945+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/otel-sdk.test.ts

## Purpose
Unit tests for the pure, exported helpers of `src/infrastructure/runtime/otel-sdk.ts`: `buildProcessors()`, `redactUrlSecrets`, `publicEndpointPropagator`, `linkInboundTrace`, and others imported at the top of the file. The test deliberately avoids `startTracing()`. That function monkey-patches express, mongoose, redis and http globally, so it isn't safe to call in a Jest worker shared with other test files.

## Key elements
- **`jest.mock` of `@opentelemetry/exporter-trace-otlp-http`**: wraps the real `OTLPTraceExporter` in a `jest.fn` that keeps the real prototype. Tests can read the constructor options (headers), and `prototype.export` spies still hit what the processors use.
- **`sampledSpanStub()` / `failedSpan()`**: minimal `ReadableSpan` stubs built with `asStub`. They carry just enough (sampled flag, resource, and for `failedSpan` an error status with an email in the message) to get through `onEnd` and the flush.
- **`exportedStatus(nodeEnv)`**: helper that runs a failed span through `buildProcessors()` under a given `NODE_ENV`. It returns the status the exporter received.
- **`traceparent(flags)` / `incoming(headers)`**: build a W3C traceparent string and a fake `IncomingMessage` with the given headers.
- **`recordingSpan()`**: a span stub that records `addLink` calls.
- **`describe` blocks**:
  - `buildProcessors`:
    - With no endpoint, it returns exactly one `NoopSpanProcessor`. A processor is still registered, because with none the SDK registers no tracer provider and logs lose their trace ids.
    - Setting only `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` enables a real processor.
    - A finished span reaches `OTLPTraceExporter.prototype.export` on `forceFlush`. This guards against passing the exporter positionally to `BatchSpanProcessor`, which fails only at flush time.
    - `NODE_OTEL_EXPORTER_OTLP_HEADERS` is parsed into the exporter's `headers` option, with URL-decoding (`Bearer%20token` becomes `Bearer token`).
    - When that variable isn't set, the exporter is constructed with no options (`undefined`), so it reads `OTEL_EXPORTER_OTLP_HEADERS` itself.
  - `buildProcessors, error text`: in production the exported status message is the error type (`MongoServerError`). In development the original message is kept.
  - `redactUrlSecrets`: replaces OAuth `code`/`state` and an `email` query value (even when percent-encoded) with `REDACTED`. URLs with nothing to hide are returned unchanged.
  - `publicEndpointPropagator`:
    - Inbound `traceparent` and `baggage` are ignored on extract.
    - Outgoing calls still inject `traceparent`.
    - `fields()` returns `['traceparent', 'tracestate']`.
    - A caller-sent unsampled (`-00`) traceparent still yields a sampled root span with a new trace id.
  - `linkInboundTrace`: a valid traceparent is added as a span link, including an unsampled one, because the link carries the flags rather than obeying them. Cases with no traceparent, a malformed one, or an all-zero trace id are also covered; the visible content ends partway through them.

## Relationships
- **`src/infrastructure/runtime/otel-sdk.ts`**: the module under test. The file imports `SERVICE_VERSION`, `buildProcessors`, `linkInboundTrace`, `publicEndpointPropagator`, `onIncomingRequest`, `redactUrlSecrets` and `redisCommandOnly` from it.
- **`tests/support/stub.ts`**: provides `asStub`, used to build partial `ReadableSpan` and `Span` objects.
- **`tests/support/environment.ts`**: provides `withEnvironmentOverrides`, which scopes env vars such as the OTLP endpoint, headers and `NODE_ENV` to each test.
- **`src/infrastructure/security/pseudonymise.ts`**: `correlationDigest` is imported here.
- **`package.json`**: imported as JSON (`packageJson`).
- **`src/infrastructure/adapters/queue.ts`** and **`tests/integration/span-client-address.test.ts`**: related through the dependency graph. The visible portion of this file doesn't show how they interact with it.

## Notes
- The "no endpoint" test relies on `OTEL_EXPORTER_OTLP_ENDPOINT` being unset in the suite's ambient environment. It asserts that explicitly rather than setting it.
- Tests that spy on `OTLPTraceExporter.prototype.export` do so on the class, because `buildProcessors()` constructs its own exporter internally. They call `mockRestore()` afterwards.
- The file's header explains why the positional-exporter bug is pinned at runtime. A span queues fine, and the failure only appears inside `_flushAll()`, which would try `undefined.export(...)`. `ts-check` catches the shape going forward.
