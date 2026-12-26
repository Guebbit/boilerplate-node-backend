---
source: src/modules/account/tests/integration/service-flows.test.ts
source_sha256: 4881763c3d5edd391b27fd084e149307979133b8475cc8876179369cc76814c6
context_sha256: f06785c68ccfaa99878ba966490da9d07f6d545b420c4b581fcb6f10c81d2baa
generated_at: 2026-12-25T00:09:14.774898+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/service-flows.test.ts

## Purpose
Integration tests for the ordinary (happy-path and argument-level rejection) flows of `accountService` in `src/modules/account/services/index.ts`: signup, login, one-time token issuing, password change, and refresh-token exchange. It complements the sibling `service.test.ts`, which covers security invariants. Tests run against a real database via `setupTestDb()`. The file lives under `account` because the code under test belongs to `account`, not `users`.

## Key elements
- **Audit port mock** — `jest.mock('@infrastructure/observability/audit', ...)` replaces the module with `auditPortMock()` from `@tests/ports`. It is replaced rather than spied on because `jest.spyOn` can't redefine the non-configurable getter a CommonJS namespace import exposes. That fails under the swc transform in `jest.config.mutation.js` and inside Stryker's sandbox.
- **`describe('accountService.signup')`** — covers:
  - a successful signup;
  - mismatched passwords (one error);
  - a duplicate email (409, `EMAIL_ALREADY_USED`);
  - an invalid email format (422);
  - a too-short password (422);
  - a breached password, `Password1!`, listed in `rules.breached-passwords.txt` (422). This case is the only one proving `signup` calls `assertPasswordNotBreached`.
- **`describe('accountService.login')`** — covers success, a wrong password (401), an unknown email (401) and a soft-deleted user (401).
- **`describe('issueToken')`**:
  - It returns a 32-character plaintext token.
  - It persists only the `hashToken` digest plus the kind.
  - It sets `expiresAt` to the given lifetime.
  - A `password` token replaces the previous one, while `mfa-challenge` tokens accumulate.
- **`describe('passwordChange')`** — covers success, mismatch (422), a too-short password (422), and a check that the new password works for `accountService.login`.
- **`issueRefreshToken`** — helper that creates a user and returns the result of `startSession(user.id, ['pwd'], 0)`. It uses `startSession`'s own return value because storage holds only a digest, never the plaintext JWT.
- **`describe('accountService.refreshAccessToken')`** — covers the three outcomes of exchanging a refresh cookie and the record each leaves. A `beforeEach` sets the access-token secret via `setEnvironment`. The rest of this block is not shown in the available excerpt.

## Relationships
- Calls `accountService` (`src/modules/account/services/index.ts`), `issueToken` (`src/modules/account/services/tokens.ts`) and `passwordChange` (`src/modules/account/services/password.ts`).
- Uses `startSession` and `verifyAccessToken` from `src/modules/account/session/jwt.ts` for real signed tokens.
- Uses `createUser`, `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD` and `userRepository` from `src/modules/users/tests/factories.ts`. Uses `tokenRowsOf` and `dropSessionOf` from `src/modules/account/tests/factories.ts`.
- Checks results against `ResponseSuccess`/`ResponseReject` from `src/infrastructure/http/response.ts` and `UserDocument` from `src/modules/users/index.ts`.
- Uses `hashToken` from `src/infrastructure/security/hash-token.ts` to verify stored digests.
- Imports `accountAuditActions` (`src/modules/account/audit.ts`) and the mocked `src/infrastructure/observability/audit.ts` port. Also imports `authRefreshReuseTotal` (`src/modules/account/metrics.ts`) and `observePort` from `@tests/ports`. These support the refresh and audit assertions in the part of the file not shown.
- Uses `testCallerContext` (`tests/support/callers.ts`), `setupTestDb` and `setEnvironment` from the shared test support.

## Notes
- Validation failures consistently return 422, not 400. The comment in the file cites `openapi.yaml`, which never declares 400.
- The tests drive real signed tokens rather than stubs. The file's comment says verification consults the user document, so a mocked verifier would let a revoked token pass.
- Secrets are set inside the test file because unit tests don't load dotenv.
- `PLAIN_PASSWORD` is documented to stay a non-breached value, and `Password1!` is deliberately reserved as the breached case.
