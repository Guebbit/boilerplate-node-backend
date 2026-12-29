---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/persistence/
files: 20
updated: 2026-12-29T06:49:28.559087+00:00
---

# src/infrastructure/persistence/

## Purpose

This module is the shared MongoDB/Mongoose persistence layer. Feature modules build their repositories, schemas and write paths on top of it instead of reimplementing them. It covers the generic repository factory, field types (exact decimals, money, normalized email), optimistic concurrency, atomic status transitions, serialization to wire payloads, error classification, and Mongo-backed infrastructure (a job fallback queue, cron leases, command-latency metrics).

## Key parts

- **Repository building blocks**
  - `create-repository.ts` is the generic factory that gives each module's `repository.ts` CRUD and search against a Mongoose model and a declared `SearchSpec`. Modules spread its result into their own repository object. There is no `extends`.
  - `search.ts` holds the paging, safe-regex, stable-sort and collation helpers.
  - `changes.ts` applies update change-sets. `null` means "clear", and the field is stored as an unset path.
  - `serialize.ts` turns a stored document or lean/aggregate BSON into its wire payload (`_id` → `id`, `__v` dropped).
  - `config.ts` sets the default page size.
- **Field types and normalization**
  - `decimal-field.ts` stores exact decimals as `Decimal128` and exposes them as plain text.
  - `money-field.ts` builds on it and pads amounts to the currency's decimal places.
  - `normalize-email.ts` is the single email normalization, plus a stricter mailbox form used for budgets.
- **Concurrency and consistency**
  - `revision-plugin.ts` adds the `editRevision` counter, moved by an atomic `$inc`.
  - `versioning.ts` uses that counter for `If-Match` preconditions, carried in an `AsyncLocalStorage` scope. A stale value becomes a `PreconditionFailedError` (HTTP 412).
  - `conditional-status.ts` is the shared atomic "move to status X only if currently in Y" write.
  - `lease.ts` is a Mongo-backed lease that stops a periodic job running twice. It also records each job's last success and error. There is no fencing, so guarded jobs must be idempotent.
- **Operational infrastructure**
  - `job-store.ts` is the durable fallback queue for jobs when a configured broker is down. It also has an erasure helper that removes held jobs mentioning an email.
  - `command-metrics.ts` exposes a Prometheus histogram of DB command latency, fed by the MongoDB driver's command-monitoring events.
  - `image-writeback.ts` is the shared writeback for the image digest pipeline. Each module passes it a writeback built over its own model.
  - `retired-indexes.ts` lists dropped index names so `db:sync` can remove them.
  - `translatable-columns.ts` derives translation-port operations (exists, read default text, stamp edited) from a model.
- **Safety and testing helpers**
  - `external-key-query.ts` turns on `sanitizeFilter` for lookups keyed by outsider-supplied values. It is a second line of defense behind Zod validation.
  - `mongo-errors.ts` has predicates that classify Mongo errors by code or name.
  - `factories.ts` has helpers for test and seed factories.

## How it connects

The dependency graph links this module to the feature modules under `src/modules/` (`account`, `api-keys`, `audit-logs`, `locales`, `notes`, `observability`, `personal-tokens`, `users`, `webhooks`). They use its repository factory, field types, versioning and serialization. A few pieces are tied to specific callers:

- `command-metrics.ts` backs the `GET /observability/metrics/overview` endpoint, which reads the histogram's `_count` by name. This ties it to the observability modules.
- `mongo-errors.ts` lets the HTTP error interpreter classify Mongo failures without the persistence layer depending on HTTP concerns.
- `versioning.ts` raises `PreconditionFailedError`, which surfaces as a 412 at the HTTP layer.
- `config.ts` builds its config through the shared config framework, with defaults from generated shared defaults.
- `money-field.ts` relies on `@domain-primitives/money` for currency decimal places, and arithmetic in code uses its integer minor units.
- `image-writeback.ts` exists because the image worker sits below the modules and cannot import a model.

The graph also lists `src/app/`, `scripts/` and `src/kernel/`. The files above don't show how these relate, so the page doesn't describe them. The same goes for `src/infrastructure/adapters/`.

