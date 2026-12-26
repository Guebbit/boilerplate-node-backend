---
source: src/modules/account/controllers/get-account-export.ts
source_sha256: 03694b18f68a7125f68dffc4a3ad155c90e9903d3b42b94883a49c37a25cee43
context_sha256: b0b1810f9a5345d035d007d8291b2015aa37f7c6dece646274994c8efa7ba2e8
generated_at: 2026-12-24T23:51:58.582764+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-account-export.ts

## Purpose
Express controllers for `GET /account/export` (export status) and `GET /account/export/file` (download). They let an authenticated user see where their account export stands and stream the finished export file back to them. The service's ownership query is the authorization. The file route relies on `requireFreshAuth` as the identity proof.

## Key elements
- **`getAccountExportStatus(request, response)`**
  - Reads the user id from `request.authContext` (guaranteed by the `isAuthOrOwnerToken` middleware).
  - Calls `readOwnExport(userId)`.
  - Returns `404` with a localized "export not found" message if there is no export. Otherwise it returns `successResponse` with the status.
  - It needs no fresh session, because it carries only dates and a state, not personal data.
- **`getAccountExport(request, response)`**
  - Reads the user id from `request.authContext` (guaranteed by the `isAuth` middleware).
  - Calls `openOwnExport(userId, callerContextOf(request))`.
  - Returns `404` if nothing is opened.
  - Otherwise it sets `Content-Disposition: attachment` with the filename `account-export-<requestedDay>.json`, status `200`, and `Content-Type: application/json; charset=utf-8`. It also sets `Cache-Control: private, no-store`.
  - It then streams the file with `pipeline(opened.stream, response)`.

## Relationships
- `src/modules/account/services/export.ts`: supplies `readOwnExport` (status) and `openOwnExport` (a stream plus `requestedDay`, or a falsy value when there is none).
- `src/infrastructure/http/response.ts`: `rejectResponse` and `successResponse` build the 404 and status responses.
- `src/infrastructure/http/controller.ts`: `catchAs(response, label)` is the shared error handler. The labels used are `'getAccountExport'` and `'downloadAccountExport'`.
- `src/infrastructure/http/request.ts`: `callerContextOf(request)` builds the caller context passed to `openOwnExport`.
- `src/infrastructure/i18n/index.ts`: `t(...)` provides the localized 404 message.
- `src/infrastructure/adapters/logger.ts`: logs a warning when a download is aborted.
- `src/modules/account/routes.ts`: mounts these handlers and the auth middleware they depend on (`isAuthOrOwnerToken`, `isAuth`, `requireFreshAuth`).

## Notes
- The download is streamed, never buffered in memory. This is the reason the export is built as a job.
- The download body is not wrapped in the response envelope. The body is the `AccountExportResponse` document itself, so a saved file is the export and nothing else.
- Error handling has two paths. If headers are already sent, the handler logs `account export download aborted` and calls `response.destroy()`, since no envelope can be sent. Otherwise it delegates to `catchAs`.
- `pipeline` rejects if the client disconnects mid-download. That rejection goes through the same catch handler.
- An account has one live export, so the file route takes no id.
- The status handler uses a bare `.then` chain with `.catch(catchAs(...))`. The download handler returns `undefined` after sending the 404.
