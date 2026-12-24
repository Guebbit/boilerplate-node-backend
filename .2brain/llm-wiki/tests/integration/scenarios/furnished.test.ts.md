---
source: tests/integration/scenarios/furnished.test.ts
source_sha256: e8f621b70a60c7793dd308d135478735b1122b7d50f9ad4ade6acea344e967ab
context_sha256: 1ae6bbc421a54cdf6afc4fc93deaeb9a69944b881ba3648db153f76aac16b7b3
generated_at: 2026-12-24T04:32:30.342423+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/furnished.test.ts

## Purpose
Integration test for the `furnished` scenario, which is seed-only and serves as the fallback default on a tree with no `shop`. It checks that the scenario writes the `note` module's rows, and that it does so without an Express app, which shows it drives no history. The file is gated by the `// requires-module: notes` header.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- Test 1, "seeds the note rows without an app, and pins no subject":
  - It runs `buildScenario('furnished')`.
  - It expects `noteModel.distinct('title')` to contain `'Welcome to the notes module'`.
  - It expects the returned subjects to equal `{}`.
- Test 2, "lists its notes in a stable order":
  - It builds the scenario, then calls `noteService.search({}, callerContextAs('admin', 'viewer'))`.
  - It expects the returned item ids to equal the stored `_id`s sorted ascending and then reversed, so descending by id.
  - It asserts that all stored notes share a single `createdAt` value. Because of that, the id alone decides the order.

## Relationships
- `scenarios/index.ts`: provides `buildScenario`, which is the code under test.
- `src/modules/notes/model.ts`: provides `noteModel`, which the tests use to read the seeded rows directly (`distinct`, `find().lean()`).
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `search` is checked for list ordering.
- `tests/support/callers.ts`: provides `callerContextAs`, which builds the caller context passed to `search`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the DB lifecycle.

## Notes
- The tests import through path aliases (`@tests/`, `@scenarios/`, `@modules/`).
- The ordering test depends on the seed giving every note the same creation date. If the seed gave notes different dates, the expected id-based order would no longer apply.
