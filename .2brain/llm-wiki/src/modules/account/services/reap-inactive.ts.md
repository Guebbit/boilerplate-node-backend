---
source: src/modules/account/services/reap-inactive.ts
source_sha256: 5a3e09ece9123b369bab30c4bd000c2462152b0b67b5b072e537c2ff009a0423
context_sha256: a5f7889656a263ca3574b137e98b989ec6cb245e7faa30fb558927133ca0aa2e
generated_at: 2026-12-14T11:22:50.988836+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/reap-inactive.ts

## Purpose
Implements the stages of the inactive-account reaper, kept separate from the cron script so the order the stages run in can be tested. It uses two day-count dials: `minimiseDays` (stage 0) and `inactiveDays` (stages 1–3).

## Key elements
- `reapInactiveAccounts({ inactiveDays, minimiseDays })`: the only export besides the counts type. It runs stage 0 if `minimiseDays > 0`, then stages 1–3 if `inactiveDays > 0`. Each dial set to `0` switches off its own stages. Stage 0 runs even when deletion is off. It returns `InactiveReapCounts`.
- `InactiveReapCounts`: exported interface with `minimised`, `warned`, `softDeleted` and `hardDeleted`. A stage that was off or had nothing to do reports `0`.
- `minimiseStage`: stage 0. Calls `accountUserService.minimiseInactiveBefore` for accounts quiet past `minimiseDays`, logs the result, and returns the `minimised` count. Per-account failures are logged and retried the next night, and they don't stop the rest.
- `deletionStages`: stages 1–3.
  1. **Warn**: `findInactiveUnwarned`, then `warn` for each user.
  2. **Soft delete**: `findWarnedStillInactive(daysAgo(GRACE_DAYS))`, then `softDeleteInactive` with `systemCallerContext('User')`.
  3. **Hard delete**: `findReaperSoftDeletedPastGrace(daysAgo(GRACE_DAYS))`, then `eraseInactive` with a system context.
- `warn`: builds the mail with `inactivityWarningEmail`, using the user's locale or `getDefaultLocale()`. It enqueues it with `enqueueEmail`, then calls `markInactivityWarned` so the account isn't warned twice.
- `GRACE_DAYS = 30`: the fixed pause between the warning, the soft delete and the hard delete. It is deliberately not configurable.
- `daysAgo`: returns the moment `days` days before now, using `DAY_MS`.

## Relationships
- `src/modules/users/friends/account.ts` (`accountUserService`): all account queries and mutations go through it (minimise, find, warn-stamp, soft delete, erase).
- `src/modules/users/index.ts` (`UserDocument`): the user type that `warn` takes.
- `src/modules/account/emails.ts`: supplies `inactivityWarningEmail` and `greetableName`.
- `src/infrastructure/adapters/mailer.ts`: `enqueueEmail` queues the warning mail.
- `src/infrastructure/i18n/index.ts`: `getDefaultLocale` is the locale fallback.
- `src/infrastructure/adapters/logger.ts`: logs stage completion and warnings.
- `src/kernel/permissions.ts`: `systemCallerContext('User')` supplies the audit context for the deletes.
- `src/domain-primitives/time.ts`: `DAY_MS`.
- The caller owns the cron job, its lease, hook registration and translation boot. The neighbors `src/modules/account/jobs.ts` and `src/modules/account/services/index.ts` are likely the callers, and the integration test `src/modules/account/tests/integration/reap-inactive.test.ts` covers the stage order, but neither relationship is visible in this file.

## Notes
- Needs every module's hooks registered, because minimise and erase come from the module manifests. It also needs translations booted for the warning mail.
- `greetableName` is passed `user.email` so the display name is used only when the address is the verified one. The mail also goes to accounts that never verified, and a display name is user-supplied text.
- `softDeleteInactive` returns `false` if the account gained a staff role since the read. The account is then left alone, not counted, and logged with `logger.warn`.
- Deletes pass a system context because no request is behind them and nobody is at the keyboard. The audit trail is the only record.
- Stages run sequentially, and `warn` and the delete loops are awaited one account at a time. In stages 1 and 3 a failure isn't caught here, so it propagates and aborts the run. Stage 0 handles per-account failures inside the service.
- Stage 3's `hardDeleted` count is `toHardDelete.length`, the number found, not a count of confirmed erasures.
