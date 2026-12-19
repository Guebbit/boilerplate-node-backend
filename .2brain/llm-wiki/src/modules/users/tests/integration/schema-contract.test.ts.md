---
source: src/modules/users/tests/integration/schema-contract.test.ts
source_sha256: a862341607288435d81dd161af6c493c1c0c40cc0248cf22df1786b96a30f5a7
context_sha256: 25003176a4a5c3aa9c5a23131aa5e92c2acd6a6ce8f584f6f50d4627630c52ac
generated_at: 2026-12-19T06:25:15.594152+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/schema-contract.test.ts

## Purpose
Integration tests that pin the user Mongoose schema's declarations: credential hiding (`select: false`), password hashing, JSON serialisation shape, and the database-level unique index on `email`. They run against a real Mongo instance because these are Mongoose behaviours, and a mocked model would only assert the mock's own idea of them.

## Key elements
- `setupTestDb()` is called at module level to set up the test database.
- **hides the password from an ordinary read**: `userRepository.findById` returns a document whose `password` is not set (asserted with `toBeUndefined`).
- **exposes credentials only through the explicit selector**: `findByIdWithCredentials` returns `password` as a string.
- **hashes the password**: the stored password is not `PLAIN_PASSWORD` and matches `/^\$argon2id\$/`.
- **serialises to id, never _id, __v or password**: `toJSON()` yields `id` equal to `String(_id)` and omits `_id`, `__v` and `password`.
- **enforces email uniqueness at the database level**: creating a second user with the same email rejects with an `e11000` / "duplicate key" error.

## Relationships
- `src/modules/users/repository.ts`: provides `userRepository`, with `findById` and `findByIdWithCredentials`. These are the read paths the credential-hiding tests exercise.
- `src/modules/users/tests/factories.ts`: provides `createUser` (each test passes a distinct email) and `PLAIN_PASSWORD`, used for the hashing comparison.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported as `@tests/setup-test-db`, which gives the suite its real Mongo connection.

## Notes
- The uniqueness test guards against a race in the application-level signup check. That check is a `findOne` followed by a 409, which is not atomic, so only the `unique` index can reject the second of two concurrent inserts. The test fails fast if a schema edit drops `unique`. The comment says a separate auth-races integration test drives the race itself.
- Each test uses a distinct email address, which keeps the tests independent of each other.
- The file covers schema declarations only. Transforms are tested elsewhere.
