---
source: tests/integration/persistence/strict-query.test.ts
source_sha256: 63c2280d7b8c28d4913c9a6ca891c18a1c6b05268c429a18f403dba98714ad81
context_sha256: b65b735957b2370ba6c14dcb490d42370af4f90beb30ffa9f992b901afc45003
generated_at: 2026-12-14T13:14:47.513467+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/strict-query.test.ts

## Purpose
Integration test that checks Mongoose's `strictQuery: 'throw'` setting (applied by `applyMongooseDefaults`) against a real test database. The setting makes a filter on an undeclared schema path throw instead of being silently dropped. This stops a typo such as `find({ emial })` from turning into "match everything". The header comment notes it does not affect operators on declared paths.

## Key elements
- `setupTestDb()`: called at module level to set up the test database for the suite.
- `probeModel`: a throwaway `StrictQueryProbe` model with one declared path, `name`. `nope` serves as the undeclared path.
- Test cases in `describe('strictQuery')`:
  - The global `mongoose.get('strictQuery')` is `'throw'` after suite bootstrap.
  - Calling `applyMongooseDefaults()` again leaves it as `'throw'` (idempotent).
  - `find({ nope: 'a' })` rejects with `StrictModeError`.
  - `find({ name: 'a' })` on a declared path still resolves, returning one document.
  - `noteModel.bulkWrite` with an `updateOne` upsert whose filter includes the undeclared path `nope` rejects with `StrictModeError`.

## Relationships
- `src/infrastructure/runtime/mongoose-defaults.ts`: provides `applyMongooseDefaults`, which is the code under test. The test calls it directly to check idempotency.
- `src/modules/notes/model.ts`: provides `noteModel`. The bulkWrite test uses it to show that strict-query enforcement reaches a real module model's bulk operations.
- `tests/support/setup-test-db.ts`: provides `setupTestDb` (imported as `@tests/setup-test-db`). It supplies the database the tests run against. The first test implies this bootstrap also applies the Mongoose defaults.

## Notes
- The first test depends on the suite bootstrap having already set `strictQuery` to `'throw'`. The file does not set it itself.
- The bulkWrite test needs no seed data. The filter is rejected before any write, so the `upsert: true` never takes effect.
