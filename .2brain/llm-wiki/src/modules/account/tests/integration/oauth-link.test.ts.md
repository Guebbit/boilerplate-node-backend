---
source: src/modules/account/tests/integration/oauth-link.test.ts
source_sha256: e306cd4757a7dcd066ebdc9cf3524f9d1e1a60f7c8f5bb53eb1b4d3ff13c9940
context_sha256: c3b5f7e3a31707f650528d5f9a9d3770bd34c811edb664005575c4813d8f720d
generated_at: 2026-12-25T00:08:06.563801+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/oauth-link.test.ts

## Purpose
Integration tests, run against a real test database, for the OAuth find-or-create logic in `src/modules/account/services/oauth.ts`. That covers `loginOrCreateFromOAuth` and the signed-in "connect a provider" flow, which is the only path that links a provider to an account. It sits in `tests/integration` instead of `tests/unit` because it touches the database (identity lookup, linking `$push`, user creation).

## Key elements
- **Mocks**
  - The audit port is replaced with `auditPortMock()` from `@tests/ports`.
  - `emitAnalyticsEvent` is a `jest.fn()`.
  - `rehostRemoteImage` resolves `undefined`.
  - `enqueueEmail` is replaced by a stub that pushes `{to, template, data}` onto `mockOutbox`. The rest of the mailer module stays real.
- **`setupTestDb()`**: sets up the test database. `beforeEach` empties `mockOutbox`, and `afterEach` calls `jest.clearAllMocks()`.
- **`identity(overrides)`**: builds a verified `OAuthIdentity` (`subject-1`, `oauth-user@example.com`).
- **`oauthAccountsOf(userId)`**: reads `oauthAccounts` through `userRepository.findByIdWithCredentials`, because the schema sets `select: false` on that field.
- **`connecting(overrides)`**: creates a verified user and calls `startOAuthLink` to get a link token.
- **Case 1, already-linked identity**: resolves the existing account with outcome `login`. It creates no user and emits no audit or analytics event. Recording a login is the controller's job.
- **Case 2, verified email matching an existing account**
  - Sign-in is refused with `OAuthAccountExistsError`, citing NIST SP 800-63C-4 §3.8.1.
  - A 2FA account is also left unlinked.
  - A provider email that isn't verified gives `OAuthEmailUnverifiedError`.
  - An account that never proved its address gives `OAuthAccountUnverifiedError`. This is the pre-account-takeover case, and the account's `verifiedAt` stays null.
  - In every refusal the account is unchanged and no audit event is emitted.
- **Signed-in connect flow** (`linkProviderToSignedInAccount`, `startOAuthLink`)
  - The link token lives exactly 5 minutes.
  - The identity links to the account that started the attempt, whatever email the provider holds. It emits `AUTH_OAUTH_LINKED` with the user as actor.
  - The owner gets an `account.sign-in-method-changed` mail that names the provider and contains no URL.
  - The token is spent on use, so a replay throws `OAuthLinkExpiredError`.
  - A missing or unknown token throws `OAuthLinkExpiredError`.
  - A link token used while the browser is signed in as a different user links nothing. The visible part of this test ends there.
- **Imported but not exercised in the visible portion**: `presentClaim`, `unlinkOAuthProvider`, `OAuthIdentityTakenError`, `OAuthAccountUnavailableError`, `rehostRemoteImage`, `analyticsPort`, and `accountAnalyticsEvents`.

## Relationships
- `src/modules/account/services/oauth.ts` is the code under test.
- `src/modules/account/oauth/providers/port.ts` supplies the `OAuthIdentity` type.
- `src/modules/users/tests/factories.ts` supplies `createUser` and `userRepository`, which the tests use to seed and inspect state. `src/modules/users/repository.ts` is the repository behind them.
- `src/modules/account/tests/factories.ts` supplies `tokenRowsOf`, used to inspect token rows.
- `tests/support/setup-test-db.ts`, `tests/support/callers.ts` and `tests/support/ports.ts` supply the DB setup, the caller contexts (`testCallerContext`, `sessionCallerContext`) and `observePort`/`auditPortMock`.
- `src/infrastructure/observability/audit.ts` and `src/modules/account/audit.ts` provide the audit port and the `accountAuditActions` constants that the tests assert on.
- `src/infrastructure/observability/analytics/index.ts` and `src/modules/account/analytics.ts` are the analytics port and event names. The tests use them to assert that no analytics event is emitted.
- `src/infrastructure/adapters/remote-image.ts` is mocked so that no network download happens during signup tests.

## Notes
- Audit and analytics are replaced with mocks, not spied on. The file points to `tests/support/ports.ts` for the reason.
- The `jest.mock` factory for the audit port calls `jest.requireActual('@tests/ports')` to build the mock.
- The tests assert absence as well as presence. Refusals must leave `oauthAccounts` empty, the user count unchanged and no audit event emitted.
- The 5-minute lifetime is asserted as a literal, not the constant the code reads, because the lifetime is what the consent flow promises.
