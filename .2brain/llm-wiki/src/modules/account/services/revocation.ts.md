---
source: src/modules/account/services/revocation.ts
source_sha256: 18eafb878d64be0183372ee0dc1a2a6f44e9551c3d2df4e6ea42037882202d5b
context_sha256: 2a1e8d0f6deb55a6ddc81a28d033af27fa42f6c1bc97dae43c21a86695ecb75a
generated_at: 2026-12-29T06:23:38.901010+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/revocation.ts

## Purpose
Single place where an account's sessions are ended. Given a cause from the `REVOCATION` table (`../domain/revocation.ts`), it moves the session epoch when the cause owns it (which also invalidates live access tokens), announces the revocation via the outbox when the cause announces, then deletes session rows and, when the cause purges them, pending one-time links.

## Key elements
- `revokeFor(cause, userId)`: main entry point. Runs `moveEpoch`, then `settle`. A cause with `epoch: 'with-write'` rides the epoch in its own write, so it calls `revokeFor` afterwards for the remaining work.
- `sessionsRevokedAnnouncement(userId, reason, endedAt)`: builds the `ACCOUNT_SESSIONS_REVOKED` outbox announcement, with `endedAt` serialized as an ISO string and `aggregateId` set to `userId`.
- `PENDING_TOKEN_TYPES`: explicit allowlist of one-time token types purged by causes with `pending`: password reset, email verify, email change, MFA challenge and deletion restore. It is marked `@internal`.
- `purgePendingLinks(userId)`: best-effort deletion of pending links ahead of an email undo's write. It leaves password-reset tokens alone and logs a warning on failure.
- `settleEmailUndo(userId)`: post-success clean-up for an email undo. It calls `settle` with `'email-change-undo'` and skips the reset link.
- Private helpers:
  - `moveEpoch`: bumps the epoch through `accountUserService.bumpSessionEpoch`.
  - `settle`: removes session rows and pending tokens.
  - `UNDO_PURGED_TOKEN_TYPES`: `PENDING_TOKEN_TYPES` minus the password-reset type.

## Relationships
- **`../domain/revocation.ts`**: supplies `REVOCATION`, `announces`, `RevocationCause` and `SessionsRevokedReason`, which drive the epoch, pending and announce behaviour.
- **`@kernel/outbox`**: `announceInTransaction` writes the `account.sessions_revoked` row in the same transaction as the epoch bump. `OutboxAnnouncement` types the announcement.
- **`../events.ts`**: provides the `ACCOUNT_SESSIONS_REVOKED` event name.
- **`../repository.ts`**: `sessionRepository.removeAll(userId)` deletes session rows.
- **`./tokens.ts`**: `removeTokens` deletes pending verification links. The token type constants come from `../token-types`.
- **`@modules/users/friends/account`**: `accountUserService.bumpSessionEpoch` moves the epoch.
- **`@infrastructure/adapters/logger`**: logs warnings when housekeeping fails.
- **Other graph neighbors**: `account-deletion.ts`, `email-change-undo.ts`, `logout.ts`, `password.ts`, `two-factor-enrollment.ts`, `verification.ts`, `session/jwt.ts`, `module.ts` and `tests/factories.ts` do not appear in this file's code. The service names and the `@see` comment suggest the flow services are its callers, but the file does not show which functions they call. `settleEmailUndo` and `purgePendingLinks` clearly serve the email-change undo flow.

## Notes
- The epoch move is what actually ends sessions. `settle` is housekeeping, and its errors are caught and logged rather than thrown, because the change has already landed.
- When a cause announces, the epoch bump and the outbox row share one transaction. The announced `endedAt` is the value `bumpSessionEpoch` returns, not a locally computed time. Subscribers (`api-keys`, `personal-tokens`) revoke only credentials made under an earlier epoch, so a redelivery never touches a credential created by a later login.
- A cause that neither announces nor rides the write bumps the epoch without an outbox row.
- The purge list is a deliberate allowlist, so new token kinds must opt in. The email-change undo token is never in it, because purging it would kill the link before its action ran.
- Password-reset links are spared by the undo's purge (`UNDO_PURGED_TOKEN_TYPES`) because the undo mails one to the restored address. A failed undo should call `revokeFor`, which does purge that kind.
- See `docs/modules/account-sessions.md#revocation`.
