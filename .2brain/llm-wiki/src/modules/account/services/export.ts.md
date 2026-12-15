---
source: src/modules/account/services/export.ts
source_sha256: 17115c96a6a8122d6a7ce29f156ab1dc98ceb526d43e790eeee0c1ab1cf3eaa6
context_sha256: 49473b0ec19acef07908e590bca90489276bd4f98be4a87c495e93644b3ab1e4
generated_at: 2026-12-14T11:20:11.193003+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/export.ts

## Purpose
Implements the account "data export" feature (`POST /account/export` and `GET /account/export`, GDPR Art. 15/20) as a background job. A request records an `account_export` row and queues a build. A worker (`./export-job.ts`) writes the file, and a mailed link downloads it. Each account has one live export. A `building` row is returned as is, and a `ready` or `failed` one is deleted and replaced by a new request.

## Key elements
- `requestExport(userId, context)` loads the caller's own account through `withOwnAccount`, with `accountUserService.getById` as the loader. It picks or creates a row, records an audit event, dispatches the job if the row is new, and returns `202` with the presented export. It returns `401` if the account is gone and `429` if the mail budget refuses.
- `readOwnExport(userId)` returns the caller's `AccountExport`, or `undefined` if there is none or it is past retention. A `building` row older than the build limit is shown as `failed`.
- `openOwnExport(userId, context)` returns `{ stream, requestedDay }` only for a `ready`, unexpired row whose file exists. Every other case gives `undefined`. It audits the download.
- `eraseExports(userId, session)` is this module's `personalData.erase`. Row deletion runs in the erasure transaction. File deletion is returned as an `AfterErase` step that runs only after commit.
- `settleInlineExports()` waits for inline builds, for tests. It uses `settleWithin` with a 30s ceiling.
- Internal helpers:
  - `insertRow` inserts a fresh `building` row.
  - `dispatch` queues the job on `WORKER_CHANNELS.ACCOUNT_EXPORT`.
  - `rowOrRefusal` decides which row to answer with, or returns the 429.
  - `isRow` is a type guard for the result of `rowOrRefusal`.
  - `isStale` flags a `building` row older than `EXPORT_BUILD_LIMIT_MS` (30 minutes).

## Relationships
- **Controllers:** `src/modules/account/controllers/post-account-export.ts` and `src/modules/account/controllers/get-account-export.ts` are the route entry points, and presumably call `requestExport`, `readOwnExport` and `openOwnExport`.
- **`./export-job`, `./export-rows`, `./export-store`:** `runExportJob` runs the build inline, `removeRow` deletes an old row, and `openExport`/`removeExport` read and delete the file.
- **`../repository`:** `accountExportRepository` is used for `insert`, `findByUserId` and `deleteByUserId`.
- **`@infrastructure/adapters/job-dispatch`:** `dispatchJob` queues the job. An `'inline'` outcome makes this file run the build in-process.
- **`@infrastructure/persistence/mongo-errors`:** `isDuplicateKey` handles the unique-index race.
- **`@infrastructure/observability/audit` and `../audit`:** `recordAudit` is called with the `AUTH_DATA_EXPORT_REQUESTED` and `AUTH_DATA_EXPORT_DOWNLOADED` actions.
- **`../mail-budget`:** `mailRecipientRefusal` charges the mailbox budget before a new build.
- **`../config`:** `exportRetentionMs` sets `expiresAt`.
- **`../emails`:** `recipientLocale` picks the locale for the job payload.
- **`@infrastructure/http/response`:** `generateSuccess` and the `ResponseSuccess`/`ResponseReject` types.
- **`@infrastructure/adapters/logger`:** logs inline build failures.
- **`@infrastructure/runtime/settle`:** `settleWithin`.
- **`@domain-primitives/time`:** `MINUTE_MS`.
- **`@kernel/registry`:** supplies the `AfterErase` type. The header says sections come from each owning module's `collect` via `PersonalDataSection`.

## Notes
- The mail budget is checked before the old export is deleted, so a refused request leaves a `ready` export downloadable.
- A reused `building` row costs no mail budget. It is audited with `metadata: { reused: true }` and gets no new job.
- If two requests race, the unique index lets one insert win and the other gets the winner's row, with `created: false`.
- Inline builds are not awaited. The response is sent first, and failures are only logged.
- The build is not cancelled at the 30-minute limit. A late finish finds its row gone and deletes its own file.
- Inline builds have no broker redelivery. A deploy that cuts one off leaves the row `building` until it goes stale, and the person can then ask again.
- Expired rows count as nonexistent even before the nightly `reap:account-exports` sweep removes them.
- `requestedDay` is the row's `createdAt` in UTC (`YYYY-MM-DD`).
- Re-authentication (`requireFreshAuth`) is enforced on the routes, not in this file.
