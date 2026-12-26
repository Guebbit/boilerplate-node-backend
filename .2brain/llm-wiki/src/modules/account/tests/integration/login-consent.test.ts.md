---
source: src/modules/account/tests/integration/login-consent.test.ts
source_sha256: f501e508637cf1a6b9cfdabc53528a0e61b33e81300b571f632b20087a294702
context_sha256: 110fe0a8a74088ab35424dd94ff585f05a07a68a206843ff6f7a4f995839216e
generated_at: 2026-12-25T00:07:21.209880+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/login-consent.test.ts

## Purpose
Integration tests for which consent gates the analytics event on requests that have no session yet: sign-up, login, and restore (by mailed link or at sign-in). The precedence under test is the account's stored yes/no answer first. The `Analytics-Consent` banner header applies only when the account never answered. Tests go through the real HTTP routes and spy on `capture` of the resolved analytics provider.

## Key elements
- **`beforeEach` / `afterEach`**: set `NODE_ANALYTICS_PROVIDER=none` and `NODE_ANALYTICS_REQUIRE_CONSENT=true`, reset the provider, and spy on `resolveAnalyticsProvider().capture`. Afterwards they restore the mocks and reset the provider again.
- **`loginWith(stored, header, slug)`**: creates a user with an optional stored consent (`analyticsConsent` and `analyticsConsentAt`). It then POSTs `/account/login` with an optional banner header and expects 200.
- **`signUpWith(box, header, slug)`**: POSTs `/account/signup` with an optional form `analyticsConsent` box and an optional header. It expects 201 and returns the created user from `userRepository`.
- **`lockedAccountWith(stored, slug)`**: creates a verified user, then calls `accountUserService.scheduleOwnDeletion` so the account is pending deletion (requested one minute ago, with a deletion date 20 days ahead).
- **`restoreByLink(userId, header)`**: plants an `account-restore` token with `plantToken`, then POSTs `/account/restore` and expects 204.
- **Test groups**:
  - Login event (`user_logged_in`): withdrawn consent suppresses it even with the banner "yes". Stored consent sends it with no header. With no stored answer, the header decides.
  - Sign-up event (`user_signed_up`): an unticked box suppresses it even with the banner "yes". A ticked box sends it. With no box answer, the header decides. The unticked case also checks that `analyticsConsent` is stored as `false`.
  - Restore event (`account_restored`): covers link restore and sign-in restore (`/account/login/restore` with a challenge from the login response). A stored "no" suppresses both the restore event and the login event. A stored "yes" sends it. With no stored answer, the header decides.

## Relationships
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` prepares the database for the suite.
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client for the real routes.
- `@tests/environment` (`tests/support/environment.ts`): `setEnvironment` sets analytics and mail-transport (`NODE_MAIL_TRANSPORT=outbox`) variables.
- `@infrastructure/observability/analytics` (`src/infrastructure/observability/analytics/index.ts`): `resolveAnalyticsProvider` supplies the provider whose `capture` is spied on. `resetAnalyticsProvider` clears the cached provider between tests.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`): provides `createUser`, `PLAIN_PASSWORD`, and `userRepository`, the users repository.
- `@modules/users/friends/account` (`src/modules/users/friends/account.ts`): exports `accountUserService`, whose `scheduleOwnDeletion` is used to put accounts into the pending-deletion state.
- `../factories` (`src/modules/account/tests/factories.ts`): `plantToken` seeds restore tokens.

## Notes
- The sign-up and restore groups set `NODE_MAIL_TRANSPORT=outbox` in their own `beforeEach`. The login group does not.
- Banner header values are only ever `'true'` or absent. There is no test that sends an explicit "no" header.
- `capture.mockClear()` separates the two sub-cases inside the "follows the banner header" tests.
