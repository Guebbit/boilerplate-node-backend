---
source: src/modules/account/tests/integration/session-mint-guard.test.ts
source_sha256: a4e76a8f3f36052a4492068ab56d0f3cd1afa88898c06cf850b95a61ac056a7e
context_sha256: f24679d8d4ac9b04b62eb1f384ba3c661738fdf140b87f3afbe15dba0fa82b5e
generated_at: 2026-12-25T00:10:31.752297+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-mint-guard.test.ts

## Purpose
Integration tests for the guard on the session mint. The mint that creates a first session refuses an account with a second factor armed unless the proof includes one. It also refuses a proof from an epoch the account has since passed. The guard is a backstop, so a future login path that forgets the check fails loudly instead of issuing an unguarded session.

## Key elements
- `armedUser()`: creates a user with `twoFactorEnabledAt` set and a TOTP entry in `twoFactorMethods`.
- `sessionsOf(id)`: counts the account's refresh-session rows via `sessionRowsOf`.
- `CASES`: a table of proof (`amr`), armed or not, and mint kind (`start` or `continue`), plus the expected outcome.
  - Armed with `['pwd']`, `['google']` or `['pwd','email']` on `startSession`: refused.
  - Armed with `['pwd','otp']` on `startSession`: minted.
  - Unarmed with `['pwd']` on `startSession`: minted.
  - Armed with `['pwd']` on `continueSession`: minted.
- Test "the mint guard, over proofs x armed x mint kind" (`it.each(CASES)`):
  - A refusal must be a `SecondFactorRequiredError`. Any other error counts as `'other'` and fails the test.
  - A refusal stores 0 session rows. A mint stores exactly 1.
- Describe "the proof time":
  - `startSession` and `continueSession` both throw `StaleProofError` after the account's epoch is bumped, and store nothing.
  - `auth_time` in the token equals `Math.floor(provedAt / 1000)`, where `provedAt` is the optional fifth argument to `startSession`, in milliseconds.
  - `session_epoch` in the token equals the epoch passed to `startSession`. The epoch comes from the `Date` that the epoch bump returns.

## Relationships
- `src/modules/account/session/jwt.ts`: provides `startSession` and `continueSession`, the mints under test. The tests call them as `(userId, amr, epoch, undefined?, provedAt?)`.
- `src/modules/account/session/mint-guard.ts`: provides `SecondFactorRequiredError` and `StaleProofError`, which the tests assert on.
- `src/modules/users/friends/account.ts`: provides `accountUserService`, whose `bumpSessionEpoch` moves the account past an old epoch.
- `src/modules/users/tests/factories.ts`: `createUser` builds the users.
- `src/modules/account/tests/factories.ts`: `sessionRowsOf` reads the stored session rows.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module load to set up the test database.

## Notes
- Tokens are decoded with `jose`'s `decodeJwt`, which does not verify the signature. The tests only read back claims the app signed itself.
- Re-minting with `continueSession` is expected to succeed on a password-only proof for an armed account. Only a first session (`startSession`) requires the second factor.
- Stale-proof tests pass epoch `0` after bumping the account's epoch. The `session_epoch` test passes the bumped epoch and expects it echoed in the token.
