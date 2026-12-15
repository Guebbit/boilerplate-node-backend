---
source: src/infrastructure/config/fields.ts
source_sha256: d8d2c75bc02e44835164f611cde717eebb1d348174252a3709e794e847b49955
context_sha256: efd8ca7929c27f1678f4c0876e584d02a446e1096de5d45b76ed777c6f37895e
generated_at: 2026-12-14T10:37:45.467318+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/fields.ts

## Purpose
Defines the field builders that configuration slices are written with (`int`, `decimal`, `flag`, `choice`, `text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `keyRing`, `versionedKeyRing`). Every field reads its raw env string through one parser. A value is trimmed, and a blank one counts as unset. A value that is set but wrong produces an issue, never a silent fallback. Presence rules (length, placeholder, production-only) are kept as data on the field and checked at boot only, because a developer machine may legitimately leave a secret unset.

## Key elements
- `TRUTHY_WORDS` / `FALSY_WORDS`: the accepted words for on (`1`, `true`, `yes`, `on`) and off (`0`, `false`, `no`, `off`).
- `parseBooleanWord(word)`: decodes one word case-insensitively to `true`, `false` or `undefined`. It uses `Set` lookups, so caller-controlled text cannot hit inherited `Object.prototype` members.
- `Presence`: a boot-time rule with these members:
  - `minLength`
  - `placeholder`, which the value must never still equal
  - `minBytes`, the smallest decoded size for an operator-generated hex or base64 key
  - `productionOnly`
  - `skipWhen(environment)`, which skips the rule for a key that only one setting of another variable needs
- `Field<T>`: holds a Zod `schema`, an optional `presence` and a `sensitive` flag. A sensitive field's value is never echoed into an error.
- `CommonOptions`: `required` (a `Presence`) and `sensitive`, accepted by every builder.
- `RangeOptions`: `min`, `max` and `lessThan`, used by `int` and `decimal`.
- `build()` (internal): wraps a Zod rule into a `Field`. It runs `blankAsUnset` first (or skips it when `verbatim`), makes the rule optional, and applies `default` through a transform.
- `int(options)`: a whole base-10 number. It refuses `5mb`, `0x10`, `1e3` and `1.5`.
- `decimal(options)`: a whole-string decimal. It refuses `.5` and `1e-1`.
- `flag(options)`: a boolean switch built on `z.stringbool` with the truthy and falsy word lists.
- `choice(allowed, options)`: a closed set, trimmed and lower-cased. `allowed` may be an array or a function, for registries populated later.
- The file also imports `isIso4217Code`, `canonicalLocale`, `isWellFormedLocale` and `parseVersionedKeyRing`. These back the currency, locale and key-ring builders, but those builders are beyond the visible portion of the file.

## Relationships
- Imports `isIso4217Code` from `src/domain-primitives/money.ts` to validate currency codes.
- Imports `canonicalLocale` and `isWellFormedLocale` from `src/infrastructure/i18n/locale-tag.ts` for the locale fields.
- Imports the `Environment` type from `src/infrastructure/config/store.ts`, used by the `skipWhen` presence option.
- Imports `parseVersionedKeyRing` and `VersionedKey` from `../security/versioned-secret`.
- Config files elsewhere in the graph (`src/app/config.ts`, `src/infrastructure/http/config.ts`, `src/infrastructure/adapters/config.ts`, `src/infrastructure/i18n/config.ts`, `scenarios/config.ts`) and `define.ts` are the likely consumers of these builders. Only the import side is visible in this file.

## Notes
- Presence rules are not parse rules. They run at boot and are skipped under `NODE_ENV=test`, so an unset secret passes on a developer machine.
- `parseBooleanWord` exists so that env vars, query strings and form fields share one boolean vocabulary.
- `int` uses `parseInt(x, 10)`, so `0900` reads as 900, not octal.
- The `build` overloads return `Field<T>` when a `default` is given and `Field<T | undefined>` otherwise.
- `build` uses `.optional().transform(...)` rather than Zod's `.default()`, because `.default()` typing refuses a generic `T`.
- Further documentation is at `docs/operate/configuration.md#add-a-variable`.
