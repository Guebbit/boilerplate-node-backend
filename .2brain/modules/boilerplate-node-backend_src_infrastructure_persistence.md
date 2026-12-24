---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/persistence/
files: 19
updated: 2026-12-24T04:45:17.225034+00:00
---

# src/infrastructure/persistence/

## Purpose

This module is the shared persistence layer over MongoDB/Mongoose. It holds what every domain module needs to store and load data: a generic repository factory, search and pagination helpers, document serialization, optimistic concurrency, money storage, and Mongo-backed infrastructure (a fallback job queue and cron leases). Domain modules build their own `repository.ts` on top of it, so they don't hand-roll query construction or document-to-payload mapping.

## Key parts

- **Repository building blocks**
  - `create-repository.ts` is the generic CRUD and search factory. It is driven by a declared `SearchSpec`, and modules spread its result into their own repository object instead of using `extends`.
  - `search.ts` covers pagination defaults, safe regex construction for user-supplied text, stable sort order and collation.
  - `config.ts` declares the default page size.
  - `external-key-query.ts` turns on Mongoose `sanitizeFilter` for lookups keyed by outside values, as a second guard against operator injection.
- **Atomic and concurrent writes**
  - `conditional-status.ts` is the single shared "move to status X only if currently in Y" write. The status condition sits in the query filter, so concurrent writers can't both succeed.
  - `revision-plugin.ts` adds an `editRevision` counter, bumped with an atomic `$inc` on every edit.
  - `versioning.ts` builds `ETag`s from that counter and enforces `If-Match` preconditions on `save()`, `deleteOne()` and query updates.
  - `changes.ts` applies update change-sets. `null` clears a field, and a cleared optional field is stored as an unset path.
- **Data shape**
  - `serialize.ts` is the single stored-document-to-wire transform. It renames `_id` to `id`, drops `__v` and converts Decimal128 to text. It works for both `toJSON` and `.lean()`/aggregate results.
  - `money-field.ts` stores amounts as `Decimal128` and exposes them as decimal text.
  - `normalize-email.ts` trims and lowercases emails. It also has a stricter mailbox canonicalisation for budgets such as rate limits.
  - `translatable-columns.ts` generates a translation port's operations from a model: existence check, default-language read and stamp-as-edited.
  - `image-writeback.ts` is the shared writeback step of the image digest pipeline, built per model via `imageWritebackFor(model)`.
- **Mongo-backed infrastructure**
  - `job-store.ts` is the durable fallback queue for jobs when a configured broker is down. Each job is one row, and workers drain the rows.
  - `lease.ts` is a mutual-exclusion lease taken with one atomic upsert, so a scaled-out cron container doesn't run a periodic job twice. It also records each job's last success and error. It has no fencing, so lease-guarded jobs must be idempotent.
- **Operations and tooling**
  - `command-metrics.ts` records DB command latency as a Prometheus histogram from MongoDB driver command-monitoring events.
  - `retired-indexes.ts` lists index names a schema has dropped, so `db:sync` (which only adds indexes) knows it may drop them.
  - `mongo-errors.ts` has predicates that classify driver errors by code or name.
  - `factories.ts` has shared helpers for test and seed factories, covering `_id`, timestamps and the overrides type.

## How it connects

Only the relationships below are evidenced. The dependency list itself doesn't say which direction each edge runs.

- **`src/modules/notes/` and `src/modules/notes/services/`**: `translatable-columns.ts` generates the translation port for the owning module (`notes`). Modules in general consume the repository factory, the conditional-status write, versioning and the other shared helpers.
- **`src/infrastructure/http/`**: controllers open the `If-Match` precondition scope, and the repository layer enforces it here. `mongo-errors.ts` lets the HTTP error interpreter classify driver errors without the persistence code reaching into the HTTP layer. `changes.ts` links to the docs on request flow (PUT replaces, PATCH merges).
- **`src/infrastructure/observability/`**: `command-metrics.ts` feeds a Prometheus histogram. The `GET /observability/metrics/overview` endpoint reads its `_count`.
- **`src/infrastructure/config/`**: `config.ts` builds its typed config through the shared config framework, using generated shared defaults.
- **`src/infrastructure/adapters/`, `src/infrastructure/runtime/`**: the image pipeline (`image.worker.ts`) sits below the modules and can't import a model, so `image-writeback.ts` is passed in. The job store and leases serve background workers and cron containers.

