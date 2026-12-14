---
source: scripts/db/index-sync.ts
source_sha256: 6b4b22bd1274141ee51f295e0ff9a776c06f4dfacd6541a7e361d4ac8ce6a2c1
context_sha256: 3786e93711bbc3945fd9df3978f85dbad337da7f84bb9b9716ff8c36b957f9ac
generated_at: 2026-12-14T07:15:25.783175+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/index-sync.ts

## Purpose
Reconciles the database's MongoDB indexes with the indexes declared by module schemas. This is the repo's entire "schema migration" mechanism. It re-applies a desired state on every deploy, with no changelog or versioning. It adds missing indexes and never drops undeclared ones unless the caller asks to prune, so an older release cannot delete a newer release's indexes. It is split from `sync-indexes.ts` so tests can drive the reconciliation, because that file opens a connection and runs on import.

## Key elements
- `ReplacedIndex`: an index whose options changed, with the stored `name` to drop and the declared `key` to rebuild.
- `IndexDiff`: the per-collection plan. It holds `collection`, `toCreate`, `toReplace`, `toDropRetired`, `toDropUndeclared` and `kept`.
- `IndexSyncOptions`: `{ prune?: boolean }`. When set, undeclared indexes are dropped. A deploy never sets it, but a dev database may.
- `hasChanges(diff)`: true if applying the diff would create or drop anything. `kept` alone does not count.
- `findBlockingDuplicates(plan?)`: runs a grouping aggregation to find existing rows that a unique index would reject, and returns one readable line per colliding value. It collects every collision in a single pass, whereas `createIndex` fails on the first. Given a plan, it scans only unique indexes that would be created or replaced. Without one, it audits all of them.
- `classify(...)` (internal): uses `diffIndexes()` output and the stored indexes to sort stored names into replaced, retired and other. It pairs a changed-options index's old name in `toDrop` with its key in `toCreate` via the stored key. The function is cut off in the excerpt, so the rest of its logic is not covered here.
- Internal helpers:
  - `registeredModels` reads `mongoose.models`, narrowed to a minimal `RegisteredModel` type.
  - `assertModelsRegistered` throws if no models are registered.
  - `uniqueIndexes` lists unique, non-partial indexes.
  - `findDuplicates` is the aggregation itself.
  - `isNamespaceNotFound` detects Mongo error code 26.
  - `storedIndexesOf` lists stored indexes and returns an empty list for a collection that does not exist yet.
- The doc comments refer to `planIndexSync` and `applyIndexSync` and to a `sync` step. Their definitions are beyond the visible portion.

## Relationships
- `src/modules.ts`: imports `enabledModules`. Importing it loads each enabled module's code, which reaches its models and registers them. A removed module is never imported, so its collections are left untouched.
- `src/infrastructure/runtime/database.ts`: supplies `JOB_MAX_TIME_MS`, used as `maxTimeMS` on the raw duplicate-scan aggregation. Mongoose's global `maxTimeMS` does not reach raw driver calls.
- `src/infrastructure/persistence/retired-indexes.ts`: `retiredIndexesOf(schema)` gives the names a model lists as retired, which `classify` uses to separate `toDropRetired`.
- `scripts/db/sync-indexes.ts`: the entry point that opens a connection and runs on import. It is the counterpart this file was split from.
- `tests/integration/scripts/db/index-sync.test.ts`: tests the reconciliation by driving this file.
- `src/infrastructure/adapters/logger.ts` and `tests/unit/scripts/contracts/client-collections-values.test.ts` are graph neighbors. No interaction is visible in the shown portion.

## Notes
- Data changes that a schema cannot express, such as renames, backfills and dedupes, are one-off scripts under `ops/`, run by hand.
- `assertModelsRegistered` exists because an empty walk would report "0 changes" and pass.
- Duplicate scanning skips partial indexes, because the aggregation cannot model their filters. It also excludes documents missing any key field, so absent fields do not show up as phantom duplicates.
- Scoping the duplicate check to the plan matters because `db:bootstrap` runs on every container boot. Scanning an index that already exists would be a pointless full pass over production data.
- `RegisteredModel` is declared by hand so that Mongoose's `any` typings do not leak into the file.
