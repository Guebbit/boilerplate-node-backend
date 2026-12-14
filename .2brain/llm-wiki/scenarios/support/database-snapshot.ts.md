---
source: scenarios/support/database-snapshot.ts
source_sha256: 6719d4256c47739845f5459e51da3edcb710af1b528150a08a6f0ed07cf33cb7
context_sha256: 2f3a5a5e5865ffa770acaf4ca0b8cbd6c0f8f0352398d7a242cf3c73ba571eec
generated_at: 2026-12-14T07:04:29.101513+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/database-snapshot.ts

## Purpose
Restore machinery for the demo profile: empty the database, read it whole into memory, and write a copy back. It was split out of `src/infrastructure/runtime/database.ts` because connection lifecycle is a separate concern from taking and replaying a snapshot. Only `./demo` and `scenarios/apply.ts` use it.

## Key elements
- `SEED_MARKER_COLLECTION` — name (`'seed_marker'`) of the seeder's note collection. It holds one document (id `'seed'`) whose state is `running` before the first write and `done` after the last.
- `SeedMarkerState` — `'running' | 'done'`.
- `emptyDatabase(keep?)` — runs `deleteMany({})` on every collection registered on the connection, except the names in `keep`. It deliberately never calls `dropDatabase()`.
- `isDatabaseEmpty()` — true if every collection is empty, ignoring `leases` and the seed marker. It stops at the first non-empty collection.
- `readSeedMarker()` — returns the marker's state, or `undefined` if the seeder never wrote one.
- `writeSeedMarker(state)` — upserts the marker's state.
- `DatabaseCopy` — type `Readonly<Record<string, Document[]>>`: raw driver (BSON) documents keyed by collection name.
- `captureDatabase()` — reads every document of every registered collection into a `DatabaseCopy`, with `maxTimeMS: JOB_MAX_TIME_MS`.
- `restoreDatabaseCopy(copy)` — calls `emptyDatabase()`, then `insertMany(..., { ordered: false })` into each non-empty collection of the copy.

## Relationships
- `src/infrastructure/runtime/database.ts` — supplies `connection` (whose `collections` every walk iterates) and `JOB_MAX_TIME_MS`.
- `scenarios/support/demo.ts` — uses `emptyDatabase`, `captureDatabase` and `restoreDatabaseCopy`. Its `restoreScenario` empties the database, and its restore queue serializes replays.
- `scenarios/apply.ts` — uses `isDatabaseEmpty` as a guard that refuses to seed over existing data, and `emptyDatabase` for `--reset`. The seeder also passes the seed marker's name to `emptyDatabase` via `keep`.

## Notes
- **Never drop the database.** Mongoose runs `Model.init()` only at connect and at schema compile, so a drop silently loses unique and TTL index enforcement until the process restarts. Emptying keeps the collections and their indexes.
- **Only registered collections are covered.** The walks use `connection.collections`, so a collection that exists only in the database (no model, no `connection.collection()` call) is neither copied nor emptied.
- **Keep the marker through a wipe.** Passing the marker's name in `keep` means a process that dies mid-wipe still finds `running` on the next boot.
- **Never run `restoreDatabaseCopy` concurrently with itself.** Overlapping replays collide on `_id`, and `./demo`'s restore queue is what prevents this.
- **Empty collections are skipped on restore.** The driver treats `insertMany([])` as an error. Unordered inserts mean one bad document doesn't abort the rest of its collection.
- **Memory cost.** `captureDatabase` holds the whole database in the process heap. That is only acceptable because the demo database is small and disposable.
- **`leases` is ignored for emptiness only.** Cron writes it every minute from a container that doesn't wait for the app's first seed. `emptyDatabase` still clears it unless it is listed in `keep`.
