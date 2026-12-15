---
source: src/modules/account/services/two-factor-challenge.ts
generated_at: 2026-12-14T11:24:21.812310+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-challenge.ts

## Purpose
Implements the second step of a 2FA login: building the MFA challenge after the first factor passes, sending a code against it, and verifying the code. It deliberately stops short of minting a session. A separate controller, `post-login-2fa.ts` in `src/modules/account/controllers`, turns a verified challenge into cookies.

## Key elements
- **`MFA_CHALLENGE_TTL_MS`**: 5 minutes. Used when every armed factor is read off a device. Exported for the deletion-restore claim check.
- **`MFA_CHALLENGE_DELIVERED_TTL_MS`**: 10 minutes. Used when any armed factor is delivered, for example by mail. Exported for the rate-limits module, which windows the MFA challenge budgets to the same lifetime.
- **`buildLoginChallenge(user, amr)`**: Marked `@internal`, so it is not on `twoFactorService`.
  - It picks the TTL from the armed entries and issues a token of type `MFA_CHALLENGE_TOKEN_TYPE` that stores `amr`.
  - It returns an `MfaChallenge` with `mfaRequired: true`, `challenge`, `expiresAt`, `methods` (via `summarize`) and `defaultMethod` (the first armed handler's name, if any).
- **`sendLoginCode(challenge, method, context)`**: `POST /account/login/2fa/send`.
  - It resolves the challenge to a user with `findLiveToken`. An invalid challenge gets a 401.
  - Otherwise it delegates to `deliverArmedCode`.
  - The result is wrapped in `audited(...)` with `AUTH_2FA_CODE_SENT`.
  - Database errors go through `rejectDatabaseEnvelope('auth', ...)`.
- **`VerifiedChallenge`**: The success payload `{ user, amr, byBackupCode }`.
- **`redeemChallenge`** (private): Spends the challenge with `spendThen`.
  - Only the request whose own write removed the token succeeds. A concurrent twin gets a 401.
  - On success it persists the user's 2FA state with `accountUserService.persistTwoFactorMethods`.
  - If a backup code was used, it calls `notifyBackupCodeUsed(..., 'sign-in')`.
- **`verifyLoginChallenge(challenge, code, context)`**: `POST /account/login/2fa`.
  - It finds the live token entry and returns 401 if the challenge is missing, if 2FA is not enabled, or if the entry has no `amr`.
  - It checks the code with `verifyArmedFactor` and passes the verdict to `settleVerdict`. A correct code leads to `redeemChallenge`.
  - It records an `AUTH_2FA_CHALLENGE_FAILED` audit on any non-success result.

## Relationships
- **`./tokens`**: Supplies `issueToken`, `findLiveToken`, `findLiveTokenEntry` and `spendThen`. Challenges use the same single-use, hashed-at-rest `verificationtokens` mechanism as password reset and account-deletion confirmation.
- **`./two-factor-outcomes`**: Supplies `armedEntries`, `summarize`, `deliverArmedCode`, `audited` and `notifyBackupCodeUsed`.
- **`./two-factor-lockout`**: Supplies `verifyArmedFactor` and `settleVerdict`, which check the code and apply lockout handling.
- **`../audit`** and **`@infrastructure/observability/audit`**: `accountAuditActions` and `recordAudit`.
- **`@infrastructure/http/response`** and **`@infrastructure/http/errors`**: `generateSuccess`, `generateReject` and `rejectDatabaseEnvelope`.
- **`@infrastructure/i18n`**: `t(...)` supplies the `account.two-factor.challenge-invalid` message.
- **`@domain-primitives/time`**: `MINUTE_MS`.
- **`../token-types`**: `MFA_CHALLENGE_TOKEN_TYPE`.
- **Controllers** (`post-login.ts`, `get-oauth-callback.ts`): These are likely callers of `buildLoginChallenge`, for password and OAuth first factors. The `amr` doc mentions `['pwd']` and `[provider]`. The file itself does not show the call sites.
- **`deletion-sign-in.ts`**: Likely the consumer of `MFA_CHALLENGE_TTL_MS`, per its doc comment.

## Notes
- A missing, expired or wrong-type challenge returns 401, and so does an account without 2FA enabled. The two cases are deliberately indistinguishable to the caller.
- A wrong code leaves the challenge live. `mfaChallengeLimiter` bounds retries, but the limiter is not defined here.
- `verifyLoginChallenge` audits failures only. `AUTH_LOGIN` is fired by `postLoginTwoFactor` once a session exists.
- `sendLoginCode` enforces the send cooldown itself, not only in the route limiter, because it sends mail for an unauthenticated caller.
- A challenge with no `amr` is refused rather than defaulted to a password proof.
