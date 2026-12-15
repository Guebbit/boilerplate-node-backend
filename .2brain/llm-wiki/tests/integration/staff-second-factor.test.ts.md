---
source: tests/integration/staff-second-factor.test.ts
source_sha256: 7fef39d518b82fd39b75f14e64eee927e08734a9fb74b9af424de6e027e423ee
context_sha256: 24d50b50c5712c0948cc1ba3c22a1908c23f46dd7056ce6e7257b28aecd9eb01
generated_at: 2026-12-14T13:17:31.857661+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/staff-second-factor.test.ts

## Purpose
Integration tests for the rule that a staff role (e.g. `manager`, or a platform `operator`) grants nothing until an authenticator app is enrolled. Until then the account keeps customer powers and can enrol, and the staff-only endpoints answer with a distinct error code. Enrolling unlocks the role on the next request. Disabling the app revokes the API keys minted under it.

## Key elements
- `unarmedStaff(role, email?)` — helper that creates a verified user with the given role, logs in through `/account/login`, and returns the user and a `Bearer` header. The login returns a session, not a 2FA challenge.
- `managerWithKey()` — helper that creates a verified manager, arms an authenticator, logs in, and mints an API key with `read:WebhookSubscription`. It returns the user, bearer and key secret, and throws if the mint fails.
- `describe('a staff role without an authenticator app')`:
  - A staff-only route (`GET /webhooks/subscriptions`) returns 403 `SECOND_FACTOR_ENROLLMENT_REQUIRED`. `GET /account` still returns 200.
  - `/account` reports `abilities.secondFactorRequired: true` and withholds the role's tenant rules, such as `WebhookSubscription`.
  - An `editor` gets a plain 403 `FORBIDDEN`, because the route is not one of its rules anyway.
  - A role granted to an already signed-in customer, through `seedMembership`, is gated on the very next request.
  - A platform operator hitting `/observability/audit` is gated the same way.
  - After TOTP setup and confirm, the staff route returns 200 and `secondFactorRequired` is false.
- `describe('what counts as an authenticator app')` — `armAuthenticator` sets `authenticatorEnabledAt`. An `email` 2FA method sets only `twoFactorEnabledAt`, not `authenticatorEnabledAt`.
- `describe('losing the authenticator app')`:
  - `POST /account/2fa/disable` with a valid TOTP code revokes the manager's minted keys. The test calls `settleOutboxNudges()` first, and `credentialOf(secret)` is then expected to be undefined (`toBeUndefined`).
  - If the account's 2FA fields are unset directly in the DB, the key resolves with no `read:WebhookSubscription` permission. It holds no more than a customer does.

## Relationships
- `@tests/setup-test-db` (`setupTestDb`) — sets up the test DB.
- `@tests/http` (`api`, `loginBearer`) — HTTP client and login helper.
- `@tests/authenticator` (`armAuthenticator`, `TEST_AUTHENTICATOR_SECRET`) — enrols a test authenticator directly.
- `@tests/totp` (`codeFor`) — generates TOTP codes.
- `@tests/credentials` (`credentialOf`) — resolves an API key secret to a credential or caller.
- `@tests/session-epoch` (`forgetSessionEpoch`) — works around enrolment ending the session.
- `@modules/users/tests/factories` (`createUser`, `PLAIN_PASSWORD`, `userRepository`) — user fixtures and direct DB reads and updates.
- `@modules/access/tests/factories` (`seedMembership`) — grants tenant or platform memberships.
- `@modules/users/friends/account` (`accountUserService`) — used to add an email 2FA method directly.
- `@modules/api-keys/services/api-keys` (`mint`) — mints keys in setup.
- `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`) — tenant scope for memberships and the mint caller.
- `@kernel/outbox` (`settleOutboxNudges`) — flushes the async side effects of disabling 2FA.

## Notes
- Enrolling TOTP ends the session that did it. The test keeps its old bearer and calls `forgetSessionEpoch(bearer)` to simulate a client swapping it.
- Key revocation on disable runs through the outbox, so the test must settle the nudges before asserting.
- `armAuthenticator` and the `TEST_AUTHENTICATOR_SECRET` code are used to disable 2FA. The enrolment tests use the secret returned by `/setup` instead.
