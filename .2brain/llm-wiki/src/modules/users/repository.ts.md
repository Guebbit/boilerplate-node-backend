---
source: src/modules/users/repository.ts
source_sha256: ca6f569c9df652d9b2e83a2adde21e595bcacec54089df94ab7cc3f4ab0c7e7c
context_sha256: 6a8a906ab8c7746bd9f4923c26920a623f840b7c0d47ccb6a2d1c677204ef657
generated_at: 2026-12-14T12:20:23.695615+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/repository.ts

## Purpose
The persistence layer for the user collection. It exposes `userRepository`, which combines the standard CRUD from the repository factory with the credential, sign-in, token, 2FA, OAuth and inactivity operations that the `account` module needs. Credential-bearing fields are `select: false` on the schema, and this file is the one place that re-selects them.

## Key elements
- **`userRepository`**: The main export, typed explicitly as `Repository<UserDocument, UserWire>` plus extra methods. The type is written out because Mongoose's generics are too large for TypeScript to serialize (TS7056). The extra methods include:
  - `reencrypt` and `updateMany`.
  - Credential and email lookups: `findByIdWithCredentials`, `findOneWithCredentials`, `findByIdWithPendingEmail`, `findByIdWithEmailsInFlight`, `emailTaken`, `emailOrPendingEmailTaken`, `clearLapsedPreviousEmail`.
  - Sign-in lookups: `findAuthenticatableById`, `findForSignInByEmail`, `findForSignInByOAuthIdentity`, `findStaffContacts`.
  - OAuth: `linkOAuthAccount`, `unlinkOAuthAccount`.
  - MFA attempts and sessions: `reserveMfaAttempt`, `countFactorMiss`, `resetMfaAttempts`, `bumpSessionEpoch`.
  - TOTP and backup codes: `claimTotpStep`, `setPendingAuthenticator`, `swapAuthenticator`, `spendBackupCode`, `writeTwoFactor`.
  - Delivered codes: `spendDeliveredCode`, `recordDeliveredMiss`, `armReauthCode`.
  - Activity and inactivity: `touchLastActive`, `touchApiKeyUse`, `markInactivityMinimised`, `markInactivityWarned`, `findInactiveUnminimised`, `findInactiveUnwarned`, `findWarnedStillInactive`.
  - Other: `saveWithoutEdit` and `writebackImage`.
- **`MfaLockPolicy`**: An interface carrying `maxFailures`, `lockMs` and `lockMaxMs`. `account` passes it on every MFA reservation.
- **`ACTIVITY_THROTTLE_MS`**: Equal to `DAY_MS`. It is the throttle on activity stamps and is exported so callers use the same number.
- **`CREDENTIAL_FIELDS`**: The `+field` select string that re-selects the hidden fields: password, 2FA fields, `reauthCode`, `oauthAccounts`, `pendingEmail` and `previousEmail`.
- **`LAST_ACTIVE_EXPR`**: An aggregation `$max` of `lastActiveAt`, `lastApiKeyUseAt` and `createdAt`. All the `findInactive*` queries share it.
- **`NOT_WARNED_THIS_STRETCH`**: Matches an account that was never warned, or was active again after the last warning.
- **`stampDaily`**: Updates `lastActiveAt` or `lastApiKeyUseAt` at most once a day. It uses `$max` so the stamp never moves backwards, and `timestamps: false`.
- **`codeSlotFilter`, `codeSlotPath`, `clearedCode`**: Build the filter, update path and `$unset` for a delivered-code slot. A slot is either `reauthCode.*` or an entry in `twoFactorMethods`. Method entries are matched with `$elemMatch` so all conditions hit the same entry.
- **`TRUSTED_AUTHENTICATABLE_FILTER`, `trustedSignInFilter(now)`**: Wrap our own operators in `trusted()` so they survive filter sanitizing. The sign-in filter also admits an owner-scheduled deletion still inside its grace period (`purgeAt > now`).
- **`writeOptions`, `outcomeOf`**: Options for the 2FA aggregation-pipeline writes (`updatePipeline`, `returnDocument: 'after'`, a three-field projection, `timestamps: false`). They turn the stored result into a `TwoFactorWriteOutcome` with no second read.

## Relationships
- `src/infrastructure/persistence/create-repository.ts` supplies `createRepository`, `toObjectId` and the `Repository` type.
- `src/infrastructure/persistence/versioning.ts` supplies `fencedSave`, and `src/infrastructure/persistence/external-key-query.ts` supplies `EXTERNAL_KEY_QUERY`.
- `src/infrastructure/persistence/image-writeback.ts` and `src/infrastructure/adapters/image.worker.ts` supply `imageWritebackFor` and the `ImageWriteback` type behind `writebackImage`.
- `src/infrastructure/security/reencrypt.ts` supplies `reencryptOf` and the types behind `reencrypt`.
- `src/domain-primitives/time.ts` supplies `DAY_MS`.
- Local siblings (`./model`, `./authenticatable`, `./two-factor-write`) supply the model, the authenticatable filter and the 2FA write pipelines.
- The contract tests under `src/modules/account/tests/contract/` (api, code-delivery, lifecycle, login-paths, oauth, reauth, two-factor) exercise this repository through `account`. `scenarios/users.ts` is also a graph neighbor.

## Notes
- Fetch hidden credential fields only through the `*WithCredentials` or sign-in finders. Don't add ad-hoc `.select('+password')` calls.
- 2FA and activity writes set `timestamps: false`, because they are bookkeeping and not profile edits.
- Warning an account again after it returns needs no write on login. `NOT_WARNED_THIS_STRETCH` compares last activity against `inactivityWarnedAt`.
- Only the first part of the file was visible, so the implementations of the methods declared in the type are not covered here.
