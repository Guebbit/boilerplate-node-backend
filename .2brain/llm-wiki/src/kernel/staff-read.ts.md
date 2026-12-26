---
source: src/kernel/staff-read.ts
source_sha256: 12b6638b6ec06f08aa6a90a8dc1748f3533a59fd5dc34ab874caf0760c988ee7
context_sha256: 5e15657a85dde92e70531ceb70c907060d8f44b373690f9b70768c117c89a9ee
generated_at: 2026-12-24T23:49:56.339236+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only. A list would write one entry per page, and the entry that matters is the one naming a record.

## Key elements
- **`StaffReadTarget`** (interface) describes one staff read:
  - `key`: the wide-read `PermissionRuleId` whose holder counts as staff, e.g. `readAll:Note`.
  - `action`: the `AuditAction` to record.
  - `targetType`: the resource kind, e.g. `note`.
  - `targetId`: the record's id.
  - `subjectId?`: the person whose data the record holds. It is stored on the audit row as `subjectId`, so "who looked at my data" is a single query. Leave it out for a record that isn't a person's.
- **`recordStaffRead(request, target)`** returns `void`. It takes a detail request that has already passed `getAuth`.
  - It does nothing if `request.caller` is missing or `heldRules(caller)` lacks `target.key`.
  - It does nothing if `request.credentialKind === 'session'` and `target.subjectId` equals `caller.id`.
  - Otherwise it calls `recordAudit(callerContextOf(request), {...})` with outcome `'success'`, the target fields and `subjectId`.

## Relationships
- `@kernel/ability`: supplies `heldRules`, which decides whether the caller holds the staff key.
- `@kernel/permissions`: supplies the `PermissionRuleId` type used for `key`.
- `@infrastructure/http/request`: supplies `callerContextOf`, which builds the audit context from the request.
- `@infrastructure/observability/audit`: supplies `recordAudit` and the `AuditAction` type.
- `src/modules/users/controllers/get-user.ts` is a neighbor in the dependency graph, and so is `tests/unit/kernel/staff-read.test.ts`. The file shows no direct use of either. The controller is presumably a caller and the unit test presumably covers this module.

## Notes
- "Own" is limited to a session caller's own record. API keys carry their own id, never an account's. A personal token is a script rather than the person, and it carries its owner's id, so the credential-kind check stays. A read through either a key or a personal token is therefore recorded, even when the record is the owner's.
- The wide-read key must be supplied by the caller through `target.key`. The function doesn't derive it.
- Background: `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone`.
