---
source: src/modules/account/tests/integration/session-modes.test.ts
source_sha256: e2be72a30d1d7ec00bf34c396aaf42f95fa5a1c042886d41ef7c0d0fd64eea97
context_sha256: 23fed8dba73ea613fec86f1ba8a91fe4a27b2ccbd2682276d82517a305d41fd2
generated_at: 2026-12-14T11:36:17.130664+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-modes.test.ts

## Purpose
Integration test for the two ways an account stays signed in, `jwt` and `cookie` (set by `NODE_SESSION_MODE`), driven through the real HTTP routes. The first block runs under both modes and asserts the same behavior in each, which is the strategy port's promise. Further blocks cover mode-specific behavior and what happens when a deployment switches modes. The module header links to `docs/understand/sessions.md#which-one-to-pick`.

## Key elements
- `describe.each(MODES)('sessions in %s mode', …)`: the shared block. Its `beforeEach` sets `NODE_SESSION_MODE`. The visible tests cover:
  - `GET /config` reporting the mode and the lifetimes (short 86 400 s, medium 604 800 s, long 2 592 000 s, staff 86 400 s).
  - A login authenticating the next request.
  - `GET /account/sessions` listing the session once, marked `current`.
  - `createdAt` matching the row's `startedAt`.
  - The credential never appearing in the session list or the database.
- The header also lists these areas:
  - Both modes: "remember me" tiers, logout, logout everywhere, revoking one session, password change or reset, step-up, 2FA login, arming a factor, provider login.
  - `cookie` mode: origin check, `ses_…` bearers, id renewal, the use stamp.
  - `jwt` mode: the access/refresh pair.
  - Switching: a session belongs to the mode that issued it.
- `MODES`: `['jwt', 'cookie']`.
- `FRONTEND`: the one allowed origin, `https://app.example`, set as `NODE_CORS_ORIGIN`.
- `logIn(email, body)`: `POST /account/login` with `Origin` and the default password.
- `signIn(email, mode)`: logs in and returns a `SignedIn` with `response`, `headers` and `cookie`. In `jwt` mode the headers hold a Bearer access token plus the `__Host-session` refresh cookie. In `cookie` mode they hold the cookie only.
- `account(mode, email)`: creates a verified `customer` user and signs it in.
- `statusOfSession` and `statusOfCredential`: report liveness through `GET /account` in `cookie` mode or `POST /account/refresh` in `jwt` mode. They deliberately avoid the stateless access token.
- `statusOfBearer` and `statusOfCookie`: the status of `GET /account` for a `ses_…` bearer or a bare cookie.
- `sessionsOf(headers)` and `ownSessionId(headers)`: list sessions and find the `current` one.
- `keepAlive(session, mode)`: a `GET /account` in `cookie` mode, a refresh in `jwt` mode. It returns the headers to use afterwards.
- `TIERS`: the short, medium and long tiers with their default seconds.
- `maxAgeOf(line)` and `clears(line)`: read `Max-Age` from a `Set-Cookie` line and detect a cookie-clearing expiry (1970).
- `armTotp(headers)`: TOTP setup then confirm with a current code. Returns the confirm response and the secret.
- `claimedBy(cookie)`: reads the `amr` claim from the refresh JWT via `decodeJwt`, or from the session row for `ses_…` ids.
- `oauthLogin()`: a full start and callback round trip through the `fake` provider.
- `eventually(read)`: polls up to 40 times at 50 ms for a write that lands after the response.

## Relationships
- `scenarios/support/doubles/account/oauth-fake.ts`: supplies `fakeOAuthProvider`, which `beforeAll` registers as `'fake'` through `registerOAuthProvider` from `src/modules/account/oauth/providers/index.ts`.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `src/modules/account/tests/factories.ts`: supplies `plantToken`, `sessionRowFor` and `sessionRowsOf` for inspecting session rows.
- `src/modules/account/session/strategy.ts` (`activeStrategy`, `SessionRequest`), `src/modules/account/session/mint-guard.ts` (`SecondFactorRequiredError`), `src/modules/account/session/config.ts` (`getAccessTokenRing`, `getRefreshTokenAudience`) and `src/modules/account/session/key-ring.ts` (`keyId`): imported for the jwt and mode-level assertions beyond the visible part. Elsewhere in the file they likely support forging or inspecting tokens, together with `jose`'s `SignJWT`.
- `src/modules/account/repository.ts` (`sessionRepository`), `src/modules/account/services/index.ts` (`accountService`), `src/modules/users/friends/account.ts` (`accountUserService`) and `src/infrastructure/security/hash-token.ts` (`hashToken`): imported for state setup and for checking stored hashes.
- `src/modules/account/session/account-view.ts`, `src/modules/account/tests/unit/family-liveness.test.ts` and `src/modules/users/repository.ts` are graph neighbors, but the visible part does not show how this file uses them.

## Notes
- Because the access token is stateless, revocation is checked through the refresh, or through `GET /account` in `cookie` mode. An access token can outlive its session for up to ten minutes.
- `setupTestDb()` runs at module level. `beforeEach` sets `NODE_MAIL_TRANSPORT` to `outbox` and `NODE_CORS_ORIGIN` to `FRONTEND`.
- `cookie`-mode writes check `Origin`, so the helpers always send `Origin: FRONTEND`.
- The `fake` OAuth provider is never registered in production, so this file registers it itself.
- The test helpers imported from `@tests/*` include a frozen and advanceable clock (`freezeDate`, `advanceDate`), `setCookie`, `asStub` and TOTP `codeFor`.