## Where to start

- `create-repository.ts`: the pattern every module's repository follows, and how `SearchSpec` drives search.
- `versioning.ts`, with `revision-plugin.ts`: how row versions, `ETag` and `If-Match` work, which is the least obvious cross-cutting rule here.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_persistence["src/infrastructure/persistence/"]
    m_scripts["scripts/<br/>50 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_infrastructure_persistence --- m_scripts
    m_src_infrastructure_persistence --- m_src
    m_src_infrastructure_persistence --- m_src_app
    m_src_infrastructure_persistence --- m_src_infrastructure_adapters
    m_src_infrastructure_persistence --- m_src_infrastructure_config
    m_src_infrastructure_persistence --- m_src_infrastructure_http
    m_src_infrastructure_persistence --- m_src_infrastructure_observability
    m_src_infrastructure_persistence --- m_src_infrastructure_runtime
    m_src_infrastructure_persistence --- m_src_kernel
    m_src_infrastructure_persistence --- m_src_modules_notes
    style m_src_infrastructure_persistence stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/persistence/changes.ts` — Helpers for applying an update's change-set to Mongoose documents and Mongo updates. In a change-set, `null` means "clear this field", and a cleared optional field is stored as an unset path, not a literal `null`. These helpers translate between those representations. The module links to `docs/understand/request-flow.md#put-replaces-patch-merges`.
- `src/infrastructure/persistence/command-metrics.ts` — Records database command latency as a Prometheus histogram. It does this by listening to the MongoDB driver's own command-monitoring events. Every command is therefore observed once, whether it came from a repository method, a direct `Model.updateOne`, or an aggregate. The overview endpoint `GET /observability/metrics/overview` reads this histogram's `_count` by name.
- `src/infrastructure/persistence/conditional-status.ts` — Provides the single shared atomic "move to status X only if currently in one of Y" write used by every module lifecycle. The status condition is placed in the query filter itself, not checked in a prior read, so concurrent writers cannot both succeed. A copy that omits `status` from the filter would risk a silent double-ship or double-refund.
- `src/infrastructure/persistence/config.ts` — Declares the persistence module's configuration: currently a single setting, the default page size used for paging. It builds a typed config object via the shared config framework, with the default value drawn from generated shared defaults.
- `src/infrastructure/persistence/create-repository.ts` — The generic repository factory that every module's `repository.ts` builds on. It provides CRUD plus search against a Mongoose model and a declared `SearchSpec`. This keeps modules from hand-rolling `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the factory's result into its own repository object (no `extends`, no protected hooks). A module that can't honour part of the contract can therefore narrow its own type instead of inheriting a method it must break.
- `src/infrastructure/persistence/external-key-query.ts` — Provides a shared Mongoose query option for lookups keyed by a value that came from outside the system (for example a provider reference, an email, or a federated identity). It turns on Mongoose's `sanitizeFilter` as a second line of defense against operator injection. Input validation with Zod at the edge remains the primary guard.
- `src/infrastructure/persistence/factories.ts` — Shared helpers for building test/seed factories across modules. It centralizes the repeated parts of a factory: an `_id`, a `createdAt`/`updatedAt` pair, and the type of the overrides bag. Because schemas use `timestamps: true`, a supplied `createdAt` is kept on insert, and `updatedAt` matches it unless also supplied. Dates therefore reach a written document exactly as given.
- `src/infrastructure/persistence/image-writeback.ts` — Provides the writeback step of the image digest pipeline, shared by every collection that stores a picture. The pipeline (`image.worker.ts`) sits below the modules and can't import a model, so each module passes it a writeback built over its own model, e.g. `writebackImage: imageWritebackFor(userModel)`.
- `src/infrastructure/persistence/job-store.ts` — The durable fallback queue for jobs that cannot go to the broker because it is configured but down. Each held job is one MongoDB row (channel, payload, attempts, lease). Workers drain the rows, so a job is never dropped and never run inside a request. Held jobs have no TTL, and only `dead` rows expire, after a week. A drained row is deleted immediately.
- `src/infrastructure/persistence/lease.ts` — A Mongo-backed mutual-exclusion lease. One atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. It also stores each job's last success and last error, which health reporting reads. Fencing is deliberately not implemented. A lease can expire mid-run, so two holders may briefly coexist, and the repo relies on lease-guarded jobs being idempotent.
- `src/infrastructure/persistence/money-field.ts` — Defines how monetary amounts are stored and read through Mongoose. Amounts are stored as `Decimal128` (exact, suitable for database `$sum`) while everything above the persistence layer sees decimal text such as `"19.9"`, never a float. The file supplies the schema definition, the read-side conversions, and the wire-padding helpers that make this work.
- `src/infrastructure/persistence/mongo-errors.ts` — Small set of predicates that classify a caught Mongo/Mongoose rejection by driver-level facts (error code or name). It exists so repositories and the HTTP error interpreter can make these checks without reaching into the HTTP layer for something that is really a driver fact.
- `src/infrastructure/persistence/normalize-email.ts` — Defines the single normalisation applied to email addresses across the app (trim, then lowercase), so that different casings of one address are never treated as different callers or different rows. It also provides a separate, stricter "mailbox" canonicalisation intended only for budgets such as rate limits.
- `src/infrastructure/persistence/retired-indexes.ts` — Registry of index names that a schema has given up. `db:sync` only ever adds indexes, so an index nobody declares any more would otherwise remain in the database forever. Declaring the retired name here, next to the schema, tells the sync it is safe to drop.
- `src/infrastructure/persistence/revision-plugin.ts` — Mongoose plugin that gives a schema an `editRevision` integer counter, which serves as the row's version (the `ETag` is derived from it and `If-Match` is compared against it). The counter moves by an atomic `$inc` on every edit, following the rule "the counter moves wherever `updatedAt` moves". A counter is used instead of `updatedAt` because RFC 9110 §8.8.1 wants a strong validator to change on every change, and two edits in the same millisecond share a timestamp.
- `src/infrastructure/persistence/search.ts` — Shared pagination, text-filter and sort helpers for the persistence layer. It centralizes search conventions in one place so services and repositories don't each reimplement them. It covers pagination defaults, safe regex construction for user-supplied search text, a stable sort order, and collation selection.
- `src/infrastructure/persistence/serialize.ts` — Single place where a stored document becomes a wire payload: `_id` → `id`, `__v` dropped, Decimal128 amounts turned into text, and nothing beyond what the API contract declares. Mongoose's `toJSON` handles some of this itself, but `.lean()`/`.aggregate()` results are raw BSON that need every step by hand, so one transform serves both paths.
- `src/infrastructure/persistence/translatable-columns.ts` — Builds, from a Mongoose model, the three operations a translation port needs from an owning module: check that an entity exists (via its edit revision), read its default-language text, and stamp it as edited. The owning module (`notes`) gets these generated from its model rather than writing them by hand. It follows the same pattern as `reencryptOf(model)`: a function of the model.
- `src/infrastructure/persistence/versioning.ts` — Defines the row "version" and the `If-Match` write precondition built on it. The version is `editRevision`, the counter that `./revision-plugin` increments on every edit. It is used to build `ETag`s on reads and to fence `save()`, `deleteOne()` and query updates on writes. Optimistic concurrency stays out of services: a controller opens a precondition scope, and the repository layer enforces it.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
