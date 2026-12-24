---
source: src/kernel/staff-read.ts
source_sha256: 12b6638b6ec06f08aa6a90a8dc1748f3533a59fd5dc34ab874caf0760c988ee7
context_sha256: 1a74d2329c471cd75ce44dfcaff376fc89268bce9e46860255c1c4376567bd9e
generated_at: 2026-12-24T04:26:10.230901+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. Reads by customers of their own data are not events, so only callers holding the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one audit entry per page.

## Key elements
- `StaffReadTarget` (interface): describes one staff read.
  - `key`: the wide-read permission rule id (e.g. `readAll:Note`) whose holder counts as staff.
  - `action`: the `admin.<resource>.viewed` audit action.
  - `targetType`: the resource kind, e.g. `note`.
  - `targetId`: the record's id.
  - `subjectId?`: the person whose data the record holds. It is stored on the audit row as `subjectId`, so "who looked at my data" can be a single query. Leave it absent for records that don't belong to a person.
- `recordStaffRead(request, target)`: the only function. It returns `void`. It takes a detail request that has already passed `getAuth`.
  - It does nothing if `request.caller` is missing or `heldRules(caller)` lacks `target.key`.
  - It does nothing if `request.credentialKind === 'session'` and `target.subjectId` equals `caller.id`.
  - Otherwise it calls `recordAudit` with the target's `action`, `targetType`, `targetId` and `subjectId`, and outcome `'success'`.

## Relationships
- `@kernel/ability`: supplies `heldRules(caller)`, which tells whether the caller holds the staff key.
- `@kernel/permissions`: supplies the `PermissionRuleId` type used for the `key` field of `StaffReadTarget`.
- `@infrastructure/http/request`: supplies `callerContextOf(request)`, which builds the context passed to the audit call.
- `@infrastructure/observability/audit`: supplies `recordAudit` and the `AuditAction` type.
- `tests/unit/kernel/staff-read.test.ts`: the unit tests for this module.

## Notes
- The "own record" exemption applies to session credentials only. An API key carries its own id, not an account's. A personal token acts as a script, and it carries its owner's id. Reads through either kind are therefore still recorded, even when `subjectId` matches `caller.id`.
- If `subjectId` is undefined, the own-record exemption never applies, so a staff caller's read is always recorded.
- Handlers must call this explicitly on detail endpoints. The function does not enforce authorization. It only records the audit entry.
- The module doc comment points to `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone` for background.
