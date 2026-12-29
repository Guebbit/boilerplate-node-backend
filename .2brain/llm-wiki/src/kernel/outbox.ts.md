---
source: src/kernel/outbox.ts
source_sha256: 2d44265f68630608f739d04641e6d85b33bc82ae7ed87b02bdc3c0886c3e32a7
context_sha256: 1b0fabde46f3cf1f8beb9c5c8fc4be13671a81f9b062c8cee22609bd39428661
generated_at: 2026-12-29T05:25:01.652654+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/outbox.ts

## Purpose
Implements the transactional outbox. A domain event is written as a Mongo row in the same transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability, so this is the durable path for events that must not be lost.

Guarantees, as stated in the file header:
- **Delivery:** at-least-once. A row is marked published only after every consumer returned. Consumers where a duplicate does harm should dedupe on `meta.eventId`.
- **Ordering:** per aggregate. The oldest unpublished row blocks that aggregate's later rows.
- **Failure:** retried with exponential backoff, then parked as `dead`. A dead row never blocks its aggregate.
- **Relayers:** one is nudged right after commit (fast path), and `sweep:outbox` runs one on a schedule (backstop). Both can run together, because each claim carries its own lease token.

## Key elements
- `OUTBOX_EVENT_DEAD` (`'outbox.event_dead'`): channel name for the dead-row notification. It is a plain in-process emit, not an outbox row, so a dying row can't create a loop.
- `OutboxStatus`: `'pending' | 'published' | 'dead'`. `dead` is terminal and needs an operator.
- `OutboxEventDocument` / `OutboxEventModel`: the row type. Fields are `name`, `payload`, `aggregateId`, `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `leaseToken`, `lastError`, `publishedAt` and `createdAt`.
- `outboxEventModel`: the Mongoose model `OutboxEvent` (collection `outboxevents`).
  - It has `createdAt` only, with no `updatedAt`.
  - `minimize: false` keeps empty `{}` payloads.
  - `leaseToken` is omitted from `toJSON` via `applySerialization`.
  - Index `{status, createdAt, _id}` serves the relay's read.
  - A TTL index on `publishedAt` expires published rows after `NODE_OUTBOX_RETENTION_DAYS`.
- `outboxBackoffMs(failedAttempts)`: `min(backoffCapMs, backoffBaseMs * 2^(n-1))`, with no jitter. The constants come from `outbox.generated.ts`, and the docs give 5s, 10s, 20s and so on.
- `enqueueOutboxEvent(name, payload, aggregateId, session)`: inserts a row with `nextAttemptAt = now`. The session is required, so the row becomes visible to the relay only if the caller's transaction commits.
- `RelayResult`: `{ published, retried, dead }` counts for one relay pass.
- Internal helpers:
  - `findHeads(limit)`: aggregation that picks each aggregate's oldest pending row before applying the due and unlocked filter. A head in backoff or held by another relay therefore keeps its aggregate's later rows waiting.
  - `claim(row)`: atomic `findOneAndUpdate` that re-checks the due and lease predicates, sets `lockedUntil` (lease length `NODE_OUTBOX_LEASE_SECONDS`) and a fresh `leaseToken` (UUID), and returns `{token, attempts}`, or `null` if a peer won.
  - `dispatch(row)`: never rejects. It validates the name and payload against `DOMAIN_EVENT_SCHEMAS`, then calls `emitDomainEvent` with `meta { eventId: row._id, aggregateId }`. It returns `undefined` on success, or an error string for an unknown name, a schema failure, a consumer failure or a rejection.

The rest of the file (the relay loop that records results, publishes and kills rows, and sets up the pending-count reader) is not covered here.

## Relationships
- `./events`: `emitDomainEvent` delivers rows to consumers, and `domainEventsWired` is also imported. This is the in-process bus the outbox sits behind.
- `@types` (`src/types/index.ts`): provides `DOMAIN_EVENT_NAMES`, `DOMAIN_EVENT_SCHEMAS`, `DomainEventMap` and `DomainEventName`, which validate stored payloads.
- `@kernel/config`: `outboxConfig()` supplies `NODE_OUTBOX_RETENTION_DAYS` and `NODE_OUTBOX_LEASE_SECONDS`.
- `./outbox.generated`: `outboxRuleData` supplies the backoff base and cap.
- `@infrastructure/observability/metrics-outbox`: the published, retried and dead counters, plus `setOutboxPendingReader`.
- `@infrastructure/persistence/serialize`: `applySerialization` strips `leaseToken` from `toJSON`.
- `@infrastructure/runtime/database`: `withTransaction` supplies the session that `enqueueOutboxEvent` requires.
- `@infrastructure/adapters/logger`: logs, including the warning when a stale lease finds its token changed.
- `@domain-primitives/time`: `DAY_SECONDS` converts retention days into the TTL.
- Neighbors such as `src/modules/notes/services/transition.ts`, `src/app/jobs.ts`, `src/app/process-boot.ts` and `scripts/ops/prepare-job.ts`, plus the outbox tests under `tests/`, are in the dependency graph. The visible part of this file doesn't show how they use it.

## Notes
- The retention TTL is computed once at module load. Changing `NODE_OUTBOX_RETENTION_DAYS` and restarting fails the boot until `npm run db:sync` rebuilds the index.
- Unknown event names and payloads that fail their schema are retried, not killed at once. During a rolling deploy, a newer build may know the event. Unknown payload fields are dropped (tolerant reader).
- A relay whose lease lapsed mid-dispatch finds its `leaseToken` changed. It writes nothing and counts nothing, and a warning is logged.
- The lease must outlast one dispatch, or a slow dispatch gets duplicated.
- Dead rows have no `publishedAt`, so the TTL never removes them.
- Mongoose `create` takes `{ session }` only in its array form, which is why `enqueueOutboxEvent` passes an array.
