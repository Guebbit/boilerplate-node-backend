---
source: src/modules/webhooks/transport/webhook-delivery.ts
source_sha256: b1db303cc306c7f17a54ab84cf8c4622d36c57ef6dbc5401ae9af73e6b3d6ead
context_sha256: 3415362c738911715b2fb64060e4f4b024d476900aa50c1a9ab4badde2432204
generated_at: 2026-12-14T12:45:59.241956+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/transport/webhook-delivery.ts

## Purpose
Performs one outbound webhook delivery attempt: SSRF-check the URL, sign the payload, POST it over HTTPS, and enforce a timeout. It is the single function a worker calls to turn a queued delivery into an HTTP request and a recorded outcome. It never rejects, so a worker can always write a delivery-log row.

## Key elements
- `deliverWebhook(attempt)` is the only export that does work. It returns a `Promise<WebhookDeliveryResult>` and builds the request as a `.then` chain with a trailing `.catch`.
  - It serializes `attempt.payload` once with `JSON.stringify`, inside the first `.then`. A circular payload therefore becomes a rejection that the `.catch` handles.
  - It signs the body with `signWebhookPayload({ id, body, secrets })`.
  - It POSTs through `pinnedHttpsRequest` with `content-type: application/json`, `content-length`, and the signing headers.
  - It drains the response with `response.resume()` and uses only the status code.
- `WebhookDeliveryAttempt` is the input shape: `url`, `secrets` (plaintext, already decrypted), `eventId`, `payload`, and an optional `timeoutMs`.
- `WebhookDeliveryResult` is the output shape, from which a delivery-log row is written: `success`, optional `statusCode`, `durationMs`, and optional `error`.
- `DEFAULT_TIMEOUT_MS` is 10,000 ms. It is one `AbortSignal.timeout` budget covering DNS resolution through the last response byte.
- `describeDeliveryError` maps a failure to a single log line:
  - An `SsrfRefusedError` returns the fixed text "This URL cannot receive webhooks." The reason and detail go to `logger.warn` only.
  - `AbortError` and `TimeoutError` return "Delivery timed out".
  - Any other `Error` returns its message. Anything else returns "Unknown delivery error".
- `errorName` and `elapsedMs` are internal helpers. `elapsedMs` uses the monotonic `performance.now()` and rounds to whole milliseconds.

## Relationships
- `src/infrastructure/adapters/pinned-https.ts` supplies `pinnedHttpsRequest`, which makes the actual request and accepts the `signal` option.
- `src/infrastructure/adapters/ssrf-guard.ts` supplies `SsrfRefusedError`. The guard validates and pins the URL, and its resolver also takes the abort signal. It refuses every non-`https:` URL.
- `src/infrastructure/adapters/logger.ts` supplies `logger`, used to record SSRF refusals.
- `src/modules/webhooks/transport/webhook-signing.ts` supplies `signWebhookPayload`, which produces the headers. The `eventId` is sent as `webhook-id` and folded into the signature.
- `src/modules/webhooks/services/attempt.ts` is a graph neighbor. This file's header says a worker calls `deliverWebhook`, but the visible content does not name the caller.
- `src/modules/webhooks/tests/fuzz/webhook-ssrf.fuzz.test.ts` is a graph neighbor, likely a test of this path. `scripts/docs/generate-role-matrix.ts` is also a neighbor. Neither interaction is visible in this file.

## Notes
- **Redirects:** A 3xx response is a failed delivery and is never followed. The error reads "Endpoint answered N; redirects are never followed".
- **Success:** Only a 2xx status counts as success. Other statuses produce `Endpoint answered N`.
- **Timeout names:** `AbortError` comes from the POST phase and `TimeoutError` from the DNS phase. Errors are matched by `.name` rather than `instanceof Error`, because under Jest's VM sandboxing the `DOMException` fails `instanceof` across realms.
- **Tenant-visible errors:** SSRF refusals are deliberately opaque. Network errors stay detailed so tenants can debug their own endpoints.
- **Signed bytes:** The signed body is the same string that is sent, because the payload is serialized exactly once.
- **Missing status:** A missing `statusCode` is treated as `0`.
