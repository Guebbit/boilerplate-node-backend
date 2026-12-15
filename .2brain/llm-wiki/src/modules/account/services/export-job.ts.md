---
source: src/modules/account/services/export-job.ts
source_sha256: 5aee225ffd7637f62b6ed280c1648baed0085587fb096f16471963a89b330486
context_sha256: 10873aa69f553195569d42e050ca10f62ddb745dc2d50c6f09d7b39186d5d017
generated_at: 2026-12-14T11:19:23.739044+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/export-job.ts

## Purpose
The export worker for the account module. It builds one account's personal-data export, streams it into the private export store, and mails the requester a link. It runs from the `worker.account.export` queue, or inline after the response when there is no broker. Sections are collected and appended one at a time, so peak memory is the largest single section and not the whole export.

## Key elements
- `runExportJob(job)` is the only export. It loads the export row and returns `true` if the row is missing or no longer `building`. It then loads the account. If the account is gone, it fails the job. Otherwise it builds the file and settles the row. It resolves `true` once the job is settled either way. A thrown database error rejects, so the queue requeues the job.
- `appendSections` writes a JSON object, one `"name": value` member per registered `PersonalDataSection`, and ends it with `exportedAt`. A section that resolves `undefined` is skipped. A section that rejects fails the build. The build also fails if no `profile` section answered.
- `buildAndSettle` calls `writeExport` with `appendSections` over `personalDataSections()`, then settles the row as `ready`.
- `settleAnnouncing` moves a `building` row to `ready` or `failed` and publishes `ACCOUNT_EXPORT_READY` or `ACCOUNT_EXPORT_FAILED` in the same transaction (`announceInTransaction`). It sets the expiry to now plus `exportRetentionMs()`. It returns `null` if the row was no longer `building`.
- `afterBuild` mails the link if this run settled the row. Otherwise it calls `removeFileIfRowGone`.
- `fail` logs the error and settles the row as `failed`. If this run settled it, it increments `accountExportFailedTotal`, removes the half-built file, and mails a failure notice.
- `removeFileIfRowGone` deletes the file only if the row no longer exists.
- `mailRequester`, `mailLink` and `mailFailure` look up the account's own address and send through `sendAccountMail`. The ready link is sent as urgent and the failure notice is not.

## Relationships
- `src/modules/account/services/export-store.ts` supplies `writeExport`, `removeExport` and the `AppendExport` type for the file.
- `src/modules/account/repository.ts` supplies `accountExportRepository` (`findById`, `settleBuilding`) and the `AccountExportRow` type.
- `src/modules/account/services/personal-data-registry.ts` supplies the sections to collect. `src/kernel/registry.ts` defines the `PersonalDataSection` and `PersonalDataSubject` types.
- `src/kernel/outbox.ts` supplies `announceInTransaction`. `src/modules/account/events.ts` supplies the event names.
- `src/modules/account/emails.ts` supplies `exportReadyEmail`, `exportFailedEmail` and `greetableName`. `src/modules/account/services/mail.ts` supplies `sendAccountMail`.
- `src/modules/account/config.ts` supplies `exportRetentionMs`. `src/domain-primitives/time.ts` supplies `DAY_MS`, used to show the retention period in days in the mail.
- `src/modules/account/metrics.ts` supplies the `accountExportFailedTotal` counter. `src/infrastructure/adapters/logger.ts` supplies `logger`.
- It also uses `accountUserService` and `personalDataSubjectOf` from `@modules/users`, and the `AccountExportJobPayload` type from `@types`.
- `src/modules/account/services/export.ts` is the module this file's header names as the place the job is enqueued or run inline. `src/modules/account/module.ts` is not imported here. `src/modules/account/tests/integration/export.test.ts` covers this behavior.

## Notes
- Failure is a state, not a rejection. A failed build gives a `failed` row and an acknowledged job, so the queue does not redeliver a job that would fail the same way.
- The job is safe to run twice. Only a row still `building` is built, and only the run that settles it mails the link. A run that loses the race removes its file only if the row is gone. If a sibling settled the row, the file is left alone.
- The mail address and subject come from the stored account, not from the queue message. The message only names the account.
- The final handler is a two-argument `.then(onOk, onErr)` on purpose. A failure after the row is `ready`, such as the mail, must not reach `fail`, which would delete a good file.
- A mail that cannot be queued is logged and not escalated. The file stays downloadable, and asking again replaces the export and mails a fresh link.
- If the account is erased before mailing, the mail is silently skipped.
