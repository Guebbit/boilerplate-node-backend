---
type: concept
audience: [developer]
---

# Checkout

`POST /cart/checkout` — the one cart operation that writes to another module's collection, and the
only one where a race can cost a customer money.

::: tip At a glance
**Touches** — several sibling modules, in a fixed order, and the order is the correctness.
**Costs** — one order, one reservation, one emptied cart, one email — the confirmation, or the
bank-transfer instructions when that is the method chosen.
**Breaks if you change** — the sequence below, or the conditional cart clear at the end.
:::

## Why this page exists

[`cart`](./cart.md) declares more dependency edges than any other module, and every one of them is
here. Reading the manifest tells you _that_ checkout is a customer of several contexts; this page is
_why_, and in what order.

## The sequence

Everything that can refuse the checkout is resolved **before anything is written**. That is the
whole design: a bad address or an unknown shipping method costs nothing, because no stock has moved
and no order exists yet.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 26, 'rankSpacing': 40}}}%%
flowchart TD
    A["1 · load the account<br/><i>users</i>"] --> P["2 · validate the payment method<br/><i>payments — listPaymentMethods</i>"]
    P --> K["3 · the purchase hold<br/><i>orders — purchaseHoldOf</i>"]
    K --> Q["3 · the open-order cap<br/><i>orders — openUnpaidOrderIds</i>"]
    Q --> B["4 · resolve the shipping method<br/>a stored choice the basket no longer fits counts as none<br/><i>cart — effectiveShippingChoice</i>"]
    B --> C["5 · resolve the shipping address,<br/>only when a line ships to one<br/><i>addresses — addressService.forCheckout</i>"]
    C --> D["6 · join the lines against the catalogue and the stock ledger<br/><i>products; inventory — availableFor</i>"]
    D --> E["7 · evaluate the rules, the method/address<br/>requirement, then resolve the billing address<br/><i>cart/domain — evaluateShippingRequirement;<br/>addresses — addressService.forCheckout</i>"]
    E --> T["8 · the price check<br/>the total named in the request is the total now<br/><i>cart — expectedTotal</i>"]
    T --> F["9 · placeOrder<br/><i>orders — freeze lines, hold stock,<br/>invoice number, mint transfer reference, write</i>"]
    F --> H["10 · empty the cart, conditionally<br/><i>cart — on the __v it was read at</i>"]
    H --> I["11 · queue the email<br/><i>orders picks confirmation vs. transfer<br/>instructions off the order's paymentMethod</i>"]

    R["refuse — nothing written"]
    A -.->|"no account"| R
    P -.->|"method not offered"| R
    K -.->|"on hold:<br/>409 CART_PURCHASE_HOLD<br/>with until, reason, note"| R
    Q -.->|"cap reached"| R
        C -.->|"not the caller's address;<br/>or an addressId sent when<br/>nothing ships to an address"| R
    D -.->|"product gone"| R
    E -.->|"rule says no; a physical basket<br/>with no method, or an address-requiring<br/>method with none; a ship-to country<br/>not served (422); no billing address<br/>to use"| R
    T -.->|"the total moved:<br/>409 CART_TOTAL_CHANGED<br/>with both totals"| R
    F -.->|"stock gone"| R

    L["lost the race — nothing committed"]
    H -.->|"__v moved"| L
    L -->|"the order's transaction aborts,<br/>the hold is given back"| M["409"]

    classDef read fill:#ccfbf1,stroke:#0f766e,color:#111827;
    classDef write fill:#ede9fe,stroke:#7c3aed,color:#111827;
    classDef bad fill:#fee2e2,stroke:#b91c1c,color:#111827;
    class A,P,K,Q,B,C,D,E,T read;
    class F,H,I write;
    class R,L,M bad;
