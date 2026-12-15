---
source: tests/integration/scripts/db/index-sync.test.ts
generated_at: 2026-12-14T13:16:19.706032+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scripts/db/index-sync.test.ts

## Purpose
Integration test for the `db:sync` index reconciliation script. Other suites run on a fresh `mongodb-memory-server`, where Mongoose's `autoIndex` builds every declared index unopposed. They never see a database whose stored indexes disagree with the schemas. This file builds those disagreements: indexes missing, undeclared, or declared with different options. It asserts that `db:sync` resolves them. It also guards against embedded schemas silently copying their indexes onto a parent model.

## Key elements
- `nativeDb()`: returns the raw driver `db` handle from `mongoose.connection`. It throws if the connection isn't open. It is used to build states only the driver can create.
- `dropAllIndexes()`: drops every index on every collection except `_id_`, giving each case a clean starting point.
- `RegisteredModel`: a local interface for the parts of a registered model the tests read (`collection.name`, `collection.indexes()`, `schema.indexes()`). It is declared rather than imported so the `any` in `mongoose.models` doesn't leak into assertions.
- `storedKeys(model)`: the set of JSON-stringified key specs actually stored, excluding `_id_`. A missing collection (error code 26) counts as having none.
- `declaredKeys(model)`: the set of key specs the schema declares.
- `models()`: all models in `mongoose.models`, typed as `RegisteredModel[]`.
- `probe()` / `probeModels()`: register two throwaway models, `IndexSyncProbe` (`email`) and `IndexSyncOther` (`tag`), each with one unique index. They are registered once, and their `init()` is awaited so index builds don't race later drops. They exist so the tests don't depend on any shipped model declaring a unique index.
- `describe('db:sync')` cases visible here:
  - A canary that the registry walk registered a model for every enabled module with a `model.ts`. It counts against the disk, not a literal.
  - Builds every declared index from an empty state.
  - Leaves each collection holding exactly what its schema declares, compared by key rather than name.
  - Keeps an undeclared index (a TTL index on `notes`), reports it in `kept`, and `hasChanges` stays false so `--check` doesn't fail.
  - Drops an undeclared index when `prune: true` is passed.
  - Replaces a declared index whose options changed. It is built with `sparse: true`, reported in `toReplace`, rebuilt, and a follow-up plan is empty.
  - Drops a name its model retired, and only that name. This case is cut off in the visible content.

## Relationships
- `scripts/db/index-sync.ts`: the unit under test. Imports `applyIndexSync`, `planIndexSync`, `findBlockingDuplicates`, and `hasChanges`. Its plan entries expose `collection`, `kept`, `toDropUndeclared`, and `toReplace`. It registers models by importing `enabledModules`.
- `src/modules.ts`: provides `enabledModules`. The canary test uses it to decide which module directories should own a `model.ts`.
- `src/infrastructure/persistence/retired-indexes.ts`: provides `retireIndexes`, used by the retired-name case.
- `tests/support/database.ts`: provides `connect` and `disconnect`, run in `beforeAll` and `afterAll`.
- `tests/support/paths.ts`: provides `MODULES_ROOT`, the directory scanned for module `model.ts` files.

## Notes
- The tests share one `mongoose.models` registry and one database across the file. Each case begins with `dropAllIndexes()` plus `applyIndexSync()` to reset state.
- The tests cover a single author of indexes (`db:sync` applying what each module's model declares). They explicitly do not cover a hand-written migration creating the same key under another name.
- Plan comparisons use key specs, not index names, so they don't depend on how names are derived.
- Docs reference: `docs/reference/data.md#schema-db-sync`.
