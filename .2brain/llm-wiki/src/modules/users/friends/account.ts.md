---
source: src/modules/users/friends/account.ts
source_sha256: b62218feec5b7ad393aded9e9fcfbe067a767717681e40c70e26fc3567807920
context_sha256: a089dbba66fb716bc59360c2016f837358b373f94719c26a0d863f76e9f96308
generated_at: 2026-12-29T06:35:09.763182+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/friends/account.ts

## Purpose
Defines the "friend" door through which the `account` module reaches the `users` module. It exports one object, `accountUserService`, that gathers every User-document operation `account` needs: authenticate, register, verify, 2FA, change and erase. The functions it wraps do no checks of their own and trust what `account` has already verified.

## Key elements
- `accountUserService`: a plain object (marked `@internal`) that re-exports functions from several `users` services under one namespace. Groups, by source module:
  - **Reads/lookups:** `getById`, `findByEmail`, `findAuthenticatableById`, `findByIdWithCredentials`, `findForLogin`, `findByOAuthIdentity`, `findByIdWithPendingEmail`, `emailTaken`, `emailOrPendingEmailTaken`.
  - **Signup/OAuth:** `registerSelfService`, `registerFromOAuth`, `buildSignupDecoy`, `linkOAuthAccount`, `unlinkOAuthAccount`.
  - **Own-account lifecycle:** `updateOwnProfile`, `scheduleOwnDeletion`, `restoreOwnAccount`, `softDeleteInactive`, `eraseInactive`, `eraseScheduledDeletion`, `eraseAgain`, `restoreDeletionState`, `findDueScheduledDeletions`.
  - **Credentials:** password, email verification and email change (`setPassword`, `markEmailVerified`, `applyEmailChange`, `restorePreviousEmail`, `cancelPendingEmail`, `setPendingEmail`), plus session and activity helpers (`bumpSessionEpoch`, `touchLastActive`, `markInactivityWarned`).
  - **Two-factor/MFA:** persist and adopt outcomes, authenticator swap, reauth and delivered codes, attempt reservation and counting, TOTP step claim, backup-code spend, and `reencryptTwoFactorSecrets`.
  - **Inactivity reaper:** `findInactiveUnwarned`, `minimiseInactiveBefore`, `findWarnedStillInactive`, `findReaperSoftDeletedPastGrace`.
  - **Unverified-account handling:** clock start, forget and end, reminder find and claim, lock, erase and postpone.
  - **Other:** `userAuditChanges`, `enqueueIfPending`, `hashPasswordSync`, `verifyPassword`.
- `purgeHeldJobsOf`: an alias for `deleteJobsMentioning` from `@infrastructure/persistence/job-store`.
- `toAccount`: an alias for `presentAccount` from `../presenter`. It is not published on the barrel, so this is how `account` reaches the presenter.

## Relationships
- Imports from `../services/*` (read, lookups, credentials, signup, own-account, reaper, unverified, image, reencrypt, audit-changes), `../presenter` and `../password-hash`.
- Imports `deleteJobsMentioning` from `src/infrastructure/persistence/job-store.ts` and exposes it as `purgeHeldJobsOf`.
- The listed neighbors under `src/modules/account/` (controllers and services for deletion, email change and undo, export, login, logout, OAuth, password reset, signup, caller and the erasure ledger) are in the same `account` module. The header says `account` is the only module allowed to import this file. The file itself doesn't show which neighbor uses which function.

## Notes
- Friend-only: there is no check beneath these functions, and no barrel may publish them. Lint restricts imports to `account`, and `account` may not import the public `userService`.
- `getById`, `findAuthenticatableById` and `toAccount` are the same functions the public `userService` exposes, under a second name.
- This is deliberately two separate objects with no spread. A spread copies the functions at load time, and `jest.spyOn` on one object would then stop reaching the other. Tests should spy on this object, because it is the one the code under test imports.
