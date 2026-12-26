---
source: src/modules/account/tests/integration/password-hashing.test.ts
source_sha256: 1efe1ecae37818b71f5d0ad476fbb34426d3ad3c0261de79f90aae9c5706802a
context_sha256: baeb66c55d2c2851d90cef1e909bd084ac8059357c9b7b2b0c5dbd9676c1d122
generated_at: 2026-12-25T00:08:19.145833+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/password-hashing.test.ts

## Purpose
Integration tests covering how password hashing interacts with the account flows. It checks three behaviors: a login with an unknown email still verifies against a decoy argon2id hash, long passwords are compared in full rather than truncated, and the password policy accepts a long all-lowercase passphrase.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- **`login with an unknown address`**: spies on `accountUserService.verifyPassword` and calls `accountService.login` with a nonexistent email. It expects `success` to be false and `verifyPassword` to be called exactly once. The second argument of that call (the hash) must match `$argon2id$v=19$m=19456,t=2,p=1$`. So a miss costs about the same as a wrong password.
- **`a long password`**: creates a user whose password is a 72-byte prefix (`'L0ng-pass!'` repeated 8 times) plus `-the-real-ending`. Logging in with the real password succeeds. Logging in with the same prefix and a different ending fails, which shows there is no 72-byte truncation.
- **`the password shape`**: creates a user with `PLAIN_PASSWORD`. It calls `accountService.passwordChangeWithCurrent` to change to `PASSPHRASE_PASSWORD`, using `sessionCallerContext`. It then logs in with the new password. Both steps must succeed ("length is the whole policy").

## Relationships
- `src/modules/account/services/index.ts`: provides `accountService`, the system under test (`login`, `passwordChangeWithCurrent`).
- `src/modules/users/friends/account.ts`: provides `accountUserService`, whose `verifyPassword` is spied on to inspect the hash used for the decoy.
- `src/modules/users/tests/factories.ts`: provides `createUser` plus the `PLAIN_PASSWORD` and `PASSPHRASE_PASSWORD` constants.
- `tests/support/callers.ts`: provides `sessionCallerContext`, passed to the password change.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the DB for the suite.

## Notes
- The decoy test pins the argon2id parameters (`m=19456,t=2,p=1`). Changing the hashing config will break it.
- The spy is created with `jest.spyOn` and is never restored in this file. Any cleanup would have to come from the Jest config or `setupTestDb`.
- The test does not exercise the real-user path for the `verifyPassword` call count. It only checks the unknown-address case.
