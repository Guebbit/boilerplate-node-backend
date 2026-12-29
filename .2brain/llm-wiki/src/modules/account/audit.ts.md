---
source: src/modules/account/audit.ts
source_sha256: a4f1cf7b943091bb8ac7dd6ed6f5b6e4970bcc8ca0ae08547c2fe262452a91f7
context_sha256: da339c162057504238f7cb741f6e000a567e83d0247c892b00682b695f88a1a7
generated_at: 2026-12-29T06:15:55.885779+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/audit.ts

## Purpose
Declares the audit action strings the account module emits, and registers them with infrastructure's audit action map through a type-only module augmentation. Infrastructure therefore gains the union type without importing anything from this module. The strings use an `auth.` prefix rather than `account.` because log tooling and alert rules that predate the module layout query them.

## Key elements
- `accountAuditActions`: a `const` object mapping event keys to wire strings. The groups are:
  - Login and signup: `AUTH_LOGIN`, `AUTH_SIGNED_UP`.
  - Profile: `AUTH_PROFILE_UPDATED`.
  - Password: reset requested/completed, `AUTH_PASSWORD_CHANGED`.
  - Account deletion: scheduled, canceled, completed, and `AUTH_ERASURES_REAPPLIED`, which logs `ops:reapply-erasures` runs on a restored database.
  - Email verification and email change: requested, completed, canceled, undone, resent.
  - Tokens: `AUTH_TOKEN_REFRESHED`, `AUTH_REFRESH_TOKEN_REUSE_DETECTED`, and `AUTH_ONE_TIME_TOKEN_REJECTED` (with `metadata.flow`).
  - Reauthentication: `AUTH_REAUTHENTICATED`, `AUTH_REAUTH_CODE_SENT`.
  - Logout and sessions: logout, logout-all, `AUTH_SESSION_REVOKED`.
  - Data export: requested, downloaded.
  - Two-factor: setup, enrolled, disabled, code sent, challenge failed, backup codes regenerated.
  - OAuth: linked, unlinked, failed.
- `BACKUP_CODE_FACTOR` (`'backup-code'`): the audit metadata value for the `factor` key. It marks a backup code as the proof behind a sign-in, a re-check or a 2FA change.
- `declare module '@infrastructure/observability/audit'`: adds an `account` entry to `AuditActionMap`. Its type is the union of all `accountAuditActions` values.

## Relationships
The neighbors listed are the account services and the post-login 2FA controller. They are the places that fire these actions. Here is what the file itself shows:
- `services/refresh.ts`: `rotateRefreshToken` fires `AUTH_REFRESH_TOKEN_REUSE_DETECTED` and revokes the whole refresh set.
- `services/reauth.ts`: the `AUTH_REAUTHENTICATED` and `AUTH_REAUTH_CODE_SENT` actions cover it.
- `services/account-deletion.ts`, `services/purge-deletions.ts`, `services/erasure-ledger.ts`: the deletion lifecycle actions cover these. The purge job fires `AUTH_ACCOUNT_DELETE_COMPLETED`.
- `services/email-change.ts`, `services/email-change-undo.ts`: the email-change actions cover these. The undo action can also fire `AUTH_OAUTH_UNLINKED` (via `metadata.reason`).
- `services/export.ts`, `services/logout.ts`, `services/oauth.ts`, `services/password.ts`, `services/password-reset.ts`, `services/password-reset-request.ts`, `services/profile.ts`, `controllers/post-login-2fa.ts`: each has matching actions in the groups above.
- `@infrastructure/observability/audit`: the module being augmented. It is imported type-only, so there is no runtime dependency.

## Notes
- Keep the `auth.` wire strings stable. External log queries and alert rules depend on them.
- The audit scrubber redacts any metadata key containing "backupcode". This is why the metadata key is `factor` and not `backupCode`.
- Several actions put detail in `metadata`: `via`, `method`, `flow`, `reused`, `reason`.
- Unknown and expired one-time tokens deliberately produce the same rejection action.
- `AUTH_2FA_CODE_SENT` is notable because an unauthenticated caller can trigger it. Its failure series is where mail-bombing shows up.
