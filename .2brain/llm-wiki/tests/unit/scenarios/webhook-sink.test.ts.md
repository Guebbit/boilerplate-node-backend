---
source: tests/unit/scenarios/webhook-sink.test.ts
source_sha256: c162c8399bf9d21b7a1e76764d5af5bb94405c82fc8427cd520ffd188d9708e5
context_sha256: d9e25262edabfded5c109509cedd802c649d6248d05de74a6dfd356e56f243a0
generated_at: 2026-12-14T14:04:32.094860+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/webhook-sink.test.ts

## Purpose
Unit tests for `registerWebhookSinkExemption`, which reads `NODE_WEBHOOK_DEMO_SINK_URL` and registers that origin as an SSRF exemption. It also adds the sink's committed test CA to the process's default TLS trust. The tests pin down the "whole origin, or nothing" rule: without a valid sink URL, there is no exemption and no extra trust.

## Key elements
- **`TLS_DIRECTORY`**: points at `scenarios/support/tls`, which holds the committed test CA, leaf cert (`webhook-sink-cert.pem`) and key (`webhook-sink-key.pem`).
- **`ORIGINAL_ROOTS`**: snapshot of `tls.getCACertificates('default')` taken before any test runs.
- **`afterEach`**: calls `clearSsrfExemptOrigins()` and restores the roots with `tls.setDefaultCACertificates(ORIGINAL_ROOTS)`, so state doesn't leak between tests.
- **`handshakeWithSink(configure)`**: starts an HTTPS server on a free `127.0.0.1` port using the committed leaf. It calls `configure(origin)`, makes one request with default trust, then closes the server. It resolves `true` if the request gets a response and `false` on a request error (a failed handshake).
- **Exemption tests**:
  - The origin is exempt, port included.
  - The same host on another port, or with no port, is not exempt.
  - An unset sink URL exempts nothing.
  - A non-URL value (`'not a url'`) doesn't throw and exempts nothing.
- **Trust tests**:
  - With a sink configured, the handshake succeeds.
  - Registration adds exactly one CA to the default roots (`ORIGINAL_ROOTS.length + 1`), so the public roots are kept.
  - Registering twice still adds only one CA.
  - With no sink configured, the handshake fails.

## Relationships
- **`scenarios/support/doubles/webhook-sink.ts`**: provides `registerWebhookSinkExemption`, the unit under test.
- **`src/infrastructure/adapters/ssrf-exemptions.ts`**: provides `isSsrfExemptOrigin` for assertions and `clearSsrfExemptOrigins` for cleanup.
- **`tests/support/environment.ts`**: provides `setEnvironment`, used to set or unset `NODE_WEBHOOK_DEMO_SINK_URL`. It is imported as `@tests/environment`.

## Notes
- The test relies on `tls.setDefaultCACertificates`, which the code comments say needs Node >= 24.5.
- The trust tests do real TLS handshakes against a loopback server. They don't mock the network.
