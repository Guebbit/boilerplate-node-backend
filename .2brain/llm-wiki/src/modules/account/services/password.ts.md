---
source: src/modules/account/services/password.ts
source_sha256: e3bdba75703df8b12f59cc3e0fee2187a2be8bd248f78debbd264172d0841e1f
context_sha256: fcfd92c39c72f1b973dc85553a6ef9c07a18803462e3dd0082dd616213d8330b
generated_at: 2026-12-14T11:22:06.005697+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/password.ts

## Purpose
Implements changing an account's password. It holds the password write shared by the change and reset flows, and the signed-in change that first proves the current password. Reset links are handled in `./password-reset`.

## Key elements
- `validatePasswordChange(password, passwordConfirm)` validates a new-password pair without touching the user. It reuses `SignupBody.shape.password` for the bounds and adds a match check on `passwordConfirm`. It returns UI-facing error items, or an empty array when the pair is acceptable. It is a separate function so `reset-confirm` can validate before it spends the one-time token.
- `passwordChange(user, password, passwordConfirm)` is the authenticated change's check-then-write. It validates the pair (422 on failure), runs `assertPasswordNotBreached` (422 on failure), then calls `withTransaction(passwordWrite(...))` with cause `'password-change'`. After the commit it nudges the outbox if the cause announces, then calls `afterPasswordWrite`. Database errors go through `rejectDatabaseEnvelope('auth', ...)`. It is marked `@internal` because it writes a new password without checking the current one.
- `passwordWrite(user, password, beforeSave, cause)` returns a write function for a transaction. It runs the optional `beforeSave` mutation, then calls `accountUserService.setPassword` and `bumpSessionEpoch`. When `announces(cause)` is true, it wraps the write in `announceWithin` so an `account.sessions_revoked` outbox row (`sessionsRevokedAnnouncement`) is written in the same transaction. It is `@internal` and does no caller check, because the change and reset flows have already verified the caller or the link.
- `afterPasswordWrite(saved, cause)` runs after the commit. It calls `revokeFor(cause, saved.id)` to delete session rows and pending links, then returns `generateSuccess(saved)`.
- `passwordChangeWithCurrent(userId, currentPassword, password, passwordConfirm, context)` is the signed-in entry point. It validates the new pair, then calls `verifyOwnPassword` with the `'account.password-change.wrong-current'` message, then calls `passwordChange`. It records an `AUTH_PASSWORD_CHANGED` audit entry with a success or failure outcome. On success it sends a password-changed notice.
- `notifyPasswordChanged` (private) queues the notice through `sendAccountMail`. It is fire-and-forget, and a queueing failure is only logged with `logger.warn`.
- `PasswordCause` (private type) is `'password-change' | 'password-reset'`, narrowed from `RevocationCause`.

## Relationships
- **Domain and revocation:** `../domain/revocation` provides `announces` and `RevocationCause`. `./revocation` provides `revokeFor` and `sessionsRevokedAnnouncement`. `@kernel/outbox` provides `announceWithin` and `nudgeOutbox`.
- **Transactions and errors:** `@infrastructure/runtime/database` provides `withTransaction`. `@infrastructure/http/errors` provides `rejectDatabaseEnvelope`. `@infrastructure/http/response` provides `generateSuccess`, `generateReject` and `validationErrors`, and the response types.
- **Breach check:** `./breached-passwords` provides `assertPasswordNotBreached`.
- **Login:** `./login` provides `verifyOwnPassword`, which checks the current password.
- **Mail:** `./mail` provides `sendAccountMail`. `../emails` provides `passwordChangedEmail`, `recipientLocale` and `greetableName`.
- **Audit:** `@infrastructure/observability/audit` provides `recordAudit`. `../audit` provides `accountAuditActions`.
- **i18n and logging:** `@infrastructure/i18n` provides `t`, which supplies the "passwords don't match" message. `@infrastructure/adapters/logger` provides `logger`.
- **Users:** the file also uses `accountUserService` from `@modules/users/friends/account` and `UserDocument` from `@modules/users`.
- **Other files in the graph:** `src/modules/account/services/index.ts` and `src/infrastructure/i18n/context.ts` (not imported directly in this file) are related. The reset flow (`password-reset`, `reset-confirm`, `resetWith`) reuses `validatePasswordChange`, `passwordWrite` and `afterPasswordWrite`.

## Notes
- A wrong current password returns a 422, not a 401. A 401 would look like an expired session to client interceptors and would log out a valid session.
- The new pair is validated before the current password is checked. Both are pure reads, so a mistyped confirmation avoids the cost of a bcrypt compare.
- Order matters: the password is saved first and sessions are revoked second. This avoids logging everyone out if the write then fails.
- Session revocation is split in two. The epoch bump and the outbox row are written inside the transaction. Deleting session rows and pending links happens after the commit and is housekeeping, because the epoch already refuses old tokens. A `revokeFor` failure is logged, not turned into a 500.
- The reset flow runs its own breach check, so the breach check in `passwordChange` applies only to the authenticated change.
- The caller of `passwordChangeWithCurrent` re-mints its own session afterwards (see `postPasswordChange` and `issueSession`).
- When the cause announces, `passwordChange` calls `nudgeOutbox` after the commit. The reset flow's caller must do the same wake-up after its own commit.
