---
source: src/modules/account/services/erasure-ledger.ts
source_sha256: f49a26c1c2300a208105ceff6f6bba97d929207a9bee24f5caac202072bfc113
context_sha256: 18c830d5468d225a832d0a61d295d6c20253e20b692e76bc88aa20fbeee214f4
generated_at: 2026-12-29T06:22:16.347101+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/erasure-ledger.ts

## Purpose
The erasure ledger records which accounts were erased, scheduled for deletion, or had a deletion canceled. Rows are kept longer than the oldest backup. After an old snapshot is restored, `ops:reapply-erasures` replays the ledger to erase those accounts again and restore deletion locks before the app opens. The ledger is needed because a restore also rolls back the `auditlogs` trail, and log lines can't be replayed.

## Key elements
- `recordErasure(subject, session)`: the `personalData.erase` hook. It writes an `erased` row inside the erasure's own transaction, so a rollback removes the row too. It uses `subject.erasedAt` if set (a repeat after a restore), otherwise the current time.
- `recordSchedule(userId, requestedAt, purgeAt, session?)`: writes a `scheduled` row with a stored `purgeAt`, so a later change to the grace setting can't move the date. It joins the lock's transaction and rejects with it.
- `recordCancellation(userId, canceledAt, session?)`: writes a `canceled` row. It joins the cancel's transaction when there is one. A staff cancel arrives from the outbox handler, which retries a rejection.
- `reapplyErasures(options)`: replays rows since `options.since` and returns a `ReapplyReport`. Steps:
  1. Groups the rows by account.
  2. Reapplies each account.
  3. Awaits `settleOutboxNudges()`.
  4. Sweeps the held jobs of erased accounts.
  5. Writes a restoration-log audit row.
- `ReapplyOptions`: `since`, plus optional `by` (defaults to the OS username) and `snapshot` (defaults to `'unspecified'`).
- `ReapplyReport`: ids per bucket (`erased`, `alreadyGone`, `rescheduled`, `unscheduled`, `unchanged`, `failed`) plus `heldJobsRemoved`.
- `countsOf(report)`: turns the report's lists into counts for compact log lines.
- Internal helpers:
  - `writeRow`: upserts a row that expires after `erasureLedgerRetentionMs()`.
  - `groupByUser`: keeps one row per kind per account.
  - `reapplyOne`: decides one account's outcome.

## Relationships
- **Repository and model:** it reads and writes through `erasureLedgerRepository` (`upsert`, `findSince`) from `../repository`. It uses the `ErasureLedgerKind` type from `../model` and the retention window from `../config`.
- **`users/friends/account`:** `accountUserService` does the actual work during replay: `eraseAgain`, `restoreDeletionState` and `purgeHeldJobsOf`.
- **`kernel/outbox`:** `settleOutboxNudges` is awaited before the held-jobs sweep.
- **`kernel/permissions`:** `systemCallerContext('User')` supplies the operator context.
- **`kernel/registry`:** supplies the `PersonalDataSubject` type for the erase hook.
- **`infrastructure/observability/audit` and `../audit`:** `recordAudit` writes an `AUTH_ERASURES_REAPPLIED` entry, from `accountAuditActions`. Its outcome is `failure` if any account failed.
- **`infrastructure/adapters/logger`:** logs per-account and sweep failures.
- **`scripts/ops/reapply-erasures.ts`:** the ops entry point that drives the replay.
- **Callers of the record functions:** these are not visible in this file. The neighbor list includes `account-deletion.ts`, `module.ts` and the integration test, but this file doesn't show how they use it.

## Notes
- Per account, `erased` wins over everything else. Otherwise the later of `scheduled` and `canceled` wins, so cancel-then-reschedule stays scheduled. A `scheduled` row without `purgeAt` is never replayed as a lock.
- Each account lands in exactly one bucket. If an account's held-jobs sweep throws, it is listed under `failed` as well as `erased`. A rerun can't redo that sweep, so the operator must restore again.
- The sweep runs last because the outbox re-sends restored pending rows, and a handler could create a new mail job for an address that was just erased. A failed sweep doesn't stop the audit row from being written.
- Replay is idempotent, and one account's failure is logged and counted without stopping the rest. A rerun retries `failed` accounts.
- The report and audit metadata hold ids only, never the addresses used to find the held jobs.
