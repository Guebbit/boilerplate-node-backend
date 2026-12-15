---
source: tests/unit/infrastructure/config/define.test.ts
source_sha256: 8383b50d5c5b7355945cf88660bdb544731885f55f73e7ce42ba6ad343f05ff7
context_sha256: 7fdc5230a0f84924bcc3a66f1402f075d6a38934f8e31899fe26299d1b47a5d3
generated_at: 2026-12-14T13:45:01.141609+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/define.test.ts

## Purpose
Unit tests for `src/infrastructure/config/define.ts`. They pin down the contract of the config boot gate: all mistakes are reported in one message, shape rules apply in every environment, presence rules apply only where a developer machine isn't an excuse, and credentials are never echoed in error text.

## Key elements
- **`slice`**: a fixture built with `defineConfig`. It has one field of each rule kind (`int` with default and min, `flag`, a production-only `secret` with a placeholder, a required `text`) and a cross-field `check`. The check returns an error when the flag is on and the limit is above 100.
- **`GOOD`**: a production-shaped environment that satisfies `slice`.
- **`isRelaxedIn`**: a table test. `development` and `test` are relaxed. `production`, `staging` and an undefined `NODE_ENV` are not.
- **Accessor tests**:
  - Defaults are filled in and an override is seen on the next call.
  - `process.env` is read once, so a later write isn't seen.
  - The result is cached (the same object comes back) and frozen.
  - A bad value throws a `ConfigError` naming the variable and the offending value.
  - A field marked `sensitive` never has its value printed in the error.
- **`readIn`**: parses the environment it is handed rather than the store. It returns `undefined` for a misfit value instead of throwing.
- **`assertConfigIn`**:
  - A good deployment passes.
  - One "Refusing to boot" message groups invalid values and missing, short or placeholder values.
  - The slice `check` runs on parsed values, and is skipped when a value is already invalid.
  - Production-only rules apply outside development and test, and also when `NODE_ENV` is `staging` or unset.
  - A plain presence rule applies in development but not in test.
  - A wrong shape is still refused under test.
  - Key rings are checked member by member.
  - `skipWhen` makes a presence rule depend on another variable. A skipped field isn't asked for, even when it holds the placeholder.
  - `minBytes` keys must decode to enough bytes as hex, base64 or base64url, including ring entries with a `v2:` version prefix.
  - Weak or non-encoded values are refused. One example is a 40-character hex string, which is only 20 bytes. Another is a passphrase that `Buffer.from(..., 'base64')` would leniently "decode".
  - `slice.slice.fields` lists the fields in declaration order, which feeds the generated docs page.

## Relationships
- **`src/infrastructure/config/define.ts`** is the unit under test. The file imports `ConfigError`, `assertConfigIn`, `defineConfig` and `isRelaxedIn` from it, and also uses the `slice` accessor, `.readIn` and `.slice`.
- **`src/infrastructure/config/fields.ts`** provides the field builders `flag`, `int`, `secret` and `text`. These declare the rules the tests exercise.
- **`tests/support/environment.ts`** is imported via the `@tests/environment` alias. It provides `setEnvironment`, `setProcessEnvironment` and `resetEnvironment`. The accessor and `readIn` suites reset the environment in `afterEach`.

## Notes
- `setEnvironment` overrides are picked up by the accessor on the next call. `setProcessEnvironment` writes to `process.env` and is deliberately not seen after the first read.
- The `ring` and key tests use `NODE_ENV: 'production'` so that presence and strength rules are active.
