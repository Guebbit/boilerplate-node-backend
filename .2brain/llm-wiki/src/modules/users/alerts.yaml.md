---
source: src/modules/users/alerts.yaml
source_sha256: a50df3bdc62127fc284281bd4a0efb23cf40088f295426d7635943731122742f
context_sha256: d40388cc9f63e6efdd0ec9df71b7c36423b7f2b9b68785da810c452e26213bfa
generated_at: 2026-12-14T12:14:37.564867+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/alerts.yaml

## Purpose
Defines the Prometheus alert rules owned by the users module. `npm run regenerate` joins this file into a root alert-rules file as a group. It holds rules only. The header and any other groups belong to the root file.

## Key elements
- **Group `users.rules`**: the only rule group in the file.
- **Alert `UserPhoneUnreadable`**:
  - Expression: `increase(users_phone_unreadable_total[15m]) > 0`.
  - Fires immediately (`for: 0m`) with `severity: warning`.
  - It fires when a stored phone number can't be opened by any ring key (see `src/modules/users/presenter.ts`).
  - The description gives two likely causes: an encryption key was dropped from the ring, or a value was copied to another account.
  - It points to `docs/operate/key-rotation.md`.

## Relationships
- `src/modules/users/alerts.test.yaml` is the companion test file for these rules.

## Notes
- Edit this file, not the generated root rules file. The merge is regenerated.
- The alert exists because the account pages omit an unreadable phone and carry on. Nothing else would show that a key was dropped or a value copied.
- Any increase is a reason to run `reencrypt --dry-run` and inspect the key ring.
- The description says a data export of the affected account fails.
