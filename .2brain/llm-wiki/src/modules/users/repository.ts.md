---
source: src/modules/users/repository.ts
source_sha256: d547b7c94f5885886b3bbea30b45ad380568cb9a536a6635480405e271584f11
context_sha256: 111625c027c8bd6a78086a2b4714d1a6a2f8e19ceb8dc270acb50d04d63b987a
generated_at: 2026-12-29T06:36:02.457968+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/repository.ts

## Purpose
The persistence layer for the user collection. It exposes `userRepository`, which combines the standard CRUD from the repository factory with the credential, token, email-change, OAuth, 2FA and inactivity/unverified-account operations that the `account` module needs.

## Key elements
- **`userRepository`**: the exported repository. Its type is written out by hand because Mongoose's generics are too large for TypeScript to serialize (TS7056). It extends `Repository<UserDocument, UserWire>` with these groups of methods:
  - **Credential reads**: `findByIdWithCredentials`, `findOneWithCredentials`, `findByIdWithPendingEmail`, `findByIdWithEmailsInFlight`.
  - **Email checks and cleanup**: `emailTaken`, `emailOrPendingEmailTaken`, `clearLapsedPreviousEmail`.
  - **Sign-in and lookup finders**: `findAuthenticatableById`, `findForSignInByEmail`, `findForSignInByOAuthIdentity`, `findStaffContacts`.
  - **OAuth linking**: `linkOAuthAccount`, `unlinkOAuthAccount`.
  - **MFA attempt tracking**: `reserveMfaAttempt`, `countFactorMiss`, `resetMfaAttempts`.
  - **Session and 2FA state**: `bumpSessionEpoch`, `claimTotpStep`, `setPendingAuthenticator`, `swapAuthenticator`.
  - **Bulk operations**: `updateMany`, `reencrypt`.
  - The type continues past the visible portion, so further members may exist.
- **`CREDENTIAL_FIELDS`**: the `+field` select string. `password`, the 2FA secrets, `reauthCode`, `oauthAccounts`, `pendingEmail` and related fields are `select: false` on the schema. The credential and sign-in finders are the only sanctioned way to load them.
- **`LAST_ACTIVE_EXPR`**: `$max` of `lastActiveAt` and `createdAt`. It is the single definition of "last activity" shared by the `findInactive*` queries. API-key use does not count as activity.
- **`NOT_WARNED_THIS_STRETCH`**: matches accounts the reaper has not warned in their current inactivity stretch. That means never warned, or active since the warning.
- **`stampDaily`**: sets `lastActiveAt` with `$max`, at most once a day (`ACTIVITY_THROTTLE_MS = DAY_MS`). It uses `timestamps: false`.
- **Filter helpers**:
  - `TRUSTED_AUTHENTICATABLE_FILTER` wraps `AUTHENTICATABLE_FILTER`'s operators in `trusted()`.
  - `trustedSignInFilter(now)` also admits owner-scheduled deletions still inside their grace period (`purgeAt > now`).
  - `OPEN_UNCONFIRMED_FILTER`, `lockedUnverified(now)` and `UNSET_UNVERIFIED_DATES` support the `reap:unverified-accounts` job.
  - `reservedBy(email)` finds the account that holds an email through a live undo link.
- **Delivered-code helpers**: `codeSlotFilter`, `codeSlotPath` and `clearedCode` address a delivered code either at `reauthCode.*` or inside a `twoFactorMethods` entry. Method codes are matched with `$elemMatch` so every condition applies to the same entry.
- **`writeOptions` / `outcomeOf`**: options for 2FA aggregation-pipeline writes and a mapper that turns the stored result into a `TwoFactorWriteOutcome`. The options are `updatePipeline`, `returnDocument: 'after'`, a three-field projection and `timestamps: false`. The outcome is `undefined` if nothing matched.
- **`unsetOnEvery`**: runs `$unset` across all matching accounts and returns `modifiedCount`.
- **Exported types**: `UnverifiedDates` and `MfaLockPolicy` (`maxFailures`, `lockMs`, `lockMaxMs`).

## Relationships
- **`@infrastructure/persistence/create-repository`**: supplies `createRepository`, `toObjectId` and the `Repository` type, which provide the base CRUD.
- **`@infrastructure/persistence/versioning`** (`fencedSave`), **`external-key-query`** (`EXTERNAL_KEY_QUERY`) and **`image-writeback`** (`imageWritebackFor`) are imported here. `ImageWriteback` is a type import from `infrastructure/adapters/image.worker`. The visible part of the file does not show how they are used.
- **`@infrastructure/security/reencrypt`**: supplies the `ReencryptSpec` and `ReencryptReport` types behind the repository's `reencrypt` method.
- **`@domain-primitives/time`**: supplies `DAY_MS` for the activity throttle.
- **`./model`, `./authenticatable`, `./two-factor-write`** (same module): the Mongoose model and types, the base authenticatable filter, and the 2FA write pipelines (`twoFactorWritePipeline`, `swapAuthenticatorPipeline`, `ARMED_AUTHENTICATOR`).
- **`src/modules/account/tests/**`**: the contract tests (api, code-delivery, lifecycle, login-paths, oauth, reauth, two-factor) and `factories.ts` are listed as graph neighbors of this file.

## Notes
- Operators written by this code, such as `$gt` and `$or`, are wrapped in `trusted()`. Mongoose's filter sanitizing would otherwise strip them.
- The 2FA write options set `timestamps: false`. Factor bookkeeping and activity stamps are deliberately not counted as profile edits.
- New code that needs `select: false` fields should go through the existing credential finders. Avoid scattering `.select('+password')` calls.
