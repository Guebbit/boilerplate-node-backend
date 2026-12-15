---
source: src/modules/webhooks/tests/unit/webhook-signing.test.ts
generated_at: 2026-12-14T12:45:28.821746+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/webhook-signing.test.ts

## Purpose
Unit tests for `signWebhookPayload`. They check it against a test vector copied verbatim from the Standard Webhooks reference implementation (its `"sign function works"` case). A match therefore shows interoperability with the spec, not just internal consistency. The file also round-trips signatures through a test-only verifier and covers secret rotation.

## Key elements
- **Spec test vector suite** (`signWebhookPayload — against the spec published test vector`):
  - Signing id `msg_p5jXN8AQM9LWM0D4loKWxJek`, timestamp `1614265330` and body `{"test": 2432232314}` with the secret `whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw` must yield the headers `webhook-id`, `webhook-timestamp` and `webhook-signature` (`v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=`).
  - A secret without the `whsec_` prefix produces the same signature.
  - A `Buffer` body produces the same signature as the equivalent string.
- **Round-trip suite** (`verifyWebhookSignatureForTest — round-tripping signWebhookPayload`):
  - Accepts its own signature over the exact bytes signed.
  - Rejects a different body (verification is over the raw body, not re-serialized JSON).
  - Rejects a tampered signature.
  - Rejects a missing (`undefined`) signature header.
  - Rejects timestamps 400s in the past or future with `toleranceSeconds: 300`.
  - Accepts a 400s-old timestamp with `toleranceSeconds: 3600`.
- **Secret ring rotation suite**:
  - Signing with two secrets gives two space-separated `v1,...` entries in `webhook-signature`.
  - A verifier holding only the new secret and one holding only the old secret both accept that header.
  - A header signed only with the new secret fails against the old secret.

## Relationships
- Imports `signWebhookPayload` from `src/modules/webhooks/transport/webhook-signing.ts` (via the `@modules/webhooks/transport/webhook-signing` alias). This is the code under test. The tests call it with `{ id, timestamp, body, secrets }` and read `headers` from the result.
- Imports `verifyWebhookSignatureForTest` from `src/modules/webhooks/tests/verify-signature.fixture.ts` (imported as `../verify-signature.fixture`). This is the independent verifier used in the round-trip and rotation tests. It takes `{ id, timestamp, body, signatureHeader, secrets, toleranceSeconds? }` and returns a boolean.

## Notes
- The spec vector uses a fixed timestamp. The round-trip and rotation tests use `Math.floor(Date.now() / 1000)`, so they depend on the real clock.
- The test named "rejects an empty payload signed for a different one" signs an empty string `''` and verifies against a different body.
- The tolerance tests use ±400s against a 300s window. The wider-tolerance test uses 3600s.
