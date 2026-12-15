---
source: src/modules/account/tests/integration/oauth-link.test.ts
source_sha256: 70d4cd821a2e0b2c84ce49663905a294389044fc19ee3eed34b24343a5973dfc
context_sha256: c3b5f7e3a31707f650528d5f9a9d3770bd34c811edb664005575c4813d8f720d
generated_at: 2026-12-14T11:32:51.751167+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/oauth-link.test.ts

## Purpose
Integration tests for the OAuth find-or-create logic (`loginOrCreateFromOAuth`) and the signed-in "connect a provider" flow in `src/modules/account/services/oauth.ts`. They hit the real test database (identity lookup, linking `$push`, user creation), so they live here rather than in `tests/unit` with the pure provider logic.

## Key elements
- **Module mocks**
  - The audit port is replaced with `auditPortMock()` from `@tests/ports`.
  - `emitAnalyticsEvent` is replaced with a `jest.fn`.
  - `rehostRemoteImage` is mocked to resolve `undefined`.
  - `enqueueEmail` is mocked to push into `mockOutbox`.
- **`mockOutbox`**: records every queued mail (`to`, `template`, `data`). It is cleared in `beforeEach`. `afterEach` calls `jest.clearAllMocks()`.
- **`identity(overrides)`**: builds a verified `OAuthIdentity` (`subject-1`, `oauth-user@example.com`).
- **`oauthAccountsOf(userId)`**: re-reads the user via `userRepository.findByIdWithCredentials`, because `oauthAccounts` is `select: false`.
- **`connecting(overrides)`**: creates a verified user and starts a link attempt with `startOAuthLink`. It returns `{ user, token }`.
- **Case 1, already-linked identity**: resolves the existing account with outcome `login`, creates no user, and emits no audit or analytics events. Recording a login is the controller's job.
- **Case 2, verified email matching an existing account**:
  - It throws `OAuthAccountExistsError` and links nothing, including for 2FA accounts.
  - It throws `OAuthEmailUnverifiedError` when the provider does not vouch for the email.
  - It throws `OAuthAccountUnverifiedError` when the existing account never proved its address (pre-account-takeover defence). The account is not promoted to verified.
- **Signed-in connect (`linkProviderToSignedInAccount`)**:
  - The connect attempt lives 5 minutes (checked against the `oauth-link` token row).
  - The identity links to the account that started the attempt, whatever email the provider holds, and an `AUTH_OAUTH_LINKED` audit event is emitted.
  - A `account.sign-in-method-changed` mail goes to the owner. It names the provider and contains no URL.
  - The token is single-use: a replay throws `OAuthLinkExpiredError`.
  - A missing or unknown token throws `OAuthLinkExpiredError`.
  - A link token used while the browser is signed in as a different user is refused.
- Also imported, and presumably covered in the part of the file not shown: `presentClaim`, `unlinkOAuthProvider`, `OAuthAccountUnavailableError`, `OAuthIdentityTakenError`.

## Relationships
- Exercises `src/modules/account/services/oauth.ts` (`loginOrCreateFromOAuth`, `startOAuthLink`, `linkProviderToSignedInAccount`, and the error classes).
- Uses `accountAuditActions` (`src/modules/account/audit.ts`) and `accountAnalyticsEvents` (`src/modules/account/analytics.ts`) for assertions.
- Uses `src/infrastructure/observability/audit.ts` and `src/infrastructure/observability/analytics/index.ts` as mocked ports, observed through `observePort` from `tests/support/ports.ts`.
- Uses `tests/support/setup-test-db.ts` (`setupTestDb`) and `tests/support/callers.ts` (`testCallerContext`).
- Uses `createUser` and `userRepository` from `src/modules/users/tests/factories.ts` to seed and inspect users. `src/modules/users/repository.ts` is the repository behind `userRepository`.
- Uses `tokenRowsOf` from `src/modules/account/tests/factories.ts` to inspect token rows.
- Mocks `src/infrastructure/adapters/remote-image.ts` (`rehostRemoteImage`) so no network download occurs.
- Uses `OAuthIdentity` from `src/modules/account/oauth/providers/port.ts` as the provider identity type.

## Notes
- The audit port is replaced, not spied on. See `tests/support/ports.ts` for why.
- Email-match sign-ins never auto-link. This follows NIST SP 800-63C-4 §3.8.1, which requires an authenticated session to link. The owner connects from their profile.
- The 5-minute lifetime is asserted as a literal rather than the code's constant, because it is what the consent flow promises.
- The mailer mock spreads `jest.requireActual` so other mailer exports stay real. Only `enqueueEmail` is intercepted.
