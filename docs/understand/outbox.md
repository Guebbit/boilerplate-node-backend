---
type: concept
audience: [developer, architect]
---

# Transactional Outbox

An event is written in the same transaction as the change it announces, and a relay delivers it afterwards.

## The problem it solves

A payment settles: the money moved, the order is `paid`, the stock is committed. Then the process
dies. Nobody ever emitted `payment.succeeded`, so webhook subscribers never hear about a payment
that went through. The in-process [event bus](./events-and-logging.md#the-domain-event-bus-and-what-it-is-not)
cannot help: it has no durability, so a crash mid-dispatch loses the event.

The outbox writes the event **in the same Mongo transaction as the state change**. It exists if and
only if the change committed. A separate relay publishes it afterwards, and retries until it lands.

```mermaid
sequenceDiagram
    participant Svc as Service (payments)
    participant DB as Mongo (one transaction)
    participant Relay as relayOutbox
    participant Bus as Event bus
    participant Sub as Consumers (webhooks)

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

**Exactly-once is not promised.** A consumer where a duplicate does harm (stock, money, webhook
fan-out) dedupes on `meta.eventId`; a mail may repeat, see [rabbitmq.md](rabbitmq.md). `webhooks`
does: a unique `(subscriptionId, eventId)` index turns a redelivered fan-out into a no-op — see [Consumers](#writing-a-consumer).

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
not refused. No broker is involved: nothing here crosses a process boundary that was not already
crossed by `webhooks`' own queue.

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
override says `order.status_changed` and `order.status_overridden`) writes both rows, in order.

When a change spans several records and belongs to a transaction the CALLER already owns — a shipment
writes the shipment, the units leaving the shelf, the order's summary and its events together —
`announceWithin(session, write, announce)` is the same step without opening a transaction or waking
the relay. The owner of the transaction calls `nudgeOutbox()` after its own commit.

Rules of thumb:

- **Same session as the state change.** A write made without it is not part of the transaction.
- **Pick the aggregate carefully.** Events that must stay in order share an `aggregateId`.
- **Nudge after commit.** Skipping it only delays delivery to the next sweep.
- **Declare the event** in the module's `asyncapi.domain-events.yaml` (`x-transport: outbox`), as for any
  domain event, and run `npm run regenerate`. A name or payload the schema does not describe never reaches a handler.

## Why `payment.succeeded` is written in the settlement transaction

`settlePayment` writes the payment's `succeeded`, the order's `paid`, the hold's commit and the
`payment.succeeded` row in ONE transaction. An order found lost writes `succeeded` and an open refund
record instead, and announces nothing. The row therefore exists exactly when the money is kept.

```mermaid
flowchart TD
    W["provider says succeeded"] --> T["one transaction"]
    T --> A["payment succeeded<br/>(the gate: one caller wins)"]
    A --> B{"order still payable?"}
    B -->|yes| C["order paid + hold committed<br/>+ payment.succeeded row"]
    B -->|no| D["open refund record,<br/>no announcement"]
    C --> E["after commit: nudge relay, mail"]
    D --> F["after commit: provider refund;<br/>retryOpenRefunds if it fails"]
```

| Where the settlement dies             | What happens                                                          |
| ------------------------------------- | --------------------------------------------------------------------- |
| Before the transaction commits        | Nothing changed. The provider redelivers, or the reconcile sweep asks |
| After it, before the relay publishes  | Row exists. The relay publishes it                                    |
| Order cancelled before the money came | Refund record committed with `succeeded`; the sweep finishes it       |

## Writing a consumer

A handler on the bus receives `(payload, meta)`. Rules:

- **Throw (or reject) to ask for a retry.** The bus logs it and answers `false`; the relay
  reschedules. Do not swallow errors you want retried.
- **Be idempotent on `meta.eventId` where a duplicate does harm** (stock, money, webhook fan-out);
  a mail may repeat, see [rabbitmq.md](rabbitmq.md). `webhooks/services/publish.ts` is the
  reference: a unique index plus "duplicate key means already done".
  `payments` is the second example: the payment records every `order.canceled` event id it
  handled, even one with nothing to refund, and a redelivery of a known id returns before any
  write. It must be the payment that remembers, not the refund record: staff can void a refund.
- **Attempt every target, then fail.** `fanOut` uses `Promise.allSettled` so one bad subscription
  does not starve the rest, then throws so the relay retries; already-created rows are skipped.

## Customer mail

**A customer mail that tells of a committed fact is sent from a listener on an outbox event.** The
module that owns the fact writes the event in the act's transaction, and the same module listens to
it and sends. The full list of mails, with the trigger of each, is
[Mails we send](email-and-rendering.md#mails-we-send); this page only says which way each one is sent.

**Sent inline, after the commit (the exceptions).** These have no event to hang off, or answer a
request the caller is waiting on, so the service sends them itself:

- `payments.transfer-instructions` and `payments.transfer-expired` (`payments/services/notify.ts`)
- `orders.purchase-hold-placed` (`orders/services/purchase-hold-records.ts`)
- `tasks.erasure-notice` (`tasks/services/personal-data.ts`)
- `stock-alerts.back-in-stock` (`stock-alerts/service.ts`)
- the tracking-code notice of `delivery.shipment-shipped` (`mailTrackingChanged` in `delivery/services/notify.ts`)
- the account links, see below

Why: a listener covers every path that announces the fact (a request, a sweep, a recovery job), and
a crash between the commit and the send no longer loses the mail. The rules that come with it:

- **A duplicate is accepted.** Delivery is at-least-once, so a mail can go out twice; no dedupe
  field is kept. A duplicate beats a lost mail, see [rabbitmq.md](rabbitmq.md#emails-fire-and-forget).
- **A failed BUILD is a setup bug, not a failed send.** Every job boots like the app
  (`prepareJob`), so a listener in cron has the translations and templates it builds from.
- **A failed mail never fails the act.** The listener logs and swallows, and the buyer-mail
  lookup is `orders`' `mailBuyerOfOrder`. `enqueueEmail` itself never rejects, so the outbox covers
  the crash window, not a failed send.
- **The event names the cause, not the mail.** `order.canceled` carries a `cause`, and the
  listener picks the mail from the cause table in `orders/services/cancel.ts`.
- **Not every mail is a customer's.** Account links (reset, verification, deletion) answer a
  request the user is waiting on and are sent by the request.
- **Staff are told by a listener too.** `notifications` turns `task.*` events into notices and the
  main-mailbox mail (`NODE_SUPPORT_EMAIL`), see [notifications](../modules/notifications.md).

## Poison events

A row is `dead` after `NODE_OUTBOX_MAX_ATTEMPTS` failed dispatches. `OutboxEventsDead` fires on
`outbox_events_dead_total`. To inspect:

```js
db.outboxevents.find({ status: 'dead' });
```

Fix the consumer, then set the row back with `status: 'pending', attempts: 0, nextAttemptAt: new Date()`.
Reviving a dead row re-runs every listener of its event. `payments` skips an `order.canceled` it
already handled; a mail may repeat.
A redelivered `order.billing_corrected` issues nothing twice: `invoicing` keys the credit note on the
event id (`correctionKey`, a partial unique index), since a repeat would burn two numbers of a gap-free
series: see [`invoicing`](../modules/invoicing.md#correcting-the-buyer).
Reviving a dead invoice event (`order.status_changed` to `paid`) also issues the credit notes of the
refunds that settled meanwhile and found no invoice: see
[`invoicing`](../modules/invoicing.md#issuing-a-document). Reviving a dead `paid` event also makes the
fulfillment orders, including for an order an override already moved to `processing`.
There is deliberately no admin API: dead events are a defect to fix, not a queue to manage. `/admin`
shows the two counts and acts on none.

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

`sweep:outbox` is covered by `FrequentSweepStale`. It calls `registerModules` first, and
`relayOutbox` refuses to run in any process where no module has subscribed — otherwise it would
mark rows published with nobody listening.

## Limits, on purpose

- **Order across aggregates is not promised.** Per aggregate only.
- **Order is by write time** (`createdAt`, then `_id`). Two transactions on one aggregate that
  commit out of order are ordered by when they wrote, not when they committed.
- **Same-process consumers.** The relay dispatches on the in-process bus. A consumer in another
  service needs a queue in front, as `webhooks` has — see [RabbitMQ](./rabbitmq.md).
- **A refund has no marker of its own.** A cancel's refund is the `refund` flag on the
  `order.canceled` row. `payments` opens a refund record from it; a rejection before the record
  exists makes the relay deliver the row again, and once it exists the record is the durable
  intent (the refund sweep finishes it with the same idempotency key), so a provider refusal is
  logged and the row is answered. A row that fails every attempt is parked `dead` and
  `outbox_events_dead_total` pages: after about 40 minutes of backoff with the defaults the database or the code is
  broken, which is worth a page.
- **Delivery is after the response.** Every event above is published by the relay, not inside the
  request, so a listener sees it milliseconds later and a test that asserts the effect awaits
  `settleOutboxNudges()` first.
- **Three shop events skip the outbox.** `cart.lines_removed`, `wishlist.items_removed` and
  `cart.merge_refused` stay on the in-process bus. They only write inbox notes, and losing one on
  a crash is acceptable, so no outbox row is written for them.

## A dispute ending: one event per refund {#a-dispute-ending-one-event-per-refund}

When a dispute ends, `payments` announces the dispute's own event and, in the SAME transaction, one
`payment.refund_owed_after_dispute` per refund the dispute had refused and that is owed again. The
payment is re-read inside that transaction: the delivery's snapshot predates the write, and a second
dispute still open (or a refund settled meanwhile) changes which refunds qualify.

- **One row per refund.** Each outbox row has its own id, so `shop-tasks` opens each refund's to-do
  once however often the relay redelivers, and a crash after the commit loses none.
- **A throw in the write step** (the dispute write, its timeline row or the re-read) aborts the
  transaction: the dispute stays unrecorded and no event exists, so the provider's redelivery of the
  same report records it and raises the events then.
- **Said once.** Only a dispute that just turned closed raises them. A closed dispute flipping from
  lost to won raises one more per refund staff had marked returned against it, and one more
  (`followsFlip`) per refund still refused as `disputed`, whose earlier to-do is out of date. Nothing
  else.
- **Replace, not touch.** A later event for a refund shares its to-do key with the one the earlier
  event opened. `shop-tasks` hands the tasks engine `replaceOpen` for every one that is not
  `markedReturned`: after the redelivery check, in the same transaction, an open to-do with other
  words is closed and the new one opens; one with the same words is only touched. A redelivery of
  either event is then a no-op, so it cannot close the to-do the other opened.

See [Disputes](../modules/payments-disputes-and-adapters.md#disputes).

## Read next

- [Events & Logging](./events-and-logging.md)
- [Idempotency](./idempotency.md)
- [RabbitMQ](./rabbitmq.md)
