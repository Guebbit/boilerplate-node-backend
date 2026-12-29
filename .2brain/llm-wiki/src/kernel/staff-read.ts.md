---
source: src/kernel/staff-read.ts
source_sha256: c4d69a2f7e50dbb0bebad5077af6f6a568a07201cbb4efe70391ee2a2566d540
context_sha256: 964dad028dc286d0cd21a7d01193dded311bb4a4601a49aa9d8072f51d182d0a
generated_at: 2026-12-29T06:14:45.166454+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. A customer reading their own note is not an event. Only a caller who holds the resource's staff read rule (`readAll:<Subject>` or `read:<Subject>`) is recorded, and a session caller reading their own record is skipped. It covers detail reads only. A list would write one entry per page, and the entry that matters is the one naming a record.

## Key elements
- `StaffReadTarget` (interface) describes one staff read:
  - `key`: the `PermissionRuleId` whose holder counts as staff, e.g. `readAll:Note`.
  - `action`: the `AuditAction` to record.
  - `targetType`: the resource kind, e.g. `note`.
  - `targetId`: the record's id.
  - `subjectId?`: the person the record's data belongs to. It is stored on the audit row, so "who looked at my data" can be answered with one query. It is absent for records that don't belong to a person.
- `recordStaffRead(request, target)` returns `void`. It does nothing in two cases:
  - There is no `request.caller`, or the caller's held rules don't include `target.key`.
  - The request has a session, `subjectId` is defined, and `subjectId` equals `caller.id`.

  Otherwise it calls `recordAudit` with `outcome: 'success'`, the target fields and `subjectId`.

## Relationships
- `@kernel/ability`: `heldRules(caller)` supplies the rules checked against `target.key`.
- `@kernel/authentication`: `hasSession(request)` tells a session caller apart from a key or personal token.
- `@kernel/permissions`: provides the `PermissionRuleId` type for `key`.
- `@infrastructure/http/request`: `callerContextOf(request)` builds the context passed to the audit call.
- `@infrastructure/observability/audit`: `recordAudit` writes the entry, and `AuditAction` types `action`.
- `src/modules/users/controllers/get-user.ts`: a detail-read controller, the kind of caller this helper is meant for.
- `tests/unit/kernel/staff-read.test.ts`: unit tests for this module.

## Notes
- Call it after `getAuth` has populated `request.caller`.
- The self-read exemption applies only to sessions. A key carries its own id rather than an account's, and a personal token is a script rather than the person. A read through either is recorded even if `subjectId` matches `caller.id`.
- If `subjectId` is omitted, the self-read exemption can't apply, so any holder of the key is recorded.
- The `@see` link points to `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone`.
