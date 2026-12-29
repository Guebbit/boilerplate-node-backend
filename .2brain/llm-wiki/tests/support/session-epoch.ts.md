---
source: tests/support/session-epoch.ts
source_sha256: 6ee7ae1166943d9c1b49dd7a98a6fb47b132f55e7793fcb4f136477e8d23b445
context_sha256: 36b427ba2cd147b2c063822be2e9e81034746a739eab1b21ae9ec9f34ea52c0e
generated_at: 2026-12-29T06:45:18.944994+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/session-epoch.ts

## Purpose
Test helper for suites that exercise 2FA factor changes. A factor change moves the account's `tokensValidAfter` and ends every session row, which invalidates the access token the test logged in with. A real client would swap it via its re-minted refresh cookie. Tests focused on the factors, not on that swap, call `forgetSessionEpoch` after the change so the original login bearer works again.

## Key elements
- `forgetSessionEpoch(bearer: string): Promise<unknown>` is the only export. It takes a login bearer, with or without a `Bearer ` prefix (case-insensitive), and decodes it with `decodeJwt` to read `sub`, `sid` and `session_epoch`. It then runs these steps in order:
  1. Sets the bearer user's `tokensValidAfter` to `new Date(session_epoch)` if `session_epoch` is a number greater than 0. Otherwise it unsets `tokensValidAfter`.
  2. Unsets `tokensValidAfter` for every other user.
  3. Calls `sessionRepository.familyActivity(userId, sid, 'jwt', now)`. If no activity is found, it inserts a new `jwt`-mode session row for that user and family, with a random `tokenHash` and an expiry one hour out (`HOUR_MS`).

## Relationships
- Uses `userRepository` from `src/modules/users/tests/factories.ts` for the `updateMany` calls.
- Uses `sessionRepository` from `src/modules/account/repository.ts` for `familyActivity` and `insert`.
- Uses `HOUR_MS` from `src/domain-primitives/time.ts` for the restored session's lifetime.
- Used by the account integration tests (`two-factor`, `two-factor-concurrency`, `two-factor-trail`, `step-up-otp`, `session-remint-amr`, `link-crash-window`, `authenticator-removed-outbox`) and by `tests/integration/staff-second-factor.test.ts`.
- The session epoch behavior itself is tested separately in `src/modules/account/tests/integration/session-epoch.test.ts`.

## Notes
- Step 2 resets `tokensValidAfter` for all other accounts, not just the bearer's. Only use it in suites where that is acceptable.
- The helper restores state directly through repositories. It does not go through the refresh-cookie flow.
- It reads the bearer without verifying it, since `decodeJwt` only decodes.
