---
source: src/modules/account/controllers/post-login-2fa.ts
source_sha256: 804098f6e51d8ca0ddf5c2a5ac16c97cab58fe9fdc7c94b0cc7c51000c0c52bf
context_sha256: 3bc9d1ae2c7c116c685953606f3d1570f09ea96bd696a91d0e23afe94a5f9cec
generated_at: 2026-12-24T23:53:23.438554+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-login-2fa.ts

## Purpose
Express controller for `POST /account/login/2fa`, the second step of a two-factor login. It verifies the challenge issued by `POST /account/login` together with the caller's code, then creates the session the same way `postLogin` does for an account with no second factor.

## Key elements
- **`postLoginTwoFactor(request, response)`**: the only export. Its flow:
  1. Parses the body with `LoginTwoFactorBody` via `parseBody`. It extracts `code`, `remember`, `transport` and an optional `challenge`.
  2. Takes the challenge from the body, or from `readMfaChallengeCookie` if the body omits it. If neither exists, it responds 401 with `account.two-factor.challenge-invalid`.
  3. Records `provedAt = Date.now()` (the step-up clock) and calls `twoFactorService.verifyLoginChallenge(challenge, code, callerContextOf(request))`.
  4. If the user is `isRestorable` (deletion grace), it returns a `buildDeletionPending(...)` outcome with status 200 instead of a session. It clears the challenge cookie.
  5. Otherwise it calls `issueSession` with `amr = withProofs(amr, AMR.otp)`, `provedAt`, `epoch = epochOf(user)`, `remember` and `transport`. Then it calls `recordLoginSuccess`, builds the body with `withAccountView`, clears the challenge cookie, calls `rememberDevice` and responds 200 with `LoginTwoFactorOutcome`.
  6. Any thrown error goes to `rejectDatabaseError`.
- **Metrics**: `authTwoFactorChallengeTotal` is incremented with `status: 'failure'` or `'success'` on each path.

## Relationships
- **`src/infrastructure/http/controller.ts`, `src/infrastructure/http/request.ts`, `src/infrastructure/http/response.ts`, `src/infrastructure/http/errors.ts`**: the controller uses `parseBody` and `refused`, `callerContextOf`, `successResponse` and `rejectResponse`, and `rejectDatabaseError`.
- **`src/infrastructure/i18n/index.ts`**: `t()` supplies the invalid-challenge message.
- **`src/modules/account/oauth/mfa-redirect.ts`**: `readMfaChallengeCookie` and `destroyMfaChallengeCookie` handle OAuth-originated challenges, which are never sent to the client in the body.
- **`src/modules/account/services/deletion-sign-in.ts`**: `buildDeletionPending` builds the response for accounts in the deletion grace period.
- **`src/modules/account/domain/epoch.ts`**: `epochOf` captures the account epoch for the session.
- **`src/modules/account/domain/session-proof.ts`**: `AMR` and `withProofs` add the `otp` proof to the authentication methods reference (amr).
- **`src/modules/account/audit.ts`**: `BACKUP_CODE_FACTOR` labels the login-success audit entry when a backup code was used.
- **`src/modules/account/metrics.ts`**: provides `authTwoFactorChallengeTotal`.
- **Session helpers** (`../session/*`): `issueSession`, `withAccountView`, `rememberDevice` and `recordLoginSuccess`.
- **`src/modules/account/routes.ts`**: presumably where this handler is mounted. The file does not show this.
- **`src/infrastructure/adapters/logger.ts`, `src/infrastructure/i18n/context.ts` and `scripts/docs/generate-role-matrix.ts`**: graph neighbors, but this file shows no direct use of any of them.

## Notes
- The service decides which factor was used, including backup codes. The controller only learns `byBackupCode` from the result.
- The audit entry uses the key `factor`, not `backupCode`, because the audit scrubber redacts any key containing "backupcode".
- The resulting session carries `amr: ['pwd', 'otp']`, so later guards that require a second factor read it unchanged.
- The device is remembered only after login completes, not at the first step.
- On the deletion-pending path the challenge is consumed and the cookie destroyed, but no session is issued and `rememberDevice` is not called.
