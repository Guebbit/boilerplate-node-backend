---
source: src/kernel/staff-read.ts
source_sha256: 4ea076a146331cb9ccc3d63683527bc1ff80337ae380b33f6a74d1cb07e32220
context_sha256: fc88a1f8569172f569be3818892292b55399a1a8f557afbbd9635a8326e5f5da
generated_at: 2026-12-14T08:10:00.913535+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/staff-read.ts

## Purpose
Records an `admin.<resource>.viewed` audit entry when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`display:<Subject>` or `read:<Subject>`) are recorded, and not when the record is their own. It covers detail reads only, because a list would write one entry per page.

## Key elements
- `StaffReadTarget` (interface): describes one staff read.
  - `key`: the wide-read permission rule whose holder counts as staff, e.g. `display:Note`.
  - `action`: the `admin.<resource>.viewed` audit action to record.
  - `targetType` and `targetId`: the resource kind and the record's id.
  - `subjectId` (optional): the person whose data the record holds. It is stored on the audit row so "who looked at my data" is a single query. It is absent for records that are not a person's.
- `recordStaffRead(request, target)`: the single export. It returns `void` and does nothing in two cases:
  - There is no caller on the request, or the caller does not hold the target's `key`.
  - The caller is a session (no `credentialId` on the request) and `target.subjectId` equals the caller's id.

  Otherwise it calls `recordAudit` with outcome `'success'` and the target fields.

## Relationships
- `@kernel/ability`: `heldRules(caller)` supplies the set of rules the caller holds, which is checked for the target's `key`.
- `@kernel/permissions`: provides the `PermissionRuleId` type used for `key`.
- `@infrastructure/http/request`: `callerContextOf(request)` builds the context passed to `recordAudit`.
- `@infrastructure/observability/audit`: provides `recordAudit` and the `AuditAction` type.

## Notes
- The `request` argument is an Express `Request`, expected to be a detail request that has already passed `getAuth`, so the caller is populated.
- "Own record" applies only to sessions. A key shares its minter's id but is not the minter, so a key reading its minter's record is recorded. The check uses `credentialId === undefined` to tell a session from a key.
- If `subjectId` is omitted, the self-read exemption never applies, and any staff caller holding the key is recorded.
- The module doc links to `docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone`.
