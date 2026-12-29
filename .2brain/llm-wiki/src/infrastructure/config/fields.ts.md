---
source: src/infrastructure/config/fields.ts
source_sha256: d8d2c75bc02e44835164f611cde717eebb1d348174252a3709e794e847b49955
context_sha256: 81886b25d5f71af0dff879ed126b8c4a601b30b3817f6bda1d5318fe3d340d97
generated_at: 2026-12-29T05:17:00.840171+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/fields.ts

## Purpose
Defines the field builders that configuration slices use to declare environment variables. Every field is read through one parser. A value is trimmed, and a blank value counts as unset. A value that is set but invalid is reported as an issue, never silently replaced by a fallback. Presence rules (length, placeholder, production-only) are stored as data on the field. They are checked at boot, not on every read, because a developer machine may legitimately leave a secret unset.

## Key elements
- **`Field<T>`**: a variable's rules. It holds a Zod `schema`, an optional `presence` rule, and a `sensitive` flag. When `sensitive` is true, the value is never echoed into error messages.
- **`Presence`**: a boot-time rule with these properties:
  - `minLength`
  - `placeholder`, the `.env-example` stand-in the value must not still equal
  - `minBytes`, the minimum decoded size for generated keys (hex or base64)
  - `productionOnly`
  - `skipWhen(environment)`
- **`CommonOptions`**: the options every builder accepts, `required` (a `Presence`) and `sensitive`.
- **`RangeOptions`**: `CommonOptions` plus `min`, `max` and `lessThan`, used by `int` and `decimal`.
- **`build()`** (internal): wraps a Zod rule so that:
  - `blankAsUnset` runs first, unless `verbatim` is set.
  - The rule is made optional.
  - A `default` fills in for an unset value.
- **`int`**: a whole number. The string must match a base-10 integer, so `5mb`, `0x10`, `1e3` and `1.5` are refused. `min` and `max` bounds apply.
- **`decimal`**: a whole-string decimal. `.5` and `1e-1` are refused. `min`, `max` and `lessThan` bounds apply.
- **`flag`**: a boolean switch. It accepts `1/true/yes/on` and `0/false/no/off`, in either case, through `z.stringbool`.
- **`choice`**: a closed set, trimmed and lower-cased. The allowed values may be an array or a function, for registries that fill in later.
- **`TRUTHY_WORDS` / `FALSY_WORDS`**: the exported word lists for "on" and "off".
- **`parseBooleanWord`**: decodes one word to `true`, `false` or `undefined`. It uses a `Set` lookup, so caller-controlled text cannot resolve to an inherited `Object.prototype` member.
- Other builders named in the module doc: `text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `keyRing` and `versionedKeyRing`. Their definitions fall outside the part of the file shown here.

## Relationships
- **`../../domain-primitives/money`**: provides `isIso4217Code`, used for currency validation.
- **`../i18n/locale-tag`**: provides `canonicalLocale` and `isWellFormedLocale`, used for the locale fields.
- **`../security/versioned-secret`**: provides `parseVersionedKeyRing` and the `VersionedKey` type, used for versioned key rings.
- **`./store`**: provides the `Environment` type, used by `Presence.skipWhen`.
- Configuration modules among the neighbors, such as `src/app/config.ts`, `src/infrastructure/http/config.ts`, `src/infrastructure/i18n/config.ts` and `src/infrastructure/adapters/config.ts`, are likely consumers that declare their slices with these builders. The visible content doesn't confirm this role.

## Notes
- `build()` uses `.optional().transform(...)` rather than Zod's `.default()`, because `.default()` typing refuses a generic `T`.
- `int` parses with base 10, so `0900` becomes 900.
- A `default` makes the builder return `Field<T>`. Without one, it returns `Field<T | undefined>`. This is done through overloads.
- `Presence.skipWhen` receives the raw environment. It must read a selector variable the same way that variable's own field does.
- The module's `@see` points to `docs/operate/configuration.md#add-a-variable`.
