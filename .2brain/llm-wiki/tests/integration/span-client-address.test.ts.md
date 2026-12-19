---
source: tests/integration/span-client-address.test.ts
source_sha256: 58d022646292ab0f9758b69460752f39c7cce28e50dd4e5d168a35527703aabd
context_sha256: f1a66e7a82130efdf36b45318ddf031ea1d8942b1305bfaf67a73a00b9bf93b0
generated_at: 2026-12-19T06:30:49.188325+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/span-client-address.test.ts

## Purpose
Integration test proving that a server span's `client.address` attribute is derived from the address Express resolves via `trust proxy` (`request.ip`), not from the leftmost `X-Forwarded-For` entry, which a caller can forge. Because it mounts the real `installSecurity`, it also verifies that the stamping middleware runs after `trust proxy` is configured.

## Key elements
- `appWithSpan()`: builds an Express app and returns `{ app, setAttribute }`.
  - It creates a stub `Span` with `asStub<Span>`. The stub has an initial `client.address` of `198.51.100.99`, a `jest.fn()` `setAttribute`, and `setAttributes` and `addLink` mocks.
  - A first middleware calls `onIncomingRequest(span, incoming)`. This imitates what `HttpInstrumentation`'s `requestHook` does before Express handles the request.
  - It then calls `installSecurity(app)` and adds a `GET /` route that just ends the response.
- Test "digests request.ip, not the leftmost X-Forwarded-For a caller can write":
  - It runs with `NODE_TRUST_PROXY_HOPS=1` and `NODE_LOG_PERSONAL_FIELDS=hash`.
  - It sends `X-Forwarded-For: 198.51.100.99, 203.0.113.7`.
  - It expects the last `setAttribute` call to be `('client.address', correlationDigest('203.0.113.7'))`.
- Test "is left alone in plain mode":
  - It runs with `NODE_LOG_PERSONAL_FIELDS=plain`.
  - It expects `setAttribute` not to be called.

## Relationships
- `@app/security` (`src/app/security.ts`): `installSecurity` is used for real, covering trust-proxy setup and the middleware ordering.
- `@infrastructure/runtime/otel-sdk` (`src/infrastructure/runtime/otel-sdk.ts`): `onIncomingRequest` is the hook under test, called with the stub span.
- `@infrastructure/security/pseudonymise` (`src/infrastructure/security/pseudonymise.ts`): `correlationDigest` computes the expected digest of the resolved client IP.
- `@tests/environment` (`tests/support/environment.ts`): `withEnvironmentOverrides` sets the env vars for each test.
- `@tests/stub` (`tests/support/stub.ts`): `asStub` casts the partial span object to `Span`.
- `tests/unit/infrastructure/runtime/otel-sdk.test.ts`: a related neighbor in the graph. This file does not import it.

## Notes
- The OpenTelemetry instrumentation is not started in the test worker, so the span is a stub and `onIncomingRequest` is invoked by hand.
- The stub span's initial `client.address` of `198.51.100.99` is the spoofed leftmost XFF value. The test checks that this value is overwritten with the digest of the trusted-hop address `203.0.113.7`.
