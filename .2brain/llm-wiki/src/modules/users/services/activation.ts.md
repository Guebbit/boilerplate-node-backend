---
source: src/modules/users/services/activation.ts
source_sha256: 34e3bf5f0041c8c5631f39c39b3ae7897a8707f54d53218887d18358379aa56e
context_sha256: 39f2ef8aa4f0976e3ba5555ceb00a109aae63af19c9d4a806d56ecd0b0bd0420
generated_at: 2026-12-25T00:35:01.624574+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/activation.ts

## Purpose
Switches a user account on or off via `activate` and `deactivate`. Deactivation is currently a ban, so it also ends every session in the same transaction. Without that, the old tokens would work again as soon as the account was reactivated. Both operations return 409 instead of reporting success on a repeat.

## Key elements
- **`activate(id, context)`**: Runs inside `withClearedAccount`. It returns 409 `USER_ALREADY_ACTIVE` if the user is already active. Otherwise it sets `active = true`, saves through `userRepository`, records an `ADMIN_USER_UNBANNED` audit entry, and returns 200 with the saved user. Sessions that were ended stay ended, so the owner has to log in again.
- **`deactivate(id, context)`**: Also runs inside `withClearedAccount`. It returns 409 `USER_ALREADY_INACTIVE` if the user is already inactive. Otherwise it sets `active = false`. Then it opens one transaction (`withTransaction`) and uses `announceWithin` to do three things:
  - bump the session epoch with `bumpSessionEpoch`;
  - save the user;
  - publish a `USER_DEACTIVATED` outbox event with `userId` as the payload and aggregate id.
- After the commit, `deactivate` calls `nudgeOutbox()`, records an `ADMIN_USER_BANNED` audit entry, and emits a `USER_DEACTIVATED` analytics event. It then returns 200 with the saved user.

Both functions return `Promise<ResponseSuccess<UserDocument> | ResponseReject>`. Besides the 409s, `withClearedAccount` gives them a 404 when the user doesn't exist and a 403 `ROLE_MANAGEMENT_REQUIRED` when the caller may not manage a staff account.

## Relationships
- **`./cleared-account`**: `withClearedAccount` loads the target user and checks the caller against it. Both functions run their logic inside its callback.
- **`./credentials`**: `bumpSessionEpoch` invalidates the account's sessions during deactivation.
- **`../repository`** (`src/modules/users/repository.ts`): the `userRepository` it exports persists the change through its `save` method. `deactivate` passes the transaction session.
- **`../model`**: provides the `UserDocument` type.
- **`@kernel/outbox`**: `announceWithin` writes the event inside the transaction. `nudgeOutbox` wakes the relay afterwards.
- **`../events`**: provides the `USER_DEACTIVATED` event name.
- **`@infrastructure/runtime/database`**: `withTransaction` supplies the session.
- **`@infrastructure/http/response`**: `generateSuccess` and `generateReject` build the responses.
- **`@infrastructure/i18n`**: `t` supplies the localized messages for the 409 responses.
- **`@infrastructure/observability/audit`** and **`../audit`**: `recordAudit` is called with `usersAuditActions`.
- **`@infrastructure/observability/analytics`** and **`../analytics`**: `emitAnalyticsEvent` and `buildAnalyticsBase` are called with `usersAnalyticsEvents`.
- **`./index`** (the services barrel): listed as a graph neighbor. This file only exposes its two functions, so it is presumably re-exported there.

## Notes
- `active ?? true` means a user whose `active` field is unset counts as active.
- The outbox nudge, audit record, and analytics event in `deactivate` all run after the transaction commits. A code comment says the nudge must come after the commit because the relay reads what the transaction wrote.
- The transaction ties the session-epoch bump to the `user.deactivated` announcement. The doc comment says this purges the account's one-time links exactly when its sessions die.
- `activate` has no transaction, outbox event, or analytics event. It only saves and records an audit entry.
- The analytics event is emitted without a target id, following `create.ts`.
