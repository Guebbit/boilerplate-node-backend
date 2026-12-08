---
type: concept
audience: [developer]
---

# inventory

The only writer of stock in the application.

::: tip At a glance
**Owns** — the stock counters (its own `stocklevels` collection), the reservation lifecycle,
and the ledger that explains both.
**Depends on** — [`products`](./products.md), whose settings (sale flags, backorder switch, dates)
decide the availability this module tells shoppers. The level is the only place stock lives.
**Breaks if you change** — any transition's conditional claim. It is what makes each one exactly-once.
:::

## Its neighbourhood

<!-- module-graph:inventory:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    inventory["inventory<br/><i>this module</i>"]
    cart["cart"]
    delivery["delivery"]
    orders["orders"]
    products["products"]
    returns["returns"]
    shop["shop"]
    shop_tasks["shop-tasks"]
    stock_alerts["stock-alerts"]

    cart --> inventory
    delivery --> inventory
    orders --> inventory
    returns --> inventory
    shop_tasks --> inventory
    stock_alerts --> inventory
    inventory --> products
    inventory --> shop
    products -. "product.created" .-> inventory
    products -. "product.deleted" .-> inventory
    products -. "product.terms_changed" .-> inventory
    inventory -. "inventory.backorder_allocated" .-> delivery
    inventory -. "inventory.reservation_expired" .-> orders
    inventory -. "inventory.hold_orphaned" .-> shop_tasks

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class cart,orders,products core;
    class delivery,returns,shop,shop_tasks,stock_alerts supporting;
    class inventory centre;
