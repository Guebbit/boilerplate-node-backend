---
source: tests/integration/scenarios/furnished.test.ts
source_sha256: e8f621b70a60c7793dd308d135478735b1122b7d50f9ad4ade6acea344e967ab
context_sha256: 1ae6bbc421a54cdf6afc4fc93deaeb9a69944b881ba3648db153f76aac16b7b3
generated_at: 2026-12-25T00:49:13.705076+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/furnished.test.ts

## Purpose
Integration test for the `furnished` scenario, the fallback default on a tree with no `shop`, whose seeded rows are what a core demo opens on (here, the `note` module's rows). It checks that the scenario seeds data only and drives no history, by building it without any Express app.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- Test 1, "seeds the note rows without an app, and pins no subject":
  - Calls `buildScenario('furnished')`.
  - Expects `noteModel.distinct('title')` to contain `'Welcome to the notes module'`.
  - Expects the returned subjects to equal `{}`.
- Test 2, "lists its notes in a stable order":
  - Builds the scenario, then calls `noteService.search({}, callerContextAs('admin', 'viewer'))`.
  - Expects the returned item ids to equal the stored `_id`s, sorted ascending and then reversed (descending).
  - Expects all stored notes to share one `createdAt` timestamp, so the id decides the order.

## Relationships
- `scenarios/index.ts`: provides `buildScenario`, imported through the `@scenarios` alias.
- `src/modules/notes/model.ts`: provides `noteModel`, which the test reads directly to check the seeded rows.
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `search` is checked for ordering.
- `tests/support/callers.ts`: provides `callerContextAs`, which builds the caller context passed to `search`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the DB for the suite.

## Notes
- The `// requires-module: notes` header marks the test as applicable only when the `notes` module is present.
- Ordering is determined by id alone, because every seeded note has the same creation date. If the seed data gains varied dates, the second test's assumption breaks.
