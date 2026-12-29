---
source: src/modules/account/session/cookies.ts
source_sha256: 04077fbe7bdd61b5fddb85ba47a914510cf16dc55be9273b118a26e40caa4785
context_sha256: 034f5d4d3842e3b979ab0692d5f77406cfe61fa29dd8f49476e3a47613864a52
generated_at: 2026-12-29T06:25:14.252175+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/cookies.ts

## Purpose
Cookie service for the account module. It creates and destroys the HTTP cookies that carry a session, independent of how the session is stored. Two cookies do the work. `__Host-session` holds the credential: the refresh token in `jwt` mode, or the `ses_…` session id in `cookie` mode. `__Host-isAuth` is a non-secret hint that lets the client shell render the right UI before its first request returns. The flag-by-flag rationale is in `docs/modules/account-sessions.md#the-cookie-flag-by-flag`.

## Key elements
- `hostCookieOptions()` returns the flags shared by every host-bound cookie: `httpOnly`, `secure`, `sameSite: 'lax'` and `path: '/'`. It is exported so callers can clear a cookie with matching attributes. Use `setHostCookie` to set one.
- `setHostCookie(response, secretName, value, maxAgeMs?)` sets one `__Host-` cookie with those flags. `httpOnly` and `secure` are written out again after the spread because CodeQL does not follow spreads. An `undefined` `maxAgeMs` produces a browser-session cookie.
- `createSessionCookie(response, credential, maxAgeMs?)` sets the credential cookie (`SESSION_COOKIE`) and, with the same lifetime, the `isAuth` hint.
- `destroyCredentialCookie(response)` clears only the credential cookie and leaves the `isAuth` hint in place.
- `destroySessionCookie(response)` clears both the credential cookie and the hint.
- `createLoggedCookie` and `destroyLoggedCookie` are module-private. They set and clear the script-readable `isAuth` cookie, using the name from `cookieData.isAuth.name`. The cookie has no `httpOnly`, but it does have `secure`, `sameSite: 'lax'` and `path: '/'`.

## Relationships
- Imports `SESSION_COOKIE` from `src/kernel/cookies.ts` for the credential cookie's name.
- Imports `cookieData` from `@infrastructure/http/cookies.generated` for the `isAuth` cookie name.
- Its helpers are exposed for reuse. The doc comment on `setHostCookie` says it is the only place this module sets a cookie that scripts must not read, and it names the session cookie, the device cookie and the OAuth cookies. Neighbors such as `device-cookie.ts` and the `oauth/` files (`state.ts`, `mfa-redirect.ts`, `deletion-redirect.ts`) are in that group, but the file itself does not show their call sites.
- The session strategies (`cookie-strategy.ts`, `jwt-strategy.ts`) and `resolver.ts` sit beside this file. The comments say the file is decoupled from the session-keeping mode. The credential is a refresh token in `jwt` mode and a session id in `cookie` mode.
- The controllers (`delete-account.ts`, `delete-session.ts`, `get-refresh-token.ts`, `post-logout.ts`, `post-logout-everywhere.ts`, `post-reset-confirm.ts`) are graph neighbors that use this file. The file does not show which exports each one calls.
- `tests/unit/cookies.test.ts` is the unit test for this file.

## Notes
- A browser matches a clear by path, domain and attributes, not by name alone. Destroy functions must therefore use the same flags as the matching create, which is why `hostCookieOptions` is exported.
- `Secure` is set in every environment. Browsers accept it from `http://localhost`, but a LAN-IP dev setup over plain HTTP needs HTTPS or a hostname that is not an address.
- A dead credential is cleared alone with `destroyCredentialCookie`. The `isAuth` hint stays until the frontend's restore fails and removes it, along with the "session expired" notice.
- A rotated token passes its own remaining lifetime as `maxAgeMs`, copied from the token it replaced, rather than a configured tier. The server-side session TTL remains the real limit.
- The `secretName` parameter has that name on purpose. CodeQL uses the word "secret" to recognize a cookie that needs protecting, and it reports the call if `httpOnly` or `secure` is dropped.
