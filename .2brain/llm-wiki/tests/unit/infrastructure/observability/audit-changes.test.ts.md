---
source: tests/unit/infrastructure/observability/audit-changes.test.ts
source_sha256: fad399eabe23437b7508e4d8dcffb83c5f65a097386162083684c18a7bf72650
context_sha256: 25028f4e4d9c01956d55f2a3eeff2bf3a857ed2c3ef5d3b3fbac26a8ad1c3476
generated_at: 2026-12-14T13:54:20.615977+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/audit-changes.test.ts

## Purpose
Unit tests for `auditChanges` and `fieldChange` from `@infrastructure/observability/audit-changes`. They pin down what an `*.updated` audit row records about the fields an update changed.

## Key elements
- `FIELDS` — shared field spec: `valued: ['count', 'labels']` (value is recorded) and `named: ['note']` (only the name is recorded).
- `describe('auditChanges')` — cases for the diff behavior:
  - A valued field that changed is recorded as `{ changes: { field: { from, to } } }`.
  - A named field that changed is recorded as `{ changedFields: [name] }`. The test asserts its value never appears in the serialized result.
  - A field that is omitted or sent unchanged produces `{}`.
  - A list whose order changes counts as changed.
  - `null` and an unset field are treated alike. Clearing a set named field is recorded as a changed field name. Setting `null` on an already unset field records nothing.
  - For valued fields, an unset side is left out of the change, never recorded as `null`. A new value gives `{ to }`. A cleared value gives `{ from }`.
- `describe('fieldChange')` — builds a `{ from, to }` pair from two values:
  - It keeps both sides when both are set, including falsy values like `0` and `false`.
  - It drops a side that is `null` or `undefined`, so two empty sides give `{}`.

## Relationships
Tests the exports `auditChanges` and `fieldChange` from `src/infrastructure/observability/audit-changes.ts`. Nothing else is imported.

## Notes
- The first argument is the record's state before the update, and the second is the partial update payload. Keys missing from the payload are ignored.
- The named-field case guards against leaking sensitive values into audit logs. Its sample value is `'secret text'`.
