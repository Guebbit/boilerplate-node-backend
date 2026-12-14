---
source: tests/integration/span-client-address.test.ts
source_sha256: 58d022646292ab0f9758b69460752f39c7cce28e50dd4e5d168a35527703aabd
context_sha256: f1a66e7a82130efdf36b45318ddf031ea1d8942b1305bfaf67a73a00b9bf93b0
generated_at: 2026-12-14T08:42:31.666086+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/span-client-address.test.ts

## Purpose
Integration test that checks a server span's `client.address` attribute is derived from the address Express resolves through `trust proxy` (`request.ip`), not from the leftmost `X-Forwarded-For` entry, which a caller can forge. Because it mounts the real `installSecurity`, it also shows the stamping middleware is installed after `trust proxy`. The span is a stub, since the OpenTelemetry instrumentation isn't started in a test worker.

## Key elements
- `appWithSpan()` — builds an Express app and returns `{ app, setAttribute }`.
  - Creates a stub `Span` (via `asStub<Span>`) with an initial `client.address` of `198.51.100.99` and `jest.fn()` implementations of `setAttribute`, `setAttributes` and `addLink`.
  - Adds a first middleware that calls `onIncomingRequest(span, incoming)`, imitating `HttpInstrumentation`'s `requestHook`.
  - Then calls `installSecurity(app)` and registers a `GET /` route that ends the response.
- Test "digests request.ip, not the leftmost X-Forwarded-For a caller can write":
  - Runs with `NODE_TRUST_PROXY_HOPS=1` and `NODE_LOG_PERSONAL_FIELDS=hash`.
  - Sends `X-Forwarded-For: 198.51.100.99, 203.0.113.7`.
  - Expects the last `setAttribute` call to be `('client.address', correlationDigest('203.0.113.7'))`.
- Test "is left alone in plain mode":
  - Runs with `NODE_LOG_PERSONAL_FIELDS=plain`.
  - Expects `setAttribute` not to be called.

## Relationships
- `src/app/security.ts` — supplies `installSecurity`, which is mounted for real. The test relies on its `trust proxy` setup and its middleware ordering.
- `src/infrastructure/runtime/otel-sdk.ts` — supplies `onIncomingRequest`, the hook under test. It receives the stub span and the incoming request.
- `src/infrastructure/security/pseudonymise.ts` — supplies `correlationDigest`, used to compute the expected hashed value.
- `tests/support/environment.ts` — supplies `withEnvironmentOverrides`, which scopes the env vars to each test.
- `tests/support/stub.ts` — supplies `asStub`, which casts the partial span object to `Span`.
- `tests/unit/infrastructure/runtime/otel-sdk.test.ts` — the unit-level counterpart for the same module. This integration test covers the part that depends on Express's real `trust proxy` resolution.

## Notes
- The trusted hop count is 1, so the rightmost `X-Forwarded-For` entry (`203.0.113.7`) is the one Express treats as the client. The leftmost entry matches the span's initial `client.address`, so the test fails if the leftmost value is used.
- Plain mode is asserted only as "no `setAttribute` call". The test does not check the value on the span.
