---
source: src/modules/account/audit.ts
source_sha256: 5a365130f0ec54b28f8a36b007bc643fe4a4596de9e47cb9c5186a1ea8cd23df
context_sha256: 81b91e7b61fac6ffbce5087410b61e3fce6d82450033cf14aafb09aeeeaeb326
generated_at: 2026-12-14T11:10:06.564996+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/audit.ts

## Purpose
Declares the audit action strings the account module emits, and registers them with infrastructure's audit action map via type-only module augmentation. Infrastructure gains the union type without importing upward, and the vocabulary grows with the module that owns it. The wire strings keep the legacy `auth.` prefix (not `account.`) because log tooling and alert rules that predate the module layout query them.

## Key elements
- `accountAuditActions`: a `const` object mapping `AUTH_*` event keys to action strings. It covers these groups:
  - Login, signup and profile: `auth.login`, `auth.signup`, `auth.profile.updated`.
  - Password: reset requested/completed, `auth.password.changed`.
  - Account deletion: scheduled, canceled (`metadata.via` is `link`, `sign-in` or `staff`), completed by the purge job, and `AUTH_ERASURES_REAPPLIED`, the restoration log written by `ops:reapply-erasures`.
  - Email verify and email change: requested, completed, canceled, undone, resent.
  - Tokens and re-auth: token refreshed, `AUTH_REFRESH_TOKEN_REUSE_DETECTED`, reauthenticated, reauth code sent, `AUTH_ONE_TIME_TOKEN_REJECTED` (`metadata.flow` names which flow).
  - Sessions: logout, logout-all, session revoked.
  - Data export: requested, downloaded.
  - Two-factor: setup, enrolled, disabled, code sent, challenge failed, backup codes regenerated.
  - OAuth: linked, unlinked, failed.
- `BACKUP_CODE_FACTOR` (`'backup-code'`): the value for the audit metadata key `factor`, marking a backup code as the proof behind a sign-in, re-check or 2FA change.
- `declare module '@infrastructure/observability/audit'`: adds `account: (typeof accountAuditActions)[keyof typeof accountAuditActions]` to `AuditActionMap`.

## Relationships
The neighbors are the account services and the post-login 2FA controller that fire these actions. Their names line up with the action groups:
- `signup`, `profile`, `password`, `password-reset-request` and `password-reset`: the signup, profile and password actions.
- `account-deletion`, `purge-deletions` and `erasure-ledger`: the deletion and erasure actions.
- `email-change`: the email-change actions.
- `refresh`: token refresh. The file's comments say `rotateRefreshToken` fires the reuse-detected action.
- `reauth`: re-authentication.
- `logout`: logout actions.
- `export`: data export.
- `oauth`: OAuth link, unlink and failure.
- `controllers/post-login-2fa`: the 2FA challenge-related actions.

This file imports nothing. Infrastructure's audit module is only augmented, type-only.

## Notes
- Keep the `auth.` string values stable: external log queries and alerts depend on them.
- The `factor` metadata key is deliberately not `backupCode`, because the audit scrubber redacts any key containing "backupcode".
- Unknown and expired one-time tokens are intentionally reported under the same rejected action.
- `AUTH_2FA_CODE_SENT` gets its own record because an unauthenticated caller can trigger it, so its failure series is where mail-bombing shows up.
- `AUTH_EMAIL_CHANGE_REQUESTED` records the request that sets `pendingEmail`, not the swap. The swap is `AUTH_EMAIL_CHANGE_COMPLETED`, which also revokes every refresh token.
