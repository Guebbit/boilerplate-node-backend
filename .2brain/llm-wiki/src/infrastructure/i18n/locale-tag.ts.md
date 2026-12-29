---
source: src/infrastructure/i18n/locale-tag.ts
source_sha256: 20175a1c57b257071a74aeb432dbadb92bfd2b4263bf31dbf13905a0722ab2c5
context_sha256: cccf7b17eeaabf1e45f62091f7388f2855df287205b80d13de530628b13ef3d9
generated_at: 2026-12-29T05:20:20.937906+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/locale-tag.ts

## Purpose
Defines what "the same language tag" means in this codebase. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is the form the API stores, returns and uses to name its dictionary files. The module uses only `Intl` and has no imports, because `infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.

## Key elements
- `parseCanonical` (private): wraps `Intl.getCanonicalLocales(tag).at(0)` in a try/catch. It returns the canonical tag, or `undefined` if `Intl` throws a `RangeError` (e.g. `en-a`, `en_US`). It also returns `undefined` for an empty tag, since `getCanonicalLocales` gives `[]` for it. `Intl` also canonicalises deprecated subtags (`iw` -> `he`).
- `isWellFormedLocale(tag)`: returns a boolean saying whether the tag is well-formed BCP 47 in any casing. The 422 response for a written tag is built on this check.
- `canonicalLocale(tag)`: returns the canonical spelling (`pt-br` -> `pt-BR`). It never throws. A tag that can't be parsed comes back unchanged, so validation can refuse it later.
- `baseLanguage(tag)`: returns the lower-case primary language subtag (`pt-BR` -> `pt`). For an unparseable tag it returns the text before the first hyphen, lower-cased.
- `canonicalLocaleSetter(value)`: a Mongoose `set:` function for columns that store a tag. It trims and canonicalises strings. It returns any other value untouched so Mongoose's own cast reports it.

## Relationships
- Neighbors in `config/fields.ts`, `http/schemas.ts`, `i18n/catalog.ts`, `i18n/index.ts` and `i18n/served.ts` sit near this file in the dependency graph. The source states only that `fields.ts` reads this module, and that is the reason it must stay import-free.
- `tests/unit/infrastructure/i18n/locale-tag.test.ts` is the unit test for these helpers.
- The `@see` tag points to `docs/understand/i18n.md#language-tags`.

## Notes
- Malformed input never throws out of this module. The setter and `canonicalLocale` pass bad input through so validation (`isWellFormedLocale`) is where it gets rejected.
- `parseCanonical` has an `eslint-disable` for `no-restricted-syntax` because `Intl` has no non-throwing parse.
- Keep the module free of imports (see Purpose).
