---
source: shared/contracts/asyncapi.domain-events.yaml
source_sha256: abccfeff5cba4535499de42579494cf1d4dee59caeaba3b28497b8199738d65b
context_sha256: 9dbbdcdcf0f631c9af44f9bc3f7a2817b57a49bae0184aa1c3cab06eb28758ed
generated_at: 2026-12-14T07:29:58.760630+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.domain-events.yaml

## Purpose
AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler. It is a backend-only section: it never reaches the public contract, so the paired frontend never sees it.

## Key elements
- **Channel `domain.outbox.event_dead`** (address `outbox.event_dead`): an outbox row ran out of attempts and was parked as `dead`. Marked `x-transport: in-process`, so it is a plain emit and not stored as an outbox row. A row about the outbox could itself die and loop.
- **Operation `domainOutboxEventDead`** (`action: send`): emitted by the relay once per row, after its last failed attempt.
- **Message `OutboxEventDeadDomainEvent`**: wraps the payload schema.
- **Schema `OutboxEventDeadDomainEventPayload`**: an object with required string fields `eventId` (the dead row's id), `eventName` (the stored event's name) and `aggregateId` (what the event was about). `additionalProperties: false`.

## Relationships
- `shared/contracts/asyncapi.root.yaml` and `shared/contracts/spectral.asyncapi.modules.yaml` are sibling contract files. The header says the bundler merges per-module events into this section. This file does not itself reference either of them.
- `shared/cases/outbox-backoff.cases.yaml` is a related outbox case file. This file does not reference it, and its content is not visible here.

## Notes
- **Naming convention:** channel `domain.<event>`, `address` is the event's own name, message `<Pascal>DomainEvent`, payload `<Pascal>DomainEventPayload`, operation `domain<Pascal>`.
- **`x-transport`** says how an event travels:
  - `outbox`: stored as an outbox row and dispatched by the relay in `src/kernel/outbox.ts`. Dispatch validates the stored payload against the schema before any handler runs.
  - `in-process`: a plain `emitDomainEvent`, never stored, and nothing crosses a process.
- No `servers` are declared, so there is no binding.
- Payloads are described as tolerant readers: the generator drops unknown fields instead of refusing them, so a producer that adds a field during a rolling deploy does not strand rows already written. The schema still sets `additionalProperties: false`.
- Webhook events are a promise to API clients and live in `asyncapi.webhooks.yaml`. Domain events are not.
