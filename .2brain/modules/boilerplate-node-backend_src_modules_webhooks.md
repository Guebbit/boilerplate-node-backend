---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/webhooks/
files: 40
updated: 2026-12-29T06:52:37.618913+00:00
---

# src/modules/webhooks/

## Purpose

The `webhooks` module handles outbound webhooks. Tenants subscribe to a slice of the public event catalogue. The module turns matching domain events into signed HTTPS deliveries, retries failures with backoff, and auto-disables subscriptions that keep failing. It also provides the admin surface over subscriptions, the delivery log, replay, and signing-secret management. It is a self-contained module: it declares its own routes, jobs, queue consumer, metrics, permissions, audit actions, and contracts through its manifest, and other modules never import it except through its barrel.

## Key parts

- **Manifest and public surface**
  - `module.ts` wires routes, jobs, the queue consumer, config, re-encryption and personal-data handling into the kernel registry.
  - `index.ts` is the only surface siblings may import from.
  - `config.ts` has typed getters that read the environment on each call.
- **Data layer**
  - `model.ts` defines the `webhooksubscriptions` and `webhookdeliveries` collections.
  - `repository.ts` builds on the shared `createRepository` and adds atomic delivery claims and subscription-matching queries.
  - `presenters.ts` converts stored documents into wire shapes.
- **HTTP layer**
  - `routes.ts` is the `/webhooks` router. Every route is permission-gated.
  - `secret-routes.ts` is a separate router for reading a signing secret. It needs `isAuth`, so API keys and personal tokens are refused.
  - Controllers live in the `controllers/` subdirectory.
- **Services (`services/`)**
  - `subscriptions.ts` and `deliveries.ts` handle CRUD, listing and replay.
  - `actions.ts` computes which actions a caller may take.
  - `catalog.ts` builds the public event catalogue.
  - `publish.ts` is the domain-event subscriber. It matches events to subscriptions, writes delivery rows and enqueues them.
  - `enqueue.ts` publishes the queue message, which carries only the delivery id.
  - `attempt.ts` is the shared delivery attempt for both the queue and replay paths.
  - `sweep.ts` is the retry sweep, which picks up due rows and expired `in_flight` leases.
  - `reencrypt.ts` and `read-refusal.ts` cover key rotation and the shared refusal error.
  - `index.ts` collects the operations into `webhooksService`.
- **Domain rules (`domain/`)**
  - Pure, I/O-free rules. `backoff.ts` covers retry delays and auto-disable. `event-filter.ts` does exact-match-or-`'*'` filtering.
  - `rules.yaml` holds the same numbers as data for the PHP counterpart. `rules.schema.ts` validates it and declares the generated output.
- **Transport (`transport/`)**
  - `webhook-delivery.ts` does the SSRF-checked, timed-out HTTPS POST. It never rejects.
  - `webhook-signing.ts` signs payloads per Standard Webhooks using `node:crypto`.
  - `secrets.ts` encrypts the secret ring and handles minting, rotating and dropping entries.
- **Declarative config and contracts**
  - `authorization.yaml` and `authorization-roles.yaml` define permissions and role grants.
  - `openapi.yaml` is the HTTP contract.
  - `asyncapi*.yaml` files cover the public event catalogue, the internal `worker.webhook.deliver` queue, and the auto-disable domain event.
  - `alerts.yaml` and `alerts.test.yaml` hold the Prometheus alert rules and their tests.
  - `npm run regenerate` merges several of these files into root-level generated files.
- **Observability, audit, events, jobs**
  - `metrics.ts` registers fleet-wide delivery metrics on the shared `metricsRegistry`.
  - `audit.ts` registers audit actions, including the read of a secret.
  - `events.ts` declares the domain events this module emits.
  - `jobs.ts` declares the retry sweep job.
- **Tests**: `tests/verify-signature.fixture.ts` is an independent Standard Webhooks verifier used only by tests.

## How it connects

- **`src/kernel/`**: `module.ts`, `jobs.ts`, `events.ts` and the authorization and contract files feed the kernel registry.
- **Other modules (`account`, `notes`, `users`)**: The dependency runs from webhooks to them through domain events. Publishing modules name events in their manifests' `publicEvents`, and `publish.ts` subscribes to those. Neither side imports the other.
- **`src/infrastructure/`**: The module uses the persistence layer (`createRepository`, Mongoose), HTTP and auth middleware, config, and observability (`metricsRegistry`). It also uses security infrastructure for versioned-secret encryption and re-encryption.
- **`shared/` and the repo root**: Generated artifacts are written to `shared/rules/authorization-roles.generated.yaml` and `docker/observability/prometheus.alert-rules.yaml`. The shared contracts' `asyncapi.domain-events.yaml` also merges in the fragment. `scripts/docs/` is linked in the dependency graph, but the files provided don't show how.

