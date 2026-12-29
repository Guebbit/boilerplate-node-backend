---
source: src/modules/account/services/email-change-undo.ts
source_sha256: 58460e29d6b62f31be79de5940cdcdabb073643a5b647b7692a8ce324b708f3e
context_sha256: 328a5857b9a87b52ec6edde7cbe92cd531c318047a4a6b0446b9dcb51497d994
generated_at: 2026-12-29T06:21:51.966719+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/email-change-undo.ts

## Purpose
Implements the "this wasn't me" undo link of an email change, mailed to the address the account had before. Besides restoring or canceling the email change, it strips what the person who changed the address might have used to get back in: the password, every OAuth provider link, and any authenticator app armed since the change was requested. It then mails a link to choose a new password.

## Key elements
- `Undone` (internal interface): what the transaction took away (`saved` user, `providers`, `hadPassword`, `appRemoved`, `resetToken`). It feeds the mail and the audit rows.
- `clearWrongCodes`: resets the MFA failure counters and lockout on the document only. The caller's own write saves them.
- `removeAppAddedSince`: removes the TOTP app and its backup codes if `authenticatorAddedSince` says it was armed after the change was requested. It skips accounts that hold a staff role (`accessService.holdsStaffRole`), because a technician removes a staff member's app by hand. It writes through `accountUserService.writeTwoFactorOutcome`.
- `undoWrite`: the transactional write.
  - It re-reads the account inside the transaction with `findByIdWithCredentials`, so a confirmation that lands between the lookup and the spend is still restored.
  - It clears the password, `oauthAccounts`, `emailUndoUntil` and `emailChangeRequestedAt`.
  - It calls `restorePreviousEmail` if a previous email exists, otherwise `cancelPendingEmail`.
  - It removes `PENDING_TOKEN_TYPES` tokens and issues a new reset token with `issueResetToken`.
  - It returns `undefined` if the account is gone.
- `revokeForUndo`: bumps the session epoch and writes the `account.sessions_revoked` announcement in the same transaction, using `announceWithin`.
- `spendUndoLink`: spends the link with `spendThen` and runs the revoke and `undoWrite` in one transaction. If the restore is refused, the link is gone, or the transaction fails, it revokes sessions on their own (`revokeAlone`) and then nudges the outbox. A failure of that stand-in revoke is only logged, and the original error is rethrown.
- `mailUndone`: sends the one mail of an undo through `sendAccountMail`, marked urgent. It carries the reset link and a description of what was removed or kept.
- `auditUndo`: writes the audit rows with `Promise.allSettled`. These are the proven-address row (`AUTH_EMAIL_CHANGE_UNDONE`), one `AUTH_OAUTH_UNLINKED` row per provider, and `AUTH_2FA_DISABLED` if an app was removed. A failed row is logged and never fails the undo.
- A final function follows `auditUndo`. It handles what a committed undo still owes outside its transaction, in this order: mail first, then session rows and pending links, then the audit rows. The visible text is cut off partway through its doc comment.

## Relationships
- `./tokens`, `./revocation` and `@kernel/outbox` supply the token spend, token removal, session revocation announcements and outbox helpers (`announceWithin`, `nudgeOutbox`).
- `./password-reset-request` supplies `issueResetToken`.
- `./mail` supplies `sendAccountMail`. `../emails` supplies `emailChangeUndoneEmail`, `greetableName` and `recipientLocale`.
- `./caller` supplies `recordAccountAudit`. `../audit` supplies `accountAuditActions`. `./verification` supplies `auditProvenAddress`. `AuditAction` comes from `@infrastructure/observability/audit`.
- `../domain` supplies `authenticatorAddedSince`.
- `@modules/access` (`accessService`) supplies the staff-role check.
- `@modules/users` supplies `isRestorable`, `UserDocument` and `accountUserService`, which does the user reads and writes.
- `@infrastructure/runtime/database` supplies `withTransaction`. `@infrastructure/adapters/logger` supplies the logger. `@infrastructure/http/response` supplies the success and reject response types.

## Notes
- The password is removed, not replaced with a random one. With no password, a mailed code confirms the person.
- `oauthAccounts` is written as a whole array on purpose. The read and write share one transaction, so a link added in between causes a write conflict and a retry.
- The restore does not compare dates, because the link was just found live and a later clock read must not say otherwise.
- The outbox event is written before the restore. The relay sends one account's rows in order, so a failing `user.profile_changed` consumer must not hold the event back.
- The reset link is issued after the old pending links are removed. A resend held in the meantime loses its link too.
