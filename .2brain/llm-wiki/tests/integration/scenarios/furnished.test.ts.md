---
source: tests/integration/scenarios/furnished.test.ts
source_sha256: d5ced6860ae9ee7586883b70f3cca20c50480bf5b6b1c29063270c40a0d6a03f
context_sha256: e09512117e8d453372ce9759b504b0863fa556c051c63d81f80e1dc17aa48b7f
generated_at: 2026-12-14T08:41:34.910750+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/furnished.test.ts

## Purpose
Integration test for the `furnished` scenario, which is a seed-only scenario. It is the fallback default on a tree with no `shop`, so the rows it writes are what a core demo opens on. Here those rows belong to the `note` module. The test builds the scenario with no Express app, which shows the scenario drives no history.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `describe('the `furnished` scenario')`: contains a single test, "seeds the note rows without an app, and pins no subject".
- `buildScenario('furnished')`: seeds the data and returns the pinned subjects. The test asserts it returns `{}`.
- `noteModel.distinct('title')`: reads back the seeded titles. The test asserts they include `'Welcome to the notes module'`.

## Relationships
- `scenarios/index.ts` (imported as `@scenarios/index`): provides `buildScenario`, the entry point under test.
- `src/modules/notes/model.ts` (imported as `@modules/notes/model`): provides `noteModel`, used to check that the seed wrote the expected note row.
- `tests/support/setup-test-db.ts` (imported as `@tests/setup-test-db`): provides `setupTestDb`, which sets up the test database.

## Notes
- The first line, `// requires-module: notes`, is a header marker that this test depends on the `notes` module being present.
- No Express app is created. This is deliberate and is the evidence that the scenario only seeds data.
