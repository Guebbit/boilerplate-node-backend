---
source: src/kernel/outbox.ts
source_sha256: d14d8787711184d42834c543c67da2d7d6b098db82dc58c0b9b21ccddd999397
context_sha256: 23ce2462946e18d0c26b3dc59459df70dd4d0fc87ee06940efc8fd4d3d3d062c
generated_at: 2026-12-14T08:09:12.453786+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/outbox.ts

## Purpose
The transactional outbox. A domain event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability. This is the durable path for events that must not be lost.

Delivery is at-least-once and ordering is per aggregate. A consumer that cannot tolerate duplicates must dedupe on `meta.eventId`. Failed rows are retried with exponential backoff, then parked as `dead`.

## Key elements
- `OUTBOX_EVENT_DEAD` (`'outbox.event_dead'`): the name of the event emitted when a row dies. It is a plain in-process emit, not an outbox row, so a dead row about the outbox cannot loop.
- `OutboxStatus`: `'pending' | 'published' | 'dead'`. `dead` is terminal and needs an operator.
- `OutboxEventDocument` / `OutboxEventModel`: the row type and model type. Fields: `name`, `payload`, `aggregateId`, `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `leaseToken`, `lastError`, `publishedAt`, `createdAt`.
- `outboxEventModel`: the Mongoose model, backed by the `outboxevents` collection.
  - `minimize: false`, so an empty-object payload is preserved.
  - `leaseToken` is omitted from `toJSON` via `applySerialization`.
  - Index `{status, createdAt, _id}` serves the relay's read.
  - A TTL index on `publishedAt` removes published rows after `NODE_OUTBOX_RETENTION_DAYS`.
- `outboxBackoffMs(failedAttempts)`: `min(backoffCapMs, backoffBaseMs * 2^(n-1))`, with no jitter. The base and cap come from a rule-data import. Its doc comment gives 5s, 10s, 20s.
- `enqueueOutboxEvent(name, payload, aggregateId, session)`: inserts a pending row inside the caller's transaction. The session is required. The payload type is checked against `DomainEventMap`.
- `RelayResult`: `{ published, retried, dead }` counts for one relay pass.
- Internal helpers:
  - `findHeads(limit)` aggregates each aggregate's oldest pending row, then applies the due and unclaimed filter.
  - `claim(row)` takes the lease atomically through `findOneAndUpdate`, using a fresh `randomUUID` token and `NODE_OUTBOX_LEASE_SECONDS`.
  - `dispatch(row)` validates the name and payload against `DOMAIN_EVENT_NAMES` / `DOMAIN_EVENT_SCHEMAS`, then calls `emitDomainEvent` with `{ eventId, aggregateId }`. It never rejects. It returns `undefined` on success or an error string on failure.
- The relay loop, publish and dead-marking logic, and any `setOutboxPendingReader` wiring are beyond the part of the file shown here.

## Relationships
- `src/kernel/events.ts` supplies `emitDomainEvent` and `domainEventsWired`. `dispatch` hands each row to the bus through `emitDomainEvent`.
- `src/types/index.ts` supplies `DOMAIN_EVENT_NAMES`, `DOMAIN_EVENT_SCHEMAS`, `DomainEventMap` and `DomainEventName`, which validate stored rows.
- `src/kernel/config.ts` supplies `outboxConfig()`: retention days and lease seconds.
- `src/infrastructure/observability/metrics-outbox.ts` supplies the published, retried and dead counters and `setOutboxPendingReader`.
- `src/infrastructure/adapters/logger.ts` supplies the logger, used for the stale-lease warning.
- `src/infrastructure/persistence/serialize.ts` supplies `applySerialization`.
- `src/infrastructure/runtime/database.ts` supplies `withTransaction`.
- `src/domain-primitives/time.ts` supplies `DAY_SECONDS`, used for the TTL.
- The other neighbors (`src/modules/notes/services/transition.ts`, `src/app/jobs.ts`, `src/app/process-boot.ts`, `scripts/ops/prepare-job.ts`, the tests and `scenarios/support/live-broker.ts`) are connected through the dependency graph. The visible portion does not show how they use this file.

## Notes
- **Leases:** each claim carries its own `leaseToken`. A relay whose lease lapsed finds the token changed, writes nothing and counts nothing, and logs a warning. The lease must outlast one dispatch, or a slow dispatch gets duplicated.
- **Two relayers:** the writer nudges one right after commit (fast path). `sweep:outbox` runs one on schedule (backstop). Both are safe together.
- **Ordering:** `findHeads` picks each aggregate's head before the due filter. A head in backoff or held by another relay therefore blocks that aggregate's later rows. A dead row does not block its aggregate.
- **Claim filter:** `claim` repeats the due and lease predicates from `findHeads`, because the row may have changed between the read and the write.
- **Unknown names and shapes:** these are retried, not killed at once, because a rolling deploy may land the retry on a newer build that knows them. Unknown payload fields are dropped.
- **TTL index:** changing `NODE_OUTBOX_RETENTION_DAYS` and restarting fails the boot until `npm run db:sync` rebuilds the index. Dead rows have no `publishedAt`, so they are never cleaned up automatically.
- **Duplicates:** a crash after consumers return but before the row is marked published re-dispatches it. A mail may repeat. Stock, money and webhook consumers must dedupe.
