---
type: concept
audience: [developer]
---

# Order status and timeline

Who may move an order's status, how, and the timeline that records every step.

## Who writes the status {#who-writes-the-status}

| Move                                       | Who asks                                                                         | Through                                                                                                                                                                                                                                        |
| ------------------------------------------ | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pending` → `paid`                         | `system`                                                                         | `payments`' settlement, on confirm                                                                                                                                                                                                             |
| `paid` → `processing`                      | `system`                                                                         | `POST /orders/{id}/process`, `start:Shipment` — a first shipment or fulfil from `paid` makes it too — or `POST /orders/{id}/override-status`, `override:Order`                                                                                 |
| `processing` → `shipped`                   | `system`                                                                         | `POST /delivery/fulfillment-orders/{id}/shipments` — only the shipment that leaves **nothing** remaining                                                                                                                                       |
| `shipped` → `delivered`                    | `system`                                                                         | `POST /delivery/shipments/{id}/deliver` — only the last arrival, with nothing left to ship                                                                                                                                                     |
| `shipped` → `processing`                   | `system`                                                                         | `POST /delivery/shipments/{id}/mark-lost` — the `reopen` event, one of the two backward moves; `canOverrideTo` stays forward-only, so no override makes it. `order.status_changed` carries it                                                  |
| `delivered` → `processing`                 | `system`                                                                         | A return received with `remedy: replace` — the `reship` event, the second backward move; the replacement leaves through the ordinary shipping door, and its arrival keeps the first `withdrawUntil` and only ever pushes `conformityUntil` out |
| `processing` → `delivered`                 | `system`                                                                         | `POST /delivery/fulfillment-orders/{id}/fulfill` (digital), or a remainder cancel after every shipment arrived — `markFulfillmentComplete`, the one named double move                                                                          |
| `processing` → `canceled`                  | `system`                                                                         | `markUndeliverable`: a lost parcel's remainder was cancelled and refunded and nothing ever arrived — cause `lost`, `refund: false`, no clock. Outside the actor table, so the system cancels stay on `pending`                                 |
| `pending`/`paid`/`processing` → `canceled` | `customer` (own order, `pending`/`paid` only) or an operator (also `processing`) | `POST /orders/{id}/cancel` — **only while nothing has shipped**, conditional on `fulfillment.shipped` in the write's own filter                                                                                                                |

`delivery` never picks one of the shipping rows above. It writes the fulfilment summary and calls
`settleFulfillment(orderId, at, session, actor)`, which reads the order's own status and stored summary
and makes the move the summary makes due (`domain/fulfillment.ts`'s `settlementFor`), or none. A
lost parcel or a replacement calls `reopenForFulfillment`: `shipped` takes `reopen`, `delivered` takes
`reship`, `processing` is already there. The `mark*` steps beneath are not on the barrel. The summary
write never settles by itself: an admin override to `shipped` commits before its sync runs, and
settling from "units remain" would undo it.

### What the lifecycle table owns

The **set** of statuses is not its business. `OrderStatus` is generated from `openapi.yaml` into
`@api/models`, so the six values are contract-first and single-sourced. What the enum cannot carry
is the **edges** between them, and the **actor** each edge belongs to.

The table is keyed by **event**, not by status: `pay`, `process`, `ship`, `reopen` (a lost
shipment steps the order back), `reship` (a replacement does the same from `delivered`), `deliver`,
`fulfillmentComplete` (the digital `processing -> delivered` edge, also a remainder cancel that
completes the order), `expire`, `cancel` and `cancelInFulfillment`. Each entry carries its `from`
set, its `to` and its actors, so a service names the event and the conditional write is handed the
event's own `from` — nothing is derived from a neighbouring column.

What a status **is**, apart from its edges, is a second table: `ORDER_STATUS_TRAITS` in
`domain/status-traits.ts` (stock committed, before dispatch, withdrawable, fulfilment value). It is
total over `OrderStatus`, so a new contract status is a compile error there, not a silent default.
See [the status traits](#status-traits).

```mermaid
%%{init: {'stateDiagram': {'nodeSpacing': 40}}}%%
stateDiagram-v2
    direction LR
    [*] --> pending
    pending --> paid: system
    pending --> canceled: customer, admin
    pending --> canceled: system (reservation expiry)
    pending --> canceled: withdrawal
    paid --> processing: system
    paid --> canceled: customer, admin, withdrawal
    processing --> shipped: system
    processing --> canceled: admin, withdrawal
    shipped --> delivered: system
    processing --> delivered: system (digital fulfillment)
    shipped --> processing: system (parcel lost)
    delivered --> processing: system (replacement)
    canceled --> [*]