## Where to start

- `module.ts` shows what the module registers with the kernel: routes, jobs, the queue consumer, and which events it reacts to.
- `services/publish.ts`, then `services/attempt.ts`, walk the delivery path from domain event to signed HTTP request and recorded outcome. `model.ts` helps with the data shapes.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_webhooks["src/modules/webhooks/"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_notes["src/modules/notes/<br/>42 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_webhooks_controllers["src/modules/webhooks/controllers/<br/>14 files"]
    m_src_modules_webhooks --- m_scripts_docs
    m_src_modules_webhooks --- m_shared
    m_src_modules_webhooks --- m_src_infrastructure
    m_src_modules_webhooks --- m_src_infrastructure_adapters
    m_src_modules_webhooks --- m_src_infrastructure_config
    m_src_modules_webhooks --- m_src_infrastructure_http
    m_src_modules_webhooks --- m_src_infrastructure_observability
    m_src_modules_webhooks --- m_src_infrastructure_persistence
    m_src_modules_webhooks --- m_src_kernel
    m_src_modules_webhooks --- m_src_modules_account
    m_src_modules_webhooks --- m_src_modules_notes
    m_src_modules_webhooks --- m_src_modules_users
    m_src_modules_webhooks --- m_src_modules_webhooks_controllers
    style m_src_modules_webhooks stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]] · [[boilerplate-node-backend_src_modules_webhooks_controllers|src/modules/webhooks/controllers/]]

