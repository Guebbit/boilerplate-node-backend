---
source: src/modules/account/tests/integration/session-modes.test.ts
source_sha256: ba207a2cdf02619b7a0f8b18ff84876b106a7412849e598b7fd5d75f31b47a72
context_sha256: daf13060bd253d1e4e3a8afa905ee4a12c5e1e1baede6086ab98cb254c7e87b4
generated_at: 2026-12-25T00:10:54.313090+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-modes.test.ts

## Purpose
Integration test that drives the account routes end to end under both session modes, `jwt` (access/refresh pair) and `cookie` (opaque `ses_…` id). The first block runs under both `NODE_SESSION_MODE` values and asserts the same behavior in each, which is the promise of the session strategy port. Further blocks cover `cookie`-only behavior (origin check, `ses_…` bearers, id renewal, use stamp), `jwt`-only behavior (access/refresh pair) and switching modes. A session belongs to the mode that issued it, and neither half crosses over. The header lists the shared scenarios: login and its "remember me" tiers, logout, logout everywhere, revoking one session, password change or reset, step-up, 2FA login, arming a factor and provider login.

## Key elements
- `describe.each(MODES)('sessions in %s mode')`: the shared suite. Its `beforeEach` sets `NODE_SESSION_MODE`. Visible cases cover `GET /config` (mode and lifetimes), session start, session listing, `createdAt`, and the credential never appearing in the list or the database.
- `MODES`: `['jwt', 'cookie']`.
- `TIERS`: the three "remember me" tiers and their default lifetimes in seconds (`short` 86,400, `medium` 604,800, `long` 2,592,000).
- `FRONTEND`: the only allowed origin (`https://app.example`). It is set as `NODE_CORS_ORIGIN`, and requests send it as `Origin`.
- `logIn(email, body)`: `POST /account/login` as a browser would, with the `Origin` header and the plain password.
- `signIn(email, mode)`: logs in and returns a `SignedIn` value (`response`, `headers`, `cookie`). In `jwt` mode the headers hold a bearer access token plus the refresh cookie. In `cookie` mode they hold the cookie alone. The cookie is `__Host-session`.
- `account(mode, email)`: creates a verified customer and signs it in.
- `statusOfSession` and `statusOfCredential`: probe liveness with `GET /account` in `cookie` mode or `POST /account/refresh` in `jwt` mode. They deliberately don't use the access token, because it is stateless and outlives the session by up to ten minutes.
- `statusOfBearer` and `statusOfCookie`: the status of `GET /account` for a `ses_…` bearer or a bare cookie.
- `sessionsOf` and `ownSessionId`: read `GET /account/sessions` and find the entry marked `current`.
- `keepAlive`: uses the session the way each mode keeps it alive. In `cookie` mode it calls `GET /account`. In `jwt` mode it refreshes and returns the new headers.
- `maxAgeOf` and `clears`: parse `Max-Age` and detect a cookie-clearing expiry in `Set-Cookie` lines.
- `armTotp`: sets up and confirms a TOTP factor through the 2FA routes, using `codeFor`. It returns the confirm response and the secret.
- `claimedBy`: reads the `amr` claim. In `jwt` mode it decodes the refresh token with `decodeJwt`, unverified. In `cookie` mode it reads the session row.
- `oauthLogin`: a start → callback round trip through the `fake` OAuth provider, carrying the `__Host-oauth_state` and `__Host-oauth_verifier` cookies.
- `eventually`: polls for writes that land after the response.
- `setupTestDb()`, plus a `beforeAll` that registers the `fake` OAuth provider.

## Relationships
- `scenarios/support/doubles/account/oauth-fake.ts`: supplies `fakeOAuthProvider`, which is registered through `registerOAuthProvider` (`src/modules/account/oauth/providers/index.ts`) as `'fake'`.
- `src/modules/account/tests/factories.ts`: provides `plantToken`, `sessionRowFor` and `sessionRowsOf` for inspecting session rows directly.
- `src/modules/users/tests/factories.ts`: provides `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `src/modules/users/friends/account.ts` (`accountUserService`) and `src/modules/users/repository.ts`: the users-side collaborators imported by the test.
- `src/modules/account/repository.ts` (`sessionRepository`) and `src/modules/account/services/index.ts` (`accountService`): the account internals imported for setup and assertions beyond the HTTP surface.
- `src/modules/account/session/strategy.ts` (`activeStrategy`, `SessionRequest`), `src/modules/account/session/mint-guard.ts` (`SecondFactorRequiredError`), `src/modules/account/session/config.ts` (`getAccessTokenRing`, `getRefreshTokenAudience`) and `src/modules/account/session/key-ring.ts` (`keyId`): the session machinery the test exercises or inspects.
- `src/modules/account/metrics.ts` (`authLoginTotal`) and `src/infrastructure/security/hash-token.ts` (`hashToken`): imported for metric and stored-token-hash assertions.
- `src/modules/account/tests/unit/family-liveness.test.ts`: a related test of the session machinery. This page shows no direct interaction between the two files.

## Notes
- Requests go through the real HTTP routes via `api()`. Only the `fake` OAuth provider and the clock helpers (`freezeDate`, `advanceDate`) are substituted.
- `NODE_MAIL_TRANSPORT` is set to `outbox` for every test.
- The login helper sends no transport, so `cookie` mode answers with a cookie.
- In `cookie` mode, writes check the `Origin` header, so helpers such as `armTotp` send it.
- The `fake` provider is registered only in this test because production never registers it.
- `jose` (`SignJWT`, `decodeJwt`) is imported to forge or read JWTs.
