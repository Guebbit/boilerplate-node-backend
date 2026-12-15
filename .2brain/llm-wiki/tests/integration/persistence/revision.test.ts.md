---
source: tests/integration/persistence/revision.test.ts
source_sha256: 2c486183dbf2e6ab3a7073054bbd795afc7a6276109cf81c763241c5b2cac897
context_sha256: 9b85591d474eeceb627246ba9cba0535a68c61f33390f409d3f94141ac6c3126
generated_at: 2026-12-14T13:14:33.537172+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/revision.test.ts

## Purpose
Integration tests that run the edit-counter plugin (`revisionPlugin`) against a real database. They check what a mock can't: the counter advances through a server-side `$inc` (so concurrent writers don't lose increments), it advances exactly when `updatedAt` advances, and it works across every write form the repositories use. A throwaway Mongoose model carries the plugin, so the behavior under test belongs to the plugin and not to any one module.

## Key elements
- **`Probe` / `probeSchema` / `probeModel`**: a scratch document with a `name` string and a `tags` string array. The schema has `timestamps: true`, `revisionPlugin` applied, and is registered as the model `RevisionProbe`.
- **`transform`**: the return value of `applySerialization(probeSchema)`. The tests use it to serialize lean rows.
- **`storedRevision(id)`**: reads the `EDIT_REVISION` field straight off the stored row with `.lean()`.
- **`describe('editRevision')` cases**:
  - A new row starts at 0 and has no `__v`.
  - A `save()` that edits moves the counter by exactly 1, both in the database and in memory (`versionOf(row)`).
  - Two writers holding the same copy both land, and the counter reaches 2 (no `If-Match` needed).
  - The counter does not move for a `save()` with nothing to write.
  - The counter does not move for a `save({ timestamps: false })`.
  - A `save()` whose only change is `markModified('updatedAt')` moves it. The test advances a frozen clock so the stamp actually changes.
  - A parameterized `it.each` checks that `updateOne`, `updateMany` (with `$push`), `findOneAndUpdate` and an update pipeline (`updatePipeline: true`) each move the counter to 1.
  - A query update with `timestamps: false` does not move it.
  - An `updateOne` that stamps `updatedAt` by hand with `timestamps: false` does move it (the `markEdited` case).
  - The counter stays out of the wire shape. `toJSON()` on a hydrated document and `transform` on a lean row both omit `EDIT_REVISION`, yet `versionOf` still returns 1 for each.

## Relationships
- `revision-plugin.ts`: the subject under test. It provides `revisionPlugin` and the `EDIT_REVISION` field name.
- `serialize.ts`: `applySerialization` is applied to the probe schema. The tests use it to check that the counter is hidden from serialized output.
- `versioning.ts`: `versionOf` reads the revision from a hydrated document, from `toJSON()` output and from lean-transformed output.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to provide the real database. It is imported as `@tests/setup-test-db`.
- `tests/support/clock.ts`: `freezeDate` and `advanceDate` control time in the `markModified('updatedAt')` case. They are imported as `@tests/clock`.

## Notes
- The `markModified('updatedAt')` test restores real timers in a `finally` block with `jest.useRealTimers()`.
- The clock must advance because, within the same millisecond, `updatedAt` would not change and the counter correctly would not move.
- The comment above `transform` repeats the schema's doc comment ("Schema of the throwaway model"). The mismatch is cosmetic.
- A comment in the concurrent-writers test mentions "a tag twice", but the test only changes `name`. The assertion that matters is the final counter value of 2.
