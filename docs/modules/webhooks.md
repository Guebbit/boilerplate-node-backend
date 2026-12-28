---
type: concept
audience: [developer]
---

# webhooks

Outbound event delivery to a subscriber's own URL.

::: tip At a glance
**Owns** — subscriptions, the delivery log, signing, retries and auto-disable for outbound webhook delivery.
**Depends on** — nothing. Every module that declares `publicEvents` declares its own (`GET /webhooks/events` lists the events a deployment emits); this module never imports them, and no reach back the other way.
**Breaks if you change** — an event name in any module's `asyncapi.webhooks.yaml`, or the queue payload shape in `asyncapi.internal.yaml`.
:::

## What a webhook is

A webhook is how this backend tells _someone else's_ server that something happened, without them
having to ask. A subscriber registers a URL once; from then on, every matching event becomes a
signed HTTP `POST` to that URL, seconds after it lands.

The direction is the whole point. A normal API waits to be called. A webhook is the reverse edge —
_this_ server does the calling — so the other side learns about an event the moment it happens
instead of polling "anything new?" on a timer.

```mermaid
flowchart LR
    E["a note is published"] --> S["this backend"]
    S -->|"signed POST, seconds later"| U["the subscriber's URL"]
    U --> R["they react:<br/>notify · mirror · clean up"]

    classDef here fill:#ede9fe,stroke:#7c3aed,color:#111827;
    classDef out fill:#dcfce7,stroke:#16a34a,color:#111827;
    class S here;
    class U,R out;
```

Real uses, one mechanism:

- **A Slack channel that pings on every published note** — through a thin translator in front of
  Slack's incoming-webhook URL. A delivery's body is `{ type: 'note.published', timestamp,
data: {noteId} }`; Slack requires a `text`/`blocks` body, so pointing a subscription straight
  at Slack's URL gets every delivery rejected until the subscription auto-disables.
- **A partner's system that mirrors your notes.** They subscribe to `note.published`; each
  delivery names the note (`data.noteId`), and their side looks it up and stores a copy
  without waiting on a nightly export.
- **A cleanup endpoint that reacts to an erased account in near-real-time.**
  `user.erased` reaches a small endpoint of your own — a publicly reachable
  HTTPS one, whatever it does internally, since [the SSRF guard](../understand/defences/ssrf.md)
  refuses a private address — rather than a batch job noticing hours later.

