---
source: src/modules/account/repository.ts
source_sha256: aaba95189c1cdd88d0a5cd1987416c1ebb066afc085b74b1e8e0f31c76ad53e6
context_sha256: 36822444e5d0fd857c588c2f26513adfd101860ac03399f996a4d2ec2d9ccb10
generated_at: 2026-12-29T06:21:05.319788+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/repository.ts

## Purpose
Query layer for the account module's MongoDB collections: `accountexports`, `sessions` and `verificationtokens`. It holds plain lean reads and atomic writes. Nothing here is paged or searched, so it doesn't use the shared repository factory. It only borrows helpers from `create-repository`.

## Key elements
- **`AccountExportRow`**: lean type of an export document.
- **`accountExportRepository`**: an explicitly annotated object (to avoid TS7056) that bundles these export functions:
  - `findByUserId`: finds the account's single export row.
  - `findById`: looks a row up by its own id. The worker uses it because it has an id and no session.
  - `insert`: creates a row. A duplicate-key error (`11000`) is raised when the account already has one, because the unique `userId` index enforces "one live export" under a race.
  - `settleBuilding`: moves a row from `building` to `ready` or `failed` exactly once. It filters on `status: 'building'`, so only the first of two racing job runs matches. It takes an optional `ClientSession` and returns the settled row, or `null` if the row was no longer `building`.
  - `deleteById`: deletes one row.
  - `deleteByUserId`: deletes all of an account's rows inside the erasure transaction. It returns the file names so the after-commit step can remove them from disk.
  - `findExpired`: returns a batch of rows with `expiresAt <= now`, for the reaper.
- **`SessionRow`, `NewSessionRow`**: lean session type, and the insert shape without `purgeAt`, `supersededAt`, `_id` and `__v`.
- **Session functions**:
  - `insertSession`: sets `purgeAt = expiresAt` on insert.
  - `findSessionByHash`: finds a row by credential digest in any state (live, superseded or expired). The caller decides what each state means.
  - `supersedeSession`: atomically claims a `jwt` row for rotation. It uses an aggregation-pipeline update (`updatePipeline: true`) to stamp `supersededAt` and shorten `purgeAt` using `$min` of `expiresAt` and `at + retentionMs`. It returns `true` for exactly one of N concurrent callers.
  - `touchSession`: stamps `lastUsedAt`, optionally throttled by `minIntervalMs`. It returns whether a write happened.
  - `listLiveSessions`: lists an account's live sessions, newest `startedAt` first. Live means not superseded and not past `expiresAt`. Passing `undefined` for `mode` lists every mode.
  - `removeSessionByHash`: logs out the current session. It is idempotent and returns the deleted count.
  - `removeSessionFamily`: deletes a whole family (the live row plus any rotated-away predecessor) by public id, scoped to the owner.
  - `removeSessionFamilyExcept`: deletes a family except the row with `keepHash`.
- **`FamilyActivity`** (internal interface): holds `lastActiveAt` (read by the idle timeout), `stampedAt` and `startedAt` (read by the staff lifetime cap).
- A function that finds the newest unexpired row of a family, for continuing a session from an access token's `sid` claim, starts near the end of the visible content. Its remaining code and the verification-token queries are not shown here.

## Relationships
- **`create-repository.ts`**: supplies `toObjectId` and the `Lean` type, which are used throughout.
- **`mongo-errors.ts`**: `isDuplicateKey` is imported here.
- **`model.ts`**: supplies `accountExportModel`, `erasureLedgerModel`, `sessionModel`, `verificationTokenModel` and their document and `ErasureLedgerKind` types.
- **`session-mode.ts`**: supplies the `SessionMode` type used to filter sessions.
- **`token-types.ts`**: supplies `ONE_LIVE_TOKEN_TYPES` and `VerificationTokenType`.
- **`@types`**: supplies `AccountExportStatus`.
- The `services/*` neighbors (export, export-job, export-rows, erasure-ledger, logout, revocation, sessions, tokens) are the likely consumers. The visible content doesn't show how each uses the repository, so this page doesn't claim specifics.

## Notes
- Concurrency safety relies on database filters, not application locks: `settleBuilding` filters on `status`, `supersedeSession` on `supersededAt: { $exists: false }`, and `insert` on the unique index.
- The TTL monitor lags, so reads such as `findSessionByHash` and `listLiveSessions` check expiry themselves instead of trusting that expired rows are gone.
- `removeSessionFamily` is scoped by `userId`, so a leaked family id from another user's session deletes nothing.
