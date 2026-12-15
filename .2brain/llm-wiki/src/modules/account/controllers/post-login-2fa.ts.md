---
source: src/modules/account/controllers/post-login-2fa.ts
source_sha256: e2a2568e06e4b81732ff1d9ad3d172f97d4a35287f96beceebb85bb9732b7a4d
context_sha256: f82da9bdbff42dfa9c2d079112cca16d00ad3d3fd3b7fcf9d0e2883a5ad39b7d
generated_at: 2026-12-14T11:12:07.647261+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-login-2fa.ts

## Purpose
Express controller for `POST /account/login/2fa`, the second step of a two-factor login. It verifies the challenge issued by `POST /account/login` together with the caller's code, then issues a session the same way `postLogin` does for accounts without a second factor.

## Key elements
- `postLoginTwoFactor(request, response)`: the only export. Its flow is:
  1. Parse the body with `LoginTwoFactorBody` via `parseBody`. A parse failure increments the failure metric and returns.
  2. Take the challenge from the body, falling back to the MFA challenge cookie. If neither is present, respond 401 with `account.two-factor.challenge-invalid`.
  3. Capture `provedAt = Date.now()` before the code check, so a password changed during verification refuses the login.
  4. Call `twoFactorService.verifyLoginChallenge(challenge, code, callerContextOf(request))`. If `refused(...)` reports a refusal, increment the failure metric and stop.
  5. If `isRestorable(user)` (account in its deletion grace period), return a deletion-pending outcome from `buildDeletionPending` instead of a session. The challenge cookie is destroyed.
  6. Otherwise call `issueSession` with `amr = withProofs(amr, AMR.otp)`, `provedAt`, `remember` and `transport`. Then call `recordLoginSuccess`, build the body with `withAccountView`, destroy the challenge cookie, call `rememberDevice` and send a 200 `LoginTwoFactorOutcome`.
  7. Any thrown error increments the failure metric and goes to `rejectDatabaseError`.

## Relationships
- **Services:** `twoFactorService` (from `../services`) does the verification. It decides which factor or backup code matched, and the controller does not. `../services/deletion-sign-in` supplies `buildDeletionPending`.
- **HTTP layer:** it uses `parseBody` and `refused` from `infrastructure/http/controller`, `successResponse` and `rejectResponse` from `response`, `rejectDatabaseError` from `errors`, and `callerContextOf` from `request`.
- **i18n:** `t` from `infrastructure/i18n` supplies the 401 message.
- **OAuth:** `oauth/mfa-redirect` provides `readMfaChallengeCookie` and `destroyMfaChallengeCookie`. OAuth-originated challenges are never sent to the client, so they arrive only through the cookie.
- **Domain:** `domain/session-proof` provides `AMR` and `withProofs`.
- **Audit and metrics:** `BACKUP_CODE_FACTOR` comes from `../audit`. `authTwoFactorChallengeTotal` comes from `../metrics`.
- **Session helpers:** `issueSession`, `withAccountView`, `rememberDevice` and `recordLoginSuccess` come from `../session/*`.
- The other listed neighbors (`routes.ts`, the logger, `i18n/context`, `scripts/docs/generate-role-matrix.ts`) are not imported here, so this file shows no direct interaction with them.

## Notes
- The resulting session carries `amr: ['pwd', 'otp']`, so later guards that require a second factor read it from the session unchanged.
- When a backup code is used, the audit entry records `{ factor: BACKUP_CODE_FACTOR }`. The key is `factor` rather than `backupCode` because the audit scrubber redacts any key containing "backupcode".
- `rememberDevice` runs only after the login completes, not at the password step.
- The challenge cookie is destroyed on both success paths (session and deletion-pending). It is not destroyed on failure paths.
- Every failure path increments `authTwoFactorChallengeTotal{status:'failure'}`. Both success paths increment `{status:'success'}`.
- Each success path increments the metric before `destroyMfaChallengeCookie` and the response.
