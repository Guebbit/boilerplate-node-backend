---
type: reference
audience: [anyone]
---

# Modules

`src/modules/` is most of the repository, and almost none of it is unique. Every domain is built
from the same two dozen file shapes, so this page explains each **shape** once and then says
which module carries which.

A module is a typed value declared in its manifest, not a folder convention — see
[Modules](../understand/modules.md) for what that buys and
[Adding & Removing a Module](../build/module-lifecycle.md) for the lifecycle.

::: tip This page explains shapes. For a domain, read its page.
Everything below describes a **file shape** — what a `repository.ts` is, wherever you find one.
What each domain does with those shapes, which of them it carries, and what it owns is on its own
page under [Modules](../modules/start.md).

This page is the whole catalogue: what a shape IS, and which shapes exist. A file in a module folder
that matches none of them is either a new shape worth a row here or a file in the wrong place, and
both are a review question — a test that held the tree to this list was two copies of one catalogue,
free to disagree with each other.
:::

---

## The shape of one module

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 35, 'rankSpacing': 45}}}%%
flowchart TD
    Manifest["module.ts<br/><i>the declaration</i>"] --> Routes["routes.ts"]
    Routes --> Controllers["controllers/"]
    Controllers --> Service["service.ts<br/>or services/"]
    Service --> Domain["domain/<br/><i>pure rules</i>"]
    Service --> Repo["repository.ts"]
    Repo --> Model["model.ts"]
    Manifest -.-> Side["locales/ · audit.ts<br/>metrics.ts · analytics.ts · events.ts"]

    classDef dec fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef layer fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef pure fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef side fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class Manifest dec;
    class Routes,Controllers,Service,Repo,Model layer;
    class Domain pure;
    class Side side;
