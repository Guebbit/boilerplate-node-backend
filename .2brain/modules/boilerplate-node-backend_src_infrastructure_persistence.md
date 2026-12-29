---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/persistence/
files: 20
updated: 2026-12-29T05:33:04.143252+00:00
---

# src/infrastructure/persistence/

## Purpose

This module is the shared persistence layer over MongoDB/Mongoose. Feature modules build their repositories, schemas and write paths on it, so CRUD, search, serialization, optimistic concurrency, atomic status changes and exact decimal storage follow one convention. It also holds Mongo-backed infrastructure: a fallback job queue, a mutual-exclusion lease and driver-level command metrics.

## Key parts

- **Repository and query helpers**
  - `create-repository.ts`: the generic repository factory. It gives CRUD and search over a Mongoose model and a declared `SearchSpec`. Modules spread its result into their own repository instead of extending a class.
  - `search.ts`: pagination defaults, safe regex construction for user search text, stable sort and collation selection.
  - `config.ts`: the default page size.
  - `external-key-query.ts`: turns on `sanitizeFilter` for lookups keyed by outside values, as a second guard against operator injection.
  - `mongo-errors.ts`: predicates that classify Mongo errors by driver code or name.
  - `normalize-email.ts`: the single trim-and-lowercase email normalisation. It also has a stricter "mailbox" form for budgets such as rate limits.
- **Write semantics**
  - `revision-plugin.ts` and `versioning.ts`: the `editRevision` counter bumped by `$inc`. It is the basis for ETag and `If-Match`, and stale writes fail with a 412.
  - `conditional-status.ts`: the shared atomic "move to status X only if currently in Y" write. The status condition sits in the query filter.
  - `changes.ts`: applies a change-set to documents and Mongo updates. `null` clears a field, stored as an unset path.
- **Field types and output**
  - `decimal-field.ts` and `money-field.ts`: exact `Decimal128` fields exposed as decimal text. Money fields are flagged so the serializer can pad to the currency's decimal places.
  - `serialize.ts`: turns a stored document into a wire payload, covering both the `toJSON` path and the `.lean()`/aggregate path.
  - `image-writeback.ts` and `translatable-columns.ts`: model-derived helpers. `imageWritebackFor(model)` supplies the image pipeline's writeback step. `translatable-columns.ts` generates the existence check, default-language read and edited-stamp that a translation port needs.
- **Operational infrastructure**
  - `job-store.ts`: a durable fallback queue for jobs when a configured broker is down. Each job is one row, and workers drain the rows.
  - `lease.ts`: an atomic-upsert lease so a periodic job runs in one process per window. It also records each job's last success and error for health reporting.
  - `command-metrics.ts`: a Prometheus histogram of command latency, fed by the MongoDB driver's command-monitoring events.
  - `retired-indexes.ts`: names of dropped indexes, so `db:sync` can remove them. `db:sync` otherwise only adds indexes.
- **Test support**
  - `factories.ts`: shared helpers for test and seed factories (`_id`, timestamps, overrides type).

## How it connects

- **`src/modules/notes/` and `notes/services/`**: the notes module is the one named consumer in the evidence. It uses `translatable-columns.ts`, and the module-side repositories and services use the factory and search helpers. Other modules are not named in the evidence.
- **`src/infrastructure/config/`**: `config.ts` builds its typed config through the shared config framework, with defaults from generated shared defaults.
- **`src/infrastructure/http/`**: the HTTP layer uses the ETag and `If-Match` handling, the 412 behaviour and the Mongo error classification. `mongo-errors.ts` exists so the HTTP error interpreter doesn't have to reach into HTTP code for driver facts. `changes.ts` refers to the request-flow docs on PUT versus PATCH.
- **`src/infrastructure/observability/`**: `command-metrics.ts` feeds the Prometheus histogram. The `GET /observability/metrics/overview` endpoint reads its `_count` by name. `lease.ts` records last success and error for health reporting.
- **`src/infrastructure/adapters/` and `src/infrastructure/runtime/`**: these are listed as dependency-graph neighbours. The evidence doesn't give details, other than that the job store and lease serve workers and cron jobs and that the image pipeline (`image.worker.ts`) sits below the modules and receives its writeback from them.
- **`src/kernel/`**: the money field is built to pair with `@domain-primitives/money`, whose arithmetic uses integer minor units.

