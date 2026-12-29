---
source: src/kernel/outbox.ts
source_sha256: 2d44265f68630608f739d04641e6d85b33bc82ae7ed87b02bdc3c0886c3e32a7
context_sha256: 5a70d000b45de9ba3eb3391842392d888bd6e131d58c16afa6afd19d552cb483
generated_at: 2026-12-29T06:14:15.252011+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/outbox.ts

## Purpose
Implements the transactional outbox. A domain event is written as a Mongo row in the same transaction as the state change it announces. A relay publishes it afterwards. The in-process bus in `./events` has no durability, so this is the durable path for events that must not be lost.

Guarantees, as documented in the file header:
- **Delivery:** at-least-once. A row is marked published only after every consumer returned. Consumers where a duplicate does harm should dedupe on `meta.eventId`.
- **Ordering:** per aggregate. An aggregate's oldest unpublished row blocks its later rows.
- **Failure:** retried with exponential backoff, then parked as `dead`. A dead row never blocks its aggregate.
- **Relayers:** the writer nudges one after commit, and `sweep:outbox` runs one on a schedule as the backstop. Both can run together safely.

## Key elements
- `OUTBOX_EVENT_DEAD` (`'outbox.event_dead'`): channel name for the dead-row notification. It is emitted as a plain in-process event, not an outbox row, so a row about the outbox cannot itself die and loop.
- `OutboxStatus` / `OutboxEventDocument` / `OutboxEventModel`: row types. Statuses are `pending`, `published` and `dead`. Fields include `name`, `payload`, `aggregateId`, `attempts`, `nextAttemptAt`, `lockedUntil`, `leaseToken`, `lastError`, `publishedAt` and `createdAt`.
- `outboxEventModel`: the Mongoose model, with collection `outboxevents`.
  - It uses `minimize: false` so an empty `{}` payload is kept.
  - It has only `createdAt` timestamps.
  - `leaseToken` is omitted from `toJSON` via `applySerialization`.
  - One index serves the relay read: `{status, createdAt, _id}`.
  - A TTL index on `publishedAt` expires published rows after `NODE_OUTBOX_RETENTION_DAYS`. Dead rows have no `publishedAt`, so they stay.
- `outboxBackoffMs(failedAttempts)`: returns `min(backoffCapMs, backoffBaseMs * 2^(n-1))`, using values from `outbox.generated`. It has no jitter. The doc comment gives 5s, 10s, 20s as the sequence.
- `enqueueOutboxEvent(name, payload, aggregateId, session)`: inserts a pending row inside the caller's transaction. The `ClientSession` is required. The row has `nextAttemptAt` set to now.
- `RelayResult`: `{published, retried, dead}` counts for one relay pass.
- `findHeads(limit)` (internal): an aggregation that picks each aggregate's oldest pending row, then filters for rows that are due and unclaimed. The head is chosen before the due filter, so a backing-off or leased head still holds back its aggregate's later rows.
- `claim(row)` (internal): one atomic `findOneAndUpdate` that sets a lease (`NODE_OUTBOX_LEASE_SECONDS`) and a fresh `randomUUID` `leaseToken`. It repeats the due and lease predicates and returns `{token, attempts}`, or `null` if a peer won.
- `dispatch(row)` (internal): never rejects. It checks the event name against `DOMAIN_EVENT_NAMES`, then validates the payload with `DOMAIN_EVENT_SCHEMAS[name].safeParse`. It then calls `emitDomainEvent` with `{eventId: String(row._id), aggregateId}`. It resolves `undefined` on success, or an error string otherwise.

The rest of the file is not shown here. That includes the relay loop, the result writes and the exports for the relay and sweep.

## Relationships
- `./events`: `dispatch` calls `emitDomainEvent` to hand rows to in-process consumers. The file also imports `domainEventsWired` from there.
- `@types`: provides `DOMAIN_EVENT_NAMES`, `DOMAIN_EVENT_SCHEMAS`, `DomainEventMap` and `DomainEventName`, used for validating stored events.
- `@kernel/config`: `outboxConfig()` supplies `NODE_OUTBOX_RETENTION_DAYS` and `NODE_OUTBOX_LEASE_SECONDS`.
- `./outbox.generated`: supplies `outboxRuleData`, including the backoff base and cap.
- `@infrastructure/observability/metrics-outbox`: supplies the published, retried and dead counters, plus `setOutboxPendingReader`.
- `@infrastructure/persistence/serialize`: `applySerialization` hides `leaseToken` from serialized rows.
- `@infrastructure/runtime/database`: imports `withTransaction`. Per the docs, its session is the one passed to `enqueueOutboxEvent`.
- `@domain-primitives/time`: `DAY_SECONDS` is used for the TTL calculation.
- `@infrastructure/adapters/logger`: logger, used for the stale-lease warning described in the header.
- `src/modules/account/services/*` (`email-change-undo`, `erasure-ledger`, `export-job`, `password`, `profile`) and `src/app/jobs.ts`, `src/app/process-boot.ts`, `scripts/ops/prepare-job.ts` are listed as graph neighbors. The visible part of the file doesn't show how they interact with it.

## Notes
- The session argument to `enqueueOutboxEvent` is deliberately mandatory. A row written outside the transaction defeats the purpose of the outbox.
- A relay whose lease lapsed mid-dispatch finds the `leaseToken` changed. It writes and counts nothing, and logs a warning.
- Unknown event names or payloads that fail their schema are retried and then go dead, not killed immediately. A rolling deploy may land the retry on a newer build that knows the event.
- Unknown payload fields are dropped, since the schemas are tolerant readers.
- Changing `NODE_OUTBOX_RETENTION_DAYS` and restarting fails boot until `npm run db:sync` rebuilds the TTL index.
- The lease must outlast one dispatch. Otherwise a slow dispatch gets duplicated.
- See `docs/understand/outbox.md#using-it` for usage.