The catch — and the reason [SSRF](../understand/defences/ssrf.md) is a live concern here — is that the
destination URL is chosen by whoever creates the subscription. Delivering to a URL a caller
supplies is exactly the shape an attacker abuses to make the server fetch something internal, so
every delivery goes through `infrastructure/adapters/ssrf-guard.ts` first — see
[The delivery path](#the-delivery-path).

## Its neighbourhood

<!-- module-graph:webhooks:start -->

_Nothing reaches `webhooks` and it reaches nothing — no imports either way, no events either way. Deleting it takes one folder and this page, and no other page changes._

<!-- module-graph:webhooks:end -->

## Its AsyncAPI contracts

The module owns two documents. `asyncapi.yaml` is the public event catalogue (`user.*`, `note.*`, and the rest), served by `GET /webhooks/events`; it is what the `webhooks` section of the shared bundle is made from. `asyncapi.internal.yaml` is its own queue: `worker.webhook.deliver`, with `WebhookDeliverJobPayload`, consumed by the module's own worker; it declares no `servers`, the shared `rabbitmqLocal` binds it. See [AsyncAPI workflow](../build/asyncapi-workflow.md). The `webhooks` section is the one section of the shared bundle that is not complete on its own: its file keeps the server, the `Id` and the `WebhookHeaders`, and every module that emits an event adds its own `asyncapi.webhooks.yaml` (here `users` and `notes`). `services/catalog.ts` reads the catalogue at boot and refuses a channel with no declared permission, so removing `users` removes its events from the contract with no hand edit ([who may subscribe to what](#who-may-subscribe-to-what)).

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule                         | Set                    | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                                                                                                                                                                                            |
| ---------------------------- | ---------------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read:WebhookSubscription`   | `WebhookDisplay`       | —       | —            | —          | ✅        | —         | —        | —           | ✅      | —          | ✅         | Read this tenant's webhook subscriptions, delivery log and event catalogue.                                                                                                                                                                                                     |
| `create:WebhookSubscription` | `WebhookManagement`    | —       | —            | —          | ✅        | —         | —        | —           | ✅      | —          | ✅         | Add a subscription, minting its first secret.                                                                                                                                                                                                                                   |
| `update:WebhookSubscription` | `WebhookManagement`    | —       | —            | —          | ✅        | —         | —        | —           | ✅      | —          | ✅         | Change a subscription, switch it on or off, rotate or drop a secret from its ring, and replay a delivery. The blast radius of all of them is the same — a party this tenant did not intend gets signed deliveries, or the right one stops getting them — so they share one key. |
| `delete:WebhookSubscription` | `WebhookManagement`    | —       | —            | —          | ✅        | —         | —        | —           | ✅      | —          | ✅         | Remove a subscription. Separate from update because the blast radius is.                                                                                                                                                                                                        |
| `read:WebhookSecret`         | `WebhookSecretDisplay` | —       | —            | —          | ✅        | —         | —        | —           | ✅      | —          | —          | Read one living signing secret of a subscription again, in plaintext. Only a signed-in person: neither an API key nor a personal token can hold it.                                                                                                                             |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

`ownerUserId` (who configured an integration) is an attribution pointer: it is forgotten when the staff account it names is erased, so the processing register needs no row for it. The webhook rows stay and keep working; the audit trail keeps who did what for its own window.

## The story

Every module that declares `publicEvents` can tell this module
that something happened; this module cannot ask them anything back, and it does not even import
their event name constants to listen for it. Each of them declares its own `publicEvents` on its `module.ts` manifest — a domain event name
mapped to a projection of that event's payload — and `webhooks/module.ts`'s `onRegistered` hook
collects every registered module's declarations (`kernel/registry.ts`'s `resolvePublicEvents`) and
subscribes to each one generically on the kernel's domain-event bus. This module imports no sibling, and
nothing calls back into any publishing module's business logic.

**The public event catalogue is a contract, not an accident.** Each module that fires a webhook
declares its own events in `src/modules/<module>/asyncapi.webhooks.yaml` (every module that declares
`publicEvents`; `notes` is the one to copy; `GET /webhooks/events` lists the events a deployment emits). This module's `asyncapi.yaml` keeps only what every
event shares: the `subscriberEndpoint` server, the `WebhookHeaders` schema and the `Id` scalar
every fragment's resource ids `$ref` (a copy of the OpenAPI `Id`, since no AsyncAPI document can
`$ref` an OpenAPI file). A closed code in a payload `$ref`s the owning module's own `openapi.yaml` schema, and the bundler copies that
schema into the bundle ahead of the payloads that use it, so the REST and event contracts share one
list. The bundler merges the fragments into the `webhooks` section while this module exists (see
[Contract Fragmentation](../build/contract-fragmentation.md#module-owned-webhook-events)).

Three things read the same files, so they cannot drift apart:

- `asyncapi.public.yaml`, the contract a subscriber reads.
- `GET /webhooks/events`, which lists the events of the modules that are **registered**
  (`services/catalog.ts`, built in `onRegistered`).
- The subscribe check: `POST`, `PUT` and `PATCH` on a subscription answer 422 on an `eventTypes`
  name the catalogue does not list. `*` stays valid. A typo would otherwise be accepted and never
  fire; Stripe (`enabled_events`) and Shopify (topics) refuse the same way.
- The read check: 403 `WEBHOOK_EVENT_READ_REQUIRED`, [below](#who-may-subscribe-to-what).

## Who may subscribe to what {#who-may-subscribe-to-what}

`WebhookManagement` is a role's key to the integration, not a licence to read everything the
tenant fires. A subscription is a standing hand-off of an event stream to a machine, like an API key,
and a key already needs "only rules you hold" (`mayHoldOnCredential` in `@kernel/ability`). So each
event declares the rule that reads what it carries, in its own channel:

- `x-read-rule` in `src/modules/<module>/asyncapi.webhooks.yaml`: `public`, or a declared
  tenant-scoped rule with no `conditions` (an every-row staff rule such as `read:User`). Own-rows rules are refused at
  boot: every customer holds them, so they would gate nothing.
- `services/catalog.ts` reads it with the channel names and throws at boot on a missing, undeclared,
  platform or conditioned value. `asyncapi.public.yaml` carries it whole, so the contract documents
  the permission per event.
- The check is literal, `heldRules(caller).has(rule)`, so it holds for a key as for a session.

```mermaid
flowchart TD
    W["write that hands a stream over<br/>create, PUT, PATCH url or eventTypes, new secret, replay"] --> F["filter: stored + new events<br/>(* = every event)"]
    F --> R{"caller holds every event's read rule?"}
    R -- no --> X["403 WEBHOOK_EVENT_READ_REQUIRED<br/>names the events"]
    R -- yes --> OK["written"]
```

| Door                                             | Checked against                                                                                                                  |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `POST /webhooks/subscriptions`                   | the requested filter                                                                                                             |
| `PUT`, or `PATCH` carrying `url` or `eventTypes` | the stored filter **and** the new one: narrowing then redirecting an admin's `*` stream is one call, and would otherwise pass    |
| `PATCH` of the description alone                 | nothing                                                                                                                          |
| `POST .../secrets`                               | the stored filter: the new secret signs for that stream, so it could forge `user.erased`                                         |
| `GET .../secrets/{secretId}`                     | the stored filter: the secret signs for that stream ([reading a secret again](#reading-a-secret-again))                          |
| `POST /webhooks/deliveries/{id}/replay`          | the delivery's event: a stored payload is re-sent to the current url                                                             |
| the delivery itself                              | `attemptDelivery` abandons a row whose event the filter no longer names (`exhausted`), so a retry never reaches a redirected url |

Where each flag shows: `GET /webhooks/events` gives every entry `actions.subscribe` (the form
disables the ones the caller cannot read), `actions.createSecret` and `actions.readSecret` are false
while the stored filter holds an unreadable event, and `actions.replay` is false for a delivery of
one. The edit form locks
the url and events fields on such a subscription.

- **No re-check at delivery against the creator.** The subscription belongs to the tenant, not to its
  creator: a demoted creator's subscriptions keep running. GitHub only hides events you cannot read
  at subscribe time; its revocation behaviour is undocumented.
- **A revoked key's subscriptions keep running too.** A webhook an API key or a personal token created belongs to the
  tenant, not to the credential, so a rotation does not break the integrations it set up. Nothing is stopped
  for the revoker: `GET /audit?credential=sk_…` (or `?credential=pat_…`) lists what the key did, its `admin.webhook_subscription.created`
  rows included, and staff delete the ones they do not want.
- **A channel added later joins an existing `*` unchecked.** Only a holder of every read rule can write `*`
  (today: admin, or a key an admin mints), so the stream was the writer's to hand over.

A module reaching for the internal domain-event bus and calling it "public" would publish
internal coupling as an external promise; declaring the event in a fragment is what keeps that from
happening. The mapping (which domain event becomes which public name) lives on the owner's
`publicEvents`; the fragment says what a subscriber receives.

To add a webhook: write the fragment, add the `publicEvents` entry, run `npm run regenerate`.
`tests/cross-cutting/webhook-event-producers-core.test.ts` fails if a declared event has no producer.

`webhooks/services/publish.ts` listens on the in-process bus like any subscriber, but writes a durable delivery row BEFORE it publishes to the queue: a fire-and-forget publish that fails leaves the row `pending` for `sweep:webhook-retries` to pick up, never lost. That durable-row-then-publish shape is the pattern to copy, not a bus grown wider into a broker. See [Events and logging](../understand/events-and-logging.md#why-it-is-not-a-substitute-for-the-broker).

## Reading a secret again {#reading-a-secret-again}

`GET /webhooks/subscriptions/{id}/secrets/{secretId}` answers one secret in plaintext, so staff can
copy it to the receiver again. It is the one stored secret the API gives back.

| What          | Rule                                                                                                                                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who           | a signed-in administrator or manager holding `read:WebhookSecret` (the set `WebhookSecretDisplay`) who may read every event of the stored filter. Never an API key or a personal token                               |
| Sign-in       | at most five minutes old by default (`NODE_REAUTH_TIME_CRITICAL`) and with a two-factor code, or `401 REAUTH_REQUIRED` with `details.methods`. The permission table above marks only `stepUp` rules, so not this one |
| Which secrets | only those that still sign. An ended, removed or unknown id, and another tenant's subscription, are a 404                                                                                                            |
| Written       | one history line, `admin.webhook_subscription.secret_read`, with the ring entry's id and never the value                                                                                                             |
| Told          | nobody: no mail and no to-do                                                                                                                                                                                         |

Accepted, on purpose:

- A `HEAD` runs the same handler: a history line, and no secret leaves.
- The guards' refusals are in the history already; the service's 403 and 404 write no line, as for
  "Rotate".
- Nothing new is made, so there is no mail and no to-do, and no limit of its own.
- An administrator who narrows a subscription to events a manager may read lets that manager read its
  older secrets too.
- The answer carries an `ETag`, which Express works out from the whole body: it is a digest of the
  secret. The frontend keeps that tag in memory, under the address of the reading, until that secret
  is removed there or the session ends. The secret itself is not kept, and a digest of 32 random bytes
  does not give it back.

## The delivery path {#the-delivery-path}

Full detail: [Webhook delivery, switches and updates](./webhooks-delivery.md#the-delivery-path).

The outbox gives the fan-out its idempotence. Delivery is at-least-once, so the relay may offer the same event twice; a unique `(subscriptionId, eventId)` index turns a redelivered fan-out into a no-op, and `webhooks/services/publish.ts` is the reference for the pattern: a unique index plus "duplicate key means already done". The fan-out attempts every target and then fails (`Promise.allSettled`, each failure logged with its subscription and reason, then a throw), so one bad subscription does not starve the rest and the relay retries, skipping rows already created. The module's own queue is the one process boundary the in-process event bus does not cross: see [the outbox](../understand/outbox.md).

`POST …/enable` on an enabled subscription and `POST …/disable` on a disabled one answer **409** with `WEBHOOK_SUBSCRIPTION_ALREADY_ENABLED` (and its disabled twin), not 200, because enabling resets the failure streak and a repeat must not re-run it. A secret's removal is a 204: the subscription is one read away. See [Write methods](../understand/write-methods.md).

## On, off, and auto-off {#on-off-and-auto-off}

A subscription is stored with two timestamps and no `enabled` flag, so the states cannot disagree.
The wire's `enabled` is derived (`!disabledAt`, in the model's serialisation transform, because the
list reads lean rows and never meets a presenter).

Full detail: [Webhook delivery, switches and updates](./webhooks-delivery.md#on-off-and-auto-off).

## What an update records {#what-an-update-records}

`PUT`/`PATCH` write an `admin.webhook_subscription.updated` audit row whose `metadata` says what
moved, through the shared `auditChanges` (`infrastructure/observability/audit-changes.ts`). The
event filter is recorded as `{ from, to }`. The `url` (a bearer secret: a receiver's address can
carry a token) and the `description` (free text) are recorded by name in `changedFields`, never by
value: the audit collection is append-only and never scrubbed on erasure, so a value that could be
personal must not enter it.

Full detail: [Webhook delivery, switches and updates](./webhooks-delivery.md#what-an-update-records).

## Managing it

Subscriptions, the secret ring and the delivery log all have an admin screen in the paired
`boilerplate-vue-frontend` — `webhooks` there, its own five routes over this module's
endpoints. "Usable via any HTTP client" is true too (nothing here requires the UI). See that repo's `docs/modules/webhooks.md` for the client side, including why
`createSecret`'s response never gets cached client-side.

The log names the record each event is about: a delivery carries an optional `subjectId`, the record the event is ordered by (the note or the user itself), so the screen can open it. It is shown only to a caller who may read the event, as replay is, and it is absent on rows made before the field and on a plain in-process emit.

Delivery payloads carry ids and closed codes, never free text. Delivery rows are kept `NODE_WEBHOOK_DELIVERY_RETENTION_DAYS` (30) days.

## Not wanted? Remove the module

There is no switch. Webhooks are on when this module is in the build, and a deployment that never
sends them removes it — [Removing a module](../build/module-lifecycle.md#removing-a-module). That
also removes the one place the backend fetches a tenant-supplied URL (the avatar download in `account` fetches a provider-supplied one; see
[Server-side request forgery](../understand/defences/ssrf.md)).

The standard procedure catches most of it: `tsc` stops on every file that imports the module
(`sweep:webhook-retries`, `scenarios/webhooks.ts`, the cross-cutting tests), and the
cross-cutting suite names the permissions, the page and the pairing entries. The module owns its
queue consumer, its required/forbidden env checks, and its delivery substrate (`consumers`,
its `config` slice (`config.ts`, on its own `module.ts`) with the required key and the forbidden demo sink; `transport/` for the signing
and delivery code) — deleting the folder deletes all of that too, with nothing left in `app/` or
`kernel/` to also touch. What still sits outside the module and **nothing flags** — delete these by
hand:

| Piece                         | Where                                                                                                                                                                                                                                         | Left behind, it…                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| the retry-sweep script entry  | `sweep:webhook-retries` in `package.json`                                                                                                                                                                                                     | points at a deleted file            |
| the cron line and its comment | `docker/crontab`                                                                                                                                                                                                                              | fails every minute                  |
| the SSRF guard                | `src/infrastructure/adapters/ssrf-guard.ts` — generic, shared with `adapters/remote-image.ts` (the avatar download)                                                                                                                           | still used by the avatar download   |
| the environment               | the `NODE_WEBHOOK_*` lines in `.env-example`                                                                                                                                                                                                  | documents settings nothing reads    |
| the local test sink           | the `webhook-tester` service in `compose.override.yaml`, `WEBHOOK_TESTER_PORT`                                                                                                                                                                | runs for nothing                    |
| the sink's TLS                | `webhook-tester-tls` in `compose.override.yaml`, `docker/webhook-tester-tls.Caddyfile`, `scenarios/support/tls/`, `scenarios/tools/generate-webhook-sink-tls.ts` (`scenario:tls`), `scenarios/support/doubles/webhook-sink.ts` (the CA trust) | trusts a certificate nothing serves |

## Seeing it work

`npm run demo` seeds no subscription by default — nothing to deliver to. Start
`docker compose --profile integrations up webhook-tester webhook-tester-tls`, set
`NODE_WEBHOOK_DEMO_SINK_URL` to the proxy's base url (`.env-example` has the exact line), then
reseed. `scenarios/webhooks.ts` points a subscription at it and captures deliveries at
`https://127.0.0.1:${WEBHOOK_TESTER_PORT:-3070}` (your browser will not trust the certificate; the
captured requests are also at `GET /api/session/<id>/requests`).

