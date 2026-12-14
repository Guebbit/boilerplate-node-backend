---
source: src/infrastructure/config/fields.ts
source_sha256: d8d2c75bc02e44835164f611cde717eebb1d348174252a3709e794e847b49955
context_sha256: efd8ca7929c27f1678f4c0876e584d02a446e1096de5d45b76ed777c6f37895e
generated_at: 2026-12-14T07:46:58.960883+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/fields.ts

## Purpose
Defines the field builders that a configuration slice is written with (`int`, `decimal`, `flag`, `choice`, `text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `keyRing`, `versionedKeyRing`). Every variable is read through one parser with one rule: values are trimmed, blank counts as unset, and a value that is set but invalid is an issue, never a silent fallback. Presence rules, such as minimum length, placeholder or production-only, are attached to the field as data and checked at boot, not on every read.

## Key elements
- `Field<T>`: one variable's rules. It holds a Zod `schema`, an optional `presence` rule, and a `sensitive` flag (the value is never echoed into error messages).
- `Presence`: a boot-time "is it there" rule with these properties:
  - `minLength`
  - `placeholder` (the `.env-example` stand-in the value must not still equal)
  - `minBytes` (minimum decoded key size, hex or base64)
  - `productionOnly`
  - `skipWhen(environment)`
- `CommonOptions`: `required` (a `Presence`) and `sensitive`, accepted by every builder.
- `RangeOptions`: adds `min`, `max` and `lessThan` for `int` and `decimal`.
- `TRUTHY_WORDS` / `FALSY_WORDS`: the accepted switch vocabulary (`1/true/yes/on`, `0/false/no/off`).
- `parseBooleanWord(word)`: case-insensitive decode that returns `true`, `false` or `undefined`. It uses `Set` lookups so caller-controlled text cannot hit inherited `Object.prototype` members.
- `build` (internal): wraps a Zod rule into a `Field`. It applies `blankAsUnset` through `z.preprocess` (skipped with `verbatim`) and fills in `default` for an unset value.
- `int`: whole-string base-10 integers only. `5mb`, `0x10`, `1e3` and `1.5` are refused. A default makes the return type `Field<number>`.
- `decimal`: whole-string decimals. `.5` and `1e-1` are refused.
- `flag`: a boolean read through `z.stringbool` with the truthy/falsy words, case-insensitive.
- `choice(allowed, options)`: a closed set, trimmed and lower-cased. `allowed` may be a function, for registries whose names are known only after providers register.
- The remaining builders (`text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `keyRing`, `versionedKeyRing`) are listed in the module doc. Their code is not shown in the visible part of the file.

## Relationships
- Imports `isIso4217Code` from `src/domain-primitives/money.ts`, for the currency field.
- Imports `canonicalLocale` and `isWellFormedLocale` from `src/infrastructure/i18n/locale-tag.ts`, for the locale fields.
- Imports `parseVersionedKeyRing` and `VersionedKey` from `security/versioned-secret`, for the versioned key ring.
- Imports the `Environment` type from `src/infrastructure/config/store.ts`, used by the `skipWhen` option of `Presence`.
- `src/infrastructure/config/define.ts` and the other config modules in the graph (`src/app/config.ts`, `scenarios/config.ts`) are the likely consumers that declare slices with these builders. The visible code does not show those imports.
- `parseBooleanWord` and the word lists are shared with query-string and form-field parsing, according to their doc comments.

## Notes
- Presence rules are not parse rules. An unset secret is valid on a developer machine and is checked at boot only, outside `NODE_ENV=test`.
- `build` uses `.optional().transform(...)` rather than `.default()`, because Zod's typing refuses a generic `T`.
- Builders are overloaded. Passing `default` narrows the result to `Field<T>`, and omitting it gives `Field<T | undefined>`.
- `parseInt(x, 10)` is used, so a zero-padded `0900` reads as 900, not octal.
- See `docs/operate/configuration.md#add-a-variable` for how to add a variable.
