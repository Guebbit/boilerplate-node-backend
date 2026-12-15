---
source: src/modules/webhooks/tests/verify-signature.fixture.ts
source_sha256: 871e457c24640713f0cf9a881a0e4e4f13072bf3d32f24245084b0aae187f4ae
context_sha256: c209a65dc86faa694eac885a8a2f5e0b3890389ffbb9e7f7d9512d38e26c0b81
generated_at: 2026-12-14T12:45:42.765725+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/verify-signature.fixture.ts

## Purpose
A test-only verifier for Standard Webhooks-signed deliveries. It is shared by the sign/verify round-trip unit test and the integration test that checks a real signed request. It is deliberately written independently of `src/modules/webhooks/transport/webhook-signing.ts`'s `signWebhookPayload` and doesn't reuse that file's private helpers. That way a passing round-trip test shows interop with the spec, not just that one function reverses another. The production codebase only sends webhooks and never verifies them, so this is not part of the production module's surface.

## Key elements
- `verifyWebhookSignatureForTest(input)`: the only export. It returns `true` only if the timestamp is within tolerance and at least one candidate secret's computed signature matches at least one entry in the header. It returns `false` immediately if `signatureHeader` is missing or empty.
- `VerifyWebhookSignatureInput`: the input interface.
  - `id`: the `webhook-id` header value.
  - `timestamp`: a `Date` or unix seconds.
  - `body`: the raw body as a `string` or `Buffer`.
  - `signatureHeader`: the raw `webhook-signature` value, which may be undefined.
  - `secrets`: the accepted secret ring.
  - `toleranceSeconds`: optional replay window.
- `DEFAULT_TOLERANCE_SECONDS`: 300, matching `webhook-signing.ts`.
- `SECRET_PREFIX`: `whsec_`.
- `toUnixSeconds`: converts a `Date` (floored) or a number to unix seconds.
- `decodeSecret`: strips an optional `whsec_` prefix, then base64-decodes the secret into HMAC key bytes.
- `computeV1Signature`: computes HMAC-SHA256 over `${id}.${timestampSeconds}.` followed by the body. It returns `v1,<base64>`.
- `signatureEntryMatches`: compares one header entry to the expected signature using `timingSafeEqual`. It checks the `v1,` prefix and the decoded byte length first.

## Relationships
- Used by `src/modules/webhooks/tests/unit/webhook-signing.test.ts` for the sign/verify round trip. It is also used by `src/modules/webhooks/tests/integration/delivery.test.ts` for a real signed request.
- The listed neighbors `src/infrastructure/config/fields.ts`, `src/modules/account/tests/unit/two-factor.test.ts` and `tests/support/webhook-receiver.ts` are graph-related. The file's content shows no direct interaction with them.

## Notes
- It mirrors the wire format and default tolerance of `src/modules/webhooks/transport/webhook-signing.ts` but does not import it.
- The header is split on spaces, so multiple `v1,<base64>` entries are supported. Entries without the `v1,` prefix never match.
- `timingSafeEqual` throws on buffers of unequal length. The explicit length check turns that case into "no match" instead of an exception.
- The replay check is symmetric: `Math.abs(now - timestamp)` is compared against the tolerance, so timestamps too far in the future are also rejected.
- Pass the body exactly as received. A re-serialized object would change the signed bytes.
- The secret ring lets deliveries signed under either the old or the new secret verify during a rotation.
