---
source: src/modules/account/oauth/state.ts
source_sha256: 786a025fb2a1dbab7faf7146cab5760e8ef273e7eff00c172ea4fad4c05cdc5a
context_sha256: ea8022755cebd43b0ad7c4bb35e03c2e3bb00a6b267d17be3b8a2b140be5647a
generated_at: 2026-12-29T06:20:12.331516+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/state.ts

## Purpose
Owns the short-lived, per-attempt cookies an OAuth login needs before the browser leaves for the provider, plus the helpers that mint and validate their values. The cookies are `state` (a double-submit CSRF token, with no server-side session), the PKCE `verifier`, the saved `continue` path, and the saved `locale`. A connect-attempt `link` cookie is also handled. Neither `state` nor `verifier` needs a new server secret. `continue` and `locale` are untrusted input, so they are validated both when saved and when read back.

## Key elements
- **Cookie name constants**: `OAUTH_STATE_COOKIE`, `OAUTH_VERIFIER_COOKIE`, `OAUTH_CONTINUE_COOKIE`, `OAUTH_LOCALE_COOKIE` and `OAUTH_LINK_COOKIE`. All come from `cookieData` in `@infrastructure/http/cookies.generated`. All five share one TTL, `cookieData.oauthState.maxAgeMs`.
- **`generateOAuthState(provider)`**: returns `<provider>.<32 hex chars>` (128 random bits), so the token is bound to the provider it was issued for.
- **`generateCodeVerifier()`**: 32 random bytes, base64url-encoded (43 characters, RFC 7636 §4.1).
- **`codeChallengeOf(verifier)`**: the S256 PKCE challenge, a base64url SHA-256 of the verifier.
- **`createStateCookie` / `destroyStateCookie`**, **`createVerifierCookie` / `destroyVerifierCookie`**, **`createLinkCookie` / `destroyLinkCookie`**, **`createContinueCookie` / `destroyContinueCookie`**, **`createLocaleCookie` / `destroyLocaleCookie`**: set and clear each of the five cookies. They use `setHostCookie` and `hostCookieOptions()`. The `continue` and `locale` setters expect values that are already validated.
- **`stateMatches(provider, cookieValue, queryValue)`**: true only if the cookie is a string, equals the query value, and starts with `<provider>.`. It uses a plain comparison, not a constant-time one.
- **`isSameOriginPath(value)`**: type guard for relative same-origin paths. The value must start with `/`. It is resolved with WHATWG `URL` against a placeholder origin, and both the origin and the pathname must be unchanged. This rejects absolute URLs, `//host`, `/\host` and dot-segment tricks. Query and hash are kept as given.
- **`isLocaleTag(value)`**: type guard for a loose BCP 47 shape (2–3 letters, then up to three 2–8 character alphanumeric subtags). It does not check that the locale is actually served.

## Relationships
- **`session/cookies.ts`**: supplies `setHostCookie` and `hostCookieOptions`, which every create/destroy function here uses. The `__Host-` prefix prevents sibling subdomains from planting these cookies.
- **`controllers/get-oauth-start.ts`** and **`controllers/post-oauth-link-start.ts`**: the start flows. They mint state and verifier and set the cookies. The start controller validates `continue` and `locale` before saving them. The link-start flow uses the link cookie.
- **`controllers/get-oauth-callback.ts`**: the callback. It checks `stateMatches`, re-validates `continue` and `locale` read from cookies, and clears the cookies on both success and failure.
- **`tests/unit/oauth-state.test.ts`**, **`tests/unit/cookies.test.ts`** and **`tests/unit/scenarios/oauth-providers.test.ts`**: unit and scenario tests that cover this module's behavior and its cookie handling.

## Notes
- Cookies are client-writable, so `isSameOriginPath` and `isLocaleTag` are applied twice, once at start and again at the callback.
- Every `destroy*Cookie` is meant to be called at the same points as `destroyStateCookie`, which is after a callback has used the cookies, whether it succeeded or failed.
- Despite the module doc, `OAUTH_LINK_COOKIE` is set only when a signed-in account is connecting a provider. It holds an `oauth-link` token.
- The comment on `isSameOriginPath` says it mirrors the frontend's own `isSameOriginPath` check, so the two rules should be kept in step.
- Background is in `docs/understand/defences/authentication.md#federated-login`.
