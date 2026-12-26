---
source: shared/contracts/asyncapi.domain-events.yaml
source_sha256: abccfeff5cba4535499de42579494cf1d4dee59caeaba3b28497b8199738d65b
context_sha256: aaaadb8adfe63e8baefaf03cbbf92eaedaf1e9ddcf5455797fd1f9ac09138653
generated_at: 2026-12-24T23:37:01.406098+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.domain-events.yaml

## Purpose
AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it holds only `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml`, and the bundler merges those into this section. It is a backend-only section. It never reaches the public AsyncAPI document, so the paired frontend never sees it. Events meant as promises to API clients are webhook events, which live in `asyncapi.webhooks.yaml`.

## Key elements
- **Channel `domain.outbox.event_dead`**: its `address` is `outbox.event_dead` and its `x-transport` is `in-process`. It is emitted when an outbox row runs out of attempts and is parked as `dead`.
- **Operation `domainOutboxEventDead`**: `action: send`. The relay emits it once per row, after the row's last failed attempt.
- **Message `OutboxEventDeadDomainEvent`**: titled "Outbox row parked as dead". It references the payload schema.
- **Schema `OutboxEventDeadDomainEventPayload`**: an object with required string fields `eventId` (the dead row's id), `eventName` (the stored event's name) and `aggregateId` (what the event was about). It sets `additionalProperties: false`.

## Relationships
- **`shared/rules/outbox.yaml`**: the neighbor in the outbox domain. The event describes the outbox's own dead-row state. The file content does not show how `outbox.yaml` itself uses it.
- **`shared/contracts/asyncapi.root.yaml`** and **`shared/contracts/spectral.asyncapi.modules.yaml`**: neighbors in the same contracts directory. This file does not reference either one directly. The header only says a bundler merges module sections into this one, and presumably the root and the Spectral rules take part in that bundling and linting.

## Notes
- `x-transport` takes one of two values:
  - `outbox`: the event is stored as an outbox row and dispatched by the relay. Dispatch validates the stored payload against the schema before any handler runs.
  - `in-process`: a plain `emitDomainEvent` that is never stored, so nothing crosses a process.
- This event is deliberately `in-process`. An outbox row about the outbox could itself die and loop.
- The naming convention is:
  - channel: `domain.<event>`
  - `address`: the event's own name
  - message: `<Pascal>DomainEvent`
  - payload: `<Pascal>DomainEventPayload`
  - operation: `domain<Pascal>`
- No `servers` are declared.
- Payloads are meant to be tolerant readers: the generator drops an unknown field instead of refusing it. This lets a producer add a field during a rolling deploy without stranding rows already written. The schema also sets `additionalProperties: false`, so the tolerance comes from the generator, not from the schema.
