---
source: scripts/scaffold/options.ts
source_sha256: cca03b8f0783424792767b3785e6c02cc871ddc05c4d2009868d04b5b0550860
context_sha256: 10dfe2c01632dcd97e8f0f7aced89a206fc98e18f25a01a1dafb7f55dae2dc50
generated_at: 2026-12-14T07:23:58.724078+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/options.ts

## Purpose
Parses the module scaffolder's command line into a typed `ScaffoldOptions` object. It is pure (`argv` in, options or a refusal out), so the CLI's I/O layer can stay a thin shell around it.

## Key elements
- `ScaffoldOptions`: the parsed option set.
  - `name`: the folder name.
  - `entity?`: an explicit record type name.
  - `tier`: `'core' | 'shop'`, i.e. `Tier` without `'empty'`.
  - `summary`: one sentence for the docs index.
  - `audit`: whether to emit `audit.ts` and record actions.
  - `regenerate`: whether to run `regenerate --no-sync` afterwards.
- `USAGE`: the usage text, printed on a refusal.
- `ParseRefusal`: `{ error: string }`, a reason ready to print.
- `parseArguments(argv)`: returns `ScaffoldOptions | ParseRefusal`. It checks the following, in order:
  - Exactly one positional argument is required, and it must pass `isValidModuleName`.
  - `--entity` must pass `isValidEntityName`.
  - `--tier` must be `core` or `shop`.
  - The result has defaults: `tier` is `core`, `summary` is a `TODO: one sentence on what <name> is for.` placeholder, and `audit` and `regenerate` are on.
  - `--no-audit` and `--no-regenerate` turn their options off.
- `isRefusal(result)`: type guard that is true when the result has an `error` key.
- `valueAfter` (internal): returns the token after a flag, or `undefined` if it is missing or starts with `--`.

## Relationships
- Imports `isValidModuleName` and `isValidEntityName` from `scripts/scaffold/names.ts` for validation.
- Imports the `Tier` type from `scripts/docs/module-descriptor.ts`.
- `ScaffoldOptions` is the input type that the other scaffold modules work from. These are `plan.ts`, `apply.ts`, `scaffold-module.ts` and the two template files (`templates-code.ts`, `templates-documentation-tests.ts`). I can't confirm from this file which of them consume it.
- Tested by `tests/unit/scripts/scaffold/options.test.ts`. The `apply` and `plan` tests are also neighbors in the graph.

## Notes
- Flags that take a value are `--entity`, `--tier` and `--summary`. A value that is missing or starts with `--` is treated as absent, so the default applies. That includes an invalid `--tier`, which falls back to `core`.
- A flag's value is excluded from the positional arguments only when the preceding token is one of those three flags. An unrecognized `--flag` is silently ignored, because every token starting with `--` is dropped from the positionals.
- Module names reject digits. The error message says a permission key is letters and dots only.
- `parseArguments` does not throw. Callers must use `isRefusal` to tell the two result types apart.
