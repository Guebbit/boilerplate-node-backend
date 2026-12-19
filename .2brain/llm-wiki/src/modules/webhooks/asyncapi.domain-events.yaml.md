---
source: src/modules/webhooks/asyncapi.domain-events.yaml
source_sha256: 9c9952fdc5e189a35526410a938b6c3dd0bbf6aa83dac0bffbacc7ea9eafd908
context_sha256: 10951dca8d967bee388db2b9735873b20366de7bcb5036591daae2cd916cb9d5
generated_at: 2026-12-19T06:25:32.629146+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) that declares the domain events the webhooks module emits. Per its header comment, it is merged into the `domain-events` section of the shared contracts' `asyncapi.domain-events.yaml` and is backend-only. Today it describes one event: a webhook subscription being auto-disabled after repeated delivery failures.

## Key elements
- **Channel `domain.webhook.subscription_auto_disabled`**: address `webhook.subscription_auto_disabled`, transport `x-transport: in-process`. It carries the `WebhookSubscriptionAutoDisabledDomainEvent` message. Its description says a subscriber may turn the event into a notice for the staff who manage webhooks.
- **Operation `domainWebhookSubscriptionAutoDisabled`**: `action: send` on that channel. The event is emitted once, by the call in `src/modules/webhooks/services/attempt.ts` that actually disabled the subscription.
- **Message `WebhookSubscriptionAutoDisabledDomainEvent`**: titled "Webhook subscription auto disabled". Its payload is the schema below.
- **Schema `WebhookSubscriptionAutoDisabledDomainEventPayload`**: an object with required string fields `tenantId`, `subscriptionId` and `disabledAt`. `disabledAt` is the ISO instant of the disable. `additionalProperties` is `false`.

## Relationships
- `src/modules/webhooks/openapi.yaml` is the module's other contract file and sits next to this one. This file covers the events the module emits. Nothing in this file references the OpenAPI file directly.

## Notes
- Since this is a fragment, the `$ref`s only resolve once it is merged into the combined document.
- The operation's message `$ref` is a double-quoted string folded with a `\` line continuation, which splits `WebhookSubscriptionAutoDisabledDomainEvent` across two lines. Keep the folding intact when editing, so the name still resolves to the message under the channel.
- `disabledAt` is an ISO instant on purpose. A later re-enable followed by another disable counts as a new situation, so it produces a new event.
- Emission is once per disable, by the call that actually performed it.
