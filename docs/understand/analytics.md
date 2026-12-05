---
type: concept
audience: [developer, architect]
---

# Product Analytics

Business events (signup, cart, checkout) leave the app through one helper, whichever provider receives them.

## Why it is here

Product analytics answers **business** questions — "how many users abandon checkout?" — where
[Prometheus](../operate/prometheus.md) answers operational ones and [Tempo](../operate/tempo.md) answers
per-request ones. Signup, login, product view, cart, checkout and order events show where that
belongs without polluting every file.

Every module emits through one helper, and none of them knows where the event lands.

## Event flow

```mermaid
flowchart LR
    UserAction[Business action] --> Service
    Service --> Emit["emitAnalyticsEvent()"]
    Browse["Browsing, in the browser<br/>(after consent)"] --> Relay["POST /analytics/events"]
    Relay --> Emit
    Emit --> Port{"NODE_ANALYTICS_PROVIDER"}
    Port -->|umami, default| Umami["Umami — POST /api/send"]
    Port -->|posthog| PostHog["PostHog — buffered capture()"]
    Port -->|none| Noop["no-op"]
```

Which implementation answers is a deployment decision, not a code path — the same shape
`NODE_PAYMENT_PROVIDER` uses in `@modules/payments/providers`. A name this build does not carry
throws at the first event rather than recording nothing quietly.

## Who sends which event {#who-sends-which-event}

One rule, two senders. The reason is what each kind of event needs to be true.

