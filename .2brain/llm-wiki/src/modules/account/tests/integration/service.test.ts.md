---
source: src/modules/account/tests/integration/service.test.ts
source_sha256: 42c55ab38ca710e34d676f9a31923a4820c2fa966b4cd32fa7970e0cc3f7d361
context_sha256: 26d53fa93a2e2b946f4271e6491b4185d2a0fef902657219c3699567b5df1b93
generated_at: 2026-12-25T00:09:32.139652+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/service.test.ts

## Purpose
Integration tests for the account service (`src/modules/account/services/index.ts`). They cover the security invariants of signup, login, password change and bulk token removal. Tests are grouped by the invariant they defend, not by function. Examples are indistinguishable login failures (so the endpoint can't enumerate accounts), soft-deleted accounts that can't log in, and passwords that are never stored as received. The tests run against a real test database.

## Key elements
- `setupTestDb()` is called at module level to provision the DB for the suite.
- `jest.mock('@infrastructure/observability/analytics', ...)` replaces `emitAnalyticsEvent` with a `jest.fn()` and keeps the rest of the real module. This is a replacement, not a `spyOn`, because a CommonJS namespace import exposes a non-configurable getter.
- `describe('signup')` is the only block visible here. Its cases:
  - Creates and persists the account.
  - Rejects unknown body fields with 422 and creates nothing.
  - Never stores the plaintext password. The stored hash must match the argon2id PHC prefix `$argon2id$v=19$m=19456,t=2,p=1$`.
  - Returns 422 for a mismatched confirmation, invalid email, short username or short password, and unaccepted terms.
  - Returns 409 for a duplicate email.
  - Stores an absent image as an absent `imageUrl`, never `''`.
  - Records `termsAcceptedAt`, `termsVersion`, `analyticsConsent` and `analyticsConsentAt`.
  - Stamps the configured `NODE_TERMS_VERSION`, set via `withEnvironmentOverrides`.
- `describe('NODE_ANTIBOT_EMAIL_POLICY')` is nested inside `signup`:
  - The policy is off by default, so a disposable domain (`mailinator.com`) still signs up.
  - With policy `'disposable'`, signup returns a success envelope built from an unsaved document (`isNew === true`) but persists nothing.

The file imports `issueToken`, `passwordChange`, `hashToken`, `plantSession`, `plantToken`, `sessionRowsOf`, `tokenHashesOf`, `tokenRowsOf`, `analyticsPort`, `accountAnalyticsEvents`, `observePort`, `REPLACEMENT_PASSWORD` and `PASSPHRASE_PASSWORD`. The visible portion does not use them, so they presumably serve the login, password-change and token-removal tests further down.

## Relationships
- Calls `accountService` from `src/modules/account/services/index.ts` as the unit under test.
- Imports `issueToken` from `src/modules/account/services/tokens.ts`, `passwordChange` from `src/modules/account/services/password.ts` and `hashToken` from `src/infrastructure/security/hash-token.ts`. These are likely used in the token and password sections.
- Uses `src/modules/users/tests/factories.ts` for `createUser`, the password constants and `userRepository`. It reaches `src/modules/users/repository.ts` behavior through that repository, for example `findOne` and `findOneWithCredentials`.
- Uses `src/modules/account/tests/factories.ts` for session and token fixtures and row readers.
- Mocks and imports `src/infrastructure/observability/analytics/index.ts`, and imports `src/modules/account/analytics.ts` for `accountAnalyticsEvents`.
- Uses the shared test support in `tests/support/`:
  - `setup-test-db.ts` for the DB.
  - `callers.ts` for `testCallerContext`.
  - `response.ts` for the `asSuccess` and `asReject` narrowing helpers.
  - `environment.ts` for `setEnvironment` and `withEnvironmentOverrides`.
  - `ports.ts` for `observePort`.

## Notes
- Tests call the service directly with a caller context, not over HTTP. Responses are narrowed with `asSuccess` or `asReject` before assertions.
- Status codes are part of the contract. A 409 means a conflict with existing state, and a 422 means validation failure.
- The anti-bot "ruse" returns a success envelope for a refused address, so a caller can't tell it from a real signup. `post-signup.ts` reads the `isNew` flag.
