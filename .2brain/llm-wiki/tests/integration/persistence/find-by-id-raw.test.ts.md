---
source: tests/integration/persistence/find-by-id-raw.test.ts
source_sha256: 060b1051db82b50becd8f74efd6fec20cef1c78e7e75924d068bae24f2f073b5
context_sha256: 5f9446feb706710f0cac331be2cac5c1276721901b63944e6356be8e291a79cb
generated_at: 2026-12-14T08:40:18.786727+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/find-by-id-raw.test.ts

## Purpose
Integration test that runs `findByIdRaw` from the `createRepository` factory against a real database. The factory's unit test mocks the model, so it can't show what the stored copy actually looks like. This file checks that the raw read keeps `_id` and skips the repository's `transform`. It uses a scratch model so the behavior is tied to the factory rather than to any one module.

## Key elements
- `Probe`: a Mongoose `Document` interface with a single `name: string` field.
- `probeModel`: a throwaway model named `FindByIdRawProbe`, built from a schema with only `name`.
- `probes`: a repository created with `createRepository<Probe, Wire<Probe>>`. Its `transform` renames `_id` to `renamed`, so any read that applied the transform would lose `_id`. It also sets `searchable` with empty `exact` and a `sortable` map of `name`.
- `describe('findByIdRaw')` has two tests:
  - Returns the stored row with its `_id` and the `name` value, and with no `renamed` property (no transform applied).
  - Returns `null` for a freshly generated `ObjectId` that was never stored.

## Relationships
- `src/infrastructure/persistence/create-repository.ts`: supplies `createRepository` and the `Wire` type, imported via the `@infrastructure/persistence/create-repository` alias. `findByIdRaw` on the resulting repository is what's tested.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, imported via `@tests/setup-test-db`. It is called once at module level to prepare the real database the tests use.

## Notes
- The test inserts directly with `probeModel.create`, then reads back through the repository. It compares `_id` with `toEqual` against the stored document's `_id`.
- The ID is passed to `findByIdRaw` as a string (`String(stored._id)`).
- The transform is deliberately destructive (it drops `_id` under a new key). The assertion that `renamed` is absent is what proves the transform is bypassed.
