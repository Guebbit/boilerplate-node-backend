---
source: src/modules/account/repository.ts
source_sha256: eee4818875eddc3bb9d2369f51a4f8a106f9bf8d283517a667dc7ae462a60e38
context_sha256: a794afbf2e198b3defc7accfc42d2f773c7140902e3aba2d9195e58561a7f9cd
generated_at: 2026-12-24T23:57:34.733035+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/repository.ts

## Purpose
Data-access layer for the account module's `accountexports`, `sessions` and `verificationtokens` collections. It offers plain lean reads and atomic writes. Nothing here is paged or searched, so it doesn't use the shared repository factory and only takes its `toObjectId` and `Lean` helpers.

## Key elements

**Account export repository** (`accountExportRepository`, one row per account at most)
- `findByUserId` / `findById`: lean lookups by owner or by row id. `findById` is the worker's lookup, since the worker holds an id and no session.
- `insert`: inserts a row whose `_id` is already chosen so `file` can name it. It rejects with duplicate-key `11000` if the account already has one. The unique `userId` index is what enforces "one live export" under a race.
- `settleBuilding`: moves a row out of `building` to `ready` or `failed` and sets a new `expiresAt`. The filter on `status: 'building'` means only the first of two racing job runs matches. It returns `null` if the row was replaced, erased or already settled. It accepts an optional transaction session.
- `deleteById`: deletes one row.
- `deleteByUserId`: runs inside the erasure transaction. It deletes all of an account's rows and returns the file names they pointed at, so the after-commit step can remove the files.
- `findExpired(now, limit)`: returns a batch of rows past `expiresAt`, for the reaper.
- The repository object has an explicit type annotation to avoid TS7056.

**Session functions** (the session section; the visible portion is cut off partway)
- Types: `AccountExportRow`, `SessionRow` and `NewSessionRow` (a session row without `_id`, `purgeAt`, `supersededAt` and `__v`).
- `insertSession`: sets `purgeAt` to `expiresAt` on insert.
- `findSessionByHash`: finds a row by credential digest in any state. The caller interprets live, superseded or expired.
- `supersedeSession`: claims a `jwt` row for rotation exactly once, using an aggregation-pipeline update. It stamps `supersededAt` and shortens `purgeAt` to `$min` of `expiresAt` and `at + retentionMs`. It returns `true` only for the one winning caller.
- `touchSession`: stamps `lastUsedAt`, optionally throttled by `minIntervalMs`. It returns whether a write happened.
- `listLiveSessions`: lists a user's unsuperseded, unexpired sessions, newest sign-in first. It can filter by `SessionMode`, and `undefined` lists every mode (used by the data export).
- `removeSessionByHash`: idempotent logout of one credential.
- `removeSessionFamily`: deletes a whole session family (the live row and its rotated-away predecessors). It is scoped to the owner.
- `removeSessionFamilyExcept`: deletes a family except one kept digest.
- `FamilyActivity` (internal interface): `lastActiveAt`, `stampedAt?` and `startedAt`, used for idle-timeout and lifetime-cap checks. The code that builds it is past the visible portion.

The file also imports the erasure-ledger and verification-token models and `ONE_LIVE_TOKEN_TYPES`, `isDuplicateKey` and `ErasureLedgerKind`. Their use is beyond the visible portion.

## Relationships
- `create-repository.ts`: provides `toObjectId` (string ids to ObjectIds) and the `Lean` type.
- `mongo-errors.ts`: provides `isDuplicateKey`, imported for duplicate-key handling.
- `model.ts`: provides the Mongoose models (`accountExportModel`, `sessionModel`, `verificationTokenModel`, `erasureLedgerModel`) and their document types.
- `session-mode.ts`: provides the `SessionMode` type used to filter sessions.
- The `services/*` files (export, export-job, export-rows, erasure-ledger, logout, previous-email-cleanup, revocation, sessions, tokens) and `presenter.ts` are the module's consumers. This page doesn't show which one calls which function. The doc comments mention the export worker, the reaper, the erasure transaction, logout and the sessions list.

## Notes
- Expiry is checked in queries (`listLiveSessions`) because the TTL monitor lags. An expired row can still be found by `findSessionByHash`.
- A live session's `purgeAt` equals its `expiresAt`. Rotation shortens `purgeAt` to the reuse-detection window, so a replayed old token can still be recognized as theft.
- `settleBuilding` and `supersedeSession` get their exactly-once behavior from conditional filters on the update, not from locks.
- Functions that take a `ClientSession` (`settleBuilding`, `deleteByUserId`) are meant to join the caller's transaction.
