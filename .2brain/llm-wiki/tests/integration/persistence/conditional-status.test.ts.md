---
source: tests/integration/persistence/conditional-status.test.ts
source_sha256: 70cf9372a4f86033cf3327f2d52633dac1d37bda8e4e3aa1aa19c08df9460638
context_sha256: 76d9bb92f3a5b951da9137f80215c8d6c6e098591d8613ee4dc26e786392678d
generated_at: 2026-12-14T08:40:08.604706+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/conditional-status.test.ts

## Purpose
Integration test for `updateStatusIfIn` that runs against a real database. It checks what mongod does when two filtered writes race, which a mock cannot show. It covers the atomic compare-and-set behaviour of conditional status transitions.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `ProbeDocument`: minimal interface with `status`, `scope` and an optional `stampedAt` date.
- `probeModel`: a throwaway Mongoose model (`ConditionalStatusProbe`) built from an inline schema. It lets the helper be tested without a real domain module.
- Test cases in `describe('updateStatusIfIn')`:
  - **Race:** two concurrent calls move a `pending` doc to `paid`, and exactly one returns a truthy result. The stored status ends up `paid`.
  - **Stamps:** with `['pending', 'held']` as allowed statuses and `set: { stampedAt }`, the status and the stamp are written together. The returned doc shows the new state.
  - **No match:** the call resolves to a null result (`toBeNull()`) when the current status isn't in the allowed list (`shipped` vs `['pending']`). It also resolves to a null result when the extra filter excludes the doc (`scope: 'b'`).

## Relationships
- `src/infrastructure/persistence/conditional-status.ts`: the code under test. It is imported as `updateStatusIfIn` via the `@infrastructure` alias. The test calls it as `(model, filter, allowedStatuses, newStatus, { set }?)`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported through the `@tests/setup-test-db` alias. It handles the database lifecycle for the suite.

## Notes
- The tests rely on a real mongod. A mock would not show the single-winner property.
- Each test creates its own document, so the tests don't share rows.
