---
source: src/modules/account/routes.ts
source_sha256: 5cff09042190715e576454336a7fc207b6823257a7310c0577d498e51fc45f3c
context_sha256: 11ec0b0171d13485b9f8560315753d71bfcdf55efdc95aaec0df731ec0df84ff
generated_at: 2026-12-24T23:57:57.085395+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/routes.ts

## Purpose
Express router for the account module. It wires HTTP endpoints for auth (login, signup, refresh, logout), password reset and change, email verification and change, re-authentication, two-factor, sessions, OAuth links, and account export, deletion and restore. It attaches the rate-limit, authorization, upload, idempotency and human-challenge middleware to each controller. The mount point is `./module.ts`. Another module (`audit-logs`) may also mount under the same `/account` prefix.

## Key elements
- `router`: the exported `Router()`. It applies `getAuth` and then `noStore` to every route.
- `callerHasTwoFactor(request)`: returns true when `request.authContext?.twoFactorArmed === true`.
- `OTP_PROOF`: `{ methods: ['otp'] }`. It is the extra proof an armed account must give on identity routes.
- Profile routes:
  - `GET /` reads the profile.
  - `PUT /` replaces it and `PATCH /` merges into it.
  - Both writes run `uploadLimiter` and then `upload.image()`.
  - All three accept a session or a personal token holding `read:Account` or `write:Account`.
- Email change:
  - `POST /email-change` starts a change.
  - `DELETE /email-change` cancels a pending one.
  - `POST /email-change/resend` mails the pending address a fresh link.
- `DELETE /`: locks the account and schedules its erasure.
- `POST /restore`: cancels the scheduled deletion using the mailed token.
- Public credential routes:
  - `POST /login` runs `credentialLimiters` and then `loginChallengeGate`.
  - `POST /signup` runs `signupLimiters`, `mailRecipientLimiter`, `humanChallengeGate` and `idempotencyKey`.
  - `POST /password/reset` runs `resetRequestLimiters`, `mailRecipientLimiter` and `humanChallengeGate`.
  - `POST /password/reset/confirm` runs `credentialLimiters`.
  - `POST /password/check` runs `passwordCheckLimiters`.
- `POST /password`: changes the password by proving the current one.
- Re-authentication:
  - `GET /reauth` lists the step-up methods.
  - `POST /reauth` performs the step-up.
- The prompt cuts off partway through the `/reauth` routes. The file also imports controllers for these areas, but their route definitions are not shown here:
  - Two-factor: login 2FA, setup, confirm, send, remove, disable, backup codes.
  - Refresh token, logout and logout-everywhere.
  - Sessions: list, delete, touch, get.
  - Verification and email-change confirm/undo.
  - Account export.
  - Login restore.
  - OAuth link, start and callback.

## Relationships
- Controllers in `./controllers/*` (for example `get-account`, `delete-account`, `delete-email-change`, `delete-session`, `get-2fa`, `get-account-export`, `delete-oauth-link`, `get-oauth-callback`) hold the handler logic. This file only chooses the guards and the order they run in.
- `@kernel/middlewares/authorizations` supplies:
  - `getAuth`, `isAuth` and `isAuthOrOwnerToken`.
  - `requirePermission`.
  - `requireFreshAuth` and `requireFreshAuthWhen`.
- `@infrastructure/http/middlewares/cache` supplies `noStore`, which is applied to all routes.
- `@infrastructure/http/middlewares/rate-limit` supplies `uploadLimiter`.
- `./rate-limits` and `./mail-budget` supply the credential, signup, reset, password-check, MFA and account-code limiters, `loginChallengeGate` and `mailRecipientLimiter`.
- `@infrastructure/http/middlewares/human-challenge` supplies `humanChallengeGate`.
- `@infrastructure/http/middlewares/idempotency` supplies `idempotencyKey`.
- `@infrastructure/http/middlewares/upload` supplies the `upload` middleware, whose `image()` is mounted on `PUT /` and `PATCH /`.
- `@infrastructure/http/middlewares/origin` supplies `requireAllowedOrigin`. It is imported, and its use is not visible in the shown part of the file.

## Notes
- A personal token holding `read:Account` or `write:Account` reaches only the own-profile, own-sessions-list, export-status and email-door routes. Every other route is for a session only.
- Fresh-session requirements:
  - `DELETE /` requires a `critical` fresh session.
  - `DELETE /sessions` and `DELETE /sessions/:sessionId` also require a fresh session.
  - `POST /email-change` requires a `sensitive` fresh session.
  - `POST /password` requires a `sensitive` fresh session only when a second factor is armed.
  - If a second factor is armed, `DELETE /`, `POST /email-change` and `POST /password` also require an `otp` proof.
- `noStore` is mounted once on the router so a later route cannot omit it. `setCache` replaces the `Cache-Control` header and refuses to run on a response `noStore` has already marked. This stops `GET /account` from being cached.
- `isAuth` runs before `signedInCredentialLimiters` on `/password`, `/reauth` and `/email-change`, so the budget is per signed-in account.
- `signup` and `password/reset` use their own limiters because the signup route returns 201 and the reset route always returns 200. A limiter that skips successful requests would spend nothing on either.
- `PUT` and `PATCH /` mount `upload.image()` after `requirePermission`, so a token without write permission stores no file.
- `POST /signup` is JSON only. The avatar is set later with `PATCH /account`.
- `GET /reauth` uses plain `isAuth` so a stale session can still learn how to get fresh.
- `loginChallengeGate` and `humanChallengeGate` are "rung 3" gates that are off by default.
