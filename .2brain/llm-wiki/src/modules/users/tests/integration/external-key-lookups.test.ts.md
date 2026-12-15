---
source: src/modules/users/tests/integration/external-key-lookups.test.ts
source_sha256: f6363358944446f7b7de6ff50c72393ceef6299ef3e14640e7d741fdfcc77b8a
context_sha256: 34b280af39efe2638d8bbe4a0f41f0ec1a3207efc7e1d42406f0120e5d12bfe1
generated_at: 2026-12-14T12:27:20.751984+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/external-key-lookups.test.ts

## Purpose
Integration tests confirming that user lookups keyed by an outsider-supplied value (an email, a federated identity subject) reject a MongoDB-style query operator (`{"$ne": null}`) passed where a string belongs. Instead of matching every user, the lookup throws a "Cast to string failed" error. Zod normally keeps such input out of the service in production. These tests check that the lookups hold even if it didn't.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `operatorAsString()`: parses `'{"$ne": null}'` with `JSON.parse` and casts it `as string`. This is the deliberate type lie that simulates an injected operator.
- `CAST_FAILURE`: the regex `/Cast to string failed/u`, which every refusal case asserts against.
- `beforeEach`: creates a user (`real@example.com` / `real`) and links a Google OAuth account (`providerId: 'sub-1'`) to it through `userRepository.linkOAuthAccount`.
- Test cases in `describe('external-key lookups')`:
  - **Baseline:** an unsanitized `userRepository.findOne({ email: <operator> })` does match a user (`not.toBeNull`). This shows what the sanitization prevents.
  - **`findForLogin`:** rejects the operator. It still finds the real email.
  - **`findByEmail`** (reset/delete lookup): rejects the operator.
  - **`emailTaken`** (signup): rejects the operator. It returns `true` for the real email.
  - **`emailOrPendingEmailTaken`** (email change): rejects the operator. It returns `true` for the real email, using a placeholder 24-character id of zeros.
  - **`findByOAuthIdentity('google', …)`:** rejects an operator as the subject. It still finds `sub-1`.
  - **Banned account:** `findForLogin` returns `null` for a user created with `active: false`. `userRepository.count` still finds that user (count of 1).

## Relationships
- `src/modules/users/friends/account.ts`: provides `accountUserService`, the system under test. All the lookup methods above come from it.
- `src/modules/users/repository.ts`: provides `userRepository`. The tests use it for `findOne`, `linkOAuthAccount` and `count`.
- `src/modules/users/tests/factories.ts`: provides `createUser`, which seeds the real and banned users.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported via the `@tests/setup-test-db` alias.

## Notes
- The first test asserts the *unsafe* behavior of the raw repository on purpose. It documents why the service-level protection matters, and it isn't a bug.
- The banned-account test reads the repository count directly to show the account exists. It then shows that the login lookup's refusal comes from the trusted operator for active accounts. It doesn't come from the account being missing.
