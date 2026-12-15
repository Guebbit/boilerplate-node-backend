---
source: src/modules/access/domain/protection.ts
source_sha256: 70c46d140244c801fe5901c24ab3862b0521427484a9235574220bf7d6044475
context_sha256: 2e99e98ef84dcf50f6b37c20a684eaeb75a81274a9ebacd93447414623237e4e
generated_at: 2026-12-14T11:06:09.382235+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/domain/protection.ts

## Purpose
Defines the pure rule for protecting people: whether a caller may change an account. It does no I/O. The lookup that supplies its inputs lives in `src/modules/access/services/protection.ts`. This file is the single place the rule is written.

## Key elements
- `mayChangeAccount(caller, account)`: returns a boolean that is `!account.holdsStaffRole || caller.holdsAssignRole`. In words, the caller may change the account when the account holds no staff role, or when the caller holds `assign:Role`.
  - `caller`: `{ holdsAssignRole: boolean }`
  - `account`: `{ holdsStaffRole: boolean }`

## Relationships
- `src/modules/access/services/protection.ts`: its `canChangeAccount` performs the lookup and then calls `mayChangeAccount`.
- `src/modules/users/services/actions.ts`: `users` applies the rule to a whole page of rows after one batched lookup.
- `src/modules/access/domain/index.ts`: a neighbor in the dependency graph, presumably the domain entry point. The file content doesn't show how it uses this module.
- `src/modules/access/tests/unit/protection.test.ts`: unit tests for the rule.

## Notes
- There is deliberately no "own account" case. A key shares its minter's id, so an "own account" exemption would let a key act on its minter.
- Keep the rule free of I/O. Callers do the lookups and pass in plain booleans.
- Further context is in `docs/modules/access.md#protecting-people`.
