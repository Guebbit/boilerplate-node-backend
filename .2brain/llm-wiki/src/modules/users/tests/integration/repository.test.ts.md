---
source: src/modules/users/tests/integration/repository.test.ts
source_sha256: 09315b2f8b8c1d921bc0f147a130c0ab63ee173e449de59a78745b9f17552b2c
context_sha256: af8f647db465ad24b8454a4eab0b6808cb282ad45b8b0c42a79cb0baa57eb7fc
generated_at: 2026-12-14T12:28:54.033174+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/repository.test.ts

## Purpose
Integration tests for `userRepository`, run against the in-memory Mongo that `setupTestDb()` wires up. They cover the CRUD surface inherited from the repository factory and the token-facing methods the users module adds on top of it.

## Key elements
- `setupTestDb()` is called at module level to provide the test database.
- `liveAndDeleted()` is a helper that seeds one live user (`live@example.com`) and one soft-deleted user (`gone@example.com`).
- `lockMinutes(id)` is a helper that reads the stored `mfaLockedUntil` through the model and returns the remaining lock in minutes.
- `describe` blocks, in the part of the file shown:
  - `create` checks that the new document has an `_id` and that the password is hashed by the pre-save hook, not stored as `PLAIN_PASSWORD`.
  - `findById` and `findOne` check that a match returns the document and a miss returns `null`.
  - `findAll` checks the no-filter case, the `limit` and `skip` options, query filtering, and that results are lean objects with no `save()`.
  - `search` is a parameterised test of the `deleted` option (`only`, `exclude`, `include`, and unset). It calls `search(..., UNSCOPED)` and compares the sorted emails.
  - `count` checks counting with no filter, with a filter, and on an empty collection.
  - `save` checks that in-memory mutations are persisted.
  - `deleteOne` checks that the document is removed permanently.
  - `updateMany` checks that matching documents are updated and non-matching ones are left alone.
  - `writebackImage` checks three cases. It writes the digested URLs and clears `pendingImageKey` when the key matches. It returns `true` for a duplicate run of the same job. It returns `false` for a stale job whose document now holds a different key.
  - `reserveMfaAttempt` is a table-driven test with `POLICY = { maxFailures: 10, lockMs: 15 min, lockMaxMs: 120 min }`. Running totals of 0, 9, 19, 29, 39 and 500 give lock durations of 15, 15, 30, 60, 120 and 120 minutes. Each case expects `{ reserved: true, lockedNow: true }`.

## Relationships
- `src/modules/users/repository.ts` provides `userRepository`, the unit under test.
- `src/modules/users/model.ts` provides `userModel`, imported as `Users`. Tests use it to set up state directly (`pendingImageKey`, `mfaFailures`, `mfaTotalFailures`) and to read stored documents back.
- `src/modules/users/tests/factories.ts` provides `makeUser`, `createUser` and `PLAIN_PASSWORD`.
- `src/infrastructure/persistence/create-repository.ts` provides the `UNSCOPED` constant passed to `search`. The generic CRUD methods under test come from this repository factory.
- `tests/support/setup-test-db.ts` provides `setupTestDb`, imported through the `@tests/setup-test-db` alias.
- `tests/support/stub.ts` provides `asStub`, imported as `@tests/stub`. It is used in the lean-object assertion.

## Notes
- The model is imported directly from `@modules/users/model`, not from the module barrel. A comment says this is deliberate: no sibling module needs the model, and `eslint-plugin-boundaries` permits a spec to reach into its own module.
- The `reserveMfaAttempt` cases seed `mfaFailures: 9`, so every case is at the edge of `maxFailures`.
- The `writebackImage` duplicate-run test returns `true` so that a job's twin files are not deleted.
