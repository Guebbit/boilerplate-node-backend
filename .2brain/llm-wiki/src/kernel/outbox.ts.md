---
source: src/kernel/outbox.ts
source_sha256: d14d8787711184d42834c543c67da2d7d6b098db82dc58c0b9b21ccddd999397
context_sha256: 4b80b9246417bc483a806621ff462b1f1f157b1e218f2b3b3fa42c4ef1f5e67c
generated_at: 2026-12-24T23:49:09.026126+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/outbox.ts

## Purpose
Implements the transactional outbox. A domain event is written as a row in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus in `./events` has no durability, so this is the durable path for events that must not be lost. Delivery is at-least-once, with ordering per aggregate.

## Key elements
- `OUTBOX_EVENT_DEAD` (`'outbox.event_dead'`): channel name for the event emitted when a row dies. It is a plain in-process emit, not an outbox row, so a dying row can't loop.
- `OutboxStatus` / `OutboxEventDocument` / `OutboxEventModel`: row types. Status is `pending`, `published` or `dead`. Fields include `name`, `payload`, `aggregateId`, `attempts`, `nextAttemptAt`, `lockedUntil`, `leaseToken`, `lastError`, `publishedAt` and `createdAt`.
- `outboxEventModel`: the Mongoose model (collection `outboxevents`). It sets `minimize: false` so an empty `{}` payload survives a save. Indexes:
  - `{status, createdAt, _id}` for the relay read.
  - A TTL index on `publishedAt`, set from `NODE_OUTBOX_RETENTION_DAYS`.
- `outboxBackoffMs(failedAttempts)`: exponential backoff of 5s, 10s, 20s and so on, capped at `backoffCapMs`. It has no jitter. The base and cap come from `outboxRuleData` (`./outbox.generated`).
- `enqueueOutboxEvent(name, payload, aggregateId, session)`: inserts a row inside the caller's transaction. The `ClientSession` is required, so the row only becomes visible to the relay on commit and vanishes on abort.
- `RelayResult`: `{ published, retried, dead }` counts for one relay pass.
- Internal helpers:
  - `findHeads(limit)`: aggregation that picks each aggregate's oldest pending row, then filters for due and unlocked.
  - `claim(row)`: atomic `findOneAndUpdate` that sets a lease (`lockedUntil`, from `NODE_OUTBOX_LEASE_SECONDS`) and a fresh `leaseToken`.
  - `dispatch(row)`: validates the name and payload against `DOMAIN_EVENT_NAMES` / `DOMAIN_EVENT_SCHEMAS`, then calls `emitDomainEvent` with `{ eventId, aggregateId }`. It never rejects and returns a failure message or `undefined`.
- The rest of the file (the relay loop, publish/retry/dead handling and the metrics wiring) is not shown here. The imports of `setOutboxPendingReader`, `domainEventsWired` and the `outbox*Total` counters suggest the file touches them.

## Relationships
- `./events` (`src/kernel/events.ts`): `dispatch` calls `emitDomainEvent` to hand rows to in-process consumers. `domainEventsWired` is also imported from it.
- `@types`: supplies `DOMAIN_EVENT_NAMES`, `DOMAIN_EVENT_SCHEMAS`, `DomainEventMap` and `DomainEventName`.
- `src/kernel/config.ts`: `outboxConfig()` provides `NODE_OUTBOX_RETENTION_DAYS` and `NODE_OUTBOX_LEASE_SECONDS`.
- `src/infrastructure/observability/metrics-outbox.ts`: imports the published, retried and dead counters and `setOutboxPendingReader`.
- `src/infrastructure/persistence/serialize.ts`: `applySerialization` omits `leaseToken` from `toJSON`.
- `src/infrastructure/runtime/database.ts`: imports `withTransaction`. Its session is what callers pass to `enqueueOutboxEvent`.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used for the stale-lease warning.
- `src/domain-primitives/time.ts`: `DAY_SECONDS` converts the retention days into the TTL.
- `docs/understand/layers.md`: docs neighbor. The file header's `@see` tag points to a separate outbox usage doc.
- Other neighbors (`src/app/jobs.ts`, `src/app/process-boot.ts`, `scripts/ops/prepare-job.ts`, `scenarios/support/live-broker.ts`, and the account services `erasure-ledger.ts`, `export-job.ts` and `password.ts`) are graph neighbors. The visible part of this file doesn't show how they interact with it. The header says a `sweep:outbox` scheduled job runs the backstop relay.

## Notes
- **Delivery:** it is at-least-once. The relay marks a row published only after every consumer returns, so a crash in between re-dispatches it. Consumers where a duplicate does harm should dedupe on `meta.eventId`, which is the row's `_id` as a string.
- **Ordering:** an aggregate's oldest unpublished row blocks its later rows. `findHeads` picks the head before applying the due filter, so a head in backoff or held by another relay keeps its aggregate waiting. Dead rows never block their aggregate.
- **Leases:** every result write must carry the claim's `leaseToken`. A relay whose lease lapsed finds the token changed, writes nothing and counts nothing, and a warning is logged. `claim` repeats the due and lease predicates because the row may have changed since the read. The lease must outlast one dispatch, or a slow dispatch gets duplicated.
- **Validation failures:** an unknown event name or a payload that fails its schema is retried, not marked dead at once, because a rolling deploy may land the retry on a newer build that knows it. Unknown payload fields are dropped, not refused.
- **TTL index:** changing `NODE_OUTBOX_RETENTION_DAYS` and restarting fails the boot until `npm run db:sync` rebuilds the index. Dead rows have no `publishedAt`, so they are never TTL-cleaned.
- **Mongoose:** `create` only accepts `{ session }` in its array form, which is why `enqueueOutboxEvent` passes an array.
