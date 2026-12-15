---
source: src/modules/webhooks/asyncapi.internal.yaml
source_sha256: ae103f36cac5f1a59e6c59d6320b4202c79026ccfcf6083da3bd6d55af98a89c
context_sha256: 6b4d39d5b56837c901deb29c57d6116bf248a2642f8b83e31a7902bb3fe47d23
generated_at: 2026-12-14T12:33:21.128987+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/asyncapi.internal.yaml

## Purpose
Declares the `webhooks` module's private AsyncAPI queue, `worker.webhook.deliver`, which carries outbound webhook delivery jobs from the module's subscriber to the webhook worker. It is kept separate from the module's public event catalogue so the frontend never sees it.

## Key elements
- **Channel `worker.webhook.deliver`**: binds to `#/servers/rabbitmqLocal` and carries `WebhookDeliverJobMessage`.
- **Operation `workerWebhookDeliverPublish`** (`action: receive`): enqueues one delivery attempt for one subscription. One event matching N subscriptions produces N messages, so a slow or dead endpoint delays only its own deliveries.
- **Operation `workerWebhookDeliverConsume`** (`action: send`): the worker signs the payload (Standard Webhooks format), resolves and validates the target through the SSRF guard, POSTs with a hard timeout, and records the outcome on the delivery row. A failure sets `nextAttemptAt` for the retry sweep instead of requeueing (see `docs/reference/ops.md#scheduled-jobs`).
- **Message `WebhookDeliverJobMessage`**: titled "Webhook delivery job"; its payload is `WebhookDeliverJobPayload`.
- **Schema `WebhookDeliverJobPayload`**: an object with a single required `deliveryId` (string) and `additionalProperties: false`. `deliveryId` is the key of the `webhookdeliveries` row. The row is created `pending` before publish, so `GET /webhooks/deliveries` shows it immediately. This is the Claim Check pattern: the row holds everything else an attempt needs, so the message carries only the key.

## Relationships
- **`module.yaml`**: no interaction is visible in this file's content, so the link comes from the dependency graph only.
- **`openapi.yaml`**: no interaction is visible in this file's content. The file mentions `GET /webhooks/deliveries` only in a description, without referencing the OpenAPI document.

## Notes
- This is a **fragment**, not a complete AsyncAPI document. It has no `asyncapi`, `info` or `servers` blocks, so it is deliberately excluded from the `lint:asyncapi:modules` glob. It is validated only as part of the bundled output (`npm run lint:asyncapi`).
- It is a `backend`-only section, merged only into the private bundle and never the public one. It relies on `rabbitmqLocal` being declared elsewhere in the bundled output.
- Do not declare `rabbitmqLocal` here. The bundling step rejects duplicate keys, so a second declaration would collide when the sections merge.
- The operation actions are named from the broker's point of view. `Publish` uses `receive` and `Consume` uses `send`.
- A lost message still leaves a queryable `pending` delivery row. Replays cannot carry stale data, and event payloads are not stored twice in the broker.
