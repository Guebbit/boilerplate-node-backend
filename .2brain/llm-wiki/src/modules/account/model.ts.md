---
source: src/modules/account/model.ts
source_sha256: 2f059c8ff87770413793b9a25ec1cf4673595cddba2a8565f76a685c6d94abc7
context_sha256: a7675879bf469a9c69fa5ae5a5e8093ba3258dbbf04e092aa8a451c0b505617d
generated_at: 2026-12-29T06:18:49.069712+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/model.ts

## Purpose
Defines the Mongoose documents, schemas, indexes and compiled models for the four collections the account module owns: `accountexports`, `sessions`, `verificationtokens` and `erasureledgers`. The rows are never sent to clients as-is. The contract's shapes are built from them by hand, and token digests are stripped from `toJSON` regardless.

## Key elements
- **`EXPORT_STATUSES`**: the values of `AccountExportStatus` (from `@types`). A row is `building` until the worker settles it, then it takes one of the other two.
- **`AccountExportDocument`, `accountExportSchema`, `accountExportModel`**: one export per account (collection `accountexports`).
  - `userId` is `unique`, so only one live export per account can exist, enforced by the database.
  - `file` is the file's name in the export store. It is the row's id plus `.json`.
  - `createdAt` is set by the request and `expiresAt` is moved deliberately, so `timestamps` is off.
  - `expiresAt` is indexed for the reaper.
- **`SessionDocument`, `sessionSchema`, `sessionModel`**: one row per refresh token in `jwt` mode, or one row per session in `cookie` mode.
  - `familyId` is the session's external id and stays stable across rotation.
  - `mode` records which mode issued the row.
  - `tokenHash` is `unique` and is omitted from serialization.
  - `jwt` rotation adds a successor row with the same `familyId` and stamps the old row `supersededAt`.
  - `authTime`, `amr`, `remember` and `device` are cookie-mode only.
  - `epoch` is the account session epoch the session was proved under. A row without one is dead.
  - `startedAt` is copied to rotation successors.
  - `expiresAt` is checked on reads. `purgeAt` drives the TTL index.
- **`VerificationTokenDocument`, `verificationTokenSchema`, `verificationTokenModel`**: one-time links and challenges.
  - `type` is restricted to `VERIFICATION_TOKEN_TYPES`.
  - Spending a token deletes its row, so there is no "used" state.
  - `tokenHash` is `unique` and omitted from serialization.
  - `sentAt` is what resend cooldowns measure from.
  - `amr` and `epoch` are for MFA and sign-in challenges.
  - `address` is for email-change links.
- **`ERASURE_LEDGER_KINDS`, `ErasureLedgerKind`**: `'erased' | 'scheduled' | 'canceled'`.
- **`ErasureLedgerDocument`, `erasureLedgerSchema`**: the ledger row holds only `userId`, `kind`, `at`, optional `purgeAt` and `expiresAt`.
  - It has no content data such as email, ip or user agent (SDM Baustein 60).
  - `userId` is not a reference, because the user document is gone once a row says `erased`.
  - `purgeAt` is set on `scheduled` rows only. It is stored so a later change to the grace setting cannot move a date already promised.
  - The index on `{ userId, kind }` is unique, so a repeat moves `at` instead of adding a row.
- **`*Model` type aliases** (`AccountExportModel`, `SessionModel`, `VerificationTokenModel`, `ErasureLedgerModel`): typed `Model<...>`. Queries live in `./repository`.

## Indexes
- `accountexports`: `{ expiresAt: 1 }` for the reaper.
- `sessions`:
  - `{ purgeAt: 1 }` with `expireAfterSeconds: 0`. It is a per-row date, so changing a lifetime never rebuilds the index.
  - `{ userId: 1, familyId: 1 }` for listing, revoking and logging out everywhere.
- `verificationtokens`:
  - `{ expiresAt: 1 }` as a TTL index.
  - A unique partial index on `{ userId, type }`, limited to the types in `ONE_LIVE_TOKEN_TYPES`. Kinds that allow several live rows, such as delete confirmations and MFA challenges, are not constrained.
- `erasureledgers`: unique `{ userId, kind }`.

## Relationships
- **`@infrastructure/persistence/serialize`**: `applySerialization(schema, { omit: ['tokenHash'] })` is applied to the session and verification-token schemas.
- **`./token-types`**: supplies `VERIFICATION_TOKEN_TYPES`, `ONE_LIVE_TOKEN_TYPES` and the `VerificationTokenType` type.
- **`./session-mode`**: supplies `SESSION_MODES` and the `SessionMode` type.
- **`@types` (`src/types/index.ts`)**: supplies `AccountExportStatus`.
- **`./repository`**: the code that queries these models, per the "Queries live in `./repository`" doc comments.
- **`./services/export-store`**: holds the export files named by `file`. It is referenced in the module doc but not imported.
- **`./services/erasure-ledger.ts` and the tests** (contract, integration, unit, `factories.ts`): are listed as graph neighbors. Their use of the models is not visible in this part of the file.
- **`src/modules/account/index.ts`**: listed as a graph neighbor. Its use of the models is not visible in this part of the file.

## Notes
- Expiry has two layers. Reads must still check `expiresAt`, because the MongoDB TTL monitor lags by up to a minute.
- The doc comment on `erasureLedgerSchema` and the `ErasureLedgerDocument` field comments describe repeats and `expiresAt` retention. The comment on `expiresAt` says the database deletes the row at `at` plus the ledger retention.
- `userId` on `accountexports`, `sessions` and `verificationtokens` references `'User'`. The ledger's `userId` does not.
