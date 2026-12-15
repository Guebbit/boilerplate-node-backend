---
source: src/modules/users/friends/account.ts
source_sha256: d2fd65cff789842df19be89bcca9b53f173ec68ed260720245c2b7b1dd2d9a34
context_sha256: 8e2153a5740aee2c860a1d7d3c4008e08757b82906a2a9467341a7ee401f5139
generated_at: 2026-12-14T12:18:32.293615+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/friends/account.ts

## Purpose
Defines `accountUserService`, the single object through which the `account` module calls into the `users` module. It collects the User-document operations that `account` needs for authentication, registration, email verification, 2FA, account changes and erasure. These operations do no checks of their own and trust what `account` has already verified.

## Key elements
- **`accountUserService`** is the only export. It is a plain object that re-exposes functions from several `users` internals.
  - **Reads and presentation:**
    - `getById`, `findByEmail`
    - `findAuthenticatableById`, `findByIdWithCredentials`, `findForLogin`, `findByOAuthIdentity`, `findByIdWithPendingEmail`
    - `emailTaken`, `emailOrPendingEmailTaken`
    - `toAccount`, which is an alias for `presentAccount`.
  - **Signup and OAuth:** `registerSelfService`, `registerFromOAuth`, `buildSignupDecoy`, `linkOAuthAccount`, `unlinkOAuthAccount`.
  - **Own-account lifecycle:**
    - `updateOwnProfile`
    - `scheduleOwnDeletion`, `restoreOwnAccount`, `restoreDeletionState`, `findDueScheduledDeletions`
    - `softDeleteInactive`, `eraseInactive`, `eraseScheduledDeletion`, `eraseAgain`
  - **Credentials and sessions:**
    - Password and sessions: `setPassword`, `markSessionsEnded`, `bumpSessionEpoch`, `touchLastActive`, `hashPasswordSync`, `verifyPassword`.
    - Email: `markEmailVerified`, `applyEmailChange`, `restorePreviousEmail`, `cancelPendingEmail`, `setPendingEmail`, `clearLapsedPreviousEmail`.
  - **Two-factor:**
    - Persistence: `persistTwoFactorMethods`, `persistTwoFactorWrite`, `writeTwoFactorOutcome`, `adoptTwoFactorOutcome`, `reencryptTwoFactorSecrets`.
    - Authenticator: `setPendingAuthenticator`, `swapAuthenticator`.
    - Codes and attempts: `armReauthCode`, `spendDeliveredCode`, `recordDeliveredMiss`, `clearDeliveredCode`, `reserveMfaAttempt`, `countFactorMiss`, `resetMfaAttempts`, `claimTotpStep`, `spendBackupCode`.
  - **Inactivity reaper:** `markInactivityWarned`, `findInactiveUnwarned`, `minimiseInactiveBefore`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`.
  - **Other:**
    - `userAuditChanges`
    - `enqueueIfPending`
    - `purgeHeldJobsOf`, which is an alias for `deleteJobsMentioning`.

## Relationships
- It imports from the `users` internals: `../presenter`, `../password-hash`, and `../services/{audit-changes,read,image,signup,own-account,lookups,credentials,reencrypt,reaper}`.
- It imports `deleteJobsMentioning` from `src/infrastructure/persistence/job-store.ts` and exposes it as `purgeHeldJobsOf`. This lets `account` remove queued jobs that mention a user, for example during erasure.
- The `account` module files listed as neighbors (controllers, `module.ts`, and the services `account-deletion`, `caller`, `email-change`, `erasure-ledger`, `export`, `export-job`, `login`, `logout`, `oauth` and `password-reset-request`) sit in the same dependency graph. The file's header says `account` is its only permitted importer. The visible code does not show which neighbor uses which function.

## Notes
- **Friend-only:** The header marks the object `@internal`. A lint rule limits imports to `account`, and no barrel may publish it. `account` may not import the public `userService`.
- **Shared reads:** `getById`, `findAuthenticatableById` and `toAccount` are the same functions as the public `userService`'s, under a second name.
- **Spying in tests:** Tests should spy on this object, because it is the one the code under test imports.
- **No spread:** The file builds two separate objects and avoids spreading one into the other. A spread copies the functions at load time, so `jest.spyOn` on one object would stop reaching the other.
