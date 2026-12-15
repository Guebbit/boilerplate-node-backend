---
source: src/modules/account/tests/unit/two-factor-outcomes.test.ts
source_sha256: e4d392f8cbdc0faca5d36b7e1349374984ca632fee2ecca0d520fb35db39e7c4
context_sha256: 278d6b5cc1269d9d0291377981800524f1fc45e6f2e8ee13d305a51500c566ba
generated_at: 2026-12-14T11:41:13.193822+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/two-factor-outcomes.test.ts

## Purpose
Unit tests for the 2FA lockout outcomes: `rejectLocked`, `rejectFactorsOff`, and the `lockLengthMs` helper. They run with no database. The user is a stub and the clock is a fixed `NOW` (2030-01-01T12:00:00Z), so every wait is exact arithmetic.

## Key elements
- `NOW`: the fixed clock passed into `rejectLocked`.
- `userLockedUntil(lockedUntil, mfaTotalFailures = 0)`: builds a `UserDocument` stub with only `mfaLockedUntil` and `mfaTotalFailures`, via `asStub`.
- `waitOf(user)`: reads `errors[0].details?.retryAfter` from the `rejectLocked` result.
- `describe('rejectLocked')` checks that:
  - The result is a 429 with code `RATE_LIMITED`.
  - `retryAfter` is the remaining lock time in seconds, rounded up (120 s and 119.001 s both give 120). The minimum is 1 s.
  - With no live lock (undefined, or `mfaLockedUntil` in the past), it falls back to the lock length implied by `mfaTotalFailures`. That is `MFA_LOCK_MS / 1000` at 0 failures and double at 19.
  - The message gives the wait in minutes, rounded up (`15 minutes` for the fallback, `2 minutes` for 61 s).
- `describe('lockLengthMs')`:
  - A table test maps running totals to lock numbers: 0, 9 and 10 give 1; 11 and 19 give 2; 29 gives 3; 39 gives 4. The length is `MFA_LOCK_MS * 2 ** (k - 1)`.
  - The length is capped at `MFA_LOCK_MAX_MS` (checked at 99 and 10,000).
- `describe('rejectFactorsOff')`: the result is a 422, not a 429, and its message mentions a `backup code`. The reasoning in the test title is that waiting does not help but a backup code does.

## Relationships
- `src/modules/account/services/two-factor-outcomes.ts`: the module under test; it provides `rejectLocked` and `rejectFactorsOff`.
- `src/modules/account/two-factor/index.ts`: provides `MFA_LOCK_MS`, `MFA_LOCK_MAX_MS` and `lockLengthMs` (implemented in `src/modules/account/two-factor/lockout.ts`).
- `src/modules/users/index.ts` and `src/modules/users/model.ts`: the `UserDocument` type that the stub imitates. It is imported as a type only.
- `tests/support/stub.ts`: supplies `asStub`, imported through the `@tests/stub` alias.

## Notes
- The lock-number table implies thresholds at multiples of 10 failures. The test only exercises the values listed, so the exact boundary logic lives in `lockout.ts`.
- The stub carries only the two fields `rejectLocked` reads. If that function starts reading other user fields, these tests will need updating.
