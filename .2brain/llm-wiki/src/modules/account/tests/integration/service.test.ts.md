---
source: src/modules/account/tests/integration/service.test.ts
source_sha256: a949ba56b7f6cbdcab956453f98c0243e26ffd7262c79b2e621f255fc8a764dc
context_sha256: 26d53fa93a2e2b946f4271e6491b4185d2a0fef902657219c3699567b5df1b93
generated_at: 2026-12-14T11:35:22.124544+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/service.test.ts

## Purpose
Integration tests for the account service (`src/modules/account/services/index.ts`). They run against a real test database and are grouped by the security invariant each defends, not by function. Examples: login failures must be indistinguishable so the endpoint can't enumerate accounts, a soft-deleted account must not log in, and a password must never be stored as it was sent. The module doc says these are regressions a happy-path test would miss. The module doc covers signup, login, password change and bulk token removal. The visible part of the file only covers signup.

## Key elements
- **`jest.mock('@infrastructure/observability/analytics', …)`**: replaces `emitAnalyticsEvent` with a `jest.fn()` and keeps the rest of the real module. `jest.spyOn` can't redefine the non-configurable getter a CommonJS namespace import exposes.
- **`setupTestDb()`**: sets up the test database for the suite.
- **`describe('signup')`** covers:
  - Creating the account and persisting it, checked by reading it back through `userRepository`.
  - Strict bodies: an unknown field such as `role` gives a 422 and creates no user.
  - Password hashing: the stored password must differ from the input and match the argon2id PHC prefix `$argon2id$v=19$m=19456,t=2,p=1$`.
  - A mismatched password confirmation gives 422.
  - A duplicate email gives 409, not 422.
  - Invalid email, username or password (`it.each`) gives 422.
  - A missing image is stored as an absent `imageUrl`, never `''`.
  - `termsAccepted: false` gives 422 and creates no user.
  - Consent and terms metadata is recorded: `termsAcceptedAt`, `termsVersion` `'1'`, `analyticsConsent` and `analyticsConsentAt`.
  - The configured terms version is stamped, tested via `withEnvironmentOverrides({ NODE_TERMS_VERSION: '2026-10' })`.
- **`describe('NODE_ANTIBOT_EMAIL_POLICY')`**:
  - The policy is off by default, so a `mailinator.com` address still signs up.
  - With `'disposable'` set, signup returns a success envelope for a disposable domain, but nothing is persisted. The returned document has `isNew === true`, which `post-signup.ts` reads.
- Imports are also brought in for later tests: `issueToken`, `passwordChange`, `hashToken`, `plantSession`, `plantToken`, `sessionRowsOf`, `tokenHashesOf`, `tokenRowsOf`, `observePort`, `accountAnalyticsEvents`, `REPLACEMENT_PASSWORD` and `PASSPHRASE_PASSWORD`.

## Relationships
- **`src/modules/account/services/index.ts` (`accountService`)**: the unit under test. Its `signup` is called with `testCallerContext`.
- **`src/modules/account/services/tokens.ts` (`issueToken`) and `src/modules/account/services/password.ts` (`passwordChange`)**: imported directly for the token and password tests.
- **`src/infrastructure/security/hash-token.ts` (`hashToken`)**: imported, presumably to compare stored token hashes.
- **`src/modules/users/tests/factories.ts`**: supplies `createUser`, the password constants and `userRepository`, which is used to assert persisted state. `src/modules/users/repository.ts` is the repository behind it.
- **`src/modules/account/tests/factories.ts`**: helpers that plant and inspect sessions and tokens.
- **`src/infrastructure/observability/analytics/index.ts` and `src/modules/account/analytics.ts`**: the analytics port is mocked, and `accountAnalyticsEvents` is imported for event assertions.
- **`tests/support/*`**:
  - `setup-test-db.ts`: database setup.
  - `callers.ts`: `testCallerContext`.
  - `response.ts`: `asSuccess` and `asReject` narrow the service result.
  - `environment.ts`: `setEnvironment` and `withEnvironmentOverrides`.
  - `ports.ts`: `observePort`.

## Notes
- `asSuccess` and `asReject` narrow the response union. Rejections expose `status` and `errors`.
- Hashing is asserted through `userRepository.findOneWithCredentials`, so the credential field is probably excluded from default reads.
- The test comments say 409 is the contract for "conflict with existing state", and a 422 would be a field-level validation error.
- Environment-dependent behavior is set per test with `setEnvironment` or `withEnvironmentOverrides` rather than globally.
