---
source: src/infrastructure/config/define.ts
source_sha256: 92693308a1ed119c0ea2427aa1909bc29d96e033f3790b39acd1c57df09bf8a9
context_sha256: 0f801c68279d446ad833b81930df0750d2ea09113f1dbbea811badf6b3c5dfea
generated_at: 2026-12-29T05:16:37.753917+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/define.ts

## Purpose
Defines `defineConfig`, which turns one owner's slice of the environment into a typed, memoised accessor. A slice has a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check. The environment is read and validated in one layer, and the rest of the code reads the typed result. A boot gate (`assertConfigIn`) validates every slice at once and reports all problems together.

## Key elements
- **`defineConfig(definition)`** returns a `ConfigAccessor`. Calling the accessor parses the shape against the store's current environment and memoises the result by `environmentVersion()`. It throws `ConfigError` if any field is refused. A refusal is never cached, so a bad value throws on every read.
  - `.slice` is the type-erased `ConfigSlice`.
  - `.readIn(environment)` parses a given environment. It never throws and never memoises. It returns `undefined` on a misfit, so cross-slice checks can read another slice through its own parser.
- **`ConfigDefinition`** holds `name`, `shape` and an optional `check(config, environment)` that returns a list of problem strings.
- **`Shape` / `Parsed<TShape>`** are the field map and its inferred value types, keyed by variable name.
- **`ConfigSlice`** has `name`, `fields` (`FieldInfo[]`) and `inspect(environment)`, which returns `SliceProblems` (`invalid`, `presence`, `checks`).
- **`FieldInfo`** gives the boot gate each field's `name`, `presence` rule and `sensitive` flag.
- **`ConfigError`** is the error class thrown for unreadable values and by the boot gate.
- **`isRelaxedIn(environment)`** is true only when `NODE_ENV` is exactly `development` or `test`.
- **`assertConfigIn(slices, environment)`** refuses to boot on any problem in any slice. It lists every problem at once and throws `ConfigError`. Its body is cut off in the visible source.
- Internal helpers:
  - `parseField` and `parseShape` parse values.
  - `presenceBroken` and `presenceProblems` check presence rules.
  - `decodedBytes` measures key length.
  - `configProblems` merges problems across slices, de-duplicated with a `Set`.

## Relationships
- **`./fields`** supplies the `Field` and `Presence` types. Each field has a `schema` (using `safeParse`), a `sensitive` flag and an optional `presence` rule.
- **`./store`** supplies `currentEnvironment`, `environmentVersion` and the `Environment` type. The version drives memoisation.
- The neighbouring `config.ts` files (app, adapters, http, i18n, observability, persistence, runtime, security, kernel) and `kernel/module-config.ts`, `adapters/mail-transports.ts`, `antibot-providers/index.ts` and `observability/analytics/index.ts` are in this file's dependency graph. They are the owners of the slices defined with it. This page does not describe how each one uses it.

## Notes
- **Test mode:** `inspect` skips presence and cross-field checks when `NODE_ENV === 'test'`. Shape problems are always reported.
- **Presence rules:**
  - `productionOnly` rules are skipped when the environment is relaxed (`development` or `test`).
  - `skipWhen(environment)` can also skip a rule.
  - Comma-separated values are checked member by member, and blank members are dropped. Each member must meet `minLength` and must not equal `placeholder`.
  - `minBytes` is checked by decoding the member as hex or base64. It tries hex first, because every hex string is also valid base64 and base64 would overcount it. A `vN:` version prefix is stripped first.
- **Error messages:** the value is quoted (truncated to 60 characters) only when the field is not `sensitive`. Credentials never appear in messages.
- **Duplicates:** a variable declared by several slices is reported once in the boot error.
- **Cross-field `check`:** it runs only if the slice's own shape parsed cleanly.
- **Frozen values:** parsed values are `Object.freeze`d.
