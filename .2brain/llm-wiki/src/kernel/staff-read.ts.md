---
source: src/kernel/staff-read.ts
source_sha256: c4d69a2f7e50dbb0bebad5077af6f6a568a07201cbb4efe70391ee2a2566d540
context_sha256: a4f4b948b74772c36da2db8c4386d5d7ff864cf129ed3de8b6e8d2fb6e1170d5
generated_at: 2026-12-29T05:25:32.125408+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. Customers reading their own data are not events, so only callers holding the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one entry per page.

## Key elements
- `StaffReadTarget` (interface): describes one staff read.
  - `key`: the wide-read permission rule id that makes its holder "staff" for this resource.
  - `action`: the `AuditAction` to record.
  - `targetType` and `targetId`: the resource kind and the record's id.
  - `subjectId` (optional): the person whose data the record holds. It is stored on the audit row, so "who looked at my data" is a single query. It is absent for records that don't belong to a person.
- `recordStaffRead(request, target)`: the only function. It returns nothing and does the following:
  - It returns early if `request.caller` is missing or `heldRules(caller)` doesn't include `target.key`.
  - It returns early if the request has a session and `target.subjectId` equals `caller.id`.
  - Otherwise it calls `recordAudit` with the caller context from the request, `outcome: 'success'`, and the target fields.

## Relationships
- `@kernel/ability`: `heldRules` gives the set of rules the caller holds, which decides whether the caller counts as staff.
- `@kernel/authentication`: `hasSession` tells a session caller from a key or personal token caller.
- `@kernel/permissions`: supplies the `PermissionRuleId` type for `key`.
- `@infrastructure/http/request`: `callerContextOf` builds the context passed to the audit call.
- `@infrastructure/observability/audit`: `recordAudit` writes the entry, and `AuditAction` types the action.
- `tests/unit/kernel/staff-read.test.ts`: the unit tests for this module.

## Notes
- "Own record" is judged only for session callers. A key carries its own id, never an account's. A personal token acts as a script rather than the person, even though it carries its owner's id. Reads through either are therefore recorded even when `subjectId` matches.
- If `subjectId` is undefined, the own-record skip never applies, so any staff read is recorded.
- It must be called after `getAuth` has populated `request.caller`. Without a caller it does nothing.
- Further background is in `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone`.
