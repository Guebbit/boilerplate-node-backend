---
source: src/infrastructure/observability/audit-changes.ts
source_sha256: 8a102d010bb2e9f3492eeb50858a85f6ece82d807fe64eee7db9797fa35d1117
context_sha256: d9d0a244ad1efb66403457a46c50160619a91685148a7010b357ba686fbd84be
generated_at: 2026-12-14T10:48:29.702507+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit-changes.ts

## Purpose
Builds the field-level diff stored in the `metadata` of an `*.updated` audit row. It is pure: it compares a stored record with the change-set about to be applied and knows nothing about who made the change or when. Because the audit collection is append-only and never scrubbed on erasure, each audited field is placed in one of two lists, which decides whether its values or only its name may be recorded.

## Key elements
- `FieldChange`: `{ from?, to? }` for one moved field. An unset side is an absent key.
- `fieldChange(from, to)`: builds a `FieldChange` and omits any side that is `null` or `undefined`, because responses never carry `null`.
- `AuditChanges`: the result shape, with two optional halves: `changes` (`Record<string, FieldChange>`) and `changedFields` (`string[]`).
- `AuditedFields<TKey>`: the per-entity configuration.
  - `valued` fields are recorded as `{ from, to }`. They must never hold personal data.
  - `named` fields are recorded by name only. They cover free text, personal fields and secrets.
- `differs(before, after)`: compares with `JSON.stringify`, treating `undefined` and `null` as equal.
- `auditChanges(before, data, fields)`: returns `metadata` for the audit row, or `{}` if nothing audited moved. A field counts as moved when `data[field]` is not `undefined` and `differs` from the stored value.
  - `changes` is included only if at least one `valued` field moved.
  - `changedFields` is included only if at least one `named` field moved.

## Relationships
- The services in `src/modules/locales/services/entries.ts`, `src/modules/locales/services/languages.ts`, `src/modules/notes/services/crud.ts` and `src/modules/webhooks/services/subscriptions.ts` are neighbors in the dependency graph. They are the likely callers that supply `before`, `data` and an `AuditedFields` list for their entity.
- `src/modules/users/services/audit-changes.ts` is a sibling file with the same name in the users module, and a neighbor in the graph.
- `tests/unit/infrastructure/observability/audit-changes.test.ts` is the unit test for this file.

## Notes
- Fields in neither list are not audited at all. A new field is invisible until someone assigns it to `valued` or `named`.
- Call `auditChanges` before the change-set is assigned onto `before`. A hydrated document is updated in place, so the old value is lost once it is.
- In `data`, an absent key leaves the field alone and `null` clears it. Sending a value equal to the stored one records nothing.
- `differs` uses `JSON.stringify`, so the comparison depends on serialization. Objects with different key order, for example, compare as different.
