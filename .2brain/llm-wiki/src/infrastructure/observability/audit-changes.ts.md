---
source: src/infrastructure/observability/audit-changes.ts
source_sha256: 8a102d010bb2e9f3492eeb50858a85f6ece82d807fe64eee7db9797fa35d1117
context_sha256: 5a18be555c116c33077ee0aed38080f57db45acc3f809b33812709795d4ebd77
generated_at: 2026-12-14T07:57:07.214017+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit-changes.ts

## Purpose
Builds the field-level diff stored in the `metadata` of an `*.updated` audit row. It is pure: it compares a stored record with the change-set about to be applied and records nothing about who or when. Because the audit collection is append-only and never scrubbed on erasure, each audited field is assigned to one of two lists, which keeps personal data out of the audit trail. A field in neither list is not audited at all.

## Key elements
- `FieldChange`: `{ from?, to? }`. An unset side is an absent key.
- `fieldChange(from, to)`: builds a `FieldChange` and omits any side that is `null` or `undefined`, because responses never carry `null`.
- `AuditChanges`: the result shape. It has optional `changes` (a map of field to `FieldChange`) and optional `changedFields` (an array of field names).
- `AuditedFields<TKey>`: the allowlist.
  - `valued`: non-personal fields, recorded with old and new values.
  - `named`: free text, personal fields and secrets, recorded by name only.
- `differs(before, after)`: compares `JSON.stringify(x ?? null)` for each side, so an unset field and `null` count as equal.
- `auditChanges(before, data, fields)`: returns `{ changes?, changedFields? }`. A field counts as moved only if `data[field] !== undefined` and `differs` is true. Each half is left out when empty, so `{}` means nothing audited moved.

## Relationships
- `src/modules/notes/services/crud.ts` is a neighbor in the dependency graph, presumably the caller that supplies the stored note, the change-set and the field lists. The file content here doesn't show that interaction.
- `tests/unit/infrastructure/observability/audit-changes.test.ts` is the unit test for this module.
- `tests/unit/infrastructure/http/validation-messages.test.ts` is also a graph neighbor. Nothing in this file shows how the two are connected.

## Notes
- Call `auditChanges` before the change-set is assigned onto `before`. A hydrated document is updated in place, so the old value is lost once it is.
- In `data`, an absent key leaves the field alone and `null` clears it.
- Comparison is by JSON serialization, so it depends on key order for objects.
- A new field is invisible to auditing until someone adds it to `valued` or `named`. This is deliberate, because the allowlist is the privacy decision.
