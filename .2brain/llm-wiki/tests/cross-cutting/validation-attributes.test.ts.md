---
source: tests/cross-cutting/validation-attributes.test.ts
source_sha256: c9f68af37dd99e30dbd710954d4efa6ed34bb37c29994e0db2f33ec729a2bc27
context_sha256: 69b6d78e65624b5c2d542bc8c861ae955e28064814a96c54dba2217a1bcf252e
generated_at: 2026-12-14T13:03:32.233602+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/validation-attributes.test.ts

## Purpose
Guards the i18n validation copy: every property a request body can carry must have a field label ("attribute") in every supported locale. A missing label would make validation messages fall back to a neutral phrase. The test derives the field list from the generated `*Body` Zod schemas instead of a hand-kept list, so contract changes cannot outrun the dictionary.

## Key elements
- `SHARED_QUERY_FIELDS` — `page`, `pageSize`, `text`, `since`, `until`. These are query fields shared by many routes. They must be labelled even though they are not `*Body` properties.
- `SchemaNode` — a minimal type for JSON-Schema nodes (`properties`, `items`, `additionalProperties`, `anyOf`/`oneOf`/`allOf`).
- `collectNames(node, into)` — recursively collects every property name at any depth. It follows properties, array items, `additionalProperties` and the union/intersection branches.
- `bodyFields()` — iterates the exports of `@api/schemas.zod` whose names end in `Body`. It converts each with `z.toJSONSchema(..., { unrepresentable: 'any', io: 'input' })`, then gathers the property names. `io: 'input'` gives the request shape. `unrepresentable: 'any'` lets dates and transforms through without throwing.
- `expected` — the sorted union of body fields and `SHARED_QUERY_FIELDS`.
- Tests:
  - A sanity check that `expected.length > 40`, so the per-locale checks are not vacuous.
  - A per-locale `it.each(listSupportedLocales())` check. It reads `validation.attributes` from the locale dictionary and expects no `expected` field to be missing from it.

## Relationships
- `src/infrastructure/i18n/index.ts` — supplies `listSupportedLocales()` and `readLocaleDictionary(locale)`, imported through the `@infrastructure/i18n` alias.
- `src/infrastructure/i18n/catalog.ts` — it is a graph neighbor of the i18n index. The test does not import it directly. The dictionaries it checks are read through `readLocaleDictionary`.

## Notes
- Path params are deliberately not checked. A bad id returns 404 before validation runs, so those fields use the fallback phrase.
- Names are collected flat, without regard to which schema or nesting level they come from. A label is therefore required for any property name that appears anywhere in a body.
- The failure output is the list of unlabelled field names, because the assertion compares the missing fields with `[]`.
- The test reaches into `dictionary.validation.attributes` through a type cast, so it assumes that dictionary shape.
- The field list comes from the generated schemas in `@api/schemas.zod`. The module header points to `docs/understand/i18n.md#validation-messages` for background.
