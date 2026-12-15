---
source: src/modules/account/services/index.ts
source_sha256: a6bba3898fdf251c3c27af306ab7dc6c69c860b8c4ad953b94de647cd55977e0
context_sha256: 9fd777d82d98abeaefe2efe570dcdcea96f2db8f8cfd5ed7601be54be5721fec
generated_at: 2026-12-14T11:20:30.326323+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/index.ts

## Purpose
Barrel and single entry point for the account module's service layer. It gathers the per-flow files in `./services/` into two objects, `accountService` and `twoFactorService`. It also re-exports a few constants and error classes. Callers use these two objects instead of importing flow files by name.

## Key elements
- **`accountService`** is a plain object that maps operation names to functions from the per-flow modules. It covers:
  - Signup, login, logout and session revoke, token refresh, reauth (`reauth`, `reauthMethods`, `sendReauthCode`).
  - Password change and reset, profile read and update, and email change request, cancel and undo.
  - Email verification and confirmation, account deletion scheduling, restore (by link and at sign-in), and purging scheduled deletions.
  - One-time token rejection recording, session list and get, and OAuth (start link, record failure, list, unlink).
  - Maintenance: `reapLapsedPreviousEmails`, `reapExpiredExports`, `reapInactiveAccounts` and `reencryptTotpSecrets`.
  - `sendAccountMail`, and the public-config helpers `sessionConfig` and `oauthProviders`.
- **`twoFactorService`** is a plain object for two-factor authentication.
  - Enrollment and removal: `twoFactorStatus`, `setupTwoFactorMethod`, `sendMethodCode`, `confirmTwoFactorMethod`, `removeTwoFactorMethod`, `disableTwoFactor`.
  - Backup codes: `regenerateBackupCodes`.
  - Login challenge: `sendLoginCode`, `verifyLoginChallenge`.
- **Named re-exports** are not part of either object:
  - Token type constants from `../token-types`: `PASSWORD_RESET_TOKEN_TYPE`, `ACCOUNT_RESTORE_TOKEN_TYPE`, `EMAIL_VERIFY_TOKEN_TYPE`, `EMAIL_CHANGE_TOKEN_TYPE` and `EMAIL_CHANGE_UNDO_TOKEN_TYPE`.
  - `termsVersion`, from `../consent-record`.
  - `erasureLedgerRetentionMs`, from `../config`. It is the retention window for erasure-ledger rows, and modules that mirror the ledger should use the same value.
  - `RESET_REQUEST_SECONDS`, `VERIFY_RESEND_SECONDS` and `amrAfterReauth`.
  - The OAuth error classes: `OAuthEmailUnverifiedError`, `OAuthAccountUnverifiedError`, `OAuthAccountUnavailableError`, `OAuthAccountExistsError`, `OAuthIdentityTakenError` and `OAuthLinkExpiredError`.

## Relationships
- Re-exports `termsVersion` from `src/modules/account/consent-record.ts` and `erasureLedgerRetentionMs` from `src/modules/account/config.ts`.
- Several controllers in `src/modules/account/controllers/` (for example `get-account.ts`, `get-sessions.ts`, `delete-session.ts`, `get-oauth-links.ts` and `post-2fa-backup-codes.ts`) are neighbors of this file. They are the natural callers of these two service objects. The file content does not show their imports.
- The docblock says the `../session/` layer (JWT signing, refresh cookie, shared expiry) sits below this file. Nothing outside the module imports it directly, and `../index` is the route in.

## Notes
- Operations are split into two objects because neither group calls the other. A caller of `accountService.login` is then not coupled to 2FA types.
- Every operation lives on one of the two objects. Constants, error classes and pure helpers stay as named exports.
- `./export` and `./export-job` are deliberately **not** included here. They hold the module's own wiring (queue, file store, mail budget). Per the docblock, only the export controllers and the module's own wiring file (`module.ts` in the account module's parent directory) import them, directly.
- Export data does not reach into other modules. Each module declares its own `personalData` section, and the module's wiring file passes in the resolved list.
- `./export-rows` is published, and `reapExpiredExports` from it is exposed on `accountService`. It touches only this module's own store.
