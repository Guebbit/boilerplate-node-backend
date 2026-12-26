---
source: src/modules/account/controllers/get-oauth-callback.ts
source_sha256: 505cde0c5c4ea6a76b4bc2d7424c40fb8631afc6c5df08d72a5450af1e457bd7
context_sha256: 95ecc77c511f1bfc1d8a52a862d2d829c2ffa5741e5a13c9fa5b915d12a110dd
generated_at: 2026-12-24T23:52:11.379686+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-oauth-callback.ts

## Purpose
Express controller for `GET /account/oauth/:provider/callback`, the URL a provider's consent screen redirects the browser back to. It validates the CSRF `state`, exchanges the authorization code (with PKCE), then either links the identity to a signed-in account or logs in or creates an account. Only three outcomes reach the caller directly: a 404 for an unconfigured provider, a 400 for a bad state or verifier, or a 302 to the frontend. Other failures redirect to the frontend with `?error=<code>`, because the browser is mid-navigation and cannot read a JSON body.

## Key elements
- **`getOAuthCallback(request, response)`** (exported): the handler. Its flow is:
  - Resolve the provider from `request.params.provider`, lowercased. An unknown provider gets a 404.
  - Check `stateMatches` against the state cookie. A mismatch records an `invalid_state` failure and returns a 400.
  - Read the saved `continue` path. It is used only if `isSameOriginPath` accepts it, and only after `state` is trusted.
  - Require a non-empty PKCE verifier cookie. A missing one gives a 400 `invalid_verifier` and never falls back to exchanging the code without PKCE.
  - A provider `error` query becomes `access_denied`. A missing `code` becomes `provider_error`.
  - Record `provedAt = Date.now()` as the step-up clock.
  - **Connect branch:** if the link cookie is present, call `provider.exchangeCode`. Then resolve the signed-in session and call `linkProviderToSignedInAccount`. On success it increments the success metric, clears the cookies and redirects to the frontend with the continue path and provider name. The following errors map to frontend error codes:
    - `OAuthIdentityTakenError` becomes `already_linked`.
    - `OAuthLinkExpiredError` becomes `link_expired`.
    - `OAuthAccountUnavailableError` becomes `provider_error`.
    - Any other error is logged and becomes `provider_error`.
  - **Login branch:** call `exchangeCode`, then `loginOrCreateFromOAuth`.
    - If the user has no `twoFactorEnabledAt`, a restorable (deletion-grace) user gets `buildDeletionPending`, a deletion challenge cookie and a deletion-specific frontend redirect. Otherwise `issueSession` is called with `amr: [provider.name]` and `provedAt`.
    - The rest of the login branch is not covered here.
- **`clearOAuthCookies`**: destroys all five single-attempt cookies (state, verifier, continue, locale, link). It runs at every outcome.
- **`signedInSession`**: resolves the `AuthContext` from the session cookie via `readSessionCookie` and `resolveCookie`, or returns `undefined`.
- **Inner helpers:**
  - `savedLocale`: reads the locale cookie, which is re-validated with `isLocaleTag`.
  - `recordFailureAndClear`: calls `accountService.recordOAuthFailure`, increments the `failure` metric and clears the cookies.
  - `failToFrontend`: sets `request.credentialAttemptFailed = true`, calls `recordFailureAndClear` and does a 302 to `oauthFrontendCallbackUrl(reason, …)`.

## Relationships
- **Infrastructure:**
  - `http/response` (`rejectResponse`), `http/request` (`callerContextOf`) and `http/cookies` (`cookieOf`) handle the HTTP side.
  - `i18n` (`t`) supplies the 404 and 400 messages.
  - `adapters/logger` logs unexpected connect failures.
- **Kernel:**
  - `kernel/authentication` (`resolveCookie`) and `kernel/cookies` (`readSessionCookie`) resolve the signed-in session.
- **OAuth helpers:**
  - `oauth/providers` supplies `resolveOAuthProvider`.
  - `oauth/state` supplies the cookie names, `stateMatches`, the `destroy*Cookie` helpers and the path and locale validators.
  - `oauth/config` builds the callback and frontend redirect URLs and defines the `OAuthCallbackError` type.
  - `oauth/mfa-redirect` and `oauth/deletion-redirect` supply the challenge-cookie creators. The visible code uses `createDeletionChallengeCookie`.
- **Account module:**
  - `metrics` supplies `authOauthTotal`, which is incremented per provider and status.
  - `domain/epoch` supplies `epochOf`, which is imported. Its use is not visible in the shown portion.
  - The `../services` modules supply the OAuth service calls and error classes.
  - The `../session` modules supply `issueSession`, `recordLoginSuccess` and `rememberDevice`.

## Notes
- Cookie values are client-writable, so `continue`, locale and the verifier are re-validated on read. `continue` is read only after `state` passes, so a forged callback cannot choose the redirect target.
- A frontend 302 would otherwise look like a success to the credential-attempt budgets, so `failToFrontend` sets `credentialAttemptFailed` explicitly.
- In `jwt` mode the global middleware does not populate the caller from the session cookie, because that cookie is a refresh token there. The connect branch therefore resolves the session itself and passes its `sessionEpoch` into the context.
- The callback mints no access token. The frontend's `POST /account/refresh` bootstrap does that after landing.
- Per the in-code comment, 2FA applies to OAuth logins too, so a provider alone cannot replace a second factor the owner turned on.
- The `logger.error` call is wrapped in `Stryker disable/restore` markers for mutation testing.
