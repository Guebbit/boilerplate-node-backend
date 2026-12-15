---
source: src/modules/users/tests/integration/schema-contract.test.ts
generated_at: 2026-12-14T12:29:12.852086+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/schema-contract.test.ts

## Purpose
Integration test suite pinning the user Mongoose schema's declarations: defaults, `required`, `select: false` on credentials, serialisation shape, and the unique email index. It runs against a real Mongo database because these are Mongoose's own behaviours, and a mocked model would only assert the mock's opinion.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `describe('user schema')` with five cases:
  - **Hides password on ordinary read**: `userRepository.findById` returns a document whose `password` is not populated (asserted with `toBeUndefined()`; `select: false`).
  - **Explicit credentials selector**: `findByIdWithCredentials` returns `password` as a string.
  - **Password hashing**: the stored password differs from `PLAIN_PASSWORD` and matches `/^\$argon2id\$/`.
  - **Serialisation**: `toJSON()` exposes `id` (equal to `String(_id)`) and omits `_id`, `__v` and `password`.
  - **Email uniqueness**: creating a second user with the same email rejects with an error matching `/e11000|duplicate key/i`.

## Relationships
- `src/modules/users/repository.ts`: supplies `userRepository`, using `findById` and `findByIdWithCredentials`.
- `src/modules/users/tests/factories.ts`: supplies `createUser` for seeding users and `PLAIN_PASSWORD` as the known plaintext for the hash assertion.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, imported through the `@tests/setup-test-db` alias, which gives the suite its real Mongo connection.

## Notes
- The uniqueness test guards the database-level constraint that concurrent signups depend on. The application-level check in `authService.signup` (`findOne` → 409) isn't atomic, so only the unique index can reject the second concurrent insert. This test fails fast if a schema change drops `unique`. A comment says a separate test, `account/tests/integration/auth-races.test.ts`, drives the race itself; it is not imported here.
- Each test uses a distinct email address.
- The file imports the repository by relative path and the factories by the `@modules` alias.
