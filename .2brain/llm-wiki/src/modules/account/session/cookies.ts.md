---
source: src/modules/account/session/cookies.ts
source_sha256: 376873593144dc24907b7855d8ea431c567ce8a06e48db2e8fb182cf3515d60b
context_sha256: 121ddc397a836558e68841dd79f06f93a0b0556f620ac01100de3b10158c0f83
generated_at: 2026-12-25T00:03:31.739433+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/cookies.ts

## Purpose
HTTP cookie creation and destruction for account sessions, kept separate from how a session is stored. It manages two cookies: `__Host-session` (the credential: the refresh token in `jwt` mode, the session id in `cookie` mode) and `isAuth` (a non-secret UI hint so the client shell can render the right chrome before its first request returns).

## Key elements
- `hostCookieOptions()` (exported): returns the flags for host-bound credential cookies. These are `httpOnly`, `sameSite: 'lax'`, `path: '/'` and `secure: true` in every environment, because the `__Host-` prefix requires `Secure`.
- `createSessionCookie(response, credential, maxAgeMs?)` (exported): sets the `SESSION_COOKIE` with `hostCookieOptions()` and the given `maxAge`. It also sets the `isAuth` hint cookie with the same lifetime. If `maxAgeMs` is `undefined`, the cookie lasts only for the browser session.
- `destroyCredentialCookie(response)` (exported): clears only the credential cookie, using the flags it was set with. The `isAuth` hint stays.
- `destroySessionCookie(response)` (exported): clears the credential cookie and the `isAuth` hint.
- `secureCookieOptions()` (private): the shared base flags. `secure` is `!isRelaxedEnvironment()`. It is a function so `NODE_ENV` is read on each call, not frozen at import time.
- `createLoggedCookie` / `destroyLoggedCookie` (private): set and clear the `isAuth` cookie. This cookie has no `httpOnly` or `secure`, uses `sameSite: 'lax'` and `path: '/'`, and its value is `'true'`.

## Relationships
- Imports `SESSION_COOKIE` from `src/kernel/cookies.ts`.
- Imports `isRelaxedEnvironment` from `src/infrastructure/runtime/config.ts` to decide the base `secure` flag.
- The session strategies (`cookie-strategy.ts`, `jwt-strategy.ts`) and `resolver.ts` sit alongside it in the session module. `device-cookie.ts` and the OAuth files (`state.ts`, `mfa-redirect.ts`, `deletion-redirect.ts`) are named in the source as using `hostCookieOptions` for their host-bound cookies.
- The account controllers (`delete-account`, `delete-session`, `get-refresh-token`, `post-logout`, `post-logout-everywhere`, `post-reset-confirm`) are graph neighbors. They are presumably the callers that set or clear the session cookies, but the file does not show this.

## Notes
- The flags on a clear must match those used when the cookie was set. A browser matches a clear by path, domain and attributes, not by name alone.
- A rotated token passes its own remaining lifetime as `maxAgeMs`, copied from the token it replaced. A configured tier is not used.
- For a browser-session cookie (`maxAgeMs` undefined), the session's server-side TTL is still the real limit.
- A dead credential is cleared alone with `destroyCredentialCookie`. The `isAuth` hint stays until the frontend's restore fails and removes it, with a "session expired" notice.
- The `__Host-` prefix forces `Secure` in every environment. Browsers accept this from `http://localhost`, but a LAN-IP dev setup over plain HTTP would need HTTPS or a hostname.
- More detail on each flag is in `docs/modules/account-sessions.md#the-cookie-flag-by-flag`.