## Where to start

- `create-repository.ts` shows how every module's repository is assembled, and it pulls in `search.ts` and the serialization conventions.
- `versioning.ts`, with `revision-plugin.ts`, explains the `editRevision` and `If-Match` write rules that most update paths follow.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_persistence["src/infrastructure/persistence/"]
    m_scripts["scripts/<br/>77 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>17 files"]
    m_src_modules_locales["src/modules/locales/<br/>40 files"]
    m_src_modules_notes["src/modules/notes/<br/>42 files"]
    m_src_infrastructure_persistence --- m_scripts
    m_src_infrastructure_persistence --- m_src_app
    m_src_infrastructure_persistence --- m_src_infrastructure
    m_src_infrastructure_persistence --- m_src_infrastructure_adapters
    m_src_infrastructure_persistence --- m_src_infrastructure_config
    m_src_infrastructure_persistence --- m_src_infrastructure_http
    m_src_infrastructure_persistence --- m_src_infrastructure_observability
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_persistence --- m_src_modules_account
    m_src_infrastructure_persistence --- m_src_modules_account_services
    m_src_infrastructure_persistence --- m_src_modules_account_session
    m_src_infrastructure_persistence --- m_src_modules_api_keys
    m_src_infrastructure_persistence --- m_src_modules_audit_logs
    m_src_infrastructure_persistence --- m_src_modules_locales
    m_src_infrastructure_persistence --- m_src_modules_notes
    style m_src_infrastructure_persistence stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_account_session|src/modules/account/session/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · [[boilerplate-node-backend_src_modules_audit-logs|src/modules/audit-logs/]] · [[boilerplate-node-backend_src_modules_locales|src/modules/locales/]] · … and 6 more

