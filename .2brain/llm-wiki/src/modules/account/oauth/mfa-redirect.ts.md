---
source: src/modules/account/oauth/mfa-redirect.ts
source_sha256: f23ed565a0c52cf84d9c5cec371ed2f8c3f1bfefe3bb7c59889e036e13bd002c
context_sha256: 4a2ee930050f677aa235a912a234af8926c4fca8ba0854f8a7b14bab96801a5b
generated_at: 2026-12-29T06:19:24.012451+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/mfa-redirect.ts

## Purpose
Manages the single cookie that carries an OAuth login's 2FA challenge across the provider's redirect. The challenge from `buildLoginChallenge` is kept in a cookie instead of the URL. A live credential in the query string would end up in browser history and `Referer` headers, which the federated-login defence rules out. The cookie lets password-originated and OAuth-originated logins share the same two 2FA endpoints.

## Key elements
- `createMfaChallengeCookie(response, challenge, expiresAt)` sets the challenge cookie through `setHostCookie`. `maxAge` is the time left until the challenge's own `expiresAt` (ISO 8601), floored at 0. It is not a fixed value, because a delivered method's challenge lives twice as long as a device one's.
- `destroyMfaChallengeCookie(response)` clears the cookie using `hostCookieOptions()`. It is called once the challenge is spent, whether it succeeded or failed.
- `readMfaChallengeCookie(request)` returns the cookie value, or `undefined` if none was set. It reads through `cookieOf`.
- `MFA_CHALLENGE_COOKIE` (module-private) is the cookie name, taken from `cookieData.oauthMfaChallenge.name` in the generated cookie data.

## Relationships
- `src/infrastructure/http/cookies.ts` supplies `cookieOf`, which reads the cookie. The cookie name comes from its generated companion, `cookies.generated`.
- `src/modules/account/session/cookies.ts` supplies `setHostCookie` and `hostCookieOptions` for setting and clearing the cookie.
- `get-oauth-callback.ts` is the callback whose redirect response receives the cookie.
- `post-login-2fa.ts` and `post-login-2fa-send.ts` (`POST /account/login/2fa` and `.../2fa/send`) read the cookie when their body omits `challenge`.
- `rate-limits.ts` and `tests/unit/cookies.test.ts` are graph neighbors. This file shows no direct interaction with the rate limits. The test file's coverage of this cookie is not visible here.

## Notes
- On the OAuth path the challenge is never sent to the client in a response body. The cookie is the only way it reaches the 2FA endpoints.
- The cookie is described as single-attempt. Callers are expected to destroy it once the challenge is spent.
- See `docs/understand/defences/authentication.md#federated-login` for the underlying design rationale.
