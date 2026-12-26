---
source: tests/integration/staff-second-factor.test.ts
source_sha256: 8fa94c1f82758af85115534afd830c8c831638fa7ceea5ad6edbac37640e22d3
context_sha256: 24d50b50c5712c0948cc1ba3c22a1908c23f46dd7056ce6e7257b28aecd9eb01
generated_at: 2026-12-25T00:50:06.986608+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/staff-second-factor.test.ts

## Purpose
Integration test suite for the rule that a staff role grants nothing until an authenticator app is armed. Until then, the account keeps customer powers and can enrol. The staff-only door answers with a dedicated error code. Enrolling unlocks the role on the next request. An API key minted under the role keeps its fixed rule when the app is later disabled.

## Key elements
- `unarmedStaff(role, email?)`: helper that creates a verified user with the given role, logs in through `/account/login`, and returns the user and a `Bearer` header. The login returns a session, not a 2FA challenge.
- `managerWithKey()`: helper that creates an armed manager (`armAuthenticator`) and logs in. It mints an API key with `read:WebhookSubscription` and returns the user, bearer and key secret. It throws if the mint fails.
- `describe('a staff role without an authenticator app')`:
  - A manager gets 403 `SECOND_FACTOR_ENROLLMENT_REQUIRED` on `/webhooks/subscriptions`, while `/account` still returns 200.
  - `/account` reports `abilities.secondFactorRequired: true` and omits `WebhookSubscription` from the tenant abilities.
  - An editor, whose role never held that rule, gets a plain `FORBIDDEN`.
  - A customer granted a tenant `manager` membership is gated on the very next request.
  - An operator with a platform membership is gated the same way on `/observability/audit`.
  - After TOTP setup and confirm, the staff door returns 200 and `secondFactorRequired` is false.
- `describe('what counts as an authenticator app')`: an app sets `authenticatorEnabledAt`. A mailed-code (`email`) method sets only `twoFactorEnabledAt`, and `authenticatorEnabledAt` stays undefined.
- `describe('losing the authenticator app')`: after `/account/2fa/disable` with a valid TOTP code, `credentialOf(secret)` still resolves the key with `read:WebhookSubscription`.

## Relationships
- `@tests/setup-test-db` (`setupTestDb`) sets up the database for the suite.
- `@tests/http` (`api`, `loginBearer`) supplies the HTTP client and login helper.
- `@tests/authenticator` (`armAuthenticator`, `TEST_AUTHENTICATOR_SECRET`), `@tests/totp` (`codeFor`), `@tests/credentials` (`credentialOf`) and `@tests/session-epoch` (`forgetSessionEpoch`) provide 2FA, key-resolution and session helpers.
- `@modules/users/tests/factories` (`createUser`, `PLAIN_PASSWORD`, `userRepository`) and `@modules/access/tests/factories` (`seedMembership`) seed users and memberships.
- `@modules/users/friends/account` (`accountUserService`) is used to push an `email` 2FA method onto a user and persist it.
- `@modules/api-keys/services/api-keys` (`mint`) creates the API key directly.
- `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`) is used for memberships and the mint caller.
- `@kernel/outbox` (`settleOutboxNudges`) flushes outbox work after 2FA disable.

## Notes
- Enrolling ends the session that did it. The test keeps its old bearer and calls `forgetSessionEpoch(bearer)` to simulate a client swapping it.
- The role-grant and enrolment tests assert behaviour on the very next request, with no re-login.
- The key test calls `settleOutboxNudges()` before resolving the credential, so any outbox-driven changes are applied first.
