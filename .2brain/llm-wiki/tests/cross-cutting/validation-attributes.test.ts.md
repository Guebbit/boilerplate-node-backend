---
source: tests/cross-cutting/validation-attributes.test.ts
source_sha256: c00a159920d3e574d24cdca8d929552e86b693477ced10aa6eef7a56fb666de4
context_sha256: 69b6d78e65624b5c2d542bc8c861ae955e28064814a96c54dba2217a1bcf252e
generated_at: 2026-12-14T08:34:24.461544+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/validation-attributes.test.ts

## Purpose
A cross-cutting test that ensures every field a request can carry has a validation-attribute label in every supported locale. Validation messages name the field (e.g. "Il campo email è obbligatorio"). A body property with no label falls back to a neutral phrase that reads worse. The test derives the expected field list from the generated `*Body` schemas instead of a hand-kept list, so a contract change cannot outrun the dictionary.

## Key elements
- `SHARED_QUERY_FIELDS` — `page`, `pageSize`, `text`, `since`, `until`. These query fields are used by many routes and are labelled even though they are not `*Body` properties.
- `SchemaNode` — local interface describing the JSON-Schema shape emitted by `z.toJSONSchema` (`properties`, `items`, `additionalProperties`, `anyOf`/`oneOf`/`allOf`).
- `collectNames(node, into)` — recursively collects every property name at any depth. It walks `properties`, `items`, `additionalProperties` and the union/intersection branches.
- `bodyFields()` — iterates all exports of `@api/schemas.zod` whose name ends in `Body`. It converts each with `z.toJSONSchema` (`io: 'input'`, `unrepresentable: 'any'`) and gathers the property names.
- `expected` — sorted, de-duplicated union of body fields and `SHARED_QUERY_FIELDS`.
- Tests in `describe('validation attribute labels')`:
  - A sanity check that `expected` is non-empty, so the per-locale checks are not vacuous.
  - A per-locale check, run with `it.each(listSupportedLocales())`. It loads each locale's dictionary and asserts that no expected field is missing from its `validation.attributes` keys.

## Relationships
- `src/infrastructure/i18n/index.ts` — the test imports `listSupportedLocales()` to enumerate locales and `readLocaleDictionary(locale)` to load each dictionary.
- `src/infrastructure/i18n/catalog.ts` — not imported directly. It is a neighbor of the i18n module that supplies the dictionaries being checked.

## Notes
- Path params are deliberately excluded. A bad id 404s before validation runs, so they use the fallback phrase.
- `io: 'input'` makes the walk reflect the request shape. `unrepresentable: 'any'` lets dates and transforms through instead of throwing.
- Query fields other than the five in `SHARED_QUERY_FIELDS` are not checked. A new shared query field must be added to that list by hand.
- Nested properties are collected by name only, without their path, so one label covers that name everywhere.
- A failure shows the list of missing field names for the locale.
- The module doc points to `docs/understand/i18n.md#validation-messages` for background.
