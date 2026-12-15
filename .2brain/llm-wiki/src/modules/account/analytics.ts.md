---
source: src/modules/account/analytics.ts
source_sha256: be748395964a00ac204d22cde7211e506fdbf6fd14196d79189a1a69134a32aa
context_sha256: 69a3f2e31c621c64301f909b9fdca3cc983fae1e5ed8074a23ff29c41e322cf2
generated_at: 2026-12-14T11:09:39.933763+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/analytics.ts

## Purpose
Declares the analytics event names the account module emits (signup, login, logout, profile view, account deletion/restore). Signup and login anchor the funnel that other rates are measured against. It also registers these names with the analytics port's type map, so the event catalogue grows with the modules that own the names (the same pattern `./audit.ts` uses for audit actions).

## Key elements
- `accountAnalyticsEvents`: a `const` object mapping keys to snake_case event-name strings:
  - `USER_SIGNED_UP` → `user_signed_up`
  - `USER_LOGGED_IN` → `user_logged_in`
  - `USER_LOGGED_OUT` → `user_logged_out`
  - `USER_PROFILE_VIEWED` → `user_profile_viewed`
  - `ACCOUNT_DELETION_SCHEDULED` → `account_deletion_scheduled`
  - `ACCOUNT_RESTORED` → `account_restored`
- `declare module '@infrastructure/observability/analytics'`: augments `AnalyticsEventMap` with an `account` entry. Its type is the union of the values of `accountAnalyticsEvents`.

## Relationships
- The neighbors in `src/modules/account/services/` (`signup.ts`, `logout.ts`, `oauth.ts`, `profile.ts`, `account-deletion.ts`) and `src/modules/account/session/login-observability.ts` are in this file's dependency graph. They are the likely emitters of these names. The file itself does not show which neighbor emits which event.
- `tests/unit/infrastructure/observability/analytics.test.ts` and the integration tests (`oauth-link.test.ts`, `self-service.test.ts`, `service.test.ts`) are also graph neighbors. The file does not show what they assert.
- It extends the `@infrastructure/observability/analytics` port through module augmentation. The file has no runtime imports.

## Notes
- Each event name has exactly one emitter, and these names stay in the backend. The frontend sends only its own browser events, which are documented in the frontend's own docs, and never these names.
- `USER_LOGGED_OUT` is emitted server-side because both logout routes are real requests this API answers. Log-out-everywhere reports only a success. A single logout always reports, since there is no cookie to revoke too.
- The account purge fires no event, because there is no request and no consent behind it.
- See `docs/understand/analytics.md#naming` for the naming rules.
