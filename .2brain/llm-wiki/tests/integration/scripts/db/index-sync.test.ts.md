---
source: tests/integration/scripts/db/index-sync.test.ts
source_sha256: a171f01ffde86077eb5566120de7d5840cbfc6bb179c4c89fe03def736b05c5f
context_sha256: d03938ff04d1f0d505e99ade723eb2ea1544898651d55637676bf1fb6bb01e4b
generated_at: 2026-12-24T23:38:02.959769+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scripts/db/index-sync.test.ts

## Purpose
Integration test for the `db:sync` index reconciliation (`scripts/db/index-sync.ts`). Other suites run on a fresh `mongodb-memory-server`, where Mongoose's `autoIndex` builds every declared index unopposed. None of them sees a database whose stored indexes disagree with the schemas. This file builds those disagreeing states (undeclared, changed, retired indexes) and asserts that sync resolves them. It also covers one embedded-schema pitfall: Mongoose copies an embedded schema's indexes onto the parent, which can index a frozen product snapshot inside every order by accident.

## Key elements
- `nativeDb()`: returns the raw driver `db` from `mongoose.connection`. It throws if the connection is not open. Tests use it to construct states only the driver can create.
- `dropAllIndexes()`: drops every index on every collection except `_id_`, to set up a known starting state.
- `RegisteredModel`: a minimal local interface (`collection`, `schema.indexes()`). It is declared locally so reading `mongoose.models` does not spread `any` through the assertions.
- `storedKeys(model)` and `declaredKeys(model)`: return sets of JSON-stringified index key specs, for stored and declared indexes. `storedKeys` leaves out `_id_` and treats NamespaceNotFound (code 26) as "no indexes".
- `models()`: returns all registered Mongoose models, narrowed to `RegisteredModel`.
- `probe()` and `probeModels()`: register two throwaway models (`IndexSyncProbe`, `IndexSyncOther`), each with one unique index. They are registered once and their `init()` is awaited so index builds don't race later drops.
- `describe('db:sync')` cases visible here:
  - A canary that counts enabled modules owning a `model.ts` on disk and checks that at least that many models are registered.
  - After a drop and an apply, each collection holds exactly its declared indexes. This is compared by key, not name.
  - An undeclared index (a TTL index on `notes`) is kept and reported in `kept`. `hasChanges` is false for it, so `--check` would not fail on it.
  - With `prune: true`, an undeclared index is planned in `toDropUndeclared` and then dropped.
  - A declared index whose options changed (made `sparse`) is planned in `toReplace` and rebuilt. A follow-up `planIndexSync()` then resolves to `[]`.
  - A name retired via `retireIndexes` is dropped, and a similar undeclared name (`notes_stays`) is not. The visible code ends partway through this case.

## Relationships
- `scripts/db/index-sync.ts`: the code under test. The file uses `applyIndexSync`, `planIndexSync`, `findBlockingDuplicates` and `hasChanges`. It relies on that script registering models through `enabledModules`.
- `src/infrastructure/persistence/retired-indexes.ts`: provides `retireIndexes(schema, name)`, which marks an index name as retired on the `notes` schema.
- `src/modules.ts`: provides `enabledModules`. The canary compares it against the module directories on disk.
- `tests/support/database.ts` (`@tests/database`): provides `connect` and `disconnect`, used in `beforeAll` and `afterAll`.
- `tests/support/paths.ts` (`@tests/paths`): provides `MODULES_ROOT`, the modules directory scanned for `model.ts`.

## Notes
- The tests share one database and one `mongoose.models` registry and run in order. Each case starts with `dropAllIndexes()` and `applyIndexSync()` to reset state, and the cases depend on that.
- Several cases assume a `notes` collection with a `createdAt` index, and fail if no `notes` model is registered.
- The header says it tests one author: a model's declared indexes plus `db:sync`. It does not test a hand-written migration creating the same key under another name.
- Index sync is add-only by default. Undeclared indexes are removed only with `prune`.
- Docs reference: `docs/reference/data.md#schema-db-sync`.