```

Three absences are load-bearing:

- **Nothing reaches `paid` but `system`.** An operator cannot mark an order paid by hand — money
  landing is a fact from outside the application. the table is where it holds.
- **A customer's cancel stops at `paid`.** The refund listener is what makes `paid` cancellable;
  past that the order is in the fulfilment queue and cancelling becomes an operator's decision (the
  EU withdrawal right is its own actor, `withdrawal`, which can also cancel from `processing`).
- **`shipped` has no cancel edge at all.** Goods in transit come back as a return, which is a flow
  of its own. The only way back is a lost parcel or a replacement, which step the order back to
  `processing`.

An admin override ([below](#the-admin-override)) can still force any of these moves forward with a reason — the diagram
above is the forward path, the one no override is involved in. Two system-only backward moves
(`reopen` for a lost parcel, `reship` for a replacement) and the lost-parcel cancel are in the table above.

### Placement and permission

Two rules, and they are different rules. **Only `orders` writes a `status` field** — every other
module that causes a move asks `orders` to make it and never touches the document itself: `payments`
through `markPaid`, `delivery` through `markProcessing`, `settleFulfillment` and `reopenForFulfillment`,
`returns` through `withdrawWithin`, for example.
That is a placement rule: it says WHERE the write happens. **The table at the top of this section is a
permission rule:** it says WHO may ask for which move, `admin`/`customer`/`system` on each edge.

`system` is not "no human involved" — every `system` move follows from a recorded fact a human (or
an external service) already caused: money landing at the payment processor, a warehouse operator
recording a parcel's handover. `system` means "this application did not decide it, it is reporting
it" — the recording is what makes the move happen, not a person editing a field.

The full move/actor/door table is the one at the top of this section — one home for it, since a
second copy is exactly the kind of duplicate that drifted before. What that table does not
say: WHAT records the fact before `orders` ever hears about it — the payment processor confirming
a charge, a warehouse operator scanning a parcel, an operator's own typed reason for an override.
`orders` only ever reports a fact something else already caused.

One reported move, end to end — the warehouse records a handover, `delivery` owns the shipment, and
`orders` is the only thing that ever writes the status. Everything below commits in ONE transaction
(the shipment, the units leaving the shelf, the order's summary, the status move, the outbox events):

```mermaid
sequenceDiagram
    participant W as warehouse operator
    participant D as delivery
    participant O as orders
    participant L as listeners

    W->>D: POST /delivery/fulfillment-orders/{id}/shipments<br/>{ trackingCode }
    D->>D: claim the fulfillment order, write the shipment
    D->>O: recordFulfillmentProgress(summary)
    D->>O: settleFulfillment(orderId, at, session) — orders picks the edge from the summary
    O->>O: canTransition(processing, shipped, 'system')
    O->>O: conditional write — updateStatusIfIn
    O->>L: emit order.status_changed { from, to } — after the commit
    L-->>D: shipped email queued
```

`delivery` never assigns `order.status` itself, and never picks the edge either: it states the fact (the
summary is written) and `settleFulfillment` (`services/status.ts`) decides from the order's own status and
that summary whether it ships, delivers, completes in one act or cancels as lost. `reopenForFulfillment`
puts a `shipped` or `delivered` order back to `processing`. Both take the act's own session, so the move
commits with the shipment; the six `mark*` steps beneath them are not on the barrel. A second door, `overrideStatus`, moves the status alone and
announces it, so `delivery` keeps its records in step — see [The admin override](#the-admin-override)
for both.

### The actor is part of the table, not beside it

"Which status may follow `paid`" has no single answer — it depends on who is asking. Splitting the
actor into a second table would let the two disagree, so it rides on the edge itself.

`system` is not a privilege level above `admin`. It is **narrower**: the moves an operator may never
make by hand, because something outside the application has to have happened first. Money landing
is one; fulfilment starting (`paid → processing`) is the other, recorded through `delivery`'s own
start action (`POST /orders/{id}/process`), or by the first shipment or fulfil — see [Action endpoints execute](#action-endpoints-execute-update-does-not-decide).

### What the table prevents

Lifecycle knowledge in several places that can disagree is how an unguarded status write becomes a
refund on delivered goods:

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 25, 'rankSpacing': 35}}}%%
flowchart TD
    A["a status written by assignment<br/>delivered → pending"] --> B["order is back in the<br/>customer's cancelable set"]
    B --> C["customer clicks cancel"]
    C --> D["afterCancel runs"]
    D --> E2["order.canceled<br/>{ refund: true } delivered"]
    E2 --> E["payments refunds a<br/>succeeded payment"]
    D --> F["inventory release<br/>claims 'held' — no match"]
    E --> G["💸 real money returned on<br/>goods already delivered"]
    F --> H["✅ stock unaffected"]

    classDef bad fill:#fee2e2,stroke:#dc2626,color:#111827;
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#111827;
    class G bad;
    class H ok;
```