## Files
- `src/modules/webhooks/alerts.test.yaml` — Promtool-style unit test cases for the alert rules defined in `src/modules/webhooks/alerts.yaml`. The file holds cases only. It is joined into a generated root test file by `npm run regenerate`, and the root file supplies `rule_files` and the interval.
- `src/modules/webhooks/alerts.yaml` — Defines the Prometheus alert rules for the webhooks module. `npm run regenerate` joins this file into `docker/observability/prometheus.alert-rules.yaml`. It holds rules only. The header and any other groups belong to the root file.
- `src/modules/webhooks/asyncapi.domain-events.yaml` — An AsyncAPI fragment (not a full document) that declares the domain events the webhooks module emits. Per its header comment, it is merged into the `domain-events` section of the shared contracts' `asyncapi.domain-events.yaml` and is backend-only. Today it describes one event: a webhook subscription being auto-disabled after repeated delivery failures.
- `src/modules/webhooks/asyncapi.internal.yaml` — Declares the `webhooks` module's private AsyncAPI fragment: the `worker.webhook.deliver` RabbitMQ queue used to hand outbound webhook deliveries from the module's subscriber to the webhook worker. It is kept separate from the module's public event catalogue in `./asyncapi.yaml`.
- `src/modules/webhooks/asyncapi.yaml` — The shared half of the webhooks module's public event catalogue, written as an AsyncAPI 3.0.0 document. It defines what every webhook event has in common: the subscriber server, the common headers and a few copied scalar schemas. The channels (the individual events) are not defined here.
- `src/modules/webhooks/audit.ts` — Declares the audit actions the webhooks module emits and registers them into the app-wide audit action type by module augmentation. Every write to a webhook subscription is audited, not only deletion. The one read that returns a secret is audited too. The reason given is that a subscription's `url` and secret ring are likely subjects of later data-protection questions.
- `src/modules/webhooks/authorization-roles.yaml` — Declares which authorization permissions the webhooks module grants to each role. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.
- `src/modules/webhooks/authorization.yaml` — Declares the permission rules and permission sets for the `webhooks` module. Each rule is an action on a subject (`WebhookSubscription` or `WebhookSecret`), scoped to a tenant. The sets bundle those rules into named groups.
- `src/modules/webhooks/config.ts` — Declares the webhooks module's environment-derived configuration and exposes typed getters for it. Values are read on each call rather than captured at import, so tests can vary them per case. A deployment changes one with a restart. The file notes this is the pattern every module's `config.ts` follows.
- `src/modules/webhooks/domain/backoff.ts` — Defines the pure rules for webhook delivery retry backoff and subscription auto-disable. It gives the sweep, the worker and the unit tests one shared table instead of separate opinions about "how long until the next try". The numbers describe the shape of the backoff (short delays, then hours). They don't promise precision, because granularity is the sweep interval.
- `src/modules/webhooks/domain/event-filter.ts` — Pure, I/O-free check for whether a published event matches a webhook subscription's event filter. The rule is deliberately minimal: exact membership, or the `'*'` wildcard to opt into everything. There is no glob or prefix matching, because the public event catalogue (`GET /webhooks/events`) is small and flat, so callers can list the events they want.
- `src/modules/webhooks/domain/index.ts` — Barrel file for the webhooks module's pure domain rules. It re-exports the contents of two files (`backoff` and `event-filter`) as a single flat namespace. The header comment says they are re-exported flat, not as namespaces, because with only two files a name collision is unlikely.
- `src/modules/webhooks/events.ts` — Declares the domain events that the webhooks module emits. The events are described in `./asyncapi.domain-events.yaml`. They are internal facts for sibling modules to consume. They are never deliveries to a webhook subscriber.
- `src/modules/webhooks/index.ts` — Public barrel for the webhooks module. It is the only surface sibling modules may import from. It re-exports the module's services, domain, events, and model types, and nothing else.
- `src/modules/webhooks/jobs.ts` — Declares the scheduled jobs owned by the `webhooks` module. Currently that is a single job, the delivery retry sweep. The kernel registry picks up this list. See `docs/reference/ops.md#scheduled-jobs` for the reference docs.
- `src/modules/webhooks/metrics.ts` — Defines the webhooks module's domain Prometheus metrics and registers them on the shared `metricsRegistry`, so a single `/metrics` scrape includes them alongside the HTTP metrics. They exist to back two fleet-wide alerts, `WebhookDeliveriesFailingEverywhere` and `WebhookRetriesStalled`. Those alerts signal an outage on our side, as opposed to the per-subscription auto-disable event.
- `src/modules/webhooks/model.ts` — Defines the two Mongoose collections the webhooks module owns. `webhooksubscriptions` holds a tenant's standing subscription to a slice of the public event catalogue. `webhookdeliveries` holds one row per event × subscription and tracks attempts through to success or exhaustion. This file contains the schemas, document types, indexes, serialization, and model entrypoints.
- `src/modules/webhooks/module.ts` — Manifest entry for the `webhooks` module: outbound webhook subscriptions, the delivery log, and the admin surface over both. It wires the module's routes, jobs, queue consumer, config, re-encryption and personal-data handling into the kernel registry. It reacts to domain events that other modules name in their manifests' `publicEvents`. Neither side imports the other.
- `src/modules/webhooks/openapi.yaml` — OpenAPI 3.1.0 contract (v0.1.0, titled "webhooks — module contract") for the webhooks module. It describes outbound webhook subscriptions, the delivery log, replay, and the public event catalogue. All operations are filed under a single `Webhooks` tag (`x-family: Core`).
- `src/modules/webhooks/presenters.ts` — Converts stored webhook documents into their wire shapes. Webhooks serve two resources, a subscription and its delivery log, so the file has one presenter for each. The `create` and `secrets` controllers add a plaintext secret on top of the subscription presenter. All other subscription reads and the delivery reads return these shapes unchanged.
- `src/modules/webhooks/repository.ts` — Defines the Mongo repositories for the two webhook collections (`webhooksubscriptions` and `webhookdeliveries`). It builds on the shared `createRepository` factory and adds the queries the factory has no shape for. These include atomic delivery claims for the queued/sweep and admin-replay paths, and finding every enabled subscription an event might match.
- `src/modules/webhooks/routes.ts` — Defines the Express router mounted at `/webhooks`. It exposes the admin surface for webhook subscriptions, the delivery log, delivery replay, and the event catalogue. Every route is permission-gated; there are no public routes.
- `src/modules/webhooks/rules.schema.ts` — Defines the Zod schema for `rules.yaml` in the webhooks module. It also declares what `npm run regenerate` writes from that file. The rules are the retry ladder and the auto-disable thresholds. These are numbers that a PHP twin also copies, and they are kept here as data.
- `src/modules/webhooks/rules.yaml` — Plain-data definition of webhook delivery's retry and auto-disable numbers. It exists so the PHP counterpart can copy the same values. The file is not read at boot. `npm run regenerate` generates a TypeScript rules file from it. Units are encoded in key names, and the file contains no expressions, so durations are written out in full.
- `src/modules/webhooks/secret-routes.ts` — Defines a dedicated Express router for `GET /webhooks/subscriptions/:id/secrets/:secretId`, the only endpoint that returns a stored webhook signing secret. It is separate from the main webhooks router because it needs `isAuth` rather than `isAuthOrCredential`. The `read:WebhookSecret` permission is `credential: false`, so neither API keys nor personal tokens may read a secret.
- `src/modules/webhooks/secrets.ts` — Handles encryption at rest for webhook signing secrets and the operations on a subscription's secret ring: minting, rotating and dropping entries. Encryption is delegated to the shared versioned-secret infrastructure (AES-256-GCM under a versioned key ring). A plaintext secret exists only when it is minted and returned, while a delivery attempt signs with it, and while a reading answers it. The stored `WebhookSubscriptionDocument.secrets` never carries plaintext.
- `src/modules/webhooks/services/actions.ts` — Central place that decides what a caller may do to a webhook subscription or delivery, so clients don't re-derive the rules. Each action flag requires the permission key that names the act (`update:WebhookSubscription`, `delete:WebhookSubscription`, `read:WebhookSecret`). A caller without the key gets `false`. The state half of each rule is read off the stored row, so listing subscriptions needs no extra loading.
- `src/modules/webhooks/services/attempt.ts` — Implements the core webhook delivery attempt: SSRF-checked, signed POST of a delivery to its subscription, then recording the outcome on the delivery row and the subscription's failure streak. It is shared by the queued path (`processDeliveryJob`, registered as a consumer in the webhooks module manifest) and the admin `replay` path, so both define "recording an outcome" identically.
- `src/modules/webhooks/services/catalog.ts` — Holds the public webhook event catalogue. It is built from the `asyncapi.webhooks.yaml` fragment of each registered module. The same fragment files are bundled into the public AsyncAPI contract (`npm run contracts:bundle`). `GET /webhooks/events`, the subscribe check and the contract therefore read one source. A module that is not registered adds nothing.
- `src/modules/webhooks/services/deliveries.ts` — Service layer for the webhook delivery log. It exposes three operations: a paged, filterable `list`, a single-row `get`, and a synchronous `replay` that re-sends one delivery. All three are scoped to the caller's tenant.
- `src/modules/webhooks/services/enqueue.ts` — Single shared helper for publishing a webhook delivery attempt to the worker queue. Both the fast path (`publish.ts`, right after a delivery row is created) and the retry sweep (`sweep.ts`, for rows already due) use it. It follows the Claim Check pattern: the message carries only the delivery row's id, because the row in the database is the source of truth for everything an attempt needs.
- `src/modules/webhooks/services/index.ts` — The services barrel for the webhooks module. It gathers the operations from the module's service files into a single `webhooksService` object, and controllers call through that object instead of importing the bare functions. It also re-exports a few public types.
- `src/modules/webhooks/services/publish.ts` — The domain-event subscriber for the webhooks module. It listens to every domain event that a registered module's manifest maps to a `PublicEventTarget`. It projects each event into a public event and matches it against every enabled subscription's filter. For each match it writes one delivery row and enqueues one queue message. Publishing modules never import from `webhooks`, because the dependency runs the other way, through domain events.
- `src/modules/webhooks/services/read-refusal.ts` — Defines the single refusal returned when a caller tries to give a webhook receiver events they aren't allowed to read. It is shared by every write that hands an event stream to a receiver (create, update, secret rotation) and by replay, so they all produce the same error.
- `src/modules/webhooks/services/reencrypt.ts` — Moves every webhook subscription's ring secrets onto the newest `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`. It is run by the ops script `reencrypt` and is the webhooks-specific wrapper around the generic re-encryption support in `@infrastructure/security/reencrypt`.
- `src/modules/webhooks/services/subscriptions.ts` — Service layer for webhook subscription CRUD. It covers listing, fetching, creating, updating, enabling and disabling, adding and removing secrets in the ring, reading a secret, and deleting. Every read and write is scoped to `context.caller.tenantId`. Create and update also validate the URL and the event filter before anything is stored.
- `src/modules/webhooks/services/sweep.ts` — Implements the webhook retry sweep. It finds deliveries that are due for another attempt, including `in_flight` rows whose lease has expired, and either publishes them to the queue or sends them directly. This is the "degrade, don't drop" path. It runs away from the request, so a slow subscriber never slows the API.
- `src/modules/webhooks/tests/verify-signature.fixture.ts` — A test-only verifier for Standard Webhooks-signed deliveries. It is shared by the sign/verify round-trip unit test and the integration test that checks a real signed request. It is deliberately written independently of `src/modules/webhooks/transport/webhook-signing.ts`'s `signWebhookPayload` and doesn't reuse that file's private helpers. That way a passing round-trip test shows interop with the spec, not just that one function reverses another. The production codebase only sends webhooks and never verifies them, so this is not part of the production module's surface.
- `src/modules/webhooks/transport/webhook-delivery.ts` — Performs one outbound webhook delivery attempt: SSRF-check the URL, sign the payload, POST it over HTTPS, and enforce a timeout. It is the single function a worker calls to turn a queued delivery into an HTTP request and a recorded outcome. It never rejects, so a worker can always write a delivery-log row.
- `src/modules/webhooks/transport/webhook-signing.ts` — Signs outgoing webhook deliveries per the [Standard Webhooks](https://www.standardwebhooks.com) spec, using `node:crypto` HMAC directly instead of the `standardwebhooks` npm package. It only signs. This codebase sends webhooks and never verifies them. A verifier exists only in the test fixture `src/modules/webhooks/tests/verify-signature.fixture.ts`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
