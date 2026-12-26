---
source: src/modules/account/tests/integration/session-remint-amr.test.ts
source_sha256: adab642088354c8c7f3163faa71f0e8aa6dc54d7944ab9722da4ed7000125633
context_sha256: ca948a7967f779d0062d78f7f9373f19e6a868af5173e55ee556cf65b7c9401d
generated_at: 2026-12-25T00:11:06.926587+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-remint-amr.test.ts

## Purpose
Integration tests asserting that every account path that replaces a live session sets the correct `amr` (authentication methods reference) claim on the refreshed `__Host-session` cookie. Confirming or disabling a second factor with a code adds `otp`. A password change claims `['pwd']` alone. A login challenge that names no proof is refused. Nothing is defaulted.

## Key elements
- `sessionWith(userId, amr)`: mints a session straight from the token layer. It calls `continueSession(userId, amr, 0)` and then `createAccessToken`. It returns a `bearer` header value and a `__Host-session` cookie string. This is a re-mint, so no second factor is asked, but the epoch is still checked.
- `amrOfCookie(response)`: reads the `__Host-session` cookie from a response and decodes its JWT with `jose`'s `decodeJwt`. It returns the `amr` claim. It throws if the response sets no session cookie.
- `armedAccount()`: creates a verified user, runs TOTP setup and confirm using a `pwd` session, and calls `forgetSessionEpoch(bearer)`. It returns `{ user, secret }`.
- `describe('the proofs a re-minted session claims')`:
  - `POST /account/2fa/methods/totp/confirm` yields `['pwd', 'otp']`.
  - `POST /account/2fa/disable` with a code yields `['pwd', 'otp']`.
  - `POST /account/password` returns 200 and yields `['pwd']`, even when the old session had `['pwd', 'otp']`.
- `describe('a login challenge that names no proof')`: plants an `MFA_CHALLENGE_TOKEN_TYPE` token (`challenge-without-amr`). `POST /account/login/2fa` with a correct code returns 401 and sets no session cookie.

## Relationships
- `src/modules/account/session/jwt.ts`: supplies `continueSession` and `createAccessToken`, used to build test sessions.
- `src/modules/account/token-types.ts`: supplies `MFA_CHALLENGE_TOKEN_TYPE` for the planted challenge.
- `src/modules/account/tests/factories.ts`: supplies `plantToken`.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `tests/support/*` helpers:
  - `http` (`api()`)
  - `setup-test-db` (`setupTestDb()`, called at module level)
  - `totp` (`codeFor`)
  - `session-epoch` (`forgetSessionEpoch`)
  - `cookies` (`setCookie`)

## Notes
- `codeFor(secret, 0)` is used for the confirm step and `codeFor(secret, 1)` for later steps. The second argument is not defined in this file. It appears to select a different code window so the same code is not reused.
- `amrOfCookie` returns the claim synchronously, but the first test passes its result straight to `expect(...)`.
- The `['pwd']` password-change case holds "whatever the old session proved", so it does not inherit `otp`.
