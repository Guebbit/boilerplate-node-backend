---
source: src/infrastructure/config/define.ts
source_sha256: 92693308a1ed119c0ea2427aa1909bc29d96e033f3790b39acd1c57df09bf8a9
context_sha256: 08ec2cf2c07c7683b55f7b855bb443a35eea7bc8b19365735ad242f23c9fea2a
generated_at: 2026-12-14T07:46:36.997674+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/define.ts

## Purpose
Defines the "slice" abstraction for environment configuration. Each owner declares a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check. `defineConfig` turns that into a typed, memoised accessor. The environment is read and validated in one layer, and everything else consumes the typed result. A boot gate (`assertConfigIn`) validates all slices at once and reports every problem rather than only the first.

## Key elements
- `defineConfig(definition)`: builds a `ConfigAccessor`. The accessor parses on first use and memoises the result against the store's `environmentVersion()`. It throws `ConfigError` when a value is refused. Failures are never memoised.
- `ConfigAccessor<TShape>`: a callable returning `Parsed<TShape>`, with two extras:
  - `.slice`: the type-erased `ConfigSlice`.
  - `.readIn(environment)`: parses a given environment instead of the store's. It never throws and never memoises, and returns `undefined` on a misfit. Cross-slice checks use it so each variable has one parser.
- `Shape` / `Parsed<TShape>`: the field map type and the typed values derived from it.
- `ConfigDefinition`: `{ name, shape, check?(config, environment) }`, where `check` returns a list of problem strings.
- `ConfigSlice` / `FieldInfo` / `SliceProblems`: the type-erased view shared with the boot gate. `inspect(environment)` returns `{ invalid, presence, checks }`.
- `ConfigError`: the error thrown for unreadable values and by the boot gate.
- `isRelaxedIn(environment)`: true only when `NODE_ENV` is exactly `development` or `test`.
- `assertConfigIn(slices, environment)`: the boot gate. It collects problems from every slice, de-duplicates them across slices, and throws one `ConfigError` listing them all.
- Internal helpers:
  - `parseField` / `parseShape`: parse via each field's `schema.safeParse`.
  - `presenceProblems`: applies presence rules.
  - `presenceBroken`: checks a comma-separated value member by member.
  - `decodedBytes`: measures decoded key size for hex or base64 keys, ignoring a `vN:` version prefix.
  - `configProblems`: merges problems across slices.

## Relationships
- Imports the `Field` and `Presence` types from `./fields`. Field schemas and presence rules (`minLength`, `placeholder`, `minBytes`, `productionOnly`, `skipWhen`) come from there.
- Imports `currentEnvironment`, `environmentVersion` and the `Environment` type from `./store`. The store is the source of the values the accessors read, and its version drives memo invalidation.
- The neighbouring `config.ts` and `index.ts` files across `app`, `kernel`, `adapters`, `http`, `i18n`, `observability`, `persistence`, `runtime`, `security` and `scenarios` are the owners and consumers of this module. They are presumably where slices are declared via `defineConfig` and gathered for `assertConfigIn`. This is inferred from the module's purpose, not visible in the code shown.

## Notes
- Outside `NODE_ENV=test`, presence and cross-field checks run in `inspect`. Under `test`, only shape (invalid) problems are reported.
- A presence rule marked `productionOnly` is skipped when `NODE_ENV` is `development` or `test`. `skipWhen` can also exempt a field.
- Sensitive fields never have their raw value included in error messages. Other fields show up to 60 characters of the value.
- `presenceBroken` drops blank members, so a trailing comma is tolerated. A placeholder or a too-short or too-small key anywhere in a comma-separated ring fails the whole variable.
- `decodedBytes` checks the alphabet before decoding, because `Buffer.from(..., 'base64')` silently skips invalid characters. It tries hex before base64, because every hex string is also valid base64 and would be overcounted.
- The parsed result is `Object.freeze`d.
