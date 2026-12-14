---
source: src/infrastructure/i18n/locale-tag.ts
source_sha256: 20175a1c57b257071a74aeb432dbadb92bfd2b4263bf31dbf13905a0722ab2c5
context_sha256: cccf7b17eeaabf1e45f62091f7388f2855df287205b80d13de530628b13ef3d9
generated_at: 2026-12-14T07:56:09.600574+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/locale-tag.ts

## Purpose
Defines the single notion of "the same language tag" for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. It is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.

## Key elements
- `parseCanonical` (private): wraps `Intl.getCanonicalLocales(tag).at(0)`. It returns the canonical tag, or `undefined` if `Intl` throws a `RangeError` (a malformed tag such as `en-a` or `en_US`) or returns `[]` (an empty tag). It also normalises deprecated subtags (`iw` -> `he`). The try/catch is deliberate and carries an eslint-disable for `no-restricted-syntax`.
- `isWellFormedLocale(tag)`: true if the tag parses, in any casing. This is the check behind the 422 on a written tag.
- `canonicalLocale(tag)`: returns the canonical spelling (`pt-br` -> `pt-BR`). It never throws: an unparseable tag comes back unchanged, so validation refuses it rather than the setter.
- `baseLanguage(tag)`: returns the lower-case primary language subtag (`pt-BR` -> `pt`, `fil` -> `fil`), using `new Intl.Locale(canonical).language`. For an unparseable tag it returns the text before the first hyphen, lower-cased.
- `canonicalLocaleSetter(value)`: a Mongoose `set:` function. A string is trimmed and canonicalised. Any other value is returned untouched so Mongoose's own cast reports it. It never throws.

## Relationships
- `src/infrastructure/config/fields.ts` reads this module, and this is why the module has no imports.
- The neighbors `src/infrastructure/http/schemas.ts`, `src/infrastructure/i18n/catalog.ts`, `src/infrastructure/i18n/index.ts` and `src/infrastructure/i18n/served.ts` sit next to it in the dependency graph. The file itself does not say which functions they use.
- `tests/unit/infrastructure/i18n/locale-tag.test.ts` is the unit test for this module.

## Notes
- Failure behaviour is split by design. `isWellFormedLocale` is the strict check. `canonicalLocale`, `baseLanguage` and `canonicalLocaleSetter` are lenient and let bad input through to validation.
- `canonicalLocaleSetter` trims whitespace before canonicalising. `canonicalLocale` itself does not trim.
- Keep the module free of imports so it stays safe for the config and jest-setup path.
- The module doc points to `docs/understand/i18n.md#language-tags` for more background.
