---
source: src/modules/webhooks/events.ts
source_sha256: 4ab5295e52883c225fa09211e24ba5ffd790992d862b68240c2ef6f7c88929bd
context_sha256: e94b776e294151ca820ccdcccc821c604978e4f6e398a08481d7932b6c1e4d13
generated_at: 2026-12-14T12:36:32.930850+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/events.ts

## Purpose
Declares the domain events that the webhooks module emits. The events are described in `./asyncapi.domain-events.yaml`. They are internal facts for sibling modules to consume. They are never deliveries to a webhook subscriber.

## Key elements
- `WEBHOOK_SUBSCRIPTION_AUTO_DISABLED`: a string constant with the value `'webhook.subscription_auto_disabled'`. It corresponds to the channel of the same name in `asyncapi.domain-events.yaml`. It uses `satisfies DomainEventName`, so the compiler checks that the name is a valid kernel event name.

## Relationships
- `src/kernel/events.ts`: this is the source of the `DomainEventName` type. The constant is type-checked against it.
- `src/modules/webhooks/index.ts`, `src/modules/webhooks/services/attempt.ts` and `src/modules/webhooks/tests/integration/delivery.test.ts` are graph neighbors. The file content doesn't show how they use this constant.

## Notes
- The `satisfies` operator checks the name against `DomainEventName` without widening the constant's literal type.
- The event name is declared in two places, here and in the AsyncAPI YAML. Keep them in sync when adding or renaming events.
