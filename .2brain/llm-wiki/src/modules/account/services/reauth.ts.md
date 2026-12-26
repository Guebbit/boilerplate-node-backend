---
source: src/modules/account/services/reauth.ts
source_sha256: fbde0761ae02bb022c197375e861db7b4eee761f4da24a8fe6e6b24d2623bf0d
context_sha256: 9a7887478cdcafc1e74fcfcd09b296010484775887585579c5f7589b4893abb2
generated_at: 2026-12-25T00:00:06.686345+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/reauth.ts

## Purpose
Implements step-up re-authentication, which lets a signed-in caller prove "it is still me". A password account proves its password. An OAuth-only account has no password, so it proves control of its verified mailbox with a mailed code. This file only decides whether the proof is valid. Re-minting the session (a fresh `auth_time`) is the controller's job.

## Key elements
- `amrAfterReauth(method, otpProven)` returns the session's new `amr` list. It contains only what this re-auth proved: the method's value (`AMR.password` or `AMR.email`), plus `AMR.otp` if a second-factor code was verified. Proofs from the original login are not carried over.
- `ReauthProven` is the success payload, `{ amr: string[] }`.
- `reauthMethods(userId)` backs `GET /account/reauth`. It lists the methods the account can use.
- `sendReauthCode(userId, method, context)` backs `POST /account/reauth/methods/{method}/send`.
  - It rejects with 422 if the method is `password` or isn't available to the account.
  - It enforces the delivery cooldown with `tooSoon`.
  - Otherwise it mints a code on `user.reauthCode`, mails it, and persists its digest with `armReauthCode`.
  - It audits the attempt as `AUTH_REAUTH_CODE_SENT`.
- `reauth(userId, proof, context)` is the verification half of `POST /account/reauth`. It runs `proveMethod`, then `proveOtp` only if the primary method passed. It audits the attempt as `AUTH_REAUTHENTICATED` and returns `{ amr }`.
- Internal helpers:
  - `methodsOf(user)` returns `['password']` if the account has a password. Otherwise it returns `['email']` if the account is verified and `twoFactorMethod('email')` is available. Otherwise it returns `[]`.
  - `deliverCode` mints and mails the code.
  - `passwordMatches` verifies the typed password against the stored hash.
  - `codeMatches` verifies the typed code through `verifyDeliveredCode`.
  - `proveMethod` rejects a method the account doesn't have, then checks the password or code.
  - `proveOtp` verifies the optional second-factor code.
  - `rejectAuthFailure` maps storage errors to the shared database envelope.

## Relationships
- **HTTP layer**: builds results with `generateSuccess`/`generateReject` (`src/infrastructure/http/response.ts`) and maps storage failures with `rejectDatabaseEnvelope` (`src/infrastructure/http/errors.ts`).
- **i18n**: `t(...)` (`src/infrastructure/i18n/index.ts`) supplies the rejection messages (`account.reauth.method-unavailable`, `no-password`, `wrong-password`, `wrong-code`).
- **Audit**: `recordAudit` (`src/infrastructure/observability/audit.ts`) is called with `accountAuditActions` and `BACKUP_CODE_FACTOR` from `src/modules/account/audit.ts`.
- **Email**: `reauthCodeEmail` from `src/modules/account/emails.ts` is the mail template.
- **Session proof**: `AMR` from `src/modules/account/domain/session-proof.ts` supplies the `amr` constants.
- **Caller**: `withOwnAccount` from `src/modules/account/services/caller.ts` loads the caller's own account for every entry point.
- **Two-factor code helpers**: `cleanTypedCode`, `deliveryCooldownRemaining`, `twoFactorMethod` and `verifyDeliveredCode` come from `../two-factor` (including `src/modules/account/two-factor/delivered-code-verify.ts` and `src/modules/account/two-factor/delivered-codes.ts`). `deliverEmailCode` comes from `../two-factor/methods/email`.
- **Second-factor outcomes**: `proveSecondFactor` (`src/modules/account/services/two-factor-lockout.ts`) verifies the `otp`. `tooSoon` and `notifyBackupCodeUsed` (`src/modules/account/services/two-factor-outcomes.ts`) handle cooldown responses and the backup-code notice.
- **Users module**: `accountUserService` provides `armReauthCode` and `verifyPassword`.
- **Tests**: `src/modules/account/tests/unit/reauth-policy.test.ts` is the related unit test. `src/modules/account/services/index.ts` is the services entry point.

## Notes
- A method the account doesn't have is refused before any comparison. A password account can't pass with a mailed code, and a password-less account can't pass with a password.
- `sendReauthCode` refuses `password` accounts so the route can't be used to mail unwanted codes.
- The mail is queued before the code digest is written, so a refusing queue leaves nothing armed.
- `otp` is checked only after the primary method passes, so a caller without the password can't spend second-factor attempts. A missing `otp` is not a failure: the session just earns no `otp` `amr`, and a route that demands one asks again.
- The `email` `amr` value is app-specific, because `otp` here means a second factor and a mailed code isn't one.
- The audit metadata uses the key `factor`, not `backupCode`, because the audit scrubber redacts keys containing "backupcode". The `byBackupCode` flag is stripped from the wire response.
- This is not `login`'s path. There is no dummy-compare for timing, because the access token already identifies the caller. The active/deleted gate was already run by `isAuth`.
