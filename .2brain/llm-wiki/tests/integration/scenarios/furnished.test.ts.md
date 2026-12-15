---
source: tests/integration/scenarios/furnished.test.ts
source_sha256: d5ced6860ae9ee7586883b70f3cca20c50480bf5b6b1c29063270c40a0d6a03f
context_sha256: e09512117e8d453372ce9759b504b0863fa556c051c63d81f80e1dc17aa48b7f
generated_at: 2026-12-14T13:15:22.286895+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/furnished.test.ts

## Purpose
Integration test for the `furnished` scenario, a seed-only scenario. It is the fallback default on a tree with no `shop`, so what it writes is what a core demo opens on. Here that means the `note` module's rows. The test builds the scenario with no Express app, which shows it drives no history. The file is marked `// requires-module: notes`.

## Key elements
- `setupTestDb()`: called at the top level to set up the test database for the suite.
- `describe('the `furnished` scenario')` with one test, `seeds the note rows without an app, and pins no subject`:
  - Calls `buildScenario('furnished')`.
  - Reads `noteModel.distinct('title')` and expects it to contain `'Welcome to the notes module'`.
  - Expects the returned subjects to equal `{}`.

## Relationships
- `scenarios/index.ts`: supplies `buildScenario`, imported through the `@scenarios/index` alias. The test uses it to run the `furnished` scenario.
- `src/modules/notes/model.ts`: supplies `noteModel`, imported through `@modules/notes/model`. The test queries it to check that the seed wrote the expected note title.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, imported through `@tests/setup-test-db`. It handles database setup for the test.

## Notes
- The test needs the `notes` module to exist, as the `requires-module` header says.
- An empty `{}` subjects result means the scenario pins no subject.
