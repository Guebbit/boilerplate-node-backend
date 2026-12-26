---
source: src/modules/account/services/two-factor-challenge.ts
source_sha256: ef557e2c4a1be7749b2f45c6979ecc2975ed43c0d1c9df645ce917ac7f09530d
context_sha256: fd0c0db7f2fc8e6f3af7e047737f63ce9cb31ff44d3dccf0c8274c6dbfd50877
generated_at: 2026-12-25T00:01:07.300551+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-challenge.ts

## Purpose
Implements the second step of a 2FA login: building the MFA challenge, delivering a code against it, and verifying the code. It deliberately stops short of minting a session. `src/modules/account/controllers/post-login-2fa.ts` turns a verified challenge into cookies.

## Key elements
- **`MFA_CHALLENGE_TTL_MS`** — 5 minutes. It applies when every armed factor is read off a device. It is also exported for the deletion-restore claim check.
- **`MFA_CHALLENGE_DELIVERED_TTL_MS`** — 10 minutes. It applies when any armed factor is delivered, for example by mail. The source comment says it is exported for the account module's rate-limits file (`rate-limits.ts`), which windows the MFA challenge budgets to the same lifetime.
- **`buildLoginChallenge(user, amr)`** — Marked `@internal`, and not on `twoFactorService`. It issues an `MFA_CHALLENGE_TOKEN_TYPE` token through `issueToken`, which stores `amr` and the user's session epoch. It returns an `MfaChallenge` with `mfaRequired: true`, the token, `expiresAt`, per-method summaries and an optional `defaultMethod`, which is the first armed method. The TTL depends on whether any armed handler `delivers`.
- **`sendLoginCode(challenge, method, context)`** — Handles `POST /account/login/2fa/send`. It finds the live challenge and calls `deliverArmedCode`. An invalid challenge gets a 401. DB errors go through `rejectDatabaseEnvelope('auth', …)`. The result is audited as `AUTH_2FA_CODE_SENT`.
- **`VerifiedChallenge`** — The success payload: `user`, `amr` and `byBackupCode`.
- **`redeemChallenge`** (private) — Spends the challenge with `spendThen`. If this request did not perform the spend, it returns 401. Otherwise it persists the user's two-factor methods through `accountUserService.persistTwoFactorMethods`. If a backup code was used, it calls `notifyBackupCodeUsed(..., 'sign-in')`.
- **`verifyLoginChallenge(challenge, code, context)`** — Handles `POST /account/login/2fa`. It returns 401 in these cases:
  - the challenge is missing, expired or of the wrong type;
  - 2FA is not enabled on the account;
  - the challenge has no `amr`;
  - the account's sessions ended after the challenge was issued, checked with `sessionEnded(entry.epoch, user)` before any code is tried.

  Otherwise it runs `verifyArmedFactor`, then `settleVerdict`, which redeems the challenge on success. It records an `AUTH_2FA_CHALLENGE_FAILED` audit entry on failure only.

## Relationships
- **`./tokens`** — `issueToken`, `findLiveToken`, `findLiveTokenEntry` and `spendThen` provide the challenge storage. It is the same single-use, hashed-at-rest mechanism used by password reset and deletion confirmation.
- **`./two-factor-lockout`** — `verifyArmedFactor` and `settleVerdict` check the code and apply the verdict.
- **`./two-factor-outcomes`** — `armedEntries`, `audited`, `deliverArmedCode`, `notifyBackupCodeUsed` and `summarize`.
- **`../domain/epoch`** — `epochOf` and `sessionEnded` tie a challenge to the session epoch.
- **`../audit`** and **`@infrastructure/observability/audit`** — Supply the action constants and `recordAudit`.
- **`@infrastructure/http/response`** and **`@infrastructure/http/errors`** — Build success and reject envelopes and map DB errors.
- **`@infrastructure/i18n`** — `t()` provides the localized messages.
- **`@domain-primitives/time`** — `MINUTE_MS`.
- **Callers** — The login controllers (`post-login`, `get-oauth-callback`) are neighbors in the graph and presumably build challenges. `post-login-2fa` consumes the verified result. `./deletion-sign-in` and `./index` also relate to this file, but this file doesn't show how.

## Notes
- Failures that could reveal which check failed are given the same 401. Only a bare `generateReject(401, [])` omits the message, in the missing-2FA/`amr` case.
- A wrong code leaves the challenge live, and `mfaChallengeLimiter` bounds retries. A right code spends the challenge, and only the request whose write removed it may proceed. A concurrent duplicate is refused.
- Success is not audited here. `postLoginTwoFactor` fires `AUTH_LOGIN` once a session exists.
- The send endpoint enforces the cooldown in the service as well as in the route limiter, because it sends mail for unauthenticated callers.
