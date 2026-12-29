---
source: src/modules/account/services/index.ts
source_sha256: 98f9b1743e8bf890715faa24f7b00a03a942e37b9a0dc49291b5e31a8dc2857a
context_sha256: 9fd777d82d98abeaefe2efe570dcdcea96f2db8f8cfd5ed7601be54be5721fec
generated_at: 2026-12-29T06:22:27.358116+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/index.ts

## Purpose
The single entry point for the account module's service layer. It imports one file per flow (signup, login, logout, refresh, OAuth, and so on) and exposes their operations on two objects: `accountService` and `twoFactorService`. Constants, error classes and pure helpers are re-exported by name. The split is deliberate. Neither group calls the other, so a caller of `accountService.login` isn't coupled to 2FA in TypeScript.

## Key elements
- **`accountService`** groups the core account operations:
  - Auth and session lifecycle: `signup`, `login`, `logoutEverywhere`, `logoutCurrentSession`, `sessionRevoke`, `refreshAccessToken`, `reauth`, `reauthMethods`, `sendReauthCode`, `sessionsList`, `sessionGet`.
  - Password: `validatePasswordChange`, `passwordChangeWithCurrent`, `requestPasswordReset`, `requestAccountSetup`, `completePasswordReset`.
  - Profile and email: `getOwnProfile`, `updateProfile`, `requestEmailChange`, `cancelPendingEmailChange`, `confirmEmailChange`, `undoEmailChangeByToken`.
  - Verification: `sendVerificationEmail`, `requestEmailVerification`, `requestEmailVerificationFor`, `resendPendingEmailVerificationFor`, `confirmEmailVerification`.
  - Deletion and restore: `scheduleAccountDeletion`, `restoreAccountByLink`, `restoreAtSignIn`, `purgeScheduledDeletions`.
  - Maintenance and reapers: `reapLapsedPreviousEmails`, `reapExpiredExports`, `reapInactiveAccounts`, `reencryptTotpSecrets`.
  - OAuth: `startOAuthLink`, `recordOAuthFailure`, `listOAuthLinks`, `unlinkOAuthProvider`.
  - Other: `recordOneTimeTokenRejected`, `sendAccountMail`, `sessionConfig`, `oauthProviders`.
- **`twoFactorService`** groups the 2FA operations:
  - Enrollment and removal: `twoFactorStatus`, `setupTwoFactorMethod`, `sendMethodCode`, `confirmTwoFactorMethod`, `removeTwoFactorMethod`, `disableTwoFactor`.
  - Backup codes: `regenerateBackupCodes`.
  - Login challenge: `sendLoginCode`, `verifyLoginChallenge`.
- **Named re-exports**:
  - Token types: `PASSWORD_RESET_TOKEN_TYPE`, `ACCOUNT_RESTORE_TOKEN_TYPE`, `EMAIL_VERIFY_TOKEN_TYPE`, `EMAIL_CHANGE_TOKEN_TYPE`, `EMAIL_CHANGE_UNDO_TOKEN_TYPE`.
  - Config and consent: `termsVersion` (from `../consent-record`) and `erasureLedgerRetentionMs` (from `../config`).
  - Timing constants and helper: `RESET_REQUEST_SECONDS`, `VERIFY_RESEND_SECONDS`, `amrAfterReauth`.
  - OAuth error classes: `OAuthEmailUnverifiedError`, `OAuthAccountUnverifiedError`, `OAuthAccountUnavailableError`, `OAuthAccountExistsError`, `OAuthIdentityTakenError`, `OAuthLinkExpiredError`.

## Relationships
- Imports each flow file in `./` (`signup`, `login`, `logout`, `refresh`, `oauth`, `two-factor-enrollment`, `two-factor-challenge`, and so on) and only re-assembles them. It contains no logic of its own.
- Re-exports `erasureLedgerRetentionMs` from `../config` and `termsVersion` from `../consent-record`, which lets consumers read them through this file.
- The account controllers (`delete-account`, `delete-session`, `get-session`, `get-sessions`, `get-oauth-links`, `delete-oauth-link`, `get-2fa`, `post-2fa-backup-codes` and similar) are listed as graph neighbors of this file. They fit the operations exposed here, but this file doesn't show how they call it.
- Sits above `../session/` (JWT signing, refresh cookie, shared expiry). Nothing outside the module imports `../session/` directly; see `../index`.

## Notes
- `./export` and `./export-job` are deliberately not part of `accountService`. They are the module's own wiring (queue, file store, mail budget). Only the export controllers and `../module.ts` import them directly.
- `./export-rows` is published through `reapExpiredExports`. It reaches only this module's own store.
- Export data never reaches sibling modules' data. Each module declares its own `personalData` section, and `../module.ts` passes in the resolved list.
- Operations belong on one of the two objects and aren't exported by name. Constants, error classes and pure helpers are the exception and stay named exports.
- Layering background: `docs/understand/layers.md#layer-stack-inside-one-module`.