Two things make this reachable at all, both narrowed on purpose:

- The sink is on loopback, which `ssrf-guard.ts` exists to refuse. It gets a one-origin exemption
  (host AND port; `scenarios/support/doubles/webhook-sink.ts`, registered by the development doubles) from
  the private-address check only. Production code has no exemption at all: nothing in `src/`
  registers one. The `https:` rule has no exemption, so the demo's URL is `https://` like every
  other and the edit form saves it.
- The seeded subscription's ring secret is a FIXED plaintext
  (`scenarios/webhooks.ts`'s `WEBHOOK_DEMO_SECRET`), not one a real `POST /webhooks/subscriptions`
  would mint: a minted one differs on every reseed and is read back only by a signed-in person with
  a code, so `webhook-tester` could not be set up once and stay set up. Paste it into the tester's UI
  to check a captured delivery's `webhook-signature` header by hand.

## HTTPS in the demo

Every webhook URL is `https://` (the contract's `^https://`), the demo's included. A sink on
loopback therefore needs a certificate the backend trusts, and the demo supplies one without
touching production code:

```mermaid
flowchart LR
    B["backend<br/>development doubles trust the test CA"] -->|"https://127.0.0.1:3070"| P["webhook-tester-tls<br/>(Caddy, demo leaf)"]
    P -->|"http, compose network"| T["webhook-tester"]
    B -.->|"https://127.0.0.1:3200 (demo profile)"| C["Cypress sink<br/>(node:https, same leaf)"]
```

| Piece                      | Where                                                                                  | Notes                                                                                                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| test CA, leaf and leaf key | `scenarios/support/tls/webhook-sink-{ca,cert,key}.pem`                                 | committed; the leaf covers `127.0.0.1`, `localhost` and `webhook-tester-tls`; valid ten years                                                                                                                                                     |
| trust                      | `scenarios/support/doubles/webhook-sink.ts`                                            | the development doubles add the test CA to the process's roots when `NODE_WEBHOOK_DEMO_SINK_URL` is set (`tls.setDefaultCACertificates`), next to the SSRF exemption it pairs with. No launcher sets anything; production never loads the doubles |
| TLS proxy                  | `webhook-tester-tls` in `compose.override.yaml`, `docker/webhook-tester-tls.Caddyfile` | `--profile integrations`, loopback only; the tester itself publishes no port                                                                                                                                                                      |
| frontend copies            | `<frontend>/scripts/e2e/tls/`                                                          | `sync:frontend` copies the same three files; its Cypress sink serves the leaf                                                                                                                                                                     |

The private key is public on purpose: it is a fixture, valid only for loopback and one compose
name. The CA's own key is thrown away when the fixtures are made, and the CA is
**name-constrained** to those names, so trusting it on a developer machine lets nobody vouch for a
real host. GitHub secret scanning flags a committed private key once; the alert is closed as
`used_in_tests` (a user-only action in the repository's security settings).

**Remake** (before the ten years run out; a unit test fails a month ahead):

```sh
npm run tool -- scenario:tls      # needs the openssl CLI; rewrites the three files
npm run sync:frontend     # hands the same three to the paired frontend
```

**A twin trusts the same CA** the way its runtime does: PHP's cURL reads `CURLOPT_CAINFO` or
`SSL_CERT_FILE`, pointing at `webhook-sink-ca.pem`.

## Alert rules {#alert-rules}

This module's own rules are in its `alerts.yaml`, with their `promtool` cases in `alerts.test.yaml`; `npm run regenerate` joins them into the app rules ([Prometheus](../operate/prometheus.md#alert-rules)). Every threshold is a starting point: tune it to your traffic before trusting it. <!-- doc-paths:ignore -->

| Alert                                | What it means                                                             |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `WebhookDeliveriesFailingEverywhere` | zero successful webhook deliveries in 30 min while attempts keep arriving |
| `WebhookRetriesStalled`              | webhook deliveries stay overdue for 15 min straight                       |

## Where it departs from the template

`consumers` is filled here: the module owns a queue (`worker.webhook.deliver`). Its presenters live in `presenters.ts`, plural, one function per resource shape: subscriptions AND deliveries. A route-per-file factory group shares one file for the subscription enable and disable doors (`post-subscription-enable.ts`). See [The module template](../understand/modules-template.md).

## Tenancy

The fan-out (`services/publish.ts`) matches every enabled subscription against an event with no tenant filter at all. That is correct here: there is only one site's subscriptions to match. `webhooks.tenant` is one of the explicit tenant columns the code keeps. See [Tenancy](../understand/tenancy.md).

## Telling recipients of an erasure

Subscribe every integration that syncs customers to `user.erased` and `user.updated` (Art. 19).

No new queue, no new dependency. The relay hands rows to the same in-process bus every module
already subscribes to. Before it does, it checks the row against the event's schema in the
`domain-events` section of `asyncapi.yaml` (see [Domain events](../build/asyncapi-workflow.md#domain-events)):
a name the contract does not declare, or a payload that fails its schema, fails the dispatch like a
throwing consumer would, so the row is retried and then parked `dead`. An unknown field is dropped,
not refused. No broker is involved: nothing here crosses a process boundary that was not already
crossed by `webhooks`' own queue.

## When the broker is down

A webhook delivery already is a durable row, so it does not write a `jobs` row. While the broker is down the worker runs the module's `fallbackSweep` (`sendDueWebhookDeliveries`) and sends what is due, and the cron sweep leaves those rows alone so nothing is sent twice. The worker also serves `GET /observability/metrics`, because `webhook_delivery_attempts_total` and `queue_jobs_dead_lettered_total` move only in the worker. See [RabbitMQ](../understand/rabbitmq.md#when-the-broker-is-down).

## The `integrations` profile is where a real consumer would go

`webhook-tester` answers _"did we send it, and what did it look like?"_ — the everyday need, and
the reason it is the default sink.

It does not answer _"can a real consumer actually use this?"_. No sink we point at ourselves can:
that claim needs a tool the audience already uses — n8n, Zapier, Make — verifying a Standard
Webhooks signature in its own environment and calling back in with an API key.

**Nothing is planned for that, deliberately.** It is recorded here because the profile is the
seam it would attach to: another service on this same group, SQLite-backed, a seeded workflow
mounted read-only, and **nothing under `src/`** — the application must not be able to tell whether
it is running. Anyone reaching for it should know the licence question comes first: n8n is
fair-code under the Sustainable Use License, where the line is internal use versus reselling, not
commercial versus non-commercial.

The containers: [Docker & Podman reference](../build/docker-and-podman-reference.md).

## Its writes answer the subscription

A subscription write answers the subscription itself, and `GET /webhooks/subscriptions/{id}` is the item read that backs it. A subscription's secret is a line of the subscription with no life of its own, so it is written through its parent and the parent is what the write answers. Its value alone has a read, [reading a secret again](#reading-a-secret-again). See [Write methods: POST](../understand/write-methods-post.md).

## SSRF: the outbound path it owns

This module is one of the two paths where a URL that comes from outside is fetched: outbound webhooks POST to a URL the subscriber registered. They reach the kernel's guard, `infrastructure/adapters/ssrf-guard.ts`, through one request function, `pinnedHttpsRequest` (`infrastructure/adapters/pinned-https.ts`), the one outbound path for a user-supplied URL. The guard does no redirect handling: a 3xx must not be followed without re-running the same check on the `Location` header, and the simplest correct answer, refusing every redirect outright, is the caller's job. `webhook-delivery.ts` does exactly that. A deployment that never sends webhooks removes the module, and that one path goes with it. See [SSRF](../understand/defences/ssrf.md).

## Its `domain/` folder

The delivery has a four-state status and no transition table: its moves are atomic claims in `repository.ts`, a database concern. The `domain/` folder exists for the retry ladder and the auto-disable limits (`backoff.ts`, `rules.generated.ts`) and the event filter. See [The domain folder](../understand/domain-layer-folder.md).

## Its public events

`webhooks` is labelled `core`: delivery, retries and signing are generic, and each module declares its own public events on its manifest (`publicEvents`, resolved by `kernel/registry.ts`'s `resolvePublicEvents`), so `webhooks` subscribes to whatever is registered instead of importing another module's event constants directly. See [Subdomains](../understand/strategic-ddd-subdomains.md#4a-core-and-shop).

## `sweep:webhook-retries`, its scheduled job

`sweep:webhook-retries` (`src/modules/webhooks/jobs.ts`) re-sends deliveries that are due a retry, and is the worked example of a module's scheduled job ([Module lifecycle](../build/module-lifecycle.md)).

## Its idempotency

`POST /webhooks/subscriptions` takes an optional `Idempotency-Key`. The ledger keeps the answer without `secret` ([what a failure stores](../understand/idempotency.md#what-a-failure-stores)), so a repeat answers the webhook already made, without it. Signed-in staff read it on the webhook's page ([reading a secret again](#reading-a-secret-again)). A program cannot, so after a repeat it rotates (`update:WebhookSubscription`) or asks the staff.

The limits:

- A repeat sent while the first still runs answers 409 `IDEMPOTENCY_IN_FLIGHT`; sending again gets the answer.
- If no answer was ever noted (the process stopped in the middle), a repeat after five minutes runs again, and may make a second webhook.

A rotation (`POST .../secrets`) takes no key: see [named exceptions](../understand/idempotency.md#named-exceptions).

## It reacts to events instead of being imported

`webhooks` is the worked example of a subscriber that reacts to the domain event bus (`kernel/events.ts`) instead of being imported ([Dependency graph](../build/dependency-graph.md)). Its AsyncAPI server `subscriberEndpoint` is a variable server, listed in [AsyncAPI workflow](../build/asyncapi-workflow.md).

## Its fast fields

`GET /webhooks/subscriptions` and `/{id}` carry a failure streak and auto-disable state that deliveries write (`timestamps: false`). Cache `private, no-cache`, FE staleTime 0: passes, because the FE re-checks, so health is never kept.

## Its delivery path through the broker

The webhook path through the broker is covered by the live e2e and `tests/integration/delivery.test.ts`, which is why the broker suite leaves it out ([Broker testing](../build/broker-testing.md)).

## Its row in the denial-of-service table

| Attack                        | How it works                         | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notification / webhook floods | user-triggered fan-out with no quota | Three paths send to a user-supplied destination: webhook delivery (a subscriber's URL, behind the SSRF guard — see [SSRF](../understand/defences/ssrf.md#making-the-server-fetch)), and signup and email change (a mailbox the caller names). The mail paths are bounded per recipient by `mailRecipientLimiter` (a per-mailbox daily budget, `account/mail-budget.ts`) on top of the caller budgets. |

## What it adds to the shared infrastructure pages

- RabbitMQ: `WORKER_CHANNELS.WEBHOOK_DELIVER` is its generated worker channel ([RabbitMQ usage](../understand/rabbitmq-usage.md)).
- Redis cache workers: delivering a webhook changes no cached resource, so the worker needs no cache invalidation ([Redis cache workers](../understand/redis-cache-workers.md)).
- Workers: the `standard` role takes webhook deliveries beside mail ([Scaling](../understand/scaling.md)).

## Its 409

A subscription write past the cap answers 409 `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED`: deleting a record would let the same request through. Creates sent at the same instant can rarely leave one subscription more than the cap. See [Write methods: errors](../understand/write-methods-errors.md).

## Read next

- [Webhook delivery, switches and updates](./webhooks-delivery.md) — a deeper page of this module
- [Events & Logging](../understand/events-and-logging.md) — the event bus webhooks subscribe to
- [RabbitMQ](../understand/rabbitmq.md) — the broker behind delivery
- [The AsyncAPI workflow](../build/asyncapi-workflow.md) — how an event is declared
- [Modules overview](./start.md) — the whole context map
