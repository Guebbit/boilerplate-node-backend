---
type: concept
audience: [developer]
---

# Modules

One page per domain, top to bottom. This is the **vertical** cut through the codebase; the rest of
this site is the horizontal one.

::: tip Which section answers which question

| You want                                                   | Read                                  |
| ---------------------------------------------------------- | ------------------------------------- |
| What this domain does for the _business_, without the code | [Demo Shop](../use-the-shop/start.md) |
| What a module _is_, and the rules every one obeys          | [Theory](../understand/start.md)      |
| What **this** domain does, end to end                      | a page in this section                |
| How a mechanism works, in general                          | [Tools](../understand/tool-map.md)    |
| The contract-first workflow                                | [API](../build/api-contracts.md)      |
| "I landed on a filename"                                   | [Files](../reference/start.md)        |
| :::                                                        |

The division is one rule: **a horizontal page owns a mechanism, a module page owns a decision.**
[Audit logs](./audit-logs.md#audit-events) explains what an audit action is; the
[`cart`](./cart.md) page lists which two cart writes and links back. Neither says the other's half.

The test that keeps it honest is the one this architecture is already built on — delete
`src/modules/cart/` and exactly one page in this site dies with it. Every other page loses a link
and nothing else.

## The map

Every arrow is a real `import` across a module boundary, through the target's `index.ts`. Read it
top to bottom: the leaves at the bottom are depended on by everyone and depend on nobody, which is
what makes them safe to change last and dangerous to change carelessly.

::: tip Generated, not drawn
The diagram and table below are produced by `npm run regenerate`, which reads the graph
`dependency-cruiser` already builds for `npm run check` — so they cannot drift from the
imports they describe. `npm run check` fails `npm run complete` when they have. Everything
outside the markers, including the warning below, is written by hand.
:::

<!-- module-graph:start -->

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 26, 'rankSpacing': 52}}}%%
flowchart TD
    access
    account
    addresses
    analytics
    antibot
    api_keys["api-keys"]
    audit_logs["audit-logs"]
    browser
    cart
    delivery
    inventory
    invoicing
    locales
    notes
    notifications
    observability
    orders
    payments
    products
    returns
    shop
    shop_tasks["shop-tasks"]
    site
    sitemap
    stats
    stock_alerts["stock-alerts"]
    tasks
    users
    webhooks
    wishlist
    zammad

    account --> access
    account --> users
    api_keys --> access
    api_keys --> account
    api_keys --> users
    audit_logs --> access
    cart --> addresses
    cart --> delivery
    cart --> inventory
    cart --> orders
    cart --> payments
    cart --> products
    cart --> shop
    cart --> users
    delivery --> inventory
    delivery --> orders
    delivery --> products
    delivery --> shop
    inventory --> products
    inventory --> shop
    invoicing --> browser
    invoicing --> orders
    invoicing --> payments
    invoicing --> shop
    invoicing --> site
    notifications --> access
    notifications --> tasks
    notifications --> users
    notifications --> webhooks
    observability --> audit_logs
    orders --> account
    orders --> inventory
    orders --> products
    orders --> shop
    orders --> site
    orders --> users
    payments --> orders
    payments --> shop
    products --> shop
    returns --> delivery
    returns --> inventory
    returns --> orders
    returns --> payments
    returns --> shop
    shop --> site
    shop_tasks --> cart
    shop_tasks --> delivery
    shop_tasks --> inventory
    shop_tasks --> notifications
    shop_tasks --> orders
    shop_tasks --> payments
    shop_tasks --> products
    shop_tasks --> returns
    shop_tasks --> shop
    shop_tasks --> stock_alerts
    shop_tasks --> tasks
    shop_tasks --> wishlist
    sitemap --> products
    stats --> invoicing
    stats --> orders
    stats --> payments
    stats --> returns
    stats --> shop
    stock_alerts --> inventory
    stock_alerts --> products
    stock_alerts --> users
    tasks --> access
    tasks --> account
    tasks --> users
    users --> access
    wishlist --> cart
    wishlist --> products
    zammad --> account
    zammad --> tasks
    zammad --> users

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef isolated fill:#f4f4f5,stroke:#a1a1aa,color:#52525b,stroke-dasharray:4 3;
    class cart,orders,products core;
    class addresses,delivery,inventory,invoicing,notifications,payments,returns,shop,shop_tasks,stats,stock_alerts,wishlist supporting;
    class access,account,api_keys,audit_logs,browser,observability,site,sitemap,tasks,users,webhooks,zammad generic;
    class analytics,antibot,locales,notes isolated;
