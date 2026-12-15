---
source: src/modules/account/tests/integration/consent-withdrawal.test.ts
source_sha256: 24d0307dd9fcab711d03c0ad4aafb17895f92405901be4b245c6d2ef82b979c1
context_sha256: cbf53479f251174909cd0c6f1d77ace601d1fbecad1f9db1d47837dd1521a6c2
generated_at: 2026-12-14T11:29:26.583458+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/consent-withdrawal.test.ts

## Purpose
Integration tests for the `account.analytics_consent_withdrawn` outbox event. They check that the event is written alongside the profile save whenever analytics consent becomes a "no" (including a first-ever "no"), and that the analytics provider forgets the account id in response. PostHog itself is never called. `forget` is observed on the resolved provider.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `withdrawnRows()`: returns the plain (`lean`) outbox rows named `account.analytics_consent_withdrawn`.
- `accountWith(consent, slug)`: creates a user with a given stored consent. `undefined` means never answered, so no consent fields are set. Otherwise it sets `analyticsConsent` and `analyticsConsentAt`.
- `afterEach`: restores mocks and calls `resetDomainEvents()`.
- Test cases, all driven through `accountService.updateProfile(...)` with `testCallerContext`:
  - **true → false**: writes one row with `aggregateId` and `payload.userId` set to the user id.
  - **Never answered → false**: also writes one row.
  - **Non-withdrawals** (`it.each`): `false→true`, `true→true`, `false→false` and `undefined→true` write no row.
  - **Unrelated edit**: a username change that leaves consent alone writes no row.
  - **Provider forgets the id**: spies on `resolveAnalyticsProvider().forget`, wires events, subscribes the account module, then asserts `forget` was called once with the user id.
  - **Provider failure**: `forget` rejects. The profile update still succeeds and the outbox row stays `pending` with `attempts: 1`, so the deletion can be retried.

## Relationships
- `tests/support/setup-test-db.ts`: provides the DB lifecycle via `setupTestDb`.
- `tests/support/callers.ts`: supplies `testCallerContext` for service calls.
- `src/modules/users/tests/factories.ts`: `createUser` builds the fixture accounts.
- `src/modules/account/services/index.ts`: exports `accountService`, whose `updateProfile` is the code under test.
- `src/modules/account/module.ts`: the default export (`accountModule`) is subscribed in the delivery tests so that the event reaches the analytics provider.
- `src/kernel/events.ts`: `markDomainEventsWired`, `onDomainEvent` and `resetDomainEvents` control the event bus in tests.
- `src/kernel/outbox.ts`: `outboxEventModel` is queried for rows. `settleOutboxNudges` waits for outbox processing to finish.
- `src/infrastructure/observability/analytics/index.ts`: `resolveAnalyticsProvider` supplies the provider whose `forget` is spied on.

## Notes
- The write-path tests don't call `markDomainEventsWired` or `subscribe`, so they only inspect the stored outbox rows.
- The two delivery tests call `markDomainEventsWired()` and `accountModule.subscribe()`, then `await settleOutboxNudges()` before asserting.
- In the failure test, an unrelated `onDomainEvent` listener is registered to show the failure comes from the provider and not the bus.
- Each `it.each` case uses a unique email and username derived from the before and after values.
