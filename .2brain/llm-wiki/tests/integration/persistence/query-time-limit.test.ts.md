---
source: tests/integration/persistence/query-time-limit.test.ts
source_sha256: 7b49f1af115993d2c2745532e7935aea5cbbcca6ce85c36f60c18602dc58c54a
context_sha256: f66e489dcaf4a7dc1c347835ebb4ade2760086fb3e4c9f691495a2e4928d4428
generated_at: 2026-12-14T13:14:24.545250+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/query-time-limit.test.ts

## Purpose
Integration test that checks the per-query time limit (`configureMongoose`'s `maxTimeMS`) against a real MongoDB. A mock can't show that mongod itself kills a slow query with error 50 (`MaxTimeMSExpired`), so these cases run against the real server. A server-side `sleep` stands in for a query that scans too much.

## Key elements
- `probeModel`: a throwaway Mongoose model (`TimeLimitProbe`, one `name` field). A single row is enough, because `$where` runs once per row.
- `MAX_TIME_MS_EXPIRED` (50): the server's error code for an expired time limit.
- `slowFilter(ms)`: a `find` filter using `$where` with `sleep(ms)`.
- `slowAggregateStage(ms)`: an aggregate `$match` stage using `$expr`/`$function` to sleep. It exists because `$where` is refused inside `$match`.
- `beforeEach`: inserts one document (`name: 'a'`).
- `afterAll`: calls `configureMongoose()` with no argument to restore the suite's default ceiling for later files in the same worker.
- `describe('maxTimeMS')` cases:
  - A find past the limit rejects with code 50.
  - An aggregate past the limit rejects with code 50.
  - A killed query goes through `databaseErrorInterpreter` and gives `[503, 'Query timed out']`.
  - A query inside the limit is left alone.
  - A query that names its own `maxTimeMS` (including `0`) keeps it, even when the global limit is lower.
  - A global limit of `0` lifts the limit.
- `describe('a multi-document write')`: shows that `updateMany` under the global limit runs to completion (`modifiedCount` is 6). The global limit never reaches multi-document writes, so a kill can't half-apply one.

## Relationships
- `src/infrastructure/runtime/database.ts`: provides `configureMongoose(maxTimeMS)`, the function under test. The tests call it with 150, 5000 and 0 to set the limit.
- `src/infrastructure/http/errors.ts`: provides `databaseErrorInterpreter`, which maps the real driver error to `[503, 'Query timed out']`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` (imported as `@tests/setup-test-db`) is called at module top level to set up the real test database.

## Notes
- Mongoose applies the global limit to find, count, distinct, aggregate and `findOneAndUpdate`. It does not apply it to `updateOne`, `updateMany` or `deleteMany`.
- A limit named directly on a multi-document write would reach it, and a kill would then leave the rows already visited modified. The file's comment gives this as the reason no such limit is set.
- The tests rely on timing: they use a 150 ms limit against 400 ms or 1500 ms sleeps.
- The scheduled jobs and the export opt into longer limits by naming their own `maxTimeMS` on the query. This is the case the "names its own limit" test covers.
