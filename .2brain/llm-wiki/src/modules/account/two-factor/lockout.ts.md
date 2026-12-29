---
source: src/modules/account/two-factor/lockout.ts
source_sha256: 0a80eb0262425d4555f51d00f9eb831c34e8557e93153b65d768d81f70055ef9
context_sha256: 56bd558145119d75cad508262d1ca156a933a730e7ac9aa68292a3a7f62f37e3
generated_at: 2026-12-29T06:27:01.087575+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/lockout.ts

## Purpose
Defines the per-account wrong-code policy for two-factor authentication. The `users` module stores the failure counters. This file decides how many misses cause a lock, how long locks last, and when app and emailed codes stop being accepted. The policy is handed to the `users` door on every reservation.

## Key elements
- `MFA_MAX_FAILURES`: the number of wrong codes an account may have reserved against its armed 2FA before it locks. Sourced from `twoFactorRules.lockout.maxFailures` (`rules.yaml`, via `../rules.generated`). The comment says ten is what a person mistyping can plausibly reach.
- `MFA_LOCK_MS`: the duration of the first lock in a run. Each further lock doubles it. Sourced from `rules.yaml`.
- `MFA_LOCK_MAX_MS`: the cap on any lock's duration. Sourced from `rules.yaml`.
- `MFA_MAX_TOTAL_FAILURES`: the number of consecutive wrong codes, across all windows, after which app and emailed codes stop until a backup code works or an email undo leaves no app on. The comment notes NIST SP 800-63B 3.2.2 allows at most 100. Sourced from `rules.yaml`.
- `MFA_LOCK_POLICY`: a frozen (`as const`) object with `maxFailures`, `lockMs` and `lockMaxMs`. These are the three numbers `users` needs to reserve an attempt and set a lock.
- `lockLengthMs(total)`: returns the duration of the lock set by a window's tenth wrong code, given the running total read when that code was reserved. The result is `MFA_LOCK_MS * 2 ** (max(1, ceil(total / MFA_MAX_FAILURES)) - 1)`, capped at `MFA_LOCK_MAX_MS`. `total` is the count before the miss being locked.

## Relationships
- Reads all of its values from `../rules.generated` (`twoFactorRules.lockout`).
- The doc comment says `users` computes the same lock duration inside `reserveMfaAttempt`. `lockLengthMs` is the copy that the answer and the mail read, so the two cannot disagree.
- Its neighbors are `services/two-factor-lockout.ts`, `services/two-factor-outcomes.ts`, the `two-factor-outcomes` unit test and `two-factor/index.ts`. The file's own content does not import or reference any of them, so their exact usage is not visible here.

## Notes
- `MFA_MAX_TOTAL_FAILURES` is not part of `MFA_LOCK_POLICY`. The comment describes it as the cutoff for app and emailed codes, but the file does not show it being passed to `users`.
- `lockLengthMs` clamps the multiplier exponent so the first lock uses `MFA_LOCK_MS` unscaled, even when `total` is 0.
- The "15 minutes" figure in the `lockLengthMs` doc comment is documentation only. The real value comes from `rules.yaml`.
