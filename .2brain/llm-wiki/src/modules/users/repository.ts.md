---
source: src/modules/users/repository.ts
source_sha256: ae6e4549650246df19e4f12f004e0b2ea7a32db9ae40e11561c726071734ff7d
context_sha256: 6a8a906ab8c7746bd9f4923c26920a623f840b7c0d47ccb6a2d1c677204ef657
generated_at: 2026-12-25T00:34:20.836218+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/repository.ts

## Purpose
The persistence layer for the user collection. It builds the standard CRUD repository from the repository factory and adds the credential, sign-in, two-factor, OAuth, delivered-code and inactivity operations that the `account` module needs. It keeps sensitive-field re-selection and the shared query fragments in one place.

## Key elements
- **`userRepository`** is the main export. Its type is written out by hand because Mongoose generics are too large for TypeScript to infer at an export boundary (TS7056). It is `Repository<UserDocument, UserWire>` plus these extras:
  - **Credentials and lookups:** `findByIdWithCredentials`, `findOneWithCredentials`, `findByIdWithPendingEmail`, `findByIdWithEmailsInFlight`, `emailTaken`, `emailOrPendingEmailTaken`, `findStaffContacts`, `updateMany`, `reencrypt`, `saveWithoutEdit`.
  - **Sign-in:** `findAuthenticatableById`, `findForSignInByEmail` and `findForSignInByOAuthIdentity`. The sign-in finders also match an owner-scheduled deletion that is still inside its grace period.
  - **Email and OAuth:** `clearLapsedPreviousEmail`, `linkOAuthAccount`, `unlinkOAuthAccount`.
  - **MFA and 2FA:** `reserveMfaAttempt`, `countFactorMiss`, `resetMfaAttempts`, `bumpSessionEpoch`, `claimTotpStep`, `setPendingAuthenticator`, `swapAuthenticator`, `spendBackupCode`, `writeTwoFactor`.
  - **Delivered codes:** `spendDeliveredCode`, `recordDeliveredMiss`, `armReauthCode`.
  - **Image:** `writebackImage`.
  - **Activity and inactivity:** `touchLastActive`, `markInactivityMinimised`, `markInactivityWarned`, `findInactiveUnminimised`, `findInactiveUnwarned`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`, `findScheduledDeletionsDue`. The list of members may continue beyond what is shown here.
- **`MfaLockPolicy`** is an exported interface (`maxFailures`, `lockMs`, `lockMaxMs`). `account` passes it on every MFA reservation to control the wrong-code lock window.
- **`CREDENTIAL_FIELDS`** is the `+field` select string that re-selects the `select: false` fields (password, 2FA secrets, `reauthCode`, `oauthAccounts`, `pendingEmail`, `previousEmail`).
- **`LAST_ACTIVE_EXPR` and `NOT_WARNED_THIS_STRETCH`** are shared `$expr` fragments. `LAST_ACTIVE_EXPR` is `$max` of `lastActiveAt` and `createdAt`. `NOT_WARNED_THIS_STRETCH` is true when the account was never warned, or has been active since the last warning.
- **`writeOptions` and `outcomeOf`** support 2FA pipeline writes. `writeOptions` sets `updatePipeline`, `returnDocument: 'after'`, a three-field projection and `timestamps: false`. `outcomeOf` turns the stored result into a `TwoFactorWriteOutcome`, or `undefined` if nothing matched.
- **`stampDaily`** sets `lastActiveAt` at most once per `DAY_MS`. It uses `$max`, so the stamp never moves backwards, and `timestamps: false`.
- **`codeSlotFilter`, `codeSlotPath` and `clearedCode`** address a delivered code either at `reauthCode.*` or inside a `twoFactorMethods` array entry. For the array case, `$elemMatch` makes every condition apply to the same entry.
- **`TRUSTED_AUTHENTICATABLE_FILTER` and `trustedSignInFilter(now)`** wrap the operators from `AUTHENTICATABLE_FILTER` in `trusted()`, so they survive Mongoose's filter sanitizing.

## Relationships
- **`src/infrastructure/persistence/create-repository.ts`** provides `createRepository`, `toObjectId` and the `Repository` type.
- **`src/infrastructure/persistence/versioning.ts`** provides `fencedSave`.
- **`src/infrastructure/persistence/external-key-query.ts`** provides `EXTERNAL_KEY_QUERY`.
- **`src/infrastructure/persistence/image-writeback.ts`** provides `imageWritebackFor`. The `ImageWriteback` type comes from `src/infrastructure/adapters/image.worker.ts`.
- **`src/infrastructure/security/reencrypt.ts`** provides `reencryptOf` and the `ReencryptSpec` and `ReencryptReport` types behind `reencrypt`.
- **`src/domain-primitives/time.ts`** provides `DAY_MS` for the activity throttle.
- **Sibling modules:** `./model` (the `userModel`, transforms, types and `DELIVERED_CODE_FIELDS`), `./authenticatable` (`AUTHENTICATABLE_FILTER`) and `./two-factor-write` (the 2FA write pipelines and types).
- **Consumers:** the `account` contract tests (api, code-delivery, lifecycle, login-paths, oauth, reauth, two-factor) and `scenarios/users.ts` are graph neighbors, so they presumably exercise this repository. The visible portion does not show how they use it.

## Notes
- Plain finders never load the `select: false` fields. The credential and sign-in finders are meant to be the only way to re-select them, so avoid scattering `.select('+password')` elsewhere.
- Operators in filters that are sanitized must be wrapped in `trusted()`, as the sign-in filters do.
- `timestamps: false` is used on activity and 2FA bookkeeping writes, because those are not edits of the account.
- An API key's use does not count as user activity.
- The throttle and the `$max` stamp mean `lastActiveAt` is at most about a day stale.
