---
source: shared/contracts/asyncapi.domain-events.yaml
source_sha256: abccfeff5cba4535499de42579494cf1d4dee59caeaba3b28497b8199738d65b
context_sha256: 81722198eba769b64572ab6f366d15765d52b2404031e585c14787d2e470d762
generated_at: 2026-12-14T10:19:42.416781+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.domain-events.yaml

## Purpose
AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. All other domain events are declared by their emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler.

## Key elements
- **Channel `domain.outbox.event_dead`**: `address: outbox.event_dead`, `x-transport: in-process`. It is emitted when an outbox row runs out of attempts and is parked as `dead`. A subscriber may notify administrators.
- **Operation `domainOutboxEventDead`**: `action: send`. The relay emits it once per row, after the row's last failed attempt.
- **Message `OutboxEventDeadDomainEvent`**: title "Outbox row parked as dead".
- **Schema `OutboxEventDeadDomainEventPayload`**: an object with required `eventId` (the dead row's id), `eventName` (the stored event's name) and `aggregateId` (what the event was about). It sets `additionalProperties: false`.

## Relationships
- **`src/modules/account/asyncapi.domain-events.yaml`**: a per-module counterpart. Module-owned events are declared there and merged into this section by the bundler.
- **`shared/contracts/asyncapi.root.yaml`** and **`shared/contracts/spectral.asyncapi.modules.yaml`**: sibling contract files. This file does not reference them directly, so any further relationship is not visible here.
- **`shared/rules/outbox.yaml`**: the outbox rules file. This file does not reference it directly. The header comments cover how outbox events are dispatched.

## Notes
- **Backend-only**: this section never reaches the public bundle, so the paired frontend never receives it. Client-facing webhook events live in `asyncapi.webhooks.yaml`.
- **No `servers`**: `x-transport` says how an event travels.
  - `outbox` means the event is stored as an outbox row and dispatched by the relay. Dispatch validates the stored payload against the schema before any handler runs.
  - `in-process` means a plain `emitDomainEvent`, never stored.
- **Why `outbox.event_dead` is in-process**: an outbox row about the outbox could itself die and loop.
- **Naming convention**:
  - channel `domain.<event>`
  - `address` is the event's own name
  - message `<Pascal>DomainEvent`
  - payload `<Pascal>DomainEventPayload`
  - operation `domain<Pascal>`
- **Tolerant reader**: the header says a payload is a tolerant reader, so the generator drops an unknown field instead of refusing it. This keeps rows already written valid when a producer adds a field during a rolling deploy. The schema here still sets `additionalProperties: false`.
