---
source: src/modules/account/services/revocation.ts
source_sha256: d6858ad20647a7f6b6be4edb89b9bc02c87821a2ea468168fedea405fed4a65c
context_sha256: 968446a4a33f7a8b7bdf0bb3c9d45100c9a23cb84e16f815d42d760ada3c46e4
generated_at: 2026-12-25T00:00:22.397640+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/revocation.ts

## Purpose
Single place for ending an account's sessions. Given a cause from the `REVOCATION` table (`src/modules/account/domain/revocation.ts`), it moves the session epoch (which invalidates live ACCESS tokens), optionally announces the revocation through the outbox, then deletes session rows and pending one-time links as housekeeping.

## Key elements
- `revokeFor(cause, userId)`: main entry point. Runs `moveEpoch`, then `settle`. A cause whose epoch is `with-write` rides the epoch in its own flow's write, and the flow calls `revokeFor` afterward for the remaining cleanup.
- `sessionsRevokedAnnouncement(userId, reason, endedAt)`: builds the `ACCOUNT_SESSIONS_REVOKED` outbox announcement. The payload carries `endedAt` as an ISO string, and `aggregateId` is the user ID. Subscribers (`api-keys`, `personal-tokens`) revoke only credentials made under an earlier epoch.
- `purgePendingLinks(userId)`: exported. Deletes the pending one-time tokens ahead of an email-undo write. It is best effort: failures are logged as a warning and swallowed.
- `moveEpoch` (private):
  - Does nothing for `with-write` causes.
  - Bumps the epoch via `accountUserService.bumpSessionEpoch` for non-announcing causes.
  - For announcing causes, bumps the epoch and writes the announcement in the same transaction through `announceInTransaction`. The announced `endedAt` is the value the bump returns.
- `settle` (private): runs `sessionRepository.removeAll(userId)` and, if the cause has `pending`, `removeTokens` for `PENDING_TOKEN_TYPES`. Failures are logged and not rethrown.
- `PENDING_TOKEN_TYPES` (private): an explicit allowlist of password reset, email verify, email change, MFA challenge and deletion restore tokens.

## Relationships
- `src/modules/account/domain/revocation.ts`: supplies `REVOCATION`, `announces`, `RevocationCause` and `SessionsRevokedReason`, which drive each cause's behavior.
- `src/modules/account/events.ts`: provides the `ACCOUNT_SESSIONS_REVOKED` event name.
- `src/kernel/outbox.ts`: provides `announceInTransaction` and the `OutboxAnnouncement` type.
- `src/modules/account/repository.ts`: provides `sessionRepository`, whose `removeAll` deletes the session rows.
- `src/modules/account/services/tokens.ts`: provides `removeTokens`, which deletes the pending links.
- `src/modules/account/token-types.ts`: provides the token type constants and `VerificationTokenType`.
- `src/infrastructure/adapters/logger.ts`: logs warnings when cleanup fails.
- This file also imports `accountUserService` from `@modules/users/friends/account` and calls its `bumpSessionEpoch` to move the epoch.
- This file does not import the other listed neighbors (`services/logout.ts`, `services/password.ts`, `services/account-deletion.ts`, `services/two-factor-enrollment.ts`, `services/verification.ts`, `session/jwt.ts`, `module.ts` or the test factories). Their relationship to this file is not visible here.

## Notes
- The epoch move is the part that matters. Once it lands, every old token is refused. Row and link deletion in `settle` is housekeeping, so its errors are logged and not surfaced to the caller.
- `PENDING_TOKEN_TYPES` is deliberately an opt-in list. A new token kind is not purged unless it is added. The email-change undo token is excluded on purpose: its own flow purges the other links first (via `purgePendingLinks`) and spends the undo link in the restore's transaction.
- An epoch move failure in `moveEpoch` is not caught, so it rejects `revokeFor`.
- See `docs/modules/account-sessions.md#revocation`.
