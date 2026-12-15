---
source: src/modules/users/services/activation.ts
generated_at: 2026-12-14T12:21:27.488255+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/activation.ts

## Purpose
Implements switching a user account on or off via `activate` and `deactivate`. Deactivation is currently a ban: it ends every session in the same save (otherwise old tokens would work again after reactivation) and announces `user.deactivated`. Each function refuses a repeat call with 409 instead of reporting success twice.

## Key elements
- **`activate(id, context)`**: Runs inside `withClearedAccount`. Returns 409 `USER_ALREADY_ACTIVE` if the user is already active (`active ?? true`). Otherwise it sets `active = true` and saves through the user repository. It then records an `ADMIN_USER_UNBANNED` audit entry and returns 200 with the saved user. It does not restore sessions, so the owner must log in again.
- **`deactivate(id, context)`**: Runs inside `withClearedAccount`. Returns 409 `USER_ALREADY_INACTIVE` if the user is already inactive. Otherwise it:
  - sets `active = false` and calls `markSessionsEnded(user)`;
  - saves inside `withTransaction`, with `announceWithin` writing a `USER_DEACTIVATED` outbox event (payload `{ userId }`, aggregate id = user id) in the same transaction;
  - after the commit, calls `nudgeOutbox()`, records an `ADMIN_USER_BANNED` audit entry, and emits a `USER_DEACTIVATED` analytics event;
  - returns 200 with the saved user.
- Both return `Promise<ResponseSuccess<UserDocument> | ResponseReject>`. Besides the 409 above, the docs list 404 (no such user) and 403 `ROLE_MANAGEMENT_REQUIRED` (staff account the caller may not manage).

## Relationships
- **`src/modules/users/services/cleared-account.ts`**: `withClearedAccount` loads the user and judges the caller against it. This is the source of the 404 and 403 outcomes.
- **`src/modules/users/services/credentials.ts`**: `markSessionsEnded` invalidates the user's sessions.
- **`src/modules/users/repository.ts`**: `userRepository.save`, with or without a transaction session.
- **`src/modules/users/model.ts`**: supplies the `UserDocument` type.
- **`src/infrastructure/runtime/database.ts`**: `withTransaction`.
- **`src/kernel/outbox.ts`**: `announceWithin` and `nudgeOutbox`.
- **`src/modules/users/events.ts`**: `USER_DEACTIVATED`.
- **`src/infrastructure/observability/audit.ts`** with **`src/modules/users/audit.ts`**: `recordAudit` and the `usersAuditActions` constants.
- **`src/infrastructure/observability/analytics/index.ts`** with **`src/modules/users/analytics.ts`**: `emitAnalyticsEvent`, `buildAnalyticsBase` and `usersAnalyticsEvents`.
- **`src/infrastructure/http/response.ts`**: `generateSuccess` and `generateReject`.
- **`src/infrastructure/i18n/index.ts`**: `t()` supplies the translated 409 messages for the already-active and already-inactive cases.
- **`ERROR_CODES`** from `@api/error-codes`.
- **`src/modules/users/services/index.ts`**: the services barrel, which presumably re-exports these functions. This is not visible in the file.

## Notes
- `active` being undefined counts as active.
- `nudgeOutbox()` is deliberately called after the commit, never inside the transaction, because the relay reads what the transaction wrote.
- `activate` saves without a transaction and emits no event or analytics. Its only side effect beyond the save is the audit record. Only `deactivate` publishes an outbox event and an analytics event.
- Audit and analytics calls are not awaited.
- The deactivation analytics event omits a target id (the code comment points to `create.ts`).
- Further docs: `docs/modules/users.md#activating-and-deactivating`.
