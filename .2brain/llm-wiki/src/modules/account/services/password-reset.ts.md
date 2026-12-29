---
source: src/modules/account/services/password-reset.ts
source_sha256: 643839810f139b25e4acb57e7d311d85ca327e775f973201cbf06eaf107859f5
context_sha256: 98bc10fe8453419da2aec588d19b4d57b7af32adcdcce7acf2a7780cd1f85f21
generated_at: 2026-12-29T06:23:11.670704+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/password-reset.ts

## Purpose
Completes a password reset from its mailed link. It finds the live reset token, checks the new password, then spends the token and writes the password in one transaction. It then notifies the account owner. Requesting the link lives in `./password-reset-request`.

## Key elements
- **`completePasswordReset(token, password, passwordConfirm, context, termsAccepted?)`**: the only export, behind `POST /account/password/reset/confirm`. Its steps run in this order:
  1. Validate the password pair with `validatePasswordChange`.
  2. Find the live token with `findLiveToken`.
  3. Hand off to `resetWith`.
  4. Map thrown errors through `rejectDatabaseEnvelope('auth', …)`.

  It resolves to the user on success or to a 422 reject.
- **`resetWith`** (internal): the tail once the link is found.
  - It rejects with a `termsAccepted` field error if the account has no `termsAcceptedAt` and the caller didn't tick Terms.
  - It then runs the breach check (`assertPasswordNotBreached`).
  - Finally it calls `spendThen` to spend the token and write the password in one transaction. The write is `passwordWrite(..., markResetCompleted, 'password-reset')`, followed by `accountUserService.endUnverifiedClock`.
  - If the spend returns nothing, it answers with the dead-link refusal.
  - After a successful spend it runs `afterPasswordWrite` and `afterReset`.
- **`markResetCompleted`** (internal): the mutation applied in the write.
  - It clears `mfaFailures` and `mfaLockedUntil`.
  - It calls `markVerified`.
  - It sets the Terms record via `termsAcceptance()` if the account has none.
- **`afterReset`** (internal): on success only, it fires an audit row (`AUTH_PASSWORD_RESET_COMPLETED`) and a confirmation email. Both are fire-and-forget.
- **`resetLinkRefused`** (internal): the 422 for unknown, expired or already-used links, built with `refuseLink(context, 'password_reset', 'account.reset.token-not-found')`.

## Relationships
- **`./tokens`**: supplies `findLiveToken`, `spendThen` and `refuseLink`. `PASSWORD_RESET_TOKEN_TYPE` comes from `../token-types`.
- **`./password`**: supplies `validatePasswordChange`, `passwordWrite` and `afterPasswordWrite`.
- **`./breached-passwords`**: supplies `assertPasswordNotBreached`, whose errors are returned as the 422 body.
- **`./verification`**: `markVerified` marks the address verified.
- **`./mail` and `../emails`**: `sendAccountMail` sends the message built by `resetConfirmEmail`, using `greetableName` and `recipientLocale`.
- **`./caller` and `../audit`**: `recordAccountAudit` and `accountAuditActions` record the audit row.
- **`../consent-record`**: `termsAcceptance` creates the Terms record.
- **`@infrastructure/http/response` and `errors`**: `generateReject`, `fieldError` and the response types build the results. `rejectDatabaseEnvelope` maps thrown errors.
- **`@infrastructure/i18n`**: `t` translates the refusal messages.
- **`@infrastructure/adapters/logger`**: logs a warning if the audit lookup fails.
- **`@modules/users`**: `UserDocument` is the account type. `accountUserService` is imported from `@modules/users/friends/account`.

## Notes
- **Spend last:** the token spend is deliberately the last step, so a refused password (mismatch, breached, missing Terms) never burns the link. The spend is the atomic delete that settles two simultaneous uses of one link. The spend and the write commit together, so a failed write leaves the link live.
- **Dead links read alike:** unknown, expired and already-used links return the same 422 on purpose.
- **Terms check:** the missing-Terms refusal comes after the token is found, so only the holder of a live token sees it. It comes before the spend, so the page can ask again.
- **2FA:** a completed reset clears the 2FA wrong-code wait and lock, but not the running total `mfaTotalFailures`.
- **Failures after the write:** audit and mail failures never fail a reset. An audit failure is only logged as a warning. `sendAccountMail` is documented in a comment as never rejecting.
- **Email language:** it uses the recipient's own locale first. The request's `Accept-Language` is only a fallback.
- **`oauthAccounts`:** it is `select: false`, so it may be absent. The code treats absent as "no providers".
- **Related flow:** the file's comments say it uses the same find/spend split as `two-factor-challenge.ts`.
