---
source: src/modules/account/tests/unit/jwt-strategy.test.ts
source_sha256: 67d5f652882ab8eadc24b43c437ed2d9a22dd984ead4853097fc9a0d77d6c28f
context_sha256: 8aa39569ab869504197765f5b0302b03f33084035263f7623bd5cc64dfab040a
generated_at: 2026-12-14T11:40:06.406955+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/jwt-strategy.test.ts

## Purpose
Unit tests for the `jwt` mode session adapter (`src/modules/account/session/jwt-strategy.ts`). They check the wiring between the session strategy port and the token layer. That covers which mint a login uses versus a re-mint, which cookie gets which value, and how a token refusal becomes a resolver miss while an outage stays a rejection. The token layer has its own tests in `./session-jwt.test.ts`, so it is mocked here.

## Key elements
- **Module mocks**
  - `@modules/account/session/jwt` is replaced with `jest.fn()` doubles. The real `TokenRejection` class is kept.
  - `sessionRepository` keeps its real members except the session-store methods used here (`removeByHash`, `removeFamilyByHash`, `removeFamilyExcept`, `findByHash`, `familyActivity`, `touchFamily`, `removeFamily`, `listLive`), which become mocks.
  - `resolveProof` from `auth-context` is mocked.
- **`tokens`, `sessions`, `proof`**: typed handles onto those mocks, created with `asStub`.
- **Constants**: `USER_ID`, `FAMILY_ID`, and `CUSTOMER`, a caller with null tenant and platform roles.
- **`beforeEach`**: calls `jest.resetAllMocks()`, sets `NODE_SESSION_TIME_MEDIUM=86400`, and installs default resolved values for the token and store doubles.
- **`describe('issue')`**:
  - A login mints through `startSession`, then `createAccessToken`.
  - It sets the `__Host-session` refresh cookie and an `isAuth` cookie, both without `maxAge` unless a remember tier is ticked.
  - A ticked tier gives both cookies a persistent `maxAge` (86,400,000 ms for medium).
  - The `bearer` transport is ignored, and the refresh cookie is still set.
- **`describe('reissue')`**:
  - It re-mints through `continueSession` and keeps the tier read from the presented refresh cookie via `rememberOfRefreshToken`.
  - It retires the old row with `removeByHash`.
  - When the old row is found, it continues the same family and expiry, then calls `removeFamilyExcept` with the new token's hash.
  - It takes the tier from `snapshot` when the row is already gone.
  - It still answers the new token if retiring the old session fails.
- **`describe('remint')`**:
  - It sets a fresh refresh cookie and answers `{}`, with no access token.
  - It never fails the response. If `continueSession` throws, it resolves `{}` and sets no cookie.
- **`describe.each` for `resolveBearer` (`verifyAccessToken`) and `resolveCookie` (`verifyRefreshToken`)**:
  - Verified claims are passed to `resolveProof` as `{ authTime, amr }`, and the result comes back as `{ ok }`.
  - A `TokenRejection` becomes `{ miss: <reason> }`.
  - Any other error propagates as a rejection, so the guard can tell a bad token from an outage.
- **`describe('resolveBearer and the session it names')`**: sets up access-token claims that carry `sid`, and checks how the token's own session family is looked up. The visible part of the file ends before the cases.

## Relationships
- Tests `jwtStrategy` from `src/modules/account/session/jwt-strategy.ts`.
- Replaces `src/modules/account/session/jwt.ts` (the token layer) and `src/modules/account/session/auth-context.ts` (`resolveProof`) with mocks.
- Partly replaces `sessionRepository` from `src/modules/account/repository.ts`, as described above.
- Uses `hashToken` from `src/infrastructure/security/hash-token.ts` to compute the hashes it expects the strategy to pass to the store.
- Uses `recordingResponse`, `requestWith`, and `cookieSet` from `../strategy-doubles` (`src/modules/account/tests/strategy-doubles.ts`) to fake requests and responses and to inspect cookies.
- Uses `RememberTier` from `src/types/index.ts`.
- Uses `setEnvironment` from `tests/support/environment.ts` and `asStub` from `tests/support/stub.ts`.

## Notes
- `TokenRejection` is deliberately kept real. This lets the tests use `instanceof`-style distinction between a refusal (a miss) and an outage (a rejection).
- `jest.resetAllMocks()` runs in every `beforeEach`, so the default mock values must be re-installed there, which it does.
