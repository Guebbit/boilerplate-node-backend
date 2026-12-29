---
source: src/modules/account/routes.ts
source_sha256: 3ae60b2766f70f3c2ebae07770975a817cf5af7776ab8b80682f702a0bd8be63
context_sha256: 11ec0b0171d13485b9f8560315753d71bfcdf55efdc95aaec0df731ec0df84ff
generated_at: 2026-12-29T06:21:18.954783+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/routes.ts

## Purpose
Express router for the account module. It wires auth endpoints (login, signup, refresh, logout), password reset, email verification, 2FA, OAuth links, account export/deletion and sessions to their controllers. Each route gets its own stack of authorization, rate-limit, challenge and idempotency middleware. The router is mounted from `./module.ts`. Another module (`audit-logs`) may also mount under the same `/account` prefix.

## Key elements
- `router`: the exported `Router()`. It applies `getAuth` and then `noStore` to every route, so `request.authContext` is populated and responses are never cacheable.
- `callerHasTwoFactor(request)`: true when `request.authContext?.twoFactorArmed === true`.
- `OTP_PROOF`: `{ methods: ['otp'] }`. An armed account must have proved an OTP in the re-authentication that earned its fresh session.
- Profile routes:
  - `GET /` reads the profile.
  - `PUT /` replaces it and `PATCH /` merges into it. Both run `uploadLimiter`, `isAuthOrOwnerToken`, `requirePermission('write','Account')` and then `upload.image()`.
  - These routes have no fresh-auth gate.
- Email change:
  - `POST /email-change` requires `isAuth`, a sensitive fresh session (plus an `otp` proof if 2FA is armed), and `signedInCredentialLimiters`.
  - `DELETE /email-change` cancels a pending change. `POST /email-change/resend` re-mails the pending address. Both need `write:Account` and no fresh auth.
- `DELETE /`: schedules account erasure. It needs `critical` fresh auth, plus an OTP proof when 2FA is armed.
- Public routes:
  - `POST /restore` uses `credentialLimiters`.
  - `POST /login` uses `credentialLimiters` and `loginChallengeGate`.
  - `POST /signup` uses `signupLimiters`, `mailRecipientLimiter`, `humanChallengeGate` and `idempotencyKey`. It is JSON only, with no upload middleware.
  - `POST /password/reset` uses `resetRequestLimiters`, `mailRecipientLimiter` and `humanChallengeGate`.
  - `POST /password/reset/confirm` uses `credentialLimiters`.
  - `POST /password/check` uses `passwordCheckLimiters`.
- Password and re-auth routes:
  - `POST /password` changes the password. It needs `isAuth`, a sensitive fresh session when 2FA is armed, and `signedInCredentialLimiters`.
  - `GET /reauth` (`isAuth` only) lists the methods the account can step up with.
  - `POST /reauth` re-proves a password or mailed code and refreshes `auth_time`.
- Controller imports for the 2FA, session, logout, verification, export, restore, OAuth and refresh-token handlers. Their route definitions fall outside the part of the file visible here.

## Relationships
- **Middlewares:**
  - `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuth`, `isAuthOrOwnerToken`, `requireFreshAuth`, `requireFreshAuthWhen` and `requirePermission`.
  - `infrastructure/http/middlewares/cache` supplies `noStore`.
  - `infrastructure/http/middlewares/rate-limit` supplies `uploadLimiter`.
  - `infrastructure/http/middlewares/human-challenge` supplies `humanChallengeGate`.
  - `infrastructure/http/middlewares/idempotency` supplies `idempotencyKey`.
  - `infrastructure/http/middlewares/upload` supplies `upload.image()`.
  - `infrastructure/http/middlewares/origin` supplies `requireAllowedOrigin`. It is imported, but its use is not visible in the shown portion.
- **Local modules:** `./rate-limits` supplies the credential, signup, reset, password-check, MFA and account-code limiters plus `loginChallengeGate`. `./mail-budget` supplies `mailRecipientLimiter`.
- **Controllers** in `./controllers/*`, including `get-account`, `update-account`, `delete-account`, `delete-email-change`, `delete-session`, `delete-oauth-link`, `get-2fa`, `get-account-export` and `get-oauth-callback`. These hold the actual handler logic.

## Notes
- The module doc says a personal token holding `read:Account` or `write:Account` can reach only the own-profile, own-sessions-list, export-status and email-door routes. Every other route here is session-only.
- Destructive and session-eviction routes (`DELETE /`, `DELETE /sessions`, `DELETE /sessions/:sessionId`) and `POST /email-change` require a fresh session.
- Middleware order matters:
  - `isAuth` runs before `signedInCredentialLimiters`, so the budget is per account. The body names no account.
  - The upload runs after the permission check, so a token that cannot write stores no file.
- `noStore` is mounted router-wide, and `GET /account` is covered on purpose. `setCache` would replace the `Cache-Control` header that `noStore` sets, so it refuses to run on a response `noStore` has marked.
- `signupLimiters` and `resetRequestLimiters` are used instead of `credentialLimiters` because these routes succeed (201 or 200). `credentialLimiters` skips successful requests, so it would spend nothing on them.
- `humanChallengeGate` and `loginChallengeGate` are the third rung of the rate-limit ladder and are off by default. `loginChallengeGate` only engages once the identity or block budget is mostly spent.
- Reference doc: `docs/modules/account.md#the-story`.
