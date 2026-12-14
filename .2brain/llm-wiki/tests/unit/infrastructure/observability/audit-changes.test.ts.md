---
source: tests/unit/infrastructure/observability/audit-changes.test.ts
source_sha256: fad399eabe23437b7508e4d8dcffb83c5f65a097386162083684c18a7bf72650
context_sha256: 25028f4e4d9c01956d55f2a3eeff2bf3a857ed2c3ef5d3b3fbac26a8ad1c3476
generated_at: 2026-12-14T09:10:54.493711+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/audit-changes.test.ts

## Purpose
Unit tests for `auditChanges` and `fieldChange` from `@infrastructure/observability/audit-changes`. They pin down what an `*.updated` audit row records about the fields an update changed: values for "valued" fields, only the field name for "named" fields.

## Key elements
- `FIELDS`: shared field spec, `{ valued: ['count', 'labels'], named: ['note'] }`, used by every `auditChanges` test.
- `describe('auditChanges')` covers these behaviors:
  - A changed valued field is recorded as `{ changes: { field: { from, to } } }`.
  - A changed named field is recorded only as `{ changedFields: [name] }`. The test checks that the serialized result never contains the value text.
  - A field that is omitted from the update or sent unchanged produces `{}`.
  - A list counts as changed when its order changes.
  - `null` and an unset (`undefined`) field are treated alike. Clearing a set named field gives `changedFields`. Setting `null` on an already-unset field gives `{}`.
  - An unset side of a valued field is left out of the result, never recorded as `null`. Setting a previously unset field gives `{ to }`. Clearing a set field with `null` gives `{ from }`.
- `describe('fieldChange')` covers these behaviors:
  - It keeps both sides when both are set, including falsy values: `fieldChange(0, false)` gives `{ from: 0, to: false }`.
  - It drops a side that is `null` or `undefined`. If both sides are dropped, the result is `{}`.

## Relationships
- Tests the exports `auditChanges` and `fieldChange` from `src/infrastructure/observability/audit-changes.ts`. It imports them through the `@infrastructure` path alias and touches nothing else.

## Notes
- The named-field tests exist to keep sensitive values, such as the `'secret text'` sample, out of audit output.
- `auditChanges(before, patch, fields)` compares a partial patch against the full `before` object. Fields missing from the patch are ignored.
- Test globals (`describe`, `it`, `expect`) are not imported, so the test runner provides them.
