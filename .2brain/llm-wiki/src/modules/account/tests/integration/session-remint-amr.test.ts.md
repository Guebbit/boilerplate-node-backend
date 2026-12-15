---
source: src/modules/account/tests/integration/session-remint-amr.test.ts
source_sha256: 9e953e91352504efc1413146105b6fa89b19e26954f03374a3f4f3799fbb8640
context_sha256: ca948a7967f779d0062d78f7f9373f19e6a868af5173e55ee556cf65b7c9401d
generated_at: 2026-12-14T11:36:30.947511+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-remint-amr.test.ts

## Purpose
Integration tests that pin down what each session-replacing path claims in the `amr` (authentication methods) of the refreshed `__Host-session` cookie. Confirming or disabling a second factor with a code adds `otp` to the proofs the caller held. A password change claims `['pwd']` alone. A login challenge that names no proof is refused. Nothing is defaulted.

## Key elements
- `sessionWith(userId, amr)`: mints a session straight from the token layer with `continueSession` and `createAccessToken`. It returns `{ bearer, cookie }`. This is a re-mint, so no guard applies.
- `amrOfCookie(response)`: reads the `__Host-session` Set-Cookie from a supertest response, decodes the JWT with `decodeJwt`, and returns its `amr`. It throws if no session cookie is set.
- `armedAccount()`: creates a verified user, runs TOTP setup and confirm over the API, and calls `forgetSessionEpoch`. It returns `{ user, secret }`.
- `describe('the proofs a re-minted session claims')` has three cases:
  - Confirming TOTP gives `['pwd', 'otp']`.
  - Disabling 2FA with a code (`POST /account/2fa/disable`) gives `['pwd', 'otp']`.
  - A password change (`POST /account/password`) returns 200 and gives `['pwd']`, even if the old session had `['pwd', 'otp']`.
- `describe('a login challenge that names no proof')`: plants an MFA challenge token, `'challenge-without-amr'`, through `plantToken`. `POST /account/login/2fa` with a correct code returns 401 and sets no session cookie.

## Relationships
- `src/modules/account/token-types.ts`: supplies `MFA_CHALLENGE_TOKEN_TYPE` for the planted challenge.
- `src/modules/account/tests/factories.ts`: supplies `plantToken`.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `tests/support/*`: supplies the helpers the tests use.
  - `http` provides `api()`.
  - `setup-test-db` provides `setupTestDb()`.
  - `totp` provides `codeFor`.
  - `session-epoch` provides `forgetSessionEpoch`.
  - `cookies` provides `setCookie`.
- `src/modules/account/session/jwt.ts`: supplies `continueSession` and `createAccessToken`, used to build the starting sessions.
- The file imports the `tests/support` helpers through the `@tests/...` aliases. `tests/support/api.ts` is a graph neighbor but is not imported directly.

## Notes
- `armedAccount` calls `forgetSessionEpoch(bearer)` after setup, so the starting session is not invalidated by the epoch bump (inferred from the helper's name).
- `codeFor(secret, 0)` is used to confirm and `codeFor(secret, 1)` for later codes. The second argument looks like a time-step offset, which would avoid reusing the confirm code. The file doesn't say so.
