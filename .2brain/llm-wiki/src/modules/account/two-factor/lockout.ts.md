---
source: src/modules/account/two-factor/lockout.ts
source_sha256: 233229baad5007ead56cd1c5ed040980774573225ef036bb119143256bb32ee7
context_sha256: 56bd558145119d75cad508262d1ca156a933a730e7ac9aa68292a3a7f62f37e3
generated_at: 2026-12-14T11:42:16.570511+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/lockout.ts

## Purpose
Defines the per-account wrong-code policy for two-factor authentication. The `users` module stores the failure counters, while `account` decides how many misses cause a lock, how long it lasts, and when app and emailed codes stop working. This file holds those numbers and passes them to the users door on every reservation.

## Key elements
- `MFA_MAX_FAILURES`: wrong codes an account may have reserved against its armed 2FA before it locks. Read from `twoFactorRules.lockout.maxFailures`. The doc comment gives ten as the plausible mistyping limit.
- `MFA_LOCK_MS`: length of the first lock in a run. Each further lock doubles it. Read from `twoFactorRules.lockout.lockMs`.
- `MFA_LOCK_MAX_MS`: cap on lock length. Read from `twoFactorRules.lockout.lockMaxMs`.
- `MFA_MAX_TOTAL_FAILURES`: consecutive wrong codes across all windows, after which app and emailed codes stop and only a backup code works. The comment notes NIST SP 800-63B 3.2.2 allows at most 100. Read from `twoFactorRules.lockout.maxTotalFailures`.
- `MFA_LOCK_POLICY`: a `const` object of `{ maxFailures, lockMs, lockMaxMs }`, the three numbers `users` needs to reserve an attempt and set a lock.
- `lockLengthMs(total)`: returns the lock duration for a window's tenth wrong code, given the running total read before the miss being locked. The result is `min(MFA_LOCK_MS * 2^(max(1, ceil(total / MFA_MAX_FAILURES)) - 1), MFA_LOCK_MAX_MS)`.

## Relationships
- The file's own comments say `users` computes the same lock length inside `reserveMfaAttempt`. `lockLengthMs` is the copy that "the answer and the mail" read, so the two cannot disagree.
- The graph neighbors are `src/modules/account/services/two-factor-lockout.ts`, `src/modules/account/services/two-factor-outcomes.ts`, the unit test `src/modules/account/tests/unit/two-factor-outcomes.test.ts` and `src/modules/account/two-factor/index.ts`. This file's content doesn't show how they use it, so the details aren't documented here.

## Notes
- No values are hardcoded here. They all come from the generated rules module, so changing the policy means changing the rules source rather than this file.
- The comment on `lockLengthMs` says its `total` argument is read before the miss being locked. Callers should pass the figure read at reservation time.
- The first lock uses a multiplier of 1, because the exponent is clamped with `Math.max(1, …)`.
