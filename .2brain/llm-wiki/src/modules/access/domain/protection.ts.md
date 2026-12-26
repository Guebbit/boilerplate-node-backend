---
source: src/modules/access/domain/protection.ts
source_sha256: f5b135f958a6c749b56095c9129edbd8078fee31f415468c45873132e1a4dd5f
context_sha256: 2e99e98ef84dcf50f6b37c20a684eaeb75a81274a9ebacd93447414623237e4e
generated_at: 2026-12-24T23:50:30.160169+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/domain/protection.ts

## Purpose
Holds the pure rule for protecting staff accounts: may a caller change a given account? It does no I/O. The lookup that supplies its inputs lives in `src/modules/access/services/protection.ts`. The rule is documented at `docs/modules/access.md#protecting-people`.

## Key elements
- `mayChangeAccount(caller, account): boolean` is the only export.
  - `caller` is `{ holdsAssignRole: boolean }`. `account` is `{ holdsStaffRole: boolean }`.
  - It returns `!account.holdsStaffRole || caller.holdsAssignRole`. A change is allowed if the account holds no staff role, or if the caller holds `assign:Role`.

## Relationships
- `src/modules/access/services/protection.ts` asks this rule after it has looked up the data.
- `src/modules/users/services/actions.ts` uses it for a whole page of accounts, per the doc comment.
- `src/modules/access/domain/index.ts` is the domain module's index file.
- `src/modules/access/tests/unit/protection.test.ts` is the unit test file for this rule.

## Notes
- There is no own-account exemption. A caller without `assign:Role` cannot change their own staff account.
- A key is not the account that created it. A personal token acts as its owner, and no personal token holds `assign:Role`. An administrator's token therefore gets 403 on every staff account, including its owner's.
- The doc comment mentions the account's id, but the `account` parameter type only has `holdsStaffRole`.
