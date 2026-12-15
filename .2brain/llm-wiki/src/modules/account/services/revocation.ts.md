---
source: src/modules/account/services/revocation.ts
source_sha256: 33e11cdf69613302277a53057495e31c5ccc3cf467089cbba5694902118c2004
context_sha256: 8c5f737755aeac77db748d5f863d211b5e4259d5af10862752dafb47fec584ed
generated_at: 2026-12-14T11:23:40.782407+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/revocation.ts

## Purpose
Single entry point for ending an account's sessions. `revokeFor` takes a cause from the `REVOCATION` table (`src/modules/account/domain/revocation.ts`), which defines what each cause moves (the session epoch), purges (pending one-time links) and announces (an outbox event). The epoch is what matters, because moving it also invalidates live ACCESS tokens. Deleting session rows and links afterward is housekeeping.

## Key elements
- **`revokeFor(cause, userId)`**: the main export. It runs `moveEpoch`, then `settle`.
- **`sessionsRevokedAnnouncement(userId, reason)`**: exported builder for the `ACCOUNT_SESSIONS_REVOKED` outbox announcement. The payload is `{ userId, reason }` and `aggregateId` is `userId`.
- **`moveEpoch`** (private):
  - If the cause's `epoch` is `'with-write'`, it does nothing, because the caller's own credential write already moved the epoch.
  - If the cause does not announce, it calls `accountUserService.bumpSessionEpoch(userId)`.
  - If the cause announces, it bumps the epoch and writes the announcement in the same transaction via `announceInTransaction`.
- **`settle`** (private): removes all session rows with `sessionRepository.removeAll`. If the cause has `pending` set, it also removes the tokens listed in `PENDING_TOKEN_TYPES`. Failures are caught and logged as warnings.
- **`PENDING_TOKEN_TYPES`** (private): an explicit allowlist of the pending token kinds to purge. These are password reset, email verify, email change, MFA challenge and deletion restore.

## Relationships
- **`src/modules/account/domain/revocation.ts`**: supplies `REVOCATION`, `announces`, `RevocationCause` and `SessionsRevokedReason`, which drive all the branching here.
- **`src/modules/users/friends/account.ts`**: provides `accountUserService`, whose `bumpSessionEpoch` moves the epoch. It takes an optional transaction session when announcing.
- **`src/kernel/outbox.ts`**: `announceInTransaction` and `OutboxAnnouncement` provide the transactional announcement.
- **`src/modules/account/events.ts`**: provides the `ACCOUNT_SESSIONS_REVOKED` event name.
- **`src/modules/account/repository.ts`**: provides `sessionRepository`, whose `removeAll` deletes the session rows.
- **`src/modules/account/services/tokens.ts`**: `removeTokens` deletes the pending links.
- **`src/modules/account/token-types.ts`**: supplies the token type constants.
- **`src/infrastructure/adapters/logger.ts`**: logs `settle` failures.
- The file's comments name `api-keys` as a subscriber of the announcement.
- The other graph neighbors (`logout`, `password`, `account-deletion`, `two-factor-enrollment`, `verification`, `session/jwt`, `module`) do not appear in this file's imports.

## Notes
- For `with-write` causes, the caller must call `revokeFor` after its own credential write. This function then handles only the rest (rows and links).
- Errors from `moveEpoch` propagate. Errors from `settle` are swallowed and logged, since the epoch change has already landed and already refuses old tokens.
- The email-change undo token is deliberately left out of `PENDING_TOKEN_TYPES`. Its flow ends the sessions first and spends the link afterward in the restore transaction, so purging it here would kill the link before its action ran.
- A new token kind must be added to `PENDING_TOKEN_TYPES` to be purged.
- Announcements are written in the same transaction as the epoch bump, so the outbox relay retries failing subscribers instead of skipping them.
