---
source: src/modules/account/controllers/get-oauth-callback.ts
source_sha256: e43c7dfb42d7ce694f262b5b91d3df68af80335bcc5220ba488bc7f9f9a38fdc
context_sha256: 95ecc77c511f1bfc1d8a52a862d2d829c2ffa5741e5a13c9fa5b915d12a110dd
generated_at: 2026-12-29T06:16:56.113194+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-oauth-callback.ts

## Purpose
Express controller for `GET /account/oauth/:provider/callback`, the URL a provider's consent screen redirects the browser back to. It validates the CSRF `state` and PKCE verifier, exchanges the code for an identity, then either links the identity to an already signed-in account or finds or creates the account and begins a login. Callers only see three kinds of outcome. An unknown provider gets a 404. A bad `state` or verifier gets a 400. Everything else is a 302 to the paired frontend, with `?error=<code>` on failure.

## Key elements
- **`getOAuthCallback(request, response)`** is the exported handler. It resolves the provider from `request.params.provider` (lowercased) and runs the flow below.
- **`clearOAuthCookies`** destroys all five single-attempt cookies: state, verifier, continue, locale and link. It runs on every outcome.
- **`signedInSession`** resolves the session cookie through `resolveCookie` and returns the `AuthContext`, or `undefined` if there is no live session. It reads the cookie explicitly because in `jwt` mode the global middleware doesn't populate the caller from a cookie.
- **Inner helpers**
  - `savedLocale` reads the locale cookie and returns it only if `isLocaleTag` accepts it.
  - `recordFailureAndClear` calls `accountService.recordOAuthFailure`, increments `authOauthTotal` with status `failure`, and clears the cookies.
  - `failToFrontend` sets `request.credentialAttemptFailed = true`, calls `recordFailureAndClear`, then 302s to `oauthFrontendCallbackUrl(reason, …)`.
- **Flow, in order**
  1. An unknown provider gets a 404.
  2. A `state` that doesn't match its cookie (`stateMatches`) records `invalid_state` and returns 400.
  3. `continue` is read only after `state` is trusted. It is kept only if `isSameOriginPath` accepts it.
  4. A missing or empty verifier cookie records `invalid_verifier` and returns 400. It never proceeds without PKCE.
  5. `query.error` redirects with `access_denied`. A missing `code` redirects with `provider_error`.
  6. `provedAt = Date.now()` is captured as the step-up clock.
  7. **Connect branch**, taken when the link cookie is present:
     - It calls `provider.exchangeCode`, then `signedInSession`, then `linkProviderToSignedInAccount`, passing the session's `sessionEpoch`.
     - On success it records `success`, clears cookies, and redirects with `continueTo`, the saved locale and the provider name.
     - `OAuthIdentityTakenError` maps to `already_linked`. `OAuthLinkExpiredError` maps to `link_expired`. `OAuthAccountUnavailableError` maps to `provider_error`. Any other error is logged with `logger.error` and also maps to `provider_error`.
  8. **Login branch**: `exchangeCode`, then `loginOrCreateFromOAuth(provider.name, identity, context)`, which returns `{ user, outcome }`.
     - If the user has no `twoFactorEnabledAt` and `isRestorable(user)` is true, it builds `buildDeletionPending`, sets a deletion challenge cookie, records `deletion_pending`, and redirects via `oauthFrontendDeletionCallbackUrl`.
     - Otherwise it goes to `issueSession(request, response, user.id, …)`. That call is cut off in the visible source, so this page doesn't describe the rest of the flow.

## Relationships
- **`../oauth/providers`**: `resolveOAuthProvider` supplies the provider, whose `exchangeCode` performs the code-for-identity exchange.
- **`../oauth/state`**: provides `stateMatches`, the `destroy*Cookie` helpers, the cookie name constants, and the `isSameOriginPath` and `isLocaleTag` validators.
- **`../oauth/config`**: builds the callback and frontend redirect URLs (plain, MFA and deletion variants) and defines the `OAuthCallbackError` type.
- **`../oauth/mfa-redirect`** and **`../oauth/deletion-redirect`**: `createMfaChallengeCookie` and `createDeletionChallengeCookie` set the challenge cookies for those redirects. The MFA one is imported along with `buildLoginChallenge`, but its use is not visible in the shown portion.
- **`../services`**, **`../services/oauth`**, **`../services/deletion-sign-in`** and **`../services/two-factor-challenge`**: supply `accountService`, the OAuth error classes, link and login-or-create, the deletion-pending builder, and the login challenge builder.
- **`../session/*`**: `issueSession`, `recordLoginSuccess`, `rememberDevice` and `StaleProofError` are imported for the session-minting path.
- **`../metrics`**: `authOauthTotal` counts outcomes by provider and status.
- **`../domain/epoch`**: `epochOf` is imported, but its use is not in the visible portion.
- **`@kernel/authentication`** and **`@kernel/cookies`**: `resolveCookie` and `readSessionCookie` resolve the signed-in session.
- **`@infrastructure/http/*`**: `callerContextOf` (request), `cookieOf` (cookies) and `rejectResponse` (response).
- **`@infrastructure/i18n`**: `t` supplies the localized error messages.
- **`@infrastructure/adapters/logger`**: logs unexpected connect failures.
- **`@modules/users`**: `isRestorable` detects accounts in the deletion grace period.

## Notes
- Failures after the `state` check redirect to the frontend instead of returning JSON, because the browser is mid-navigation.
- `failToFrontend` sets `credentialAttemptFailed` because a 302 would otherwise look like success to the credential budgets.
- Cookies are client-writable. `continue` and the locale are re-validated before use, and `continue` is read only after `state` is trusted, so a forged callback can't pick the landing page.
- A connect attempt never signs anyone in. It links to the account behind the link cookie and uses the session's own epoch, since no auth middleware runs on this route.
- A second factor armed on the account also applies to OAuth login. A provider alone must not stand in for it.
- The `logger.error` call is wrapped in `// Stryker disable all` and `// Stryker restore all` comments, which exclude it from mutation testing.
- The handler sets no access token. The frontend's `POST /account/refresh` bootstrap mints it.