```

## The core shape

Most modules have all of these. `antibot`, `observability`, `shop`, `sitemap` and `stats`
are the exceptions — none owns a collection, so none has a `model.ts`/`repository.ts` — everything
else here still holds.

| Pattern                          | What it is                                                                                                                                                                                                                                                                                                               | Read next                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `src/modules/*/module.ts`        | The manifest, and the only file the application loads directly. Declares the module's name, base path, router, locales and event subscriptions. Everything else in the folder is reached through it.                                                                                                                     | [Modules](../understand/modules.md) · [Strategic DDD](../understand/strategic-ddd.md)                                       |
| `src/modules/*/module.yaml`      | The module's descriptor: a one-line `summary`, its `subdomain`, its `tier:` tag and the `dependsOn` allow-list. Read by `.dependency-cruiser.cjs` and the docs generators, not by the running app.                                                                                                                       | [Strategic DDD](../understand/strategic-ddd.md)                                                                             |
| `src/modules/*/routes.ts`        | The URL surface: one line per endpoint, naming its middlewares, the role it requires and the controller it lands on. Reading it top to bottom is reading the module's API.                                                                                                                                               | [Endpoints](endpoints.md)                                                                                                   |
| `src/modules/*/controllers/*.ts` | One file per operation, named for the verb it serves. Reads inputs, calls the service, answers through the response serialisers — and catches, which `scripts/eslint/controller-chain-must-catch.ts` enforces. The filename convention is `<verb>-<thing>.ts` so `ls controllers/` sorts into the shape of the resource. | [Layers](../understand/layers.md) · [Request Flow](../understand/request-flow.md)                                           |
| `src/modules/*/service.ts`       | The domain decision, and the layer that owns status-code meaning. Past roughly 300 lines it becomes a services directory with a barrel.                                                                                                                                                                                  | [Layers](../understand/layers.md)                                                                                           |
| `src/modules/*/services/*.ts`    | The same tier once it outgrew one file, split by what the operations do rather than by which route reaches them.                                                                                                                                                                                                         | [Layers](../understand/layers.md)                                                                                           |
| `src/modules/*/repository.ts`    | Every query this module makes, built on the shared base repository. The only tier that talks to Mongoose.                                                                                                                                                                                                                | [MongoDB & Mongoose](../understand/mongodb-mongoose.md) · [Layers](../understand/layers.md)                                 |
| `src/modules/*/model.ts`         | The Mongoose schema, its indexes and its serialisation rules — the collection's shape.                                                                                                                                                                                                                                   | [MongoDB & Mongoose](../understand/mongodb-mongoose.md)                                                                     |
| `src/modules/*/openapi.yaml`     | This module's slice of the REST contract. The root `openapi.yaml` is bundled from these; a fragment is never edited to match code, code is written to match it.                                                                                                                                                          | [Contract Ownership & Fragmentation](../build/contract-fragmentation.md) · [OpenAPI Workflow](../build/openapi-workflow.md) |
| `src/modules/*/locales/*.json`   | This module's user-facing strings, one file per language. `scripts/eslint/no-hardcoded-user-text.ts` is what keeps them from being written inline.                                                                                                                                                                       | [App, Kernel & Types](./src-app.md)                                                                                         |
| `src/modules/*/templates/*.ejs`  | This module's own email/PDF templates, collected by `app.ts` via `AppModule.templates`. Only the shared include partials no module owns (an email head, the common footer) live outside a module, in `shared/templates/layouts/`.                                                                                        | [Email & PDF Rendering](../understand/email-and-rendering.md)                                                               |

## The optional shape

Present when the domain needs it. A module that has none of these is not incomplete; it is small.

| Pattern                                          | What it is                                                                                                                                                                                                                                                                                                                            | Read next                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/modules/*/index.ts`                         | The public barrel: what siblings are allowed to import. Reaching past it into a module's internals is a lint error, so this file _is_ the module's published surface.                                                                                                                                                                 | [Strategic DDD](../understand/strategic-ddd.md)                                               |
| `src/modules/*/domain/*.ts`                      | Pure rules over plain data — no Mongoose, no Express, and lint-guaranteed free of both. A rule returns a verdict and the service maps it to a status code.                                                                                                                                                                            | [Domain Layer](../understand/domain-layer.md) · [Tactical DDD](../understand/tactical-ddd.md) |
| `src/modules/*/events.ts`                        | The domain events this module publishes and subscribes to — the sanctioned channel between two modules that cannot own each other.                                                                                                                                                                                                    | [Events & Logging](../understand/events-and-logging.md)                                       |
| `src/modules/*/audit.ts`                         | Which of this module's operations are written to the audit trail, and under what action names. `tests/cross-cutting/audit-actions.test.ts` holds the vocabulary together.                                                                                                                                                             | [Every audit action](../modules/audit-logs.md#every-action)                                   |
| `src/modules/*/metrics.ts`                       | The domain counters and histograms this module registers with Prometheus, beyond the HTTP metrics every route already gets.                                                                                                                                                                                                           | [Prometheus](../operate/prometheus.md)                                                        |
| `src/modules/*/analytics.ts`                     | The product-analytics events this module emits. Owned by the module and published to no one: the paired frontend sends only its own browser events, straight to Umami.                                                                                                                                                                | [Product Analytics](../understand/analytics.md)                                               |
| `src/modules/*/emails.ts`                        | Which templates this module sends and what they are given. The templates themselves are EJS files under this module's own `templates/` directory (`AppModule.templates`).                                                                                                                                                             | [Email & PDF Rendering](../understand/email-and-rendering.md)                                 |
| `src/modules/*/probes.ts`                        | The requests the contract cannot describe — the calls that prove the API REJECTS things. Emitted into every client collection after this module's contract-derived requests.                                                                                                                                                          | [Contract request data](../build/contract-request-data.md)                                    |
| `src/modules/*/factories.ts`                     | Factories for tests, on top of the shared persistence factory helpers. Production code, deliberately — a sibling's contract suite may need to build this module's documents.                                                                                                                                                          | [Unit Testing](../build/unit-testing.md)                                                      |
| `src/modules/*/presenter.ts`                     | The one place a stored document becomes the contract's shape, so every read path agrees rather than casting `.toJSON()` in each.                                                                                                                                                                                                      | [Request Flow](../understand/request-flow.md)                                                 |
| `src/modules/*/presenters.ts`                    | The same job as `presenter.ts`, split by resource, for a module (`locales`, `webhooks`) that presents more than one document.                                                                                                                                                                                                         | [Layers](../understand/layers.md)                                                             |
| `src/modules/*/jobs.ts`                          | The scheduled jobs this module owns, declared as data (`JobDeclaration`). `docker/crontab` is generated from them.                                                                                                                                                                                                                    | [Ops](./ops.md#scheduled-jobs)                                                                |
| `src/modules/*/rate-limits.ts`                   | This module's rate-limit budgets as data (`RateLimitBudget`, declared on `module.ts`'s `rateLimits`), turned into middleware by `buildRateLimiter`.                                                                                                                                                                                   | [Security](../understand/security.md#the-rate-limit-budgets)                                  |
| `src/modules/*/pii.ts`                           | Field-level encryption of the personal text this module stores (`addresses`, `invoicing`, `orders`), under the shared `NODE_PII_ENCRYPTION_KEY` ring.                                                                                                                                                                                 | [Data protection](../understand/data-protection.md)                                           |
| `src/modules/*/authorization.yaml`               | The permission rules and sets this module defines, and the verbs it declares itself. `npm run regenerate` assembles them into `shared/authorization-keys.generated.yaml`.                                                                                                                                                             | [Authorization](../understand/authorization.md)                                               |
| `src/modules/*/authorization-roles.yaml`         | The roles this module declares, the sets it grants to a role or an audience, and the words it gives them. `npm run regenerate` merges them into `shared/rules/authorization-roles.yaml`.                                                                                                                                              | [Authorization model](../understand/authorization-model.md#a-module-adds-to-the-roles)        |
| `src/modules/*/alerts.yaml` · `alerts.test.yaml` | The Prometheus alert group this module owns and its `promtool` cases (`account`, `api-keys`, `audit-logs`, `inventory`, `observability`, `payments`, `users`, `webhooks` and `zammad` have one <!-- doc-paths:ignore -->). `npm run regenerate` joins them into `docker/observability/prometheus.alert-rules.yaml` and its test file. | [Prometheus](../operate/prometheus.md#alert-rules)                                            |
| `src/modules/*/asyncapi.yaml`                    | This module's slice of the realtime contract, bundled into the root `asyncapi.yaml` the same way the REST fragments are.                                                                                                                                                                                                              | [AsyncAPI Workflow](../build/asyncapi-workflow.md)                                            |

::: tip A module's seed records are not in this folder
`scenarios/<name>.ts`, outside `src/` entirely, upserted through the shared seeding primitive and
collected from disk by `npm run regenerate` into `scenarios/module-fixtures.generated.ts` — what `npm run scenario:apply` and the demo profile put in the
database. See [Data](./data.md) and [Demo profile](../build/demo-profile.md).
:::

## The one-offs

A few shapes exist in exactly one module each (and `config.ts` in several). They are
genuine one-offs rather than a naming drift: each is a piece of a domain no other domain has, and
three of them are `account`'s, because proving who somebody is has more moving parts than any
other domain here.

| Pattern                                     | What it is                                                                                                                                                                                                                                                                                                                                             | Read next                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `src/modules/*/session/*.ts`                | `account` only. The session mechanics kept out of the services: JWT signing and verification, cookie shape and flags, the lifetimes both read, and the two tails every login shares.                                                                                                                                                                   | [Sessions](../modules/account-sessions.md)                                               |
| `src/modules/*/two-factor/**.ts`            | `account` only. The second-factor registry and one handler per channel, so gaining a method is a file rather than a branch in the login flow. The crypto for each storage form sits beside it.                                                                                                                                                         | [Two-factor auth](../modules/account-two-factor.md)                                      |
| `src/modules/*/oauth/**.ts`                 | `account` only. The identity-provider port, its registry, and the CSRF state cookie carried across the redirect. Nested a level deeper than `payments`' port, since the providers are its leaves.                                                                                                                                                      | [OAuth](../modules/account-oauth.md)                                                     |
| `src/modules/*/providers/*.ts`              | `payments` (the payment provider port and the fake implementation behind it, so nothing above the port knows which processor is wired in) and `invoicing` (the e-invoicing port and its one shipped `pdf` implementation).                                                                                                                             | [Layers](../understand/layers.md)                                                        |
| `src/modules/*/config.ts`                   | The env-derived settings one domain owns, read per call through the module's slice, which parses once per process, so a test override lands on the next read. `inventory`'s reservation thresholds, `payments`' currency, `webhooks`' ring key and cap, `products`' two VAT rates, `orders`' shop identity.                                            | [Ops](./ops.md)                                                                          |
| `src/modules/*/apps.ts`                     | `locales` only. The app registry — which keyspaces this deployment holds words for, read from the environment and published by the module's own route.                                                                                                                                                                                                 | [i18n](../understand/i18n.md)                                                            |
| `src/modules/*/transport/*.ts`              | `webhooks` only: the delivery substrate its own queue consumer calls (sign via Standard Webhooks, SSRF-check via `@infrastructure/adapters/ssrf-guard`, POST, time out). Kept out of `services/` because it is protocol/infrastructure mechanics, not a domain decision.                                                                               | [webhooks](../modules/webhooks.md#the-delivery-path)                                     |
| `src/modules/*/asyncapi.webhooks.yaml`      | A module's own public webhook events: channels, operations, messages and payloads. A fragment, not a document: the bundler merges it into the `webhooks` section only while `webhooks` exists, and `GET /webhooks/events` lists it only while the module is registered. `delivery`, `orders`, `payments`, `returns` and `notes` each ship one.         | [Contract Fragmentation](../build/contract-fragmentation.md#module-owned-webhook-events) |
| `src/modules/*/asyncapi.internal.yaml`      | A module's own PRIVATE queue contract, merged into `asyncapi.yaml` and never `asyncapi.public.yaml`, unlike `asyncapi.yaml`'s public event catalogue. `webhooks` (`worker.webhook.deliver`) and `account` (`worker.account.export`) each declare one.                                                                                                  | [Contract Fragmentation](../build/contract-fragmentation.md)                             |
| `src/modules/*/asyncapi.domain-events.yaml` | A module's own domain events: one channel per event it emits (`x-transport: outbox` or `in-process`), with its payload schema. A fragment, merged into the backend-only `domain-events` section, never `asyncapi.public.yaml`. The generator turns it into `DomainEventMap`, and the outbox checks a stored row against it. Fourteen modules ship one. | [AsyncAPI Workflow](../build/asyncapi-workflow.md#domain-events)                         |

::: tip Where the tests are
Every module also carries its own unit, contract and factory files. They are catalogued on
[Tests](./tests.md), with the rest of the suite.
:::

## Which module carries which

Per-module answers live on the [Modules](../modules/start.md) pages, one per domain, listed on
[its overview](../modules/start.md#every-module).

Deliberately not restated here. This page says what a SHAPE is — one answer for every
domain; a module page says what its domain DECIDED. Which module happens to carry a `metrics.ts`
today is neither, and is answered in one command:

```bash
ls src/modules/*/metrics.ts
```
