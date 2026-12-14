---
source: tests/unit/infrastructure/runtime/otel-sdk.test.ts
source_sha256: 003420bbd1772aee63a9cc438fd51235707b3b4e787979e875f6868b39d0ede4
context_sha256: 921de180cc634d06fd2d703e52654c887eb99dfca491538164ee80b5274c65b3
generated_at: 2026-12-14T09:13:39.517637+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/otel-sdk.test.ts

## Purpose

Jest unit tests for the pure helpers exported by `src/infrastructure/runtime/otel-sdk.ts`. It deliberately tests `buildProcessors()` and related functions rather than the full SDK bootstrap, because `startTracing()` monkey-patches express/mongoose/redis/http globally and is unsafe inside a shared Jest worker. It also pins a runtime regression: `BatchSpanProcessor` takes a single options object, and passing the exporter positionally would only fail later at flush time.

## Key elements

- **`jest.mock('@opentelemetry/exporter-trace-otlp-http')`**: wraps the real `OTLPTraceExporter` in a `jest.fn` that keeps the real prototype. Tests can read the constructor options (headers) while `prototype.export` spies still hit what the processors use.
- **`sampledSpanStub()`**: minimal `ReadableSpan` stub (sampled trace flag, resource) built with `asStub`.
- **`failedSpan()` / `exportedStatus(nodeEnv)`**: a sampled, errored span with a message containing an email address. The helper runs it through `buildProcessors()` under a given `NODE_ENV` and returns the status the mocked exporter received.
- **`traceparent(flags)` / `incoming(headers)`**: build a valid W3C traceparent and a fake `IncomingMessage`.
- **`recordingSpan()`**: stub `Span` that records `addLink` calls.
- **Test suites**:
  - `buildProcessors`:
    - With no endpoint it returns a single `NoopSpanProcessor`, so a tracer provider is still registered and logs keep trace ids.
    - It exports when only `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` is set.
    - A finished span reaches `OTLPTraceExporter.prototype.export` on `forceFlush()`.
    - `NODE_OTEL_EXPORTER_OTLP_HEADERS` is parsed and passed as `headers`.
    - With no secret set, the exporter is constructed with no options.
  - `buildProcessors, error text`: in production the exported status message is the error type (`MongoServerError`); in development it is the full message.
  - `redactUrlSecrets`: OAuth `code`/`state` and an encoded `email` query param become `REDACTED`; clean URLs are untouched.
  - `publicEndpointPropagator`:
    - It adopts no remote parent and drops baggage.
    - It still injects `traceparent`.
    - `fields()` is `['traceparent', 'tracestate']`.
    - An unsampled inbound `-00` flag still yields a sampled root span with a new trace id.
  - `linkInboundTrace`: adds a span link for a valid traceparent, including an unsampled one (the link carries the flags, it does not obey them). It also has a table-driven (`it.each`) set of cases for missing, malformed, or all-zero-id traceparents. The file content is truncated there, so those cases are not documented here.

## Relationships

- **`src/infrastructure/runtime/otel-sdk.ts`**: the module under test. It supplies `SERVICE_VERSION`, `buildProcessors`, `linkInboundTrace`, `publicEndpointPropagator`, `onIncomingRequest`, `redactUrlSecrets`, and `redisCommandOnly`.
- **`tests/support/stub.ts`**: provides `asStub`, which builds partial span and `Span` doubles.
- **`tests/support/environment.ts`**: provides `withEnvironmentOverrides`, which sets env vars such as `OTEL_EXPORTER_OTLP_ENDPOINT`, `NODE_ENV`, and `NODE_OTEL_EXPORTER_OTLP_HEADERS` for the duration of a callback.
- **`src/infrastructure/security/pseudonymise.ts`**: `correlationDigest` is imported.
- **`package.json`**: imported as `packageJson`.
- **`src/infrastructure/adapters/queue.ts`** and **`tests/integration/span-client-address.test.ts`**: no direct use is visible in the shown portion of this file.

## Notes

- The first test asserts that `OTEL_EXPORTER_OTLP_ENDPOINT` is unset in the ambient test environment. Other cases must set it through `withEnvironmentOverrides`, not by mutating `process.env`.
- Spies on `OTLPTraceExporter.prototype.export` are needed because `buildProcessors()` constructs its exporter internally, so there is no instance to spy on beforehand.
- Several tests call `mockRestore()` or `mockClear()` by hand. A failing assertion before `mockRestore()` would leave the spy in place for later tests.
