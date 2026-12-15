---
source: src/modules/account/services/previous-email-cleanup.ts
source_sha256: 9977a2bbd34690f761e2db20b8e65d436a43c2c321e6d44b8971832309fafa81
context_sha256: 4ddc0d834fc62a9560bccbdc259534dbeedaad0c723139d0059ca9d39e0001a1
generated_at: 2026-12-14T11:22:15.281056+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/previous-email-cleanup.ts

## Purpose
Implements the nightly `reap:previous-emails` sweep. When an account changes its email, the previous address is kept so the change can be undone through a 7-day undo link. This file forgets that previous address once the link is no longer live, as data minimisation. It ends the account's `changed` state through the `lapse` edge in `src/modules/account/domain/email-change.ts`.

## Key elements
- `reapLapsedPreviousEmails(): Promise<number>` is the only export.
  1. It asks `verificationTokenRepository.userIdsWithLive(EMAIL_CHANGE_UNDO_TOKEN_TYPE, new Date())` for the users who still have a live undo token.
  2. It passes those IDs to `accountUserService.clearLapsedPreviousEmail(keep)`.
  3. It resolves to the number of accounts cleared.

## Relationships
- `src/modules/account/repository.ts`: provides `verificationTokenRepository`, whose `userIdsWithLive` supplies the set of users to leave alone.
- `src/modules/account/token-types.ts`: provides `EMAIL_CHANGE_UNDO_TOKEN_TYPE`, the token type that identifies undo links.
- `src/modules/users/friends/account.ts`: provides `accountUserService`, whose `clearLapsedPreviousEmail` does the clearing.
- `src/modules/account/jobs.ts` and `src/modules/account/services/index.ts` are graph neighbors. The file's own content doesn't show how they use it. Presumably the job runner schedules the sweep and the services index re-exports it.

## Notes
- "Lapsed" means there is no live undo token. A token that expired, was spent, or was revoked all count the same.
- The function takes the "keep" list of users with live tokens and clears everyone else, rather than selecting expired accounts directly.
- Expired sessions and one-time tokens need no sweep. Each row carries its own TTL date and the database deletes it.
