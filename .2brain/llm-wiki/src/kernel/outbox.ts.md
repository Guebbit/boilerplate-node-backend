---
source: src/kernel/outbox.ts
source_sha256: d14d8787711184d42834c543c67da2d7d6b098db82dc58c0b9b21ccddd999397
context_sha256: 1756f1929c3886c8a7c248d318d8c1a14e20001a08b74f3127c08633d83064a9
generated_at: 2026-12-14T11:04:34.622493+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/outbox.ts

## Purpose
Implements the transactional outbox. A domain event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability, so this is the durable path for events that must not be lost.

Guarantees, as documented in the file header:
- **Delivery:** at-least-once. A row is marked published only after every consumer returned. Consumers where a duplicate does harm should dedupe on `meta.eventId`.
- **Ordering:** per aggregate. An aggregate's oldest unpublished row blocks its later ones.
- **Failure:** retried with exponential backoff, then parked as `dead`. A dead row never blocks its aggregate.
- **Relayers:** the writer nudges one right after commit, and `sweep:outbox` runs one on a schedule. Both are safe together because rows are claimed by a lease.

## Key elements
- `OUTBOX_EVENT_DEAD` (`'outbox.event_dead'`): the channel name for the dead-row event. It is a plain in-process emit, not an outbox row, so the outbox cannot loop on itself.
- `OutboxStatus`: `'pending' | 'published' | 'dead'`. `dead` is terminal and needs an operator.
- `OutboxEventDocument` / `OutboxEventModel`: the row type. Fields: `name`, `payload`, `aggregateId`, `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `leaseToken`, `lastError`, `publishedAt`, `createdAt`.
- `outboxEventModel`: the Mongoose model `OutboxEvent` (collection `outboxevents`). Its indexes are:
  - `{status, createdAt, _id}` for the relay's read.
  - A TTL index on `publishedAt`, set from `NODE_OUTBOX_RETENTION_DAYS`.
- `outboxBackoffMs(failedAttempts)`: 5s, 10s, 20s and so on, capped at `backoffCapMs`. The base and cap come from `outboxRuleData`, which is imported from a generated module. There is no jitter.
- `enqueueOutboxEvent(name, payload, aggregateId, session)`: creates a pending row inside the caller's transaction. The session is required.
- `RelayResult`: `{ published, retried, dead }` counts for one relay pass.
- Internal helpers:
  - `findHeads(limit)`: uses an aggregation to find each aggregate's oldest pending row, then keeps only those that are due and unclaimed.
  - `claim(row)`: an atomic `findOneAndUpdate` that sets `lockedUntil` and a fresh `leaseToken`. It returns `null` if a peer holds the row.
  - `isDomainEventName`: checks that a stored name is declared in the contract.
  - `dispatch(row)`: never rejects. It validates the name and payload against `DOMAIN_EVENT_SCHEMAS`, then calls `emitDomainEvent` with `{ eventId, aggregateId }`. It returns `undefined` on success, or an error string.

The visible part of the file imports `setOutboxPendingReader`, the metric counters (published, retried, dead), `domainEventsWired` and `withTransaction`. The relay and sweep code that would use them is not in the portion shown here.

## Relationships
- `./events`: `dispatch` calls `emitDomainEvent` to hand rows to the in-process bus. `domainEventsWired` is also imported from there.
- `@infrastructure/observability/metrics-outbox`: supplies the published, retried and dead counters and `setOutboxPendingReader`.
- `@infrastructure/persistence/serialize`: `applySerialization` omits `leaseToken` from `toJSON`.
- `@infrastructure/runtime/database`: `withTransaction` is imported. Its session is what `enqueueOutboxEvent` expects.
- `@kernel/config`: `outboxConfig()` provides `NODE_OUTBOX_RETENTION_DAYS` and `NODE_OUTBOX_LEASE_SECONDS`.
- `@domain-primitives/time`: `DAY_SECONDS` is used to compute the TTL.
- `@infrastructure/adapters/logger`: imported for logging, such as the stale-lease warning.
- `@types`: supplies `DOMAIN_EVENT_NAMES`, `DOMAIN_EVENT_SCHEMAS`, `DomainEventMap` and `DomainEventName`.

The other listed neighbors are not shown in the visible content (`src/app/jobs.ts`, `src/app/process-boot.ts`, `scripts/ops/prepare-job.ts`, `scenarios/support/live-broker.ts` and the account services). Their exact use of this file can't be confirmed from it.

## Notes
- **Lease tokens:** each claim carries its own `leaseToken`. A relay whose lease lapsed mid-dispatch finds the token changed. It writes nothing, counts nothing, and logs a warning.
- **Head selection order:** `findHeads` picks each aggregate's head before applying the due and unclaimed filter. A head waiting out its backoff or held by a peer must keep later rows waiting. Skipping it would reorder events.
- **Claim filter:** `claim` repeats the due-and-unclaimed predicates because the row may have changed since `findHeads` read it.
- **Lease length:** it must outlast one dispatch, or a slow dispatch gets duplicated.
- **Retry versus dead:** an unknown event name or a payload that fails its schema is retried, not marked dead at once. During a rolling deploy, a newer build may know the event. Unknown payload fields are dropped, not refused.
- **`minimize: false`:** this keeps an empty `{}` payload, which is a valid fact.
- **TTL index changes:** changing `NODE_OUTBOX_RETENTION_DAYS` and restarting fails boot until `npm run db:sync` rebuilds the index.
- **Cleanup:** dead rows have no `publishedAt`, so TTL never removes them.
- **Docs:** see `docs/understand/outbox.md#using-it`.
