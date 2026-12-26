---
source: src/modules/account/model.ts
source_sha256: 22054b291b89101672357105806d4f728f629d8d6de2c8c044b229790240d81f
context_sha256: a7675879bf469a9c69fa5ae5a5e8093ba3258dbbf04e092aa8a451c0b505617d
generated_at: 2026-12-24T23:56:38.179394+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/model.ts

## Purpose
Defines the Mongoose schemas, document interfaces and compiled models for the collections the account module owns: `accountexports`, `sessions`, `verificationtokens` and `erasureledgers`. These rows are never serialized to the wire as-is. The contract's shapes are built from them by hand, and token digests are stripped from `toJSON`.

## Key elements
- **`EXPORT_STATUSES`**: the values of `AccountExportStatus` (from `@types`). A row is `building` until the worker settles it, then it takes one of the other two.
- **`AccountExportDocument` / `accountExportSchema` / `accountExportModel`**: one data-export request per account. Fields are `userId`, `status`, `file` (the file's name in the private export store, the row id plus `.json`), `createdAt` and `expiresAt`. `userId` is `unique`, so only one live export can exist per account. An index on `expiresAt` serves the reaper.
- **`SessionDocument` / `sessionSchema` / `sessionModel`**: one row per refresh token in `jwt` mode, or one row per session in `cookie` mode. Fields:
  - `familyId` is the stable, externally visible session id. Rotation successors copy it.
  - `tokenHash` is a unique sha256 digest.
  - `mode` records which mode issued the row.
  - `epoch` is the account session epoch the session was proved under.
  - `authTime`, `amr`, `remember` and `device` are cookie mode only.
  - `supersededAt` is `jwt` only and marks a rotated token.
  - `expiresAt` and `purgeAt` are the two expiry dates.
  - Indexes: a TTL index on `purgeAt` (`expireAfterSeconds: 0`) and a compound index on `{ userId, familyId }`.
- **`VerificationTokenDocument` / `verificationTokenSchema` / `verificationTokenModel`**: a one-time link or challenge in flight. Spending it deletes the row. Fields are `type` (restricted to `VERIFICATION_TOKEN_TYPES`), a unique `tokenHash`, `sentAt`, `expiresAt`, and the optional `amr` and `epoch` (MFA and sign-in challenges). Indexes: a TTL index on `expiresAt`, and a partial unique index on `{ userId, type }` limited to `ONE_LIVE_TOKEN_TYPES`.
- **`ERASURE_LEDGER_KINDS` / `ErasureLedgerKind`**: `'erased' | 'scheduled' | 'canceled'`.
- **`ErasureLedgerDocument` / `erasureLedgerSchema`**: records who was erased, scheduled or canceled, and when. Fields are `userId` (not a reference), `kind`, `at`, an optional `purgeAt` (`scheduled` rows only) and `expiresAt`. There is a unique index on `{ userId, kind }` and an index on `at`, which `ops:reapply-erasures` reads. The code shown here ends partway through this section, so the ledger's compiled model is not visible.
- **`AccountExportModel`, `SessionModel`, `VerificationTokenModel`, `ErasureLedgerModel`**: type aliases for `Model<…>`. Queries live in `./repository`.

## Relationships
- **`src/infrastructure/persistence/serialize.ts`**: `applySerialization` is called on the session and verification-token schemas with `omit: ['tokenHash']`.
- **`src/modules/account/token-types.ts`**: supplies `VERIFICATION_TOKEN_TYPES`, `ONE_LIVE_TOKEN_TYPES` and the `VerificationTokenType` type.
- **`src/modules/account/session-mode.ts`**: supplies `SESSION_MODES` and the `SessionMode` type for the `mode` field.
- **`src/types/index.ts`** (imported as `@types`): supplies the `AccountExportStatus` enum.
- **`src/modules/account/repository.ts`**: the models and documents are queried there, as the doc comments state.
- **`./services/export-store`**: holds the export files that `file` names.
- **`src/modules/account/services/erasure-ledger.ts`, `src/modules/account/index.ts`, and the unit, integration and contract tests**: these are graph neighbors, but their usage is not visible in the shown part of this file.

## Notes
- None of the schemas use `timestamps`. `createdAt`, `startedAt`, `lastUsedAt` and `expiresAt` are set explicitly, because a touch is not an edit and `expiresAt` is moved on purpose.
- Mongoose's TTL monitor can lag by up to a minute, so reads must still check `expiresAt`.
- Sessions use a per-row `purgeAt` date rather than an env-driven TTL, so changing a lifetime never rebuilds the index. A superseded `jwt` row is purged sooner than its `expiresAt`, but it is kept for its reuse-detection window.
- Only digests are stored (`tokenHash`, sha256), never the credential itself.
- The erasure ledger deliberately holds no email, IP or user agent, so a deletion record carries no content data (SDM Baustein 60). A repeat erasure or cancel updates `at` rather than adding a row.
- `scheduled` rows store `purgeAt` so a later change to the grace setting cannot move a date already promised to the owner.
