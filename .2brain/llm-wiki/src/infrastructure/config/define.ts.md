---
source: src/infrastructure/config/define.ts
source_sha256: 92693308a1ed119c0ea2427aa1909bc29d96e033f3790b39acd1c57df09bf8a9
context_sha256: 0f801c68279d446ad833b81930df0750d2ea09113f1dbbea811badf6b3c5dfea
generated_at: 2026-12-29T06:04:25.051027+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/define.ts

## Purpose
Defines `defineConfig`, which turns one owner's slice of the environment into a typed, memoised accessor. A slice has a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check. The environment is read and validated in this one layer, and everything else reads the typed result. A boot gate (`assertConfigIn`) validates all slices at once and reports every problem, not just the first.

## Key elements
- **`defineConfig(definition)`**: returns a `ConfigAccessor`. Calling the accessor returns the parsed, frozen values. It memoises the result against `environmentVersion()` and throws `ConfigError` if any field is refused. A refusal is never cached. The accessor also carries `.slice` and `.readIn`.
- **`ConfigDefinition`**: `{ name, shape, check?(config, environment) }`. `check` returns an array of problem strings.
- **`Shape` / `Parsed<TShape>`**: the field map type, and the type of the parsed values, keyed by variable name.
- **`ConfigSlice`**: a type-erased view with `name`, `fields` (`FieldInfo[]`) and `inspect(environment)`. `inspect` returns `SliceProblems` (`invalid`, `presence`, `checks`).
- **`.readIn(environment)`**: parses this slice from a given environment. It never throws and never memoises, and it returns `undefined` on a misfit value. Cross-slice checks use it so each variable has one parser.
- **`ConfigError`**: the error class thrown for unreadable values and by the boot gate.
- **`isRelaxedIn(environment)`**: true only when `NODE_ENV` is exactly `development` or `test`.
- **`assertConfigIn(slices, environment)`**: the boot gate. It inspects every slice, merges and de-duplicates problems across slices, and throws one `ConfigError` listing them. The visible part of the file ends partway through this function, so the exact message wording is not shown here.
- Internal helpers: `parseField`, `parseShape`, `describeShape`, `presenceProblems`, `presenceBroken`, `decodedBytes`, and `configProblems`.

## Relationships
- **`./fields`**: supplies the `Field` and `Presence` types. Each field has a zod-style `schema` (`safeParse`), a `sensitive` flag and an optional `presence` rule.
- **`./store`**: supplies `currentEnvironment`, `environmentVersion` and the `Environment` type. The version drives cache invalidation.
- **Config modules** (`src/app/config.ts`, `src/kernel/config.ts`, `src/kernel/module-config.ts`, `src/infrastructure/{adapters,http,i18n,observability,persistence,runtime,security}/config.ts`, and others in the neighbor list): each one is a slice owner. These files are the likely callers of `defineConfig`, but their contents aren't shown here.
- Adapter and analytics files (`antibot-providers/index.ts`, `mail-transports.ts`, `observability/analytics/index.ts`) are also graph neighbors. They are presumably consumers of slices or accessors.

## Notes
- **`NODE_ENV=test`**: `inspect` reports only shape (`invalid`) problems. Presence and cross-field `check`s are skipped.
- **Presence rules**: a rule applies only if it is not `productionOnly`, or if the environment is not relaxed. It is skipped when `skipWhen(environment)` returns true.
- **Presence checks on lists**: the value is split on commas and blank members are dropped, so a trailing comma is harmless. Each member is checked against `minLength`, the `placeholder`, and `minBytes`. This means a bad entry anywhere in a key ring is refused.
- **`minBytes`**: this strips a `vN:` version prefix. It tries hex first, then base64, because every hex string is also valid base64 and would be overcounted. It checks the alphabet before decoding, because `Buffer.from(..., 'base64')` silently skips bad characters. A value that is neither hex nor base64 counts as 0 bytes.
- **Error messages**: sensitive values are never echoed. For other fields, the offending value is echoed truncated to 60 characters.
- **Cross-field `check`**: it runs only if the slice's own shape parsed cleanly.
- **Duplicate declarations**: when two slices declare the same variable, the problem is reported once.
