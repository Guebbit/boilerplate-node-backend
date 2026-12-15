---
source: src/modules/account/model.ts
source_sha256: 58decf841ada62a38611c01842edae714125144a413e6df82f5a6dd53670b364
context_sha256: a7675879bf469a9c69fa5ae5a5e8093ba3258dbbf04e092aa8a451c0b505617d
generated_at: 2026-12-14T11:14:57.530277+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/model.ts

## Purpose
Defines the Mongoose schemas, document interfaces, and compiled models for the four collections the account module owns: `accountexports`, `sessions`, `verificationtokens`, and `erasureledgers`. These rows are never serialized to the wire as-is. The contract's shapes are built from them by hand, and token digests are stripped from `toJSON` regardless.

## Key elements
- **`EXPORT_STATUSES`**: the values of `AccountExportStatus` (from `@types`). A row is `building` until the worker settles it, then moves to one of the other two.
- **`AccountExportDocument` / `accountExportSchema` / `accountExportModel`**: one data-export request per account.
  - `file` names the file in the private export store.
  - `createdAt` is set by the request, not by Mongoose.
  - `expiresAt` is when the reaper deletes the row and its file, and is moved forward once the build is ready.
  - `userId` is `unique`, so one live export per account is enforced by the database.
  - An index on `expiresAt` serves the reaper's read.
- **`SessionDocument` / `sessionSchema` / `sessionModel`**: one row per refresh token in `jwt` mode, or one row per session in `cookie` mode.
  - `familyId` is the session's external id and stays stable across rotation.
  - `tokenHash` is unique and omitted from serialization.
  - `authTime` is the step-up clock.
  - `supersededAt` marks a rotated `jwt` token.
  - `expiresAt` is checked on reads, while `purgeAt` drives the TTL index (`expireAfterSeconds: 0`).
  - `amr`, `remember` and `device` are cookie mode only.
  - A compound index on `{ userId, familyId }` serves listing, revoking, and logout everywhere.
- **`VerificationTokenDocument` / `verificationTokenSchema` / `verificationTokenModel`**: one-time links or challenges in flight. Spending a token deletes its row.
  - `type` is restricted to `VERIFICATION_TOKEN_TYPES`.
  - `tokenHash` is unique and omitted from serialization.
  - `sentAt` is the base for resend cooldowns.
  - `amr` is used only by MFA challenges.
  - A TTL index on `expiresAt` deletes expired rows.
  - A partial unique index on `{ userId, type }` applies only to `ONE_LIVE_TOKEN_TYPES`.
- **`ERASURE_LEDGER_KINDS` / `ErasureLedgerKind`**: `'erased' | 'scheduled' | 'canceled'`.
- **`ErasureLedgerDocument` / `erasureLedgerSchema` / `erasureLedgerModel`**: a deletion record that stores no content data.
  - `userId` is not a reference.
  - `purgeAt` is only set on `scheduled` rows and holds the date promised to the owner.
  - `expiresAt` TTL-deletes the row.
  - Indexes: unique `{ userId, kind }`, `{ at }` for `ops:reapply-erasures`, and a TTL on `expiresAt`.
- **`AccountExportModel`, `SessionModel`, `VerificationTokenModel`, `ErasureLedgerModel`**: `Model<...>` type aliases.

## Relationships
- **`@infrastructure/persistence/serialize`**: `applySerialization` is called on the session and verification-token schemas with `omit: ['tokenHash']`.
- **`./token-types`**: supplies `VERIFICATION_TOKEN_TYPES`, `ONE_LIVE_TOKEN_TYPES` and the `VerificationTokenType` type.
- **`./session-mode`**: supplies `SESSION_MODES` and the `SessionMode` type, used for the `mode` enum.
- **`@types`** (`src/types/index.ts`): supplies the `AccountExportStatus` enum.
- **`./repository`**: the doc comments say queries live there and that it queries these models.
- **`./services/export-store`** (referenced in comments): holds the export files named by `file`.
- **`./services/erasure-ledger`, `./index`, and the tests** (contract, integration, unit, and `factories`): these are graph neighbors that depend on this file, so they presumably consume its models and types. The file itself does not say how.

## Notes
- None of the schemas use `timestamps`. Date fields (`createdAt`, `startedAt`, `lastUsedAt`, `at` and others) are set explicitly.
- TTL indexes use per-row dates with `expireAfterSeconds: 0`, so changing a lifetime or retention setting never requires an index rebuild. The MongoDB TTL monitor can lag by up to a minute, so reads still check `expiresAt`.
- A `jwt`-mode session row is kept after rotation for its reuse-detection window (`purgeAt` is earlier than `expiresAt`), so a replayed token can be told from a stale one.
- Rows of the other session mode are never listed or honored.
- Repeat erasure events move `at` instead of adding a row, because of the unique `{ userId, kind }` index.
- Only digests (sha256) of credentials are stored, never the credential values.
