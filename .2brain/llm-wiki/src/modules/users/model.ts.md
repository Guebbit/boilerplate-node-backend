---
source: src/modules/users/model.ts
source_sha256: cc1dc3d00838d7a03ce58bf4f7861b33095fa509a56bf2083540edf41bd57b4b
context_sha256: 3b7b9cb11662fa6629e336bc46024f56d4c1ecce5d63412a0cd86620518ecf10
generated_at: 2026-12-25T00:33:31.978829+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/model.ts

## Purpose
Defines the Mongoose schema and TypeScript types for the user record. It is deliberately kept in one file so the password-hash hook stays next to the `select: false` setting that keeps the hash off every read. The file also holds the document shapes for the account's two-factor, OAuth, inactivity and email-change state.

## Key elements
- **`UserRecord`**: the stored record shape. It extends the wire `User` contract but omits `role` and the date fields. The date fields (`createdAt`, `updatedAt`, `deletedAt`, `purgeAt`, `twoFactorEnabledAt`, `verifiedAt`, `analyticsConsentAt`, `termsAcceptedAt`) are redeclared as real `Date`s, because the contract carries ISO strings. Notable fields:
  - `password`: optional, and absent for OAuth-only accounts.
  - Lifecycle: `deletedAt`, `deletedBy` (`'reaper' | 'owner'`), `purgeAt`.
  - Inactivity: `lastActiveAt`, `inactivityWarnedAt`, `inactivityMinimisedAt`.
  - Session epoch: `tokensValidAfter`.
  - Two-factor: `twoFactorMethods`, `pendingAuthenticator`, `reauthCode`, `mfaFailures`, `mfaTotalFailures`, `mfaLockedUntil`, `twoFactorBackupCodes`, `twoFactorBackupCodeSalt`, `authenticatorEnabledAt`.
  - Identity: `oauthAccounts`.
  - Email change: `pendingEmail`, `previousEmail`. Both are `select: false`.
- **`DELIVERED_CODE_FIELDS`**: the four field names a delivered code occupies (`codeHash`, `codeExpiresAt`, `codeSentAt`, `codeAttempts`).
- **`DeliveredCodeState`**: the shape of a one-time code in flight (digest, expiry, sent time, attempt count). It is shared by 2FA methods and the step-up code.
- **`DeliveredCodeSlot`**: addresses where a delivered code lives, either `{kind: 'reauth'}` or `{kind: 'method', method}`.
- **`TwoFactorMethodRecord`**: one 2FA factor, with `method`, optional `enrolledAt`, `secret` and `lastUsedStep`, plus the delivered-code fields. It is a single shape for every method.
- **`PendingAuthenticator`**: a replacement authenticator app awaiting confirmation. The old one stays armed meanwhile. Its fields are `_id`, `secret` and `startedAt`.
- **`MfaReservation`**: the result of `reserveMfaAttempt`, with `reserved` and `lockedNow`.
- **`OAuthAccount`**: a linked provider identity with `provider`, `providerId` and `connectedAt`. `providerId` is the identity key, not the email.
- **`UserDocument`**: `UserRecord` combined with Mongoose `Document`. The visible part adds `id` and some image-pipeline bookkeeping.

The rest of the file, including the schema, hooks and exported model, is not shown here.

## Relationships
- **`./password-hash`**: supplies `hashPassword`, which the pre-save hook uses to hash `password`.
- **`@infrastructure/i18n/config`**: supplies `localeConfig`.
- **`@infrastructure/i18n`**: supplies `canonicalLocaleSetter`. Both imports serve locale handling on the schema.
- **`@infrastructure/persistence/revision-plugin`**: supplies `revisionPlugin`, which is imported for use on the schema.
- **`@infrastructure/persistence/serialize`**: supplies `applySerialization`, which is imported for use on the schema.
- **`src/modules/account/services/*`**: the account services are graph neighbors. Their interactions with this model, as described in the doc comments:
  - `oauth.ts` is the only writer of `oauthAccounts`, and its signup branch creates password-less accounts.
  - `email-change.ts` handles `pendingEmail` and `previousEmail` (via `applyEmailChange`).
  - `account-deletion.ts` and `deletion-sign-in.ts` relate to the deletion fields (`deletedAt`, `deletedBy`, `purgeAt`).
  - `login.ts`, `logout.ts`, the password-reset services and `password.ts` relate to credentials and session-epoch state.
- **`./repository`**: its `LAST_ACTIVE_EXPR` reads `lastActiveAt`, falling back to `createdAt`.
- **`./presenter`**: `presentUser` takes the caller's role as an explicit parameter, since the document stores none.
- **`@modules/access`**: its membership rows are the only place a role is stored.

## Notes
- The document has no `role`. Nothing in this file may read or write it.
- `password`, `pendingEmail` and `previousEmail` are `select: false`, so they are not returned by default reads.
- `lastActiveAt`, the inactivity stamps, `deletedBy` and the MFA counters are never on the wire.
- `inactivityWarnedAt` is stamped only by `reap:inactive-accounts`.
- `purgeAt` is stored rather than derived, so changing the grace setting does not move dates already promised.
- `tokensValidAfter` only moves forward (via `bumpSessionEpoch`). A session stays valid only while it holds the epoch it was proved under.
