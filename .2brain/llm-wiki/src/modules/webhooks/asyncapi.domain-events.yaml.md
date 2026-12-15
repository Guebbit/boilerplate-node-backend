---
source: src/modules/webhooks/asyncapi.domain-events.yaml
generated_at: 2026-12-14T12:33:06.148213+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) that declares the domain events the webhooks module emits. Per its header comment, it is merged into the `domain-events` section of the shared contracts' domain-events AsyncAPI file and is backend-only.

## Key elements
- **Channel `domain.webhook.subscription_auto_disabled`**: address `webhook.subscription_auto_disabled`, transport `x-transport: in-process`. It fires when repeated delivery failures switch a subscription off (the `services/attempt.ts` file in this module). It is emitted once, by the call that actually disabled the subscription. A subscriber may turn it into a notice for the staff who manage webhooks.
- **Operation `domainWebhookSubscriptionAutoDisabled`**: `action: send` on that channel, referencing the channel's message.
- **Message `WebhookSubscriptionAutoDisabledDomainEvent`** (title "Webhook subscription auto disabled"): its payload is `WebhookSubscriptionAutoDisabledDomainEventPayload`.
- **Schema `WebhookSubscriptionAutoDisabledDomainEventPayload`**: an object with these required string fields, and no additional properties.
  - `tenantId`
  - `subscriptionId`
  - `disabledAt`: the ISO instant the subscription was disabled. A later re-enable and disable counts as a new situation.

## Relationships
- `src/modules/webhooks/openapi.yaml` is the module's HTTP API contract and sits next to this file. This file covers the events the module emits, and nothing in the content here references the OpenAPI file directly.

## Notes
- The file is a fragment. It has no `asyncapi` version or `info` block, so it is not valid on its own.
- The operation's message `$ref` is a long JSON-pointer string folded across two lines with a `\` continuation inside a double-quoted scalar. Keep the message name intact if you edit it.
- The transport is in-process, so this is an internal event and not a delivery to external webhook endpoints.
