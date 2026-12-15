---
source: src/modules/account/routes.ts
source_sha256: 539348464942baec1cf437b17cdce20e6195e8ef1f309bce887fc4f71f2dffa5
context_sha256: 11ec0b0171d13485b9f8560315753d71bfcdf55efdc95aaec0df731ec0df84ff
generated_at: 2026-12-14T11:17:28.952709+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/routes.ts

## Purpose
Express router for the account module. It wires the HTTP endpoints for auth (login, signup, refresh, logout), password reset and change, email verification and change, re-authentication, two-factor, sessions, account export/restore/delete, and OAuth links. Each route is composed from rate limiters, auth and step-up guards, and a controller. Another module (`audit-logs`) can mount more routes under the same `/account` prefix. The router is mounted from `./module.ts`.

## Key elements
- `router`: the exported Express `Router`.
- `router.use(getAuth)`: populates `request.authContext` whenever a token is present.
- `router.use(noStore)`: applies to every route, including `GET /account`.
- `callerHasTwoFactor(request)`: true when `request.authContext?.twoFactorArmed` is set. Used as the condition for `requireFreshAuthWhen`.
- `OTP_PROOF`: `{ methods: ['otp'] }`, the proof an armed account must show on identity routes.
- Profile routes: `GET /` (`getAccount`), `PUT /` (`replaceAccount`) and `PATCH /` (`updateAccount`). The PUT and PATCH routes use `uploadLimiter` and an image upload middleware.
- Email change routes: `POST /email-change`, `DELETE /email-change` (`cancelPendingEmail`) and `POST /email-change/resend`.
- `DELETE /`: `deleteAccount`, behind `requireFreshAuth('critical')`.
- `POST /restore`: `postAccountRestore`, public, with the mailed token as the credential.
- Public credential routes:
  - `POST /login` uses `credentialLimiters` and `loginChallengeGate`.
  - `POST /signup` uses `signupLimiters`, `mailRecipientLimiter`, `humanChallengeGate` and `idempotencyKey`.
  - `POST /password/reset` uses `resetRequestLimiters`, `mailRecipientLimiter` and `humanChallengeGate`.
  - `POST /password/reset/confirm` uses `credentialLimiters`.
  - `POST /password/check` uses `passwordCheckLimiters`.
- Signed-in credential routes: `POST /password` (`postPasswordChange`) and `POST /reauth` (`postReauth`), both using `signedInCredentialLimiters`.
- Re-auth routes: `GET /reauth` (`getReauthMethods`) and `POST /reauth/methods/:method/send` (`postReauthMethodSend`, limited by `accountCodeSendLimiter`).
- `POST /refresh`: `getRefreshToken`, behind `requireAllowedOrigin`.
- The file also imports controllers for 2FA, logout, sessions, verification, export, OAuth and session touch. Their route definitions fall beyond the visible portion of the file.

## Relationships
- **Middlewares:**
  - `cache.ts` supplies `noStore`.
  - `origin.ts` supplies `requireAllowedOrigin`.
  - `idempotency.ts` supplies `idempotencyKey`.
  - `human-challenge.ts` supplies `humanChallengeGate`.
  - `upload.ts` supplies the image upload middleware used on `PUT /` and `PATCH /`.
  - `rate-limit.ts` supplies `uploadLimiter`.
- **`@kernel/middlewares/authorizations`:** supplies `getAuth`, `isAuth`, `requireFreshAuth` and `requireFreshAuthWhen`.
- **Local modules:** `./rate-limits` supplies the credential, signup, reset, password-check, MFA and account-code limiters and `loginChallengeGate`. `./mail-budget` supplies `mailRecipientLimiter`.
- **Controllers in `./controllers/`:** each route delegates to one, for example `get-account`, `delete-account`, `delete-email-change`, `delete-session`, `delete-oauth-link`, `get-2fa`, `get-account-export` and `get-oauth-callback`. The router holds no business logic.

## Notes
- `noStore` is mounted once at router level so new routes can't forget it. `setCache` replaces the `Cache-Control` header that `noStore` sets. For that reason `noStore` marks the response and `setCache` refuses to run on a marked one.
- Middleware order is deliberate. On `/password` and `/reauth`, `isAuth` runs before `signedInCredentialLimiters`, so the budget is per account. The request body names no account.
- Step-up guards:
  - Email change and delete require a fresh session at the `sensitive` and `critical` tiers respectively.
  - Both also demand an `otp` proof when a second factor is armed.
  - `POST /password` requires fresh auth only for accounts with a second factor.
  - `GET /reauth` and the reauth send route are deliberately not fresh-guarded, since they are how a session gets fresh.
- The module header says `DELETE /sessions` and `DELETE /sessions/:sessionId` also require fresh auth. Those route definitions fall outside the visible portion.
- Signup and password-reset use dedicated limiters (`signupLimiters`, `resetRequestLimiters`) because they answer success, and `credentialLimiters` skips successful requests. `loginChallengeGate` and `humanChallengeGate` are the third rung of the abuse defence and are off by default.
- Signup is JSON only, with no upload middleware. The avatar is set afterwards through `PATCH /account`.
- `POST /refresh` is a POST that checks the origin, because the cookie alone authenticates it.
