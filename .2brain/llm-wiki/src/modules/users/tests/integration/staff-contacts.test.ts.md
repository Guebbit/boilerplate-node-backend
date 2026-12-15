---
source: src/modules/users/tests/integration/staff-contacts.test.ts
source_sha256: 530d213130844eccc22b01fe9005a63e5a10ad87afbbb0c909f6c6d0c7f6d684
context_sha256: 345d9ebc46d5794c4ae7d487ffcaa40928524a332663e4c2ec518038df0b8967
generated_at: 2026-12-14T12:30:03.472243+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/staff-contacts.test.ts

## Purpose
Integration tests for `userService.staffContacts`. Given a list of member IDs a staff notice is for, the service returns only those who can actually act on it. A staff role is withheld without an armed authenticator, and a banned or deleted account signs nobody in, so neither is told.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `describe('staffContacts')` with three cases:
  - **Armed, live account**: returns `{ id, email, locale }` for a user with `authenticatorEnabledAt` set. The test uses locale `'it'`.
  - **Exclusions**: given four users (armed, unarmed, banned with `active: false`, deleted with `deletedAt` set), only the armed one is returned. The test checks the returned IDs.
  - **Empty input**: `staffContacts([])` resolves to `[]`. The test title says it asks nothing of the database, but the test only checks the result.

## Relationships
- `src/modules/users/services/index.ts`: exports `userService`, the unit under test.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, which creates users with the email, username, locale, `authenticatorEnabledAt`, `active` and `deletedAt` overrides used here.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, imported through the `@tests/setup-test-db` alias.

## Notes
- The banned and deleted users in the exclusion test also have an authenticator enabled. Their exclusion is therefore attributable to `active: false` and `deletedAt`, not to the missing authenticator.
- The tests hit a real database. There are no mocks.
