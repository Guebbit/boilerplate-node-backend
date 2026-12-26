---
source: src/modules/account/services/password.ts
source_sha256: f1bfc22e423b9852d76ac27970eefc95e53c53d4e649a808389f1ae217105f0d
context_sha256: 39d247a651633749901df316c97bd7e9e63ae28fb94f197555c417c3f9e98171
generated_at: 2026-12-24T23:59:46.036095+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/password.ts

## Purpose
Implements changing an account's password: the shared write used by both the signed-in change and the reset flow, plus the signed-in change that first verifies the current password. Reset-link handling lives in `./password-reset`.

## Key elements
- `validatePasswordChange(password, passwordConfirm)` validates the new pair with zod. The password rules come from `SignupBody.shape.password`, and this file adds the match check, which uses the `account.signup.password-dont-match` message. It returns UI-facing error items, and an empty array means the pair is acceptable. It is split out so `reset-confirm` can validate before it spends the one-time token.
- `passwordChange(user, password, passwordConfirm, sessionEpoch)` is the check-then-write step of the authenticated change. It does these in order:
  1. Validate the pair, and return a 422 on failure.
  2. Run `assertPasswordNotBreached`, and return a 422 on a breach.
  3. Inside `withTransaction`, call `loadCurrentAccount` with the session epoch, then `passwordWrite` with cause `password-change`.
  4. After the commit, call `nudgeOutbox()` if `announces('password-change')`, then `afterPasswordWrite`.
  5. Map errors through `rejectDatabaseEnvelope('auth', …)`.
- `passwordWrite(user, password, beforeSave, cause)` returns a function that takes a transaction session. It runs the optional `beforeSave` mutation, then `accountUserService.setPassword`, then `bumpSessionEpoch`. It copies the new epoch onto `saved.tokensValidAfter` and calls `unmarkModified` on that field. When `announces(cause)` is true, it wraps the write in `announceWithin` so an `account.sessions_revoked` outbox row (`sessionsRevokedAnnouncement`) is written in the same transaction. The cause type `PasswordCause` is `'password-change'` or `'password-reset'`.
- `afterPasswordWrite(saved, cause)` runs `revokeFor(cause, saved.id)` to purge session rows and pending links. It then returns `generateSuccess(saved)`.
- `passwordChangeWithCurrent(userId, currentPassword, password, passwordConfirm, context)` is the public entry point for the signed-in change. It validates the pair, then calls `verifyOwnPassword` with the key `account.password-change.wrong-current`, then `passwordChange`. It always calls `recordAudit` with `AUTH_PASSWORD_CHANGED` and a success or failure outcome. On success it fires `notifyPasswordChanged`.
- `notifyPasswordChanged` (private) queues a password-changed email through `sendAccountMail`. It is fire-and-forget, and a failure is logged as a warning with `logger.warn`.

## Relationships
- **Account services:** `./login` supplies `verifyOwnPassword`. `./caller` supplies `loadCurrentAccount`. `./breached-passwords` supplies `assertPasswordNotBreached`. `./revocation` supplies `revokeFor` and `sessionsRevokedAnnouncement`. `./mail` supplies `sendAccountMail`.
- **Domain:** `../domain/revocation` supplies `announces` and the `RevocationCause` type.
- **Account audit and email:** `../audit` supplies `accountAuditActions`. `../emails` supplies `passwordChangedEmail`, `recipientLocale` and `greetableName`.
- **Infrastructure:**
  - `@infrastructure/http/response` supplies the success, reject and validation-error helpers.
  - `@infrastructure/http/errors` supplies `rejectDatabaseEnvelope`.
  - `@infrastructure/runtime/database` supplies `withTransaction`.
  - `@infrastructure/i18n` supplies `t`.
  - `@infrastructure/observability/audit` supplies `recordAudit`.
  - `@infrastructure/adapters/logger` supplies `logger`.
  - `@kernel/outbox` supplies `announceWithin` and `nudgeOutbox`.
- **Users module:** `accountUserService` from `@modules/users/friends/account` does the actual password set and epoch bump.
- **Other flows:** `passwordWrite`, `afterPasswordWrite` and `validatePasswordChange` are shared with the reset flow. The reset flow passes its own transaction and wakes the outbox relay itself.

## Notes
- A wrong current password returns a 422, not a 401. A 401 would look like "session expired" to client interceptors and would log out a valid session.
- The new pair is validated before the current password is checked, which avoids a bcrypt compare on a mistyped confirmation.
- The order is save first, revoke second. Revoking before a failed write would log everyone out for nothing.
- `passwordChange` and `passwordWrite` are marked `@internal`. They do not check the current password or the caller, so only `passwordChangeWithCurrent` (and the reset flow, for `passwordWrite`) should reach them.
- `passwordChange` does no breach check for the reset flow, because the reset runs its own in `resetWith`.
- `revokeFor` failures are logged rather than turned into a 500, because the bumped epoch already refuses every old token.
- The epoch value is stored once and reused as the announced `endedAt` and as the copy on `saved`. The caller's re-mint therefore lives under the epoch this write stored. The caller re-mints its own session afterwards (see `postPasswordChange` and `issueSession`).
