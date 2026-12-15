---
source: tests/integration/persistence/find-by-id-raw.test.ts
source_sha256: 060b1051db82b50becd8f74efd6fec20cef1c78e7e75924d068bae24f2f073b5
context_sha256: 5f9446feb706710f0cac331be2cac5c1276721901b63944e6356be8e291a79cb
generated_at: 2026-12-14T13:13:57.672171+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/find-by-id-raw.test.ts

## Purpose
Integration test that runs `findByIdRaw` from the repository factory against a real database. The factory's unit test mocks the model, so it can't show what the stored copy looks like. This test checks that a raw read keeps its `_id` and skips the repository's `transform`, which matters for a snapshot embedded in another document. It uses a scratch model, so the behavior belongs to the factory and not to any one module.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `Probe`: a Mongoose `Document` interface with one `name: string` field.
- `probeModel`: a throwaway Mongoose model named `FindByIdRawProbe`, built from a schema with only `name`.
- `probes`: a repository from `createRepository<Probe, Wire<Probe>>`. Its `transform` renames `_id` to `renamed`, so any read that used it would lose `_id`. It also sets `searchable: { exact: {}, sortable: { name: 'name' } }`.
- Test "returns the stored row with its _id and without the repository transform": creates a document, calls `probes.findByIdRaw(String(stored._id))`, and expects:
  - `_id` equal to the stored `_id`.
  - `name` equal to `'kept'`.
  - no `renamed` property.
- Test "answers null for an id nobody stored": `findByIdRaw` with a fresh `Types.ObjectId()` string returns `null`.

## Relationships
- `src/infrastructure/persistence/create-repository.ts`: provides `createRepository`, the `Wire` type, and the `findByIdRaw` method under test.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported through the `@tests/setup-test-db` alias. It gives the tests a real database.

## Notes
- The `transform` is a deliberate trap. If `findByIdRaw` applied it, `_id` would be missing and a `renamed` field would appear, and the assertions would fail.
- `findByIdRaw` takes the id as a string, so the tests pass `String(...)`.
