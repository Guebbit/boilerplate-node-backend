---
source: src/modules/webhooks/tests/unit/webhook-signing.test.ts
source_sha256: e640045b8ba1de981b5fcbd124df8c645f38b92298ddac083820b7496fa4286f
context_sha256: 8961deb802d91b14df42128c61c91da091883ecc1b36de66166f0ddb37d2570f
generated_at: 2026-12-19T06:27:09.989776+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/webhook-signing.test.ts

## Purpose
Unit tests for `signWebhookPayload`. They check that its output matches the Standard Webhooks spec's own published test vector, copied verbatim from the reference implementation's `"sign function works"` case. A match therefore shows interoperability, not just internal consistency. The tests also round-trip signatures through a test-only verifier and cover secret rotation.

## Key elements
- **Spec test vector suite** (`signWebhookPayload — against the spec published test vector`):
  - Signing the fixed id, timestamp `1614265330` and body `{"test": 2432232314}` with the `whsec_…` secret must give `webhook-signature` `v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=`. The `webhook-id` and `webhook-timestamp` headers are asserted too.
  - A secret without the `whsec_` prefix signs identically.
  - A `Buffer` body signs identically to the same bytes as a string.
- **Round-trip suite** (`verifyWebhookSignatureForTest — round-tripping signWebhookPayload`):
  - A signature verifies over the exact bytes that were signed.
  - Verification fails for a different body, for a tampered signature, and for a missing (`undefined`) header.
  - Timestamps 400s before or after now are rejected at `toleranceSeconds: 300`.
  - A 400s-old timestamp is accepted at `toleranceSeconds: 3600`.
- **Secret rotation suite**:
  - Signing with two secrets produces two space-separated `v1,…` entries in one header. Verifying with either secret alone succeeds.
  - A signature made only with the new secret fails verification against the old secret.

## Relationships
- Imports `signWebhookPayload` from `src/modules/webhooks/transport/webhook-signing.ts`, the code under test. The tests use its `{ id, timestamp, body, secrets }` input and the `headers` it returns (`webhook-id`, `webhook-timestamp`, `webhook-signature`).
- Imports `verifyWebhookSignatureForTest` from `src/modules/webhooks/tests/verify-signature.fixture.ts`. This helper takes `{ id, timestamp, body, signatureHeader, secrets, toleranceSeconds? }` and returns a boolean. It acts as the receiver side for the round-trip and rotation tests.

## Notes
- The spec-vector tests use a fixed timestamp. The round-trip and rotation tests use `Date.now()`, so the tolerance tests depend on the current clock.
- The test named "rejects an empty payload signed for a different one" signs `''` and verifies against `'not the same bytes'`. Its title says verification is over the raw body, not re-serialized JSON.
- The tests do not show the default tolerance used when `toleranceSeconds` is omitted.
