---
source: src/modules/account/tests/contract/oauth.contract.test.ts
source_sha256: 60a08b2b30139e7fa56b7c2689f74f2b37c41fb62573551139635a5cc6ded622
context_sha256: 674cd458c0604ee3d82af75541ef761371086c5f97dd748dc4cafcc072eacbce
generated_at: 2026-12-14T11:27:37.037922+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/oauth.contract.test.ts

## Purpose
Contract tests for the OAuth HTTP surface. They run the full start → callback round trip through a `fake` provider, using the real routes, real CSRF/PKCE cookies and a real database. This is the same path a Cypress spec walks in a browser. Provider listing in `GET /config` is covered elsewhere (`tests/contract/config.contract.test.ts`). Production seeds no `fake` provider, so this suite registers it itself.

## Key elements
- **Setup**: `setupTestDb()` provides the database. `afterEach` restores real timers. `beforeAll` registers `fake` and `fake-unverified` through `registerOAuthProvider`.
- **`unverifiedOAuthProvider`**: a copy of `fakeOAuthProvider` named `fake-unverified`. Its `exchangeCode` returns `emailVerified: false`.
- **`attemptCookies(start)`**: builds a `Cookie` header from a start response's `__Host-oauth_state` and `__Host-oauth_verifier` cookies. Both are needed to redeem a callback.
- **`describe('GET /account/oauth/:provider')`** covers:
  - 404 problem+json for an unknown provider.
  - A 302 redirect to the callback URL.
  - State and verifier cookies that are `Max-Age=300`, HttpOnly and SameSite=Lax.
  - Saving a same-origin `continue` (including query and hash) in `__Host-oauth_continue`.
  - Saving a valid `locale` tag in `__Host-oauth_locale`.
  - Dropping a non-tag `locale`.
  - Dropping invalid `continue` values: protocol-relative, absolute URL, no leading slash, and dot segments that resolve to a protocol-relative address.
- **`describe('GET /account/oauth/:provider/callback')`** covers:
  - 404 for an unknown provider.
  - 400 for a missing state cookie, a state mismatch, or a missing verifier. The state cookie is cleared on failure.
  - Ignoring planted unprefixed `oauth_state` and `oauth_verifier` cookies.
  - The happy path: a 302 to `http://localhost:8080/oauth/callback`. `__Host-session`, `isAuth` and `__Host-device` cookies are set. The session cookies are browser-session cookies with no `max-age` or `expires`. A verified user is created with `termsAcceptedAt` and `termsVersion` `'1'`.
  - State and verifier cookies cleared after success.
  - An unverified provider email redirects with `error=email_unverified` and sets no session.
  - Banned or soft-deleted linked accounts redirect with `error=provider_error` and sets no session.
  - A saved `continue` and `locale` carried through to the frontend redirect, with their cookies cleared.
- The visible portion of the file ends partway through the `locale` carry-through test.

## Relationships
- `scenarios/support/doubles/account/oauth-fake.ts`: supplies `fakeOAuthProvider`, which is registered as `fake` and wrapped as `fake-unverified`.
- `src/modules/account/oauth/providers/index.ts`: supplies `registerOAuthProvider`, used to add the doubles to the provider registry.
- `src/modules/users/tests/factories.ts`: supplies `createUser` and `userRepository`. The tests use them to seed banned or soft-deleted users, link an OAuth account to them, and check the created user.
- `src/modules/users/repository.ts`: the repository behind `userRepository`. The file reaches it only through the factories import, calling `findOne` and `linkOAuthAccount` on it.
- `tests/support/http.ts`: supplies `api`, `bearerForCookie` and `staleBearerFor`.
- `tests/support/cookies.ts`: supplies `setCookie` and `cookieHeader`.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`.
- `tests/support/contract.ts`: imported for its side effects through `@tests/contract`.
- `src/modules/account/tests/factories.ts`: supplies `mintSession`.
- `src/modules/account/tests/contract/support.ts`: supplies `claimedAmr`.
- `tests/support/totp.ts`: supplies `codeFor`.
- `tests/support/api.ts`: no direct use is visible in the shown portion.

## Notes
- The `__Host-` cookie prefix is asserted throughout. Unprefixed `oauth_state` and `oauth_verifier` cookies must be ignored.
- Failure paths avoid leaking account state. Banned and soft-deleted accounts get the same generic `provider_error` as other provider failures.
- The file uses a `fakeLogin(...)` helper, which takes an optional second argument naming the provider. That helper is not defined in the visible portion.
- Several imports (`bearerForCookie`, `staleBearerFor`, `codeFor`, `mintSession`, `claimedAmr`) are not used in the visible portion of the file.
