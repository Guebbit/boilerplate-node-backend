---
source: src/modules/account/two-factor/delivered-code-verify.ts
source_sha256: 291d855704a45f790ea2630f83852551407405547aa1f31058687a661d33a2f8
context_sha256: e7e0f1547198fc455987eb6a88eb95813dc383430b78ae0585c236cac7b04ae0
generated_at: 2026-12-14T11:41:57.211048+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/delivered-code-verify.ts

## Purpose
Verifies a code that was mailed to a user against the code in flight on their account, without a read-modify-write cycle. The comparison itself is pure. Spending a matched code and counting a miss are conditional writes made through the users module. The same path serves both a second factor's code and the step-up code.

## Key elements
- `verifyDeliveredCode(user, slot, state, code): Promise<FactorCheck>`: the file's only export.
  - `user` is the account document, `slot` is a `DeliveredCodeSlot` saying where the code is stored, and `state` is that slot as already loaded on `user`.
  - It returns `'unread'` right away if `state` or `state.codeHash` is missing.
  - Otherwise it calls `checkDeliveredCode(state, code, now)` and branches on the verdict:
    - `'match'`: calls `accountUserService.spendDeliveredCode(user, slot, hash, DELIVERED_CODE_MAX_ATTEMPTS, now)`. It returns `'matched'` if the spend succeeded and `'unread'` if it did not.
    - `'miss'`: calls `accountUserService.recordDeliveredMiss(user, slot, hash, DELIVERED_CODE_MAX_ATTEMPTS)` and returns `'missed'`.
    - Any other verdict: returns `'unread'`.

## Relationships
- `src/modules/account/two-factor/delivered-codes.ts`: supplies the pure `checkDeliveredCode` comparison and the `DELIVERED_CODE_MAX_ATTEMPTS` limit.
- `src/modules/account/two-factor/registry.ts`: defines the `FactorCheck` result type that this file returns.
- `src/modules/users/index.ts` and `src/modules/users/model.ts`: provide the `UserDocument`, `DeliveredCodeSlot` and `DeliveredCodeState` types.
- `src/modules/users/friends/account.ts`: provides `accountUserService`, which performs the conditional database writes (`spendDeliveredCode`, `recordDeliveredMiss`).
- `src/modules/account/services/reauth.ts`, `src/modules/account/two-factor/index.ts` and `src/modules/account/two-factor/methods/email.ts` are linked in the dependency graph. This file does not import them, and its header comment says the second-factor and step-up flows share this path.

## Notes
- `'matched'` means this call actually spent the code. If a parallel request spends the same code first, the loser gets `'unread'`, not `'missed'`, so a code works only once and a lost race is not counted as a wrong guess.
- `'unread'` covers three cases: nothing to compare against (no state or no hash), a verdict that is neither match nor miss (the code comment names expired or attempts spent), and a lost spend race.
- A `'miss'` is recorded against the code hash that was read. The result is `'missed'` whatever `recordDeliveredMiss` returns.
