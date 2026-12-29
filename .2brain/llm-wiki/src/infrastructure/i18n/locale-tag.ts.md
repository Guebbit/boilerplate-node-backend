---
source: src/infrastructure/i18n/locale-tag.ts
source_sha256: 20175a1c57b257071a74aeb432dbadb92bfd2b4263bf31dbf13905a0722ab2c5
context_sha256: 3f6f54ba41904f64a06a59754f778898ffa61178dfbaa32dcdfa0a173a7c624b
generated_at: 2026-12-29T06:08:33.551555+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/locale-tag.ts

## Purpose
Defines what "the same language tag" means for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. The module is pure `Intl` with no imports, because `infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.

## Key elements
- `isWellFormedLocale(tag)` returns whether a tag is well-formed BCP 47 in any casing. It is the check behind the 422 on a written tag.
- `canonicalLocale(tag)` returns the canonical spelling (`pt-br` → `pt-BR`, `iw` → `he`). It never throws. A tag that can't be parsed is returned unchanged, so a setter can store it and validation can reject it later.
- `baseLanguage(tag)` returns the lower-case primary language subtag (`pt-BR` → `pt`, `fil` → `fil`). For an unparseable tag it returns the text before the first hyphen, lower-cased.
- `canonicalLocaleSetter(value)` is a Mongoose `set:` function for columns that store a tag. It trims and canonicalises strings and returns any other value untouched, so Mongoose's own cast reports it.
- `parseCanonical` (private) wraps `Intl.getCanonicalLocales(tag).at(0)`. It returns `undefined` for a malformed tag, which `Intl` reports by throwing a `RangeError`, and for an empty tag, which yields `[]`. The `try`/`catch` is deliberate and carries an eslint-disable for `no-restricted-syntax`.

## Relationships
The graph lists these neighbors, but the file's content shows only one concrete link: `src/infrastructure/config/fields.ts` is named in the header as also reading this module. The other neighbors are not shown as importing it here. Their names suggest they cover the locales and users models, the repository, the services, the i18n catalog and the tests. The setter's Mongoose and 422 wording points to model and HTTP-validation use, but this file doesn't confirm which neighbor does what. The unit test is `tests/unit/infrastructure/i18n/locale-tag.test.ts`.

## Notes
- None of the exports throw. Malformed input is handled by fallback: `canonicalLocale` returns the input, `baseLanguage` splits on the first hyphen, and `isWellFormedLocale` returns `false`.
- Underscore forms such as `en_US` and malformed tags such as `en-a` are treated as malformed.
- `canonicalLocaleSetter` trims only when the value is a string.
- Further docs are referenced at `docs/understand/i18n.md#language-tags`.