```

<!-- module-graph:inventory:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule                   | Set                   | `guest` | `unverified` | `customer` | `manager` | `warehouse` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                       |
| ---------------------- | --------------------- | ------- | ------------ | ---------- | --------- | ----------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ---------------------------------------------------------------------------------------------------------- |
| `read:StockLevel`      | `InventoryDisplay`    | —       | —            | —          | ✅        | ✅          | —         | —        | —           | ✅      | —          | ✅         | Read stock levels and the movements behind them.                                                           |
| `create:StockMovement` | `InventoryManagement` | —       | —            | —          | —         | ✅          | —         | —        | —           | ✅      | —          | ✅         | Record a receipt or an adjustment. Stock never moves without one.                                          |
| `update:StockLevel`    | `InventoryManagement` | —       | —            | —          | —         | ✅          | —         | —        | —           | ✅      | —          | ✅         | Edit a product's stock level, i.e. set its preorder limit. The counters move only through stock movements. |
| `sweep:StockLevel`     | `InventorySweep`      | —       | —            | —          | —         | —           | —         | —        | —           | ✅      | —          | ✅         | Clear expired reservation holds. The expiry tick, not a role's own tool.                                   |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key can be minted with the rule (a tier without an api-keys module mints none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

The counters live in this module's own `stocklevels` collection — one row per product, written
only by `applyTransition`, beside the ledger row that explains every move. `products` holds no
stock at all: a shopper reads availability from this module ([below](#the-availability-reads)).
**Every change to a stock count is a transition here.**

A new product's stock level arrives as `product.created` through the outbox, which delivers at
least once. `openLevel` inserts the row at zero and books nothing, so a redelivery finds it and
changes nothing. A product has no stock until a receipt gives it some: `POST /inventory/levels/{productId}/receive` is
the only transition that creates units, so every unit has a ledger row and a caller holding
`create:StockMovement`.

Every transition, who calls it, which counters it moves and which ledger `reason` it writes is one
table, in [Reservations](./inventory-reservations.md#counters-and-ledger-reasons). The stocktake `adjust` and
`restockReturnedLines` (goods a customer sent back are received: the returned lines go back on `onHand`,
one `restock` movement each) are this module's.

::: warning Exactly-once, by construction
Each transition claims the reservation's status **conditionally**, so a cancel racing the sweep — or
a provider webhook delivered twice — resolves to exactly one winner. That conditional claim is the
correctness of this module; there is no lock anywhere else holding it up.
:::

A paid order always commits its hold. `commitForOrder` or `shipForOrder` finding no hold to claim is
either a benign replay (already `committed` or `shipped`) or an incident — see
[Reservations](./inventory-reservations.md#orphaned-hold) for
which is which, and what gets recorded.

The ledger is not a reaction to a counter change, it is half of one. `stockmovements` rows are
written by the same call that moves the counter, which is why there is no `product.stock_moved`
event: with one, every mover would have to remember to announce on every path, rollback paths
included. A counter change nobody recorded is a corrupt audit trail, not a smaller feature.

Reads go through `availableFor`: one batched ledger read that [`cart`](./cart.md) uses for its
stock flags and its checkout, so a line never reads as fitting and then fails at the hold. For a
product that is a preorder the caller says so, and the read answers with what is left of its
allowance instead of the shelf.

Deleting this module leaves a shop that cannot sell. That is the honest consequence of owning
something.

## Why `products` holds no stock {#why-products-holds-no-stock}

The product record carries no stock counts, and no copy of them. Three shapes were weighed for how
a shopper still learns whether a product can be bought:

1. **A separate availability read, answered here.** Chosen
   ([below](#the-availability-reads)): the product answer carries details, which change on an edit,
   and the stock signal is its own read with its own short cache, so a busy product stops having
   its details re-read on every sale.
2. **`products` imports this module and reads live.** Rejected: a live cross-collection read at
   catalogue-read time is a join in every way that matters, just not spelled `$lookup`.
3. **`products` keeps a maintained projection of the counters.** Tried first, then removed: every
   stock write had to push the copy, a failed push left it lying until the next move, and the copy
   needed a version to stop a late snapshot overwriting a newer one.

A caller that moves several products at once (a multi-line checkout, a hold's release) clears them
in one batch. A payment that serves a preorder moves counters inside the payer's transaction, where
a cache delete cannot roll back, so it announces `inventory.backorder_allocated` (and a payment on a
released hold that takes its units again, `inventory.stock_retaken`, see
[why](./inventory-reservations.md#money-can-land-on-a-released-hold-take-the-units-again)) and this
module deletes the entry once the commit has landed. A plain payment moves no counter, so it
announces nothing.

Write order matters and is deliberate: the counter and its ledger row commit first, as
`applyTransition` does it — the transition IS the source of truth the moment it commits. The
delete that follows never rejects and is never a reason to fail a transition that already
committed; the entry's own 60 seconds bounds one that did not land.

The same call deletes each product's `availability:<id>` entry, the one cache a stock move makes
stale: every stock write (receipt, adjustment, hold, release, both sweeps, a return's restock) ends
in `forgetAvailability`, so one call covers routes, jobs and webhooks alike. It clears nothing in the
`products` response cache, because the product answer carries no stock. `GET /products/:id` is
`browserRevalidate`, so a browser checks first instead of keeping the page for an hour — see
[Redis cache](../understand/redis-cache.md).

One consequence worth naming: this module imports `products` (for a shortfall's title, and for the
terms the availability read judges). Only `products → inventory` would be a cycle, and nothing
creates it.

## The availability reads {#the-availability-reads}

What a shopper is told about a product's stock, in Google Merchant's words: `availability`
(`in_stock`, `out_of_stock`, `preorder`, `backorder`), with the last two `availabilityDate`, and
`quantityAvailable`, how many can be bought now (Shopify's `ProductVariant.quantityAvailable`).
This module answers it under the catalogue's URL, through its own router mounted at `/products`
(the pattern of `payments` serving `/orders/{id}/payments`):

| Request                                | Answer                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `GET /products/{id}/availability`      | one product; an unknown or hidden one is a `404`, as for `/{id}`               |
| `GET /products/availability?id=a&id=b` | many, at most 100 ids (a 101st is a `422`); unknown or hidden ids are left out |

The rule that turns settings and counts into a value is `availabilityOf` in the `products` domain
(`out_of_stock` covers every "cannot be ordered": sold out, not on sale, a preorder whose allowance
is full). `availabilityDate` is the release day of a preorder, or the restock day of a backorder,
or `BACKORDER_PROMISE_DAYS` from today when it names none.

`quantityAvailable` is the shelf, plus the room left under the backorder cap while the product is
open to backorder; only the room for a preorder. It is `0` exactly when the answer is `out_of_stock`
(not on sale included), and **absent when there is no limit** (an uncapped backorder; `Infinity` is
never served). The raw `onHand` and `reserved` stay behind `read:StockLevel`. The rule, with the
judging order, is `availabilityOf` and `shared/cases/availability.cases.yaml`. The cart reads the same
judgement uncached (`liveAvailabilityOf`), so a clamp never works from a number a stock move has changed.

```mermaid
flowchart LR
    R["GET availability"] --> M{"MGET<br/>availability:&lt;id&gt;"}
    M -->|hit| F["filter per caller<br/><i>read:Product</i>"]
    M -->|miss| B["level + product<br/>availabilityOf"] --> S["store 60 s"] --> F
    F --> A["answer"]
    W1["every stock move<br/><i>forgetAvailability</i>"] -.->|delete| M
    W2["product.terms_changed<br/>product.deleted"] -.->|delete| M
