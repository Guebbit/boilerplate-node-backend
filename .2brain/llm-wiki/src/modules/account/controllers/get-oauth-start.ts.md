---
source: src/modules/account/controllers/get-oauth-start.ts
source_sha256: dd9632f3fc8c17cbfe66f6b2059c7ba7ebbb72d131e74c49f1d50a96de48323c
context_sha256: a7e8752f32eee3935ff913253c7c174c9dc4c29ec45ab5b949e3f359b046e40d
generated_at: 2026-12-29T06:17:02.923636+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-oauth-start.ts

## Purpose
Controller for `GET /account/oauth/:provider`. It starts an OAuth login by setting the cookies the callback needs, then answering with a 302 redirect to the provider's consent screen. This is the one route in the module that returns a redirect instead of a JSON envelope.

## Key elements
- **`getOAuthStart(request, response)`**: the only export, an Express handler. In order, it:
  1. Resolves the provider from `:provider`, lowercased, via `resolveOAuthProvider`. If there is no match, it calls `rejectResponse` with 404 and the localized message `account.oauth.unknown-provider`.
  2. Generates the CSRF `state` with `generateOAuthState(provider.name)` and sets it as a cookie.
  3. Generates a PKCE code verifier and sets it as a cookie.
  4. If `?continue=` passes `isSameOriginPath`, saves it as a cookie.
  5. If `?locale=` passes `isLocaleTag`, saves it as a cookie.
  6. Builds `provider.authorizeUrl(state, oauthRedirectUri(provider.name), codeChallengeOf(verifier))` and calls `response.redirect(302, ...)`.

## Relationships
- `src/modules/account/oauth/providers/index.ts`: `resolveOAuthProvider` supplies the provider object. That object has `name` and `authorizeUrl`.
- `src/modules/account/oauth/state.ts`: supplies the state and verifier generators, `codeChallengeOf`, the four cookie creators (state, verifier, continue, locale), and the validators `isSameOriginPath` and `isLocaleTag`.
- `src/modules/account/oauth/config.ts`: `oauthRedirectUri` gives the callback URL for the provider.
- `src/infrastructure/http/response.ts`: `rejectResponse` sends the 404 for an unknown provider.
- `src/infrastructure/i18n/index.ts`: `t()` translates the 404 message.
- `src/modules/account/routes.ts`: the route table that mounts this handler.
- `src/infrastructure/i18n/context.ts`: no direct use is visible in this file.

## Notes
- An unknown provider is rejected with an explicit 404 on purpose. A deployment that never configured a provider must not appear to support it.
- An invalid or missing `continue` or `locale` value is dropped silently, not rejected. The route only answers browser navigations, so there is nowhere to show a JSON error.
- `locale` is saved so that a visitor on a page such as `/it/login` returns in Italian.
- The verifier is stored in a cookie, and only its derived challenge is sent to the provider.
