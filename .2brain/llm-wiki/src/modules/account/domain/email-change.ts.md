---
source: src/modules/account/domain/email-change.ts
source_sha256: d216a5b3259a75c01cfd6373ccb5ac9344e52a09978e807154402169ce2c5ac5
context_sha256: adb08582bf54e3ade4442a3329ed7611bc782b8a5df3a2efeffc14a4f63bb6c0
generated_at: 2026-12-14T11:13:11.230857+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/email-change.ts

## Purpose
Defines the email-change flow as a pure, I/O-free transition table. It says which event applies in which state and where the account ends up. The state is never stored. It is derived from two optional fields on the User document (`pendingEmail`, `previousEmail`), so this table is the single place that lists every edge.

## Key elements
- `EMAIL_CHANGE_STATES` / `EmailChangeState`: the four states `idle`, `pending`, `changed` and `changedPending`.
  - `idle`: no change pending and no previous address kept.
  - `pending`: a new address is waiting for its proof link.
  - `changed`: the swap happened and the old address is kept for the undo window.
  - `changedPending`: a second change was requested during that window.
- `EMAIL_CHANGE_EVENTS` / `EmailChangeEvent`: the events `request`, `resend`, `confirm`, `cancel`, `undo` and `lapse`.
- `EmailChangeFields`: the input shape, with optional `pendingEmail` and `previousEmail` (both may be `string | null`).
- `emailChangeStateOf(fields)`: derives the state from the truthiness of the two fields.
- `emailChangeNext(state, event)`: looks up the resulting state in the private `TRANSITIONS` table. It returns `undefined` when the event does not apply in that state.
- `undoRestoresPreviousEmail(state)`: returns true only for `changed`. In that state an undo restores the old address. In any other state an undo cancels a pending address.

## Relationships
- `src/modules/account/domain/index.ts` is the domain barrel that groups this module with other domain code.
- `src/modules/account/services/email-change.ts` and `src/modules/account/services/verification.ts` are the service-layer neighbors. This file does no I/O, so they supply the loaded fields and the events.
- `src/modules/account/tests/unit/email-change-domain.test.ts` is the unit test for this table and its helpers.

## Notes
- A missing `TRANSITIONS` entry means "does not apply". The caller is expected to answer with a no-op rather than an error, because each event is safe to repeat.
- Transitions worth knowing:
  - In `changedPending`, `cancel` and `undo` both return to `changed`, and `confirm` also lands on `changed`.
  - In `changedPending`, `lapse` returns to `pending`, so the pending address survives the old one being forgotten.
  - In `pending`, `undo` goes to `idle`.
  - In `idle`, only `request` applies.
- The state is derived from truthiness, so an empty string counts the same as `null` or `undefined`.
- Further background is in `docs/modules/account.md#proving-an-address`.