```

**One Redis entry per product, `availability:<id>`, 60 seconds, no tags.** A batch reads every entry
at once, computes only the missing ones and stores each under its own key, so id order and
duplicates do not matter and the language is not part of the key. This module owns the whole cache:

- **Stock moves** delete the key in the funnel every stock write ends in, for every id it is given.
- **Edits to the product** reach it through `product.terms_changed` (a change to `purchasable`,
  `allowBackorder`, `active`, `releaseDate` or `restockDate`, and a restore) and `product.deleted`,
  both outbox events, so the delete lands when the relay delivers them, not at commit.
- **The 60 seconds** covers what nothing announces: a release or restock date passing, and the
  shop's calendar day turning over. A read in flight can still store an old answer after a delete,
  for at most those 60 seconds.

The entry holds the product's `active` and `deletedAt`, because the cache has no caller in its key:
after the read, each caller is judged with `read:Product`, so a guest never gets a hidden product
from a hit and staff (`display:Product`) do. The browser always re-checks: `public, no-cache` and an
ETag, so an unchanged answer is a `304`.

Mount order matters here and nowhere else in the app. `products` mounts `/:id`, which would read
the word `availability` as an id and answer `404`, so `inventory` must be mounted first. The
registry lists modules alphabetically, which gives that order, and
`tests/integration/availability-route-order.test.ts` fails if it ever flips.

## The pipeline

Checkout, an admin with a clipboard, and a received return move stock. Every one of them writes
the ledger in the same call that moves the counter.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 55}}}%%
flowchart LR
    CO["checkout · admin order create"] -->|reserveForOrder| H["held<br/><i>reserved+</i>"]
    H -->|"commitForOrder<br/><i>payment confirmed</i>"| P["paid<br/><i>no counter moves</i>"]
    P -->|"shipForOrder<br/><i>the parcel leaves</i>"| S["shipped<br/><i>onHand− reserved−</i>"]
    P -->|"releaseCommittedForOrder<br/><i>canceled before dispatch</i>"| B
    H -->|"releaseForOrder<br/><i>order canceled</i>"| B["back on the shelf<br/><i>reserved−</i>"]
    H -. "the sweep · hold timed out" .-> B
    B -. "inventory.reservation_expired" .-> OR["orders<br/><i>cancels the order</i>"]
    RC["admin receipt<br/><i>supplier delivery</i>"] -->|onHand+| L
    AD["admin adjustment<br/><i>stocktake</i>"] -->|"onHand ±"| L["stockmovements<br/><i>the ledger, written by the same call</i>"]
    S --> L
    P --> L
    B --> L

    classDef hold fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef done fill:#ccfbf1,stroke:#0f766e,color:#111827;
    classDef entry fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef ledger fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class H,P hold;
    class S,B done;
    class CO,RC,AD,OR entry;
    class L ledger;
```

## Reading the stock board

The admin low-stock gauge and the stock board both read `stocklevels` directly — paged, sorted
`{available: 1, _id: 1}` so the lowest-stock products come first with a stable tie-break — then
call `productService.findManyByIds`/`countPublic` for the titles and visibility to show alongside
each row. That is API composition, not a join: this module never asks `products` for a `$lookup`,
and `products` never asks this module to look inside `stocklevels`. Each side stays the only door
onto its own collection, at the cost of two calls instead of one aggregation.

The same two numbers the gauges export reach the observability overview as `inventory.lowStock` and
`inventory.unitsReserved`: this module declares them in its manifest, and the overview imports
nothing of it. See [What other modules add to the overview](./observability.md#overview-figures).

## Alert rules {#alert-rules}

This module's own rules are in its `alerts.yaml`, with their `promtool` cases in `alerts.test.yaml`; `npm run regenerate` joins them into the app rules ([Prometheus](../operate/prometheus.md#alert-rules)). Every threshold is a starting point: tune it to your traffic before trusting it. <!-- doc-paths:ignore -->

| Alert                      | What it means                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ReservationExpiryFailing` | `inventory_overdue_holds` (holds still open > 10 min past their deadline) stays above zero for 15 min; the sweep itself still succeeds, so `FrequentSweepStale` stays quiet |
| `PaidOrderWithoutHold`     | a paid or shipping order has no stock hold to settle: [runbook](../modules/inventory-reservations.md#orphaned-hold)                                                         |

## Read next

- [Reservations](./inventory-reservations.md) — the lifecycle and the sweep, in detail
- [`orders`](./orders.md) — what a reservation is attached to
- [`products`](./products.md) — where the counters physically live
- [Domain Layer](../understand/domain-layer.md) — the pure rules behind the transitions
- [Prometheus](../operate/prometheus.md) — the counters this module exports about itself
