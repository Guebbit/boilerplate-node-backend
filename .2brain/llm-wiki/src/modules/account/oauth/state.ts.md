---
source: src/modules/account/oauth/state.ts
source_sha256: be40836236e377697e22bab9fc1075d56f2db52f0e809f8a4841278922db0fe2
context_sha256: c066ff15732aaed4baeb4e6cbe34b0db04ba15cf74d775a02d8c6449415aa2ef
generated_at: 2026-12-14T11:16:16.802217+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/state.ts

## Purpose
Owns the short-lived, per-attempt cookies an OAuth login needs before the browser leaves for the provider: the CSRF `state` (a double-submit cookie, not a server-side session), the PKCE `verifier`, the saved `continue` path, the saved `locale`, and a connect-attempt "link" cookie. It also holds the validators for the two untrusted values (`continue`, `locale`). Neither `state` nor `verifier` needs a new server secret.

## Key elements
- **Cookie name constants**: `OAUTH_STATE_COOKIE`, `OAUTH_VERIFIER_COOKIE`, `OAUTH_CONTINUE_COOKIE`, `OAUTH_LOCALE_COOKIE` and `OAUTH_LINK_COOKIE`. All are taken from the generated `cookieData`.
- **`generateOAuthState()`**: 16 random bytes as hex (128 bits).
- **`generateCodeVerifier()`**: 32 random bytes as base64url, which gives 43 characters per RFC 7636 §4.1.
- **`codeChallengeOf(verifier)`**: the S256 PKCE transform, a SHA-256 hash as base64url.
- **`create*Cookie` / `destroy*Cookie`**: a set/clear pair for each of state, verifier, link, continue and locale. All use the shared `oauthCookieOptions()`.
- **`stateMatches(cookieValue, queryValue)`**: true only if both values are strings, the cookie value is non-empty, and the two are equal. It is a plain comparison.
- **`isSameOriginPath(value)`**: a type guard that accepts only relative same-origin paths. It resolves the value against a placeholder origin and requires the origin to be unchanged and the pathname to equal the path as written. This rejects absolute URLs, `//host`, `/\host` and dot-segment tricks.
- **`isLocaleTag(value)`**: a type guard for a BCP 47-shaped tag, matched by the regex `LOCALE_TAG`. It is deliberately looser than the set of supported locales.

## Relationships
- **`../session/cookies`** (`src/modules/account/session/cookies.ts`): supplies `hostCookieOptions()`, which this file extends with the OAuth cookie TTL.
- **`get-oauth-start.ts`, `post-oauth-link-start.ts`**: the start-side controllers. These are the places where the state, verifier and other cookies are minted for an attempt. The link-start controller is the one tied to the link cookie.
- **`get-oauth-callback.ts`**: the callback controller. It checks `stateMatches`, re-validates the saved `continue` and `locale` values, and clears the cookies.
- **`oauth-state.test.ts`, `oauth-providers.test.ts`, `oauth-fake.ts`**: the unit tests and the scenario test double that exercise or depend on these helpers.

## Notes
- The `__Host-` cookie prefix, applied through `hostCookieOptions()`, is what stops a sibling subdomain from planting both halves of the double-submit check.
- `isSameOriginPath` and `isLocaleTag` run twice: at the start controller on the query param, and again at the callback on the cookie. A cookie is client-writable, so it is never trusted on its value alone.
- `createContinueCookie` and `createLocaleCookie` are documented as only ever being called with values that have already been validated. The functions do not validate them.
- Every `destroy*Cookie` is expected to be called wherever `destroyStateCookie` is, on both success and failure callbacks. The link cookie is a connect-attempt cookie, present only when a signed-in account is linking a provider.
- The TTL is meant to be minutes-scale: long enough to pick a provider account, short enough to bound reuse.
- Each destroy function passes the same options as its create function, including `maxAge`, to `clearCookie`.
