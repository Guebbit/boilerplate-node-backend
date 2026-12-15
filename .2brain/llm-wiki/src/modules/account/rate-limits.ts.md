---
source: src/modules/account/rate-limits.ts
source_sha256: 974b2850a1e71c65184787d41034de48fe5e389d308b2cfc17bee655650d9e02
context_sha256: bfaa53e32cca7835d647539c776a4c0fd64ff67991c052aad9b0e5ce02945f36
generated_at: 2026-12-14T11:17:07.426942+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/rate-limits.ts

## Purpose
Defines the account module's rate-limit budgets as data (`RateLimitBudget`) and turns them into Express middleware arrays through the shared `buildRateLimiter` factory. It covers credential-guessing defence, Sybil-shaped budgets spent by success (signup, reset requests), the password-strength check, and MFA challenge budgets. The numeric limits come from `./rate-limits.generated` (`accountRateLimitData`). This file adds keying, skip rules and success semantics on top of them.

## Key elements
- `credentialLimiters` — middleware array for public credential routes (login, token confirms, second-factor login, OAuth). It holds a per-account identity limiter followed by the shared device, address and address-block limiters. Only failures count (`skipSuccessfulRequests`).
- `signedInCredentialLimiters` — the same shape for routes that run `isAuth` first (e.g. `POST /account/password`, `/reauth`). The per-account bucket is keyed by `ACCOUNT_KEYING` (the signed-in account), never by a body field.
- `loginChallengeGate` — middleware that calls `humanChallengeGate` once the identity budget or the address-block budget is at least 50% spent (`CHALLENGE_AFTER_BUDGET_SPENT`). Otherwise it calls `next()`.
- `passwordCheckLimiters` — per-address and per-block budgets for `POST /account/password/check`. Every request counts, because the route can trigger outbound HIBP lookups.
- `signupLimiters` — identity (submitted email), address and block budgets. Success counts too, so Sybil signups spend them.
- Reset-request budgets (`RESET_IDENTITY_BUDGET`, `RESET_ADDRESS_BUDGET`, …) are keyed the same way as signup. The module doc names them `resetRequestLimiters`, but the shown part of the file stops before that export.
- `mfaChallengeLimiter` and `mfaSendLimiter` — named in the module doc. Their definitions are not in the portion shown.
- Private budget constants (`CREDENTIAL_IDENTITY_BUDGET`, `CREDENTIAL_DEVICE_BUDGET`, `CREDENTIAL_ADDRESS_BUDGET`, `CREDENTIAL_BLOCK_BUDGET`, `SIGNED_IN_CREDENTIAL_BUDGET`, and others) spread the generated data and add `keyedBy`, `keyGenerator`, `skip` and related options.
- `namesAnAccount` and `credentialAttemptSucceeded` — helpers for the identity `skip` rule and the address and block `requestWasSuccessful` rule.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts` supplies `buildRateLimiter`, the keying helpers and labels (`identityOf`, `addressBlockOf`, `KEYED_BY_*`, `ACCOUNT_KEYING`), and the readers `rateLimitInfoOf` and `priorHits`.
- `src/infrastructure/http/middlewares/human-challenge.ts` supplies `humanChallengeGate`, which `loginChallengeGate` delegates to.
- `src/modules/account/session/device-cookie.ts` supplies `holdsDeviceCookie` and `presentsFailingDeviceCookie`. A valid device cookie excuses the identity budget. A failing cookie spends the device budget.
- `src/modules/account/oauth/mfa-redirect.ts` supplies `readMfaChallengeCookie`, which the MFA limiters use.
- `src/modules/account/mail-budget.ts` supplies `MAIL_RECIPIENT_BUDGET`. The signup doc notes that the canonical-mailbox budget in `mail-budget.ts` bounds `+tag` variants.
- `src/infrastructure/security/pseudonymise.ts` supplies `pseudonymise`, used for the submitted-account keys.
- `src/types/rate-limit-budget.ts` (exported via `src/types/index.ts`) defines `RateLimitBudget`.
- Tests: `src/modules/account/tests/unit/rate-limits.test.ts`, `src/modules/account/tests/integration/auth-hardening.test.ts`, `src/modules/account/tests/integration/identity-rate-limit.test.ts` and `src/modules/account/tests/integration/device-cookie-budget.test.ts`.

## Notes
- The identity and block limiters use their own `requestPropertyName` (`credentialIdentityRateLimit`, `credentialBlockRateLimit`). Chained limiters would otherwise overwrite each other's info, and `loginChallengeGate` needs to read both.
- The device, address and block limiters are built once and shared (`SHARED_CREDENTIAL_LIMITERS`). An address or block therefore spends one counter whichever route it fails on.
- The identity budget is skipped when the body names no email or username, so token-only confirms don't share a bucket per /24. It is also skipped when the request holds a device cookie.
- Redirected OAuth failures count through `request.credentialAttemptFailed`. Without that flag they would be refunded as 302s.
- The limiters are exported as arrays so a route cannot apply only part of the set.
- Signup keys on the submitted string, so a `+tag` gets a fresh identity bucket. The address, block and canonical-mailbox budgets still bound it.
- A stolen session that exhausts the signed-in budget also locks out the owner's other sessions. The workaround is a fresh login.
- During a Redis outage, `budgetMostlySpent` reads the in-memory fallback's counts (`failoverStore`). Missing rate-limit info reads as "not yet spent".
