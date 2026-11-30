---
type: concept
audience: [developer, architect]
---

# MongoDB & Mongoose

Why persistence is MongoDB through Mongoose, and which piece does which job.

## Why this stack exists in this repo

This repository is the **MongoDB + Mongoose** flavor of the backend family.
That means the persistence example is document-oriented, not SQL-oriented.

## What each piece does

| Tool                                                                                       | Job                                     |
| ------------------------------------------------------------------------------------------ | --------------------------------------- |
| [MongoDB](https://www.mongodb.com/docs/manual/)                                            | document database                       |
| [Mongoose](https://mongoosejs.com/docs/)                                                   | schema, model, and query layer          |
| [Mongoose `diffIndexes`](<https://mongoosejs.com/docs/api/model.html#Model.diffIndexes()>) | plans the stored-vs-declared difference |

## Pinned server version

MongoDB is pinned to exactly **9.0.8** everywhere: the compose images and the Kubernetes base
(`k8s/base/mongo.yaml`, by multi-arch index digest), `config.mongodbMemoryServer.version` in
`package.json`, which the CI apt install (`.github/actions/setup`) reads, together with the fingerprint of
the apt signing key (`config.mongodbAptKeyFingerprint`). A major bump changes the version and the pin
in one edit. The boot check and the
backup drill take their image from the production compose.

Why 9.0 (4 or later) and not an 8.x:

- 8.0.30+, 8.3.9+ and 9.0 refuse to start on Linux kernels 6.19 to 7.0.13 (a tcmalloc/rseq kernel bug).
- Ubuntu kernels read `7.0.0-N`, so the exemption for the fixed 7.0.14 misfires
  ([SERVER-136848](https://jira.mongodb.org/browse/SERVER-136848), open) and they refuse too.
- [SERVER-131779](https://jira.mongodb.org/browse/SERVER-131779) fixes that misread, in 9.0.4, 8.3.16 and 8.0.37.
- 8.2 boots only because it has no refusal at all, and it is end of life since 2026-07-31.
  9.0 is supported until 2031 ([lifecycles](https://www.mongodb.com/legal/support-policy/lifecycles)).

Dependabot proposes MongoDB patch bumps only (9.0.x): minors are short-lived, so it ignores them.
It gives mongo its own PR, and the PR stays red until `config.mongodbMemoryServer.version` is bumped
in it too. `tests/cross-cutting/mongo-version-pin.test.ts` compares every compose and Kubernetes `mongo` tag with
that pin, so a new patch is tested before it lands. The `mongo` line stays literal (no YAML anchor)
so Dependabot's rewrite sees it.

## Persistence visual

```mermaid
flowchart LR
    Service --> Repository
    Repository --> Model[Mongoose model]
    Model --> Mongo[(MongoDB)]
```

## Strategy in this boilerplate

- repositories own query shape,
- models define the persistence shape,
- services should not scatter raw queries everywhere.

That separation is what makes it easier to swap this flavor for something like Sequelize later.

## Schema changes

There is no migration tool here. An index is **derivable from the domain model**, so it is
declared once — on the schema — and a reconciliation makes the database agree. A change to data
that already exists is not derivable, so it is a one-off script. The two are covered in full in
[Data](../reference/data.md); this section is the Mongoose-specific half.

### `db:sync`

```bash
npm run db:sync              # create what is missing; never drops by surprise
npm run db:sync -- --check   # print the plan, change nothing
npm run db:sync -- --prune   # also drop every undeclared index (dev `db:bootstrap` does)
```

`scripts/db/sync-indexes.ts` (the CLI; the reconciliation itself is `scripts/db/index-sync.ts`) imports the module registry — which registers every enabled module's models —
and applies the plan [`Model.diffIndexes()`](<https://mongoosejs.com/docs/api/model.html#Model.diffIndexes()>)
computes per model. It is **add-only**: it creates the missing, replaces a declared index whose options
changed (a TTL window), drops a name the model retired with `retireIndexes(schema, 'name')`, and keeps
every other undeclared index, reporting it. `--prune` drops those too; a deploy never passes it, so
an older release run after a rollback cannot delete the newer release's indexes. Collections whose
model is not registered are left alone, so disabling a module does not strip its indexes.

Before it builds anything it scans every declared unique index for values already held by more than
one document, and refuses the whole run if it finds any — `createIndex` would report only the first
collision, and merging duplicates is a product decision.

### The index rule

There is exactly **one author**: `schema.index(keys, options)` in a module's `model.ts`. Nothing
else creates an index, so nothing can disagree with it.

That is worth stating because Mongo makes disagreement expensive. It treats an index's NAME as part
of its identity, so `createIndex` is a no-op only when the name _and_ the key spec _and_ the options
all match what is stored. The same key under a different name is `IndexKeySpecsConflict`, which
Mongoose reports at startup as `Index already exists with a different name`. With a second author —
a hand-written DDL file, say — that failure lands on every long-lived database and on none of the
fresh ones the tests use.

**Name indexes explicitly.** Mongoose derives `field_direction` for an index declared without a
name, and a derived name changes when the key does — which leaves the old index in place until it is
retired (`retireIndexes`) or pruned.

**`autoIndex` is on in development and test**, and that is what gives the test suite its constraints
for free: `mongodb-memory-server` starts empty and Mongoose builds every declared index on connect.
Production turns it off (`configureMongoose()` in `src/infrastructure/runtime/database.ts`) and relies on `compose.production.yaml`'s one-shot
`setup` service instead — it runs `db:sync` before `app`/`worker`/`cron` ever start, so the index set is
already in place by the time a connection with `autoIndex` off is opened.

`tests/integration/scripts/db/index-sync.test.ts` is what holds this. It runs the sync against a
real database from nothing, against deliberately constructed drift, and twice over, and asserts
each fresh collection ends up holding **exactly** what its schema declares, and that an undeclared index survives unless pruned — the state no other suite can
reach, since every other test runs against a database that has never disagreed with the code.

### TTL windows

Several collections expire rows with a TTL index: `auditlogs`, `carts`, `tasks`, the
outbox, the `jobs` fallback queue, the idempotency ledger, and collections in `account`, `orders` and `webhooks`. The
`expireAfterSeconds` of those is computed from an env var. Mongo will not modify an existing window in place: after changing one,
`npm run db:sync` replaces the index: it drops it and rebuilds it. In development and test, where `autoIndex` is on,
skipping that and just restarting **fails to boot** — Mongo refuses the conflicting options.
Production's `autoIndex` is off precisely so a restart never asks Mongo to rebuild anything; `setup`
running `db:sync` on deploy is what applies a changed window there. See
[Ops](../reference/ops.md).

### Changing data, not shape

A rename, a type change, a backfill or a de-duplication cannot be derived from a schema. Those are
one-shot scripts under `scripts/ops/`, written against the **driver** rather than a Mongoose model —
running today's hooks, defaults and validators over rows that predate them is what corrupts them —
idempotent, and deleted once they have run everywhere. See
[Data](../reference/data.md#data-a-one-off-script-under-scripts-ops).

---

## A time limit on every query

`configureMongoose()` (`infrastructure/runtime/database.ts`, called by `start()` in every process:
the server and every script) sets Mongoose's global `maxTimeMS` to
`NODE_MONGO_MAX_TIME_MS` (default **5 s**). mongod then kills any query or aggregation that runs
past it, instead of letting it hold a connection and a core for as long as it likes.

- **Global and late.** It is a Mongoose option read when a query runs, not a plugin applied when a
  schema compiles, so there is no load order to get wrong.
- **Opting into more.** A query that names its own limit keeps it, `0` meaning none:
  `.maxTimeMS(60_000)`. The scheduled jobs go through `startJob()`, which sets the longer
  `JOB_MAX_TIME_MS` (10 min) for every query they run.
- **What it cannot reach.** `save`, `insertMany`, `bulkWrite`, `updateOne`/`updateMany`/
  `deleteMany` and raw `collection.*` calls. The writes are accepted, with a comment at each site;
  the raw reads (`db:sync`'s duplicate scan, the demo snapshot) set a limit by hand. A
  multi-document write is out of reach on purpose: a kill mid-way would leave the rows already
  visited changed and the rest not. Do not name a `maxTimeMS` on one.
- **What a kill answers.** `503` with the code `QUERY_TIMEOUT` and a `Retry-After` hint (the
  server is busy, not broken), one `error` log line (`<operation> - Query timed out`) and
  `query_timeouts_total`. A keyed write stores that 503, so the checkout screen treats it like a
  500 and re-reads the cart.
- **Tests** run with a ceiling a busy host cannot trip (`tests/support/setup-environment.ts`);
  `tests/integration/persistence/query-time-limit.test.ts` proves the server really kills a slow
  find and a slow aggregate.

## Mongo down: the web app answers in 5 s

The processes that boot the web app (the server and `scenario:apply`) wait at most `WEB_SERVER_SELECTION_TIMEOUT_MS` (**5 s**) for a reachable Mongo
server, so a request during an outage answers `503` with `Retry-After` instead of hanging for the
driver's 30 s. The worker and the scheduled jobs keep the driver's 30 s: nobody is waiting on them.

- **Escape hatch.** A `serverSelectionTimeoutMS` in `NODE_DB_URI`'s query string wins; there is no
  separate env variable.
- **Proof.** `tests/integration/mongo-down-fails-fast.test.ts` stops mongod under a connected app.

## An undeclared path in a filter is an error

`applyMongooseDefaults()` (`infrastructure/runtime/mongoose-defaults.ts`) sets Mongoose's
`strictQuery` to `'throw'`. A filter on a path the schema does not declare raises
`StrictModeError` instead of being dropped, so a typo such as `find({ emial })` cannot quietly
match every document.

- **Set before any model loads.** A `bulkWrite` filter reads the option as it was when the schema
  was built. `infrastructure/runtime/mongoose-boot.ts` is imported for its side effect as the
  first project import of `serve.ts`, every job under `scripts/` and `scenarios/`,
  and the jest bootstrap (`tests/support/setup.ts`). `configureMongoose()` repeats the call.
- **What it does not cover.** An operator on a declared path (`{ email: { $ne: null } }`). That is
  a separate hardening, not built.
- **Tests:** `tests/integration/persistence/strict-query.test.ts`.

## Seeds

Seeds populate the database with **known test data** for local development.
The seed runner lives in `scenarios/apply.ts` and uses the Mongoose repository layer (not raw Mongo), so pre-save hooks (e.g. password hashing) run normally.

The dataset is split by ROLE, and the split matters:

| File                              | Holds                                                                                                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/modules/<name>/factories.ts` | The **builder** — `makeProduct(overrides)`. States only what the schema requires; anything carrying a `default:` is deliberately left out, so a row records what the model really does. Shared with that module's tests, which is what a factory is for |
| `scenarios/<name>.ts`             | The **records** — the demo catalogue, the two accounts, the order book. Built from the factory, but living outside `src/` entirely: `scenarios/index.ts` tables it by name, and `scenarios/apply.ts` walks that table                                   |
| `scenarios/accounts.ts`           | The **shared literals** — the seed accounts' ids and credentials, plus the write that gives them their roles. Outside `src/` entirely, like the records above, since only scenario files need a piece of them                                           |
| `scenarios/subjects.ts`           | The **named ids** a consumer that cannot import module code still needs — a generated API client collection, a future `GET /__test/scenario`. Imports only the plain literals of `@scenarios/accounts`, so it resolves before `api.generated/` exists   |

### Conformance is a test, not a build step

No generated dataset file publishes what the API answers for a seeded row. Instead,
`tests/integration/scenarios/shop.test.ts` seeds the `shop` scenario against a real database and
checks two things directly, in `npm test`: every module's declared `scenario.shop` guarantee
actually holds, and a seeded row — read back through the real Mongoose serializer — parses as
valid input to the contract's own generated response schema for that entity.

The client collection (`npm run contracts:bundle -- bruno`) still need
values that reference REAL rows, but only ids and credentials:
`scripts/contracts/client-collections-bundle.ts` reads those from `scenarios/subjects.ts` rather
than importing a module's fixtures directly, which would reintroduce the same `@api/` import cycle
`scripts/contracts/openapi-bundle.ts` had to stop triggering (see
[Contract Ownership & Fragmentation](../build/contract-fragmentation.md)). A generated example carries no realistic title, price
or description — `npm run demo` plus the API is how you see the whole shop.

### Commands

| Script                                | What it does                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run scenario:apply [name]`       | Seed an empty database with a scenario (`shop` by default, or `blank`). Refuses a non-empty one |
| `npm run scenario:apply:reset [name]` | Empty the database first, then seed                                                             |

### What gets seeded

Two named scenarios, registered in `scenarios/index.ts`:

- **`shop`** (the default) — the access model, then every module's starting rows
  (`scenarios/module-fixtures.ts`), then a history DRIVEN through the real endpoints: orders, payments,
  shipments, refunds. See [Demo profile](../build/demo-profile.md#how-a-scenario-is-built) and
  [The flow runner](../build/flow-runner.md).
- **`blank`** — the roles, the 13 named accounts and the locales only.

The accounts each scenario creates are listed in [Demo profile](../build/demo-profile.md#the-named-accounts).

Fixed `ObjectId` values are used so the data is repeatable and predictable across resets — and so
each record can date itself, since an ObjectId's leading bytes are a timestamp.

---

## Works with

- **[OpenTelemetry](../operate/opentelemetry.md)** — every Mongoose query (`find`, `save`, `aggregate`, …) is automatically wrapped as a child span in the active request trace. No code changes needed. Slow queries show up in Grafana → Tempo as wide bars in the span tree, sitting visually under the HTTP span that triggered them. → [What is instrumented out of the box](../operate/opentelemetry.md#what-is-instrumented-out-of-the-box)

## External references

- [Mongoose: `diffIndexes()`](<https://mongoosejs.com/docs/api/model.html#Model.diffIndexes()>)

## Read next

- [Layers](layers.md)
- [Redis Cache](./redis-cache.md)
- [Architecture](architecture.md)
- [OpenTelemetry](../operate/opentelemetry.md) — Mongoose spans expose every query
