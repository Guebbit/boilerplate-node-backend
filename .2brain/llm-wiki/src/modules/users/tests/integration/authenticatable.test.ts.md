---
source: src/modules/users/tests/integration/authenticatable.test.ts
source_sha256: ba0e31fa4a95239cdd3a34031b87b3cb77a3b45a390034f3f59f5a5adc9a0522
context_sha256: 196a7ebfe17846e80d3dc4cb7c5318f7228319e23e3094d6e86c33eb6965ca9b
generated_at: 2026-12-14T12:26:33.134178+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/authenticatable.test.ts

## Purpose
Integration tests, run against a real database, for the "authenticatable" rule on user accounts. They check that the Mongo filter (`AUTHENTICATABLE_FILTER`) and the in-memory predicate (`isAuthenticatable`) give the same answer for every combination of banned and soft-deleted. A path that queries the database and a path that checks an already-loaded account must never disagree. The file also covers `linkOAuthAccount` on the user repository.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `STATES`: a table of four account states with the expected result for each:
  - enabled and live: authenticatable.
  - banned (`active: false`): not authenticatable.
  - soft-deleted (`deletedAt` set): not authenticatable.
  - banned and soft-deleted: not authenticatable.
- `describe('AUTHENTICATABLE_FILTER and isAuthenticatable')`:
  - An `it.each` over `STATES` creates a user with a unique email and username derived from the state name. It asserts that `isAuthenticatable(user)` matches the expectation. It also asserts that `userRepository.count({ _id, ...AUTHENTICATABLE_FILTER })` returns 1 exactly when the account is authenticatable.
  - A separate test sets `deletedAt: null` explicitly with `updateMany` and expects the filter to still match. So an explicit null counts the same as a missing field.
- `googleEntry(providerId)`: helper that builds a Google provider link entry with `connectedAt: new Date()`.
- `describe('linkOAuthAccount')`: links two Google entries (`'a'`, then `'b'`) to one user. It expects the return values `[true, false]`. It then reads the user with `findByIdWithCredentials` and expects `oauthAccounts` to have length 1. So there is one entry per provider, and the second call doesn't overwrite or append.

## Relationships
- `../../authenticatable`: supplies `AUTHENTICATABLE_FILTER` and `isAuthenticatable`, the two implementations under test.
- `@modules/users/tests/factories`: supplies `createUser`, used to build users with flag overrides, and `userRepository`, used for `count`, `updateMany`, `linkOAuthAccount` and `findByIdWithCredentials`. The repository is defined in `src/modules/users/repository.ts`, and the tests reach it through the factories module rather than importing it directly.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`, which gives the tests a real database.

## Notes
- The two `STATES` entries with `deletedAt: new Date()` evaluate the date once, when the module loads.
- Each parameterized case needs a distinct email and username, which the test derives from the state name.
