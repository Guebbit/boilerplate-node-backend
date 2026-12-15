---
source: src/modules/webhooks/asyncapi.yaml
source_sha256: d724e4ff059babc56d073e1404659b720f8333f5f2df40c37c7db2d48558e348
context_sha256: a9cedd237caee21e770516c7e3c16a5a830704291067bfef828769e97c55cca8
generated_at: 2026-12-14T12:33:34.650191+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/asyncapi.yaml

## Purpose
The shared half of the webhooks module's public event catalogue, written as an AsyncAPI 3.0.0 document. It defines what every webhook event has in common: the subscriber server, the delivery headers, and a few copied scalar schemas. The per-event channels live in other modules' fragments.

## Key elements
- **`servers.subscriberEndpoint`**: a variable HTTPS server (`{subscriberHost}`, `{subscriberPath}`). Each subscription names its own URL, so no fixed host exists. Defaults are `example.com` and `/webhooks/inbox`. It describes outbound connections the app opens to subscribers, not a server the app runs.
- **`components.schemas.WebhookHeaders`**: the three Standard Webhooks headers every delivery carries, all required:
  - `webhook-id` (an `Id`): shared across the fan-out and across retries, so subscribers can dedupe on it.
  - `webhook-timestamp`: Unix seconds when the attempt was signed.
  - `webhook-signature`: one or more space-separated `v1,<base64 HMAC-SHA256>` values.
- **`components.schemas.Id`, `CurrencyCode`, `DecimalAmount`, `NonNegativeDecimalAmount`**: copies of OpenAPI scalars. An AsyncAPI document can't `$ref` an OpenAPI file, so they are duplicated here. Webhook fragments reference them once merged, and this section is their only owner.
- **Body envelope** (described in comments only): every body is `{ type, timestamp, data }`.
  - `type` names the event.
  - `timestamp` is when the underlying event occurred, and it is stable across retries.
  - `data` is the per-event payload.
  - The delivery `id` is not repeated in the body.

## Relationships
- **`src/modules/notes/asyncapi.webhooks.yaml`** and **`src/modules/users/asyncapi.webhooks.yaml`**: each publishing module owns its events' channels in its own fragment. Those fragments are merged into this section, and they rely on the `Id` and other scalar schemas and on the `subscriberEndpoint` server defined here. The comments name the `notes` fragment as the one to copy.

## Notes
- Adding a webhook means adding one fragment in the owning module. Nothing in this file or in `webhooks` imports other modules' event constants. The domain-event-to-public-name mapping lives in each publishing module's `module.ts`.
- `WebhookHeaders` is documentation for subscribers. Per the comments, nothing in the repo generates types from message `headers`.
- The spectral rules `asyncapi-servers` and `asyncapi-channel-servers` still pass because the merged channels bind to `subscriberEndpoint`.
