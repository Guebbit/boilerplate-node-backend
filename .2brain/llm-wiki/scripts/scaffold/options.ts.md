---
source: scripts/scaffold/options.ts
source_sha256: cca03b8f0783424792767b3785e6c02cc871ddc05c4d2009868d04b5b0550860
context_sha256: 10dfe2c01632dcd97e8f0f7aced89a206fc98e18f25a01a1dafb7f55dae2dc50
generated_at: 2026-12-19T06:07:13.935152+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/options.ts

## Purpose
Parses the `scaffold:module` command line into a typed option set. It is pure: `argv` goes in, and either options or a refusal comes out. This keeps the CLI's I/O layer a thin shell around it.

## Key elements
- `ScaffoldOptions`: the parsed result, with these fields:
  - `name`: the folder name.
  - `entity?`: an explicit record type name.
  - `tier`: `'core'` or `'shop'`, taken from `Tier` minus `'empty'`.
  - `summary`: one sentence for the docs index.
  - `audit`: whether to emit `audit.ts` and record actions.
  - `regenerate`: whether to run `regenerate --no-sync` afterwards.
- `USAGE`: the usage text, printed on a refusal.
- `ParseRefusal`: `{ error: string }`, the reason the arguments can't become options.
- `parseArguments(argv)`: returns `ScaffoldOptions | ParseRefusal`. Checks run in this order:
  - A module name is required.
  - No extra positional arguments are allowed.
  - The name must pass `isValidModuleName`.
  - `--entity`, if given, must pass `isValidEntityName`.
  - `--tier` must be `core` or `shop`.
- `isRefusal(result)`: a type guard that checks for an `error` key.
- `valueAfter` (not exported): returns the value after a flag. It returns `undefined` if the flag is last or the next token starts with `--`.

## Relationships
- Imports `isValidModuleName` and `isValidEntityName` from `names.ts` for validation.
- Imports the `Tier` type from `scripts/docs/module-descriptor.ts`.
- `ScaffoldOptions` is the input type for the other scaffold modules (`plan.ts`, `apply.ts`, `scaffold-module.ts` and the template files). `scaffold-module.ts` is the likely CLI entry point. Only the neighbor list shows this, not this file's content.
- `tests/unit/scripts/scaffold/options.test.ts` tests this file directly.

## Notes
- Flags are `--entity`, `--tier` and `--summary`, which take values, and `--no-audit` and `--no-regenerate`, which don't. Defaults are `tier: core`, `audit: true` and `regenerate: true`.
- If `--summary` is omitted, it defaults to `TODO: one sentence on what <name> is for.`
- Positional detection drops any token that starts with `--`. It also drops any token right after `--entity`, `--tier` or `--summary`, even when that token isn't a valid value.
- A flag with a missing value, such as a trailing `--tier`, is treated as absent, so the default applies. A value that begins with `--` is also ignored.
- Module names are lower-case letters separated by single hyphens. Digits are refused because permission keys are letters and dots only.
- Unknown `--` flags are silently ignored rather than refused.
