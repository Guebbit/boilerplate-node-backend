---
source: src/modules/account/tests/integration/password-hashing.test.ts
source_sha256: f25f369e3369ab3b94a98f055e220f4eb49370fc26719504edf5cbc05a44e265
context_sha256: baeb66c55d2c2851d90cef1e909bd084ac8059357c9b7b2b0c5dbd9676c1d122
generated_at: 2026-12-14T11:33:16.580571+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/password-hashing.test.ts

## Purpose
Integration tests covering how password hashing interacts with the account flows. It checks three behaviors: a login with an unknown email still performs one argon2id verification (a decoy), long passwords are compared in full rather than truncated, and the password policy accepts a long all-lowercase passphrase.

## Key elements
- `setupTestDb()` is called at module level to prepare the test database.
- **`login with an unknown address`**: spies on `accountUserService.verifyPassword`. It calls `accountService.login` with a nonexistent email and expects `success: false`. It also expects exactly one `verifyPassword` call, whose second argument matches the argon2id hash prefix `$argon2id$v=19$m=19456,t=2,p=1$`.
- **`a long password`**: creates a user whose password is `'L0ng-pass!'.repeat(8)` plus a distinguishing suffix. The exact password logs in successfully. A password that shares the same 72-byte prefix but has a different ending does not.
- **`the password shape`**: creates a user with `PLAIN_PASSWORD`. It changes the password to `PASSPHRASE_PASSWORD` through `accountService.passwordChangeWithCurrent`, then logs in with the new password. Both steps must succeed.

## Relationships
- `src/modules/account/services/index.ts`: provides `accountService`, whose `login` and `passwordChangeWithCurrent` methods are the code under test.
- `src/modules/users/friends/account.ts`: provides `accountUserService`. The test spies on its `verifyPassword` to check the decoy hash verification.
- `src/modules/users/tests/factories.ts`: provides `createUser`, `PLAIN_PASSWORD` and `PASSPHRASE_PASSWORD`.
- `tests/support/callers.ts`: provides `testCallerContext`, which is passed to `passwordChangeWithCurrent`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.

## Notes
- The unknown-address test uses `jest.spyOn` and never restores the spy within the file. It relies on the surrounding Jest config or test setup for any reset.
- The 72-byte prefix in the long-password test is deliberate. Its comment-free name suggests it guards against bcrypt-style 72-byte truncation, but the file itself only asserts that the full password is compared.
