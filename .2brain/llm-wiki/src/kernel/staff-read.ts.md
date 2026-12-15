---
source: src/kernel/staff-read.ts
generated_at: 2026-12-14T11:05:15.504438+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`display:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one entry per page.

## Key elements
- `StaffReadTarget` (interface): describes one staff read.
  - `key`: the wide-read permission whose holder counts as staff, e.g. `display:Note`.
  - `action`: the `AuditAction` to record.
  - `targetType` and `targetId`: the resource kind and the record's id.
  - `subjectId` (optional): the person whose data the record holds. It is stored on the audit row so "who looked at my data" is one query. Leave it unset for records that are not a person's.
- `recordStaffRead(request, target)`: returns `void`. It does nothing if there is no `request.caller` or the caller does not hold `target.key`. It also does nothing when a session caller reads their own record. Otherwise it calls `recordAudit` with `outcome: 'success'`.

## Relationships
- `@kernel/ability`: `heldRules(caller)` supplies the set of rules checked for the staff read key.
- `@kernel/permissions`: provides the `PermissionRuleId` type for `StaffReadTarget.key`.
- `@infrastructure/http/request`: `callerContextOf(request)` builds the context passed to the audit call.
- `@infrastructure/observability/audit`: `recordAudit` writes the entry, and `AuditAction` types `action`.
- `src/modules/users/controllers/get-user.ts`: a detail-read controller, so a likely caller of `recordStaffRead`. The file content does not show this.

## Notes
- "Own" applies only to session callers. A key shares its minter's id, but it is not the minter, so the self-read skip requires `request.credentialId === undefined`. A key reading its minter's record is therefore recorded.
- The request must already be past `getAuth`, so that `request.caller` is set.
- Further rationale is in `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone`.
