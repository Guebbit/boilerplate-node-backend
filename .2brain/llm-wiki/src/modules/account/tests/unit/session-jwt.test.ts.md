---
source: src/modules/account/tests/unit/session-jwt.test.ts
source_sha256: 781f1d7b991e04e0042a10171bab5cbe8db051edde963000a50d26a7c9bf3641
context_sha256: 3084ef04dc9439664d882856423cc7a8c1cd038f99a88ec222b73679572a9971
generated_at: 2026-12-25T00:14:09.677327+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/session-jwt.test.ts

## Purpose
Unit tests for the token layer in `src/modules/account/session/jwt.ts`. They assert the safety properties of the layer. The access and refresh secrets never cross-verify. A refresh token is valid only while its session row is still stored. `jti: randomUUID()` stops two same-second logins from revoking each other. The signing key ring rotates without a mass logout. The session store and user service are replaced with doubles. What the queries do is covered by `src/modules/account/tests/integration/auth-storage.test.ts` against a real store.

## Key elements
- **`jest.mock('@modules/users/friends/account')`**: keeps the real module and replaces only `accountUserService.findAuthenticatableById` and `touchLastActive` with `jest.fn()`.
- **`jest.mock('@modules/account/repository')`**: keeps the real module and replaces only `sessionRepository.findByHash` and `insert`.
- **`mockedUsers` / `mockedSessions`**: the doubles above, typed through `asStub`.
- **`USER_ID`**: the single user id every case signs a session for.
- **`signedInUser()`**: the minimal authenticatable-user shape, with no `tokensValidAfter` and no `twoFactorEnabledAt`.
- **`holdingLive()`**: makes `findByHash` return a live `jwt`-mode row for any digest, with an expiry about an hour out. Also makes the user lookup succeed. `verifyRefreshToken` reads these.
- **`mintable()`**: stubs the user lookup, `touchLastActive` and `insert` so `startSession` can run.
- **`signAs(secret, payload, opts)`**: signs a fixture JWT the way `jwt.ts` does.
  - It sets `kid: keyId(secret)`, `alg: HS256`, a random `jti`, an issued-at time and an expiry time.
  - It sets `typ` to `rt+jwt` for the refresh secret and `at+jwt` otherwise.
  - It sets the default claims `auth_time`, `amr: ['pwd']` and `session_epoch: 0`.
  - It adds `client_id: FIRST_PARTY_CLIENT_ID` for access tokens only.
  - It stamps `iss` and `aud` from config. `null` omits one of them, and `undefined` uses the default.
  - Options are `expiresIn`, `typ`, `issuer` and `audience`.
- **`beforeEach`**: calls `jest.resetAllMocks()` and sets the test environment: access and refresh secrets (`access-secret`, `refresh-secret`), access TTL 900, and session times short 3600 and long 2592000.
- **`describe('verifyAccessToken')`** covers these cases:
  - A valid token resolves its payload.
  - A token with no `sid` is rejected as `malformed`.
  - A token signed with the refresh secret is rejected as `invalid_signature`.
  - Refusals are classified as `expired`, `invalid_signature`, unknown key (`Unknown signing key`) or `malformed`.
  - A token with no expiry is rejected as `malformed`.
  - A token missing `session_epoch`, or missing `auth_time`, `amr` and `session_epoch`, is rejected as `malformed` with `Wrong claims`.
  - A hand-built `alg: none` token is rejected, both without a `kid` and with a real one. The second case exercises the `algorithms: ['HS256']` pin.
  - The file continues beyond this point. The tests that cover the refresh-token, `startSession`, `createAccessToken` and ring-rotation properties named in the module doc are not shown here.

## Relationships
- Tests `src/modules/account/session/jwt.ts`. It imports `verifyAccessToken`, `verifyRefreshToken`, `createAccessToken`, `startSession` and `FIRST_PARTY_CLIENT_ID`.
- Uses `src/modules/account/session/config.ts` (`getTokenIssuer`, `getAccessTokenAudience`, `getRefreshTokenAudience`) so fixtures carry the claims real tokens do.
- Uses `src/modules/account/session/key-ring.ts` (`keyId`) to compute the `kid` header for every fixture.
- Replaces part of `src/modules/account/repository.ts` (`sessionRepository`) and `src/modules/users/friends/account.ts` (`accountUserService`).
- Imports `hashToken` from `src/infrastructure/security/hash-token.ts`.
- Uses `tests/support/stub.ts` (`asStub`) and `tests/support/environment.ts` (`setEnvironment`).

## Notes
- Fixtures without a `kid` never match a ring member, so always sign through `signAs`.
- The mocks use `resetAllMocks`, not `clearAllMocks`. `clearAllMocks` keeps implementations, so a rejection set in one test would leak into the next.
- The mock factories spread `jest.requireActual`, so every other member of the repository and the service stays real.
