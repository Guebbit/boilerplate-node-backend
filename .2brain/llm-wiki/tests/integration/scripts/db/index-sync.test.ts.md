---
source: tests/integration/scripts/db/index-sync.test.ts
generated_at: 2026-12-14T08:42:09.795067+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scripts/db/index-sync.test.ts

## Purpose
Integration suite for `db:sync`, the only thing that shapes the database. Other suites run on a fresh `mongodb-memory-server` where Mongoose's `autoIndex` builds every declared index unopposed, so none sees a database whose stored indexes disagree with the schemas. This file builds that disagreement (missing, undeclared, and changed-option indexes) and asserts the reconciliation resolves it. It also covers the embedded-schema case, where indexing a catalogue can silently index a frozen product snapshot inside every order.

## Key elements
- `nativeDb()`: returns the raw driver `db` handle from `mongoose.connection`. Throws if the connection is not open.
- `dropAllIndexes()`: drops every index on every collection except `_id_`, to set up a starting state.
- `RegisteredModel`: a locally declared interface (`collection` and `schema.indexes()`), used so `mongoose.models` does not leak `any` into assertions.
- `storedKeys(model)`: the set of JSON-stringified key specs stored for a model, `_id_` excluded. A missing collection (error code 26) counts as having none.
- `declaredKeys(model)` / `models()`: the key specs a schema declares, and every registered model.
- `probe()` / `probeModels()`: register two throwaway models (`IndexSyncProbe` on `email`, `IndexSyncOther` on `tag`), each with one unique index. They are registered once, and `init()` is awaited so index builds do not race later drops.
- `describe('db:sync')` cases visible here:
  - A canary that models from every enabled module with a `model.ts` on disk were registered.
  - Builds every declared index from an empty database.
  - Each collection ends up holding exactly what its schema declares, compared by key.
  - Keeps an undeclared index (a TTL index on `notes`), reports it in `kept`, and `hasChanges` stays false so `--check` does not fail.
  - Drops an undeclared index when `prune: true`.
  - Replaces a declared index whose options changed (made `sparse`), reported in `toReplace`, after which `planIndexSync()` resolves to `[]`.
  - Drops a name its model retired, and only that name.

## Relationships
- `scripts/db/index-sync.ts`: the code under test. Uses `applyIndexSync`, `planIndexSync`, `hasChanges`, and `findBlockingDuplicates`. Its model registration relies on `enabledModules` from `src/modules.ts`.
- `src/modules.ts`: provides `enabledModules`, used to check that each enabled module's models are registered.
- `src/infrastructure/persistence/retired-indexes.ts`: provides `retireIndexes`, used by the retired-name case.
- `tests/support/database.ts` (`@tests/database`): `connect` and `disconnect` run in `beforeAll` and `afterAll`.
- `tests/support/paths.ts` (`@tests/paths`): `MODULES_ROOT` is where the canary scans for `model.ts` files.

## Notes
- The module-count canary compares against the disk rather than a hard-coded number, so it fails when the registry walk breaks and not when a domain is added.
- The cases share one database and a shared `mongoose.models`, so each starts by calling `dropAllIndexes()` and then `applyIndexSync()`.
- The file deliberately does not test two authors agreeing, such as a hand-written migration creating the same key under another name.
- Index-creation calls pass an explicit trailing `undefined` argument.
- The header links to `docs/reference/data.md#schema-db-sync`.
