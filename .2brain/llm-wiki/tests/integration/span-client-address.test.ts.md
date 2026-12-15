---
source: tests/integration/span-client-address.test.ts
generated_at: 2026-12-14T13:17:04.070491+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/span-client-address.test.ts

## Purpose
Integration test proving that a server span's `client.address` attribute is derived from the address Express resolves through `trust proxy` (`request.ip`), not from the leftmost `X-Forwarded-For` entry, which a caller can forge. It mounts the real `installSecurity`, so it also verifies the span-stamping logic runs after `trust proxy` is configured. The span itself is a stub, since the OpenTelemetry instrumentation isn't started in a test worker.

## Key elements
- `appWithSpan()` — builds an Express app and returns `{ app, setAttribute }`:
  - Creates a stub `Span` (via `asStub<Span>`) whose `attributes['client.address']` starts as `198.51.100.99`, with `jest.fn()` for `setAttribute`, `setAttributes` and `addLink`.
  - Registers a first middleware that calls `onIncomingRequest(span, incoming)`, mimicking what `HttpInstrumentation`'s `requestHook` does before Express handles the request.
  - Calls `installSecurity(app)`, then adds a `GET /` route that ends the response.
- Test "digests request.ip, not the leftmost X-Forwarded-For a caller can write":
  - Env: `NODE_TRUST_PROXY_HOPS=1`, `NODE_LOG_PERSONAL_FIELDS=hash`.
  - Sends `X-Forwarded-For: 198.51.100.99, 203.0.113.7`.
  - Expects the last `setAttribute` call to be `('client.address', correlationDigest('203.0.113.7'))`.
- Test "is left alone in plain mode":
  - Env: `NODE_TRUST_PROXY_HOPS=1`, `NODE_LOG_PERSONAL_FIELDS=plain`.
  - Expects `setAttribute` not to be called.

## Relationships
- `src/app/security.ts` — `installSecurity` is mounted for real. This is the code under test, covering `trust proxy` and the stamping middleware order.
- `src/infrastructure/runtime/otel-sdk.ts` — provides `onIncomingRequest`, which the test invokes the way the HTTP instrumentation's request hook would.
- `src/infrastructure/security/pseudonymise.ts` — provides `correlationDigest`, used to compute the expected hashed `client.address`.
- `tests/support/environment.ts` — `withEnvironmentOverrides` scopes the env vars for each test.
- `tests/support/stub.ts` — `asStub` casts the partial span object to `Span`.
- `tests/unit/infrastructure/runtime/otel-sdk.test.ts` — a related unit test of the same SDK module. This file covers the end-to-end HTTP behaviour.

## Notes
- The stub span's initial `client.address` (`198.51.100.99`) matches the spoofed leftmost forwarded entry. The hashed-mode assertion therefore fails if the code uses that value instead of `request.ip`.
- Imports use path aliases (`@app/`, `@infrastructure/`, `@tests/`).
