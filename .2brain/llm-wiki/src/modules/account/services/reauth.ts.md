---
source: src/modules/account/services/reauth.ts
generated_at: 2026-12-19T06:18:44.254325+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/reauth.ts

## Purpose
Implements step-up re-authentication: the ways a signed-in account can prove "it is still me". A password account proves its password. An OAuth-only account has no password, so it proves control of its verified mailbox with a mailed code. This file only decides whether the proof is valid. Re-minting the session (a fresh `auth_time`) is left to the controller.

## Key elements
- `amrAfterReauth(method, otpProven)` returns the session's new `amr` list. It holds only what this re-authentication proved (`password` or `email`, plus `otp` if a second factor was verified in the same call). Proofs from the login are not carried over.
- `ReauthProven` is the result type handed to the controller: `{ amr: string[] }`.
- `reauthMethods(userId)` backs `GET /account/reauth`. It lists the methods the account can use.
- `sendReauthCode(userId, method, context)` backs `POST /account/reauth/methods/{method}/send`.
  - It rejects with 422 for `password` or for any method the account lacks.
  - It enforces a delivery cooldown and returns `tooSoon` while the cooldown is active.
  - Otherwise it mails a code and audits `AUTH_REAUTH_CODE_SENT`.
- `reauth(userId, proof, context)` is the verification half of `POST /account/reauth`. It proves the method, then the second-factor code if one was sent. It audits `AUTH_REAUTHENTICATED` and returns `{ amr }`.
- Internal helpers:
  - `methodsOf` returns `['password']` if the user has a password. Otherwise it returns `['email']` only if the user is verified and `twoFactorMethod('email')` is available. Otherwise it returns an empty list.
  - `deliverCode` mints a code in `user.reauthCode`, mails it with `deliverEmailCode`, then persists the digest with `accountUserService.armReauthCode`.
  - `passwordMatches`, `codeMatches` and `proveMethod` check the proof.
  - `proveOtp` checks the optional second factor.

## Relationships
- Storage and user calls go through `withOwnAccount` (`services/caller.ts`) and `accountUserService` (`@modules/users/friends/account`).
- Responses and errors use `generateSuccess` and `generateReject` (`http/response.ts`). Storage failures are mapped with `rejectDatabaseEnvelope` (`http/errors.ts`). Messages come from `t` (`i18n`).
- Audit calls use `recordAudit` (`observability/audit.ts`) with `accountAuditActions` and `BACKUP_CODE_FACTOR` (`src/modules/account/audit.ts`).
- `reauthCodeEmail` (`src/modules/account/emails.ts`) supplies the mail template.
- Code delivery and checking use the `two-factor` module (`delivered-code-verify.ts`, `delivered-codes.ts`): `cleanTypedCode`, `deliveryCooldownRemaining`, `twoFactorMethod` and `verifyDeliveredCode`.
- The optional second factor goes through `proveSecondFactor` (`services/two-factor-lockout.ts`). `notifyBackupCodeUsed` and `tooSoon` come from `services/two-factor-outcomes.ts`.
- `AMR` constants come from `domain/session-proof.ts`.
- A unit test exists at `src/modules/account/tests/unit/reauth-policy.test.ts`.
- `src/modules/account/services/index.ts` is a graph neighbor. The file's own docs name the controller as the caller of `reauth`, and say the controller re-mints the session.

## Notes
- The `email` `amr` value is this app's own, not a registered RFC 8176 value. `otp` means a second factor here, and a mailed step-up code is not one.
- `proveOtp` runs only after the primary method passes, so a caller without the primary proof cannot spend second-factor attempts. A missing `otp` in the body is not a failure. The session just earns no `otp`.
- `proveMethod` refuses a method the account does not have before comparing anything. The error message differs: `method-unavailable` for a password account, `no-password` otherwise.
- The audit metadata uses the key `factor` rather than `backupCode`, because the audit scrubber redacts any key containing "backupcode". The `byBackupCode` flag is stripped before the response is returned.
- This does not use `login`'s dummy-compare. That protects against anonymous timing probes, and here the access token already identifies the caller. The `active`/`deletedAt` gate is not re-checked, since `isAuth` already ran it.
- In `deliverCode`, the mail is queued before the write. If the queue refuses, nothing is armed.
