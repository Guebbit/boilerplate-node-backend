---
source: src/modules/users/friends/account.ts
source_sha256: d18f20868959cb73be69eece615c2010d3c0897fdab085591cbaaa09e7055270
context_sha256: 8e2153a5740aee2c860a1d7d3c4008e08757b82906a2a9467341a7ee401f5139
generated_at: 2026-12-25T00:33:00.497350+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/friends/account.ts

## Purpose
Defines the "friend" door through which the `account` module reaches the `users` module. It exposes one object, `accountUserService`, holding every User-document operation `account` needs: authenticate, register, verify, 2FA, change, and erase. These functions do no checks of their own and trust what `account` has already verified.

## Key elements
- **`accountUserService`** is the only export. It is a plain object that gathers functions from several `users` internals. It is marked `@internal` and friend-only to `account`.
  - **Reads and lookups:** `getById`, `findByEmail`, `findAuthenticatableById`, `findByIdWithCredentials`, `findForLogin`, `findByOAuthIdentity`, `findByIdWithPendingEmail`, `emailTaken`, `emailOrPendingEmailTaken`.
  - **Signup and OAuth:** `registerSelfService`, `registerFromOAuth`, `buildSignupDecoy`, `linkOAuthAccount`, `unlinkOAuthAccount`.
  - **Own-account lifecycle:** `updateOwnProfile`, `softDeleteInactive`, `eraseInactive`, `scheduleOwnDeletion`, `restoreOwnAccount`, `eraseScheduledDeletion`, `eraseAgain`, `restoreDeletionState`, `findDueScheduledDeletions`.
  - **Credentials and email:** `setPassword`, `markEmailVerified`, `applyEmailChange`, `restorePreviousEmail`, `cancelPendingEmail`, `setPendingEmail`, `clearLapsedPreviousEmail`.
  - **Two-factor and session:** `persistTwoFactorMethods`, `persistTwoFactorWrite`, `writeTwoFactorOutcome`, `adoptTwoFactorOutcome`, `setPendingAuthenticator`, `swapAuthenticator`, `armReauthCode`, `spendDeliveredCode`, `recordDeliveredMiss`, `clearDeliveredCode`, `reserveMfaAttempt`, `countFactorMiss`, `resetMfaAttempts`, `claimTotpStep`, `spendBackupCode`, `reencryptTwoFactorSecrets`, `bumpSessionEpoch`, `touchLastActive`.
  - **Inactivity reaper:** `markInactivityWarned`, `findInactiveUnwarned`, `minimiseInactiveBefore`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`.
  - **Other:** `userAuditChanges`, `enqueueIfPending`, `hashPasswordSync`, `verifyPassword`.
  - **Renamed members:** `purgeHeldJobsOf` is `deleteJobsMentioning` from `@infrastructure/persistence/job-store`. `toAccount` is `presentAccount` from `../presenter`.

## Relationships
- **`src/infrastructure/persistence/job-store.ts`**: supplies `deleteJobsMentioning`, which is exposed here as `purgeHeldJobsOf`.
- **`account` module** (`module.ts`, the controllers `delete-account`, `post-signup` and `update-account`, and the services `account-deletion`, `caller`, `email-change`, `erasure-ledger`, `export`, `export-job`, `login`, `logout`, `oauth` and `password-reset-request`): these are the neighbors in the dependency graph. By the file's own docs, `account` is the only permitted importer (enforced by lint), so they are the consumers of this object. The file itself doesn't show which neighbor calls which member.
- **`users` internals** (`../services/*`, `../presenter`, `../password-hash`): the sources the object is assembled from.

## Notes
- `getById`, `findAuthenticatableById` and `toAccount` are the same functions as the public `userService`'s, under a second name.
- `account` may not import `userService`, and this file may be imported only by `account`.
- The object is deliberately not built by spreading another object. A spread copies the functions at load time, so `jest.spyOn` on one object would stop reaching the other.
- Tests should spy on this object, because it is the one the code under test imports.
- No barrel may publish this object, and `toAccount` is likewise not on the barrel.
