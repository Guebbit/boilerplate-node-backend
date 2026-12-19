---
source: src/kernel/staff-read.ts
source_sha256: 4ea076a146331cb9ccc3d63683527bc1ff80337ae380b33f6a74d1cb07e32220
context_sha256: 825541a0d2947b8635b848dec09d706cb4bbad40d6a2626891305d11b90a4905
generated_at: 2026-12-19T06:15:21.835628+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`display:<Subject>` or `read:<Subject>`) are recorded, and only when the record isn't their own. It covers detail reads only, because a list would write one entry per page.

## Key elements
- `StaffReadTarget` (interface): describes one staff read.
  - `key`: the wide-read permission rule id that marks the caller as staff, e.g. `display:Note`.
  - `action`: the `AuditAction` to record.
  - `targetType`: the resource kind, e.g. `note`.
  - `targetId`: the record's id.
  - `subjectId` (optional): the person whose data the record holds. It is stored on the audit row, so "who looked at my data" is a single query. Leave it out for records that aren't a person's.
- `recordStaffRead(request, target)`: records the audit entry and returns `void`. It does nothing in two cases:
  - The request has no `caller`, or the caller's held rules don't include the target's `key`.
  - The request is a session (no `credentialId`) and the target's `subjectId` equals `caller.id`, meaning a session caller is reading their own record.

  Otherwise it calls `recordAudit` with `outcome: 'success'` and the target's type, id and subject id.

## Relationships
- `src/kernel/ability.ts`: `heldRules(caller)` is how the function checks whether the caller holds the target's `key`.
- `src/kernel/permissions.ts`: supplies the `PermissionRuleId` type used for `key`.
- `src/infrastructure/http/request.ts`: `callerContextOf(request)` builds the context passed to the audit call.
- `src/infrastructure/observability/audit.ts`: `recordAudit` writes the entry, and the `AuditAction` type is used for `action`.
- `src/modules/users/controllers/get-user.ts`: a detail-read controller that sits next to this file in the graph. It is the kind of caller this helper expects, after `getAuth`.

## Notes
- "Own" applies only to sessions. A key shares its minter's id but isn't the minter, so a key reading its minter's record is recorded. The code detects keys by `request.credentialId` being defined.
- If `subjectId` is omitted, the own-record exemption never applies, so every staff read is recorded.
- The `request` must already be past `getAuth`. Without a `caller`, the function silently does nothing.
- Background on the design is in `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone`.
