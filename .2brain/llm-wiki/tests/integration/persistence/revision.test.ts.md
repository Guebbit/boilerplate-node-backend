---
source: tests/integration/persistence/revision.test.ts
source_sha256: 2c486183dbf2e6ab3a7073054bbd795afc7a6276109cf81c763241c5b2cac897
context_sha256: 9b85591d474eeceb627246ba9cba0535a68c61f33390f409d3f94141ac6c3126
generated_at: 2026-12-14T08:40:51.085738+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/revision.test.ts

## Purpose
Integration tests that run the edit-counter plugin (`revisionPlugin`) against a real database. They check what a mock can't: the counter moves by a server-side `$inc` (so two writers can't both write N+1), it moves exactly when `updatedAt` moves and not otherwise, and it works through every write form the repositories use. A scratch model carries the plugin, so the behavior belongs to the plugin and not to any specific module.

## Key elements
- `Probe` / `probeSchema` / `probeModel`: a throwaway `RevisionProbe` model with a `name` scalar and a `tags` array, using `timestamps: true` and `revisionPlugin`.
- `transform`: the result of `applySerialization(probeSchema)`, used to serialize lean rows the way `toJSON` does for hydrated documents.
- `storedRevision(id)`: reads the `EDIT_REVISION` field straight from the collection via a lean query.
- `describe('editRevision')` cases:
  - A new row starts at 0 and has no `__v`.
  - `save()` that edits increments by exactly 1, both in the database and in memory (`versionOf(row)`).
  - Two writers holding the same copy both save, and the counter ends at 2 (no lost increment, no `If-Match` needed).
  - It does not move for a `save()` with nothing to write, a `save({ timestamps: false })`, or a query update with `timestamps: false`.
  - It does move for a `save()` whose only change is `markModified('updatedAt')`. This test uses `freezeDate`/`advanceDate` so the stamp differs from the one at create.
  - A parameterized `it.each` shows it moves for `updateOne`, `updateMany` (`$push`), `findOneAndUpdate`, and an update pipeline (`updatePipeline: true`).
  - It moves for a hand-stamped `updatedAt` with `timestamps: false`, as `markEdited` does.
  - The counter stays out of the wire shape (hydrated `toJSON()` and lean through `transform`) but is still recoverable via `versionOf` (1 in both cases).

## Relationships
- `revision-plugin.ts`: the unit under test, supplying `revisionPlugin` and the `EDIT_REVISION` field name.
- `serialize.ts`: `applySerialization` is applied to the probe schema, and its transform is exercised on lean rows.
- `versioning.ts`: `versionOf` reads the revision from both a hydrated document and serialized output.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to provide the real database.
- `tests/support/clock.ts`: `freezeDate` and `advanceDate` control time in the `markModified('updatedAt')` case.

## Notes
- The `markModified('updatedAt')` test must advance the clock. Within one millisecond the stamp wouldn't change, and the counter then correctly wouldn't either. It restores real timers with `jest.useRealTimers()` in a `finally` block.
- The `markModified('updatedAt')` and hand-stamped `updatedAt` cases mirror the role-only edit and `markEdited`, per the test names.
- A comment in the two-writer test mentions "no row ever shows a tag twice", which doesn't match what the test does. The test only asserts the counter equals 2.
- The doc comments on `probeSchema` and `transform` are identical ("Schema of the throwaway model."), and the one on `transform` is inaccurate.