## Files
- `src/infrastructure/persistence/changes.ts` — Helpers for applying an update's change-set to Mongoose documents and Mongo update documents. A `null` in a change-set means "clear this field", and a cleared optional field is stored as an unset path, not a literal `null`. This file converts between those representations.
- `src/infrastructure/persistence/command-metrics.ts` — Exposes a Prometheus histogram of database command latency, fed by the MongoDB driver's own command-monitoring events. Because the driver sees every command regardless of caller (repository method, direct `Model.updateOne`, aggregate), nothing is double-counted or missed. The `GET /observability/metrics/overview` endpoint reads the histogram's `_count` by name.
- `src/infrastructure/persistence/conditional-status.ts` — Provides the single shared atomic "move to status X only if currently in one of Y" write used by every module lifecycle. The status condition lives in the query filter rather than in a prior read, so two racing writers cannot both succeed (avoiding a double-ship or double-refund).
- `src/infrastructure/persistence/config.ts` — Declares the persistence module's configuration: currently a single setting, the default page size used for paging. It builds a typed config object via the shared config framework, with the default value drawn from generated shared defaults.
- `src/infrastructure/persistence/create-repository.ts` — The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. Modules therefore don't hand-write `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory's result into its own repository object. It does not use `extends` or protected hooks, so a module that can't honour part of the contract narrows its own type instead.
- `src/infrastructure/persistence/decimal-field.ts` — Defines an exact-decimal field type for Mongoose models. Values are stored as `Decimal128` but exposed to callers as plain decimal text (e.g. `"19.9"`), never as a float or an exponent form. `money-field` builds on it.
- `src/infrastructure/persistence/external-key-query.ts` — Exports a single query option object that turns on Mongoose's `sanitizeFilter` for lookups keyed by a value an outsider supplied (a provider reference, an email, or a federated identity). It acts as a second line of defense against NoSQL operator injection. Zod validation at the edge remains the primary guard.
- `src/infrastructure/persistence/factories.ts` — Shared helpers for building test/seed factories in each module's `factories.ts`. It centralizes the repeated parts: an `_id`, a pair of timestamps, and the type of the overrides bag. Because schemas use `timestamps: true`, which keeps a supplied `createdAt` on insert and sets `updatedAt` to match unless supplied, the values produced here reach a written document as given, not just a built one.
- `src/infrastructure/persistence/image-writeback.ts` — Provides the single writeback used by the image digest pipeline for every collection that holds a picture. The pipeline (`image.worker.ts`) sits below the modules and cannot import a model, so each module passes it a writeback built over its own model, e.g. `writebackImage: imageWritebackFor(userModel)`.
- `src/infrastructure/persistence/job-store.ts` — The durable fallback queue for jobs that cannot go to the broker because it is configured but down. Each held job is one MongoDB row (channel, payload, attempts, lease). Workers drain the rows later, so a job is never dropped and never runs inside a request. It also provides the erasure helper that removes held jobs mentioning a given email address.
- `src/infrastructure/persistence/lease.ts` — A Mongo-backed mutual-exclusion lease. One atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. The same collection also stores each job's last success and last error, which health reporting reads. Fencing is deliberately not implemented. The repo relies on lease-guarded jobs being idempotent instead.
- `src/infrastructure/persistence/money-field.ts` — Defines how money is stored and serialized. A money field is an exact decimal field (Decimal128, via `decimal-field`) tagged as money. On the way out, the serializer pads each amount to its currency's decimal places (e.g. `"19.90"`). Decimal128 is used because MongoDB advises against `double` for money, and because a database `$sum` on exact decimals needs no conversion. Arithmetic in code still uses integer minor units from `@domain-primitives/money`.
- `src/infrastructure/persistence/mongo-errors.ts` — Predicates that classify Mongo/Mongoose failures by driver-level facts (error code or name). They let repositories and the HTTP error interpreter make these checks without reaching into the HTTP layer for something that isn't an HTTP concern.
- `src/infrastructure/persistence/normalize-email.ts` — Defines the single email normalisation used across the app (trim, then lowercase), plus a stricter "mailbox" canonicalisation used only for budgets. It is shared so that different casings of one address never look like two callers or two rows, whether the address is cast in a module schema, used as a budget key, or looked up at login.
- `src/infrastructure/persistence/retired-indexes.ts` — Registry of index names that a schema has given up. `db:sync` only ever adds indexes, so an index nobody declares any more would otherwise remain in the database forever. Declaring the retired name here, next to the schema, tells the sync it is safe to drop.
- `src/infrastructure/persistence/revision-plugin.ts` — Mongoose plugin that gives a versioned schema an `editRevision` integer counter, which moves by an atomic `$inc` on every editor edit. The counter is the row's version: the `ETag` is derived from it and `If-Match` is compared against it. A counter is used instead of `updatedAt` because RFC 9110 §8.8.1 wants a strong validator to change on every change, and two edits in the same millisecond share a timestamp but never a counter.
- `src/infrastructure/persistence/search.ts` — Shared pagination, filter and sort helpers for Mongo/Mongoose-backed repositories and services. It keeps these conventions in one place so services don't each reimplement them. It covers page normalization, safe regex search input, stable sort ordering, and collation selection.
- `src/infrastructure/persistence/serialize.ts` — Single place where a stored document becomes its wire payload: `_id` → `id`, `__v` dropped, and only what `openapi.yaml` declares. It serves two paths with one function: Mongoose `toJSON` (which already handles `id`/`__v`) and the raw BSON from `.lean()`/`.aggregate()` (which needs all steps done by hand).
- `src/infrastructure/persistence/translatable-columns.ts` — Builds, from a Mongoose model, the three operations a translation port needs from an owning module: check that an entity exists (via its edit revision), read its default-language text, and stamp it as edited. A module such as `notes` gets these from its model instead of writing them by hand. It follows the same pattern as `reencryptOf(model)`, a function of the model.
- `src/infrastructure/persistence/versioning.ts` — Defines the version of a stored row and the `If-Match` write precondition that reads it. The version is `editRevision`, the integer counter that `./revision-plugin` moves with an atomic `$inc` on every edit. A request's precondition is carried in an `AsyncLocalStorage` scope. Repository writes check and fence against that scope, so a stale `If-Match` becomes a `PreconditionFailedError` (HTTP 412) rather than an overwrite.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