Every individual write site is defensively coded, which is why only one half of that sequence would
cause damage: `inventory` claims the reservation conditionally, so a stale release finds nothing,
while `payments` guards the refund on the payment's own status — and that payment really was
`succeeded`, so the guard passes. The table closes it at the source: no write site asserts a
lifecycle edge of its own, they all ask.

### How it is enforced

| Call site                                                                     | Question asked                                                                                                                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orders/services/cancel.ts` — the cancel doors                                | `statusesLeadingTo(canceled, cause.by)`                                                                                                                           |
| `orders/services/status.ts` — `markPaid`/`markProcessing`/`settleFulfillment` | the named event's own `from` and `to` (`ORDER_EVENTS.ship`, ...), read off the table rather than restated as a literal                                            |
| `payments/services/intent.ts`/`offline.ts`/`settlement.ts`/`view.ts`          | `isPayable(status)` — asks `orders` the one question every payment door needs, never the table directly (see [What the actions answer](#what-the-actions-answer)) |
| `delivery/services/*`, `returns/services/{cancel-right,withdraw}.ts`          | `canProcessOrder`, `canShip`, `paymentSettled`, `canRecordArrival`, `isAwaitingGoods`, `hasShopStarted`                                                           |
| `orders/services/override.ts`                                                 | `canOverrideTo(from, to)` — its OWN rule, deliberately not `canTransition`: an override exists to skip the gate the ordinary table enforces                       |

Every cancel door asks as its cause's actor, because the table answers differently for each: a customer
may cancel from `pending` and `paid`, an operator also from `processing`.

A stored status with named action endpoints uses the table where it fits: each move is one event,
and the write, the `actions` flag and the test all read it.

### Action endpoints execute; `update` does not decide

Whether a flip is an action or a field is one test, written once in
[`write-methods.md`](../understand/write-methods.md#action-or-field): does the move have an effect, guard
or permission of its own? The order's status does; a product's `active` does not.

`orders/services/crud.ts`'s `update` carries no status logic at all: `UpdateOrderByIdRequest`
declares `email` only, so there is no move left for it to refuse or apply, and no partial-write
window between an email save and a status move to guard against — impossible by construction
rather than guarded.

`POST /orders/{id}/cancel` is the one path that runs a cancellation, for a customer and an operator
alike: the hold is released and `ORDER_CANCELED` is announced, in the cancel's own transaction,
carrying `refund` — and when one is due `payments` opens the refund from that same event. A plain field write could
never do that — a paid order set to `canceled` by assignment would end with the customer's money
kept and the stock held until the sweep.

`shipped`/`delivered` are never a field an admin assigns either — they follow a parcel event
`delivery` records, through `settleFulfillment` (see [Placement and permission](#placement-and-permission) above).
`paid → processing` follows a fulfillment-start fact the same way, through `markProcessing`.
The admin override (`POST /orders/{id}/override-status`) is the door for a mis-scanned parcel or a
manual correction. `items`/`userId` are not in
`UpdateOrderByIdRequest` at all either — they stay `POST /orders` (create)-only. Rewriting a
document that already carries a sequential invoice number has no safe meaning: EU VAT practice
corrects an issued invoice with a credit note, not a rewrite, and a real order-edit flow (stock
delta, refund/charge, tax) is a feature of its own.

### Deciding and enforcing stay separate

The table decides. `updateStatusIfIn` (`src/infrastructure/persistence/conditional-status.ts`) enforces:
it is the conditional write that makes exactly one racing writer win. A plain "move only from {A,B}"
write uses it, so none can forget `status` in its filter. A write that needs more (`$unset`,
`$min`/`$max`, a lease, an upsert, a revision, lean rows) writes its own guarded filter, and its
docblock says why. The table only decides which `from` set that write is handed.

The table itself is TypeScript, an event table (`{ initial, events: { name: { from[], to, actors? } } }`)
built with `defineLifecycle` (`src/domain-primitives/lifecycle.ts`), which refuses at load a status that
does not exist and an event that lands inside its own `from` — the self-move is illegal by
construction.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart LR
    S["service"] -->|"which moves are legal?"| T["domain/lifecycle.ts<br/><i>decides</i>"]
    T -->|"a from set"| R["repository<br/>updateStatusIfIn<br/><i>enforces atomically</i>"]
    R --> DB[("MongoDB<br/>findOneAndUpdate")]

    classDef pure fill:#dcfce7,stroke:#16a34a,color:#111827;
    class T pure;
```

A refusal to a move the table does not have answers **409**: `ORDER_NOT_CANCELABLE` from
a cancel door with no further detail, `ORDER_OVERRIDE_NOT_ALLOWED` from `overrideStatus` carrying
`details: { from, to }`. Neither lists which moves ARE still open — a client wanting that reads
`Order.actions` on the order instead: the flags (`cancel`, `overrideStatus`, …) name the doors open to the caller. Every guard runs before any field
is assigned, so a refused request is never a partial write.

### Compensation is policy, and it travels with the fact

A cancellation has consequences — the stock comes back, and usually the money does too. Who decides
which, and where that decision lives, is a separate question from which moves are legal.

`order.canceled` carries a `refund` flag rather than the listener inferring one, and that flag is
the whole promise: it is written to the outbox in the cancel's own transaction, `payments` opens a
refund record from it, and the relay delivers the event again until that has happened. Once the
record exists it is the durable intent (the refund sweep finishes it, forever, with the same
idempotency key), so a provider refusal after that point is logged and the event is answered. A
second event for the refund was tried and dropped: it needed its own marker on the order and its
own sweep, a second mechanism for what the outbox already does. A redelivery cannot duplicate
anything: the refund finds nothing left to return, and `webhooks` dedupes on the event id.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 25, 'rankSpacing': 40}}}%%
flowchart TD
    C["POST /orders/{id}/cancel"] --> S{"who is cancelling?"}
    S -->|customer| F["refund = true<br/><i>forced</i>"]
    S -->|operator| O["refund = body.refund<br/><i>default true</i>"]
    F --> W["conditional status write"]
    O --> W
    W --> R["inventory release<br/><i>always</i>"]
    R --> E["emit order.canceled<br/>{ orderId, refund }<br/><i>the fact, once</i>"]
    E --> P{"refund?"}
    P -->|true| M["payments opens the refund<br/>record and asks the provider"]
    P -->|false| N["money left alone"]

    classDef forced fill:#dcfce7,stroke:#16a34a,color:#111827;
    class F forced;
```

Three things this shape buys. A customer cannot waive their own refund, because `paid` is
cancellable precisely on the promise that the money comes back — the flag is overwritten, not
trusted. An operator can cancel without refunding, which is the replacement-going-out case. And
`order.canceled` fires either way, so the record of what happened does not depend on what was
compensated; suppressing it for the no-refund case would make `order.canceled` mean "cancelled and
refunded", which is not what it says.

Returning money on its own is a separate route, `POST /payments/{id}/refunds`, because it
is a separate act: a goodwill refund leaves the order where it is. It lives in `payments` rather
than `orders` for a structural reason — `payments` already depends on `orders`, so an order module
reaching back for a refund would close a cycle `npm run check` refuses.

### What is still NOT modelled

The three effects have one owner: the cancel doors move the status, releases the hold and announces the
refund policy, and no caller can reach the state while skipping the consequences — `update` refuses a
plain move to `canceled` for exactly that reason. What the conditional write buys is that **at most
one caller runs the sequence**; a double-click and the reservation sweep cannot both proceed.

The status move, the stock coming back and the `order.canceled` outbox row are one transaction
(`moveToCanceled`), so a crash cannot leave a cancelled order holding stock or a cancel nobody
heard of. What runs after the commit is the deletion of the availability entries, which cannot
roll back; an entry that survives lives at most 60 seconds.

### The fulfilment summary

`orders` cannot import `delivery` (the arrow points the other way), so the order carries a small
summary of where its goods stand, written **only** through `orderService.recordFulfillmentProgress`,
which `delivery` calls inside its own transaction:

| Field                         | Meaning                                         |
| ----------------------------- | ----------------------------------------------- |
| `fulfillment.shipped`         | at least one shipment exists                    |
| `fulfillment.remaining`       | units not shipped and not cancelled             |
| `fulfillment.onHold`          | of those, units in `on_hold` fulfillment orders |
| `fulfillment.awaitingStock`   | of those, units on `awaiting_stock`             |
| `fulfillment.undelivered`     | shipments not yet delivered                     |
| `fulfillment.lastDeliveredAt` | the latest `deliveredAt`                        |

It is internal: clients read the order's `fulfillmentStatus` and `actions`. The summary is recomputed
from the fulfillment orders **inside the same transaction** as the write that changed them, so a stale
read can never overwrite a newer one. The doors `delivery` writes through
(`services/fulfillment.ts`, `services/status.ts`) all take the act's session — the shipment, the
summary, the status move and the events commit together or not at all.

`fulfillmentStatus` is derived from the status and that summary. First match wins:

| #   | When                                                                           | Value                               |
| --- | ------------------------------------------------------------------------------ | ----------------------------------- |
| 1   | the status ignores the summary (`pending`, `shipped`, `delivered`, `canceled`) | its trait's value                   |
| 2   | something shipped, units remain                                                | `partially_fulfilled`               |
| 3   | nothing shipped, every remaining unit held                                     | `on_hold` (wins over `in_progress`) |
| 4   | otherwise (`paid`, `processing`)                                               | its trait's value                   |

The per-status half (rows 1 and 4) is the `fulfillment` trait in [the status traits](#status-traits).

**A list row is an `OrderListItem`.** `GET /orders` and `POST /orders/search` answer what the table
renders (number, the four statuses, total and currency, dates, `actions`): no email, address, line or
note. Those come from `GET /orders/{id}`, which is the audited read. See
[a list row is a list item](../reference/responses.md#a-list-row-is-a-list-item).

**Finding an order by the number the customer quotes.** `GET /orders`, `POST /orders/search` and the
CSV export take an exact, indexed `orderNumber` filter (`orders_orderNumber`, unique: a receipt number
names one order). The value is read the way customers type it (`parseOrderNumber`): spaces and a leading
`#` are dropped and the sequence is padded, so `#2026-41` finds `2026-000041`. Anything that is not
`{year}-{digits}` finds nothing, an empty page rather than an error, the same choice as payments'
`transferReference`. It narrows the caller's own scope like any other filter, so a buyer holding only
`read:Order` cannot reach another buyer's order by its number.

`GET /orders?fulfillmentStatus=` lists by that value. The filter is built from the same table
(`fulfillmentStatusFilter`) and ANDed into the caller's own scope, rather than storing a copy of the
answer: the filter and the value a row serializes with cannot disagree, and a unit test holds them to
each other.

The filter (`OrderFulfillmentFilter`) takes every carried value plus one aggregate no order ever
carries, `awaiting_shipment`: `paid` or `processing` (`isAwaitingGoods`), so goods still owed, none or
some already sent. It is the set behind the digest's unshipped row, the sales-orders badge and the
stats card `paidNotShipped`. It keys on `status`, never on refunds, so a canceled order whose money
was kept is out and a partly refunded one that still owes goods is in. Responses keep the six-value
`OrderFulfillmentStatus`.

| Ours                              | Shopify                                                        |
| --------------------------------- | -------------------------------------------------------------- |
| `awaiting_shipment` (filter-only) | `unfulfilled` (null or partial) inside `status=open`, and paid |
| `unfulfilled`                     | `unshipped`                                                    |
| `on_hold`, `partially_fulfilled`  | `on_hold`, `partial`                                           |
| `shipped`, `fulfilled`            | `fulfilled` (filter `shipped`)                                 |

The summary is also why `cancel` and `withdraw` read the order, not its status (and `withdrawBlocked`
carries the reason a withdrawal is refused, so a client disables the button instead of hiding it): a whole-order cancel
refuses once any shipment left (`actions.cancel` is `false`, and the write itself is conditional on
`fulfillment.shipped`), and `isBeforeDispatch` reads `fulfillment.shipped`, not `processing` — a
withdrawal after shipment 1 would otherwise refund goods the buyer already holds. What has not shipped
is cancelled one fulfillment order at a time, through [`returns`](./returns.md#cancelling-what-has-not-shipped).

### Status traits

Every question the module asks of a status alone reads one record,
`ORDER_STATUS_TRAITS` (`domain/status-traits.ts`), declared `satisfies Record<OrderStatus, ...>`.
A status added to the contract fails the build there instead of falling into a default category.

| Trait            | Read by                               | `pending` | `paid`    | `processing` | `shipped` | `delivered` | `canceled` |
| ---------------- | ------------------------------------- | --------- | --------- | ------------ | --------- | ----------- | ---------- |
| `stockCommitted` | `paymentSettled`                      | no        | yes       | yes          | yes       | yes         | no         |
| `beforeDispatch` | `isBeforeDispatch` (with the summary) | yes       | yes       | yes          | no        | no          | no         |
| `withdrawable`   | `canWithdraw`                         | yes       | yes       | yes          | yes       | yes         | no         |
| `fulfillment`    | `fulfillmentStatusOf`, its filter     | see below | see below | see below    | see below | see below   | see below  |

`fulfillment` is a value plus whether the summary may refine it: `unfulfilled` (`pending`,
`canceled`, and `paid` which follows the summary), `in_progress` (`processing`, follows the
summary), `shipped`, `fulfilled`. The edges between statuses are not traits; they live in the
[event table](#what-the-lifecycle-table-owns).

### The admin override

A correction the ordinary table above cannot express — a mis-scanned parcel, a shipment recorded
against the wrong order — needs `override:Order`, a step-up permission granted to `admin` by
name. It needs a `reason` and writes a `status_overridden` row on the
[timeline](#the-timeline) (who, when, from → to, reason). It never lands on `paid` (that stays
`system`-only, absolute). Shipping from `paid` is no override: the ship act makes `paid → processing`
itself, and recording an arrival has no forced variant either.

- `POST /orders/{id}/override-status` with `{ to, reason }` moves the status
  alone, forward to `processing`/`shipped`/`delivered` only. No shipped email and no webhook: an override never lands on `paid`, the only status change
  a subscriber hears, and the shipments it cuts for `delivery` are silent too.

The billing correction announces `order.billing_corrected {orderId}` the same way, internal only:
[`invoicing`](./invoicing.md#correcting-the-buyer) cancels and reissues the invoice off it, and dedupes
on the outbox event id.

The status-only door announces `order.status_overridden {orderId, from, to, at}` through the outbox,
in its own transaction, and [`delivery`](./delivery.md#the-status-override) listens: forward to
`shipped` ships every remainder, forward to `delivered` delivers them too, all at `at` — the same
instant `withdrawUntil` was counted from. A forward move to `shipped` or `delivered` is **refused while any unit awaits stock**
(`ORDER_OVERRIDE_AWAITING_STOCK`): it would ship goods the stock ledger never counted out. A move to
`processing` ships nothing, so it is allowed.

`PUT /orders/:id` carries no `status` field at all — the override's own doors are the only way
to reach `processing`/`shipped`/`delivered` outside the ordinary sequence, override holder included.

A digital-only order has no shipment to have left, so an override into `shipped` is refused with the
same 409 as any other illegal target; `delivered` stays reachable.

An override into `shipped` or `delivered` also takes whatever is left of the order's hold off the
shelf (`inventory.shipForOrder`), in the same transaction as the status write — the same dispatch a
normal shipment triggers for its own units. An override into `processing` moves no stock. A hold
already `shipped` makes the second call silent.

## What the actions answer {#what-the-actions-answer}

`Order.actions` and `PaymentActions` are computed per REQUEST, not stored: the client decides nothing, and the general pattern is [Capabilities in Tactical DDD](../understand/tactical-ddd.md#_2-capabilities-the-server-answers-what-a-client-may-do).

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart LR
    REQ["GET /orders, GET /orders/{id}<br/><i>caller: customer | admin</i>"] --> L["domain/lifecycle.ts<br/>orderActionsFor(status, actor)"]
    L --> C["services/actions.ts<br/>the caller half: keys, buyer"]
    C --> A["actions: { cancel, pay, delete, hardDelete, restore, … }"]
    REQ2["GET /orders/{id}/payments"] --> PA["actions: { pay, refund }"]
    A --> UI["client renders controls"]
    PA --> UI

    classDef pure fill:#dcfce7,stroke:#16a34a,color:#111827;
    class L pure;
```

**Why per caller.** The answer depends on the role: a customer may cancel a paid order, an operator
may also advance it, and nobody may mark it paid by hand. A stored field could not say that. The
response cache keys on the user, so an operator's answer is never served to a customer.

**Why the split across two modules.** Each answers for what it owns. `orders` says which status
moves are open and whether the order still awaits payment; `payments` says whether money can come
back. Neither guesses at the other's half, and no new dependency edge is created — which matters,
because `payments` already depends on `orders` and the reverse would be a cycle
`dependency-cruiser` rejects at lint time, in `npm run check`.

**Why `pay` appears on both.** They answer different questions. `Order.actions.pay` is "this order
still awaits payment", which is what decides whether to offer a card form on an order with no
payment record yet. `PaymentActions.pay` is "this specific intent can be confirmed", which already
folds the order's status in — so once a payment exists, its own answer is the one that counts, and
the panel flips the instant a charge lands rather than waiting for the order to be re-read.

**Why there is no `paid` move.** No request may make it; it follows a confirmed charge. `pay` says
"the card form may be offered", and no flag says "you may write the status `paid`".

**Two halves.** The state half ("can this order do X in its status") is a pure predicate in
`domain/` that the write path's guard asks too, so the flag and the refusal cannot disagree
(`softDeletable`, `hardDeletable`, `canWithdraw`). The caller half (keys, ownership) is combined in
`services/actions.ts`, one pure function per order, so a list can ask it once per row after ONE
`$in` read for the page.

**One function, three doors.** `domain/lifecycle.ts`'s `isPayable(status)` is the single answer to
"can this order still be paid" — `pending` only, the one status with a `system` edge into `paid`.
Every door that moves money asks it instead of comparing a status literal:

```mermaid
flowchart LR
    I["payments: createIntent<br/>(card)"] --> P["orders.isPayable(status)"]
    O["payments: recordOfflinePayment<br/>(cash, transfer)"] --> P
    V["payments: getForOrder's<br/>PaymentActions.pay"] --> P
    P -- true --> ALLOW["door opens"]
    P -- false --> REFUSE["409 PAYMENT_ORDER_NOT_PAYABLE<br/>or actions.pay: false"]
```

The offline door's one exception is a late transfer on a canceled order. The order cannot see it, so
it is `payments/domain`'s `isLateTransfer`, asked by the door and by
`PaymentActions.recordLateTransfer`. This is the same two-halves rule, and the door keeps its flag.

A settlement arriving twice (a webhook retry) finds the order no longer `pending`, so the
conditional write matches nothing: no table says "staying put is allowed", and no door treats it
as a second offer to pay.

## The timeline {#the-timeline}

What happened to an order, a page at a time, newest first: `GET /orders/{id}/timeline`. One append-only collection,
`orderevents`, owned by `orders` and typed as an `AppendOnlyLedger` (the stock-movement precedent).
It is its own collection because the alternatives fail: an array on the order collides with the
conditional status writes siblings make in their own transactions, the audit log expires on a
window (`NODE_AUDIT_RETENTION_DAYS`), and rebuilding from the siblings would need reads `orders` may not make.

```mermaid
flowchart LR
    subgraph orders
        M[status moves<br/>created, paid, processing,<br/>shipped, delivered, canceled,<br/>status_overridden]
    end
    subgraph siblings["modules that import orders"]
        P[payments<br/>declines, refunds]
        D[delivery<br/>shipments, holds, remainder]
        R[returns<br/>request to close]
        I[invoicing<br/>invoice, credit note]
    end
    N[staff note<br/>note_added] -- own transaction --> E
    M -- same transaction --> E[(orderevents)]
    P -- appendTimeline with session --> E
    D -- appendTimeline with session --> E
    R -- appendTimeline with session --> E
    I -- appendTimeline with session --> E
    E --> S[staff: every row, actor, text]
    E --> B[buyer: buyer-visible types, no actor]
    E --> X[data export: every row]
```

**Two writers, one door.** `orders` writes its own moves inside the move's transaction (the
`markPaid`, `markProcessing`, `markShipped`, `markDelivered` and `markFulfillmentComplete` steps take
an `actor`). A module that depends on `orders` calls `orderService.appendTimeline(orderId, entry,
session)` in its own transaction, so a row commits with the fact it describes or not at all, and a
write that lost its race leaves no row. `orders` cannot listen to them: they import it.

**Paged as a log.** Staff notes make an order's history grow without limit (the only cap is the
note rate limit, per staff account), so the read takes `page`/`pageSize` and answers `{ items, meta }`,
newest first, with no `sort` (a log: [Sorting](../reference/sorting.md#lists-with-one-fixed-order)). The
buyer's audience is part of the query, not a filter on the page, so `meta.totalItems` and every page
count only rows that caller may read. Offset paging on a list that grows at its head can shift a row
onto the next page; the order page dedupes by row id when it loads older rows. The index
`{ orderId, at, _id }` serves it; `_id` closes the order.

**Types and audience.** `domain/timeline.ts` decides, per type, whether the buyer may read it
(Magento's `is_visible_on_front`, WooCommerce's `is_customer_note`); a private row is hidden whole,
never stripped field by field. The set of types is the contract's `OrderTimelineType` (a contract test
holds it equal to the variants' own `type` enums), so a type added there without an audience row
fails the test, and one added to a variant without it fails to compile. Each row carries its own `audience`
(`buyer` or `staff`) on the wire, so a staff screen marks which rows the buyer cannot see without
keeping a copy of this table.

The audience of every type is `domain/timeline.ts`, and the types are the contract's `OrderTimelineType`.
Two belong to a billing correction: `billing_corrected` (staff: who changed the buyer's invoice details)
and `invoice_corrected` (buyer: the replacement invoice and the credit note that cancelled the old one).

**What `data` holds, per type.** The wire carries one `oneOf` variant per kind of row, told apart by
`type` (a discriminator with a many-to-one `mapping`; the export's `OrderTimelineExportEntry` has
the same variants over `OrderTimelineExportEntryBase`). Each variant's `data` is closed and required,
and is written out in `OrderTimeline*` of `src/modules/orders/openapi.yaml`; `TimelineEntryInput` is
derived from it, so a writer that passes the wrong `data` for its `type` fails to compile.

Money is a `DecimalAmount`. A code a sibling module owns (a refund's reason, a dispute's status, a
hold's reason) is a plain string whose description names the owner's enum: `orders` cannot
`$ref` a module that depends on it. `text` exists only on `status_overridden` and `note_added`.

A row holds ids, codes and numbers in `data`. Never a sibling's free text: `returns`' `note` and
`declineMessage`, `delivery`'s hold note are reaped on their own clocks, and a copy here would
outlive the original. The free text `orders` owns is an override's reason and a staff note (`text`).

**GDPR.**

- Rows live as long as the order, and go with it on a hard delete.
- `text` has its own clock, `NODE_ORDER_EVENT_TEXT_RETENTION_DAYS`, counted from the row's own
  instant and swept by `npm run job reap:orders`. The order's clock starts only at erasure or
  inactivity, so a live customer's text would otherwise never go. The row stays.
- An erased account loses its name on every row it made (`actor` unset), staff or buyer.
- The buyer's data export (`orderTimeline` section of `POST /account/export`) carries every row of
  their own orders, staff text included: the export is their data, the screen is a view. An `actor`
  appears only when it is the exporting account itself; which staff member wrote a row stays in the
  audit log (CJEU Pankki S, C-579/21). Returns, holds and the purchase hold follow the same rule.
- The buyer's own screen never shows `actor`: who at the shop did something is the shop's business.
- A staff note's text also goes with the order's erasure (`scrubBatch` unsets every row's `text`).

### Staff notes

Staff have somewhere on the order to record a call or an agreement (Shopify's staff-only comment,
WooCommerce's and Magento's private order notes): `POST /orders/{id}/timeline/notes` with
`{ "text": "..." }` (1 to 2000 characters), and a note box above the timeline on the order page for
holders of `update:Order`.

| Rule        | What it does                                                                                                                                                                           |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Answer      | `201` with the `note_added` entry and `Location: /orders/{id}/timeline/notes/{entryId}`, the URI of its `DELETE`. The entry's `id` is the timeline row's own id                        |
| Audience    | `staff`: the buyer's timeline never lists it. It is the buyer's data, so `POST /account/export` carries it, without its author                                                         |
| At rest     | `text` is AES-GCM under the PII key ring, bound to the order id (`orders:timeline-note:<orderId>`). `appendTimeline` encrypts, the presenter decrypts; `reencrypt` walks it too        |
| Withdrawing | `DELETE .../notes/{entryId}` unsets the text in one conditional write; the row stays, without text (GDPR Art. 16 and 17). A second call, a non-note row or another order's id is `404` |
| Audit       | `admin.order.note_added` and `admin.order.note_deleted`: the entry id and the text's LENGTH, never the text                                                                            |
| Budget      | `NODE_ORDER_NOTE_RATE_LIMIT_MAX` per account, after the permission check                                                                                                               |
| Text clock  | `NODE_ORDER_EVENT_TEXT_RETENTION_DAYS`, like every other `text`                                                                                                                        |

The form tells the writer that customers do not see a note on their order but receive it if they ask
for their data, and not to put phone numbers, addresses or health details in it.

Not built: `email_sent`. Mails are fire-and-forget (`enqueueEmail` never rejects), so a truthful row
would mean moving every mail call inside the sender's transaction, and it would still only say
"queued". A mailer-side log with the provider's delivery status is the honest shape, if it is ever wanted.

## Read next

- [orders](./orders.md) — the module's own page
