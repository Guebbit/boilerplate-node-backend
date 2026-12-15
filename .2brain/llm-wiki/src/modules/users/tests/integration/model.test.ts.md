---
source: src/modules/users/tests/integration/model.test.ts
source_sha256: 61855144444e560bee33e7ed0bb2ddff527a3fe91cbedef1727f5aab7409ea86
context_sha256: 134921a80baaafe8fc2d49767532dfb2687ffdb25e31279730c857aaf2255392
generated_at: 2026-12-14T12:28:10.366448+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/model.test.ts

## Purpose
Integration tests (run against a real test DB) that guarantee user credentials never reach a response body, and that email handling is case-insensitive. Credential protection is tested as two independent guards: Mongoose `select: false` on the password (so it isn't loaded), and `applyUserTransform`'s allowlist (so it's stripped at serialization, including for `.lean()` results that bypass `toJSON`).

## Key elements
- `setupTestDb()`: called at module level to set up the database lifecycle for the tests.
- `expectNoCredentials(payload)`: serializes the payload and asserts it contains neither `password` nor `$argon2`.
- `withCredentials()`: thin wrapper over `createUser()` that creates a user with a password.
- `describe('email is case-insensitive')`:
  - Mixed-case emails are stored lowercased.
  - `accountUserService.findForLogin` matches a differently-cased login.
  - The unique index rejects a second account that differs only by case.
- `describe('user credential exposure')`:
  - **`select: false`**:
    - `findById`, `findOne` and lean `findAll` don't return the password.
    - `findByIdWithCredentials` does return it, as a string.
  - **`applyUserTransform`**:
    - It strips credentials even from a document loaded with them.
    - It replaces `_id` and `__v` with `id`.
    - `toJSON()` emits exactly the OpenAPI `User` keys, via `it.each` over unverified and verified. The keys are `active`, `createdAt`, `email`, `id`, `locale`, `updatedAt` and `username`, plus `verifiedAt` when verified.
    - `active` is independent of `deletedAt`, and defaults to `true` when omitted.
    - `deletedAt` is exposed as an ISO string on soft-deleted accounts, and credentials are still never emitted.
    - `userService.search` (lean list) returns 24-hex `id`s with no credentials.
    - `userService.getById` returns a document whose `toJSON()` is normalized (`id`, `email`).

## Relationships
- `../../repository` (`userRepository`): exercises `findById`, `findOne`, `findAll` and `findByIdWithCredentials`.
- `@modules/users/services` (`userService`): exercises `search` and `getById`.
- `../../friends/account` (`accountUserService`): exercises `findForLogin`.
- `@modules/users/tests/factories` (`createUser`): seeds users with field overrides.
- `@tests/setup-test-db`: provides the DB setup/teardown.
- `@tests/stub` (`asStub`): casts search items to `{ id: string }`.

## Notes
- There is no `role` key in the serialized user. Role is a membership fact owned by `@modules/access`, and `presentUser` takes it as a parameter.
- `locale` is intentionally public. `deletedAt` is intentionally exposed so staff lists can tell deleted accounts from live ones.
- `withCredentials()` relies on the factory's default user. The `findOne` test queries `user@example.com`, which assumes that is the factory's default email.