```

|                 | Reaches                                                                                                            | Reached by                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `orders`        | account, inventory, products, shop, site, users                                                                    | cart, delivery, invoicing, payments, returns, shop-tasks, stats                              |
| `shop-tasks`    | cart, delivery, inventory, notifications, orders, payments, products, returns, shop, stock-alerts, tasks, wishlist | —                                                                                            |
| `shop`          | site                                                                                                               | cart, delivery, inventory, invoicing, orders, payments, products, returns, shop-tasks, stats |
| `cart`          | addresses, delivery, inventory, orders, payments, products, shop, users                                            | shop-tasks, wishlist                                                                         |
| `products`      | shop                                                                                                               | cart, delivery, inventory, orders, shop-tasks, sitemap, stock-alerts, wishlist               |
| `users`         | access                                                                                                             | account, api-keys, cart, notifications, orders, stock-alerts, tasks, zammad                  |
| `inventory`     | products, shop                                                                                                     | cart, delivery, orders, returns, shop-tasks, stock-alerts                                    |
| `delivery`      | inventory, orders, products, shop                                                                                  | cart, returns, shop-tasks                                                                    |
| `payments`      | orders, shop                                                                                                       | cart, invoicing, returns, shop-tasks, stats                                                  |
| `returns`       | delivery, inventory, orders, payments, shop                                                                        | shop-tasks, stats                                                                            |
| `access`        | —                                                                                                                  | account, api-keys, audit-logs, notifications, tasks, users                                   |
| `account`       | access, users                                                                                                      | api-keys, orders, tasks, zammad                                                              |
| `invoicing`     | browser, orders, payments, shop, site                                                                              | stats                                                                                        |
| `tasks`         | access, account, users                                                                                             | notifications, shop-tasks, zammad                                                            |
| `notifications` | access, tasks, users, webhooks                                                                                     | shop-tasks                                                                                   |
| `stats`         | invoicing, orders, payments, returns, shop                                                                         | —                                                                                            |
| `stock-alerts`  | inventory, products, users                                                                                         | shop-tasks                                                                                   |
| `api-keys`      | access, account, users                                                                                             | —                                                                                            |
| `site`          | —                                                                                                                  | invoicing, orders, shop                                                                      |
| `wishlist`      | cart, products                                                                                                     | shop-tasks                                                                                   |
| `zammad`        | account, tasks, users                                                                                              | —                                                                                            |
| `audit-logs`    | access                                                                                                             | observability                                                                                |
| `addresses`     | —                                                                                                                  | cart                                                                                         |
| `browser`       | —                                                                                                                  | invoicing                                                                                    |
| `observability` | audit-logs                                                                                                         | —                                                                                            |
| `sitemap`       | products                                                                                                           | —                                                                                            |
| `webhooks`      | —                                                                                                                  | notifications                                                                                |
| `analytics`     | —                                                                                                                  | —                                                                                            |
| `antibot`       | —                                                                                                                  | —                                                                                            |
| `locales`       | —                                                                                                                  | —                                                                                            |
| `notes`         | —                                                                                                                  | —                                                                                            |

<!-- module-graph:end -->

A module that nothing reaches and that reaches nothing is drawn detached, as the grey dashed nodes
are. Deleting one takes exactly one folder and one page with it.

Mutual awareness without a cycle is the shape worth noticing. `products` is reached by many modules
and reaches only `shop` — a deleted product still has to leave every cart and wishlist, and that half
travels back as a **domain event** (`product.deleted`) rather than as an import. Same for
`inventory.reservation_expired` from `inventory` to `orders`. A user's hard delete travels the other
way, as a `personalData.erase` hook each module declares and `users` runs in one transaction. The arrows above stay
one-way because the return path is the event bus; see [Events & Logging](../understand/events-and-logging.md).

::: warning Not every coupling is an arrow
This graph is derived from `import` statements, so it shows only the coupling the compiler can see.
Three kinds in this repo are real and invisible here, and each is written down in the docblock at
the top of the relevant `module.ts` because nothing mechanical can find them:

- **A shared fact.** `account` and `users` share the actual User record between them — a genuine
  single document, not a mirrored pair. (Stock is not one: `inventory` owns `onHand` and `reserved`
  in its own `stocklevels` collection and `products` holds no copy.)
- **A name, not a symbol.** `observability` reads every domain's counters by string off the shared
  metrics registry, deliberately, so it can report on domains it may not import. Rename a counter
  and this compiles, lints and passes — and the dashboard goes flat.
- **Schema in the database.** `audit-logs` enforces its retention window with a TTL index, not with
  code. Its window is an env var, so changing it is a `db:sync` away — never a restart.

This is the reason those couplings are recorded as **prose next to the imports** rather than as a
typed field. A manifest field reconciled against the import graph could not express any of the
three: an edge no import backed would be rejected as stale.
:::

## Every module

Grouped by tier (the `tier:` tag in each module's own `module.yaml`): the **core** every
deployment keeps, then the **demo shop** that `npm run demo:remove` deletes. Which of the two a
module is, is an enforced fact rather than a label —
[Core and shop](../understand/strategic-ddd.md#4a-core-and-shop). The subdomain each one
belongs to (core, supporting, generic) is the colouring of the map above, and is defined in
[Strategic DDD](../understand/strategic-ddd.md).

::: tip Generated, not listed
The list below is produced by `npm run regenerate` from each module's `module.yaml`
(its tier tag, `summary`) and the pages beside this one, the same way the sidebar is. A new module
appears here by declaring them.
:::

<!-- module-list:start -->

### Core

Ships with every deployment, whatever the project becomes.

- [`access`](./access.md) — Headless. The tenant and membership model every role check reads, owned apart from account and users so neither has to.
- [`account`](./account.md) — Who is making this request: signup, login, sessions, two-factor, OAuth and the account lifecycle. Deeper: [OAuth](./account-oauth.md), [OAuth registration, outcomes and endpoints](./account-oauth-flow.md), [Proving an address, deletion and data export](./account-proof-and-export.md), [Sessions](./account-sessions.md), [Cookie mode and where sessions live](./account-sessions-cookie.md), [JWT mode: tokens, keys and claims](./account-sessions-jwt.md), [Freshness and step-up](./account-sessions-step-up.md), [Two-factor authentication](./account-two-factor.md).
- [`antibot`](./antibot.md) — The human-challenge port, and the endpoint that tells a frontend which provider is active.
- [`api-keys`](./api-keys.md) — Long-lived programmatic credentials, scoped to the same permission model a session uses.
- [`audit-logs`](./audit-logs.md) — Owns the audit trail; the read endpoint is its own, the platform operator's view lives in observability.
- [`locales`](./locales.md) — Language discovery and the API's own message dictionary.
- [`notes`](./notes.md) — The module to copy when starting a new domain, and the anchor of the core tests: a small note with a draft, published, archived life. It SHOULD stay standalone (no dependency either way) and SHOULD NOT change shape lightly.
- [`observability`](./observability.md) — Health, metrics, the platform operator's audit read and the SSE stream.
- [`site`](./site.md) — Who runs the site: the operator identity `GET /config` publishes and invoices and order mails print.
- [`users`](./users.md) — Admin-side user management; the self-service half is account. Deeper: [Sibling doors and erasure](./users-siblings-and-erasure.md).
- [`webhooks`](./webhooks.md) — Outbound event delivery to a subscriber's own URL. Deeper: [Webhook delivery, switches and updates](./webhooks-delivery.md).

### Demo shop

The pet-supply e-commerce domain this boilerplate demos itself with, and the staff-work, notification and analytics modules that serve it. Nothing in the core may depend on it, and `npm run demo:remove` deletes it.

- [`addresses`](./addresses.md) — The address book, its own module so the cart's checkout can reach it without importing account.
- [`analytics`](./analytics.md) — The relay a browser uses to report browsing events (a product viewed, a search made) once the visitor has agreed to be measured.
- [`browser`](./browser.md) — The one headless Chromium the app owns: it turns our own HTML into a PDF for the modules that print.
- [`cart`](./cart.md) — One document per user, and checkout, the transaction the whole shop turns on. Deeper: [Checkout](./cart-checkout.md).
- [`delivery`](./delivery.md) — Shipping rates as pure rules, fulfillment orders, the staff doors that cut a shipment, record its arrival, report it lost and hold or release a fulfillment order, and what a late preorder owes its buyer. Deeper: [Cutting, shipping and delivering](./delivery-acts.md), [Lost shipments and replacements](./delivery-lost-and-replaced.md), [Fulfillment orders and shipments](./delivery-records.md).
- [`inventory`](./inventory.md) — The only writer of stock in the application. Deeper: [Reservations](./inventory-reservations.md), [Orphaned holds and the ledger](./inventory-reservations-orphaned-holds.md), [Preorders and backorders](./inventory-reservations-preorders-and-backorders.md).
- [`invoicing`](./invoicing.md) — Frozen invoice and credit-note documents, issued from payment and refund events.
- [`notifications`](./notifications.md) — A per-user inbox: messages that stay until the owner deletes them, fed by domain events and pushed live over SSE.
- [`orders`](./orders.md) — What a checkout produces: its status machine, its totals and its invoice link. Deeper: [Creating an order, exports and mails](./orders-creation-and-exports.md), [Order status and timeline](./orders-status-and-timeline.md), [Withdrawal window, purchase hold and shop identity](./orders-withdrawal-and-hold.md).
- [`payments`](./payments.md) — An order's money, behind a provider port. Deeper: [Disputes and writing an adapter](./payments-disputes-and-adapters.md), [Offline and bank-transfer payments](./payments-offline.md), [The provider port](./payments-provider-port.md), [Refunds and refund failures](./payments-refunds.md), [How a payment settles](./payments-settlement.md), [The staff Payments page, mails and retention](./payments-staff-and-retention.md).
- [`products`](./products.md) — The catalogue, its search surface and its cache. Deeper: [Product states and backorder](./products-states.md).
- [`returns`](./returns.md) — Sending goods back, including the EU withdrawal button. Deeper: [Remedies for a return](./returns-remedies.md), [Declining, closing and cancelling a return](./returns-statuses-and-cancellation.md), [The withdrawal button and its deadlines](./returns-withdrawal.md).
- [`shop`](./shop.md) — The shop itself: its time zone, where goods come back to, what it ships to, and the one currency it trades in.
- [`shop-tasks`](./shop-tasks.md) — The shop's side of the helpdesk: opens a to-do for each payment, stock or delivery situation that needs a person, writes the buyer's messages and the staff's work notices, and sends the staff digest. Deeper: [Shop-tasks notices, digest and badge](./shop-tasks-notices.md), [Shop to-dos by situation](./shop-tasks-todos.md).
- [`sitemap`](./sitemap.md) — sitemap.xml for search engines: the shop pages and every public product, once per language.
- [`stats`](./stats.md) — Sales numbers, read on demand from the modules that own them.
- [`stock-alerts`](./stock-alerts.md) — Back-in-stock requests: a signed-in buyer asks to be told once when a product they cannot order can be again.
- [`tasks`](./tasks.md) — Situations someone must take and close: contact messages and system-opened tasks, routed to the staff who hold the matching permission set. Deeper: [Task kinds, jurisdiction and lifecycle](./tasks-lifecycle.md), [Task notices and the staff badge](./tasks-notices.md).
- [`wishlist`](./wishlist.md) — Saved products, one list per user. The smallest shop domain.
- [`zammad`](./zammad.md) — An optional help desk: hands contact-form messages to a self-hosted Zammad, and keeps its copy of a customer inside the shop's erasure, export and profile rules.

<!-- module-list:end -->

Every route in the application, in one table, is [Endpoints](../reference/endpoints.md). What each file
inside a module folder is, is [Modules (files)](../reference/src-modules.md).

## The two repositories

Most domains exist on both sides under the same name. **A few do not**, and neither does the
frontend's one extra module — an asymmetry that is real architecture rather than drift. The table is kept by hand; no check holds it to the code.

| This repository | `boilerplate-vue-frontend` | Note                                                                                                                                                                                                                                           |
| --------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `audit-logs`    | `observability`            | This module owns the trail and its own `GET /audit`; `observability` mounts a second, platform-scoped read (`GET /observability/audit`) over the same collection, and the screen that renders either is the frontend's `observability` module. |
| `access`        | none                       | Routeless: tenants and memberships back every other module's auth resolution, and no screen renders them directly.                                                                                                                             |
| `antibot`       | none                       | No screen of its own — whichever form is guarded (signup, reset, contact) fetches the challenge inline.                                                                                                                                        |
| `invoicing`     | `orders`                   | No screen of its own — `GET /orders/{id}/invoice` and `/credit-notes` are two buttons on the frontend's own order detail page.                                                                                                                 |
| everything else | the same name              | —                                                                                                                                                                                                                                              |

## Read next

- [Modules](../understand/modules.md) — what a module is, and the rules every one obeys
- [Adding & removing a module](../build/module-lifecycle.md) — what to do when you start or end a domain
