---
source: scripts/db/index-sync.ts
source_sha256: 6b4b22bd1274141ee51f295e0ff9a776c06f4dfacd6541a7e361d4ac8ce6a2c1
context_sha256: 3786e93711bbc3945fd9df3978f85dbad337da7f84bb9b9716ff8c36b957f9ac
generated_at: 2026-12-14T10:04:53.138467+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/index-sync.ts

## Purpose
Reconciles the database's indexes with the indexes declared in module schemas (`model.ts`). It is the repo's entire "schema migration" mechanism: it compares stored indexes to declared ones and adds what is missing. It never drops an undeclared index unless the caller asks to prune, so an older release run after a rollback cannot delete a newer release's indexes. There is no changelog or version, because the desired state is re-applied on every deploy. It is split from `sync-indexes.ts` so tests can drive the reconciliation without a connection opening on import.

## Key elements
- `ReplacedIndex`: an index whose options changed. It holds the stored `name` to drop and the `key` spec to rebuild.
- `IndexDiff`: one collection's plan, with `collection`, `toCreate`, `toReplace`, `toDropRetired`, `toDropUndeclared` and `kept`.
- `IndexSyncOptions`: has `prune?`. When set, every undeclared index is dropped. A deploy never sets it; a dev database does.
- `hasChanges(diff)`: true if applying the diff would create or drop an index. `kept` alone does not count.
- `findBlockingDuplicates(plan?)`: scans for rows that a unique index would reject, and returns one human-readable line per colliding value.
  - It collects every collision across all unique indexes in one pass, because `createIndex` reports only the first.
  - With a `plan`, it checks only unique indexes that plan would create or replace. Without one, it audits all of them.
- `classify` (internal): sorts Mongoose's `diffIndexes()` output into replaced, retired and the rest.
  - A changed-options index appears in both `toDrop` (old name) and `toCreate` (key). It is paired by the stored key.
  - The rest are dropped or kept depending on `prune`.
- Internal helpers:
  - `registeredModels` and `assertModelsRegistered`: read `mongoose.models`, and throw if none registered.
  - `uniqueIndexes`: lists the unique indexes the schemas declare.
  - `findDuplicates`: runs the grouping aggregation.
  - `storedIndexesOf`: lists a model's stored indexes.
  - `isNamespaceNotFound`: detects Mongo error code 26.
  - `RegisteredModel`: a narrow hand-declared type for the model members the file uses.
- The file continues beyond what was visible. The apply and plan functions (`planIndexSync`, `applyIndexSync`) are referenced by the doc comments but not shown here.

## Relationships
- `src/modules.ts`: importing `enabledModules` pulls in every enabled module, which registers their models. A module removed from the list is never imported, so its collections are left alone.
- `@infrastructure/runtime/database`: supplies `JOB_MAX_TIME_MS`, used as `maxTimeMS` on the raw duplicate-scan aggregation.
- `@infrastructure/persistence/retired-indexes`: `retiredIndexesOf(schema)` gives the retired index names that `classify` puts in `toDropRetired`.
- `scripts/db/sync-indexes.ts`: the entry point that opens a connection and runs on import. This file holds the logic that script uses.
- `tests/integration/scripts/db/index-sync.test.ts`: drives the reconciliation directly.
- `src/infrastructure/adapters/logger.ts` and `tests/unit/scripts/contracts/client-collections-values.test.ts` are graph neighbors, but no interaction is visible in the shown portion.

## Notes
- A collection that does not exist yet (Mongo `NamespaceNotFound`, code 26) is treated as having no stored indexes. This is normal on a database the app has never booted against.
- The sync refuses to run if no models are registered. An empty walk would otherwise report "0 changes" and pass.
- Partial unique indexes are skipped by the duplicate scan, because the scan cannot model their filter. Documents missing a key field are also excluded from it.
- The duplicate scan is a full-collection aggregation. The `plan` filter exists because `db:bootstrap` runs on every container boot.
- Changes that cannot be derived from a schema (renames, backfills, dedupes) are one-off scripts under `ops/`, run by hand.
