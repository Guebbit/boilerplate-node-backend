---
source: src/modules/account/services/password-reset.ts
source_sha256: 307cd516acfbe17f47466ad54f4710d104dd74df08bc81651e258f05edcd091c
context_sha256: 98bc10fe8453419da2aec588d19b4d57b7af32adcdcce7acf2a7780cd1f85f21
generated_at: 2026-12-14T11:21:43.254271+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/password-reset.ts

## Purpose
Completes a password reset from its mailed link. It finds the live reset token, validates the new password, then spends the token and writes the password in one transaction, and finally notifies the account owner. Requesting the link lives in `./password-reset-request`.

## Key elements
- **`completePasswordReset(token, password, passwordConfirm, context, termsAccepted?)`** (exported) is the handler for `POST /account/password/reset/confirm`. Its steps run in this order:
  1. Validate the password pair with `validatePasswordChange`. Failure returns a 422.
  2. Find the live token with `findLiveToken`. If none is found, it returns the refused-link reject.
  3. Call `resetWith`.
  4. Database errors are mapped through `rejectDatabaseEnvelope('auth', …)`.

  It returns `ResponseSuccess<UserDocument> | ResponseReject`.
- **`resetWith`** (internal) runs once the link is found.
  - If the account has no `termsAcceptedAt` and `termsAccepted !== true`, it returns a 422 field error on `termsAccepted`.
  - Next it runs the breach check, `assertPasswordNotBreached`.
  - Then it calls `spendThen(PASSWORD_RESET_TOKEN_TYPE, token, passwordWrite(...))`, which spends the token and writes the password together.
  - If the spend returns nothing, it returns the refused-link reject. Otherwise it runs `afterPasswordWrite` and then `afterReset`.
- **`markResetCompleted`** (internal) is the extra write the reset rides along on.
  - It clears `mfaFailures` and `mfaLockedUntil`, and calls `markVerified`.
  - If the account has no Terms record, it applies `termsAcceptance()`.
  - It does not reset `mfaTotalFailures`.
- **`afterReset`** (internal) runs only on success.
  - It records an `AUTH_PASSWORD_RESET_COMPLETED` audit row, fire-and-forget. A failure is logged with `logger.warn`.
  - It sends a confirmation email, fire-and-forget, using `resetConfirmEmail`. The recipient's own locale comes first, with the request context as fallback. The email names any linked OAuth providers.
- **`resetLinkRefused`** (internal) returns the 422 for a dead link via `refuseLink(context, 'password_reset', 'account.reset.token-not-found')`.

## Relationships
- `./tokens` provides `findLiveToken`, `spendThen` and `refuseLink`, which cover the find/spend/refuse lifecycle of the reset token. The token type constant `PASSWORD_RESET_TOKEN_TYPE` comes from `../token-types`.
- `./password` provides `validatePasswordChange`, `passwordWrite` and `afterPasswordWrite`.
- `./breached-passwords` provides `assertPasswordNotBreached`.
- `./verification` provides `markVerified`, which marks the address verified on a completed reset.
- `../consent-record` provides `termsAcceptance`, used for accounts with no Terms record.
- `../emails` provides `resetConfirmEmail`, `greetableName` and `recipientLocale`. `./mail` provides `sendAccountMail`, which sends the result.
- `../audit` provides `accountAuditActions`, and `./caller` provides `recordAccountAudit`.
- `@infrastructure/http/response` provides `generateReject`, `fieldError` and the response types. `@infrastructure/http/errors` provides `rejectDatabaseEnvelope`.
- `@infrastructure/i18n` provides `t`, used for the terms-not-accepted message. `@infrastructure/adapters/logger` is used for the audit-failure warning.

## Notes
- The token is spent last on purpose. Reads and checks come first (password shape, link lookup, Terms tick, breach check), so a refused password never burns the link. The atomic spend also settles two simultaneous uses of the same link.
- The spend and the password write share one transaction. If the write fails, the link stays live for a retry.
- Unknown, expired and already-used links all produce the same 422, so they cannot be told apart.
- The Terms check happens after the link is found, so only the holder of a live token sees that refusal.
- The audit row and the email are fire-and-forget, so a failure in either does not turn a successful reset into an error.
- The `account.sessions_revoked` event leaves with the password write, not from this file.
- The 2FA lock is cleared on reset (the wait ends). Only a correct code resets the running total.
- `oauthAccounts` is `select: false`, so it may be absent. The code treats that as no providers, and an ESLint disable comment covers the resulting type mismatch.
