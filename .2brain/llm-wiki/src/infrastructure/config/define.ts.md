---
source: src/infrastructure/config/define.ts
source_sha256: 92693308a1ed119c0ea2427aa1909bc29d96e033f3790b39acd1c57df09bf8a9
context_sha256: 08ec2cf2c07c7683b55f7b855bb443a35eea7bc8b19365735ad242f23c9fea2a
generated_at: 2026-12-14T10:37:21.336997+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/define.ts

## Purpose
Defines the "config slice" abstraction: one owner's slice of the environment, declared as a name plus a shape of `Field`s keyed by variable name and an optional cross-field check. `defineConfig` turns that into a typed, memoised accessor. The environment is read and validated in one layer, and everything else reads the typed result. A boot gate validates all slices at once and reports every problem rather than just the first.

## Key elements
- `defineConfig(definition)` – builds a `ConfigAccessor`. Calling the accessor returns the frozen, parsed values. It parses on first use, memoises per store version, and throws `ConfigError` on a refused value. Refusals are never cached.
- `ConfigAccessor` – the accessor function plus `.slice` (the type-erased `ConfigSlice`) and `.readIn(environment)`. `readIn` parses a given environment without throwing or memoising, and returns `undefined` on a misfit. It lets one slice's `check` read another slice without touching raw variables.
- `ConfigSlice` / `FieldInfo` / `SliceProblems` – the type-erased view shared by slice lists and the boot gate. `inspect(environment)` returns `{ invalid, presence, checks }`.
- `ConfigDefinition` – input to `defineConfig`: `name`, `shape`, optional `check(config, environment)` returning a list of problem strings.
- `Shape` / `Parsed<TShape>` – the field map type and the typed result type derived from it.
- `ConfigError` – the error thrown for unreadable slice values and by the boot gate.
- `isRelaxedIn(environment)` – true only when `NODE_ENV` is exactly `development` or `test`.
- `assertConfigIn(slices, environment)` – the boot gate. It collects problems across all slices via `configProblems`, deduplicates them, and throws one `ConfigError` listing them all. The visible content ends partway through this function.
- Internal helpers:
  - `parseField` and `parseShape` – parse the values.
  - `presenceBroken` – checks presence rules member by member for comma-separated values.
  - `decodedBytes` – measures key length for hex or base64 keys.
  - `presenceProblems` – applies presence rules to a shape.
  - `configProblems` – merges problems across slices.

## Relationships
- `fields.ts` supplies the `Field` and `Presence` types. Each field carries a `schema`, `sensitive`, and an optional `presence` rule (`minLength`, `placeholder`, `minBytes`, `productionOnly`, `skipWhen`).
- `store.ts` supplies `currentEnvironment()`, `environmentVersion()` and the `Environment` type. The memo is invalidated when the store version changes.
- The neighboring `config.ts` files and modules (app, adapters, http, i18n, observability, persistence, runtime, security, kernel, scenarios) are the owners that use this file to declare their slices. The `adapters/antibot-providers`, `adapters/mail-transports` and `observability/analytics` modules are also neighbors in the graph.

## Notes
- Under `NODE_ENV=test`, `inspect` reports only shape problems. Presence and cross-field checks are skipped.
- Presence rules marked `productionOnly` are skipped when `NODE_ENV` is `development` or `test`. A `skipWhen` predicate can also skip a rule.
- Cross-field `check` runs only when every field of the slice parsed successfully.
- Sensitive values are never echoed in error messages. Non-sensitive values are shown truncated to 60 characters.
- For presence rules, blank list members are ignored. Each member is checked for `minLength`, the `placeholder`, and `minBytes` via `decodedBytes`.
- `decodedBytes` checks the hex and base64 alphabets first, then tries hex before base64. It strips an optional `vN:` version prefix.
- A variable declared by several slices is reported once, because the merged problem lists are deduplicated.
