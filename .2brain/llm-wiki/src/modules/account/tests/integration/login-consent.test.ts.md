---
source: src/modules/account/tests/integration/login-consent.test.ts
source_sha256: 405028a2a5835a47ebca6248ce5e7dac56ab7f4de19c588ad5edbf3aa26ce0f2
context_sha256: 110fe0a8a74088ab35424dd94ff585f05a07a68a206843ff6f7a4f995839216e
generated_at: 2026-12-14T11:31:50.787839+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/login-consent.test.ts

## Purpose
Integration test verifying which consent gates the analytics event for requests that have no session yet: sign-up, login, and restore (by mailed link or at sign-in). The account's stored answer (yes or no) takes precedence. Only an account that never answered falls back to the `Analytics-Consent` banner header. Tests go through the real HTTP routes and spy on `capture` of the resolved analytics provider.

## Key elements
- **`beforeEach` / `afterEach`**: set `NODE_ANALYTICS_PROVIDER=none` and `NODE_ANALYTICS_REQUIRE_CONSENT=true`, reset the provider, and spy on `resolveAnalyticsProvider().capture` (stored in `capture`). Afterwards they restore mocks and reset the provider.
- **`loginWith(stored, header, slug)`**: creates a user, optionally with a stored `analyticsConsent`/`analyticsConsentAt`. It then POSTs `/account/login`, optionally with the banner header, and expects 200.
- **`signUpWith(box, header, slug)`**: POSTs `/account/signup`, optionally with the form's `analyticsConsent` box and the banner header. It expects 201 and returns the created user from `userRepository`.
- **`lockedAccountWith(stored, slug)`**: creates a verified user and schedules its own deletion via `accountUserService.scheduleOwnDeletion`, so it is pending deletion and can be restored.
- **`restoreByLink(userId, header)`**: plants an `account-restore` token with `plantToken`, POSTs `/account/restore`, and expects 204.
- **Test groups**:
  - **Login event (`user_logged_in`)**: not sent when the account withdrew consent, even if the banner says yes. Sent when the account consented, with no header. With no stored answer, it follows the header.
  - **Sign-up event (`user_signed_up`)**: not sent when the box is unticked, even if the banner says yes (the stored `analyticsConsent` is also asserted false). Sent when the box is ticked. With no box, it follows the header.
  - **Restore event (`account_restored`)**:
    - A link restore with a stored no sends nothing.
    - A sign-in restore (`/account/login` followed by `/account/login/restore` with the challenge) with a stored no sends neither the login nor the restore event.
    - A stored yes sends the event with no header.
    - With no stored answer, it follows the header.

## Relationships
- `tests/support/setup-test-db.ts` (`setupTestDb`), `tests/support/http.ts` (`api`) and `tests/support/environment.ts` (`setEnvironment`) provide the DB lifecycle, the HTTP client and the env overrides.
- `src/infrastructure/observability/analytics/index.ts`: `resolveAnalyticsProvider` supplies the provider whose `capture` is spied on. `resetAnalyticsProvider` clears the cached provider between tests.
- `src/modules/users/tests/factories.ts`: `createUser`, `PLAIN_PASSWORD` and `userRepository`.
- `src/modules/account/tests/factories.ts`: `plantToken`, which creates restore tokens.
- `src/modules/users/friends/account.ts`: `accountUserService`, whose `scheduleOwnDeletion` puts accounts into the pending-deletion state.

## Notes
- The `Analytics-Consent` header is set via `void request.set(...)` only when a header is given.
- The sign-up and restore groups set `NODE_MAIL_TRANSPORT=outbox` in their own `beforeEach`.
- Several tests deliberately send the banner header `'true'` against a stored "no". This checks that the stored answer overrides the banner.
