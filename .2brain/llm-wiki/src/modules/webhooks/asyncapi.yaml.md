---
source: src/modules/webhooks/asyncapi.yaml
source_sha256: d724e4ff059babc56d073e1404659b720f8333f5f2df40c37c7db2d48558e348
context_sha256: 06ddc1d479299a7f39546619e7eaa1e8a82e13e08b052f969fe15f90f21ba2eb
generated_at: 2026-12-29T06:38:11.572316+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/asyncapi.yaml

## Purpose
The shared half of the webhooks module's public event catalogue, written as an AsyncAPI 3.0.0 document. It defines what every webhook event has in common: the subscriber server, the common headers and a few copied scalar schemas. The channels (the individual events) are not defined here.

## Key elements
- **`info`**: title "Webhooks async contract", version 0.1.0.
- **`servers.subscriberEndpoint`**: an HTTPS server whose host and path are variables (`subscriberHost`, default `example.com`; `subscriberPath`, default `/webhooks/inbox`). Each subscription supplies its own URL, so no fixed address exists. It is not a server this application runs. The application connects to it outbound.
- **`components.schemas.WebhookHeaders`**: the three Standard Webhooks headers on every delivery. All three are required.
  - `webhook-id`: an `Id` shared by every subscription an event fans out to and by every retry of one delivery. Subscribers dedupe on it.
  - `webhook-timestamp`: Unix seconds when the attempt was signed.
  - `webhook-signature`: one or more space-separated `v1,<base64 HMAC-SHA256>` values.
- **Copied scalars**: `Id`, `CurrencyCode`, `DecimalAmount` and `NonNegativeDecimalAmount`. These are copies of the OpenAPI scalars, because an AsyncAPI document cannot `$ref` an OpenAPI file. Merged webhook fragments reference them from this section.

## Relationships
- **`src/modules/notes/asyncapi.webhooks.yaml`**: an example of a per-module webhook fragment, and the one the header comment says to copy. Each event's channel lives in the firing module's own fragment. The bundler merges those fragments into this section, and they bind to `subscriberEndpoint` and reference the schemas defined here, such as `Id`.
- The header comment also mentions these files, which are not graph neighbors:
  - `./asyncapi.internal.yaml` holds the backend-only `worker.webhook.deliver` queue.
  - `webhooks/module.ts` (`onRegistered`) republishes matching domain events, signed, to subscription URLs.
  - `transport/webhook-signing.ts` covers signing.
  - `scripts/contracts/asyncapi-bundles.ts` and `asyncapi-section-fragments.ts` do the bundling.

## Notes
- This file is a `shared` section, merged into both `asyncapi.yaml` and `asyncapi.public.yaml`. The header says `GET /webhooks/events` lists events from the same fragments the bundle merges, so the catalogue and the events that can fire cannot drift apart.
- To add a webhook, add a fragment in the owning module. Do not add a channel here.
- Each publishing module owns the mapping from domain event to public name in its own `module.ts`. The webhooks module does not import other modules' event constants.
- Every body is the Standard Webhooks envelope `{ type, timestamp, data }`. `id` is not repeated in the body, since it is carried in the `webhook-id` header. `timestamp` is stable across retries.
- `WebhookHeaders` is documentation only. Nothing in the repo generates types from a message's `headers`.
- The variable server still satisfies the `asyncapi-servers` and `asyncapi-channel-servers` Spectral rules, because the merged channels bind to it.
