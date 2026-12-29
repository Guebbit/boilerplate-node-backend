---
source: src/infrastructure/config/fields.ts
source_sha256: 3c2d2a08c28f870307c2f7c8a6b7c5bc00f1c3b6f6fa848b16e3908617f0bd8a
context_sha256: 81886b25d5f71af0dff879ed126b8c4a601b30b3817f6bda1d5318fe3d340d97
generated_at: 2026-12-29T06:04:41.125381+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/fields.ts

## Purpose
Defines the field builders used to write a configuration slice: each builder turns one environment variable into a typed, validated `Field`. Every field is read through one parser with a single rule: values are trimmed, a blank value counts as unset, and a value that is set but wrong is an issue, never a silent fallback. Presence rules (length, placeholder, production-only) are kept as data on the field and checked only at boot, because a developer machine may legitimately leave a secret unset.

## Key elements
- **`TRUTHY_WORDS` / `FALSY_WORDS`**: the accepted on/off vocabulary (`1,true,yes,on` and `0,false,no,off`). Matching is case-insensitive.
- **`parseBooleanWord(word)`**: decodes one word to `true`, `false` or `undefined`. It uses `Set` lookups, so caller-controlled text can't resolve to an inherited `Object.prototype` member.
- **`Presence`**: a boot-time rule with these properties:
  - `minLength`
  - `placeholder`: the `.env-example` stand-in the value must not still equal.
  - `minBytes`: minimum decoded key size, checked as hex or base64.
  - `productionOnly`
  - `skipWhen(environment)`
- **`Field<T>`**: holds a Zod `schema`, an optional `presence` and a `sensitive` flag. A sensitive value is never echoed into an error.
- **`CommonOptions`**: `required` (a `Presence`) and `sensitive`. Every builder accepts both.
- **`RangeOptions`**: `min`, `max` and `lessThan` bounds for numeric fields.
- **`build()`** (internal): wraps a Zod rule into a `Field`.
  - It runs `blankAsUnset` first, unless `verbatim` is set.
  - It makes the rule optional and applies `default` to unset values.
- **`int`**: accepts whole base-10 integers only. `5mb`, `0x10`, `1e3` and `1.5` are refused, and parsing uses radix 10.
- **`decimal`**: accepts whole-string decimals only. `.5` and `1e-1` are refused.
- **`flag`**: a boolean built on `z.stringbool` with the truthy and falsy words above.
- **`choice(allowed, options)`**: a closed set, trimmed and lower-cased. `allowed` may be a function, for registries populated after providers register.
- **Other builders:** the module doc also lists `text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `ints`, `keyRing` and `versionedKeyRing`. Their implementations are beyond the visible portion of the file.

## Relationships
- Imports `isIso4217Code` from `domain-primitives/money.ts`, for currency validation.
- Imports `canonicalLocale` and `isWellFormedLocale` from `i18n/locale-tag.ts`, for locale fields.
- Imports `parseVersionedKeyRing` and `VersionedKey` from `security/versioned-secret`, for versioned key rings.
- Imports the `Environment` type from `./store`, used by `Presence.skipWhen`.
- The remaining graph neighbors are `config/define.ts`, `app/config.ts`, `http/config.ts`, `adapters/config.ts` and `i18n/config.ts`, plus several scripts. They are probably the consumers that declare slices with these builders. The visible portion of this file doesn't show how they use it.

## Notes
- Presence checks run at boot and are skipped under `NODE_ENV=test`. They are not parse rules, so they don't run on every read.
- `skipWhen` receives the raw environment. It must read its selector variable the same way that selector's own field does.
- `minBytes` is meant for operator-generated keys such as `openssl rand -hex 32`. Leave it off for third-party-issued secrets such as a provider's `whsec_` key.
- Developer docs: `docs/operate/configuration.md#add-a-variable`.
