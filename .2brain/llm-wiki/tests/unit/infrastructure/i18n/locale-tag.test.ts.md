---
source: tests/unit/infrastructure/i18n/locale-tag.test.ts
source_sha256: 381fe0287a497c42e3bc3c3eb11dab2e06a6ace18ba4d0bda480471c2fd58ea6
context_sha256: 35054a78960f9666cae09c38b93fb6116f4151a83285aa5f4cf5d630122ea4f7
generated_at: 2026-12-14T09:09:52.529939+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/locale-tag.test.ts

## Purpose
Unit tests for the language-tag helpers in `src/infrastructure/i18n/locale-tag.ts`. They pin down one definition of "the same tag": case-insensitive to compare, canonical to store, and never throwing on a tag that cannot be parsed.

## Key elements
- **`canonicalLocale` tests**
  - Valid tags are re-cased and aliased: `pt-br` and `PT-BR` become `pt-BR`, `zh-hant-tw` becomes `zh-Hant-TW`, `EN` becomes `en`, and the legacy `iw` becomes `he`.
  - Malformed input (`en-a`, `en_US`, `''`, `e`) is returned unchanged and does not throw.
- **`isWellFormedLocale` tests**
  - Accepts `en`, `PT-br`, `fil` and `zh-Hant-TW`.
  - Rejects `en-a`, `en_US`, `''` and `x`.
- **`baseLanguage` tests**
  - Returns the primary subtag, lower-cased and alias-resolved: `pt-BR` and `PT-br` give `pt`, `fil` gives `fil`, and `iw` gives `he`.
  - For an unparseable tag it falls back to the text before the first hyphen, lower-cased (`EN-a` gives `en`).
- **`canonicalLocaleSetter` tests**
  - A string is trimmed and canonicalised (`'  pt-br '` becomes `pt-BR`).
  - A non-string (`42`, `undefined`) is passed through untouched, so the schema can reject it.

## Relationships
- Imports `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter` and `isWellFormedLocale` from `@infrastructure/i18n`, which is the barrel `src/infrastructure/i18n/index.ts`.
- The implementations under test live in `src/infrastructure/i18n/locale-tag.ts`. The tests therefore also check that the barrel re-exports them.

## Notes
- The tests use `describe`, `it` and `it.each` without importing them, so they rely on global test functions.
- The `canonicalLocaleSetter` name and its non-string pass-through suggest it is meant for a schema setter or transform. The test only shows that it leaves non-strings for the schema to refuse.