| Kind                                                               | Sent by                                                           | Why                                                                                                                                    |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Browsing** (a product page opened, a search made)                | The browser, through `POST /analytics/events`, only after consent | The response cache (Redis, and the browser's own for searches) answers most reads without reaching the server, so it under-counts them |
| **Business facts** (cart, checkout, order, payment, signup, login) | The BE service that makes the fact true, never the browser        | A fact must be exact, unblockable by an extension and unforgeable from a console                                                       |

The lists are not copied here, so they cannot go stale: the BE events are each module's
`analytics.ts`, and the browsing events the relay accepts are the `AnalyticsEventRequest` enum in
[the contract](../modules/analytics.md). The relayed names are still declared in
`products/analytics.ts`, so `tests/cross-cutting/analytics-events.test.ts` owns the namespace.

The browser sends nothing before the visitor accepts analytics, and queues nothing from before
that moment. The server checks consent again (see [Consent](#consent)), so a page that forgot to
look is still not measured.

## Where a business event is emitted from

**From the service that performs the operation, always.** The controller layer emits per
_route_; the service layer emits per _operation_ — and where more than one route reaches one
operation, or one route reaches an operation by more than one path, those two are not the same
set. `order_created` is the proof this rule exists for at all: for a while it fired only from the
admin-order route, and a customer completing checkout — a second path to the same fact, "an order
now exists" — created one and reported nothing. Two different routes producing the same
operation is common enough (checkout and the admin order form, a wishlist move-to-cart and a
plain add) that a controller-level emit is a coverage bet the controller cannot see itself making.

**A method serving more than one meaning is split first, emitted second.** `getForView` and
`getForBadge` read the identical cart; only the first is a `cart_viewed` moment, and each is
its own named function rather than one function with a flag — a flag is one more thing a future
call site can get wrong, a name is not. The same shape applies to `addItem`/
`updateItemQuantity` (one write, two routes, two meanings) and to a shared read wrapped by a
dedicated caller-specific function (`getOwnProfile` beside the admin-shared `userService.getById`)
rather than an emit added to the shared function itself.

## Caller context

A service function that emits needs the caller's address, user-agent and trace id, and the
service tier is defined by never seeing a `Request` — so those fields travel as a `CallerContext`
(`src/infrastructure/http/request.ts`), built once by `callerContextOf(request)` at the top of the
controller and passed down as an ordinary parameter to whichever service call ends up emitting.

**This is deliberately not how the PHP twin does it**, and that is the one place the two backends
are meant to differ rather than converge. BE's services read `AnalyticsContext::current()` off an
ambient value, which is safe there because a PHP-FPM request _is_ the process — there is no
concurrent second request whose context could bleed into this one. Node serves every request in
one process, so "the current request" exists only inside an `AsyncLocalStorage`, which any async
boundary can drop; an ambient accessor here would occasionally return the wrong request, or none,
silently — the exact failure mode this file's naming discipline and the checklist's coverage rule
both exist to remove. Threading a plain parameter instead means a missing context is a compile
error, not a row attributed to nobody.

## Consent

Every event carries the caller's IP and a distinct id, which under PostHog is a directly
identified behavioural profile. `emitAnalyticsEvent` is the one choke point every module's event
already passes through, so the consent gate lives there rather than at each call site:

```mermaid
flowchart LR
    A[Module emits] --> B[emitAnalyticsEvent]
    B --> C{"caller said no?"}
    C -->|yes| H[drop]
    C -->|no| D{"NODE_ANALYTICS_REQUIRE_CONSENT"}
    D -->|false| G[capture]
    D -->|true| E{"caller said yes?"}
    E -->|yes| G
    E -->|never asked| H
```

An explicit no (`false`) never captures, whatever the setting. With the setting on, the gate is
**opt-in**: only `true` captures, and a caller who was never asked (`undefined`) does not. With it off,
the setting lets through only who was never asked. There is deliberately no partial,
"anonymised" capture in between — an event's `properties` carry keys like `order_id` and
`product_id`, and its `traceId` joins to a trace whose audit event names the actor, so dropping
`clientIp` and forcing `distinctId` to `anonymous` would remove the labels while leaving every
join back to the person intact. It would also break the default provider: Umami keys visitors on
an IP + user-agent hash, and an event sent without `X-Forwarded-For` is attributed to the API's
own address, collapsing all such traffic onto one "visitor". If you want counts that do not
depend on consent, add a Prometheus counter next to the emit — see `docs/operate/prometheus.md`.

The relay applies the same gate: `POST /analytics/events` builds the caller context from the request
and emits through `emitAnalyticsEvent`, so without consent it answers `204` and records nothing.

Consent travels through `CallerContext` the same way `ip`/`userAgent` do. For a logged-in caller
it is the stored `users.analyticsConsent`, once the account has answered (`analyticsConsentAt` records
when) — read fresh on every request, via `AuthContext`, settable through `PUT /account`. A stored
answer, yes or no, always wins: a header never overrides a withdrawal. Anonymous traffic has no
account to read, so the frontend forwards the visitor's own banner choice on the
`Analytics-Consent` request header — which also applies to a logged-in caller whose account was
never asked, so a choice made before login counts until `PUT /account` records it. A header-borne
grant is a client assertion with no server-side record behind it; the stored field is what you can
produce under Art. 7(1), so record it as soon as you have an account to record it against. The header
carries the three answers: `true`, `false`, or absent (never asked, as is any word it does not
recognise). A background job asks nothing of anyone, so its context carries no answer. An OAuth sign-up
after a guest's decline is counted once with the setting off; its first `PATCH` of the no then deletes it under PostHog.

Two rules follow from consent being the data subject's own. An event about another person is sent
as the actor, never as the subject: an admin creating or deactivating an account emits under the
admin's id, gated by the admin's consent, with no target id in it. And an event of a request that
carries no session yet (a sign-up, a login, a restore by link or at sign-in) is gated on the
account's own answer, the one the sign-up form just gave included; the banner header counts only
for an account that never answered.

`NODE_ANALYTICS_REQUIRE_CONSENT` defaults `true` — Art. 25(2) says the private setting is the
default one. Set it `false` only after taking your own legal advice about server-side, non-cookie
analytics. Note the consequence of the default: a fresh deployment captures nothing until users
start granting. Set `false`, it counts who was never asked, and a no still stops it.

## Choosing a provider

|                                     | `umami` (default)                                             | `posthog`            | `none` |
| ----------------------------------- | ------------------------------------------------------------- | -------------------- | ------ |
| Hosting                             | self-hosted, in `compose.override.yaml` (`analytics` profile) | cloud or self-hosted | —      |
| Visitor identity                    | hash of IP + user-agent                                       | `distinct_id`        | —      |
| Identity-level funnels              | no                                                            | yes                  | —      |
| Shares a database with the frontend | yes                                                           | no                   | —      |

`umami` is the code default because it is the instance this repo's own compose stack can start
(opt-in `analytics` profile), and the one the paired frontend reports to — so both halves land in
one database. The compose file itself defaults `NODE_ANALYTICS_PROVIDER` to `none` until that
profile is running.

Pick `posthog` when the funnel is identity-shaped. Umami keys visitors on a hash of IP and
user-agent, so _"this logged-in user did X then Y"_ is not a question it can answer: the account
id (`distinctId`) is not sent to Umami at all, and it keeps its events until they are deleted by
hand, so an id there would outlive the account. PostHog takes it as `distinct_id`. The cost is a
hosted dependency in an otherwise fully self-hosted estate.

## Configuration

```bash
NODE_ANALYTICS_PROVIDER=umami       # umami | posthog | none

# provider: umami
NODE_UMAMI_INGEST_HOST=http://umami:3000
NODE_UMAMI_WEBSITE_ID=00000000-0000-4000-8000-000000000001

# provider: posthog (capture)
NODE_POSTHOG_API_KEY=phc_...
NODE_POSTHOG_HOST=https://eu.i.posthog.com      # or https://us.i.posthog.com

# provider: posthog (erasure, optional: see below)
NODE_POSTHOG_PERSONAL_API_KEY=phx_...
NODE_POSTHOG_PROJECT_ID=12345
NODE_POSTHOG_API_HOST=https://eu.posthog.com    # or https://us.posthog.com
```

The repo picks no region: both hosts are yours to set. PostHog recommends its EU Cloud for EU data
subjects.

`GET /observability/health` reports the active one as `telemetry.analytics` — `{ provider, configured }`, so a provider selected without its credentials is visible rather than indistinguishable from a working one.

::: warning `NODE_UMAMI_INGEST_HOST` is not `NODE_UMAMI_HOST`
`NODE_UMAMI_HOST` is declarative — the **public** origin a browser loads the tracking script
from, and what health reports. The API dials Umami from inside the network, where that public
origin is usually wrong: under compose it is `http://localhost:3080`, and `localhost` inside the
API container _is_ the API. Unset, the ingest host falls back to the public one, which is correct
only where both reach Umami at the same address.
:::

## Erasure in PostHog

An account's id reaches PostHog as `distinct_id`, so erasing the account (Art. 17) must delete it
there too. A hashed id would still be personal data (Recital 26), so the standard is PostHog's API
delete, with `delete_events: true` ([data deletion](https://posthog.com/docs/privacy/data-deletion)).

```mermaid
sequenceDiagram
    participant E as users erase()
    participant O as outbox
    participant S as users subscriber
    participant P as PostHog API
    E->>O: user.erased (same transaction as the delete)
    O->>S: after commit
    S->>P: POST persons/bulk_delete {distinct_ids, delete_events}
    P-->>O: 2xx = published, anything else = retry with backoff
```

| Question                       | Answer                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which paths?                   | All three: the scheduled purge, the admin hard delete and the inactivity reaper. They share one `erase()`                                                                                                                                                                                                                              |
| What if PostHog is down?       | The erasure still commits. The outbox retries with backoff, then parks the row `dead`, which fires `outbox_events_dead_total`; replay it                                                                                                                                                                                               |
| What if the knobs are missing? | Capture keeps working and the deletion is a no-op: no boot warning, no refusal. **Erasure in PostHog needs all three erasure knobs**                                                                                                                                                                                                   |
| How fast?                      | PostHog removes the person within minutes; the events go in its weekend batch, inside Art. 12(3)'s month                                                                                                                                                                                                                               |
| Replays                        | `persons_found: 0` resolves, so a replayed row is harmless                                                                                                                                                                                                                                                                             |
| Withdrawing consent            | Deletes it too: `PATCH /account` setting `analyticsConsent` to `false` writes `account.analytics_consent_withdrawn` in the same transaction (from `true`, or from never asked: a first no counts), and the `account` subscriber calls the same `forget`. `false → false` writes nothing; turning consent back on starts a fresh person |

::: warning The management host is not the ingestion host
Capture goes to `eu.i.posthog.com`; the persons API lives on `eu.posthog.com`, so
`NODE_POSTHOG_API_HOST` is a separate knob with no default. The personal key needs the
`person:write` scope and nothing else; it is not the `phc_` project key.
:::

## Naming

> **`<subject>_<past-tense verb>`, snake_case, lower-case ASCII. Subject first, always.**

Four clauses, derived from the names already emitted rather than invented:

1. **Subject leads, verb closes**, and the verb is past tense — the event already happened.
   `cart_viewed`, `order_created`, `payment_succeeded`, `user_signed_up`.
2. **Singular subject = one instance. Plural = the collection.** `product_viewed` is one product;
   `products_searched` is the catalogue. `order_created` against `orders_viewed`.
3. **A thing inside a thing takes a compound subject**: `<container>_<item>_<verb>`.
   `cart_item_added`, `cart_item_removed`, `wishlist_item_added`.
4. **One noun per domain.** Never two words for the same thing — the products domain is
   `product`/`products` throughout, never `catalogue`.

### An outcome is a different event, not a property

`checkout_completed`/`checkout_failed` and `payment_succeeded`/`payment_declined` are pairs on
purpose, and must not be collapsed into one name plus an `outcome` property. The
[audit trail](./events-and-logging.md) does the opposite — there `outcome` is a mandatory field and
never appears in the action name — because the two systems are asked different questions. Audit is
sliced **across** actions (_"show me everything that failed"_); analytics is counted **per name**
(_"how many reached this step"_), and Umami keys on the name. In audit the outcome is a _dimension_
of one action; in analytics it is a _different event_.

### Renaming is not free

Umami keys on the string and carries no history forward, so a rename after deployment ends one
series and starts another. Decide the name once, here, rather than after a dashboard depends on it.

### Where a name lives

With the code that emits it, or relays it — `src/modules/<name>/analytics.ts`, one module, one owner.
There is no second place: the paired frontend only sends the names declared here (through
[the relay](#who-sends-which-event)), so every custom name in the shared Umami website is declared here. `tests/cross-cutting/analytics-events.test.ts` sweeps the module folders and fails
when two of them claim one name or one value.

## One namespace, two repositories

The backend and the paired frontend write into ONE Umami website. The frontend declares no names of
its own.

**The frontend sends browsing events only, and only names declared here.** Its pageviews — including
SPA route changes — are written by the Umami tag itself. A product view or a search is reported by
the page through the relay, and everything with an API request behind it that is a business fact is
emitted here, from the handler that decided it: where it cannot be blocked by an extension, lost with
the tab, or forged from a console. So every custom name has exactly one sender, and no fact can be
counted twice.

**This repository refuses a collision inside itself.** `tests/cross-cutting/analytics-events.test.ts`
fails when two modules claim one constant name or one event string, and when a module declares names
without the `declare module` block that puts them in `AnalyticsEventMap`. It is why a module that
declares no names is worth noticing: one that emits nothing used to be indistinguishable from one
with nothing to emit.

**The two backends' own vocabularies are NOT compared, and that is a decision rather than a gap.**
The deployment model is one backend at a time — the PHP one with the frontend, or the Node one with
the frontend, never both — so a gate diffing the two would guard a state that cannot occur in a
deployment. It also has no honest home: neither repository can see the other, so it would live
outside both or be duplicated in each. What replaces it is that the two vocabularies are identical
today, and that the rule above is written in both trees, at the place where the next name is chosen.

Written down because that argument is not obvious and will otherwise be re-derived.

## Two things Umami does not tell you

**A `User-Agent` its bot check flags discards the event, and returns `200`.** Verified against
umami 3.5.0: `node`, `curl` and anything containing `api` or `server` answer `{"beep":"boop"}`
with `200`, and nothing reaches `website_event`. The drop is undetectable from the response, so
the provider never omits the header — it forwards the caller's, and substitutes the one Umami's
own Node client sends (`Mozilla/5.0 Umami/<node version>`) for events with no browser behind
them (a webhook, a scheduled job, a queue consumer). A caller whose own user-agent is flagged
(`curl`, `okhttp`, a native Android client) is therefore dropped too; only the Vue frontend calls
the API today.

**An unknown website id is a `400 Website not found`.** This one is loud, and it is what you get when the id the
API sends does not match the one the instance was seeded with.

## Attribution

A server-side event has no browser behind it, so the API forwards the caller's address
(`X-Forwarded-For`) and user-agent. Without that, every event the API emits would attribute to
the API itself and an entire product's traffic would collapse onto one "visitor".

## External references

- [Umami `/api/send`](https://umami.is/docs/api/sending-stats) — the endpoint both halves post to
- [PostHog Node.js library](https://posthog.com/docs/libraries/node) — the client behind the `posthog` provider

## Read next

- [Events & Logging](./events-and-logging.md) — analytics vs audit vs logs, and when to use which
- [Frontend Observability](../operate/frontend-observability.md) — the browser half, which reports to the same Umami
