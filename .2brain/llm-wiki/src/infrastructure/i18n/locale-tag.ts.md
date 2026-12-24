---
source: src/infrastructure/i18n/locale-tag.ts
generated_at: 2026-12-24T23:31:03.605630+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/locale-tag.ts

## Purpose
Defines the single notion of "the same language tag" for the API. BCP 47 compares tags case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. The file is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.

## Key elements
- `parseCanonical` (private): wraps `Intl.getCanonicalLocales(tag).at(0)`. It returns the canonical tag, or `undefined` when `Intl` throws a `RangeError` for a malformed tag. The `try/catch` is the only place the throw is contained, and it carries an eslint-disable for `no-restricted-syntax`.
- `isWellFormedLocale(tag)`: returns a boolean that is `false` when the tag can't be parsed and `true` for a well-formed BCP 47 tag in any casing. The 422 on a written tag is built on this check.
- `canonicalLocale(tag)`: returns the canonical spelling (`pt-br` -> `pt-BR`, `iw` -> `he`). It never throws. A tag that can't be parsed comes back unchanged.
- `baseLanguage(tag)`: returns the lower-case primary language subtag (`pt-BR` -> `pt`). For an unparseable tag it returns the lower-cased text before the first hyphen.
- `canonicalLocaleSetter(value)`: a Mongoose `set:` function for columns that store a tag. It trims and canonicalises strings and returns non-strings untouched, so Mongoose's own cast reports them.

## Relationships
- `src/infrastructure/config/fields.ts` reads this module. This is the reason the module has no imports.
- `docs/understand/i18n.md` (`#language-tags`) is the referenced documentation.
- `src/infrastructure/http/schemas.ts`, `catalog.ts`, `index.ts` and `served.ts` sit next to this file in the dependency graph. The file's content does not show how each one uses it.
- `tests/unit/infrastructure/i18n/locale-tag.test.ts` is its unit test.

## Notes
- Validation, not the setter, rejects bad tags. `canonicalLocale` and `canonicalLocaleSetter` deliberately pass malformed input through so it reaches validation.
- `Intl.getCanonicalLocales` also rewrites deprecated subtags (`iw` -> `he`). It rejects forms like `en-a` and `en_US`.
- An empty string gives `[]` from `Intl`, so `parseCanonical` returns `undefined` and the tag counts as not well-formed.
