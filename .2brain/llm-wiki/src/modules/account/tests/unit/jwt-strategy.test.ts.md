---
source: src/modules/account/tests/unit/jwt-strategy.test.ts
source_sha256: e8a4b9353c6a11a37cafd289b6648778a64cf3e29e4e9ea57e7e28a11054909e
context_sha256: 6ee0e3b88e2d9411845685d66223c2c15d2290e56c5db848214e2b22dd09c3b2
generated_at: 2026-12-25T00:13:26.918878+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/jwt-strategy.test.ts

## Purpose
Unit tests for the `jwt` mode session strategy adapter (`src/modules/account/session/jwt-strategy.ts`). They cover the wiring between the strategy port and the token layer: which mint a login uses compared with a re-mint, which values go into which cookie, and how a token refusal becomes a resolver miss while an outage stays a rejection. The token layer is tested in `./session-jwt.test.ts` and is mocked out here.

## Key elements
- **Module mocks**
  - `@modules/account/session/jwt` is replaced with `jest.fn()` doubles. The real `TokenRejection` class is kept.
  - `@modules/account/repository` keeps the real module, but `sessionRepository` has stubbed methods: `removeByHash`, `removeFamilyByHash`, `removeFamilyExcept`, `findByHash`, `familyActivity`, `touchFamily`, `removeFamily` and `listLive`.
  - `@modules/account/session/auth-context` is mocked so only `resolveProof` exists.
- **Constants and typed handles**: `USER_ID`, `CUSTOMER` (a caller with no tenant or platform roles, so no idle timeout applies), `FAMILY_ID`, and the `tokens`, `sessions` and `proof` stub handles built with `asStub`.
- **`beforeEach`**: calls `jest.resetAllMocks()`, sets `NODE_SESSION_TIME_MEDIUM` to `86400`, and installs default resolved values. For example, `startSession` resolves to `refresh-from-login`, `continueSession` to `refresh-from-remint` and `createAccessToken` to `access-token`.
- **`describe('issue')`**
  - A token refusal during minting (`TokenRejection('revoked', 'Forbidden')`) surfaces as `StaleProofError`, not a 500.
  - A login mints through `startSession`, with `provedAt` passed as the last argument. It sets the `__Host-session` refresh cookie and the `isAuth` cookie, and returns `{ token }`. Without `remember`, neither cookie has a `maxAge`.
  - With `RememberTier.medium`, both cookies get a `maxAge` of 86,400,000 ms.
  - A `bearer` transport is ignored. The refresh cookie is still set and the access token is still returned.
- **`describe('reissue')`**
  - It re-mints through `continueSession`, which is the unguarded door. It reads the remember tier from the presented refresh cookie via `rememberOfRefreshToken`, then retires the old row with `removeByHash(hashToken(...))`.
  - When `findByHash` finds the presented session, it keeps the same `familyId` and `expiresAt`. It then calls `removeFamilyExcept` to drop the family's other rows, and does not call `removeByHash`.
  - If the change already deleted the row, the tier comes from `snapshot.remember`. `rememberOfRefreshToken` and `removeByHash` are then not called.
  - If retiring the old session fails (`removeByHash` rejects), it still resolves with the new access token.
- **`describe('remint')`**
  - It sets a fresh refresh cookie from `continueSession`, using the snapshot's tier, and returns `{}`. No access token is created.
  - If `continueSession` rejects, `remint` still resolves with `{}` and sets no cookie, so the user has to sign in again.
- **`describe.each` for `resolveBearer` and `resolveCookie`**: these use `verifyAccessToken` and `verifyRefreshToken` respectively. The claims (`sub`, `auth_time`, `amr`, `sid`) are passed to `resolveProof` as `{ authTime, amr }`. A good result is `{ ok: CUSTOMER }`, and a refused token is checked as a miss with a reason. The visible part of the file stops mid-test.

## Relationships
- **Under test**: `src/modules/account/session/jwt-strategy.ts` (`jwtStrategy`).
- **Mocked collaborators**: `src/modules/account/session/jwt.ts` (token layer), `src/modules/account/repository.ts` (`sessionRepository`) and `src/modules/account/session/auth-context.ts` (`resolveProof`).
- **Used for real**:
  - `src/modules/account/session/mint-guard.ts` provides `StaleProofError`.
  - `src/infrastructure/security/hash-token.ts` provides `hashToken`, which the tests use to compute expected hashes.
  - `src/types/index.ts` provides `RememberTier`.
- **Test helpers**:
  - `src/modules/account/tests/strategy-doubles.ts` provides `cookieSet`, `recordingResponse` and `requestWith`.
  - `tests/support/stub.ts` provides `asStub`.
  - `tests/support/environment.ts` provides `setEnvironment`.

## Notes
- The `jest.mock` calls are hoisted above the imports, so the mocks apply to the strategy's own imports as well.
- The repository mock spreads the real module and overrides only the listed `sessionRepository` methods. Any other repository members stay real.
- `jest.resetAllMocks()` clears all mock implementations on every test, so the defaults in `beforeEach` are what each test starts from.
- Retiring the old session on `reissue`, and the whole of `remint`, are best-effort: store failures do not fail the response.
