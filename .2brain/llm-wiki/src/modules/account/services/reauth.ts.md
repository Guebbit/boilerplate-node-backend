---
source: src/modules/account/services/reauth.ts
generated_at: 2026-12-14T11:23:12.695130+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/reauth.ts

## Purpose
Implements step-up re-authentication for an already-signed-in account: deciding which methods can prove "it is still me", mailing a step-up code to accounts with no password, and verifying the proof behind `POST /account/reauth`. A password account proves its password. An OAuth-only account proves control of its verified mailbox with a mailed code. The file only decides. Re-minting the session (a fresh `auth_time`) is the controller's job.

## Key elements
- `amrAfterReauth(method, otpProven)` returns the session's new `amr`. It contains only what this re-auth proved: `password` or `email`, plus `otp` if a second factor was verified in the same call. Proofs from the original login are not carried over.
- `ReauthProven` is the result type, `{ amr: string[] }`, handed to the controller.
- `reauthMethods(userId)` backs `GET /account/reauth` and returns `{ methods }` for the account.
- `sendReauthCode(userId, method, context)` backs `POST /account/reauth/methods/{method}/send`.
  - It rejects with 422 if `method` is `password` or the account can't use it.
  - It returns a "too soon" response while the delivery cooldown is active.
  - Otherwise it delivers a code and records an audit entry (`AUTH_REAUTH_CODE_SENT`).
- `reauth(userId, proof, context)` is the verification half of `POST /account/reauth`.
  - It proves the primary method, then the `otp` second factor if one was sent.
  - It audits the attempt (`AUTH_REAUTHENTICATED`).
  - On success it returns only `{ amr }`.
- Internal helpers:
  - `methodsOf` returns `['password']` if the user has a password. Otherwise it returns `['email']` if the user has `verifiedAt` and `twoFactorMethod('email')` is available. Otherwise it returns `[]`.
  - `deliverCode` sets `user.reauthCode`, queues the mail through `deliverEmailCode` with `reauthCodeEmail`, then persists the digest with `accountUserService.armReauthCode`.
  - `passwordMatches` and `codeMatches` do the comparisons.
  - `proveMethod` refuses a method the account doesn't have before comparing anything.
  - `proveOtp` runs the second-factor check.
  - `rejectAuthFailure` maps storage errors to the shared database envelope.

## Relationships
- **HTTP layer:** `src/infrastructure/http/response.ts` supplies `generateSuccess`, `generateReject` and the response types. `src/infrastructure/http/errors.ts` supplies `rejectDatabaseEnvelope('auth', …)`.
- **i18n:** `t` from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`) provides the rejection messages (the `account.reauth.*` keys). `src/infrastructure/i18n/context.ts` is a neighbor, but this file doesn't use it directly. The code comment says the mail needs the caller's locale.
- **Audit:** `recordAudit` from `src/infrastructure/observability/audit.ts` is called with the action names and `BACKUP_CODE_FACTOR` from `src/modules/account/audit.ts`.
- **`src/modules/account/services/caller.ts`:** `withOwnAccount` loads the caller's own account for every entry point.
- **`src/modules/account/domain/session-proof.ts`:** the `AMR` constants.
- **`src/modules/account/emails.ts`:** `reauthCodeEmail`, the mail template.
- **Two-factor code helpers:**
  - `src/modules/account/two-factor/delivered-codes.ts` and `src/modules/account/two-factor/delivered-code-verify.ts` are the neighbors behind `cleanTypedCode`, `deliveryCooldownRemaining` and `verifyDeliveredCode`.
  - `twoFactorMethod` checks whether email delivery is available.
  - `deliverEmailCode` (from `two-factor/methods/email`) sends the mail.
- **`src/modules/account/services/two-factor-outcomes.ts`:** `tooSoon` and `notifyBackupCodeUsed`.
- **`src/modules/account/services/two-factor-lockout.ts`:** `proveSecondFactor` verifies the optional `otp`.
- **`src/modules/account/services/index.ts`:** the services barrel, which exposes these functions.
- **Tests:** `src/modules/account/tests/unit/reauth-policy.test.ts` covers the policy.
- **Users module:** `accountUserService` provides `verifyPassword` and `armReauthCode`.

## Notes
- The second factor is only attempted after the primary method passes, so a caller without the password or code can't spend second-factor attempts.
- Omitting `otp` is not a failure. The session just earns no `otp`, and a route that demands one asks again.
- `email` is an app-specific `amr` value, not an RFC 8176 one, because `otp` means a second factor here and a mailed step-up code isn't one.
- The audit metadata uses the key `factor` rather than `backupCode`, because the audit scrubber redacts any key containing "backupcode". The internal `byBackupCode` flag is stripped from the returned result.
- The code is mailed before the digest is persisted, so a refusing queue leaves nothing armed.
- Unlike `login`, this path has no dummy-compare timing defense, since the access token already identifies the caller. It also doesn't re-check the active/deleted gate that `isAuth` already ran.
- A password account is refused a mailed code, and an account with no password is refused a password.
