---
source: src/modules/account/services/purge-deletions.ts
source_sha256: a5afc6cd8ef9f15b7886e200d9cccbfd8b805bfff9ce05a63ea4a92de91f5010
context_sha256: f5aeb7303ff342f0abce7067e1e6c8a3b1c52c9508fb4ab01f804fca720d557f
generated_at: 2026-12-14T11:22:33.643145+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/purge-deletions.ts

## Purpose
Erases every account whose self-deletion grace period has expired. The `reap:scheduled-deletions` job runs it hourly. Only this purge discharges GDPR Art. 17. The lock applied when deletion is requested is only a restriction. See `docs/understand/data-retention-accounts.md#self-deletion-a-grace-under-one-month`.

## Key elements
- `PurgeCounts` is an interface with three counters. `purged` counts accounts erased. `skipped` counts accounts restored between the read and the erase. `failed` counts accounts whose erasure threw.
- `purgeOne(user)` is an internal function that erases one account and returns which `PurgeCounts` key applies (`'purged'`, `'skipped'` or `'failed'`).
  - It copies `id`, `email`, `locale` and a greetable name before the erase, because the document no longer exists afterwards.
  - It calls `accountUserService.eraseScheduledDeletion(user, context)`. A falsy result means the account was restored, so it returns `'skipped'`.
  - On success it records a `AUTH_ACCOUNT_DELETE_COMPLETED` audit entry, increments `authAccountDeleteTotal{status:'purged'}` and sends an account-deleted email without awaiting it.
  - On a thrown error it increments `authAccountDeleteTotal{status:'failure'}`, logs the error and returns `'failed'`.
- `purgeScheduledDeletions()` is the exported entry point.
  - It loads due accounts with `findDueScheduledDeletions(new Date())`.
  - It purges them sequentially.
  - It logs a summary and returns the `PurgeCounts`.

## Relationships
- **`src/modules/users/friends/account.ts`**: `accountUserService` supplies `findDueScheduledDeletions` and `eraseScheduledDeletion`, which do the actual lookup and erasure.
- **`src/modules/users/index.ts`**: provides the `UserDocument` type.
- **`src/kernel/permissions.ts`**: `systemCallerContext('User')` builds the caller context for the erase and the audit entry.
- **`src/infrastructure/observability/audit.ts`** and **`src/modules/account/audit.ts`**: `recordAudit` and `accountAuditActions` write the completion audit entry.
- **`src/modules/account/emails.ts`** and **`src/modules/account/services/mail.ts`**: build the goodbye email with `accountDeletedEmail`, `greetableName` and `recipientLocale`, and send it with `sendAccountMail`.
- **`src/modules/account/metrics.ts`**: the `authAccountDeleteTotal` counter.
- **`src/infrastructure/adapters/logger.ts`**: logs failures and the run summary.
- **`src/modules/account/jobs.ts`**: the job runner. The header names `reap:scheduled-deletions` as the job that calls this module.

## Notes
- A failure on one account is logged and counted without stopping the run. The account stays due, so the next run retries it.
- The caller owns three things: registering every module's erase hooks, booting translations, and holding the job's lease.
- The due cutoff uses app time (`new Date()`), not database time, because the demo clock moves only the app's clock.
- The goodbye email is sent fire-and-forget with `void`. The comment says `sendAccountMail` never rejects, because `enqueueEmail` logs its own failures.
