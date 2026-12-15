---
source: tests/support/webhook-receiver.ts
source_sha256: c9163fa0dcf7cd78d6469fa25565437e193f35ccdde95b25792735e8e79dafb8
context_sha256: c7b3169ec939f7dfd99058bcea84749e5e16e97076b411d7ce9e9a238dd136e6
generated_at: 2026-12-14T13:34:29.285785+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/webhook-receiver.ts

## Purpose
A test helper that gives integration journeys a webhook subscriber: a local HTTPS listener that records every delivery it receives and reports whether each was signed with the subscription's secret. It serves the demo sink's certificate and registers the sink's SSRF exemption, so the real SSRF guard and TLS client run unchanged.

## Key elements
- `SINK_CREDENTIALS`: the sink's key and leaf certificate, read synchronously from `scenarios/support/tls/webhook-sink-{key,cert}.pem` under `REPO_ROOT` at module load. The certificate's SAN names 127.0.0.1.
- `ReceivedWebhook`: one delivery, with `id` (the `webhook-id` header), `type`, parsed `body`, and `signed` (whether the signature verifies).
- `WebhookReceiver`: the handle returned by `startWebhookReceiver`.
  - `url`: the `https://127.0.0.1:<port>` origin to subscribe.
  - `answerWith(status)`: sets the HTTP status the endpoint returns. The default is 200, and 500 models a subscriber that is down.
  - `received(secrets)`: returns all deliveries so far, oldest first. Each is checked against the given secrets with `verifyWebhookSignatureForTest`, using the `webhook-id`, `webhook-timestamp` and `webhook-signature` headers.
  - `stop()`: clears SSRF exemptions, restores the original TLS roots and closes the server.
- `startWebhookReceiver()`: does the following:
  1. Snapshots the default CA certificates.
  2. Starts the HTTPS test server with the sink credentials.
  3. Sets `NODE_WEBHOOK_DEMO_SINK_URL` to the server URL.
  4. Calls `registerWebhookSinkExemption()`.

## Relationships
- `tests/support/https-test-server.ts`: `startHttpsTestServer` provides the listener, its `url`, `requests()` and `close()`.
- `tests/support/environment.ts`: `setEnvironment` sets the sink URL variable.
- `tests/support/paths.ts`: `REPO_ROOT` locates the PEM files.
- `scenarios/support/doubles/webhook-sink.ts`: `registerWebhookSinkExemption` is the same exemption the development doubles use. It adds the sink's CA to the process-wide roots.
- `src/infrastructure/adapters/ssrf-exemptions.ts`: `clearSsrfExemptOrigins` is called on `stop()` to undo the exemption.
- `src/modules/webhooks/tests/verify-signature.fixture.ts`: `verifyWebhookSignatureForTest` computes `signed`.
- `tests/integration/journeys/a-published-note-reaches-its-receiver.test.ts`: a journey that uses this receiver.

## Notes
- Call `startWebhookReceiver` inside the test case, before subscribing. It sets environment values that reset after each case.
- Always call `stop()`. The exemption adds the sink's CA to the process-wide roots, and `stop()` is what removes it. It uses `tls.setDefaultCACertificates`, which needs Node >= 24.5.
- `received()` parses the bodies as JSON and reads the signature headers on every call. A delivery without those headers would give `"undefined"` strings or fail verification.
