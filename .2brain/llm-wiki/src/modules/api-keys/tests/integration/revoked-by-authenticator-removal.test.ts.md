---
source: src/modules/api-keys/tests/integration/revoked-by-authenticator-removal.test.ts
source_sha256: 7f6bd0ff73cc7cdc39c5d497fba9afb4efe0b4d903d13450e93c344cc1a03e62
context_sha256: 084c508408bb2990de03837b6e1efe3424bed30d891847edc040ad899bd97326
generated_at: 2026-12-14T11:48:24.561778+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/revoked-by-authenticator-removal.test.ts

## Purpose
Integration test that checks the `account.authenticator_removed` outbox event is written in the same transaction as the removal of a staff member's last authenticator app (2FA disable). It also checks that the `api-keys` module hears the event and revokes the API keys minted under that app. The tests cover the success path, transient-failure retry, outbox-insert failure, and a non-staff account.

## Key elements
- `setupTestDb()` and `apiKeysModule.onRegistered?.()`: set up the test DB. The second call installs the credential resolver, as a real boot does once the module is enabled.
- `beforeEach` / `afterEach`: set `NODE_MAIL_TRANSPORT` to `log` and restore all jest mocks.
- `transientFailure()`: builds a `MongoServerError` labelled `TransientTransactionError`, so the driver retries the whole transaction.
- `adminWithAppAndKey()`: creates a verified admin and mints an API key through `mint`. It then logs in, sets up and confirms TOTP over HTTP, and calls `forgetSessionEpoch`. It returns the user, the bearer token, the backup codes and the key secret.
- `disable(bearer, code)`: calls `POST /account/2fa/disable` with a backup code.
- `enabledAtOf(userId)`: reads `twoFactorEnabledAt` through `userRepository.findByIdWithCredentials`.
- `removalEvents()`: counts `account.authenticator_removed` documents in `outboxEventModel`.
- Test cases:
  - Disabling 2FA returns 200 and writes exactly one event. After `settleOutboxNudges()`, `credentialOf(secret)` is undefined, so the key is revoked.
  - A transient failure on `userRepository.writeTwoFactor` (rejected once) gives 200, two `writeTwoFactor` calls, one event, and 2FA disabled.
  - A failing `outboxEventModel.create` gives a 5xx response, zero events, and `twoFactorEnabledAt` still set (the app stays armed).
  - A user with no staff role who disables 2FA gets 200 and no event.

## Relationships
- `@kernel/outbox` supplies `outboxEventModel` (queried and spied on) and `settleOutboxNudges` (waits for event delivery before asserting revocation).
- `@modules/api-keys/module` and `services/api-keys` (`mint`) provide the subject under test: the revocation listener and key creation.
- `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`), `@kernel/permissions` (`permissionsOfRole`) and `@types` (`TenantCallerContext`) are used to build the caller context passed to `mint`.
- `@modules/users/tests/factories` supplies `createUser`, `userRepository` and `PLAIN_PASSWORD`. The test reads user state and injects the transient failure through `userRepository`.
- `@tests/*` helpers (`http`, `setup-test-db`, `environment`, `totp`, `credentials`, `session-epoch`) provide the HTTP client, DB and env setup, TOTP codes, key-credential lookup and session-epoch reset.

## Notes
- The tests drive the real HTTP endpoints (`/account/login`, `/account/2fa/methods/totp/setup`, `/account/2fa/methods/totp/confirm`, `/account/2fa/disable`). They do not call services directly, apart from `mint`.
- Key revocation is asserted only after `settleOutboxNudges()` in the first test. The failure-path tests assert on event counts and persisted state instead.
- `@tests/totp` is imported but is not in the listed graph neighbors.
