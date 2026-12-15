---
source: scenarios/support/doubles/account/oauth-fake.ts
source_sha256: 4cb56e07ccd86ffe9c7a420ae611b331e527af4c8787f59dc31eb505dee391d6
context_sha256: 2fac68f9d5c4c50a223fdcd64bb8a8fa13d641c9ee94dbf1ada4cdbbc08556f9
generated_at: 2026-12-14T09:53:46.862660+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/doubles/account/oauth-fake.ts

## Purpose
A test double for an OAuth identity provider: no network call and no consent screen. It lets Cypress specs, tests, and the development profile run a full social-login flow inside the app. It is never shipped and is registered into the OAuth registry only by the development doubles and by tests that need it.

## Key elements
- `FAKE_OAUTH_CODE` (`'fake-oauth-code'`): the prefix every fake `code` starts with. `exchangeCode` rejects any code that doesn't start with it.
- `FAKE_IDENTITY` (module-private): the one fixed, already-verified identity every fake login resolves to. It has `providerId` `fake-oauth-subject`, email `oauth.demo@example.com`, `emailVerified: true`, name `OAuth Demo`, and no `imageUrl`.
- `fakeOAuthProvider`: an `OAuthProvider` with `name: 'fake'`.
  - `authorizeUrl(state, redirectUri, codeChallenge)` returns `${redirectUri}?code=fake-oauth-code.<challenge>&state=<encoded state>`. This sends the browser straight to the real callback route.
  - `exchangeCode(callbackUrl, { codeVerifier })` splits the `code` query param into the fixed part and the challenge. It rejects if the fixed part is wrong or the challenge is missing. It also rejects if `codeChallengeOf(codeVerifier)` doesn't match the challenge. Otherwise it resolves to `FAKE_IDENTITY`.

## Relationships
- Implements the `OAuthProvider` port from `src/modules/account/oauth/providers/port.ts`.
- Uses `codeChallengeOf` from `src/modules/account/oauth/state.ts` to re-derive the PKCE challenge.
- `scenarios/support/doubles/account/development.ts` registers it into the OAuth registry for the development profile.
- It is exercised by the account contract tests (`oauth`, `login-paths`), the account integration tests (`auth-races`, `login-restore`, `session-modes`), and `tests/integration/journeys/social-login-with-a-second-factor.test.ts`. It is also covered by `tests/contract/config.contract.test.ts` and `tests/unit/scenarios/oauth-providers.test.ts`.

## Notes
- `state` goes through the real cookie round trip, so the CSRF check is genuinely tested.
- PKCE is verified for real. The fake has no server-side store, so the challenge is carried inside `code` as `FIXED.<challenge>`. The callback controller treats the code as opaque. `exchangeCode` makes the same check a real provider would, so a caller that sends a wrong verifier fails.
- `code` is split with `split('.', 2)`, so anything after a second `.` is ignored.
- Failures are returned as rejected promises, not thrown synchronously.
