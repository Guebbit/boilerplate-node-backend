---
source: tests/integration/scripts/db/index-sync.test.ts
source_sha256: a171f01ffde86077eb5566120de7d5840cbfc6bb179c4c89fe03def736b05c5f
context_sha256: d03938ff04d1f0d505e99ade723eb2ea1544898651d55637676bf1fb6bb01e4b
generated_at: 2026-12-25T00:49:42.017490+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scripts/db/index-sync.test.ts

## Purpose
Integration test for the `db:sync` index reconciliation script. Other suites run on a fresh `mongodb-memory-server`, where Mongoose's `autoIndex` builds every declared index unopposed. This file instead constructs databases whose stored indexes disagree with the schemas, such as undeclared leftovers or declared indexes with changed options. It then asserts that `db:sync` resolves them. It also covers one schema-authoring pitfall: embedded schemas leaking indexes onto their parent.

## Key elements
- `nativeDb()`: returns the raw driver `db` handle from `mongoose.connection`. It throws if the connection isn't open. Tests use it to build states only the driver can create.
- `dropAllIndexes()`: drops every index (except `_id_`) on every collection, to set up a starting state.
- `RegisteredModel`: a local minimal interface (`collection.indexes()`, `schema.indexes()`). It is declared so reads through `mongoose.models` don't launder `any` into assertions.
- `storedKeys(model)` / `declaredKeys(model)`: sets of JSON-stringified key specs, for stored and declared indexes respectively. `storedKeys` excludes `_id_` and treats a missing collection (error code 26) as having no indexes.
- `models()`: all models in `mongoose.models`, typed as `RegisteredModel[]`.
- `probe()` / `probeModels()`: register two throwaway models (`IndexSyncProbe`, `IndexSyncOther`), each with one unique index, and await `init()` so index builds don't race later drops.
- `describe('db:sync')` cases visible:
  - A canary: the model registry is non-empty and at least as large as the number of enabled modules that have a model file on disk.
  - After dropping all indexes and syncing, each collection holds exactly the declared index keys (compared by key, not name).
  - An undeclared index (including a TTL one) is kept and reported in `kept`. It does not count as a change, so `--check` wouldn't fail on it.
  - With `prune: true`, an undeclared index is planned in `toDropUndeclared` and dropped.
  - A declared index whose options changed (made `sparse`) is planned in `toReplace` and rebuilt. Afterwards `planIndexSync()` resolves to `[]`.
  - A name registered with `retireIndexes` is dropped, and an unretired neighbour is left alone. The visible content ends partway through this case.

## Relationships
- `scripts/db/index-sync.ts`: the unit under test. It supplies `applyIndexSync`, `planIndexSync`, `hasChanges` and `findBlockingDuplicates`. It registers models by importing `enabledModules`.
- `src/infrastructure/persistence/retired-indexes.ts`: supplies `retireIndexes(schema, name)`, used to mark an index name as retired on the `notes` model schema.
- `src/modules.ts`: supplies `enabledModules`, used by the canary to compare against the module directories that contain a model file on disk.
- `tests/support/database.ts`: supplies `connect`/`disconnect`, wired to `beforeAll`/`afterAll`.
- `tests/support/paths.ts`: supplies `MODULES_ROOT`, the directory scanned for module subdirectories that contain a model file.

## Notes
- The model-count check compares against the disk rather than a hard-coded number, so adding a domain doesn't make it stale. It exists because a module that stopped reaching its model file would silently drop out while the other cases kept passing.
- The `notes` collection is the fixture for the orphan, prune and retired-index cases. These cases assume a registered model with that collection name.
- Each case starts with `dropAllIndexes()` and `applyIndexSync()`, so cases don't depend on each other's leftovers.
- The file header says it does not test two authors agreeing, such as a hand-written migration creating the same key under another name. It tests only the one-author model, where the model file declares and `db:sync` applies.
- The header documents the embedded-schema index case, but its test isn't in the visible content.
- Reference docs: `docs/reference/data.md#schema-db-sync`.
