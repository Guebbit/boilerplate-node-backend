---
source: src/modules/webhooks/transport/webhook-signing.ts
source_sha256: 510a8799af1036c9b790691b72a8ca62e0a20de0d3197b9ddb02a0b3aa2b854c
context_sha256: 2e67a9b1031aeb3eb79b864937da04a714060ce52a19be8a83401c9a1a015d01
generated_at: 2026-12-14T12:46:12.558286+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/transport/webhook-signing.ts

## Purpose
Signs outgoing webhook deliveries per the [Standard Webhooks](https://www.standardwebhooks.com) spec, using `node:crypto` HMAC directly instead of the `standardwebhooks` npm package. It only signs. This codebase sends webhooks and never verifies them. A verifier exists only in the test fixture `src/modules/webhooks/tests/verify-signature.fixture.ts`.

## Key elements
- **`signWebhookPayload(input)`**: the only runtime export. It computes one `v1,<base64>` signature per secret in `input.secrets`, joins them with spaces, and returns `{ headers }`.
- **`SignWebhookPayloadInput`**: the input shape.
  - `id`: the delivery id.
  - `timestamp?`: a `Date`, or a number in unix seconds. Defaults to now.
  - `body`: a `string` or `Buffer`, the exact bytes to sign.
  - `secrets`: an array of plaintext secrets.
- **`WebhookSignatureHeaders`**: the returned headers: `webhook-id`, `webhook-timestamp` (unix seconds as a string) and `webhook-signature`.
- **`computeV1Signature`** (internal): computes `HMAC-SHA256` over `${id}.${timestampSeconds}.${body}` and returns `v1,<base64>`. The id/timestamp prefix and the body are passed to `.update` separately, so the body isn't re-encoded.
- **`decodeSecret`** (internal): strips an optional `whsec_` prefix, then base64-decodes the secret into the HMAC key bytes.
- **`toUnixSeconds`** (internal): converts a `Date`, a number or `undefined` to unix seconds. A `Date` or "now" is floored to whole seconds. A number is used as given.

## Relationships
- **`webhook-delivery.ts`**: a sibling in `transport/`. It is the neighbor that would sit on the sending side, using the headers produced here. This page doesn't show how it calls the function.
- **`webhook-signing.test.ts`**: the unit tests for this file. The file's comments name a test verifier, `verifyWebhookSignatureForTest`, that reuses the same signed-content construction.
- **`fields.ts`** (`src/infrastructure/config`): a graph neighbor, but this file doesn't import it. Secrets arrive as plain strings from the caller.

## Notes
- The caller must pass the exact serialized body that will be sent. This file never re-serializes JSON.
- Secrets are decoded as base64 and are not used as UTF-8 bytes. Using the raw string as the key would break interoperability with other Standard Webhooks libraries.
- Passing several secrets is meant for key rotation. Consumers can verify against either the old or the new secret during the overlap.
- A numeric `timestamp` is assumed to already be in seconds and is not validated or floored.
- An empty `secrets` array produces an empty `webhook-signature` header.
