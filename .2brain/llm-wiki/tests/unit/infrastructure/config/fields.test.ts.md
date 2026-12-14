---
source: tests/unit/infrastructure/config/fields.test.ts
source_sha256: 9040f3b4c0044d5d2024708e3446d57a92e1c41cd66b419ba0fac4a9f88110be
context_sha256: 5806320cd536cd55fa0767bc28ff91c97c10a970bca8e8a3b9fb70f21386b4d7
generated_at: 2026-12-14T09:02:44.286500+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/fields.test.ts

## Purpose
Unit tests for the configuration field builders in `src/infrastructure/config/fields.ts`. The suite covers inputs that used to fall back silently (unit suffixes, misspelt switches, values outside an allowed set). It asserts that these are now rejected, and that a blank or unset value still takes the default.

## Key elements
Each `describe` block tests one builder through its `.schema` (`parse` / `safeParse`):

- **`int`**: Accepts whole numbers, including zero-padded ones. Refuses `5mb`, `0x10`, `1e3`, `1.5` and `abc`, and enforces `min` and `max`. Takes the default when unset or blank. With no default, unset gives `undefined`.
- **`decimal`**: Reads plain decimals. Refuses `.5`, `1e-1`, `x`, and values outside `min`/`max`. The `lessThan` option is a strict upper bound. A default the author gives is not re-checked against it.
- **`flag`**: Accepts `1`/`true`/`yes`/`on` and `0`/`false`/`no`/`off`, case-insensitive and trimmed. Refuses anything else, such as `maybe`. Takes the default when unset.
- **`choice`**: Trims and lower-cases the input. Refuses values outside the set with the message `one of smtp, log`. The set can be a function, which is called on every parse so a registry filled after import works. Blank takes the default.
- **`email`**: Trims the input. Refuses a non-address with an "email address" error. Blank is `undefined`.
- **`text` / `secret`**: `text` trims, treats blank as unset, and supports `case: 'lower'`. `secret` sets `sensitive: true` and carries a `presence` rule (`minLength`, `placeholder`, `productionOnly`).
- **`csv`, `keyRing`, `versionedKeyRing`**: `csv` splits on commas, trims, drops blank members, defaults to `[]` (or a supplied default), and can normalise case. `keyRing` reads keys newest first and is marked sensitive. `versionedKeyRing` also returns the keys newest first, and a written `v2:` prefix gives the same result as no prefix.
- **`timeZone`**: Stores the canonical spelling (`europe/rome` becomes `Europe/Rome`). Refuses offsets and unknown or partial names. Blank is `undefined`, and a default is supported.
- **`currency`**: Stores an upper-case code. Accepts `VED`, a current code Node does not list. Refuses `EURO`, `E1R`, `XYZ`, `HRK`, `ANG` and `€`. Blank is `undefined`, and a default is supported.
- **`country` / `countries`**: Two-letter codes, upper-cased and trimmed. Refuses anything that is not two letters. `countries` fails the whole list if one member is bad, and unset gives `[]`.
- **`locale` / `locales`**: Canonicalises BCP 47 tags (`pt-br` becomes `pt-BR`, `ZH-hant-tw` becomes `zh-Hant-TW`). Refuses `en-a`, `en_US` and `e`. `locales` fails the whole list on one bad member, and unset gives `[]`.

## Relationships
- Imports every builder from `@infrastructure/config/fields`, which resolves to `src/infrastructure/config/fields.ts`, the only module under test. Nothing else is mocked or imported.

## Notes
- Several cases check that malformed input is refused rather than read as unset. Blank or unset input is the only case that falls back to the default or `undefined`.
- Tests use `describe`/`it`/`expect` as globals with no import, which implies a Jest- or Vitest-style runner with globals enabled.
