---
source: tests/integration/persistence/query-time-limit.test.ts
source_sha256: 7b49f1af115993d2c2745532e7935aea5cbbcca6ce85c36f60c18602dc58c54a
context_sha256: f66e489dcaf4a7dc1c347835ebb4ade2760086fb3e4c9f691495a2e4928d4428
generated_at: 2026-12-14T08:40:43.090207+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/query-time-limit.test.ts

## Purpose
Integration tests that check the per-query time limit (`configureMongoose`'s `maxTimeMS`) against a real MongoDB. They cover what a mock can't: mongod itself kills a query that runs past the limit (error 50, `MaxTimeMSExpired`), for both `find` and `aggregate`. They also cover a query that names its own limit keeping it. A server-side `sleep` simulates a query that scans too much.

## Key elements
- `probeModel` – a throwaway Mongoose model (`TimeLimitProbe`, one `name` field). A row is created in `beforeEach`, and `$where` runs once per row, so the sleep happens once per document.
- `MAX_TIME_MS_EXPIRED` – the server error code `50`, asserted on rejected queries.
- `slowFilter(ms)` – a `$where` filter that sleeps for `ms` on the server, for use with `find`.
- `slowAggregateStage(ms)` – a `$match` / `$expr` / `$function` stage that sleeps, used for aggregates because `$where` is refused inside `$match`.
- `describe('maxTimeMS')` cases:
  - A find that runs past a 150 ms limit rejects with code 50.
  - An aggregate that runs past a 150 ms limit rejects with code 50.
  - A killed query is mapped by `databaseErrorInterpreter` to `[503, 'Query timed out']`.
  - A query inside a 5000 ms limit still resolves.
  - A query that sets its own `.maxTimeMS(0)` or `.maxTimeMS(5000)` overrides the global 150 ms limit.
  - A global limit of `0` lifts the limit.
- `describe('a multi-document write')` – `updateMany` with a slow `$where` under a 150 ms global limit runs to completion (`modifiedCount` 6), because the global limit doesn't apply to it.
- `afterAll` – calls `configureMongoose()` with no argument to restore the suite default for later files in the same worker.

## Relationships
- `tests/support/setup-test-db.ts` – `setupTestDb()` is called at module load to provide the real database.
- `src/infrastructure/runtime/database.ts` – supplies `configureMongoose`, which sets the global `maxTimeMS` under test.
- `src/infrastructure/http/errors.ts` – supplies `databaseErrorInterpreter`, which is run on a real driver error to confirm the 503 mapping.

## Notes
- The global limit is applied to find, count, distinct, aggregate and `findOneAndUpdate`. It is not applied to `updateOne`, `updateMany` or `deleteMany`. A kill could therefore leave a multi-document write half-applied, so no limit is set on those.
- A limit named on the query itself does reach those writes. This is why the scheduled jobs and the export opt into longer limits by naming their own.
- Timings (150 ms limit, 400 ms and 1500 ms sleeps) are real wall-clock values, so the tests depend on the server actually sleeping.
- The `afterAll` reset refers to the suite's own ceiling in `tests/support/setup-environment.ts`.
