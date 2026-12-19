---
source: src/modules/account/services/two-factor-challenge.ts
source_sha256: f813ca18abd196dd06c728432639aa58fa6e50769a99e749fe09c207e6a5fe56
context_sha256: fa013535e5010458624116a768db9b0153fbe49fa0fa704917f720bfb7a22739
generated_at: 2026-12-19T06:19:02.753882+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-challenge.ts

## Purpose
Implements the second step of a 2FA login: building the challenge, delivering a code against it, and verifying the code. It deliberately stops short of minting a session. A separate controller (`post-login-2fa`) turns a verified challenge into cookies.

## Key elements
- `MFA_CHALLENGE_TTL_MS` is 5 minutes, used when every armed factor is read off a device. It is also exported for the deletion-restore claim check.
- `MFA_CHALLENGE_DELIVERED_TTL_MS` is 10 minutes, used when a delivered factor (for example mailed) is armed. It is exported so the rate-limits module can window the MFA challenge budgets to the same lifetime.
- `buildLoginChallenge(user, amr)` builds the `MfaChallenge` body that `POST /account/login` returns when 2FA is on.
  - It picks the TTL from the armed entries and issues a token of type `MFA_CHALLENGE_TOKEN_TYPE` via `issueToken`, storing `amr`.
  - The payload has `mfaRequired`, `challenge`, `expiresAt`, `methods` and an optional `defaultMethod`, which is the first armed handler.
  - It is marked `@internal` because it mints a challenge with no password check, so it is kept off `twoFactorService`.
- `sendLoginCode(challenge, method, context)` handles `POST /account/login/2fa/send`.
  - It resolves the live challenge with `findLiveToken` and rejects 401 if it is invalid. Otherwise it calls `deliverArmedCode`.
  - Database errors go through `rejectDatabaseEnvelope('auth', …)`.
  - The result is wrapped with `audited(..., AUTH_2FA_CODE_SENT, method)`.
  - The cooldown is enforced in this path, not only in the route limiter, because the endpoint sends mail for an unauthenticated caller.
- `VerifiedChallenge` is the success payload `{ user, amr, byBackupCode }`.
- `redeemChallenge` (private) spends the challenge with `spendThen` after a correct code.
  - Only the request whose own write removed the token may proceed. A concurrent twin gets 401.
  - On success it calls `accountUserService.persistTwoFactorMethods(user)`. If a backup code was used, it calls `notifyBackupCodeUsed(..., 'sign-in')`.
- `verifyLoginChallenge(challenge, code, context)` handles `POST /account/login/2fa`.
  - It finds the live token entry and returns 401 if the challenge is missing, the account has no `twoFactorEnabledAt`, or the entry has no `amr`.
  - Otherwise it runs `verifyArmedFactor` and then `settleVerdict`, which calls `redeemChallenge` on success.
  - It records `AUTH_2FA_CHALLENGE_FAILED` on any failure.

## Relationships
- `./tokens` provides `issueToken`, `findLiveToken`, `findLiveTokenEntry` and `spendThen`. The challenge is a verification token, the same mechanism used by password reset and deletion confirmation, and is not a JWT.
- `./two-factor-outcomes` provides `armedEntries`, `summarize`, `deliverArmedCode`, `audited` and `notifyBackupCodeUsed`.
- `./two-factor-lockout` provides `verifyArmedFactor` and `settleVerdict`, which produce and apply the verdict on the submitted code.
- `../audit` supplies `accountAuditActions`, and `@infrastructure/observability/audit` supplies `recordAudit`.
- `@infrastructure/http/response` supplies `generateSuccess`, `generateReject` and the response types. `@infrastructure/http/errors` supplies `rejectDatabaseEnvelope`.
- `@infrastructure/i18n` supplies `t` for the invalid-challenge message.
- `@domain-primitives/time` supplies `MINUTE_MS`.
- The login controllers (`post-login.ts`, and `get-oauth-callback.ts` for OAuth) call `buildLoginChallenge` with the first-factor `amr`.
- `deletion-sign-in.ts` uses `MFA_CHALLENGE_TTL_MS`.

## Notes
- A bad challenge and an account without 2FA both return 401, so a caller can't tell which one they hit. A challenge with no `amr` is refused rather than defaulted to a password proof.
- A wrong code leaves the challenge live, and `mfaChallengeLimiter` bounds how often it can be retried. A right code spends the challenge, so a second presentation is refused.
- Only failures are audited here. `AUTH_LOGIN` is fired by `postLoginTwoFactor` once a session exists.
