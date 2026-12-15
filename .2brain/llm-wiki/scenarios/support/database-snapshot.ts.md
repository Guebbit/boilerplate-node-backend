---
source: scenarios/support/database-snapshot.ts
source_sha256: 6719d4256c47739845f5459e51da3edcb710af1b528150a08a6f0ed07cf33cb7
context_sha256: 2f3a5a5e5865ffa770acaf4ca0b8cbd6c0f8f0352398d7a242cf3c73ba571eec
generated_at: 2026-12-14T09:52:53.466670+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/database-snapshot.ts

## Purpose
The demo profile's restore machinery: empty the database, read it whole into memory, and write a copy back. It was split out of `src/infrastructure/runtime/database.ts` because connection lifecycle is a different concern from taking and replaying a snapshot, and only `./demo` and `scenarios/apply.ts` need this half. It also holds the helpers for the seeder's "seed marker" note.

## Key elements
- `SEED_MARKER_COLLECTION` (`'seed_marker'`): the name of the seeder's own collection. It holds one document, `running` from before the first write until `done` as the last.
- `SeedMarkerState`: the type `'running' | 'done'`.
- `emptyDatabase(keep?)`: runs `deleteMany({})` on every registered collection except those named in `keep`. It never drops the database.
- `isDatabaseEmpty()`: returns whether every collection is empty, ignoring `leases` and the seed marker. It stops at the first collection that holds anything.
- `readSeedMarker()`: returns the marker's state, or `undefined` if the seeder never wrote one.
- `writeSeedMarker(state)`: upserts the marker document (`_id: 'seed'`) with the given state.
- `DatabaseCopy`: the type `Readonly<Record<string, Document[]>>`. It maps collection name to raw driver `Document`s, with no Mongoose hydration.
- `captureDatabase()`: reads every document of every registered collection into a `DatabaseCopy`, using `maxTimeMS: JOB_MAX_TIME_MS`.
- `restoreDatabaseCopy(copy)`: empties everything, then re-inserts the copy with `insertMany(..., { ordered: false })`. It skips empty collections.

## Relationships
- `src/infrastructure/runtime/database.ts`: supplies `connection` (its `collections` registry and `collection()` accessor) and `JOB_MAX_TIME_MS`. All operations here go through that connection.
- `scenarios/support/demo.ts`: uses `emptyDatabase` in `restoreScenario`, and uses `captureDatabase` and `restoreDatabaseCopy` to replay a captured copy instead of reseeding. Its restore queue is what keeps `restoreDatabaseCopy` from running concurrently with itself.
- `scenarios/apply.ts`: uses `isDatabaseEmpty` as a guard, so it refuses to seed on top of existing data. `--reset` goes through `emptyDatabase`.

## Notes
- **Empty, don't drop.** `dropDatabase()` also discards each model's index build. Mongoose only runs `Model.init()` at connect and at schema compile, so unique and TTL indexes would stay gone until the process restarts. Emptying keeps the collections and their indexes.
- **Only registered collections are covered.** Every walk goes over `connection.collections`, which lists only collections that a model or a `connection.collection()` call registered. A collection that exists only in the database is neither copied nor emptied.
- **`keep` exists for the seeder.** The seeder passes the marker collection so that a process dying mid-wipe still finds `running` on the next boot.
- **`restoreDatabaseCopy` must not run concurrently with itself.** Overlapping replays of the same copy collide on `_id`. It also does not pass a `keep` list, so it empties the marker collection too.
- **Memory cost.** `captureDatabase` holds the whole database in the process heap. That is only acceptable because the demo database is small and disposable, so don't use it elsewhere.
- **Empty collections are skipped on restore** because `insertMany([])` is an error in the driver.
- **`leases` is ignored for emptiness** because a cron container writes it every minute without waiting for the app's first seed.
