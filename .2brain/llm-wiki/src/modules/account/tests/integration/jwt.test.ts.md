---
source: src/modules/account/tests/integration/jwt.test.ts
source_sha256: 6546faaad0587e3b937a10aea8c1e27cdb2d0363e6e9258042339954a02db1ff
context_sha256: e5af6b70ed0511bdcf517a6355c80d26a23db95c5b6d5afddaf82ced0f47ad49
generated_at: 2026-12-25T00:06:46.959565+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/jwt.test.ts

## Purpose
Integration tests for JWT creation and verification in `src/modules/account/session/jwt.ts`, run against a real test database. They cover the difference between token types. Access tokens are stateless and checked only for signature and expiry. Refresh tokens are stateful and checked against their session row, so removing the row (logout) ends the session. Secrets are set explicitly in the tests because unit tests don't load dotenv.

## Key elements
- `ACCESS_SECRET` / `REFRESH_SECRET`: the signing secrets used for access and refresh tokens throughout the file.
- `signAs(secret, payload, { expiresIn, typ })`: fixture signer that mimics the real signer in `jwt.ts`. It stamps `kid: keyId(secret)`, a `typ` of `at+jwt` or `rt+jwt` chosen by secret (overridable), plus issuer, audience, a random JWT ID, issued-at and expiration time. It defaults `auth_time`, `amr` and `session_epoch`, and adds `client_id: FIRST_PARTY_CLIENT_ID` for access tokens only. `payload` can override these defaults.
- `beforeEach`: sets `NODE_TOKEN_ACCESS`, `NODE_TOKEN_REFRESH`, `NODE_TOKEN_ACCESS_TIME=900` and `NODE_SESSION_TIME_SHORT=3600`.
- `describe('token types (typ header)')`:
  - Rejects a refresh token presented as a bearer, even when both rings share a secret.
  - Rejects an access token presented as a refresh token.
  - Rejects a token with no `typ`.
  - Checks that issued tokens carry `rt+jwt` and `at+jwt` headers.
- `describe('verifyRefreshToken after a rotation')`: a rotated-away token is refused with "Forbidden". This does not revoke the family: a sibling session and the new token still verify. Rotating the old token again inside the grace window still works.
- `describe('verifyRefreshToken')`:
  - Accepts a token that is both signed and stored as a live session.
  - Rejects a validly signed token that isn't stored.
  - Rejects once the session row is removed, with `reason: 'revoked'`. A precondition check stops this passing vacuously.
  - Rejects an expired token.
- `describe('startSession')`:
  - Persists a refresh token that passes `verifyRefreshToken`.
  - Stores a `mode: 'jwt'` row, saved as a digest, with `expiresAt`, `purgeAt` equal to `expiresAt`, `startedAt` and no `supersededAt`.
  - Rejects with "User not found" for an unknown, deactivated or soft-deleted user.
  - Adds a row per login rather than replacing, so multi-device login works.

## Relationships
- Tests `verifyAccessToken`, `verifyRefreshToken`, `createAccessToken`, `rotateRefreshToken`, `startSession`, `rememberOfRefreshToken`, `TokenReuseError` and `FIRST_PARTY_CLIENT_ID` from `src/modules/account/session/jwt.ts`. The last three are imported, but their tests are not visible in the shown portion.
- `src/modules/account/session/config.ts` supplies the issuer, audiences and expiry helpers that `signAs` uses to build matching tokens.
- `src/modules/account/session/key-ring.ts` supplies `keyId`, used for the `kid` header.
- `src/modules/account/repository.ts` provides `sessionRepository`, for example `removeAll` to simulate logout.
- `src/modules/account/tests/factories.ts` provides the session helpers `plantSession`, `reapDueSessions`, `sessionRowFor` and `sessionRowsOf`.
- `src/modules/users/tests/factories.ts` provides `createUser` and `userRepository`.
- `src/modules/users/repository.ts` is related through the dependency graph, but the shown portion does not use it directly.
- `src/types/index.ts` provides `RememberTier`.
- `tests/support/setup-test-db.ts` (`setupTestDb()`), `tests/support/environment.ts` (`setEnvironment`, `withEnvironmentOverrides`) and `tests/support/clock.ts` (`advanceDate`, `freezeDate`) provide the test infrastructure.

## Notes
- Fixtures must be signed with `kid: keyId(secret)`, because the key ring finds the verifying member through `kid`.
- Several tests set both secrets to the same value via `withEnvironmentOverrides`. This shows that the `typ` header, not the key, is what separates token types.
- Tests that assert a state change first check that the state worked beforehand, so the assertion can't pass vacuously.
- Session rows store a digest of the token, never the plaintext.
