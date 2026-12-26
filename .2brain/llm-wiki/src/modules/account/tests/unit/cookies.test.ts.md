---
source: src/modules/account/tests/unit/cookies.test.ts
source_sha256: db720872bc794bdd93e2dd8ca3e5e45c92ef700c5c39139ef958501cbfc01330
context_sha256: 1dfd93e90c91979ad391facb321d00a8b897ad32c10180f84b00391d3ae03a16
generated_at: 2026-12-25T00:12:25.742753+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/cookies.test.ts

## Purpose
Unit tests for the auth cookie helpers in `src/kernel/cookies.ts`. They check the cookie flags that decide whether a session can be stolen. The `__Host-session` cookie must be httpOnly. The `isAuth` hint must not be httpOnly. `secure` must be set. Clearing must repeat the same flags as setting, or a logout silently leaves the session cookie in place.

## Key elements
- `makeResponse()`: builds a stub Express `Response` with `cookie` and `clearCookie` as `jest.fn()`. Tests read the recorded `(name, value, options)` calls from these mocks.
- `beforeEach`: calls `setEnvironment` with `NODE_SESSION_TIME_SHORT=3600` and `NODE_TOKEN_ACCESS_TIME=900`. Real values are used so the maxAge assertions exercise the actual token-config wiring.
- `describe('createSessionCookie')`:
  - The first cookie call is `__Host-session`. It is httpOnly, `sameSite: 'lax'`, `path: '/'`, has no `domain`, and has `secure: true`.
  - `secure` stays true when `NODE_ENV` is `production`, unset, or `development`.
  - A given `maxAge` is passed through. Without one, both `maxAge` and `expires` are undefined, which makes it a browser-session cookie.
- `describe('destroySessionCookie')`: `clearCookie('__Host-session', ...)` uses httpOnly, lax and path `/`, and `secure` is true in production.
- `describe('destroyCredentialCookie')`: clears only `__Host-session`, in a single `clearCookie` call, with httpOnly, secure, lax and path `/`. The `isAuth` hint is left alone.
- `describe('the isAuth hint set with the session cookie')`:
  - It is the second `cookie` call, with value `'true'`.
  - It is not httpOnly, and it is lax with path `/`.
  - Its `maxAge` equals the session cookie's, and is undefined when the session cookie has none.
- `describe('the isAuth hint cleared with the session cookie')`: `destroySessionCookie` also calls `clearCookie('isAuth', { path: '/' })`.

## Relationships
- Imports `createSessionCookie`, `destroyCredentialCookie` and `destroySessionCookie` from `src/modules/account/session/cookies.ts`. These are the code under test.
- Imports `asStub` from `tests/support/stub.ts` to type the fake `Response`.
- Imports `setEnvironment` from `tests/support/environment.ts` to set `NODE_ENV` and the session and token time variables per test.

## Notes
- `__Host-` prefix: browsers reject the cookie if it has a `Domain` or lacks `Secure`. The tests therefore expect no domain and `secure: true` in every environment, development included.
- Call order matters: `cookie.mock.calls[0]` is the session cookie and `calls[1]` is `isAuth`.
- `destroyCredentialCookie` is the "dead session" path. It clears the credential alone, and the comments say the restore step removes the hint.
- The explicit `isAuth` `httpOnly` assertion exists so the two cookies are never hardened into each other's role by mistake.
