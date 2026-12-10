---
type: concept
audience: [developer, architect]
---

# Transactional Outbox

An event is written in the same transaction as the change it announces, and a relay delivers it afterwards.

## The problem it solves

A note is published: the row says `published`. Then the process
dies. Nobody ever emitted `note.published`, so a listener never hears about a note
that went out. The in-process [event bus](./events-and-logging.md#the-domain-event-bus-and-what-it-is-not)
cannot help: it has no durability, so a crash mid-dispatch loses the event.

The outbox writes the event **in the same Mongo transaction as the state change**. It exists if and
only if the change committed. A separate relay publishes it afterwards, and retries until it lands.

```mermaid
sequenceDiagram
    participant Svc as Service (notes)
    participant DB as Mongo (one transaction)
    participant Relay as relayOutbox
    participant Bus as Event bus
    participant Sub as Consumers

    Svc->>DB: state change + outbox row (same session)
    DB-->>Svc: commit
    Svc-)Relay: nudgeOutbox() — fast path
    Note over Relay: sweep:outbox every minute — backstop
    Relay->>DB: claim row (lockedUntil lease; re-checks nextAttemptAt)
    Relay->>Bus: emitDomainEvent(name, payload, eventId + aggregateId)
    Bus->>Sub: handler(payload, meta)
    alt every handler returned
        Relay->>DB: status = published
    else a handler threw
        Relay->>DB: attempts+1, nextAttemptAt = backoff
        Note over Relay,DB: after NODE_OUTBOX_MAX_ATTEMPTS: status = dead
    end
```

## What it guarantees

| Property              | How                                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Atomic with the write | `enqueueOutboxEvent(name, payload, aggregateId, session)` — the session is required                                  |
| At-least-once         | A row is `published` only after every consumer returned. A crash in between redelivers it                            |
| One writer per claim  | Each claim carries a random `leaseToken`; a result write must match it, so a relay whose lease lapsed writes nothing |
| Idempotent consumers  | Every delivery of one event carries the same `meta.eventId` (the row's id) and `meta.aggregateId`                    |
| Ordered per aggregate | The oldest unpublished row of an aggregate blocks its later rows                                                     |
| Retries with backoff  | 5s, doubling, capped at 1h                                                                                           |
| Poison handling       | After the last attempt the row is `dead`: metric, alert, log — and it stops blocking                                 |
| Cleanup               | Published rows expire by TTL (`NODE_OUTBOX_RETENTION_DAYS`). Dead rows stay for a human                              |

**Exactly-once is not promised.** A consumer where a duplicate does harm (a counter, a charge, a
fan-out) dedupes on `meta.eventId`; a mail may repeat, see [rabbitmq.md](rabbitmq.md). See [Consumers](#writing-a-consumer).

## Where the code is

| Piece                                         | File                                                 |
| --------------------------------------------- | ---------------------------------------------------- |
| Model, `enqueueOutboxEvent`, relay, nudge     | `src/kernel/outbox.ts`                               |
| `meta.eventId`, `meta.aggregateId` on the bus | `src/kernel/events.ts` (`DomainEventMeta`)           |
| Backstop relay, every minute                  | `sweep:outbox` (`npm run job sweep:outbox`)          |
| Counters                                      | `src/infrastructure/observability/metrics-outbox.ts` |
| One write + its event, atomically             | `announceInTransaction` in `src/kernel/outbox.ts`    |
| …inside a transaction the caller owns         | `announceWithin` in `src/kernel/outbox.ts`           |

Which file announces which event is its call site: `announceInTransaction` and `announceWithin` are called
where the fact is written, and the event names and payloads are in each module's `asyncapi.domain-events.yaml`. Search for the
event name.

No new queue, no new dependency. The relay hands rows to the same in-process bus every module
already subscribes to. Before it does, it checks the row against the event's schema in the
`domain-events` section of `asyncapi.yaml` (see [Domain events](../build/asyncapi-workflow.md#domain-events)):
a name the contract does not declare, or a payload that fails its schema, fails the dispatch like a
throwing consumer would, so the row is retried and then parked `dead`. An unknown field is dropped,
not refused. No broker is involved: nothing here crosses a process boundary.

## Using it

```ts
await withTransaction((session) =>
    repository
        .markThing(id, session)
        .then(() => enqueueOutboxEvent('thing.happened', { id }, id, session))
);
nudgeOutbox(); // AFTER the commit, never inside it
```

For the common shape — one conditional write, one event about it — `announceInTransaction` does the
transaction, the "only if the write landed" check and the nudge:

```ts
announceInTransaction(
    (session) => repository.markThing(id, session), // null when the conditional write lost a race
    (thing) => ({ name: 'thing.happened', payload: { id }, aggregateId: id })
);
```

`announce` may hand back one announcement or a list: one change that must say two things (an
change that is both a status change and an override says both) writes both rows, in order.

When a change spans several records and belongs to a transaction the CALLER already owns —
`announceWithin(session, write, announce)` is the same step without opening a transaction or waking
the relay. The owner of the transaction calls `nudgeOutbox()` after its own commit.

Rules of thumb:

- **Same session as the state change.** A write made without it is not part of the transaction.
- **Pick the aggregate carefully.** Events that must stay in order share an `aggregateId`.
- **Nudge after commit.** Skipping it only delays delivery to the next sweep.
- **Declare the event** in the module's `asyncapi.domain-events.yaml` (`x-transport: outbox`), as for any
  domain event, and run `npm run regenerate`. A name or payload the schema does not describe never reaches a handler.

## Why `note.published` is written in the publish transaction

`transitionNote` moves the note with a write conditional on the status it read, and writes the
`note.published` row in the SAME transaction (`announceInTransaction`). Of two publishes of one draft
exactly one wins; the loser matched nothing, announces nothing and answers 409. The row therefore
exists exactly when the note really moved.

| Where the publish dies               | What happens                                   |
| ------------------------------------ | ---------------------------------------------- |
| Before the transaction commits       | Nothing changed. The caller retries            |
| After it, before the relay publishes | Row exists. The relay publishes it             |
| Two publishes at once                | One write matches, one row; the other is a 409 |

## Writing a consumer

A handler on the bus receives `(payload, meta)`. Rules:

- **Throw (or reject) to ask for a retry.** The bus logs it and answers `false`; the relay
  reschedules. Do not swallow errors you want retried.
- **Be idempotent on `meta.eventId` where a duplicate does harm** (a counter, a charge, a fan-out);
  a mail may repeat, see [rabbitmq.md](rabbitmq.md). A unique index plus
  "duplicate key means already done" is the pattern.
    - **Attempt every target, then fail.** a fan-out handler uses `Promise.allSettled` so one bad target
      does not starve the rest, then throws so the relay retries; already-created rows are skipped.

## Mail from an event

A mail that tells of a committed fact is sent from a listener on an outbox event: the module that
owns the fact writes the event in the act's transaction, and the same module listens and sends. The mails a build sends are listed in [Mails we send](email-and-rendering.md#mails-we-send). The rules:

- **A duplicate is accepted.** Delivery is at-least-once, so a mail can go out twice; a duplicate
  beats a lost mail, see [rabbitmq.md](rabbitmq.md#emails-fire-and-forget).
- **A failed mail never fails the act.** The listener logs and swallows. `enqueueEmail` itself never
  rejects, so the outbox covers the crash window, not a failed send.
- **A link the user is waiting on** is sent by the request itself, not by a listener.

## Poison events

A row is `dead` after `NODE_OUTBOX_MAX_ATTEMPTS` failed dispatches. `OutboxEventsDead` fires on
`outbox_events_dead_total`, on a tier that has the `observability` module. To inspect:

```js
db.outboxevents.find({ status: 'dead' });
```

Fix the consumer, then set the row back with `status: 'pending', attempts: 0, nextAttemptAt: new Date()`.
Reviving a dead row re-runs every listener of its event, so a consumer must be idempotent. There is deliberately no admin API: dead events are a defect to fix, not a queue to manage.

## Operating it

| Variable                     | Default | Meaning                                                                                                                                           |
| ---------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_OUTBOX_MAX_ATTEMPTS`   | `10`    | Failed dispatches before `dead`                                                                                                                   |
| `NODE_OUTBOX_LEASE_SECONDS`  | `60`    | A relay's claim on one row. Keep above the slowest consumer; a relay that outlives it loses its result: the write is dropped and a warning logged |
| `NODE_OUTBOX_RETENTION_DAYS` | `7`     | Days a published row is kept (TTL index; `db:sync` to change)                                                                                     |

| Signal                          | Meaning                                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `outbox_pending_events`         | Rows waiting, backing-off ones included. Growing means a stall                                          |
| `outbox_events_published_total` | Delivered (a redelivery counts again)                                                                   |
| `outbox_events_retried_total`   | Failed dispatches rescheduled                                                                           |
| `outbox_events_dead_total`      | Parked. Above zero is the alert                                                                         |
| `/admin` → "Events to deliver"  | Waiting and given-up rows now (`health.outbox`); the dead count survives a restart, the metric does not |

`sweep:outbox` is covered by `FrequentSweepStale`, on a tier that has the `observability` module. It calls `registerModules` first, and
`relayOutbox` refuses to run in any process where no module has subscribed — otherwise it would
mark rows published with nobody listening.

## Limits, on purpose

- **Order across aggregates is not promised.** Per aggregate only.
- **Order is by write time** (`createdAt`, then `_id`). Two transactions on one aggregate that
  commit out of order are ordered by when they wrote, not when they committed.
- **Same-process consumers.** The relay dispatches on the in-process bus. A consumer in another
  service needs a queue in front — see [RabbitMQ](./rabbitmq.md).
- **A row that fails every attempt is parked `dead`** and `outbox_events_dead_total` pages, on a tier that has the `observability` module: after
  about 40 minutes of backoff with the defaults the database or the code is broken, which is worth a page.
- **Delivery is after the response.** Every event above is published by the relay, not inside the
  request, so a listener sees it milliseconds later and a test that asserts the effect awaits
  `settleOutboxNudges()` first.