```

Steps 1–8 are reads and refusals — genuinely checkout's own job: deciding whether this basket, this
account and these addresses are allowed to become an order at all. Step 5 resolves a SHIPPING
address only when a line ships to one — a physical basket under a method whose `requiresAddress` is
true. A digital-only basket and `pickup` ship to nobody, so neither even asks the address book for
the caller's default; an explicit `addressId` sent for them is refused
(`CART_ADDRESS_NOT_APPLICABLE`) rather than silently dropped, so an order never freezes an address
that means nothing. Step 7 also carries the shipping
requirement: any `requiresShipping: true` line needs a method (`CART_SHIPPING_METHOD_REQUIRED`
otherwise), and once a method is chosen, `ShippingMethod.requiresAddress` says whether it also needs
an address (`CART_ADDRESS_REQUIRED` otherwise) — a digital-only basket needs neither. A shipping
address in a country outside `NODE_SHIP_TO_COUNTRIES` is refused with a 422
`CART_SHIP_TO_COUNTRY_NOT_SUPPORTED`. It then
resolves the BILLING address, which every order carries because the invoice prints it as the buyer's
(EU VAT Directive Art. 226): the entry `billingAddressId` names, else "same as shipping" when a
shipping address was resolved, else the book's default — and with none of those the checkout is
refused (`CART_BILLING_ADDRESS_REQUIRED`). Billing is not held to `NODE_SHIP_TO_COUNTRIES`; an invoice
may go anywhere. This is the Shopify model: the order's `billingAddress` always, its
`shippingAddress` only when something travels. Step 4 reads the
cart's stored choice through the same rule `GET /cart` uses (`effectiveShippingChoice`): a choice
that is not among the basket's fitting options (gone digital-only, lost its last physical line,
outgrown the method's weight range) counts as none, so a leftover choice never refuses a basket it
no longer describes; a physical basket left with none is refused at step 7. Checkout also forgets
the stored choice once the order stands. The free-shipping line is priced on the whole basket,
digital lines included, by the one function (`shippingPriceFor`) the cart's quote and the order's
charge both call. **Step 9 is not checkout's write —
it's checkout handing everything it resolved to [`orders`'](./orders.md) `placeOrder`**, the one
function every order (this checkout, the admin's own `POST /orders`) is written through. Checkout
never freezes a line or allocates an invoice number itself; it
only decides whether the attempt should happen, then reads the verdict `placeOrder` hands back.
Steps 10–11 are checkout's own again: clearing the cart is what makes the race in the next section
possible, and only checkout knows which basket it was clearing.

## What crosses each edge

| Module                        | Edge                 | What checkout actually asks for                                                                                                                                           |
| ----------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`users`](./users.md)         | `conformist`         | The account record. An order records the address it was placed from, so a checkout for an account that no longer exists is the one cart operation that can still 404.     |
| [`payments`](./payments.md)   | `customer-supplier`  | `listPaymentMethods` — the same list `GET /payments/methods` answers, so checkout and that endpoint can never disagree about what this deployment offers.                 |
| [`delivery`](./delivery.md)   | `published-language` | `findShippingMethod` and `priceShipping` — pure functions. The cart never learns that a shipment record exists.                                                           |
| [`addresses`](./addresses.md) | `customer-supplier`  | `addressService.forCheckout` — the addresses this order ships to and is invoiced to. The address CRUD stays behind that module's routes.                                  |
| [`products`](./products.md)   | `conformist`         | Catalogue documents, read as they are, to price lines.                                                                                                                    |
| [`inventory`](./inventory.md) | `published-language` | `availableFor` — how much can be sold, read from the ledger rather than the catalogue's cached copy, to pre-flight availability.                                          |
| [`shop`](./shop.md)           | `published-language` | `shopCurrency` and `shipToCountries` — the currency the cart is priced in and the countries a checkout may ship to. The shop's settings stay behind that module's barrel. |
| [`orders`](./orders.md)       | `customer-supplier`  | `placeOrder` — the one function every order is written through, admin's own `POST /orders` included — and `openUnpaidOrderIds` for the open-order cap.                    |

::: tip The basket is mapped, not handed over
`inventory` is given product ids and quantities, nothing else: checkout asks `availableFor` with
ids, and `placeOrder` takes the hold with ids and quantities. Mapping the lines rather than passing
the whole basket is what keeps `inventory` from ever learning what a cart is.
:::

## Which lines are refused, and as what

Checkout judges every line against the ledger (the cart's internal precedence rule, `domain/availability.ts`) and
refuses everything the shopper cannot buy as it stands. The code depends on the case, so a client can
word each one differently:

| The line                                                  | Error code                 | Status | `details.lines[]` carries                                            |
| --------------------------------------------------------- | -------------------------- | ------ | -------------------------------------------------------------------- |
| the product is hidden, or deleted and not yet pulled      | `CART_PRODUCT_UNAVAILABLE` | 409    | `productId`, `title` (absent for a hard-deleted product)             |
| off sale, sold out, or asking for more than can be bought | `CART_INSUFFICIENT_STOCK`  | 409    | `productId`, `title`, `requested`, `quantityAvailable` (0 when none) |

`quantityAvailable` is the shopper's number ([cart](./cart.md#stock-checked-in-three-places)), so the
client caps the line to it; the refusal carries the same four fields for a customer and for staff, and
`ORDER_INSUFFICIENT_STOCK` (an admin-created order) the same ones.

A `backorder` line passes too: `reserveForOrder` takes the shelf units there are and claims the rest against the cap in one transaction ([the spill](./inventory-reservations.md#backorders)), and the order freezes `backorderedQuantity` and `promisedAt` (the product's `restockDate`, else the day it was placed plus 30 days) on the line before it is written. A `preorder` line passes: it claims the product's allowance when the order is placed, not a shelf
unit, and the order freezes `preorder` and the promised `releaseDate` onto the line. An off-sale product is "stock 0", so it joins the stock refusal with `quantityAvailable: 0`. A removed
line outranks the rest: one hidden line answers `CART_PRODUCT_UNAVAILABLE` even when another line is also short. Every refusal is a 409: the request conflicts with the product's current state, whether it is gone or only short.
`CART_INSUFFICIENT_STOCK` lists every refused line at once (the pre-flight; the reserve, when a race takes the last unit between the pre-flight and the hold, lists the one it refused, read back at that moment), each with how many can be bought.

## The price check

The request names `expectedTotal`, the total the buyer was shown right before the press (EU Directive
2011/83 Art. 8(2) binds the order to it). The check runs last of the refusals, after stock, shipping
and billing: a basket with a fixable problem is told that first, and nothing is held until the total is
settled. It prices the basket exactly as `GET /cart`'s summary and the order do (`orderTotal`, in minor
units, so two totals compare as integers). A mismatch of amount or currency answers `409`
`CART_TOTAL_CHANGED` with `details.expected` and `details.actual`; the screen shows the new total and the
buyer confirms by sending it back. The cart's own version cannot do this job: a catalogue price change
does not bump it.

`GET /cart` answers the number to send: `summary.totalPrice` with `summary.currency`, which is the
`expectedTotal` `{ amount, currency }` the checkout compares. A client echoes them and holds no table
of currency exponents.

The field is required by the contract, so a client that did not show a total cannot place an order. The
service itself tolerates a call without one (the tests that are not about the price), because only the
HTTP edge is the buyer's.

## The race, and why it is a 409

Read cart → write order → empty cart is three statements. Were the cart write unconditional,
nothing would tie the third to the first:

> Two parallel `POST /cart/checkout` would both read the same lines, both write an order, and both
> empty an already-empty cart. One cart, two orders, the customer charged twice. **A
> double-clicked button is enough to reach it.**

So the cart is emptied **conditionally, on the `__v` it was read at**, and that write is what
decides the race — exactly one of the two matches.

That clear runs **inside the order's own transaction**, together with the order and its
`order.created` outbox row: they commit together or not at all. The loser's transaction aborts, so
there is no order to delete and no event announcing one; only the stock hold (taken before, outside
the transaction) is given back, and the answer is `409`. A clear that throws aborts the same way, so
a retry never finds a second order.

::: warning The ordering is deliberate, in both directions
The clear commits with the order rather than before it: a cart emptied without an order is a
customer's basket silently thrown away, and an order written without the cart emptied is the
double charge.

And the `409` is deliberate rather than a retry. The loser's cart is empty and its lines are on the
winner's order — the request has been **superseded, not defeated**. Re-running it would produce
"empty cart" anyway.
:::

## The checkout budget

`POST /cart/checkout` has a budget of its own: `NODE_CHECKOUT_RATE_LIMIT_MAX` (10 per window, per
**account**, audited as `security.rate_limit_hit`), answering `429` through the shared envelope.
Every attempt counts, refused or placed, a 409 included: a refused one still read the basket and the stock, and a
placed one holds stock, burns an order number, sends a mail and wipes the products cache, so a loop
of them is the cheap half of a denial of inventory. It sits after the permission check (a refused
caller spends nothing) and before the idempotency ledger (a replay still counts). During a Redis
outage it counts in this process instead of switching off — see
[the rate-limit budgets](../understand/security.md#when-the-limits-redis-is-down).

## The analytics pair

`checkout_completed` and `checkout_failed` are emitted here rather than from
[`orders`](./orders.md), because a name belongs to the code that emits it. Delete this module and
the two outcomes leave the funnel with the endpoint that produced them.

`cart_checkout_total`, labelled by outcome, is the most revenue-critical counter in the
application: a rising failure ratio means money is not being taken, and it warrants a page rather
than a dashboard glance.

## Read next

- [`cart`](./cart.md) — the module this belongs to
- [`orders`](./orders.md) — the status machine a checkout drops an order into
- [Reservations](./inventory-reservations.md) — what the hold in step 9 actually is
- [Request Flow](../understand/request-flow.md) — how a request reaches a service at all
- [Product Analytics](../understand/analytics.md) — the funnel these two events sit in
