---
source: src/modules/users/model.ts
source_sha256: ff611390474498e1af291ca3082d6a119730adb2e5f04ed318c9dfd2990a8a6c
context_sha256: 3b7b9cb11662fa6629e336bc46024f56d4c1ecce5d63412a0cd86620518ecf10
generated_at: 2026-12-14T12:18:55.796184+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/model.ts

## Purpose
Defines the Mongoose schema and TypeScript types for the user record. It is deliberately kept in a single file, because splitting it would separate the password-hash hook from the `select: false` setting that keeps the hash out of every read. The module doc links to `docs/modules/users.md#the-pipeline`.

## Key elements
- **`UserRecord`**: the document shape. It extends the wire `User` contract but omits the date fields (`createdAt`, `updatedAt`, `deletedAt`, `purgeAt`, `twoFactorEnabledAt`, `verifiedAt`, `analyticsConsentAt`, `termsAcceptedAt`) and redeclares them as real `Date`s. It also omits `role` entirely, so the document stores no role. Fields include:
  - `password`: optional, hashed by a pre-save hook, and absent for OAuth-only accounts.
  - Lifecycle fields: `deletedAt`, `deletedBy` (`'reaper' | 'owner'`), `purgeAt`, `inactivityWarnedAt`, `inactivityMinimisedAt`, `lastActiveAt`, `lastApiKeyUseAt`.
  - Two-factor and session fields: `twoFactorMethods`, `pendingAuthenticator`, `reauthCode`, `mfaFailures`, `mfaTotalFailures`, `mfaLockedUntil`, `twoFactorBackupCodes` and its salt, `authenticatorEnabledAt`, and `tokensValidAfter` (the session epoch).
  - Email and OAuth fields: `oauthAccounts`, `pendingEmail`, `previousEmail`.
- **`DELIVERED_CODE_FIELDS`**: a const tuple of the four fields a delivered code occupies (`codeHash`, `codeExpiresAt`, `codeSentAt`, `codeAttempts`).
- **`DeliveredCodeState`**: the shape of a delivered one-time code in flight. It is shared by 2FA method entries and the step-up `reauthCode`.
- **`DeliveredCodeSlot`**: a union that says where a delivered code lives, either `{kind:'reauth'}` or `{kind:'method', method}`.
- **`TwoFactorMethodRecord`**: one second-factor entry. It is a single shape for every method, extending `DeliveredCodeState` with `method`, `enrolledAt`, `secret` and `lastUsedStep`. An entry with no `enrolledAt` is an unconfirmed setup and is ignored at login.
- **`PendingAuthenticator`**: an authenticator app waiting for its confirm while the old one stays armed.
- **`MfaReservation`**: the result of `reserveMfaAttempt`, with `reserved` and `lockedNow`.
- **`OAuthAccount`**: one linked provider identity (`provider`, `providerId`, `connectedAt`). `providerId` is the identity key, not the email.
- **`UserDocument`**: the Mongoose document type, extending `UserRecord` and `Document`.
- The imports (`model`, `Schema`, `hashPassword`, `localeConfig`, `canonicalLocaleSetter`, `revisionPlugin`, `applySerialization`) show what the schema is built from. The schema and model definitions fall beyond the visible portion.

## Relationships
- `./password-hash`: provides `hashPassword`, used for the pre-save password hashing.
- `src/infrastructure/i18n/config.ts` and `src/infrastructure/i18n/index.ts`: provide `localeConfig` and `canonicalLocaleSetter`. `locale-tag.ts` is a related i18n neighbor.
- `src/infrastructure/persistence/revision-plugin.ts`: provides `revisionPlugin`.
- `src/infrastructure/persistence/serialize.ts`: provides `applySerialization`.
- `src/modules/account/services/*` (`oauth.ts`, `email-change.ts`, `login.ts`, `logout.ts`, `password.ts`, `password-reset*.ts`, `account-deletion.ts`, `deletion-sign-in.ts`, `caller.ts`): consumers of this model. The doc comments name these:
  - `oauth.ts` is the only writer of `oauthAccounts` and creates OAuth-only accounts without a password.
  - `email-change.ts` and `applyEmailChange` use `pendingEmail` and `previousEmail`.
- Other files named in comments:
  - `./repository` reads `lastActiveAt` through `LAST_ACTIVE_EXPR`.
  - `./presenter`'s `presentUser` takes the role as a parameter.
  - `@modules/access` stores roles in its membership rows.
  - `account/two-factor/*` interprets the 2FA method fields.
  - `reap:inactive-accounts` writes the inactivity timestamps and `deletedBy: 'reaper'`.

## Notes
- The document holds no `role`, so nothing here may read or write one.
- `password`, `pendingEmail` and `previousEmail` are documented as `select: false`, so they are absent from reads unless explicitly selected.
- Date fields are real `Date`s on the document but ISO strings on the wire `User` contract.
- `purgeAt` is stored rather than derived, so changing the grace setting never moves a date already promised. It is present only with `deletedBy: 'owner'` and is cleared by a restore.
- Several fields are never sent on the wire: `lastActiveAt`, `lastApiKeyUseAt`, `deletedBy`, `inactivityMinimisedAt`, `authenticatorEnabledAt`.
