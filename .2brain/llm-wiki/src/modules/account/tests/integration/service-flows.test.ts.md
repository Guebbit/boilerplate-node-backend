---
source: src/modules/account/tests/integration/service-flows.test.ts
source_sha256: b6aec21dbc5b5704ca3dc665a98828e97330d23bd764a56783b3c591cb92dd33
context_sha256: f06785c68ccfaa99878ba966490da9d07f6d545b420c4b581fcb6f10c81d2baa
generated_at: 2026-12-14T11:35:03.487554+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/service-flows.test.ts

## Purpose
Integration tests for the ordinary (happy-path and argument-rejection) flows of `accountService` (from `src/modules/account/services/index.ts`): signup, login, one-time token issuance, password change, and refresh-token exchange. It complements the sibling `service.test.ts`, which covers the security invariants. Tests run against a real database via `setupTestDb()`. The file lives under `account` because the code under test belongs to `account`, not `users`.

## Key elements
- **Audit port mock**: `jest.mock('@infrastructure/observability/audit', ...)` replaces the module with `auditPortMock()` from `@tests/ports`. It does not use `jest.spyOn`, because a CommonJS namespace getter is non-configurable. That breaks under the swc mutation config and Stryker's sandbox.
- **`describe('accountService.signup')`**: covers these cases:
  - Success returns the user.
  - Password mismatch is rejected.
  - A duplicate email gives 409 `EMAIL_ALREADY_USED`.
  - An invalid email gives 422.
  - A short password gives 422.
  - A breached password (`Password1!`, listed in `rules.breached-passwords.txt`) gives 422. This is the only test showing `signup` calls `assertPasswordNotBreached`.
- **`describe('accountService.login')`**: covers success, a wrong password (401), an unknown email (401) and a soft-deleted user (401).
- **`describe('issueToken')`**: covers these behaviours:
  - It returns a 32-character plaintext token.
  - Only the `hashToken` digest and the kind are persisted.
  - The expiry is about the requested lifetime away.
  - A `password` token replaces the previous one, while `mfa-challenge` tokens accumulate.
- **`describe('passwordChange')`**: covers success, a mismatch (422) and a short password (422). It also checks that the new password works for a later `accountService.login`.
- **`issueRefreshToken` helper**: creates a user and returns the result of `startSession(user.id, ['pwd'])`. It uses the return value directly because storage holds only a hash, never the plaintext JWT.
- **`describe('accountService.refreshAccessToken')`**: starts with `beforeEach` setting the `NODE_TOKEN_ACCESS` secret through `setEnvironment`. It exercises the three outcomes of exchanging a refresh cookie, using a real signed token rather than a stub. The visible content stops partway through this block.

## Relationships
- **`@modules/account/services`** (`accountService`), **`services/tokens`** (`issueToken`) and **`services/password`** (`passwordChange`) are the code under test.
- **`@modules/account/session/jwt`**: `startSession` and `verifyAccessToken` are used for refresh-token scenarios.
- **`@modules/users/tests/factories`**: provides `createUser`, `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD` and `userRepository`. `@modules/users` (`UserDocument`) supplies the type.
- **`../factories`** (account tests): `tokenRowsOf` and `dropSessionOf` read or manipulate stored token and session rows.
- **`@infrastructure/security/hash-token`**: `hashToken` is used to verify the stored digest.
- **`@infrastructure/http/response`**: `ResponseSuccess` and `ResponseReject` are used to narrow result types.
- **`@infrastructure/observability/audit`** is mocked. `accountAuditActions` from `../../audit` and `authRefreshReuseTotal` from `account/metrics` are imported, along with `observePort`, for checking the records each outcome leaves.
- **`@tests/*` helpers**: `setupTestDb`, `testCallerContext` (`tests/support/callers.ts`), `ports` and `environment`.

## Notes
- Validation failures consistently return 422, not 400. The file's comment says `openapi.yaml` declares 422 and never declares 400.
- Secrets are set in the test itself because unit tests don't load dotenv, as in `jwt.test.ts`.
- `login` is called without a caller context, while `signup` receives `testCallerContext`.