## Where to start

- `create-repository.ts`: the factory every module repository builds on. It shows the search spec and the lean-to-normalized mapping.
- `versioning.ts`, with `revision-plugin.ts`: the version and precondition model behind ETag, `If-Match` and 412 responses.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_persistence["src/infrastructure/persistence/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_infrastructure_persistence --- m_scripts
    m_src_infrastructure_persistence --- m_scripts_mutation
    m_src_infrastructure_persistence --- m_src
    m_src_infrastructure_persistence --- m_src_app
    m_src_infrastructure_persistence --- m_src_infrastructure_adapters
    m_src_infrastructure_persistence --- m_src_infrastructure_config
    m_src_infrastructure_persistence --- m_src_infrastructure_http
    m_src_infrastructure_persistence --- m_src_infrastructure_observability
    m_src_infrastructure_persistence --- m_src_infrastructure_runtime
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_persistence --- m_src_modules_notes
    m_src_infrastructure_persistence --- m_src_modules_notes_services
    style m_src_infrastructure_persistence stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]]

## Files
- `src/infrastructure/persistence/changes.ts` — Helpers for applying an update's change-set to Mongoose documents and Mongo updates. In a change-set, `null` means "clear this field", and a cleared optional field is stored as an unset path, not a literal `null`. These helpers translate between those representations. The module links to `docs/understand/request-flow.md#put-replaces-patch-merges`.
- `src/infrastructure/persistence/command-metrics.ts` — Records database command latency as a Prometheus histogram. It does this by listening to the MongoDB driver's own command-monitoring events. Every command is therefore observed once, whether it came from a repository method, a direct `Model.updateOne`, or an aggregate. The overview endpoint `GET /observability/metrics/overview` reads this histogram's `_count` by name.
- `src/infrastructure/persistence/conditional-status.ts` — Provides the single shared atomic "move to status X only if currently in one of Y" write used by every module lifecycle. The status condition is placed in the query filter itself, not checked in a prior read, so concurrent writers cannot both succeed. A copy that omits `status` from the filter would risk a silent double-ship or double-refund.
- `src/infrastructure/persistence/config.ts` — Declares the persistence module's configuration: currently a single setting, the default page size used for paging. It builds a typed config object via the shared config framework, with the default value drawn from generated shared defaults.
- `src/infrastructure/persistence/create-repository.ts` — The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. Modules don't hand-roll `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory result into its own repository object instead of using `extends` or protected hooks. A module that can't honour part of the contract can then narrow its own type.
- `src/infrastructure/persistence/decimal-field.ts` — Defines an exact-decimal Mongoose field. Values are stored as `Decimal128` and handed up as plain decimal text such as `"19.9"`, never as a float and never with an exponent. `money-field` is built on top of it.
- `src/infrastructure/persistence/external-key-query.ts` — Provides a shared Mongoose query option for lookups keyed by a value that came from outside the system (for example a provider reference, an email, or a federated identity). It turns on Mongoose's `sanitizeFilter` as a second line of defense against operator injection. Input validation with Zod at the edge remains the primary guard.
- `src/infrastructure/persistence/factories.ts` — Shared helpers for building test/seed factories across modules. It centralizes the repeated parts of a factory: an `_id`, a `createdAt`/`updatedAt` pair, and the type of the overrides bag. Because schemas use `timestamps: true`, a supplied `createdAt` is kept on insert, and `updatedAt` matches it unless also supplied. Dates therefore reach a written document exactly as given.
- `src/infrastructure/persistence/image-writeback.ts` — Provides the writeback step of the image digest pipeline, shared by every collection that stores a picture. The pipeline (`image.worker.ts`) sits below the modules and can't import a model, so each module passes it a writeback built over its own model, e.g. `writebackImage: imageWritebackFor(userModel)`.
- `src/infrastructure/persistence/job-store.ts` — The durable fallback queue for jobs that cannot go to the broker because it is configured but down. Each held job is one MongoDB row (channel, payload, attempts, lease). Workers drain the rows, so a job is never dropped and never run inside a request. Held jobs have no TTL, and only `dead` rows expire, after a week. A drained row is deleted immediately.
- `src/infrastructure/persistence/lease.ts` — A Mongo-backed mutual-exclusion lease. A single atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. The file also stores each job's last success and error, which health reporting reads. Fencing is deliberately not implemented. The repo relies on every lease-guarded job being idempotent.
- `src/infrastructure/persistence/money-field.ts` — Defines "money at rest": an exact decimal (Decimal128) schema field that is flagged as money, so the serializer can pad amounts to the currency's decimal places on the way out. Arithmetic in code stays in integer minor units (`@domain-primitives/money`). Decimal128 is used because MongoDB advises against `double` for money, and stored exactly it lets a database `$sum` stay exact.
- `src/infrastructure/persistence/mongo-errors.ts` — Small set of predicates that classify a caught Mongo/Mongoose rejection by driver-level facts (error code or name). It exists so repositories and the HTTP error interpreter can make these checks without reaching into the HTTP layer for something that is really a driver fact.
- `src/infrastructure/persistence/normalize-email.ts` — Defines the single normalisation applied to email addresses across the app (trim, then lowercase), so that different casings of one address are never treated as different callers or different rows. It also provides a separate, stricter "mailbox" canonicalisation intended only for budgets such as rate limits.
- `src/infrastructure/persistence/retired-indexes.ts` — Registry of index names that a schema has given up. `db:sync` only ever adds indexes, so an index nobody declares any more would otherwise remain in the database forever. Declaring the retired name here, next to the schema, tells the sync it is safe to drop.
- `src/infrastructure/persistence/revision-plugin.ts` — Mongoose plugin that gives a schema an `editRevision` counter, an integer bumped by an atomic `$inc` on every real edit. The counter is the row's version: the ETag is derived from it and `If-Match` is compared with it. A counter is used instead of `updatedAt` because a strong validator must change on every change, and two edits in the same millisecond share a timestamp but never a counter.
- `src/infrastructure/persistence/search.ts` — Shared pagination, text-filter and sort helpers for the persistence layer. It centralizes search conventions in one place so services and repositories don't each reimplement them. It covers pagination defaults, safe regex construction for user-supplied search text, a stable sort order, and collation selection.
- `src/infrastructure/persistence/serialize.ts` — Single place where a stored document becomes a wire payload: `_id` is renamed to `id`, `__v` is dropped, and only contract-declared shape remains. It serves two paths with one function: Mongoose `toJSON` (which already supplies `id` and drops `__v`) and the `.lean()`/`.aggregate()` path, where raw BSON needs all steps applied by hand.
- `src/infrastructure/persistence/translatable-columns.ts` — Builds, from a Mongoose model, the three operations a translation port needs from an owning module: check that an entity exists (via its edit revision), read its default-language text, and stamp it as edited. The owning module (`notes`) gets these generated from its model rather than writing them by hand. It follows the same pattern as `reencryptOf(model)`: a function of the model.
- `src/infrastructure/persistence/versioning.ts` — Defines the version of a stored row and the write precondition that reads it. The version is `editRevision`, the integer counter that `./revision-plugin` bumps with an atomic `$inc` on every edit. It is not `updatedAt` or Mongoose's `__v`. This file turns that counter into an `ETag`, parses `If-Match`, and fences `save()`, query updates and deletes so a stale write fails with a 412.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
