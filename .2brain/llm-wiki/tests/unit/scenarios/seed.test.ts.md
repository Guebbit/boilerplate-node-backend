---
source: tests/unit/scenarios/seed.test.ts
source_sha256: bdb9bbee975f06707a8ae04518266fc9e63982dfaba0b8033c786aec7235e835
context_sha256: e71e352338ccb37bafdaacb8ce4642d0b841f4bc774f7d863e954b5db142f2cd
generated_at: 2026-12-14T09:18:52.790456+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/seed.test.ts

## Purpose
Unit tests for `insertIfAbsent` from `scenarios/seed.ts`, the insert-if-absent policy used by every scenario module seeder. The file covers both outcomes. `skipped` makes `scenario:apply` idempotent on every container boot, and `created` is what makes it a seeder at all. The skip arm was not exercised by any other unit. The db suites always seed into a dropped database, so the branch was invisible to coverage once the persistence directory fell out of the threshold globs.

## Key elements
- `FIXTURE`: a one-row fixture, `{ _id: ObjectId('65de646a44f861fd83c13f13'), name: 'row' }`, with a fixed id.
- Test "creates when no document carries the pinned id": `findById` resolves `null`. The test expects `insertIfAbsent` to resolve `'created'` and `create` to be called with `FIXTURE`.
- Test "skips when the id already exists": `findById` resolves the existing document. The test expects `'skipped'` and that `create` is never called.

## Relationships
- Imports `insertIfAbsent` from `@scenarios/seed`, which resolves to `scenarios/seed.ts`. That is the only unit under test.
- The repository passed to `insertIfAbsent` is a hand-built stub with `findById` and `create` methods, so no database connection is involved.

## Notes
- The tests rely on the repository shape `{ findById, create }` and on the return values `'created'` and `'skipped'`.
- The skip test asserts that a second boot does not rewrite an existing row.
