---
source: tests/unit/scenarios/seed.test.ts
source_sha256: bdb9bbee975f06707a8ae04518266fc9e63982dfaba0b8033c786aec7235e835
context_sha256: e71e352338ccb37bafdaacb8ce4642d0b841f4bc774f7d863e954b5db142f2cd
generated_at: 2026-12-14T14:04:02.814158+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/seed.test.ts

## Purpose
Unit tests for `insertIfAbsent` from `scenarios/seed.ts`, the insert-if-absent policy used by every scenario module seeder. The file exists to exercise both branches directly. The `skipped` branch keeps `scenario:apply` idempotent on every container boot, and the `created` branch is what makes it a seeder. The db suites always seed into a dropped database, so no other unit covered the skip branch. It became invisible to coverage once the persistence directory fell out of the threshold globs.

## Key elements
- `FIXTURE`: a one-row fixture, `{ _id, name: 'row' }`, with a fixed mongoose `ObjectId` (`65de646a44f861fd83c13f13`).
- Test "creates when no document carries the pinned id": the mock repository's `findById` resolves `null`. It asserts `insertIfAbsent` resolves to `'created'` and that `create` was called with `FIXTURE`.
- Test "skips when the id already exists": `findById` resolves the existing fixture. It asserts the result is `'skipped'` and that `create` was never called, so a second boot is a no-op rather than a rewrite.

## Relationships
- Imports `insertIfAbsent` from `@scenarios/seed` (`scenarios/seed.ts`), the only unit under test.
- Passes `insertIfAbsent` a hand-rolled repository stub with `findById` and `create` methods. No real database or repository class is involved.

## Notes
- The tests use Jest globals (`it`, `expect`, `jest`) with no imports.
- Only the repository's `findById` and `create` methods are stubbed. These tests show that `insertIfAbsent` uses just those two methods.
