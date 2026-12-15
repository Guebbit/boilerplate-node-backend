---
source: tests/support/session-epoch.ts
source_sha256: a8e182fc686f7e1ba82a2300e7439dabbaec38df57a23bf86f20e32d1d690d81
context_sha256: e0fbf450a1e0789e66dfe626943eef632ddd67a0e9b816fd3525832e2b1292b7
generated_at: 2026-12-14T13:30:52.159507+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/session-epoch.ts

## Purpose
Test helper for suites that exercise two-factor (2FA) factors rather than session handling. A 2FA factor change moves `tokensValidAfter` and ends every session row, which invalidates the access token the test logged in with. A real client would swap that token through its re-minted refresh cookie. This helper undoes the invalidation so the original login bearer keeps working.

## Key elements
- `forgetSessionEpoch(bearer)` is the only export. It takes the login bearer, with or without a `Bearer ` prefix, and returns a `Promise<unknown>`. It does three things:
  1. Decodes the JWT with `decodeJwt` to get `sub` (user id) and `sid` (session family id).
  2. Unsets `tokensValidAfter` on every user, using `userRepository.updateMany({}, ...)`.
  3. Checks `sessionRepository.familyActivity(id, sid, 'jwt', now)`. If the family has no activity, it inserts a new `jwt`-mode session row for that user and family. The row has a random `tokenHash`, `startedAt` of now, and `expiresAt` one `HOUR_MS` later.

## Relationships
- `src/modules/users/tests/factories.ts` supplies `userRepository`, which is used for the bulk `$unset`.
- `src/modules/account/repository.ts` supplies `sessionRepository`, which provides `familyActivity` and `insert`.
- `src/domain-primitives/time.ts` supplies `HOUR_MS` for the restored session's lifetime.
- The account integration tests are consumers: `two-factor.test.ts`, `two-factor-trail.test.ts`, `two-factor-concurrency.test.ts`, `step-up-otp.test.ts`, `session-remint-amr.test.ts` and `link-crash-window.test.ts`. So are `src/modules/api-keys/tests/integration/revoked-by-authenticator-removal.test.ts` and `tests/integration/staff-second-factor.test.ts`. They call it after a factor change to keep their login bearer.
- `src/modules/users/repository.ts` is a listed neighbor, but this file does not import it directly.

## Notes
- The reset is global. `updateMany({}, ...)` clears `tokensValidAfter` for all users, not only the bearer's user.
- Do not use it in tests that check epoch behavior. Those tests need the invalidation to happen. The module doc says the epoch itself is tested in a separate `session-epoch.test.ts` under the account module's integration tests.
- Session restoration is conditional. A session row is inserted only when `familyActivity` finds none, so it does not create duplicates.
