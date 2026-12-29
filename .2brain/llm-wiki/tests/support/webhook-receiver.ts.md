---
source: tests/support/webhook-receiver.ts
source_sha256: c9163fa0dcf7cd78d6469fa25565437e193f35ccdde95b25792735e8e79dafb8
context_sha256: 679f67c0079edd6b12c0233f9563a7e20b769c75dac3cda6480440c5f455e03a
generated_at: 2026-12-29T06:46:42.823706+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/webhook-receiver.ts

## Purpose
A test-support webhook subscriber for integration journeys. It runs a local HTTPS listener that records every delivery it gets and reports whether each was signed with the subscription's secret. It serves the demo sink's TLS certificate and registers the sink SSRF exemption. This lets the real SSRF guard and the real TLS client run unchanged against it.

## Key elements
- `startWebhookReceiver()`: starts the HTTPS listener and returns a `WebhookReceiver`. Call it inside the test case, before subscribing.
  - It snapshots the current default TLS roots.
  - It starts the listener with the sink's key and cert.
  - It sets `NODE_WEBHOOK_DEMO_SINK_URL` to the listener URL through `setEnvironment`.
  - It calls `registerWebhookSinkExemption()`.
- `WebhookReceiver` (interface):
  - `url`: the `https://127.0.0.1:<port>` origin to subscribe.
  - `answerWith(status)`: sets the HTTP status the endpoint returns. The default is 200. Use `500` to model a subscriber that is down.
  - `received(secrets)`: returns every delivery so far, oldest first, as `ReceivedWebhook[]`. The `signed` flag is checked against the given secrets.
  - `stop()`: clears the SSRF exemptions, restores the original TLS roots and closes the server.
- `ReceivedWebhook` (interface): `id` (from the `webhook-id` header), `type` (from the body's `type`), the parsed `body`, and `signed`.
- `SINK_CREDENTIALS`: the sink's key and leaf cert, read synchronously at module load from `scenarios/support/tls/webhook-sink-{key,cert}.pem`. The cert's SAN names 127.0.0.1.

## Relationships
- `src/infrastructure/adapters/ssrf-exemptions.ts`: `stop()` calls `clearSsrfExemptOrigins` from it to remove the exemption.
- `src/modules/webhooks/tests/verify-signature.fixture.ts`: `verifyWebhookSignatureForTest` computes each delivery's `signed` flag from the `webhook-id`, `webhook-timestamp` and `webhook-signature` headers plus the body.
- `tests/support/https-test-server.ts`: `startHttpsTestServer` provides the listener and its `requests()` and `close()` methods.
- `tests/support/environment.ts`: `setEnvironment` sets the sink URL environment variable.
- `tests/support/paths.ts`: `REPO_ROOT` locates the TLS PEM files.
- `@scenarios/support/doubles/webhook-sink`: `registerWebhookSinkExemption` registers the sink exemption, as the development doubles do.
- The integration tests `a-published-note-reaches-its-receiver.test.ts` and `key-acts-as-itself.test.ts`, and the unit test `rate-limits-schema.test.ts`, are graph neighbors of this file. The file itself does not show how they use it.

## Notes
- `stop()` uses `tls.setDefaultCACertificates`, which needs Node >= 24.5. The exemption adds the sink's CA to the process-wide roots, so skipping `stop()` leaks that CA into later cases.
- The environment set by `startWebhookReceiver` is reset after each case, which is why it must be called inside the case.
- `received()` does not guard against malformed deliveries. It assumes a JSON body and the `webhook-*` headers, and it stringifies missing headers.
