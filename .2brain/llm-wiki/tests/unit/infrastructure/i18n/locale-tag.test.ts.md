---
source: tests/unit/infrastructure/i18n/locale-tag.test.ts
source_sha256: 381fe0287a497c42e3bc3c3eb11dab2e06a6ace18ba4d0bda480471c2fd58ea6
context_sha256: 35054a78960f9666cae09c38b93fb6116f4151a83285aa5f4cf5d630122ea4f7
generated_at: 2026-12-14T13:53:17.443062+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/locale-tag.test.ts

## Purpose
Unit tests for the language-tag helpers in `src/infrastructure/i18n/locale-tag.ts`. They pin down one definition of "the same tag": case-insensitive to compare, canonical to store, and never throwing on a tag that can't be parsed.

## Key elements
- **`canonicalLocale` tests**
  - Well-formed tags are re-cased: `pt-br` and `PT-BR` become `pt-BR`, `zh-hant-tw` becomes `zh-Hant-TW`, and `EN` becomes `en`.
  - The legacy code `iw` maps to `he`.
  - Unreadable input (`en-a`, `en_US`, `''`, `e`) is returned exactly as written and never throws.
- **`isWellFormedLocale` tests**
  - Accepts `en`, `PT-br`, `fil` and `zh-Hant-TW`.
  - Refuses `en-a`, `en_US`, `''` and `x`.
- **`baseLanguage` tests**
  - Returns the lowercase primary subtag: `pt-BR` and `PT-br` give `pt`, `fil` gives `fil`, and `iw` gives `he`.
  - For a tag it can't parse, it falls back to the text before the first hyphen, lowercased (`EN-a` gives `en`).
- **`canonicalLocaleSetter` tests**
  - Trims a string and canonicalises it (`'  pt-br '` becomes `pt-BR`).
  - Returns non-strings unchanged (`42`, `undefined`), leaving the schema to reject them.

## Relationships
- Imports `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter` and `isWellFormedLocale` from `@infrastructure/i18n`. That alias resolves to the barrel `src/infrastructure/i18n/index.ts`.
- The implementations under test live in `src/infrastructure/i18n/locale-tag.ts`. The tests reach them through the barrel, so they also check that the barrel re-exports these four helpers.

## Notes
- `canonicalLocale` and `isWellFormedLocale` treat `en-a` and `en_US` as unreadable. An underscore separator is not accepted.
- `canonicalLocaleSetter` appears designed for use as a schema or model setter. Its test says it leaves non-strings "for the schema to refuse".
