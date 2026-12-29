---
source: src/modules/users/model.ts
source_sha256: 31c366044f85dc374faa624226761b6ec6a4cdbabab4333bc01f0ec9f0daaf44
context_sha256: d6c0fe2b9098fb6cf053644cabb931d551759ac4652ab39fa577e9f5047b8713
generated_at: 2026-12-29T06:35:27.605720+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/model.ts

## Purpose
Defines the Mongoose schema and TypeScript record types for the user account. It is deliberately kept as one file. Splitting it would separate the password-hash hook from the `select: false` setting that keeps the hash out of reads (per the module doc comment).

## Key elements
- **`UserRecord`**: the interface behind user documents. It extends the wire `User` contract but omits the date fields (`createdAt`, `updatedAt`, `deletedAt`, `purgeAt`, `twoFactorEnabledAt`, `verifiedAt`, `analyticsConsentAt`, `termsAcceptedAt`) and redeclares them as real `Date`s. `role` is omitted entirely, because roles live only in `@modules/access` membership rows. Its fields cover:
  - **Password:** optional, so OAuth-only accounts have none. It is hashed by a pre-save hook.
  - **Lifecycle:**
    - `deletedAt`, `deletedBy` (`'reaper' | 'owner' | 'unverified'`) and `purgeAt`.
    - `inactivityWarnedAt`, `inactivityMinimisedAt` and `lastActiveAt`.
    - `unverifiedDueAt` and `unverifiedRemindersDue`.
  - **Two-factor state:**
    - `twoFactorMethods`, `pendingAuthenticator` and `reauthCode`.
    - `mfaFailures`, `mfaTotalFailures` and `mfaLockedUntil`.
    - `twoFactorBackupCodes` and `twoFactorBackupCodeSalt`.
    - `twoFactorEnabledAt` and `authenticatorEnabledAt`.
  - **Sessions:** `tokensValidAfter` is the session epoch, moved by `bumpSessionEpoch`.
  - **Email change:** `pendingEmail`, `previousEmail`, `emailUndoUntil` and `emailChangeRequestedAt`. All are `select: false`.
  - **Identity and consent:** `oauthAccounts`, `verifiedAt`, `analyticsConsentAt` and `termsAcceptedAt`.
- **`DELIVERED_CODE_FIELDS`**: the four field names a delivered code occupies (`codeHash`, `codeExpiresAt`, `codeSentAt`, `codeAttempts`).
- **`DeliveredCodeState`**: the shape of a one-time code in flight. It is shared by 2FA method entries and the step-up `reauthCode`.
- **`DeliveredCodeSlot`**: a union that says where a delivered code lives, either `{ kind: 'reauth' }` or `{ kind: 'method'; method }`.
- **`TwoFactorMethodRecord`**: one second factor, either armed or pending. It extends `DeliveredCodeState` and adds `method`, `enrolledAt`, `secret` and `lastUsedStep`. An entry with no `enrolledAt` is an unconfirmed setup that login ignores.
- **`PendingAuthenticator`**: a replacement authenticator app awaiting confirmation. The old app stays armed until `swapAuthenticator` swaps it in.
- The file also imports `model`, `Schema` and `Types` from mongoose, plus `hashPassword`, `localeConfig`, `canonicalLocaleSetter`, `revisionPlugin` and `applySerialization`. The visible part of the file ends partway through a doc comment about what `reserveMfaAttempt` returns, so the schema definition and exports that follow are not covered here.

## Relationships
- **`src/infrastructure/i18n/config.ts` and `src/infrastructure/i18n/index.ts`**: the file imports `localeConfig` from the first and `canonicalLocaleSetter` from the second. `locale-tag.ts` is also a graph neighbor, but no import of it is visible.
- **`src/infrastructure/persistence/revision-plugin.ts`**: supplies `revisionPlugin`, imported here.
- **`src/infrastructure/persistence/serialize.ts`**: supplies `applySerialization`, imported here.
- **`./password-hash`**: supplies `hashPassword` for the pre-save hook.
- **`@types`**: provides the wire `User` type that `UserRecord` extends.
- **`src/modules/account/services/*`**: these are graph neighbors, and the doc comments name some of them directly:
  - `oauth.ts` has a signup branch that creates accounts without a password.
  - `email-change.ts` and `email-change-undo.ts` work with `pendingEmail`, `previousEmail` and the undo window.
  - `reauth.ts` is named for the `reauthCode` step-up flow.
  - `account-deletion.ts` and `deletion-sign-in.ts` are neighbors, but this part of the file doesn't show how they use it.
  - `login.ts`, `logout.ts`, `caller.ts`, `password-reset.ts` and `password-reset-request.ts` are likewise neighbors with no interaction visible in this part of the file.
- **Other files named in comments**:
  - `./repository` reads `lastActiveAt` through `LAST_ACTIVE_EXPR`.
  - `./presenter`'s `presentUser` takes the role as a parameter, since the document holds none.
  - `account/two-factor/*` interprets the 2FA method fields.

## Notes
- The `User` wire contract uses ISO strings for dates. The document uses `Date`, so each date field is redeclared.
- `lastActiveAt`, `inactivityWarnedAt`, `inactivityMinimisedAt` and `deletedBy` are never sent on the wire.
- `purgeAt` is stored rather than derived, so changing the grace-period setting never moves a date already promised. It is present only with `deletedBy: 'owner'`.
- `tokensValidAfter` only moves forward. A session is valid only if it carries the epoch it was proved under, and an absent value means `0`.
- Nothing in this file may read or write `role`.
