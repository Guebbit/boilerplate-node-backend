---
source: tests/integration/scripts/db/index-sync.test.ts
generated_at: 2026-12-19T04:43:29.542093+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scripts/db/index-sync.test.ts

## Purpose
Integration test for the `db:sync` script (`scripts/db/index-sync.ts`). Other suites run on a fresh `mongodb-memory-server`, where Mongoose's `autoIndex` builds every declared index without conflict. This file instead builds databases whose stored indexes disagree with the schemas: indexes missing, undeclared, or declared with different options. It then asserts that the sync reconciles them. It also contains a check for embedded schemas silently copying their indexes onto a parent model. That check is in the part of the file not shown here.

## Key elements
- `nativeDb()`: returns the raw driver `db` handle from the Mongoose connection. It throws if the connection isn't open.
- `dropAllIndexes()`: drops every index (except `_id_`) on every collection to set up a starting state.
- `RegisteredModel`: a local interface covering only the model parts the tests read, `collection` and `schema.indexes()`. It avoids letting `Model<any>` leak `any` into assertions.
- `storedKeys(model)` / `declaredKeys(model)`: return the stored and schema-declared indexes as sets of JSON-stringified key specs. `storedKeys` excludes `_id_` and treats a missing collection (error code 26) as having no indexes.
- `models()`: all models in `mongoose.models`, narrowed to `RegisteredModel`.
- `probe()` / `probeModels()`: register two throwaway models (`IndexSyncProbe` on `email` and `IndexSyncOther` on `tag`), each with a unique index. They wait for `init()` so index builds don't race later drops. Both models are registered only once.
- `describe('db:sync')` cases visible here:
  - A canary that models are registered. It counts enabled modules that have a `model.ts` on disk, rather than using a literal number.
  - Builds every declared index from an empty state.
  - After a sync from empty, each collection holds exactly its declared indexes, compared by key rather than name.
  - Keeps an undeclared index (a TTL index on `notes`) and reports it under `kept`. `hasChanges` is false for it, so `--check` wouldn't fail.
  - Drops an undeclared index when `prune: true`.
  - Replaces a declared index whose options changed. It is built with `sparse: true` to force a `toReplace` entry, then re-synced, after which `planIndexSync()` returns `[]`.
  - Drops a retired index name and only that name (the test body is cut off in the source shown).

## Relationships
- `scripts/db/index-sync.ts`: the unit under test. It supplies `planIndexSync`, `applyIndexSync`, `hasChanges` and `findBlockingDuplicates`. It registers models by importing `enabledModules`, so this file relies on that import path to populate `mongoose.models`.
- `src/modules.ts`: provides `enabledModules`, used to find which modules should own a `model.ts` on disk.
- `src/infrastructure/persistence/retired-indexes.ts`: provides `retireIndexes`, used by the retired-index case.
- `tests/support/database.ts`: provides `connect` and `disconnect`, run in `beforeAll` and `afterAll`.
- `tests/support/paths.ts`: provides `MODULES_ROOT`, used for the on-disk module scan.

## Notes
- It tests a single author of indexes: each module's `model.ts` declares them and `db:sync` applies them. A hand-written migration creating the same key under another name can't be expressed here and isn't covered.
- Cases share one connection and database, and each begins with `dropAllIndexes()` plus `applyIndexSync()`. Test order and leftover state matter, and a dropped collection can be missing until the sync recreates it.
- Add-only is the default behaviour: undeclared indexes are kept unless `prune` is set.
- The `notes` collection is used as the concrete target in several cases.
- Docs reference: `docs/reference/data.md#schema-db-sync`.
