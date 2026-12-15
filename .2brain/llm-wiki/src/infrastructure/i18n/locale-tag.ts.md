---
source: src/infrastructure/i18n/locale-tag.ts
generated_at: 2026-12-14T10:47:12.507904+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/locale-tag.ts

## Purpose
Single definition of "the same language tag" for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns, and uses to name dictionary files. The file is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and sits near jest's global-setup import chain.

## Key elements
- `parseCanonical` (private): wraps `Intl.getCanonicalLocales(tag).at(0)` in a try/catch. It returns the canonical tag, or `undefined` if the tag is malformed (the `RangeError` is swallowed) or empty.
- `isWellFormedLocale(tag)`: returns a boolean, `false` when the tag cannot be parsed, in any casing. This is the check behind the 422 on a written tag.
- `canonicalLocale(tag)`: returns the canonical spelling (`pt-br` → `pt-BR`, `iw` → `he`). It never throws. An unparseable tag is returned unchanged, so validation can refuse it later.
- `baseLanguage(tag)`: returns the lower-case primary language subtag (`pt-BR` → `pt`). For an unparseable tag it returns the text before the first hyphen, lower-cased.
- `canonicalLocaleSetter(value)`: a Mongoose `set:` function for columns that store a tag. For strings it trims and canonicalises. Any other value is returned untouched so Mongoose's own cast reports it.

## Relationships
- `src/infrastructure/config/fields.ts` is named in the file's header as a reader of this module, which is why the module has no imports.
- The other neighbors (`src/infrastructure/i18n/catalog.ts`, `index.ts`, `served.ts`, the `src/modules/locales` files, `src/modules/users/model.ts`, `src/infrastructure/http/schemas.ts`) are related through the dependency graph. The file itself does not name them. The setter's Mongoose design suggests the `model.ts` files as users, but that is not shown here.
- `tests/unit/infrastructure/i18n/locale-tag.test.ts` is the unit test for this module.

## Notes
- Malformed means a `RangeError` from `Intl` (e.g. `en-a`, `en_US`). Here that is treated as "refused", not as an error to surface.
- The functions that don't reject bad input (`canonicalLocale`, `baseLanguage`, the setter) pass it through, so rejection must come from `isWellFormedLocale` or from schema validation.
- `Intl` also rewrites deprecated subtags (`iw` → `he`), so the stored canonical form may differ from the input beyond casing.
- Because `canonicalLocale` returns an unparseable tag as it was, a malformed tag keeps its original casing.
