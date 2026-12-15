---
source: tests/integration/persistence/conditional-status.test.ts
source_sha256: 70cf9372a4f86033cf3327f2d52633dac1d37bda8e4e3aa1aa19c08df9460638
context_sha256: 76d9bb92f3a5b951da9137f80215c8d6c6e098591d8613ee4dc26e786392678d
generated_at: 2026-12-14T13:13:45.446108+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/conditional-status.test.ts

## Purpose
Integration test for `updateStatusIfIn`, run against a real MongoDB instance. It checks the atomic, filtered conditional-write behavior when two writes race. A mock can't show that behavior.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `ProbeDocument`: a minimal interface with `status`, `scope`, and an optional `stampedAt` date.
- `probeModel`: a throwaway Mongoose model (`ConditionalStatusProbe`). It lets the helper be tested without any real domain module.
- Test cases in `describe('updateStatusIfIn')`:
  - **Racing writes:** two concurrent `pending → paid` calls on the same document. Exactly one returns a truthy result, and the stored status is `paid`.
  - **Stamps and return value:** passing `{ set: { stampedAt } }` with allowed statuses `['pending', 'held']` writes the stamp in the same statement. The call returns the updated document, with `status` `paid` and the given `stampedAt`.
  - **No match:** the call resolves to a null result when the current status isn't in the allowed list. It also does so when the extra filter (`scope: 'b'`) doesn't match.

## Relationships
- Imports `updateStatusIfIn` from `src/infrastructure/persistence/conditional-status.ts` (via the `@infrastructure` alias). That function is the code under test.
- Imports `setupTestDb` from `tests/support/setup-test-db.ts` (via the `@tests` alias). It provides the database lifecycle for these tests.

## Notes
- The call shape visible here is `updateStatusIfIn(model, filter, allowedStatuses, newStatus, { set }?)`. When nothing matches, the tests expect a null result. Otherwise it returns the updated document.
- The `scope` field exists only to show that the caller's filter narrows the match as well as the status check.
