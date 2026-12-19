---
source: src/modules/users/services/activation.ts
generated_at: 2026-12-19T06:23:57.126547+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/activation.ts

## Purpose
Implements switching a user account on or off: `activate` and `deactivate`. Deactivation acts as a ban, so it also ends every session on the account in the same save. Otherwise the old tokens would work again as soon as the account was reactivated. Both operations return 409 if the account is already in the requested state.

## Key elements
- **`activate(id, context)`**
  - Runs inside `withClearedAccount`.
  - Returns 409 `USER_ALREADY_ACTIVE` if the user is already active. A missing `active` field counts as active.
  - Otherwise sets `active = true` and saves through the user repository.
  - Records an `ADMIN_USER_UNBANNED` audit entry and returns 200 with the saved user.
  - Sessions that were ended stay ended, so the owner has to log in again.
- **`deactivate(id, context)`**
  - Runs inside `withClearedAccount`.
  - Returns 409 `USER_ALREADY_INACTIVE` if the user is already inactive.
  - Otherwise sets `active = false` and calls `markSessionsEnded(user)`.
  - Inside one `withTransaction`, it saves the user and announces the `user.deactivated` event through `announceWithin`. The payload and aggregate id are both the user's `_id`.
  - After the commit it calls `nudgeOutbox()`, records an `ADMIN_USER_BANNED` audit entry, and emits a `USER_DEACTIVATED` analytics event.
  - Returns 200 with the saved user.
- Both functions return `Promise<ResponseSuccess<UserDocument> | ResponseReject>`. Their documented rejections are 404 (no such user) and 403 `ROLE_MANAGEMENT_REQUIRED` (a staff account the caller may not manage), in addition to the 409s above.

## Relationships
- **`src/modules/users/services/cleared-account.ts`**: `withClearedAccount` wraps both operations. Per the doc comments, it handles the 404 and 403 checks, judging the caller against the account like any ban.
- **`src/modules/users/services/credentials.ts`**: `markSessionsEnded` ends the user's sessions during deactivation.
- **`src/modules/users/repository.ts`**: `userRepository.save` persists the change. `deactivate` passes it the transaction session.
- **`src/modules/users/model.ts`**: supplies the `UserDocument` type.
- **`src/infrastructure/runtime/database.ts`**: `withTransaction` wraps the deactivation save.
- **`src/kernel/outbox.ts`**: `announceWithin` writes the event in the same transaction. `nudgeOutbox` prompts the relay after commit.
- **`src/modules/users/events.ts`**: supplies the `USER_DEACTIVATED` event name.
- **`src/infrastructure/observability/audit.ts`** and **`src/modules/users/audit.ts`**: `recordAudit` is called with `usersAuditActions` values.
- **`src/infrastructure/observability/analytics/index.ts`** and **`src/modules/users/analytics.ts`**: `emitAnalyticsEvent` and `buildAnalyticsBase` are called with `usersAnalyticsEvents` values.
- **`src/infrastructure/http/response.ts`**: `generateSuccess` and `generateReject` build the responses.
- **`src/infrastructure/i18n/index.ts`**: `t()` supplies the 409 messages (translation keys for the already-active and already-inactive cases).

## Notes
- `activate` does not use a transaction or the outbox and emits no event or analytics. Only `deactivate` does.
- `nudgeOutbox()` is deliberately called after the commit, never inside it, because the relay reads what the transaction wrote.
- The analytics event is emitted without a target id (the code comment points to `create.ts`).
- Audit entries and analytics are fire-and-forget calls and do not affect the returned response.
