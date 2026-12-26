---
source: src/infrastructure/i18n/locale-tag.ts
generated_at: 2026-12-24T23:45:02.886658+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/locale-tag.ts

## Purpose
Defines the single notion of "the same language tag" for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is the one the API stores, returns, and uses to name dictionary files. It is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.

## Key elements
- `parseCanonical` (private): wraps `Intl.getCanonicalLocales(tag).at(0)`. It returns the canonical tag, or `undefined` if the tag is malformed (the `RangeError` is caught) or empty. Canonicalisation also fixes deprecated subtags (`iw` -> `he`).
- `isWellFormedLocale(tag)`: returns a boolean that is `true` if the tag is well-formed BCP 47 in any casing. The 422 on a written tag is built on this check.
- `canonicalLocale(tag)`: returns the canonical spelling (`pt-br` -> `pt-BR`). It never throws. An unparseable tag is returned unchanged.
- `baseLanguage(tag)`: returns the lower-case primary language subtag (`pt-BR` -> `pt`). For an unparseable tag it returns the text before the first hyphen, lower-cased.
- `canonicalLocaleSetter(value)`: a Mongoose `set:` function for columns that hold a tag. It trims and canonicalises strings and returns any other value untouched, so Mongoose's own cast reports it. It never throws.

## Relationships
The neighbor list gives dependency edges only. The file itself shows just one concrete link: `src/infrastructure/config/fields.ts` reads it, which is why the file has no imports. The file's own descriptions say these helpers back request validation (`isWellFormedLocale`) and Mongoose columns that hold tags (`canonicalLocaleSetter`). The neighbors under `src/modules/locales/` and `src/modules/users/model.ts` (locales and users models) fit that use, as do the `i18n` siblings and `tests/unit/infrastructure/i18n/locale-tag.test.ts`, which is its unit test. The file does not show which neighbor calls which function.

## Notes
- Malformed input is deliberately not an error here. `canonicalLocale` and `canonicalLocaleSetter` pass bad tags through so the validation layer, not the setter, refuses them.
- `Intl` has no non-throwing parse, so the `try/catch` in `parseCanonical` is the one place the `RangeError` is contained. It carries an ESLint `no-restricted-syntax` disable for that reason.
- Underscore forms such as `en_US` and incomplete tags such as `en-a` count as malformed.
- Further background is in `docs/understand/i18n.md#language-tags`.
