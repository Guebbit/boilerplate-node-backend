---
source: src/modules/account/domain/email-change.ts
source_sha256: 5ac2e31a7dfa1e78b92743b1c50c04107d5fb9e8243064c10844d8a2a0067f7a
context_sha256: 28223db62da758930719cf4432916712dc8172714b0395d729366b2c6c3a8652
generated_at: 2026-12-29T06:17:36.805361+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/email-change.ts

## Purpose
A pure, I/O-free table of the email-change flow: which event applies in which state, and where it leaves the account. The state is never stored. It is derived from User document fields and the clock, so this file is the single place that lists every transition. It links to `docs/modules/account.md#proving-an-address`.

## Key elements
- `EMAIL_CHANGE_STATES` / `EmailChangeState`: `'idle'`, `'pending'` and `'changed'`.
  - `idle`: no change pending and no previous address kept.
  - `pending`: a new address is waiting for its proof link.
  - `changed`: the swap has happened and the undo link is live. The old address is kept, and no further change can be requested.
- `EMAIL_CHANGE_EVENTS` / `EmailChangeEvent`: `request`, `resend`, `confirm`, `cancel`, `undo` and `lapse`.
- `EmailChangeFields`: the inputs the state is read from. These are `pendingEmail`, `previousEmail` and `emailUndoUntil`, all optional and nullable.
- `emailChangeStateOf(fields, now)`: derives the state, checking in this order:
  1. `changed` if `previousEmail` is set and `emailUndoUntil` is in the future.
  2. `idle` if `emailUndoUntil` has passed (`<= now`).
  3. Otherwise `pending` if `pendingEmail` is set, else `idle`.
- `UndoWindow` and `undoWindow(fields, now, ttlMs)`: compute the dates a request writes. `emailUndoUntil` is `now + ttlMs`. `emailChangeRequestedAt` is kept from the earlier request if an undo link is still live, and is `now` otherwise.
- `authenticatorAddedSince(requestedAt, enabledAt)`: true only when both dates exist and `enabledAt >= requestedAt`. It marks an authenticator app added since the change was asked for, which is the one an email undo takes away.
- `emailChangeNext(state, event)`: looks up the private `TRANSITIONS` table. It returns the next state, or `undefined` if the event does not apply in that state.

## Relationships
- `src/modules/account/domain/index.ts` is the domain barrel in the same folder.
- The `services/email-change.ts`, `services/email-change-undo.ts` and `services/verification.ts` services are neighbors in the dependency graph. They are the I/O layer around this table.
- `tests/unit/email-change-domain.test.ts` is the unit test for these functions.

## Notes
- The transition table:
  - `idle`: `request` → `pending`.
  - `pending`: `request` → `pending`, `resend` → `pending`, `confirm` → `changed`, `cancel` → `idle`, `undo` → `idle`.
  - `changed`: `undo` → `idle`, `lapse` → `idle`.
- A missing table entry means "does not apply". The caller is expected to answer with a no-op, never an error, because each event is safe to repeat.
- A pending change whose undo window has ended is treated as `idle`, so nobody can confirm what can no longer be undone.
- `emailChangeRequestedAt` marks the first request of an unbroken run of undo links. Asking again while a link is live cannot move that date forward.
- `authenticatorEnabledAt` keeps its date through an app replacement, so an older app that was replaced later does not count as "added since".
