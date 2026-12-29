---
source: src/modules/webhooks/asyncapi.internal.yaml
source_sha256: ae103f36cac5f1a59e6c59d6320b4202c79026ccfcf6083da3bd6d55af98a89c
context_sha256: 10951dca8d967bee388db2b9735873b20366de7bcb5036591daae2cd916cb9d5
generated_at: 2026-12-29T06:38:03.535853+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/asyncapi.internal.yaml

## Purpose
Declares the `webhooks` module's private AsyncAPI fragment: the `worker.webhook.deliver` RabbitMQ queue used to hand outbound webhook deliveries from the module's subscriber to the webhook worker. It is kept separate from the module's public event catalogue in `./asyncapi.yaml`.

## Key elements
- **Channel `worker.webhook.deliver`**: bound to the `rabbitmqLocal` server (`#/servers/rabbitmqLocal`). It carries `WebhookDeliverJobMessage`.
- **Operation `workerWebhookDeliverPublish`** (`action: receive`): the subscriber enqueues one message per matching subscription. One event fanned out to N subscriptions becomes N messages, so a slow or dead endpoint delays only its own delivery.
- **Operation `workerWebhookDeliverConsume`** (`action: send`): the webhook worker does the following:
  - signs the payload in Standard Webhooks format;
  - resolves and validates the target through the SSRF guard;
  - POSTs with a hard timeout;
  - records the outcome on the delivery row.
  A failure sets `nextAttemptAt` for the retry sweep. It does not requeue.
- **Message `WebhookDeliverJobMessage`**: titled "Webhook delivery job".
- **Schema `WebhookDeliverJobPayload`**: an object with a single required `deliveryId` string and `additionalProperties: false`. `deliveryId` is the key of the `webhookdeliveries` row. The row is created `pending` before publish, so it is the source of truth for `subscriptionId`, `eventId`, `eventType`, the payload and `attempt`. This is the Claim Check pattern.

## Relationships
- `src/modules/webhooks/openapi.yaml` is the module's HTTP contract. The payload description refers to `GET /webhooks/deliveries`, which lists the delivery rows this queue's jobs update.
- The header comments name other files this one depends on:
  - `asyncapi.yaml` is the only bundle it merges into.
  - `shared/contracts/asyncapi.workers.yaml` declares `rabbitmqLocal`.
  - `scripts/contracts/asyncapi-bundles.ts` does the merging.
  - `docs/reference/ops.md#scheduled-jobs` documents the retry sweep.

## Notes
- This is a **fragment**, not a standalone document. It has no `asyncapi`, `info` or `servers` of its own, and it is left out of the `lint:asyncapi:modules` glob. It is validated only in the bundled output via `npm run lint:asyncapi`.
- It must not redeclare `rabbitmqLocal`. `mergeInto` in `asyncapi-bundles.ts` refuses duplicate keys on purpose, so a second declaration would collide.
- It is a `backend`-only section (`SHARED_SECTIONS`). It is merged into `asyncapi.yaml` and never into `asyncapi.public.yaml`, so the paired frontend never sees it. Other `worker.*` queues follow the same rule.
- The operation `action` values read from the application's side. The subscriber "receives" the publish operation and the worker "sends" the consume operation, which looks inverted at first glance.
