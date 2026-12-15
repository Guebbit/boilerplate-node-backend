---
source: tests/integration/journeys/social-login-with-a-second-factor.test.ts
source_sha256: 022c1f8813ef2cce4fc8dfd770f33e35e89ec0490c0c31d95b9c1e3e042ebd4a
context_sha256: 94c6f48427a150946dbce0fa3eb615b10bc629ed63a87c3ecd6a53929a15de3a
generated_at: 2026-12-14T13:11:00.872637+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/journeys/social-login-with-a-second-factor.test.ts

## Purpose
An end-to-end journey test. An account created through a social (OAuth) sign-in arms a TOTP authenticator, then signs in through the provider again. The test checks that the provider alone no longer yields a session. The callback sets a challenge cookie, the TOTP code answers it, and the resulting session works for later calls.

## Key elements
- `setupTestDb()` and the `beforeAll` hook: the first prepares the test database. The second registers the `fake` OAuth provider through `registerOAuthProvider('fake', () => fakeOAuthProvider)`.
- `socialSignIn()`: one start-to-callback round trip through the fake provider. It calls `GET /account/oauth/fake`, follows the redirect location to the callback, and sets `__Host-oauth_state` and `__Host-oauth_verifier` as the `Cookie` header by hand.
- The single `it(...)` test, which covers these steps in order:
  1. First sign-in creates the account and a `__Host-session` cookie. The test turns that cookie into a bearer token, then runs TOTP setup and confirm with a code from `codeFor(secret, 0)`.
  2. Second sign-in redirects with `mfaRequired=1`. It sets no `__Host-session` cookie and sets a `__Host-oauth_mfa_challenge` cookie instead.
  3. `POST /account/login/2fa` with code `000000` returns 422. With `codeFor(secret, 1)` it returns 200 and a session cookie.
  4. The new session is used to call `/account`, `/account/oauth/links` and `/account/sessions`. The email is `oauth.demo@example.com`, `verifiedAt` is set, the only link is `fake`, and there are 2 sessions.
  5. Reusing the same challenge cookie returns 401.

## Relationships
- `scenarios/support/doubles/account/oauth-fake.ts`: supplies `fakeOAuthProvider`, the stand-in provider.
- `src/modules/account/oauth/providers/index.ts`: supplies `registerOAuthProvider`, which makes the fake available under the name `fake`.
- `tests/support/http.ts`: supplies `api()` and `bearerForCookie`. `api` is the request client. `bearerForCookie` converts a session cookie into an `Authorization` value.
- `tests/support/cookies.ts`: supplies `cookieHeader` and `setCookie`, which build and read cookies on responses.
- `tests/support/body-of.ts`: supplies `bodyOf`, which parses response bodies against the response schemas `GetAccount200Response`, `ListOAuthLinks200Response` and `ListSessions200Response`.
- `tests/support/totp.ts`: supplies `codeFor(secret, n)`, which generates TOTP codes.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`.
- `tests/support/contract.ts`: imported for its side effects only, via `@tests/contract`.
- `tests/support/api.ts`: listed as a graph neighbor, but this file does not import it directly.

## Notes
- Cookies are copied by hand because supertest's agent does not replay `__Host-` cookies over http.
- The challenge cookie is single-use. The final 401 shows it is spent along with the session it bought.
- The test uses time-step offsets 0 and 1 for the TOTP code. The confirm step uses 0 and the login step uses 1.
