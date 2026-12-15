---
source: tests/unit/infrastructure/config/fields.test.ts
source_sha256: 9040f3b4c0044d5d2024708e3446d57a92e1c41cd66b419ba0fac4a9f88110be
context_sha256: 5806320cd536cd55fa0767bc28ff91c97c10a970bca8e8a3b9fb70f21386b4d7
generated_at: 2026-12-14T13:45:10.448418+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/fields.test.ts

## Purpose
Unit tests for the configuration field builders in `src/infrastructure/config/fields.ts`. The suite covers inputs that used to fall back silently, such as a unit suffix, a misspelt switch or a value outside the allowed set. It checks that these are now rejected. It also checks that a blank or unset value still takes the default.

## Key elements
Each `describe` block tests one builder through its `.schema` (`parse` / `safeParse`):

- **`int`**:
  - Accepts whole numbers, including zero-padded ones (`'0900'` gives `900`).
  - Rejects `5mb`, `0x10`, `1e3`, `1.5` and `abc`.
  - Enforces `min` and `max`.
  - Blank or unset gives the default. With no default, unset gives `undefined`.
- **`decimal`**:
  - Accepts `0.1` and `1`.
  - Rejects `.5`, exponent notation, non-numbers and values outside `min`/`max`.
  - With `lessThan`, the bound is strict. A default the author supplied is not re-checked against it.
- **`flag`**:
  - Accepts `1`, `true`, `yes` and `on`, and their false counterparts, case-insensitively and trimmed.
  - Rejects any other word, such as `maybe`.
  - Unset gives the default.
- **`choice`**:
  - Trims and lower-cases the input.
  - Rejects values outside the set with the message `one of smtp, log`.
  - Accepts a function that returns the set. The function is called on every parse, so a registry filled after import works.
  - Blank gives the default.
- **`email`**: Trims the input. A non-address throws an "email address" error. Blank is unset.
- **`text` / `secret`**:
  - `text` trims, treats blank as unset and supports a `case` option.
  - `secret` sets `sensitive: true` and exposes a `presence` object (`minLength`, `placeholder`, `productionOnly`).
- **`csv`**:
  - Splits on commas, trims, and drops blank members.
  - Unset gives `[]`, or the default if one is set.
  - Supports a per-member `case` option.
- **`keyRing` / `versionedKeyRing`**:
  - `keyRing` keeps the order (newest first) and is `sensitive`.
  - `versionedKeyRing` yields entries with a `.key`. A written `v2:` prefix gives the same result as no prefix.
- **`timeZone`**:
  - Canonicalises names (`europe/rome` gives `Europe/Rome`).
  - Rejects offsets (`+01:00`, `-0500`) and unknown names (`Mars/Olympus`, `Rome`).
  - Blank is unset. A default is supported.
- **`currency`**:
  - Upper-cases the code.
  - Accepts `VED`, a current code Node does not list.
  - Rejects `EURO`, `E1R`, `XYZ`, `HRK`, `ANG` and `€`.
  - Blank is unset. A default is supported.
- **`country` / `countries`**: Two-letter codes only, upper-cased and trimmed. `countries` rejects the whole list if any member is invalid, and unset gives `[]`.
- **`locale` / `locales`**:
  - Canonicalises BCP 47 tags (`pt-br` gives `pt-BR`, `ZH-hant-tw` gives `zh-Hant-TW`).
  - Rejects `en-a`, `en_US` and `e`.
  - `locales` rejects the whole list if any member is malformed, and unset gives `[]`.

## Relationships
- Imports every builder from `@infrastructure/config/fields` (`src/infrastructure/config/fields.ts`), the only module under test. It uses no mocks.

## Notes
- The tests rely on `describe`, `it` and `expect` as globals.
- The `currency` tests check that `HRK` and `ANG` are rejected and that `VED` is accepted. This suggests the currency list is not simply Node's built-in one, but the file does not show how the list is built.
