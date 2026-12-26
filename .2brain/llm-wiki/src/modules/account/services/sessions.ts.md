---
source: src/modules/account/services/sessions.ts
source_sha256: 2383d933c9345d17cccb494408301640444113325ff9eaa5bcd19ba7ebe8d8ee
context_sha256: 60ca1f8005be84f00166502b56d6971177d6ad416b5ec597f3c2663ec0b32565
generated_at: 2026-12-25T00:00:28.879297+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/sessions.ts

## Purpose
Service layer for an account's own session data. It supplies the live-session listing behind `GET /account/sessions`, the session metadata for the data export, and the session and token deletion used in a hard account erasure. It never exposes credentials. A live refresh token or session id is as good as a password, so clients revoke by family id.

## Key elements
- `sessionsList(userId, request)` returns the caller's live sessions for the active mode, newest sign-in first. It calls `activeStrategy().list(userId, sessionCredentialOf(request))`. The request identifies the caller's own session so it can be marked `current`. A caller with no session of their own (for example a bare access token) gets every row as `current: false`.
- `sessionGet(userId, sessionId, request)` calls `sessionsList` and finds the row whose `id` matches. It resolves to `undefined` if the session is not the caller's, is not live, or never existed.
- `exportSessions(userId)` reads live rows with `sessionRepository.listLive(userId, undefined, new Date())`. It reduces them with `newestPerFamily` and maps each through `presentExportSession`. The result is `ExportSession[]`, which is metadata only and has no credential.
- `eraseSessionsAndTokens(userId, session)` runs `sessionRepository.removeAll` and then `verificationTokenRepository.removeAll`, in that order. Both deletes use the passed Mongoose `ClientSession`, so they join the hard-delete transaction.

## Relationships
- `../repository`: provides `sessionRepository` (`listLive`, `removeAll`) and `verificationTokenRepository` (`removeAll`).
- `../presenter`: provides `presentExportSession`, which shapes export rows.
- `../session/listing`: provides `newestPerFamily`, which keeps one row per session family.
- `../session/strategy`: provides `activeStrategy()`, which does the actual listing, and the `SessionRequest` type.
- `../session/session`: provides `sessionCredentialOf`, which pulls the caller's session credential from the request.
- `@types` (`src/types/index.ts`): provides the `Session` and `ExportSession` types.

## Notes
- Listing goes through the active strategy, so the result depends on which session mode is configured. Export reads the repository directly and passes `undefined` as its second `listLive` argument.
- `sessionGet` filters the full list in memory. It does not query by id.
- The erasure only deletes data. The caller has to supply the transaction session.
