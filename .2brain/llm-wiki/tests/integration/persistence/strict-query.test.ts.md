---
source: tests/integration/persistence/strict-query.test.ts
source_sha256: 63c2280d7b8c28d4913c9a6ca891c18a1c6b05268c429a18f403dba98714ad81
context_sha256: b65b735957b2370ba6c14dcb490d42370af4f90beb30ffa9f992b901afc45003
generated_at: 2026-12-14T08:41:03.195620+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/strict-query.test.ts

## Purpose
Integration test that checks Mongoose's `strictQuery: 'throw'` setting (applied by `applyMongooseDefaults`) against a real test database. With it, a filter on a path the schema doesn't declare is rejected with a `StrictModeError` instead of being silently dropped. This prevents a typo like `find({ emial })` from matching everything. Operators on declared paths are not affected.

## Key elements
- `setupTestDb()`: called at module top level to provision the test database for the suite.
- `probeModel`: a throwaway `StrictQueryProbe` model with a single declared path, `name`. `nope` is the undeclared path used in the tests.
- Test cases in `describe('strictQuery')`:
  - The global `mongoose.get('strictQuery')` is `'throw'` after the suite bootstrap.
  - Calling `applyMongooseDefaults()` again leaves it at `'throw'` (idempotent).
  - `probeModel.find({ nope: 'a' })` rejects with `StrictModeError`.
  - `probeModel.find({ name: 'a' })` still works and returns 1 document.
  - `noteModel.bulkWrite` with an `updateOne` upsert whose filter includes an undeclared path (`nope`) rejects with `StrictModeError`.

## Relationships
- `src/infrastructure/runtime/mongoose-defaults.ts`: provides `applyMongooseDefaults`, which the idempotency test calls directly. The first test relies on it having already been applied by the suite bootstrap.
- `src/modules/notes/model.ts`: provides `noteModel`, the real model used to show the setting also covers `bulkWrite` filters.
- `tests/support/setup-test-db.ts`: provides `setupTestDb` (imported via the `@tests/setup-test-db` alias), which sets up the database the tests run against.

## Notes
- The first test doesn't call `applyMongooseDefaults()` itself. It assumes the global test bootstrap already did.
- The `bulkWrite` test uses `title` and `body`, which are presumably declared note fields, so only `nope` triggers the error.
